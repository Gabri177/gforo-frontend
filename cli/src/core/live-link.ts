import type { Ask } from "./http.ts";
import { forumNow } from "./http.ts";
import { Emitter } from "./events.ts";
import type { Heard, Kind, Live, LiveState, Looking } from "./live.ts";
import { Problem, toProblem } from "./problem.ts";
import { keyOf, type Seen } from "./seen.ts";
import type { Session } from "./session.ts";
import { Socket, type SocketEnd } from "./socket.ts";
import { pause } from "./store.ts";
import type { LiveEvent } from "./types.ts";

/** 第几次重连等几秒，后面都等最后那个 */
const PAUSES = [1, 2, 4, 8, 15, 30, 60];
/** 连上这么久才算稳了，下次断开从头数起 */
const STEADY_MS = 30_000;
const TICK_MS = 4000;
/** 两次滴答差这么多，就是电脑睡过了 */
const SLEPT_MS = 20_000;
/** 发生了这么久才送到，就是不在的时候来的 */
const MISSED_MS = 20_000;
/** 隔这么久才把书签告诉论坛一次，写太勤会占掉发言的次数 */
const TELL_MS = 15_000;
const MOST_LOOKING = 5;
const KINDS: Kind[] = ["message", "notification", "post", "reply"];

type Inbox = { items: LiveEvent[]; next: string; more: boolean; /** 以前的后端没有 */ skipped?: string[] };
const kindsIn = (list: unknown): Kind[] => (Array.isArray(list) ? KINDS.filter((kind) => list.includes(kind)) : []);
type Delivered = { key: string; id: string; shown: boolean };
type Needs = {
  session: Session;
  /** 发一次请求，不会去请人点 */
  request: <T>(path: string, ask?: Ask) => Promise<T>;
  /** 请人点一下，没人能请就抛 */
  approval: (why: Problem) => Promise<void>;
  seen: () => Seen;
};
const timeOf = (event: LiveEvent) => Date.parse(event.type === "message" ? event.data.message.createdAt : event.data.createdAt);

export class LiveLink extends Emitter<{ event: [LiveEvent, Heard]; state: [LiveState]; skipped: [Kind[]] }> implements Live {
  state: LiveState = { is: "off" };
  looking: Looking = { boards: [], posts: [] };
  private readonly needs: Needs;
  private wanted: Looking | null = null;
  private running: AbortController | null = null;
  private socket: Socket | null = null;
  private hurry: (() => void) | null = null;
  /** 收到哪里了，重连时从这里接着要 */
  private place: string | undefined;
  /** 送出去的，按先后排。前面都看过了，书签才走到这里 */
  private delivered: Delivered[] = [];
  private known = new Set<string>();
  private telling: NodeJS.Timeout | null = null;
  /** 只要了现在开始的：前面可能还有没看过的，书签不能跳过去，只记住看过哪几件 */
  private skipping = false;

  constructor(needs: Needs) {
    super();
    this.needs = needs;
  }

  start(from: "bookmark" | "now" = "bookmark"): void {
    if (this.running) return;
    const running = this.running = new AbortController();
    this.skipping = from === "now";
    this.set({ is: "starting" });
    let before = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      if (now - before > SLEPT_MS) { this.socket?.drop("slept"); this.retryNow(); }
      before = now;
      this.needs.session.look();
    }, TICK_MS);
    timer.unref();
    void this.loop(from, running.signal).catch((error) => { if (!running.signal.aborted) this.set({ is: "stopped", why: toProblem(error) }); }).finally(() => {
      clearInterval(timer);
      if (this.running === running) this.running = null;
    });
  }

  stop(): void {
    this.running?.abort();
    this.running = null;
    this.socket?.close();
    this.set({ is: "off" });
  }

  retryNow(): void { this.hurry?.(); }

  look(at: Partial<Looking>): void {
    const posts = (at.posts ?? []).slice(0, MOST_LOOKING);
    this.wanted = { posts, boards: (at.boards ?? []).slice(0, MOST_LOOKING - posts.length) };
    this.sayLooking();
  }
  private sayLooking() {
    if (this.wanted && this.state.is === "on") this.socket?.send(JSON.stringify({ type: "look", ...this.wanted }));
  }

  private set(state: LiveState) {
    if (state.is === this.state.is && state.is !== "retrying") return;
    this.state = state;
    this.emit("state", state);
  }

  private async loop(from: "bookmark" | "now", signal: AbortSignal) {
    let attempt = 0, again = false, caughtUp = from === "now", refused: string | undefined;
    while (!signal.aborted) {
      let token: string | undefined;
      try {
        if (!caughtUp) {
          const box = await this.inbox(signal);
          this.skip(box.skipped);
          for (const event of box.items) this.hear(event, true);
          this.place = box.next;
          caughtUp = true;
        }
        token = await this.needs.session.token(refused, signal);
        const opened = Date.now();
        const end = await this.connection(token, signal, () => { this.set({ is: "on", again }); again = true; this.sayLooking(); });
        if (signal.aborted) return;
        if (Date.now() - opened > STEADY_MS) attempt = 0;
        throw problemOf(end, this.needs.session.site);
      } catch (error) {
        const why = toProblem(error);
        if (signal.aborted) return;
        // 位置不对（比如论坛换了数据库），从书签重新来
        if (why.code === "invalid_request") { this.place = undefined; caughtUp = false; }
        if (why.code === "invalid_token" && token && refused !== token) {
          // 刚换过令牌的话，旧的会被拒，换好的再来一次就行
          refused = token;
          continue;
        }
        if (why.code === "approval_needed" || why.code === "not_connected") {
          this.set({ is: "approval", why });
          refused = undefined;
          if (!await this.approved(why, signal)) return;
          this.set({ is: "starting" });
          continue;
        }
        if (["too_many_live", "missing_scope", "forbidden", "not_a_forum", "moved", "other_person"].includes(why.code)) return this.set({ is: "stopped", why });
        refused = undefined;
        const wait = PAUSES[Math.min(attempt, PAUSES.length - 1)]! * 1000 * (0.7 + Math.random() * 0.6);
        attempt++;
        this.set({ is: "retrying", attempt, nextAt: Date.now() + wait, why });
        await new Promise<void>((resolve, reject) => {
          this.hurry = resolve;
          pause(wait, signal).then(resolve, reject);
        }).finally(() => { this.hurry = null; });
      }
    }
  }

  /** 等到本人点过。换了一个人点的就不接着给了，免得把两个人的混在一起 */
  private async approved(why: Problem, signal: AbortSignal): Promise<boolean> {
    try {
      await this.needs.approval(why);
      return !signal.aborted;
    } catch (error) {
      const problem = toProblem(error);
      if (problem.code === "other_person") { this.set({ is: "stopped", why: problem }); return false; }
    }
    // 没点，或者没有人能请：等到有谁（也许是别的窗口）点好了再接着
    const person = this.needs.session.person?.id;
    while (this.needs.session.login.is !== "in") await pause(1000, signal);
    if (person === undefined || person === this.needs.session.person?.id) return true;
    this.set({ is: "stopped", why: new Problem("other_person", { what: this.needs.session.person?.name }) });
    return false;
  }

  private connection(token: string, signal: AbortSignal, onReady: () => void): Promise<SocketEnd> {
    return new Promise((resolve) => {
      const stop = () => this.socket?.close();
      const address = `${this.needs.session.site.replace(/^http/, "ws")}/open/v1/stream${this.place ? `?since=${encodeURIComponent(this.place)}` : ""}`;
      this.socket = new Socket(address, {
        headers: { Authorization: `Bearer ${token}` },
        onText: (text) => {
          let said: { id?: string | null; type?: string; data?: unknown };
          try { said = JSON.parse(text); } catch { return; }
          if (said.type === "looking") this.looking = { boards: [], posts: [], ...(said.data as Partial<Looking>) };
          else if (said.type === "ready") {
            // 位置已经跳过那一段了，再断也不用再说一遍
            if (this.skip((said.data as { skipped?: unknown } | undefined)?.skipped)) this.place = said.id ?? this.place;
            this.place ??= said.id ?? undefined;
            onReady();
          }
          else if (said.id && KINDS.includes(said.type as Kind)) this.hear(said as LiveEvent);
          // 以后新加的种类，不认识就跳过
          else if (said.id) this.place = said.id;
        },
        onEnd: (end) => { signal.removeEventListener("abort", stop); this.socket = null; resolve(end); },
      });
      signal.addEventListener("abort", stop, { once: true });
    });
  }

  private skip(list: unknown): boolean {
    const kinds = kindsIn(list);
    if (kinds.length) this.emit("skipped", kinds);
    return kinds.length > 0;
  }

  private hear(event: LiveEvent, missed = forumNow() - timeOf(event) > MISSED_MS) {
    this.place = event.id;
    const key = keyOf(event), before = this.known.has(key) || this.needs.seen().has(key);
    // 送过还没看的，等它自己被看到；看过的只是位置往前走
    this.delivered.push({ key, id: event.id, shown: this.needs.seen().has(key) });
    if (before) return this.advance([]);
    this.known.add(key);
    this.emit("event", event, { missed });
  }

  shown(event: LiveEvent): void {
    const key = keyOf(event);
    for (const one of this.delivered) if (one.key === key) one.shown = true;
    this.advance([key]);
  }
  shownMessages(ids: number[]): void {
    const keys = ids.map((id) => `message:${id}`);
    if (!keys.some((key) => !this.needs.seen().has(key))) return;
    for (const one of this.delivered) if (keys.includes(one.key)) one.shown = true;
    this.advance(keys);
  }

  private advance(keys: string[]) {
    let place: string | undefined;
    while (this.delivered[0]?.shown) place = this.delivered.shift()!.id;
    if (this.skipping) place = undefined;
    if (!keys.length && !place) return;
    this.needs.seen().add(keys, place);
    if (place) this.telling ??= setTimeout(() => { this.telling = null; void this.tell(); }, TELL_MS).unref();
  }

  /** 把书签告诉论坛。没说成也没关系，本机记着，下次再说 */
  private async tell(signal?: AbortSignal): Promise<void> {
    const seen = this.needs.seen(), place = seen.untold;
    if (!place) return;
    try {
      await this.needs.request("/inbox", { method: "PUT", json: { next: place }, tries: 1, timeoutMs: 5000, signal });
      seen.told(place);
    } catch { /* 下次再说 */ }
  }

  private async inbox(signal?: AbortSignal): Promise<Inbox> {
    // 上次看过、还没来得及告诉论坛的，先补上
    this.needs.seen().refresh();
    await this.tell(signal);
    return this.needs.request<Inbox>("/inbox", { query: { limit: 50 }, signal });
  }

  async missed({ signal }: { signal?: AbortSignal } = {}): Promise<{ events: LiveEvent[]; more: boolean; skipped: Kind[] }> {
    const box = await this.inbox(signal), seen = this.needs.seen();
    this.skipping = false;
    const events = box.items.filter((event) => KINDS.includes(event.type) && !seen.has(keyOf(event)));
    this.delivered = box.items.map((event) => ({ key: keyOf(event), id: event.id, shown: !events.includes(event) }));
    this.advance([]);
    return { events, more: box.more, skipped: kindsIn(box.skipped) };
  }

  /** 走之前把书签存好，最多等一会儿 */
  async flush(): Promise<void> {
    if (this.telling) clearTimeout(this.telling);
    this.telling = null;
    try { await this.tell(AbortSignal.timeout(1500)); } catch { /* 没登录 */ }
  }
}

function problemOf(end: SocketEnd, site: string): Problem {
  const { code, reason, status, error } = end, detail = reason || (error as NodeJS.ErrnoException | undefined)?.code || error?.message || String(code);
  if (code === 4401 || status === 401) return new Problem("invalid_token", { what: site, detail });
  if (code === 4429) return new Problem("too_many_live", { detail });
  if (code === 4400) return new Problem("invalid_request", { detail });
  if (status === 403) return new Problem("forbidden", { detail });
  if (status && status >= 300 && status < 400) return new Problem("moved", { what: site, detail });
  if (status === 404 || status === 200) return new Problem("not_a_forum", { what: site, status, detail });
  return new Problem(code === 1001 || code === 1013 || status ? "unavailable" : "unreachable", { what: site, status, detail });
}

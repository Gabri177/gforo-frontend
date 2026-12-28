import type { ApproveOptions, Login } from "./client.ts";
import { deviceName } from "./device.ts";
import { Emitter } from "./events.ts";
import { call, type Answer, type Ask } from "./http.ts";
import { Problem, type ApprovalReason } from "./problem.ts";
import { deviceId, locked, pause, read, remove, saveSettings, siteName, write } from "./store.ts";
import type { Me } from "./types.ts";

const CLIENT = "gforo-cli";
const DEVICE_GRANT = "urn:ietf:params:oauth:grant-type:device_code";
/** 还剩这么久就换新的 */
const RENEW_BEFORE_MS = 5 * 60_000;

type Person = { id: number; name: string };
/** 存着的登录。没有 access，就是连接已经结束，只留着是谁、为什么 */
type Saved = { access?: string; refresh?: string; /** 到什么时候（毫秒，按这台电脑的钟） */ until?: number; approveBy?: string | null; user?: Person; ended?: ApprovalReason };
type Tokens = { access_token: string; refresh_token?: string; expires_in?: number; approve_by?: string };
type Refused = { error?: string; error_description?: string; reason?: string };

const REASONS: ApprovalReason[] = ["idle", "age", "revoked", "reused", "password", "disabled"];
const reasonOf = (value: unknown): ApprovalReason => REASONS.find((reason) => reason === value) ?? "unknown";

/**
 * 登录：拿着一对令牌，快到期自己换。令牌只在这个文件和 http.ts 里出现，不会打印，也不会给界面。
 * 几个窗口一起用：换之前先排队，再重新读一遍文件，别的窗口换好了就用它的。
 */
export class Session extends Emitter<{ login: [Login] }> {
  readonly site: string;
  private readonly file: string;
  /** 给脚本用的，从 GFORO_TOKEN 来，不会换也不会存 */
  private readonly fixed: string | undefined;
  private last: string;
  private renewing: Promise<string> | null = null;

  constructor(site: string, fixed?: string) {
    super();
    this.site = site;
    this.file = `login-${siteName(site)}.json`;
    this.fixed = fixed;
    this.last = this.summary();
  }

  private saved(): Saved | null { return read<Saved>(this.file); }
  get person(): Person | null { return this.fixed ? null : this.saved()?.user ?? null; }
  get borrowed(): boolean { return !!this.fixed; }

  get login(): Login {
    if (this.fixed) return { is: "in", name: "", approveBy: null };
    const saved = this.saved();
    if (saved?.access && saved.refresh) return { is: "in", name: saved.user?.name ?? "", approveBy: saved.approveBy ?? null };
    if (saved?.ended) return { is: "approval", name: saved.user?.name ?? null, why: this.missing(saved) };
    return { is: "none" };
  }

  private missing(saved: Saved | null): Problem {
    return saved?.ended ? new Problem("approval_needed", { reason: saved.ended, what: this.site }) : new Problem("not_connected", { what: this.site });
  }

  private summary(): string {
    const login = this.login;
    return JSON.stringify([login.is, login.is !== "none" && login.name, login.is === "in" && login.approveBy]);
  }
  /** 登录变了就说一声。别的窗口改的也算，所以实时连接等着的时候会隔几秒来看一眼 */
  look(): void {
    const now = this.summary();
    if (now === this.last) return;
    this.last = now;
    this.emit("login", this.login);
  }

  private keep(tokens: Tokens, refresh: string | undefined, user: Person | undefined, still?: () => boolean): boolean {
    const approveBy = tokens.approve_by && !Number.isNaN(Date.parse(tokens.approve_by)) ? tokens.approve_by : null;
    const written = write(this.file, { access: tokens.access_token, refresh: tokens.refresh_token ?? refresh, until: Date.now() + (tokens.expires_in ?? 3600) * 1000, approveBy, user } satisfies Saved, true, still);
    this.look();
    return written;
  }

  /** 能用的令牌。bad：刚才用它被拒了。先看文件里是不是已经换过，没换过才去换 */
  async token(bad?: string, signal?: AbortSignal): Promise<string> {
    if (this.fixed) {
      if (bad) throw new Problem("invalid_token", { what: this.site });
      return this.fixed;
    }
    const saved = this.saved();
    if (!saved?.access || !saved.refresh) throw this.missing(saved);
    if (saved.access !== bad && (saved.until ?? 0) - Date.now() > RENEW_BEFORE_MS) return saved.access;
    // 同一个窗口里几件事一起发现要换，只换一次。不想等了，换也照样做完，不能停在一半
    this.renewing ??= this.renew(bad).finally(() => { this.renewing = null; });
    return unless(signal, this.renewing);
  }

  private renew(bad?: string): Promise<string> {
    return locked(this.file, async (mine) => {
      const saved = this.saved();
      if (!saved?.access || !saved.refresh) throw this.missing(saved);
      const left = (saved.until ?? 0) - Date.now();
      if (saved.access !== bad && left > RENEW_BEFORE_MS) return saved.access;
      let answer: Answer;
      try {
        // 断在半路，60 秒内拿同一个再来一次还算数，所以这几次要在一分钟里试完
        answer = await this.ask("/oauth/token", { grant_type: "refresh_token", refresh_token: saved.refresh, client_id: CLIENT }, { tries: 4, timeoutMs: 10_000 });
      } catch (problem) {
        // 论坛暂时连不上，手上这个还没到期就先用着
        if (saved.access !== bad && left > 20_000) return saved.access;
        throw problem;
      }
      // 等回答的时候电脑睡着了，锁被别的窗口拿走，它已经换过：以它写下的为准，不能拿旧的盖掉
      const theirs = () => {
        const now = this.saved();
        if (!now || now.access === saved.access) return null;
        if (now.access) return now.access;
        throw this.missing(now);
      };
      const given = mine() ? null : theirs();
      if (given) return given;
      if (answer.status === 200) {
        const tokens = answer.body as Tokens;
        if (this.keep(tokens, saved.refresh, saved.user, mine)) return tokens.access_token;
        const later = theirs();
        if (later) return later;
        this.keep(tokens, saved.refresh, saved.user);
        return tokens.access_token;
      }
      const { error, reason } = answer.body as Refused;
      // 只有说了“这个不算数了”才是真的结束，别的毛病不能把登录弄丢
      if (error !== "invalid_grant") throw this.odd(answer);
      const ended: Saved = { user: saved.user, ended: reasonOf(reason) };
      write(this.file, ended);
      this.look();
      throw this.missing(ended);
    });
  }

  private ask(path: string, form: Record<string, string | undefined>, options: Pick<Ask, "tries" | "timeoutMs" | "signal"> = {}): Promise<Answer> {
    return call(this.site, path, { method: "POST", form, oauth: true, ...options });
  }
  private odd({ status, body }: Answer): Problem {
    const said = body as Refused | null;
    return new Problem("server_error", { what: this.site, status, detail: said?.error_description ?? said?.error });
  }

  async approve({ onTicket, scope, signal }: ApproveOptions, whoAmI: (token: string) => Promise<Me>): Promise<Me> {
    const before = this.person;
    for (;;) {
      const answer = await this.ask("/oauth/device", { client_id: CLIENT, device_name: deviceName(), device_id: deviceId(), scope }, { tries: 3, signal });
      const given = answer.body as { device_code?: string; user_code: string; verification_uri: string; verification_uri_complete?: string; expires_in: number; interval?: number };
      if (answer.status !== 200 || !given.device_code) throw this.odd(answer);
      const until = Date.now() + given.expires_in * 1000;
      onTicket({ code: given.user_code, url: this.own(given.verification_uri), link: this.own(given.verification_uri_complete ?? given.verification_uri), until });
      const tokens = await this.clicked(given.device_code, (given.interval ?? 5) * 1000, until, signal);
      // 放太久过期了，换一张新的接着等
      if (!tokens) continue;
      const me = await whoAmI(tokens.access_token);
      await locked(this.file, async () => void this.keep(tokens, undefined, { id: me.id, name: me.name || me.username }));
      saveSettings({ site: this.site });
      if (before && before.id !== me.id) throw new Problem("other_person", { what: me.name || me.username });
      return me;
    }
  }

  /** 要给人打开的网址，只能是这个论坛自己的 */
  private own(address: string): string {
    if (URL.canParse(address) && new URL(address).origin === this.site) return address;
    throw new Problem("moved", { what: URL.canParse(address) ? new URL(address).origin : this.site, detail: "the approval page is on another address" });
  }

  /** 等人点。过期了返回 null */
  private async clicked(code: string, every: number, until: number, signal?: AbortSignal): Promise<Tokens | null> {
    let interval = every;
    while (Date.now() < until) {
      await pause(interval, signal);
      let answer: Answer;
      try {
        answer = await this.ask("/oauth/token", { grant_type: DEVICE_GRANT, device_code: code, client_id: CLIENT }, { tries: 1, signal });
      } catch (error) {
        if ((error as Problem).code === "cancelled") throw error;
        // 断了一下网，票还在，接着等
        continue;
      }
      if (answer.status === 200) return answer.body as Tokens;
      const { error } = answer.body as Refused;
      if (error === "slow_down") interval += 5000;
      else if (error === "expired_token") return null;
      else if (error === "access_denied") throw new Problem("access_denied");
      else if (error !== "authorization_pending") throw this.odd(answer);
    }
    return null;
  }

  /** 忘掉登录，返回论坛知不知道 */
  forget(signal?: AbortSignal): Promise<boolean> {
    if (this.fixed) return Promise.resolve(false);
    return locked(this.file, async () => {
      const { refresh } = this.saved() ?? {};
      let told = true;
      if (refresh) {
        try {
          told = (await this.ask("/oauth/revoke", { token: refresh, client_id: CLIENT }, { tries: 2, timeoutMs: 8000, signal })).status === 200;
        } catch {
          told = false;
        }
      }
      remove(this.file);
      this.look();
      return told;
    });
  }
}

/** 等一件事，不想等了就先走，那件事自己接着做 */
export function unless<T>(signal: AbortSignal | undefined, work: Promise<T>): Promise<T> {
  if (!signal) return work;
  work.catch(() => {});
  return new Promise((resolve, reject) => {
    const stop = () => reject(new Problem("cancelled"));
    if (signal.aborted) return stop();
    signal.addEventListener("abort", stop, { once: true });
    work.then(resolve, reject).finally(() => signal.removeEventListener("abort", stop));
  });
}

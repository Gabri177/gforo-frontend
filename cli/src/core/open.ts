import { createHash } from "node:crypto";
import type { ApproveOptions, Client, ClientOptions, Login, Paging, UploadOptions, Wait } from "./client.ts";
import { call, toSite, type Ask } from "./http.ts";
import { LiveLink } from "./live-link.ts";
import { DiskOutbox } from "./outbox-disk.ts";
import { Problem, toProblem } from "./problem.ts";
import { Seen } from "./seen.ts";
import { Session, unless } from "./session.ts";
import { place, prepare, remove, settings, siteName } from "./store.ts";
import type { Me, Page } from "./types.ts";
import { sendFile } from "./upload.ts";

/** 发布时网站会把自己的网址填在这里，人就不用自己写。见 build.mjs 和网站的 lib/api/cli.ts */
export const HOME_SITE = "__GFORO_SITE__";

/** 打开。不会马上连网；没连过论坛也能打开，login.is 是 none。 */
export function openClient(options: ClientOptions = {}): Client {
  const wanted = options.site ?? process.env.GFORO_SITE ?? settings().site ?? (HOME_SITE.startsWith("http") ? HOME_SITE : undefined);
  const site = wanted && toSite(wanted);
  if (!site) throw new Problem("not_a_forum", { what: wanted });
  return new Forum(site, options);
}

class Forum implements Client {
  readonly site: string;
  readonly live: LiveLink;
  readonly outbox: DiskOutbox;
  private readonly session: Session;
  private readonly options: ClientOptions;
  private known: Me | null = null;
  private seenOf: { folder: string; seen: Seen } | null = null;
  /** 正在请人点。几件事一起等，只请一次 */
  private asking: Promise<unknown> | null = null;

  constructor(site: string, options: ClientOptions) {
    this.site = site;
    this.options = options;
    this.session = new Session(site, process.env.GFORO_TOKEN?.trim() || undefined);
    this.live = new LiveLink({ session: this.session, request: this.plain, approval: this.approval, seen: () => this.seen() });
    this.outbox = new DiskOutbox(() => this.own(), this.request);
    this.session.on("login", () => { this.known = null; });
  }

  get login(): Login { return this.session.login; }
  on(name: "login", listener: (login: Login) => void): () => void { return this.session.on(name, listener); }

  /** 这个人在这个论坛的东西放哪儿（相对我们自己的文件夹） */
  private own(): string {
    const who = this.session.borrowed ? `t${createHash("sha256").update(process.env.GFORO_TOKEN ?? "").digest("hex").slice(0, 10)}` : this.session.person?.id;
    if (!who) throw new Problem("not_connected", { what: this.site });
    return `people/${siteName(this.site)}-${who}`;
  }
  get folder(): string {
    const folder = place(this.own());
    prepare(folder);
    return folder;
  }
  private seen(): Seen {
    const folder = this.own();
    if (this.seenOf?.folder !== folder) this.seenOf = { folder, seen: new Seen(folder) };
    return this.seenOf.seen;
  }

  /** 带着令牌发一次。令牌刚好被换掉或到期，自己换了再来 */
  private readonly plain = async <T>(path: string, ask: Ask = {}): Promise<T> => {
    for (let refused: string | undefined; ;) {
      const token = await this.session.token(refused, ask.signal);
      try {
        return (await call(this.site, `/open/v1${path}`, { onWait: this.options.onWait, ...ask, token })).body as T;
      } catch (error) {
        if (!(error instanceof Problem) || error.code !== "invalid_token" || refused) throw error;
        refused = token;
      }
    }
  };

  /** 要本人再点一次时先请人点，点好接着做 */
  private readonly request = async <T>(path: string, ask: Ask = {}): Promise<T> => {
    for (let asked = false; ; asked = true) {
      try {
        return await this.plain<T>(path, ask);
      } catch (error) {
        const why = toProblem(error);
        if ((why.code !== "approval_needed" && why.code !== "not_connected") || asked) throw why;
        await unless(ask.signal, this.approval(why));
      }
    }
  };

  private readonly approval = async (why: Problem): Promise<void> => {
    if (!this.options.onApproval) throw why;
    this.asking ??= this.options.onApproval(why, this).finally(() => { this.asking = null; });
    try {
      await this.asking;
    } catch (error) {
      const problem = toProblem(error);
      throw problem.code === "unknown" ? why : problem;
    }
  };

  approve(options: ApproveOptions): Promise<Me> {
    return this.session.approve(options, async (token) => (await call(this.site, "/open/v1/me", { token, signal: options.signal })).body as Me);
  }
  async forget({ signal }: Wait = {}): Promise<boolean> {
    this.live.stop();
    let own: string | null = null;
    try { own = this.own(); } catch { /* 没连过 */ }
    const told = await this.session.forget(signal);
    if (own) remove(own);
    return told;
  }
  async me({ fresh, signal }: Wait & { fresh?: boolean } = {}): Promise<Me> {
    if (!this.known || fresh) this.known = await this.request<Me>("/me", { signal });
    return this.known;
  }

  private page<T>(path: string, { signal, ...query }: Paging & Record<string, unknown> = {}): Promise<T> {
    return this.request<T>(path, { query: query as Ask["query"], signal });
  }
  boards: Client["boards"] = (options) => this.page("/boards", options);
  feed: Client["feed"] = (options) => this.page("/feed", options);
  post: Client["post"] = (id, options) => this.page(`/posts/${id}`, options);
  search: Client["search"] = <T>(q: string, type: string, options?: Paging): Promise<Page<T>> => this.page("/search", { ...options, q, type });
  topics: Client["topics"] = ({ q, following, signal } = {}) => this.page(following ? "/topics/following" : "/topics", { q: following ? undefined : q, signal });
  topicPosts: Client["topicPosts"] = (name, options) => this.page(`/topics/${encodeURIComponent(name)}/posts`, options);
  person: Client["person"] = (id, options) => this.page(`/users/${id}`, options);
  friends: Client["friends"] = (options) => this.page("/friends", options);
  waiting: Client["waiting"] = (options) => this.page("/friends/waiting", options);
  activity: Client["activity"] = (options) => this.page("/friends/activity", options);
  conversations: Client["conversations"] = (options) => this.page("/conversations", options);
  history: Client["history"] = (userId, options) => this.page(`/conversations/${userId}/messages`, options);
  notices: Client["notices"] = (options) => this.page("/notifications", options);

  private async change(path: string, on: boolean, { signal }: Wait = {}, json?: unknown): Promise<void> {
    await this.request(path, { method: on ? "PUT" : "DELETE", json: on ? json : undefined, signal });
  }
  like: Client["like"] = (what, on = true, options) => this.change("post" in what ? `/posts/${what.post}/like` : `/replies/${what.reply}/like`, on, options);
  react: Client["react"] = (what, kind, options) => this.change("post" in what ? `/posts/${what.post}/reaction` : `/replies/${what.reply}/reaction`, kind !== null, options, { kind });
  follow: Client["follow"] = (what, on = true, options) => this.change("user" in what ? `/users/${what.user}/follow` : "post" in what ? `/posts/${what.post}/follow` : "board" in what ? `/boards/${what.board}/follow` : `/topics/${encodeURIComponent(what.topic)}/follow`, on, options, "post" in what ? {} : undefined);
  readConversation: Client["readConversation"] = (userId, options) => this.change(`/conversations/${userId}/read`, true, options);
  readNotice: Client["readNotice"] = (id, options) => this.change(id === undefined ? "/notifications/read" : `/notifications/${id}/read`, true, options);
  upload(path: string, options: UploadOptions = {}) { return sendFile(this.request, path, options); }

  async picture(address: string, { most, signal }: Wait & { most: number }): Promise<Uint8Array> {
    const url = URL.canParse(address, this.site) ? new URL(address, this.site) : null;
    if (url?.origin !== this.site) throw new Problem("moved", { what: url?.origin });
    try {
      const response = await fetch(url, { redirect: "error", headers: { Accept: "image/*" }, signal: AbortSignal.any([AbortSignal.timeout(30_000), ...(signal ? [signal] : [])]) });
      if (!response.ok || !response.body) throw new Problem(response.status === 404 ? "not_found" : "unavailable", { status: response.status });
      const pieces: Uint8Array[] = [];
      let size = 0;
      for await (const piece of response.body as unknown as AsyncIterable<Uint8Array>) {
        size += piece.length;
        if (size > most) throw new Problem("file_too_large", { what: url.pathname });
        pieces.push(piece);
      }
      return new Uint8Array(Buffer.concat(pieces));
    } catch (error) {
      if (signal?.aborted) throw new Problem("cancelled");
      throw error instanceof Problem ? error : new Problem("unreachable", { what: this.site, detail: error instanceof Error ? error.message : String(error) });
    }
  }

  async close(): Promise<void> {
    await this.live.flush();
    this.live.stop();
  }
}

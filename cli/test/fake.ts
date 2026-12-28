import { createHash, randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import type { AddressInfo } from "node:net";
import type { Duplex } from "node:stream";
import type { ApprovalReason, Board, LiveEvent, Message, Notice, PostItem, Reply, Scope, User } from "../src/core/index.ts";

/**
 * 假的论坛，什么都在内存里：登录、开放接口、实时连接、收件箱，样子和真的一样，还能故意出错。
 * 测试里 new Fake().start()；自己试界面：node cli/test/fake.ts --port 4100，会有人陆续来说话。
 */
export type Person = User & { id: number; username: string; bio: string | null };
type Connection = { id: number; user: Person; device: string; name: string; access: string; refresh: string; old: { token: string; until: number } | null; accessUntil: number; approveBy: number; ended: ApprovalReason | null; place: string };
type Ticket = { device: string; code: string; until: number; state: "waiting" | "yes" | "no"; user: Person | null; name: string; deviceId: string; asked: number };
type Live = { stream: Duplex; connection: Connection; place: number[]; look: { boards: number[]; posts: number[] } };
type Happened = { place: number[]; to: number | "all"; board?: number; post?: number; event: Omit<LiveEvent, "id"> };
type Request = { method: string; path: string; key: string | undefined; at: number };

const GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
const random = (prefix: string) => prefix + randomBytes(32).toString("base64url").replace(/[-_]/g, "x");
const stamp = (at = Date.now()) => new Date(at).toISOString().replace(/\.\d+/, "");
const who = ({ id, username, name, avatar }: Person): User => ({ id, username, name, avatar });

export class Fake {
  readonly people: Person[] = [
    { id: 1, username: "azhe", name: "阿哲", avatar: null, bio: "喜欢看海" },
    { id: 2, username: "mochi", name: "麻糬 Mochi", avatar: null, bio: null },
    { id: 3, username: "lin", name: "小林", avatar: null, bio: null },
    { id: 4, username: "stranger", name: "路过的人", avatar: null, bio: null },
  ];
  /** 互相关注的 */
  /** 下一次连上时说离开得太久：错过的都不给，只说是哪几种 */
  tooLong: string[] = [];
  readonly friends = new Map<number, Set<number>>([[1, new Set([2, 3])], [2, new Set([1])], [3, new Set([1])]]);
  readonly boards: Board[] = [
    { id: 1, name: "闲聊", description: "什么都能说", anonymous: false, closesAt: null, posts: 2, replies: 3 },
    { id: 2, name: "前端开发", description: "网页和界面", anonymous: false, closesAt: null, posts: 1, replies: 0 },
    { id: 3, name: "匿名树洞", description: "没有人知道是你", anonymous: true, closesAt: null, posts: 0, replies: 0 },
  ];
  posts: (PostItem & { content: string; comments: Reply[]; answers: Reply[] })[] = [];
  /** 连上的人打开了哪几项 */
  scopes: Scope[] = ["read", "post", "message", "upload", "react", "notify"];
  messages: Message[] = [];
  notices: (Notice & { to: number })[] = [];
  uploads = new Map<string, { name: string; size: number; data: Buffer }>();
  connections: Connection[] = [];
  tickets: Ticket[] = [];
  live: Live[] = [];
  /** 收到过的请求，测试里看重试了几次、有没有带同一个编号 */
  requests: Request[] = [];
  private happened: Happened[] = [];
  private readonly done = new Map<string, { body: string; answer: unknown }>();
  private next = 100;
  private place = [Date.now(), 0, 0, 0, 0];
  private server: http.Server | null = null;
  private faults: { match: RegExp; how: "drop" | "drop-after" | number; times: number; body?: unknown }[] = [];
  site = "";

  // —— 设定
  accessSeconds = 3600;
  approveDays = 180;
  ticketSeconds = 600;
  interval = 1;
  pieceSize = 64 * 1024;
  /** 另外放在网站上的：安装脚本、工具本身 */
  pages = new Map<string, string | Buffer>();
  /** 连不上：正连着的也断 */
  down = false;

  constructor() {
    const [, mochi, lin] = this.people as [Person, Person, Person];
    this.addPost(mochi, 1, "周末去看海吗", "天气预报说是晴天。\n\n想去的在下面说一声 #周末\n\n- 带水\n- 带帽子\n\n剧透：||其实我已经买好票了||");
    this.addPost(lin, 2, "终端里也能发帖了", "试了一下 `gforo feed`，挺快的：\n\n```sh\ngforo feed\ngforo read 101\n```");
    this.addReply(lin, this.posts[0]!.id, "我去！几点集合？");
  }

  // —— 发生的事
  private step(which: 1 | 2 | 3 | 4, id: number): number[] {
    this.place = [...this.place];
    this.place[0] = Date.now();
    this.place[which] = id;
    return this.place;
  }
  private tell(happened: Happened) {
    this.happened.push(happened);
    for (const live of this.live) this.pour(live);
  }
  private wants({ connection, look }: Pick<Live, "connection" | "look">, { to, board, post }: Happened) {
    return to === connection.user.id || (to === "all" && (look.boards.includes(board ?? -1) || look.posts.includes(post ?? -1)));
  }
  private after(live: Pick<Live, "connection" | "look" | "place">): Happened[] {
    return this.happened.filter((one) => one.place.some((part, i) => i > 0 && part > (live.place[i] ?? 0)) && this.wants(live, one));
  }
  private pour(live: Live) {
    for (const one of this.after(live)) {
      live.place = one.place.map((part, i) => Math.max(part, live.place[i] ?? 0));
      this.frame(live.stream, JSON.stringify({ id: live.place.join("."), ...one.event }));
    }
  }

  addPost(author: Person, boardId: number, title: string, content: string): number {
    const id = this.next++;
    const post = { id, url: `/post/${id}`, title, excerpt: content.replace(/\s+/g, " ").slice(0, 80), content, author: who(author), boardId, createdAt: stamp(), lastReplyAt: null, likes: 0, replies: 0, pinned: false, featured: false, locked: false, play: null, via: null, comments: [], answers: [] };
    this.posts.push(post);
    const { content: _content, comments: _comments, answers: _answers, ...item } = post;
    this.tell({ place: this.step(3, id), to: "all", board: boardId, post: id, event: { type: "post", data: item } });
    return id;
  }
  addReply(author: Person, postId: number, content: string, extra: { to?: number; quote?: string } = {}): number {
    const post = this.posts.find((one) => one.id === postId)!, id = this.next++;
    const to = extra.to ? post.answers.find((one) => one.id === extra.to) : undefined;
    const reply: Reply = { id, author: who(author), to: to?.author ?? null, content, quote: extra.quote ?? null, createdAt: stamp(), likes: 0, liked: false, reactions: {}, via: null };
    if (extra.quote) post.comments.push(reply); else if (to) (to.replies ??= []).push(reply); else post.answers.push({ ...reply, replies: [] });
    post.replies++;
    const event = { type: "reply" as const, data: { id, url: `${post.url}#${id}`, author: who(author), content, createdAt: reply.createdAt, postId, postTitle: post.title } };
    this.tell({ place: this.step(4, id), to: "all", board: post.boardId, post: postId, event });
    if (post.author.id && post.author.id !== author.id) this.notify(post.author.id, "reply", author, { postId, postTitle: post.title, replyId: id, text: content });
    return id;
  }
  say(from: Person, to: Person, content: string): Message {
    const id = this.next++, message: Message = { id, from: from.id, to: to.id, content, createdAt: stamp(), mine: false, via: null };
    this.messages.push(message);
    this.tell({ place: this.step(2, id), to: to.id, event: { type: "message", data: { from: who(from), message } } });
    return message;
  }
  notify(to: number, type: Notice["type"], from: Person | null, more: Partial<Notice> = {}): void {
    const notice: Notice = { id: this.next++, type, from: from && who(from), postId: null, postTitle: null, replyId: null, text: null, createdAt: stamp(), read: false, ...more };
    this.notices.push({ ...notice, to });
    this.tell({ place: this.step(1, notice.id), to, event: { type: "notification", data: notice } });
  }

  // —— 人在网页上做的，和故意弄坏的
  /** 本人在网页上点“连上”。不写码就是最新的那张票 */
  click(user: Person = this.people[0]!, yes = true, code?: string): void {
    const ticket = this.tickets.findLast((one) => one.state === "waiting" && (!code || one.code === code));
    if (!ticket) throw new Error("nobody is waiting");
    ticket.state = yes ? "yes" : "no";
    ticket.user = user;
  }
  /** 有票就点 */
  clickSoon(user?: Person, yes = true): Promise<void> {
    return new Promise((resolve) => {
      const timer = setInterval(() => { if (this.tickets.some((one) => one.state === "waiting")) { clearInterval(timer); this.click(user, yes); resolve(); } }, 20);
    });
  }
  end(reason: ApprovalReason, user = this.people[0]!): void {
    for (const connection of this.connections) if (connection.user.id === user.id) { connection.ended = reason; connection.accessUntil = 0; }
    for (const live of [...this.live]) if (live.connection.user.id === user.id) this.closeLive(live, 4401, "token_revoked");
  }
  /** 让手上的短期令牌都到期 */
  expire(): void { for (const connection of this.connections) connection.accessUntil = 0; }
  /** 接下来 times 次碰到这个网址就出错。drop-after：其实做了，只是回答丢在半路 */
  fail(match: RegExp, how: "drop" | "drop-after" | number, times = 1, body?: unknown): void { this.faults.push({ match, how, times, body }); }
  cut(code?: number): void { for (const live of [...this.live]) if (code) this.closeLive(live, code, "test"); else { live.stream.destroy(); this.live = this.live.filter((one) => one !== live); } }
  setDown(down: boolean): void { this.down = down; if (down) this.cut(); }

  // —— 服务器
  start(port = 0): Promise<string> {
    const server = this.server = http.createServer((request, response) => { void this.answer(request, response); });
    server.on("upgrade", (request, stream) => this.join(request, stream));
    return new Promise((resolve) => server.listen(port, "127.0.0.1", () => { this.site = `http://127.0.0.1:${(server.address() as AddressInfo).port}`; resolve(this.site); }));
  }
  stop(): Promise<void> {
    this.cut();
    this.server?.closeAllConnections();
    return new Promise((resolve) => { if (this.server) this.server.close(() => resolve()); else resolve(); });
  }

  private async answer(request: http.IncomingMessage, response: http.ServerResponse) {
    const url = new URL(request.url!, this.site), method = request.method!, path = url.pathname;
    this.requests.push({ method, path, key: request.headers["idempotency-key"] as string | undefined, at: Date.now() });
    const page = this.pages.get(path);
    if (page !== undefined) return void response.writeHead(200, { "content-type": "text/plain; charset=utf-8" }).end(page);
    const fault = this.down ? { how: "drop" as const, times: 1, body: undefined } : this.faults.find((one) => one.times > 0 && one.match.test(`${method} ${path}`));
    if (fault && !this.down) fault.times--;
    const pieces: Buffer[] = [];
    try { for await (const piece of request) pieces.push(piece as Buffer); } catch { return; }
    if (fault?.how === "drop") return void request.socket.destroy();
    const send = (status: number, body?: unknown, headers: Record<string, string> = {}) => {
      if (fault?.how === "drop-after") return void request.socket.destroy();
      response.writeHead(status, { ...(body !== undefined && { "Content-Type": "application/json" }), ...headers });
      response.end(body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body));
    };
    if (typeof fault?.how === "number") return send(fault.how, fault.body ?? { error: { code: "server_error", message: "made up" } }, fault.how === 429 ? { "Retry-After": "1" } : {});
    const raw = Buffer.concat(pieces);
    if (path === "/connect/ok") return send(200, "<h1>Connect</h1>", { "Content-Type": "text/html" });
    if (path.startsWith("/oauth/")) return this.oauth(path, new URLSearchParams(raw.toString()), send);
    if (path.startsWith("/open/v1/")) return this.open(method, path.slice(8), url.searchParams, raw, request, send);
    send(404, "<h1>404</h1>", { "Content-Type": "text/html" });
  }

  private oauth(path: string, form: URLSearchParams, send: (status: number, body?: unknown) => void) {
    const refuse = (error: string, more = {}) => send(400, { error, error_description: "made up", ...more });
    if (path === "/oauth/device") {
      const letters = "BCDFGHJKLMNPQRSTVWXZ", pick = (from: string) => Array.from(randomBytes(4), (byte) => from[byte % from.length]).join("");
      const ticket: Ticket = { device: randomUUID(), code: `${pick(letters)}-${pick("0123456789")}`, until: Date.now() + this.ticketSeconds * 1000, state: "waiting", user: null, name: form.get("device_name") ?? "", deviceId: form.get("device_id") ?? "", asked: 0 };
      this.tickets.push(ticket);
      return send(200, { device_code: ticket.device, user_code: ticket.code, verification_uri: `${this.site}/connect/ok`, verification_uri_complete: `${this.site}/connect/ok?code=${ticket.code}`, expires_in: this.ticketSeconds, interval: this.interval });
    }
    if (path === "/oauth/revoke") {
      const connection = this.connections.find((one) => one.refresh === form.get("token") || one.access === form.get("token"));
      if (connection) { connection.ended = "revoked"; connection.accessUntil = 0; }
      return send(200, {});
    }
    if (form.get("grant_type") === "refresh_token") {
      const token = form.get("refresh_token"), connection = this.connections.find((one) => one.refresh === token || one.old?.token === token);
      if (!connection) return refuse("invalid_grant");
      if (connection.ended) return refuse("invalid_grant", { reason: connection.ended });
      if (connection.refresh !== token && connection.old!.until < Date.now()) { connection.ended = "reused"; return refuse("invalid_grant", { reason: "reused" }); }
      if (connection.approveBy < Date.now()) { connection.ended = "age"; return refuse("invalid_grant", { reason: "age" }); }
      connection.old = { token: connection.refresh, until: Date.now() + 60_000 };
      return send(200, this.fresh(connection));
    }
    const ticket = this.tickets.find((one) => one.device === form.get("device_code"));
    if (!ticket || ticket.until < Date.now()) return refuse("expired_token");
    if (ticket.state === "no") return refuse("access_denied");
    const early = Date.now() - ticket.asked < this.interval * 900;
    ticket.asked = Date.now();
    if (ticket.state === "waiting") return refuse(early ? "slow_down" : "authorization_pending");
    ticket.until = 0;
    // 同一台电脑、同一个人再来，接着用原来那条
    let connection = this.connections.find((one) => one.device === ticket.deviceId && one.user.id === ticket.user!.id);
    if (!connection) this.connections.push(connection = { id: this.next++, user: ticket.user!, device: ticket.deviceId, name: ticket.name, access: "", refresh: "", old: null, accessUntil: 0, approveBy: 0, ended: null, place: this.place.join(".") });
    Object.assign(connection, { ended: null, approveBy: Date.now() + this.approveDays * 86400_000 });
    send(200, this.fresh(connection));
  }
  private fresh(connection: Connection) {
    Object.assign(connection, { access: random("gf_"), refresh: random("gr_"), accessUntil: Date.now() + this.accessSeconds * 1000 });
    return { access_token: connection.access, token_type: "Bearer", expires_in: this.accessSeconds, refresh_token: connection.refresh, scope: "read post message upload react notify", approve_by: stamp(connection.approveBy) };
  }
  private holder(header: string | undefined) { return this.connections.find((one) => `Bearer ${one.access}` === header && one.accessUntil > Date.now() && !one.ended); }

  private open(method: string, path: string, query: URLSearchParams, raw: Buffer, request: http.IncomingMessage, send: (status: number, body?: unknown, headers?: Record<string, string>) => void) {
    const refuse = (status: number, code: string, more = {}) => send(status, { error: { code, message: code, ...more } });
    const connection = this.holder(request.headers.authorization);
    if (!connection) return refuse(401, request.headers.authorization ? "invalid_token" : "missing_token");
    const me = connection.user, page = Number(query.get("page") ?? 1), size = Number(query.get("size") ?? 20);
    const paged = <T>(items: T[]) => ({ items: items.slice((page - 1) * size, page * size), page, size, total: items.length });
    const json = () => JSON.parse(raw.toString() || "{}") as Record<string, never>;
    const item = ({ content: _c, comments: _m, answers: _a, ...rest }: Fake["posts"][number]) => rest;
    const mine = this.friends.get(me.id) ?? new Set<number>();
    const newest = [...this.posts].reverse();
    /** 带着编号的，做过就给上次的回答 */
    const once = (make: () => unknown) => {
      const key = request.headers["idempotency-key"] as string | undefined, before = key && this.done.get(key), said = `${path} ${raw.toString()}`;
      if (before) return before.body === said ? send(201, before.answer, { "Idempotent-Replay": "true" }) : refuse(422, "key_reused");
      const answer = make();
      if (key) this.done.set(key, { body: said, answer });
      send(201, answer);
    };
    let found: RegExpExecArray | null;
    const is = (wanted: string, pattern: RegExp) => method === wanted && (found = pattern.exec(path)) !== null;
    const id = () => Number(found![1]);

    if ((/^\/conversations/.test(path) && !this.scopes.includes("message")) || (/^\/notifications/.test(path) && !this.scopes.includes("notify"))) return refuse(403, "missing_scope");
    if (is("GET", /^\/me$/)) return send(200, { ...who(me), bio: me.bio, token: { name: "gforo 命令行", scopes: this.scopes, expiresAt: null } });
    if (is("GET", /^\/boards$/)) return send(200, this.boards);
    if (is("GET", /^\/feed$/)) return send(200, paged(newest.filter((post) => !query.get("board") || post.boardId === Number(query.get("board"))).filter((post) => query.get("sort") !== "friends" || mine.has(post.author.id ?? -1)).map(item)));
    if (is("GET", /^\/posts\/(\d+)$/)) {
      const post = this.posts.find((one) => one.id === id());
      return post ? send(200, { ...item(post), content: post.content, liked: false, reactions: {}, following: false, comments: post.comments, replies: paged(post.answers) }) : refuse(404, "not_found");
    }
    if (is("GET", /^\/search$/)) {
      const q = (query.get("q") ?? "").toLowerCase(), type = query.get("type") ?? "posts";
      if (type === "people") return send(200, paged(this.people.filter((one) => `${one.username} ${one.name}`.toLowerCase().includes(q)).map(who)));
      if (type === "replies") return send(200, paged(this.posts.flatMap((post) => post.answers.map((one) => ({ id: one.id, url: post.url, author: one.author, content: one.content, createdAt: one.createdAt, postId: post.id, postTitle: post.title }))).filter((one) => one.content.toLowerCase().includes(q))));
      return send(200, paged(newest.filter((post) => `${post.title} ${post.content}`.toLowerCase().includes(q)).map(item)));
    }
    if (is("GET", /^\/friends$/)) return send(200, paged(this.people.filter((one) => mine.has(one.id) && `${one.username} ${one.name}`.toLowerCase().includes((query.get("q") ?? "").toLowerCase())).map((one) => ({ user: who(one), since: stamp(), online: one.id === 2 }))));
    if (is("GET", /^\/friends\/waiting$/)) return send(200, paged([{ user: who(this.people[3]!), since: stamp(), online: null }].filter(({ user }) => !mine.has(user.id!) && user.id !== me.id)));
    if (is("GET", /^\/friends\/activity$/) || is("GET", /^\/topics/)) return send(200, []);
    if (is("GET", /^\/users\/(\d+)$/)) {
      const one = this.people.find((person) => person.id === id());
      return one ? send(200, { ...who(one), bio: one.bio, joinedAt: stamp(), following: 1, followers: 1, followedByMe: mine.has(one.id), followsMe: mine.has(one.id), friend: mine.has(one.id), online: null }) : refuse(404, "not_found");
    }
    const between = (other: number) => this.messages.filter((one) => (one.from === me.id && one.to === other) || (one.from === other && one.to === me.id)).map((one) => ({ ...one, mine: one.from === me.id })).reverse();
    if (is("GET", /^\/conversations$/)) return send(200, paged(this.people.filter((one) => between(one.id).length).map((one) => ({ user: who(one), lastMessage: between(one.id)[0], unread: 0 })).sort((a, b) => b.lastMessage!.id - a.lastMessage!.id)));
    if (is("GET", /^\/conversations\/(\d+)\/messages$/)) {
      const rows = between(id()).filter((one) => !query.get("before") || one.id < Number(query.get("before")));
      return send(200, { items: rows.slice(0, size), more: rows.length > size });
    }
    if (is("GET", /^\/notifications$/)) return send(200, paged(this.notices.filter((one) => one.to === me.id && (query.get("unread") !== "true" || !one.read)).map(({ to: _to, ...rest }) => rest).reverse()));
    if (is("GET", /^\/inbox$/)) {
      const at = { connection, look: { boards: [], posts: [] }, place: connection.place.split(".").map(Number) }, all = this.after(at), limit = Number(query.get("limit") ?? 50);
      const skipped = this.tooLong.splice(0);
      if (skipped.length) { all.length = 0; at.place = [...this.place]; }
      let place = at.place;
      const items = all.slice(0, limit).map((one) => { place = one.place.map((part, i) => Math.max(part, place[i] ?? 0)); return { id: place.join("."), ...one.event }; });
      return send(200, { items, next: place.join("."), more: all.length > limit, skipped });
    }
    if (is("PUT", /^\/inbox$/)) {
      const wanted = String(json().next).split(".").map(Number), had = connection.place.split(".").map(Number);
      if (wanted.length !== 5 || wanted.some(Number.isNaN)) return refuse(400, "invalid_request");
      connection.place = had.map((part, i) => Math.max(part, wanted[i]!)).join(".");
      return send(204);
    }
    if (is("PUT", /^\/(notifications|conversations)(\/\d+)?\/read$/)) {
      if (path.startsWith("/notifications")) for (const one of this.notices) if (one.to === me.id && (found![2] === undefined || one.id === Number(found![2].slice(1)))) one.read = true;
      return send(204);
    }
    if (is("POST", /^\/posts$/)) return once(() => { const { boardId, title, content } = json() as unknown as { boardId: number; title: string; content: string }; const made = this.addPost(me, boardId, title, content); return { id: made, url: `/post/${made}` }; });
    if (is("POST", /^\/posts\/(\d+)\/replies$/)) {
      if (!this.posts.some((one) => one.id === id())) return refuse(404, "not_found");
      return once(() => { const { content, to, quote } = json() as unknown as { content: string; to?: number; quote?: string }; const made = this.addReply(me, id(), content, { to, quote }); return { id: made, url: `/post/${id()}#${made}` }; });
    }
    if (is("POST", /^\/conversations\/(\d+)\/messages$/)) {
      const other = this.people.find((one) => one.id === id());
      if (!other) return refuse(404, "not_found");
      if (!mine.has(other.id)) return refuse(403, "not_friends");
      return once(() => ({ ...this.say(me, other, (json() as unknown as { content: string }).content), mine: true, via: "gforo 命令行" }));
    }
    if (is("PUT", /^\/users\/(\d+)\/follow$/)) { mine.add(id()); this.friends.set(me.id, mine); return send(204); }
    if (is("PUT", /\/(like|reaction|follow)$/) || is("DELETE", /\/(like|reaction|follow)$/)) return send(204);
    const saved = (key: string, name: string, length: number, image: boolean) => ({ key, url: `/file/${key}`, name, size: length, image, width: null, height: null, markdown: image ? `![${name}](/file/${key})` : `[${name}](/file/${key})` });
    if (is("POST", /^\/files$/)) {
      const name = /filename="([^"]*)"/.exec(raw.toString("latin1"))?.[1] ?? "file", key = randomUUID();
      const from = raw.indexOf("\r\n\r\n") + 4, data = raw.subarray(from, raw.lastIndexOf("\r\n--"));
      this.uploads.set(key, { name, size: data.length, data });
      return send(201, saved(key, Buffer.from(name, "latin1").toString(), data.length, true));
    }
    if (is("POST", /^\/uploads$/)) {
      const { name, size: length } = json() as unknown as { name: string; size: number }, key = randomUUID();
      this.uploads.set(key, { name, size: length, data: Buffer.alloc(0) });
      return send(201, { key, received: 0, pieceSize: this.pieceSize, file: null });
    }
    if (is("PUT", /^\/uploads\/([\w-]+)$/)) {
      const upload = this.uploads.get(found![1]!);
      if (!upload) return refuse(404, "not_found");
      if (Number(query.get("offset")) <= upload.data.length) upload.data = Buffer.concat([upload.data.subarray(0, Number(query.get("offset")) + 0 || (raw.length ? 0 : upload.data.length)), raw]);
      return send(200, { key: found![1], received: upload.data.length, pieceSize: this.pieceSize, file: upload.data.length === upload.size ? saved(found![1]!, upload.name, upload.size, false) : null });
    }
    refuse(404, "not_found");
  }

  // —— 实时连接
  private join(request: http.IncomingMessage, stream: Duplex) {
    stream.on("error", () => {});
    const url = new URL(request.url!, this.site);
    this.requests.push({ method: "WS", path: url.pathname + url.search, key: undefined, at: Date.now() });
    if (this.down || url.pathname !== "/open/v1/stream") return void stream.destroy();
    stream.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${createHash("sha1").update(request.headers["sec-websocket-key"] + GUID).digest("base64")}\r\n\r\n`);
    const connection = this.holder(request.headers.authorization), since = url.searchParams.get("since");
    const live: Live = { stream, connection: connection!, place: since ? since.split(".").map(Number) : [...this.place], look: { boards: [], posts: [] } };
    if (!connection) return this.closeLive(live, 4401, "invalid_token");
    if (since && !/^\d+(\.\d+){4}$/.test(since)) return this.closeLive(live, 4400, "invalid_since");
    const same = this.live.filter((one) => one.connection === connection);
    if (same.length >= 3) this.closeLive(same[0]!, 4429, "too_many_connections");
    this.live.push(live);
    stream.on("close", () => { this.live = this.live.filter((one) => one !== live); });
    const skipped = this.tooLong.splice(0);
    if (skipped.length) live.place = [...this.place];
    this.frame(stream, JSON.stringify({ id: live.place.join("."), type: "ready", data: { user: connection.user.username, token: connection.name, skipped } }));
    let waiting = Buffer.alloc(0);
    stream.on("data", (data: Buffer) => {
      waiting = Buffer.concat([waiting, data]);
      while (waiting.length >= 6) {
        const short = waiting[1]! & 127, head = short === 126 ? 4 : 2, length = short === 126 ? waiting.readUInt16BE(2) : short;
        if (waiting.length < head + 4 + length) return;
        const mask = waiting.subarray(head, head + 4), text = Buffer.from(waiting.subarray(head + 4, head + 4 + length).map((byte, i) => byte ^ mask[i & 3]!)).toString(), kind = waiting[0]! & 15;
        waiting = waiting.subarray(head + 4 + length);
        if (kind === 8) return void stream.end();
        if (kind !== 1) continue;
        const said = JSON.parse(text) as { type?: string; boards?: number[]; posts?: number[] };
        if (said.type !== "look") continue;
        live.look = { boards: said.boards ?? [], posts: said.posts ?? [] };
        this.frame(stream, JSON.stringify({ type: "looking", data: live.look }));
      }
    });
    this.pour(live);
  }
  private frame(stream: Duplex, text: string, kind = 1) {
    const content = Buffer.from(text), head = content.length < 126 ? Buffer.from([0x80 | kind, content.length]) : Buffer.from([0x80 | kind, 126, content.length >> 8, content.length & 255]);
    stream.write(Buffer.concat([head, content]));
  }
  private closeLive(live: Live, code: number, reason: string) {
    this.live = this.live.filter((one) => one !== live);
    live.stream.write(Buffer.concat([Buffer.from([0x88, 2 + reason.length, code >> 8, code & 255]), Buffer.from(reason)]));
    live.stream.end();
  }
}

if (process.argv[1]?.endsWith("fake.ts")) {
  const fake = new Fake(), port = Number(process.argv[process.argv.indexOf("--port") + 1]) || 4100;
  const [azhe, mochi, lin] = fake.people as [Person, Person, Person];
  await fake.start(port);
  console.log(`Fake forum on ${fake.site}. Start the tool with HOME=<an empty folder> and --site ${fake.site}. Every approval is clicked after 2 seconds.`);
  const lines = ["在吗？", "刚看到一只很大的橘猫，蹲在便利店门口，谁过去都要被看一眼", "haha this terminal thing is neat", "晚上一起吃饭？", "看这个：https://example.com/a/long/address?with=parameters", "👨‍👩‍👧 周末全家去看海"];
  setInterval(() => { if (fake.tickets.some((one) => one.state === "waiting" && one.until > Date.now())) setTimeout(() => { try { fake.click(); } catch { /* 点过了 */ } }, 2000); }, 1000);
  let turn = 0;
  setInterval(() => {
    const text = lines[turn % lines.length]!;
    if (turn % 4 === 3) fake.addReply(lin, fake.posts[0]!.id, text); else fake.say(turn % 3 ? mochi : lin, azhe, text);
    turn++;
  }, 7000);
}

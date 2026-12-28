import type { Board, Client, Conversation, Friend, Kind, LiveEvent, LiveState, Me, Message, Notice, Outgoing, Post, PostItem, Reply, ReplyHit, Scope, User } from "../core/index.ts";
import { Problem, toProblem } from "../core/index.ts";

export type RoomKey = "news" | "help" | "find" | `u${number}` | `b${number}` | `p${number}`;
/** 打开了没有：还没打开过、正在打开、好了、没打开（为什么） */
type Loading = "new" | "loading" | "ready" | Problem;

type Base = {
  key: RoomKey;
  loading: Loading;
  /** 前面还有更早的 */
  older: boolean;
  /** 正在往前翻 */
  digging: boolean;
  /** 正拿着的时候又来了新的 */
  again?: boolean;
  /** 有几条没看的 */
  unread: number;
  /** 最近一次有动静，毫秒 */
  at: number;
  /** 变了就加一，画的人靠它知道要不要重排 */
  version: number;
};
export type Chat = Base & { kind: "chat"; user: User & { id: number }; friend: boolean | null; online: boolean | null; messages: Message[]; /** 从哪一条开始是新的 */ freshFrom: number | null };
export type BoardItem = { at: number; post: PostItem; reply?: undefined } | { at: number; post?: undefined; reply: ReplyHit };
export type BoardRoom = Base & { kind: "board"; board: Board; items: BoardItem[]; page: number };
export type ThreadReply = { id: number; author: User; to: User | null; /** 匿名板块只说回复的是哪一条，不说是谁 */ toId?: number | null; content: string; quote: string | null; at: number; likes: number; liked: boolean; reactions: Record<string, number>; via: string | null; /** 楼里的 */ inner: boolean; mine?: boolean };
export type Thread = Base & { kind: "thread"; id: number; title: string; from: RoomKey | null; post: Post | null; replies: ThreadReply[]; page: number; total: number };
export type NewsItem = { key: string; at: number; notice?: Notice; post?: PostItem; reply?: ReplyHit; /** 离开太久，这几种前面少了一段 */ gap?: Kind[]; read: boolean };
export type News = Base & { kind: "news"; items: NewsItem[]; page: number };
export type Find = Base & { kind: "find"; query: string; posts: PostItem[]; replies: ReplyHit[]; people: User[] };
export type Help = Base & { kind: "help" };
export type Room = Chat | BoardRoom | Thread | News | Find | Help;

/** 这几种通知说的是帖子里多了一条回复 */
const ABOUT_REPLIES = new Set(["reply", "followed_post_reply", "mention", "quote"]);
/** 每个房间最多留这么多条在内存里，再早的翻到时重新去拿 */
const KEEP = 400;
/** 内存里最多留几个房间的内容 */
const ROOMS = 24;
const PRESENCE_MS = 60_000;

const stamp = (time: string | null | undefined) => (time && Date.parse(time)) || 0;
const fresh = <K extends Room["kind"]>(kind: K, key: RoomKey) => ({ kind, key, loading: "new" as Loading, older: false, digging: false, unread: 0, at: 0, version: 0 });

export type WorldEvents = {
  /** 人正看着这里的最下面 */
  watching: (room: Room) => boolean;
  /** 有东西变了，要重画 */
  changed: () => void;
  /** 有新的来了。room 是它在哪里；missed 是不在的时候来的 */
  arrived: (event: LiveEvent, room: Room, key: string, missed: boolean) => void;
  /** 离开太久，这几种没有一条条补上 */
  skipped: (kinds: Kind[]) => void;
  /** 发的东西有变化 */
  sent: (item: Outgoing) => void;
  state: (state: LiveState, before: LiveState) => void;
  /** 去拿东西时出错了，不影响别的 */
  problem: (problem: Problem, room: Room | null) => void;
};

/** 屏幕后面的一切：有哪些人、板块、消息。只管数据，不管怎么画。 */
export class World {
  readonly client: Client;
  me: Me | null = null;
  readonly rooms = new Map<RoomKey, Room>();
  chats: Chat[] = [];
  boards: BoardRoom[] = [];
  friends: Friend[] = [];
  readonly news: News = { ...fresh("news", "news"), items: [], page: 0 };
  /** 正在发的和没发成的，按房间放 */
  readonly outgoing = new Map<string, Outgoing>();
  /** 发好以后，这条消息在屏幕上还用原来的编号，不会跳一下 */
  readonly localIds = new Map<number, string>();
  /** 上次断在半路，说不准发出去没有的 */
  readonly unsure = new Set<string>();
  /** 不在的时候来了多少 */
  readonly missed = { messages: 0, replies: 0, posts: 0, others: 0 };
  private readonly events: WorldEvents;
  private readonly stops: (() => void)[] = [];
  private readonly ending = new AbortController();
  private presence: NodeJS.Timeout | undefined;
  private seen: Room[] = [];
  private before: LiveState;

  constructor(client: Client, events: WorldEvents) {
    this.client = client;
    this.events = events;
    this.before = client.live.state;
    this.rooms.set("news", this.news);
    this.rooms.set("help", fresh("help", "help") as Help);
    this.stops.push(
      client.live.on("event", (event, { missed }) => this.heard(event, missed)),
      client.live.on("skipped", (kinds) => this.skipped(kinds)),
      client.live.on("state", (state) => { const before = this.before; this.before = state; this.events.state(state, before); }),
      client.outbox.on("change", (item) => this.moved(item)),
    );
  }

  get signal(): AbortSignal { return this.ending.signal; }

  stop(): void {
    this.ending.abort();
    clearTimeout(this.presence);
    for (const stop of this.stops) stop();
  }

  private touch(room: Base | null = null): void {
    if (room) room.version++;
    this.events.changed();
  }

  /** 出错了告诉界面；自己取消的不算 */
  private failed(error: unknown, room: Room | null): Problem {
    const problem = toProblem(error);
    if (problem.code !== "cancelled") this.events.problem(problem, room);
    return problem;
  }

  // —— 打开时
  /** 我是谁 */
  async start(): Promise<Me> {
    this.me = await this.client.me({ signal: this.signal });
    this.touch();
    return this.me;
  }

  /** 连上时没打开的那几项，不去要，也不用等着出错 */
  can(scope: Scope): boolean {
    return !this.me || this.me.token.scopes.includes(scope);
  }

  /** 他可能刚去网页上打开了一项。回到这个窗口时看一眼，打开了就接着来 */
  async recheck(): Promise<boolean> {
    if (this.can("message") && this.can("notify") && this.can("read")) return false;
    try {
      const before = this.me!.token.scopes.join();
      this.me = await this.client.me({ fresh: true, signal: this.signal });
      if (this.me.token.scopes.join() === before) return false;
      await this.lists();
      return true;
    } catch { return false; }
  }

  /** 左边的几样，一起拿。哪样拿不到都不耽误别的 */
  async lists(): Promise<void> {
    const signal = this.signal;
    const jobs = [
      ...(this.can("message") ? [this.client.conversations({ size: 50, signal }).then(({ items }) => this.setChats(items))] : []),
      this.client.boards({ signal }).then((boards) => this.setBoards(boards)),
      this.client.friends({ size: 50, signal }).then(({ items }) => { this.friends = items; this.meet(); }),
      ...(this.can("notify") ? [this.client.notices({ unread: true, size: 50, signal }).then(({ items }) => { for (const notice of items) this.addNotice(notice); this.count(); })] : []),
    ];
    const results = await Promise.allSettled(jobs);
    for (const item of this.client.outbox.left()) {
      if (!item.sure) this.unsure.add(item.id);
      this.outgoing.set(item.id, item.state === "failed" ? item : { ...item, state: "failed" });
      const room = this.roomFor(item);
      if (room) this.touch(room);
    }
    this.watchPresence();
    this.touch();
    const broken = results.find((result) => result.status === "rejected");
    if (broken) this.failed(broken.reason, null);
  }

  private setChats(items: Conversation[]): void {
    for (const { user, lastMessage, unread } of items) {
      if (user?.id == null) continue;
      const chat = this.chat({ ...user, id: user.id });
      chat.user = { ...user, id: user.id };
      chat.unread = unread;
      chat.at = Math.max(chat.at, stamp(lastMessage?.createdAt));
      if (!this.chats.includes(chat)) this.chats.push(chat);
    }
    this.sortChats();
  }

  private sortChats(): void {
    this.chats.sort((a, b) => b.at - a.at);
  }

  private setBoards(boards: Board[]): void {
    this.boards = boards.map((board) => {
      const known = this.rooms.get(`b${board.id}`);
      if (known?.kind === "board") { known.board = board; return known; }
      const room: BoardRoom = { ...fresh("board", `b${board.id}`), board, items: [], page: 0 };
      this.rooms.set(room.key, room);
      return room;
    });
  }

  /** 好友在不在线，记到聊天里 */
  private meet(): void {
    for (const { user, online } of this.friends) {
      const chat = user.id !== null && this.rooms.get(`u${user.id}`);
      if (chat && chat.kind === "chat") { chat.online = online; chat.friend = true; }
    }
  }

  private watchPresence(): void {
    clearTimeout(this.presence);
    this.presence = setTimeout(() => void this.lookForFriends(), PRESENCE_MS);
    this.presence.unref();
  }
  /** 谁在线没有推送，隔一会儿问一次。窗口不在前面时不问 */
  watching = true;
  async lookForFriends(): Promise<void> {
    if (this.watching && this.client.live.state.is === "on") {
      try {
        const { items } = await this.client.friends({ size: 50, signal: this.signal });
        const was = this.friends.map(({ user, online }) => `${user.id}${online}`).join();
        this.friends = items;
        this.meet();
        if (was !== items.map(({ user, online }) => `${user.id}${online}`).join()) this.touch();
      } catch { /* 下次再问 */ }
    }
    if (!this.signal.aborted) this.watchPresence();
  }

  // —— 房间
  chat(user: User & { id: number }): Chat {
    const known = this.rooms.get(`u${user.id}`);
    if (known?.kind === "chat") return known;
    const friend = this.friends.find((one) => one.user.id === user.id);
    const chat: Chat = { ...fresh("chat", `u${user.id}`), user, friend: friend ? true : null, online: friend?.online ?? null, messages: [], freshFrom: null };
    this.rooms.set(chat.key, chat);
    return chat;
  }

  thread(id: number, title: string, from: RoomKey | null): Thread {
    const known = this.rooms.get(`p${id}`);
    if (known?.kind === "thread") { known.from = from ?? known.from; return known; }
    const thread: Thread = { ...fresh("thread", `p${id}`), id, title, from, post: null, replies: [], page: 0, total: 0 };
    this.rooms.set(thread.key, thread);
    return thread;
  }

  /** 人打开了这里：没拿过的去拿，拿过的看看有没有漏的 */
  async open(room: Room): Promise<void> {
    this.seen = [room, ...this.seen.filter((one) => one !== room)];
    for (const old of this.seen.splice(ROOMS)) this.empty(old);
    if (room.kind === "help") return;
    if (room.loading === "loading") return;
    const first = room.loading !== "ready";
    if (first) { room.loading = "loading"; this.touch(room); }
    try {
      if (room.kind === "chat") await this.readChat(room);
      else if (room.kind === "board") await this.readBoard(room);
      else if (room.kind === "thread") await this.readThread(room);
      else if (room.kind === "news" && first) await this.readNews(room);
      room.loading = "ready";
      // 正拿着的时候又来了新的，可能刚好没拿到，再看一眼
      if (room.again) { room.again = false; return this.open(room); }
    } catch (error) {
      const problem = this.failed(error, room);
      if (first) room.loading = problem;
    }
    this.touch(room);
  }

  /** 太久没看的，内容扔掉，省内存。没读的数留着 */
  private empty(room: Room): void {
    if (room.kind === "chat") room.messages = [];
    else if (room.kind === "board") { room.items = []; room.page = 0; }
    else if (room.kind === "thread") { this.rooms.delete(room.key); return; }
    else return;
    room.loading = "new";
    room.older = false;
    room.version++;
  }

  /** 中间少了一段：已经打开过的都不完整了，扔掉，下次看时重新拿。在“动静”里留个记号 */
  private skipped(kinds: Kind[]): void {
    const holed = (room: Room) => (room.kind === "chat" ? kinds.includes("message") : (room.kind === "board" || room.kind === "thread") && (kinds.includes("post") || kinds.includes("reply")));
    for (const [at, room] of this.seen.entries()) if (holed(room) && !(at === 0 && room.kind === "thread")) this.empty(room);
    if (kinds.includes("notification")) { this.news.items = []; this.news.page = 0; if (this.news.loading !== "loading") this.news.loading = "new"; else this.news.again = true; }
    this.addNews({ key: `gap ${Date.now()}`, at: Date.now(), gap: kinds, read: true });
    this.touch(this.news);
    this.events.skipped(kinds);
  }

  private async readChat(chat: Chat): Promise<void> {
    const had = chat.messages.at(-1)?.id ?? 0;
    const { items, more } = await this.client.history(chat.user.id, { size: 50, signal: this.signal });
    const oldest = items.at(-1)?.id ?? 0;
    // 离开很久，中间接不上了，就从新的这一段重新开始
    if (had && oldest > had && more) chat.messages = [];
    if (!chat.messages.length) chat.older = more;
    this.addMessages(chat, items);
    if (chat.unread > 0 && chat.freshFrom === null) chat.freshFrom = chat.messages.filter((message) => !message.mine).at(-chat.unread)?.id ?? null;
    if (chat.friend !== true) {
      const profile = await this.client.person(chat.user.id, { signal: this.signal }).catch(() => null);
      if (profile) { chat.friend = profile.friend; chat.online = profile.online; }
    }
  }

  private addMessages(chat: Chat, messages: Message[]): Message[] {
    const known = new Set(chat.messages.map(({ id }) => id)), added = messages.filter(({ id }) => !known.has(id));
    if (added.length) {
      chat.messages = [...chat.messages, ...added].sort((a, b) => a.id - b.id);
      chat.at = Math.max(chat.at, stamp(chat.messages.at(-1)?.createdAt));
      chat.version++;
    }
    return added;
  }

  /** 往前翻一页 */
  async dig(room: Room): Promise<void> {
    if (!room.older || room.digging || room.loading !== "ready") return;
    room.digging = true;
    this.touch(room);
    try {
      if (room.kind === "chat") {
        const { items, more } = await this.client.history(room.user.id, { before: room.messages[0]?.id, size: 50, signal: this.signal });
        room.older = more;
        this.addMessages(room, items);
      } else if (room.kind === "board") {
        const { items, total, size } = await this.client.feed({ board: room.board.id, sort: "latest", page: room.page + 1, size: 20, signal: this.signal });
        room.page++;
        room.older = room.page * size < total && items.length > 0;
        this.addPosts(room, items);
      } else if (room.kind === "news") {
        const { items, total, size } = await this.client.notices({ page: room.page + 1, size: 30, signal: this.signal });
        room.page++;
        room.older = room.page * size < total && items.length > 0;
        for (const notice of items) this.addNotice(notice);
      }
    } catch (error) {
      this.failed(error, room);
    }
    room.digging = false;
    this.touch(room);
  }

  private async readBoard(room: BoardRoom): Promise<void> {
    const { items, total, size } = await this.client.feed({ board: room.board.id, sort: "latest", page: 1, size: 20, signal: this.signal });
    if (room.page === 0) { room.page = 1; room.older = size < total; }
    this.addPosts(room, items);
  }

  private addPosts(room: BoardRoom, posts: PostItem[]): void {
    for (const post of posts) {
      const at = room.items.findIndex((item) => item.post?.id === post.id), item: BoardItem = { at: stamp(post.createdAt), post };
      if (at >= 0) room.items[at] = item;
      else room.items.push(item);
    }
    room.items.sort((a, b) => a.at - b.at);
    if (room.items.length > KEEP * 1.5) room.items = room.items.slice(-KEEP);
    room.version++;
  }

  private static flat(reply: Reply, inner = false): ThreadReply[] {
    const one: ThreadReply = { id: reply.id, author: reply.author, to: reply.to, toId: (reply as { replyToId?: number | null }).replyToId ?? null, content: reply.content, quote: reply.quote, at: stamp(reply.createdAt), likes: reply.likes, liked: reply.liked, reactions: reply.reactions, via: reply.via, inner };
    return [one, ...(reply.replies ?? []).flatMap((child) => World.flat(child, true))];
  }

  private async readThread(room: Thread): Promise<void> {
    // 看过的那几页重新看一遍，新的接在后面
    const page = Math.max(1, room.page), post = await this.client.post(room.id, { page, size: 20, signal: this.signal });
    room.page = page;
    this.putPost(room, post);
  }

  private putPost(room: Thread, post: Post): void {
    const { replies, comments } = post;
    room.title = post.title;
    room.total = replies.total;
    if (!room.post || replies.page === 1) room.post = post;
    else room.post = { ...post, comments: room.post.comments };
    const found = [...(replies.page === 1 ? comments.flatMap((reply) => World.flat(reply)) : []), ...replies.items.flatMap((reply) => World.flat(reply))];
    const known = new Map(room.replies.map((reply, index) => [reply.id, index]));
    for (const reply of found) {
      const at = known.get(reply.id);
      if (at === undefined) room.replies.push(reply);
      else room.replies[at] = { ...reply, mine: room.replies[at].mine };
    }
    room.version++;
  }

  /** 还没显示的回复有几页 */
  static pagesLeft(room: Thread): boolean {
    return room.post !== null && room.page * room.post.replies.size < room.total;
  }

  /** 往后翻一页回复 */
  async more(room: Thread): Promise<void> {
    if (room.digging || room.loading !== "ready" || !World.pagesLeft(room)) return;
    room.digging = true;
    this.touch(room);
    try {
      this.putPost(room, await this.client.post(room.id, { page: room.page + 1, size: 20, signal: this.signal }));
      room.page++;
    } catch (error) {
      this.failed(error, room);
    }
    room.digging = false;
    this.touch(room);
  }

  private async readNews(room: News): Promise<void> {
    const { items, total, size } = await this.client.notices({ page: 1, size: 30, signal: this.signal });
    room.page = 1;
    room.older = size < total;
    for (const notice of items) this.addNotice(notice);
    this.count();
  }

  private addNotice(notice: Notice): NewsItem | null {
    // 私信有自己的地方，不在这里再说一遍
    if (notice.type === "message") return null;
    return this.addNews({ key: `n${notice.id}`, at: stamp(notice.createdAt), notice, read: notice.read });
  }

  private addNews(item: NewsItem): NewsItem {
    const { items } = this.news, at = items.findIndex(({ key }) => key === item.key);
    if (at >= 0) items.splice(at, 1);
    let place = items.length;
    while (place > 0 && items[place - 1].at > item.at) place--;
    items.splice(place, 0, item);
    if (items.length > KEEP) items.shift();
    this.news.version++;
    return item;
  }

  private count(): void {
    this.news.unread = this.news.items.filter(({ read }) => !read).length;
  }

  async find(query: string): Promise<Find> {
    const room: Find = { ...fresh("find", "find"), loading: "loading", query, posts: [], replies: [], people: [] };
    this.rooms.set("find", room);
    this.touch();
    const signal = this.signal;
    const [posts, replies, people] = await Promise.allSettled([this.client.search(query, "posts", { signal }), this.client.search(query, "replies", { signal }), this.client.search(query, "people", { signal })]);
    if (posts.status === "fulfilled") room.posts = posts.value.items;
    if (replies.status === "fulfilled") room.replies = replies.value.items;
    if (people.status === "fulfilled") room.people = people.value.items;
    room.loading = posts.status === "rejected" && replies.status === "rejected" ? this.failed(posts.reason, room) : "ready";
    this.touch(room);
    return room;
  }

  // —— 来了新的
  private heard(event: LiveEvent, missed: boolean): void {
    if (event.type === "message") {
      const { from, message } = event.data;
      // 没有地方可以放的，不会再画出来，就当看过了
      if (from?.id == null) return this.client.live.shown(event);
      const chat = this.chat({ ...from, id: from.id });
      if (!this.chats.includes(chat)) this.chats.push(chat);
      const known = chat.messages.some(({ id }) => id === message.id);
      // 还没打开过的，打开时会从头拿，这里只记数
      if (chat.loading === "ready") this.addMessages(chat, [message]);
      else if (chat.loading === "loading") chat.again = true;
      if (chat.messages.length > KEEP * 1.5) { chat.messages = chat.messages.slice(-KEEP); chat.older = true; }
      chat.at = Math.max(chat.at, stamp(message.createdAt));
      if (missed) this.missed.messages++;
      if (!known && !missed) chat.unread++;
      this.sortChats();
      this.touch(chat);
      this.events.arrived(event, chat, `m${message.id}`, missed);
    } else if (event.type === "notification") {
      const item = this.addNotice(event.data);
      if (!item) return this.client.live.shown(event);
      // 说的就是眼前这个帖子里刚来的回复，不用再说一遍
      const { postId, type } = event.data, thread = postId ? this.rooms.get(`p${postId}`) : undefined;
      if (!missed && !item.read && thread && this.events.watching(thread) && ABOUT_REPLIES.has(type)) {
        item.read = true;
        this.client.readNotice(event.data.id, { signal: this.signal }).catch(() => {});
        this.client.live.shown(event);
        return this.touch(this.news);
      }
      if (missed) this.missed.others++;
      this.count();
      this.touch(this.news);
      this.events.arrived(event, this.news, item.key, missed);
    } else if (event.type === "post") {
      const post = event.data, board = this.rooms.get(`b${post.boardId}`);
      if (missed) this.missed.posts++;
      if (board?.kind === "board") {
        const known = board.items.some((item) => item.post?.id === post.id);
        if (board.loading === "ready") this.addPosts(board, [post]);
        else if (board.loading === "loading") board.again = true;
        if (!known) board.unread++;
        board.at = Math.max(board.at, stamp(post.createdAt));
        this.touch(board);
        this.events.arrived(event, board, `p${post.id}`, missed);
      } else this.client.live.shown(event);
    } else if (event.type === "reply") {
      const reply = event.data, thread = this.rooms.get(`p${reply.postId}`), boards = this.boards.filter(({ items }) => items.some((item) => item.post?.id === reply.postId));
      if (missed) this.missed.replies++;
      for (const board of boards) {
        if (board.items.some((item) => item.reply?.id === reply.id)) continue;
        const parent = board.items.find((item) => item.post?.id === reply.postId);
        if (parent?.post) parent.post = { ...parent.post, replies: parent.post.replies + 1 };
        board.items.push({ at: Math.max(stamp(reply.createdAt), board.items.at(-1)?.at ?? 0), reply });
        if (!thread || !this.events.watching(thread)) board.unread++;
        board.version++;
      }
      if (thread?.kind === "thread" && thread.loading === "loading") thread.again = true;
      if (thread?.kind === "thread" && thread.loading === "ready") {
        if (!thread.replies.some(({ id }) => id === reply.id)) {
          thread.replies.push({ id: reply.id, author: reply.author, to: null, content: reply.content, quote: null, at: stamp(reply.createdAt), likes: 0, liked: false, reactions: {}, via: null, inner: false });
          thread.unread++;
          thread.version++;
        }
      }
      this.events.changed();
      const room = thread ?? boards[0] ?? this.news;
      if (room === this.news) this.addNews({ key: `r${reply.id}`, at: stamp(reply.createdAt), reply, read: false });
      if (room === this.news) this.count();
      this.events.arrived(event, room, `r${reply.id}`, missed);
    }
  }

  /** 看过了：数清零，告诉论坛 */
  read(room: Room): void {
    if (room.unread === 0) return;
    room.unread = 0;
    if (room.kind === "chat") {
      this.client.live.shownMessages(room.messages.slice(-50).filter(({ mine }) => !mine).map(({ id }) => id));
      this.client.readConversation(room.user.id, { signal: this.signal }).catch(() => {});
    } else if (room.kind === "news") {
      for (const item of room.items) item.read = true;
      room.version++;
      this.client.readNotice(undefined, { signal: this.signal }).catch(() => {});
    }
    this.events.changed();
  }

  // —— 发出去的
  /** 这一件该显示在哪个房间 */
  roomFor({ draft }: Outgoing): Room | null {
    if (draft.kind === "message") return this.rooms.get(`u${draft.userId}`) ?? null;
    if (draft.kind === "reply") return this.rooms.get(`p${draft.postId}`) ?? null;
    return this.rooms.get(`b${draft.boardId}`) ?? null;
  }

  waitingIn(room: Room): Outgoing[] {
    return [...this.outgoing.values()].filter((item) => this.roomFor(item) === room).sort((a, b) => a.at - b.at);
  }

  private moved(item: Outgoing): void {
    const room = this.roomFor(item);
    if (item.state === "sent") {
      this.outgoing.delete(item.id);
      this.unsure.delete(item.id);
      if (room?.kind === "chat" && item.result && "mine" in item.result) {
        const message = { ...item.result, mine: true };
        this.localIds.set(message.id, item.id);
        this.addMessages(room, [message]);
        room.at = Math.max(room.at, stamp(message.createdAt));
        if (!this.chats.includes(room)) this.chats.push(room);
        this.sortChats();
      } else if (room?.kind === "thread" && item.draft.kind === "reply" && item.result && this.me) {
        const { me, draft, result } = { me: this.me, draft: item.draft, result: item.result };
        this.localIds.set(-result.id, item.id);
        const anonymous = room.post?.author.anonymous === true;
        const to = draft.to === undefined ? null : room.replies.find(({ id }) => id === draft.to)?.author ?? null;
        if (!room.replies.some(({ id }) => id === result.id))
          room.replies.push({ id: result.id, author: anonymous ? { id: null, username: null, name: null, avatar: null, anonymous: true, alias: -1 } : me, to, content: draft.content, quote: draft.quote ?? null, at: item.at, likes: 0, liked: false, reactions: {}, via: null, inner: draft.to !== undefined, mine: true });
        if (room.post) room.total++;
      } else if (room?.kind === "board") void this.open(room);
    } else this.outgoing.set(item.id, item);
    if (this.localIds.size > 500) this.localIds.delete(this.localIds.keys().next().value!);
    this.touch(room);
    this.events.sent(item);
  }

  drop(id: string): void {
    const item = this.outgoing.get(id);
    this.outgoing.delete(id);
    this.unsure.delete(id);
    this.client.outbox.discard(id);
    if (item) this.touch(this.roomFor(item));
  }

  // —— 赞、表情、关注。先改屏幕上的，不成再改回来
  async like(room: Room, id: number, isPost: boolean): Promise<boolean> {
    const target = isPost ? (room.kind === "thread" ? room.post : null) : room.kind === "thread" ? room.replies.find((reply) => reply.id === id) : null;
    const item = isPost && room.kind === "board" ? room.items.find((one) => one.post?.id === id)?.post : null;
    const on = !(target?.liked ?? false), change = (by: 1 | -1, liked: boolean) => {
      if (target) { target.liked = liked; target.likes = Math.max(0, target.likes + by); }
      if (item) item.likes = Math.max(0, item.likes + by);
      this.touch(room);
    };
    change(on ? 1 : -1, on);
    try {
      await this.client.like(isPost ? { post: id } : { reply: id }, on, { signal: this.signal });
      return on;
    } catch (error) {
      change(on ? -1 : 1, !on);
      throw error;
    }
  }
}

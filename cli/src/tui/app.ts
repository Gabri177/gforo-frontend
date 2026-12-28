import { execFile } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { type Client, hasBrowser, type Kind, type LiveEvent, type LiveState, openBrowser, type Outgoing, Problem, type Scope, type Ticket, toProblem, type User } from "../core/index.ts";
import { saveSettings } from "../setup/setup.ts";
import { clock as clockText } from "../text/time.ts";
import { lang, type Lang, langNamed, setLang, w } from "../text/words.ts";
import type { Ripple } from "./art.ts";
import type { Target } from "./blocks.ts";
import { Editor } from "./editor.ts";
import { clean, cleanLine } from "./engine/clean.ts";
import type { Input } from "./engine/keys.ts";
import { Frame } from "./engine/screen.ts";
import { Terminal } from "./engine/terminal.ts";
import { fileItems, fileNamed, filesIn } from "./files.ts";
import { brief, type Thing } from "./markdown.ts";
import { commandMenu, commandNamed, isRoomKey, type Item, languageItems, mentionMenu, type Menu, placeItems, reactionItems, themeItems } from "./menus.ts";
import { reducedMotion } from "./motion.ts";
import { nameOf, seedOf } from "./names.ts";
import { hoursIn, isQuiet, Prefs } from "./prefs.ts";
import { canPreview, type Picture, preview } from "./preview.ts";
import { type Span, span } from "./rich.ts";
import { drawScene, type Layout } from "./scene.ts";
import { View } from "./stream.ts";
import { Teller } from "./tell.ts";
import { type Theme, themeOf } from "./themes.ts";
import { type CommandName, type Words, wordsIn } from "./words.ts";
import { type Room, type RoomKey, type Thread, World } from "./world.ts";

export type Focus = "input" | "stream" | "list";
/** 水面上漂着的一句话 */
export type Notice = { spans: Span[]; until: number; room?: RoomKey };
type Action = { /** 按哪个键 */ key: string; /** 写给人看的键名 */ name: string; label: string; run: () => void };
/** 要人决定的一件事，出现在输入框上面。Esc 总是“算了” */
export type Card = { title: string; body: Span[][]; actions: Action[]; bad?: boolean; cancel?: () => void };
export type Writing = { editor: Editor; files: string[]; replyTo: { id: number; name: string } | null };
/** 临时借用输入框问一句：去哪儿、搜什么 */
export type Asking = { prompt: string; editor: Editor; found: User[]; done: (text: string) => void; places: boolean; /** 回车按得比论坛回答得快：一找到就过去 */ hurry?: boolean };
export type Step = { label: string; done: string | null; bad?: boolean };

/** 后端定的，一条最多多少字 */
const MOST = { message: 500, reply: 2000, inner: 500, title: 50, post: 5000 };
/** 粘贴这么多就先问一句 */
const BIG = { lines: 10, chars: 400 };
const NOTICE_MS = 7000, SENT_MS = 2500, AGAIN_MS = 2000, HOLD_MS = 650, ARRIVE_MS = 340, FLOW_MS = 160;
/** 一秒里来得比这个多，就不做动效了 */
const CROWD = 5;
/** 终端问一句要这么久才回答的，算慢。就在这台电脑上的，那多半只是刚打开时忙 */
const SLOW_MS = { far: 120, here: 500 };
/** 打开这么久还什么都没拿到，也先让人进去 */
const PATIENCE_MS = 2500, EARLY = 500;

export class App {
  readonly client: Client;
  readonly world: World;
  readonly terminal: Terminal;
  readonly teller: Teller;
  words: Words = wordsIn(lang);
  lang: Lang = lang;
  prefs: Prefs | null = null;
  theme: Theme;
  room: Room;
  focus: Focus = "input";
  /** 窄的时候一次只看一边 */
  pane: "list" | "main" = "main";
  menu: Menu | null = null;
  card: Card | null = null;
  asking: Asking | null = null;
  notice: Notice | null = null;
  picture: Picture | null = null;
  pictureShown = false;
  /** 快写满时，还剩多少字 */
  count: Span[] | null = null;
  /** 打开时的几步。null 是已经进来了 */
  steps: Step[] | null = null;
  stepsDone = 0;
  /** 窗口在不在前面，终端没说过就是 null */
  focused: boolean | null = null;
  motion = true;
  ripples: Ripple[] = [];
  /** 刚到的，还在解开 */
  readonly arriving = new Map<string, number>();
  readonly justSent = new Set<string>();
  readonly revealed = new Set<string>();
  /** 左边选中的是第几个，展开了哪几段 */
  listAt: string | null = null;
  readonly unfolded = new Set<string>();
  layout: Layout | null = null;
  targets = new Map<string, Target>();
  /** 换地方、换主题时，旧的画面像水一样退掉 */
  flow: { from: Frame; at: number; whole: boolean } | null = null;
  /** 打开以后要从哪一条看起 */
  readonly wishes = new Map<RoomKey, { key: string; select?: boolean }>();
  private readonly views = new Map<RoomKey, View>();
  private readonly writings = new Map<RoomKey, Writing>();
  private readonly said: string[] = [];
  private recalling: { at: number; draft: string } | null = null;
  private waiting: LiveEvent[] = [];
  private recent: number[] = [];
  private alarm: { at: number; timer: NodeJS.Timeout } | null = null;
  private lastInterrupt = 0;
  private approving: AbortController | null = null;
  private pastedBig = false;
  private readonly following = new Map<RoomKey, boolean>();
  private wheel: { way: "up" | "down"; at: number; timer: NodeJS.Timeout | null } | null = null;
  private asked: { query: string; timer: NodeJS.Timeout; stop: AbortController } | null = null;
  private finish: (how: "left" | "again") => void = () => {};

  constructor(client: Client, env: NodeJS.ProcessEnv = process.env) {
    this.client = client;
    this.terminal = new Terminal({
      input: (input) => this.heard(input),
      draw: (frame, now) => this.draw(frame, now),
      learned: () => { this.pickTheme(); this.slowDown(); this.terminal.invalidate(true); },
      ended: () => this.leave(),
    }, env);
    this.teller = new Teller(this.terminal);
    this.world = new World(client, {
      changed: () => this.terminal.invalidate(),
      arrived: (event, room, key, missed) => this.arrived(event, room, key, missed),
      watching: (room) => this.watching(room),
      skipped: (kinds) => { this.missing = kinds; if (!this.steps) this.tellMissing(); },
      sent: (item) => this.sentChanged(item),
      state: (state, before) => this.stateChanged(state, before),
      problem: (problem, room) => this.trouble(problem, room),
    });
    this.room = this.world.news;
    this.theme = themeOf(undefined);
  }

  // —— 进来和离开
  /** 返回 again：换了一个人登录，要从头打开 */
  async run(chatWith?: number): Promise<"left" | "again"> {
    const ended = new Promise<"left" | "again">((resolve) => { this.finish = resolve; });
    this.chatWith = chatWith;
    this.settings();
    const save = () => this.prefs?.save();
    process.on("exit", save);
    process.on("uncaughtExceptionMonitor", save);
    try {
      const [still] = await Promise.all([reducedMotion(this.terminal.env), this.terminal.enter()]);
      this.motion = this.prefs?.get("effects") !== false && !still;
      this.slowDown();
      if (this.prefs?.get("mouse")) this.terminal.setMouse(true);
      if (this.motion) this.steps = [{ label: this.words.connecting, done: null }, { label: this.words.who, done: null }, { label: this.words.missed, done: null }];
      this.terminal.invalidate();
      this.begin();
      return await ended;
    } finally {
      this.approving?.abort();
      if (this.alarm) clearTimeout(this.alarm.timer);
      if (this.asked) { clearTimeout(this.asked.timer); this.asked.stop.abort(); }
      this.terminal.leave();
      this.world.stop();
      this.prefs?.save();
      process.off("exit", save);
      process.off("uncaughtExceptionMonitor", save);
    }
  }

  /** 上次选的主题这些，连上以后才知道是谁的 */
  private settings(): void {
    try { this.prefs ??= new Prefs(this.client.folder); } catch { /* 还没连上，或者写不了，记不住也能用 */ }
    this.pickTheme();
  }

  private chatWith: number | undefined;
  private begun = false;
  /** 这台电脑还没连过，就先请本人点一下，点完再走那三步 */
  private begin(): void {
    const { login, site } = this.client;
    if (login.is === "in") void this.start(this.chatWith);
    else this.approve(login.is === "approval" ? login.why : new Problem("not_connected", { what: site }));
  }

  /** 三步都是真的在做，做完一步水就涨一截 */
  private async start(chatWith?: number): Promise<void> {
    const { words, client, world } = this, began = performance.now();
    this.begun = true;
    this.settings();
    const step = (at: number, done: string, bad = false) => {
      if (this.steps) this.steps[at] = { ...this.steps[at], done, bad };
      this.stepsDone = Date.now();
      this.terminal.invalidate();
    };
    const live = new Promise<boolean>((resolve) => {
      const stop = client.live.on("state", (state) => { if (state.is !== "starting" && state.is !== "off") { stop(); resolve(state.is === "on"); } });
      if (client.live.state.is === "on") { stop(); resolve(true); }
      client.live.start("bookmark");
    }).then((on) => step(0, on ? words.connected(Math.round(performance.now() - began)) : words.startFailed, !on));
    const who = world.start().then((me) => step(1, words.hello(nameOf(me, words, this.lang))), (error: unknown) => { step(1, words.startFailed, true); this.trouble(toProblem(error), null); });
    const late = setTimeout(() => this.settle(), PATIENCE_MS);
    await Promise.all([who, live]);
    await world.lists();
    clearTimeout(late);
    if (this.gone) return;
    const unread = world.chats.reduce((sum, chat) => sum + (this.isMuted(chat.key) ? 0 : chat.unread), 0), { replies, posts } = world.missed;
    step(2, world.me ? words.missedSome({ messages: unread, replies, posts, others: world.news.unread }) || words.nothingMissed : words.startFailed, !world.me);
    this.goFirst(chatWith);
    this.settle();
    if (this.steps) setTimeout(() => this.goIn(), HOLD_MS);
  }
  private gone = false;

  /** 接着上次的地方；上次没有就去有新消息的、第一个板块 */
  private goFirst(chatWith?: number): void {
    const { world, prefs } = this, last = prefs?.get("last");
    const person = chatWith === undefined ? undefined : `u${chatWith}` as const;
    if (this.touched) return;
    if (chatWith !== undefined && !this.roomAt(`u${chatWith}`)) {
      void this.client.person(chatWith, { signal: world.signal }).then((user) => this.enter(world.chat(user)), (error: unknown) => this.trouble(toProblem(error), null));
      return;
    }
    const room = [person, last, world.chats[0]?.key, world.boards[0]?.key].map((key) => key && this.roomAt(key)).find(Boolean) ?? world.news;
    this.enter(room, { quietly: true });
    if (!this.terminalIsWide && !person && !last) { this.pane = "list"; this.focus = "list"; }
  }
  /** 人已经自己走到别处了 */
  private touched = false;
  /** 还没有地方可以写之前按的键，先留着，一进去就补上。null 是已经进去了 */
  private early: Input[] | null = [];
  private settle(): void {
    if (!this.early || this.gone) return;
    const { early } = this;
    this.early = null;
    if (this.room.loading === "new") void this.world.open(this.room);
    for (const input of early) this.heard(input);
    this.terminal.invalidate();
  }
  private get terminalIsWide(): boolean { return this.terminal.width >= 76; }

  private goIn(): void {
    if (!this.steps) return;
    this.startFlow(true);
    this.steps = null;
    this.tellMissing();
    this.terminal.invalidate();
  }

  /** 离开太久没补上的，进来以后说一句，不能悄悄少了 */
  private missing: Kind[] | null = null;
  private tellMissing(): void {
    if (!this.missing) return;
    this.say([span(this.words.skipped, "fresh", { bold: true }), span(`  ${this.words.skippedMore(this.missing)}`)], { room: "news", ms: 2 * NOTICE_MS });
    this.missing = null;
  }

  leave(how: "left" | "again" = "left"): void {
    if (this.gone) return;
    this.gone = true;
    this.finish(how);
  }

  /** 走之前：还有正在发的，先问一句 */
  private quit(): void {
    const busy = [...this.world.outgoing.values()].filter(({ state }) => state !== "failed").length;
    if (!busy) return this.leave();
    const { words } = this;
    this.card = { title: words.leaveTitle, body: [[span(words.leaveBody(busy), "muted")]], actions: [{ key: "enter", name: "Enter", label: words.hint.quit, run: () => this.leave() }, { key: "escape", name: "Esc", label: words.hint.cancel, run: () => {} }] };
    this.terminal.invalidate();
  }

  // —— 画
  private draw(frame: Frame, now: number): boolean {
    if (this.gone) return false;
    const moving = drawScene(this, frame, now);
    // 真的画出来、人也在看，才算看过
    if (this.focused !== false && !this.steps) {
      for (const event of this.waiting.splice(0)) this.client.live.shown(event);
      if (this.watching(this.room) && this.room.unread > 0 && this.room.loading === "ready") this.world.read(this.room);
    }
    const total = this.world.chats.reduce((sum, chat) => sum + (this.isMuted(chat.key) ? 0 : chat.unread), 0) + this.world.news.unread;
    this.teller.setTitle(`${total ? this.words.titleNew(total) : ""}gforo`);
    return moving;
  }

  /** 到这个时候再画一次 */
  wakeAt(at: number): void {
    if (this.gone || (this.alarm && this.alarm.at <= at && this.alarm.at > Date.now())) return;
    if (this.alarm) clearTimeout(this.alarm.timer);
    this.alarm = { at, timer: setTimeout(() => { this.alarm = null; this.terminal.invalidate(); }, Math.max(10, at - Date.now())) };
  }

  private startFlow(whole: boolean): void {
    const shown = this.terminal.current;
    if (!this.motion || !shown) return;
    const from = new Frame(shown.width, shown.height);
    from.copyFrom(shown);
    this.flow = { from, at: Date.now(), whole };
  }
  readonly flowMs = FLOW_MS;
  readonly arriveMs = ARRIVE_MS;

  private pickTheme(): void {
    this.theme = themeOf(this.prefs?.get("theme"), this.terminal.background === null || isDark(this.terminal.background));
  }
  /** 隔着很慢的网，不做动效 */
  private slowDown(): void {
    const { SSH_CONNECTION, SSH_TTY } = this.terminal.env;
    if ((this.terminal.delay ?? 0) > (SSH_CONNECTION || SSH_TTY ? SLOW_MS.far : SLOW_MS.here)) this.motion = false;
  }

  // —— 房间
  view(room: Room = this.room): View {
    let view = this.views.get(room.key);
    if (!view) this.views.set(room.key, view = new View());
    return view;
  }
  /** 这里能写字吗 */
  canWrite(room: Room = this.room): boolean {
    return room.kind === "chat" || (room.kind === "board" && !this.closed(room)) || (room.kind === "thread" && !room.post?.locked);
  }
  private closed(room: Room): boolean {
    return room.kind === "board" && room.board.closesAt !== null && Date.parse(room.board.closesAt) < Date.now();
  }
  writing(room: Room = this.room): Writing {
    let writing = this.writings.get(room.key);
    if (!writing) this.writings.set(room.key, writing = { editor: new Editor(clean(this.prefs?.draft(room.key))), files: [], replyTo: null });
    return writing;
  }
  get editor(): Editor { return this.asking?.editor ?? this.writing().editor; }

  roomAt(key: string): Room | null {
    if (!isRoomKey(key)) return null;
    const known = this.world.rooms.get(key);
    if (known) return known;
    const id = Number(key.slice(1)), friend = this.world.friends.find(({ user }) => user.id === id);
    if (key.startsWith("u") && friend) return this.world.chat({ ...friend.user, id });
    return key.startsWith("p") ? this.world.thread(id, "", null) : null;
  }

  /** 去一个地方 */
  enter(room: Room, { quietly = false, at }: { quietly?: boolean; at?: string } = {}): void {
    if (room !== this.room && this.room.kind === "chat") this.room.freshFrom = null;
    if (!quietly) { this.touched = true; if (room !== this.room || this.pane === "list") this.startFlow(false); }
    const first = room.loading !== "ready", from = this.room;
    this.room = room;
    this.pane = "main";
    this.menu = null;
    this.recalling = null;
    this.focus = this.canWrite(room) ? "input" : "stream";
    if (room.kind !== "find" && room.kind !== "help") this.listAt = room.kind === "thread" ? this.listAt : room.key;
    if (room.kind === "thread" && from !== room && room.from === null && from.kind !== "thread") room.from = from.key;
    if (at) this.wishes.set(room.key, { key: at, select: true });
    else if (first) this.wishes.set(room.key, { key: room.kind === "thread" ? "top" : "fresh" });
    if (room.kind === "help") this.wishes.set(room.key, { key: "top" });
    if (room.kind === "chat" || room.kind === "board" || room.kind === "news") this.prefs?.set("last", room.key);
    this.tellWhere();
    void this.world.open(room).then(async () => {
      // 要看的那条在后面几页，接着往后翻，最多翻几页
      for (let page = 0; at?.startsWith("r") && room.kind === "thread" && page < 6 && !room.replies.some(({ id }) => `r${id}` === at) && World.pagesLeft(room); page++) await this.world.more(room);
      if (at && this.room === room) this.wishes.set(room.key, { key: at, select: true });
      this.terminal.invalidate();
    });
    this.terminal.invalidate();
  }

  /** 快翻到头了，就去拿更早的（帖子里是后面的）。拿不到时隔一会儿再试 */
  private readonly reached = new Map<RoomKey, number>();
  reach(room: Room, view: View, height: number): void {
    const thread = room.kind === "thread", now = Date.now();
    if (room.digging || room.loading !== "ready" || (thread ? !World.pagesLeft(room) || view.below > height : !room.older || view.above > height)) return;
    const again = this.reached.get(room.key) ?? 0;
    if (now < again) return this.wakeAt(again);
    this.reached.set(room.key, now + 4000);
    const count = () => (room.kind === "chat" ? room.messages : room.kind === "thread" ? room.replies : room.kind === "board" || room.kind === "news" ? room.items : []).length, before = count();
    void (thread ? this.world.more(room) : this.world.dig(room)).then(() => { if (count() !== before) this.reached.delete(room.key); });
  }

  /** 选中的这条现在能不能回复 */
  get canReply(): boolean { return this.room.kind !== "thread" || this.canWrite(); }
  /** 别处有没有新的 */
  get hasNews(): boolean { return this.world.news.unread > 0 && this.room.kind !== "news" || this.world.chats.some((chat) => chat.unread > 0 && chat !== this.room && !this.isMuted(chat.key)); }

  /** 告诉论坛我开着什么，那里的新东西就会直接送来 */
  private tellWhere(): void {
    const { room } = this, board = room.kind === "board" ? room.board.id : room.kind === "thread" ? room.post?.boardId ?? (room.from?.startsWith("b") ? Number(room.from.slice(1)) : undefined) : undefined;
    this.client.live.look({ boards: board === undefined ? [] : [board], posts: room.kind === "thread" ? [room.id] : [] });
  }

  private back(): void {
    const { room } = this, from = room.kind === "thread" || room.kind === "find" || room.kind === "help" ? (room.kind === "thread" ? room.from : this.listAt) : null, before = from && from !== room.key ? this.roomAt(from) : null;
    if (before) return this.enter(before);
    this.focus = "list";
    this.pane = "list";
    this.touched = true;
    this.terminal.invalidate();
  }

  watching(room: Room): boolean {
    return room === this.room && !this.steps && this.focused !== false && (this.terminalIsWide || this.pane === "main") && this.view(room).following;
  }
  isMuted(key: RoomKey): boolean { return this.prefs?.get("muted")?.includes(key) ?? false; }
  get quiet(): boolean { return isQuiet(this.prefs?.get("quiet")); }

  // —— 来了新的
  private arrived(event: LiveEvent, room: Room, key: string, missed: boolean): void {
    this.waiting.push(event);
    const now = Date.now();
    this.recent = [...this.recent.filter((at) => now - at < 1000), now];
    if (missed || this.steps) return;
    const crowded = this.recent.length > CROWD, watching = this.watching(room);
    if (watching || (room === this.room && this.focused !== false)) {
      if (this.motion && !crowded && !this.targets.has(key)) { this.arriving.set(key, now); this.ripple("right"); }
      if (watching) return;
    }
    if (room === this.room && room.kind === "chat" && room.freshFrom === null && event.type === "message" && this.focused === false) room.freshFrom = event.data.message.id;
    const { words, lang: language } = this, muted = this.isMuted(room.key);
    if (muted || room.kind === "board" || room.kind === "find" || room.kind === "help") return;
    const said = this.sayingOf(event);
    if (!this.quiet && room !== this.room) this.say([said.who, span(said.what ? ` ${said.what}` : ""), span(said.text && `  ${said.text}`, "muted")], { room: room.key });
    if (this.focused === false && !this.quiet && said.loud) this.teller.tell(room.key, event.type === "message" ? words.wrote(nameOf(event.data.from, words, language)) : `${said.who.text} ${said.what}`, said.text);
  }

  /** 一件事用一句话说。loud：值得把人叫回来 */
  private sayingOf(event: LiveEvent): { who: Span; what: string; text: string; loud: boolean } {
    const { words } = this, who = (user: User | null) => span(nameOf(user, words, this.lang), "ink", { bold: true, seed: seedOf(user) });
    if (event.type === "message") return { who: who(event.data.from), what: "", text: brief(event.data.message.content, { site: this.client.site, words, plain: true }), loud: true };
    if (event.type === "notification") return { who: who(event.data.from), what: words.notice[event.data.type] ?? "", text: cleanLine(event.data.text ?? event.data.postTitle), loud: !["like", "reaction", "bricks", "play"].includes(event.data.type) };
    if (event.type === "post") return { who: who(event.data.author), what: words.posted, text: cleanLine(event.data.title), loud: false };
    return { who: who(event.data.author), what: words.repliedTo, text: brief(event.data.content, { site: this.client.site, words }), loud: false };
  }

  say(spans: Span[], { room, ms = NOTICE_MS }: { room?: RoomKey; ms?: number } = {}): void {
    this.notice = { spans, until: Date.now() + ms, room };
    this.wakeAt(this.notice.until);
    this.terminal.invalidate();
  }
  /** 一件事的结果 */
  private result(text: string, role: "good" | "bad" | "muted" = "good"): void {
    this.say([span(`${role === "bad" ? "✗" : role === "good" ? "✓" : "·"} `, role, { bold: true }), span(text)], { ms: role === "bad" ? NOTICE_MS : 3500 });
  }
  ripple(from: "left" | "right"): void {
    if (!this.motion || this.focused === false) return;
    this.ripples = [...this.ripples.slice(-3), { from, at: Date.now(), strong: 1 }];
    this.terminal.invalidate();
  }

  problemText(problem: Problem): string {
    const { code, info } = problem;
    return w.problems[code]({ ...info, when: info.until && clockText(info.until), file: info.what && cleanLine(path.basename(info.what)) });
  }
  private trouble(problem: Problem, room: Room | null): void {
    if (problem.code === "cancelled") return;
    if (problem.code === "approval_needed" || problem.code === "not_connected") return this.approve(problem);
    // 断网时上面已经写着，不用每件事都再说一遍
    if ((problem.code === "unreachable" || problem.code === "timeout") && this.client.live.state.is === "retrying") return;
    if (problem.code === "missing_scope" && room && (room.kind === "chat" || room.kind === "news")) return this.switchedOff(room.kind === "chat" ? "message" : "notify", problem);
    if (!room || room.loading === "ready") this.result(this.problemText(problem), "bad");
  }
  /** 这一项没打开：带他去网页上打开，回来就能用 */
  private switchedOff(scope: Scope, { info }: Problem): void {
    const { words } = this, address = info.what;
    if (!address) return this.result(this.problemText(new Problem("missing_scope")), "bad");
    this.card = {
      title: words.offTitle(w.scopes[scope] ?? scope), body: [[span(words.offBody, "ink")], [], [span(cleanLine(address), "link", { underline: true })]],
      actions: [{ key: "enter", name: "Enter", label: words.hint.website, run: () => void openBrowser(address) }, { key: "escape", name: "Esc", label: words.hint.cancel, run: () => {} }],
    };
    this.terminal.invalidate();
  }
  private async recheck(): Promise<void> {
    if (!(await this.world.recheck())) return;
    this.card = null;
    void this.world.open(this.room);
    this.result(this.words.approved);
    this.ripple("left");
  }

  private stateChanged(state: LiveState, before: LiveState): void {
    if (state.is === "on") {
      if (state.again || before.is === "retrying" || before.is === "approval") {
        // 断开时漏掉的板块和帖子，重新看一眼就补上了
        if (this.world.me) void this.world.open(this.room); else void this.world.start().catch(() => {});
        void this.world.lists();
        // 刚说了少了一段的，别马上盖掉
        if (this.notice?.room !== "news" || this.notice.until < Date.now() + NOTICE_MS) this.result(this.words.back);
        this.ripple("left");
      }
    } else if (state.is === "approval") this.approve(state.why);
    else if (state.is === "stopped") {
      const { words } = this;
      this.card = { title: words.stoppedTitle, bad: true, body: [[span(this.problemText(state.why), "muted")]], actions: [{ key: "enter", name: "Enter", label: words.hint.reconnect, run: () => this.client.live.start("bookmark") }, { key: "escape", name: "Esc", label: words.hint.cancel, run: () => {} }] };
    }
    this.terminal.invalidate();
  }

  // —— 要本人在网页上点一下
  private approve(why: Problem): void {
    if (this.approving) return;
    const { words } = this, stop = new AbortController();
    this.approving = stop;
    if (this.steps && this.begun) this.goIn();
    // 还没连上过，不连就没有什么可看的
    const no = this.begun ? { label: words.hint.cancel, run: () => {} } : { label: words.hint.quit, run: () => this.leave() };
    let opened = false;
    const show = (ticket: Ticket | null) => {
      const body: Span[][] = [[span(this.problemText(why), "ink")], []];
      if (ticket) body.push([span(`${words.approveCode}  `, "muted"), span(cleanLine(ticket.code), "accent", { bold: true })], [span(`${words.approveUrl}  `, "muted"), span(cleanLine(ticket.link), "link", { underline: true })], [], [span(`⠶ ${words.approveWaiting}`, "muted")]);
      this.card = { title: words.approveTitle, body, actions: [{ key: "escape", name: "Esc", ...no }], cancel: () => stop.abort() };
      this.terminal.invalidate();
    };
    show(null);
    void this.client.approve({ signal: stop.signal, onTicket: (ticket) => { show(ticket); if (!opened) { opened = true; void openBrowser(ticket.link); } } }).then(() => {
      this.approving = null;
      this.card = null;
      // 人多半还在浏览器那边
      if (this.focused === false) this.teller.tell("gforo", "gforo", words.approved);
      if (!this.begun) return void this.start(this.chatWith);
      this.settings();
      this.client.live.start("bookmark");
      void this.world.start().then(() => this.world.lists()).then(() => this.world.open(this.room)).catch(() => {});
      this.result(words.approved);
      this.ripple("left");
    }, (error: unknown) => {
      this.approving = null;
      const problem = toProblem(error);
      if (this.gone) return;
      // 点的是另一个人：屏幕上这些都不是这个人的，从头打开
      if (problem.code === "other_person") return this.leave("again");
      this.card = problem.code === "cancelled" ? null : { title: words.approveFailed, bad: true, body: [[span(this.problemText(problem), "muted")]], actions: [{ key: "enter", name: "Enter", label: words.hint.reconnect, run: () => this.approve(why) }, { key: "escape", name: "Esc", ...no }] };
      this.terminal.invalidate();
    });
  }

  // —— 发
  private sentChanged(item: Outgoing): void {
    const { words } = this, room = this.world.roomFor(item);
    if (item.state === "sent") {
      this.justSent.add(item.id);
      setTimeout(() => { this.justSent.delete(item.id); this.terminal.invalidate(); }, SENT_MS).unref();
      this.ripple("left");
      if (item.draft.kind === "post") this.result(words.published);
      else if (room !== this.room) this.result(words.sent);
    } else if (item.state === "failed") {
      const why = item.why ? this.problemText(item.why) : "";
      this.say([span(`✗ ${words.notSent}`, "bad", { bold: true }), span(why && `  ${why}`)], { room: room && room !== this.room ? room.key : undefined });
      if (item.why?.code === "approval_needed") this.approve(item.why);
    }
    this.terminal.invalidate();
  }

  /** 输入框里的发出去。sure：已经问过了 */
  private submit(sure = false): void {
    const { room, words } = this, writing = this.writing(), text = writing.editor.text.trim();
    if (!text && !writing.files.length) return;
    const typed = /^\/(?!\/)(\S*)\s*([\s\S]*)$/.exec(text);
    if (typed && !sure && !text.includes("\n")) {
      const command = commandNamed(typed[1], [wordsIn("zh"), wordsIn("en")]);
      if (!command) return this.result(words.noCommand(fitName(typed[1])), "bad");
      this.setText("");
      return this.command(command, typed[2].trim());
    }
    const content = text.startsWith("//") ? text.slice(1) : text, files = writing.files.length ? [...writing.files] : undefined;
    if (!this.canWrite()) return this.result(room.kind === "thread" ? w.problems.post_locked({}) : room.kind === "board" ? w.problems.board_closed({}) : words.notHere, "bad");
    if (room.kind === "board") return this.publish(room.board.id, content, files);
    if (room.kind === "chat" && room.friend === false) return this.result(words.notFriend, "bad");
    const most = room.kind === "chat" ? MOST.message : writing.replyTo ? MOST.inner : MOST.reply, lines = content.split("\n").length;
    if (content.length > most) return this.tooLong(content, most);
    if (!sure && this.pastedBig && (lines > BIG.lines || content.length > BIG.chars)) {
      this.card = { title: words.bigTitle(lines, content.length), body: [], actions: [{ key: "enter", name: "Enter", label: words.hint.sendAnyway, run: () => this.submit(true) }, { key: "escape", name: "Esc", label: words.hint.keepWriting, run: () => {} }] };
      return this.terminal.invalidate();
    }
    this.said.push(text);
    if (this.said.length > 100) this.said.shift();
    if (room.kind === "chat") {
      room.freshFrom = null;
      this.client.outbox.send({ kind: "message", userId: room.user.id, content, files });
    } else if (room.kind === "thread") {
      this.client.outbox.send({ kind: "reply", postId: room.id, content, to: writing.replyTo?.id, files });
    }
    this.sentIt();
  }
  private sentIt(): void {
    const writing = this.writing();
    writing.files = [];
    writing.replyTo = null;
    this.pastedBig = false;
    this.setText("");
    this.view().selected = null;
    this.view().toEnd();
    // 很快就好的不转圈，久一点才告诉人正在发
    this.wakeAt(Date.now() + 420);
  }

  private publish(boardId: number, content: string, files: string[] | undefined): void {
    const { words, world } = this, [first, ...rest] = content.split("\n"), title = Array.from(first.trim()).slice(0, MOST.title).join(""), body = rest.join("\n").trim() || content.trim();
    const board = world.boards.find((one) => one.board.id === boardId)?.board, name = cleanLine(board?.name);
    if (body.length > MOST.post) return this.tooLong(body, MOST.post);
    this.card = {
      title: board?.anonymous ? words.publishTitleAnonymous(name) : words.publishTitle(name),
      body: [[span(title || words.files(files?.length ?? 0), "ink", { bold: true })], ...(rest.some((line) => line.trim()) ? [[span(cleanLine(body), "muted")]] : [[span(words.noTitle, "muted")]])],
      actions: [{ key: "enter", name: "Enter", label: words.hint.publish, run: () => { this.client.outbox.send({ kind: "post", boardId, title: title || path.basename(files?.[0] ?? words.file), content: body, files }); this.sentIt(); } }, { key: "escape", name: "Esc", label: words.hint.keepWriting, run: () => {} }],
    };
    this.terminal.invalidate();
  }

  private tooLong(content: string, most: number): void {
    const { words } = this;
    this.card = {
      title: words.tooLongTitle(most), body: [[span(words.over(content.length - most), "bad"), span(`  ${words.tooLongBody}`, "muted")]],
      actions: [{ key: "enter", name: "Enter", label: words.asFile, run: () => {
        try {
          const folder = path.join(this.client.folder, "texts"), file = path.join(folder, `${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.txt`);
          mkdirSync(folder, { recursive: true, mode: 0o700 });
          writeFileSync(file, content, { mode: 0o600 });
          this.writing().files.push(file);
          this.setText("");
          this.result(words.attached(path.basename(file)));
        } catch { this.result(w.problems.storage_unwritable({}), "bad"); }
      } }, { key: "escape", name: "Esc", label: words.hint.keepWriting, run: () => {} }],
    };
    this.terminal.invalidate();
  }

  setText(text: string): void {
    if (this.asking) this.asking.editor.set(text);
    else {
      this.writing().editor.set(text);
      this.typed();
    }
  }
  /** 输入框变了：存草稿，看看要不要出菜单 */
  private typed(): void {
    if (!this.asking) {
      const { text } = this.writing().editor;
      if (!text) this.pastedBig = false;
      // 命令不是要留着的话
      this.prefs?.setDraft(this.room.key, text.startsWith("/") && !text.startsWith("//") ? "" : text);
    }
    this.suggest();
    this.terminal.invalidate();
  }

  // —— 菜单
  private suggest(): void {
    const { words, world, room } = this, old = this.menu;
    if (this.asking) {
      const { editor, places, found } = this.asking;
      if (!places) { this.menu = null; return; }
      const items = placeItems(editor.text.trim(), world, found, words, this.lang), query = editor.text.trim();
      this.asking.hurry = false;
      if (query) items.push({ label: `${words.findWhat}  “${fitName(query)}”`, value: "find" });
      this.menu = { items, at: 0, from: null, pick: ({ value }) => this.goTo(value, query) };
      this.lookUp(query);
      return;
    }
    if (old && old.from === null && old.title) return;
    const { editor } = this.writing(), before = editor.text.slice(0, editor.at), argument = /^\/(\S+)\s+([^\n]*)$/.exec(before);
    let next: Menu | null = null;
    if (/^\/[^\s/]*$/.test(before) && editor.at === editor.text.length) next = commandMenu(before.slice(1), words, (command) => this.usable(command));
    else if (argument) next = this.argumentMenu(commandNamed(argument[1], [wordsIn("zh"), wordsIn("en")]), argument[2], before.length - argument[2].length);
    else next = mentionMenu(before, room, world, words, this.lang);
    if (next && old && next.from === old.from) next.at = Math.max(0, next.items.findIndex(({ value }) => value === old.items[old.at]?.value));
    if (old?.cancel && !next?.move) old.cancel();
    this.menu = next;
  }
  private usable(command: CommandName): boolean {
    const { room } = this;
    if (command === "react" || command === "like" || command === "reply") return room.kind === "board" || room.kind === "thread" || (room.kind === "news" && command !== "reply");
    if (command === "follow") return room.kind === "board" || room.kind === "thread";
    if (command === "mute") return room.kind === "chat" || room.kind === "thread" || room.kind === "news";
    return command === "file" ? this.canWrite() : true;
  }
  private argumentMenu(command: CommandName | null, typed: string, from: number): Menu | null {
    const { words, world } = this, matching = (items: Item[]) => items.filter(({ label, value }) => label.toLowerCase().includes(typed.toLowerCase()) || value.toLowerCase().startsWith(typed.toLowerCase()));
    if (command === "go") {
      const items = placeItems(typed.trim(), world, [], words, this.lang).slice(0, 50);
      return items.length ? { items, at: 0, from: null, pick: ({ value }) => { this.setText(""); this.goTo(value, typed.trim()); } } : null;
    }
    if (command === "file") { const items = fileItems(typed); return items.length ? { items, at: 0, from } : null; }
    if (command === "theme") return this.themeMenu(matching(themeItems(words)));
    if (command === "language") {
      const wanted = langNamed(typed.trim());
      return this.languageMenu(wanted ? languageItems().filter(({ value }) => value === wanted) : matching(languageItems()));
    }
    if (command === "react") { const items = matching(reactionItems(words)); return items.length ? { items, at: 0, from: null, pick: ({ value }) => { this.setText(""); this.react(value); } } : null; }
    return null;
  }
  private themeMenu(items: Item[], title?: string): Menu | null {
    if (!items.length) return null;
    const before = this.theme;
    return {
      title, items, at: Math.max(0, items.findIndex(({ value }) => value === before.name)), from: null,
      // 换主题先给人看整个屏幕的样子，不满意 Esc 就回来
      move: ({ value }) => this.setTheme(themeOf(value)), cancel: () => this.setTheme(before),
      pick: ({ value, label }) => { if (!title) this.setText(""); this.setTheme(themeOf(value)); this.prefs?.set("theme", this.theme.name); this.result(this.words.themeNow(label)); },
    };
  }
  private languageMenu(items: Item[], titled = false): Menu | null {
    if (!items.length) return null;
    const before = this.lang, title = () => (titled ? this.words.commands.language[1] : undefined);
    // 和换主题一样，先整个屏幕换给人看。菜单自己的标题也跟着换
    const show = (wanted: Lang) => { this.setLanguage(wanted); if (this.menu) this.menu.title = title(); };
    return {
      title: title(), items, at: Math.max(0, items.findIndex(({ value }) => value === before)), from: null,
      move: ({ value }) => show(value as Lang), cancel: () => show(before),
      pick: ({ value }) => { if (!titled) this.setText(""); this.keepLanguage(value as Lang); },
    };
  }
  /** 只换看得见的字，没写完的、看到哪里都不动 */
  private setLanguage(wanted: Lang): void {
    if (wanted === this.lang) return;
    this.startFlow(true);
    setLang(wanted);
    this.lang = wanted;
    this.words = wordsIn(wanted);
    this.terminal.invalidate();
  }
  /** 记住，和 gforo language 记在同一个地方：下次打开、别的命令都用它 */
  private keepLanguage(wanted: Lang): void {
    this.setLanguage(wanted);
    try { saveSettings({ lang: wanted }); } catch (error) { return this.result(this.problemText(toProblem(error)), "bad"); }
    this.result(this.words.languageNow);
  }
  private setTheme(theme: Theme): void {
    if (theme === this.theme) return;
    this.startFlow(true);
    this.theme = theme;
    this.terminal.invalidate();
  }

  /** 认识的人里没有的，去论坛里找 */
  private lookUp(query: string): void {
    if (this.asked) { clearTimeout(this.asked.timer); this.asked.stop.abort(); this.asked = null; }
    if (!query) return;
    const stop = new AbortController(), asking = this.asking;
    this.asked = { query, stop, timer: setTimeout(() => {
      void Promise.allSettled([this.client.search(query, "people", { signal: stop.signal }), this.client.friends({ q: query, signal: stop.signal })]).then(([people, friends]) => {
        if (stop.signal.aborted || !asking || this.asking !== asking) return;
        asking.found = [...(friends.status === "fulfilled" ? friends.value.items.map(({ user }) => user) : []), ...(people.status === "fulfilled" ? people.value.items : [])];
        const at = this.menu?.at ?? 0;
        const items = placeItems(query, this.world, asking.found, this.words, this.lang);
        items.push({ label: `${this.words.findWhat}  “${fitName(query)}”`, value: "find" });
        this.asked = null;
        if (asking.hurry) return this.goTo(items[0].value, query);
        this.menu = { items, at: Math.min(at, items.length - 1), from: null, pick: ({ value }) => this.goTo(value, query) };
        this.terminal.invalidate();
      });
    }, 220) };
  }

  private goTo(value: string, query: string): void {
    const found = this.asking?.found.find(({ id }) => `u${id}` === value);
    this.asking = null;
    this.menu = null;
    if (value === "find") return this.search(query);
    const room = this.roomAt(value) ?? (found?.id ? this.world.chat({ ...found, id: found.id }) : null);
    if (room) this.enter(room);
  }
  ask(places: boolean, text = ""): void {
    this.menu?.cancel?.();
    this.asking = { prompt: places ? this.words.goWhere : this.words.findWhat, editor: new Editor(text), found: [], places, done: (query) => { this.asking = null; this.menu = null; if (query) this.search(query); } };
    this.suggest();
    this.terminal.invalidate();
  }
  private search(query: string): void {
    const text = Array.from(query.trim()).slice(0, 100).join("");
    if (!text) return this.ask(false);
    void this.world.find(text);
    const room = this.world.rooms.get("find");
    this.views.delete("find");
    if (room) this.enter(room);
  }

  // —— 命令
  command(command: CommandName, argument = ""): void {
    const { words, room, prefs } = this, { target } = this;
    const onOff = (now: boolean) => (/^(on|开|yes|1)$/i.test(argument) ? true : /^(off|关|no|0)$/i.test(argument) ? false : !now);
    switch (command) {
      case "go": {
        const [best] = argument ? placeItems(argument, this.world, [], words, this.lang) : [];
        return best && (best.label.toLowerCase().replace(/^# /, "") === argument.toLowerCase()) ? this.goTo(best.value, argument) : this.ask(true, argument);
      }
      case "find": return this.search(argument);
      case "news": return this.enter(this.world.news);
      case "help": return this.enter(this.world.rooms.get("help")!);
      case "quit": return this.quit();
      case "post": return this.newPost(argument);
      case "reply": return this.reply();
      case "like": return this.like();
      case "react": {
        if (!target?.post && !target?.reply) return this.result(words.nothingSelected, "muted");
        const [kind] = argument ? reactionItems(words).filter(({ label, value }) => label === argument || value.toLowerCase() === argument.toLowerCase()) : [];
        if (kind) return this.react(kind.value);
        this.menu = { title: words.commands.react[1], items: [...reactionItems(words), { label: words.unreacted, value: "" }], at: 0, from: null, pick: ({ value }) => this.react(value) };
        return this.terminal.invalidate();
      }
      case "file": {
        if (!argument) { this.setText(`/${words.commands.file[0]} `); return; }
        const file = fileNamed(argument);
        return file ? this.attach([file]) : this.result(words.noFile(fitName(argument)), "bad");
      }
      case "who": {
        const here = this.world.friends.filter(({ online }) => online);
        this.menu = here.length ? { title: `${words.whoTitle}  ${words.online(here.length)}`, items: here.map(({ user }) => ({ label: nameOf(user, words, this.lang), about: user.name ? `@${cleanLine(user.username)}` : undefined, value: `u${user.id}` })), at: 0, from: null, pick: ({ value }) => this.goTo(value, "") } : null;
        if (!here.length) this.card = { title: words.whoEmpty, body: [[span(words.whoHidden, "muted")]], actions: [{ key: "escape", name: "Esc", label: words.hint.back, run: () => {} }] };
        void this.world.lookForFriends();
        return this.terminal.invalidate();
      }
      case "theme": {
        const [wanted] = argument ? themeItems(words).filter(({ label, value }) => label === argument || value === argument.toLowerCase()) : [];
        if (wanted) { this.setTheme(themeOf(wanted.value)); prefs?.set("theme", this.theme.name); return this.result(words.themeNow(wanted.label)); }
        this.menu = this.themeMenu(themeItems(words), words.commands.theme[1]);
        return this.terminal.invalidate();
      }
      case "language": {
        const wanted = langNamed(argument);
        if (wanted) return this.keepLanguage(wanted);
        this.menu = this.languageMenu(languageItems(), true);
        return this.terminal.invalidate();
      }
      case "quiet": {
        const quiet = prefs?.get("quiet") ?? { on: false };
        if (argument && !/^(on|off|开|关)$/i.test(argument)) {
          const hours = hoursIn(argument);
          if (!hours) return this.result(words.quietWrong, "bad");
          prefs?.set("quiet", { on: false, ...hours });
          return this.result(words.quietHours(hours.from, hours.to));
        }
        const on = onOff(this.quiet);
        prefs?.set("quiet", on ? { ...quiet, on } : { on: false });
        return this.result(on ? words.quietOn : words.quietOff);
      }
      case "mute": {
        if (room.kind === "board" || room.kind === "find" || room.kind === "help") return this.result(words.notHere, "muted");
        const muted = prefs?.get("muted") ?? [], on = !muted.includes(room.key), name = this.titleOf(room);
        prefs?.set("muted", on ? [...muted, room.key] : muted.filter((key) => key !== room.key));
        return this.result(on ? words.mutedNow(name) : words.unmutedNow(name));
      }
      case "follow": {
        if (room.kind !== "board" && room.kind !== "thread") return this.result(words.notHere, "muted");
        const on = !(this.following.get(room.key) ?? (room.kind === "thread" ? room.post?.following ?? false : false));
        return this.doing(this.client.follow(room.kind === "board" ? { board: room.board.id } : { post: room.id }, on, { signal: this.world.signal }), () => { this.following.set(room.key, on); this.result(on ? words.followed : words.unfollowed); });
      }
      case "effects": {
        this.motion = onOff(this.motion);
        prefs?.set("effects", this.motion);
        this.result(this.motion ? words.motionOn : words.motionOff);
        return this.ripple("left");
      }
      case "mouse": {
        const on = onOff(prefs?.get("mouse") ?? false);
        prefs?.set("mouse", on);
        this.terminal.setMouse(on);
        return this.result(on ? words.mouseOn : words.mouseOff);
      }
    }
  }
  private doing(work: Promise<unknown>, then: () => void): void {
    work.then(then, (error: unknown) => this.trouble(toProblem(error), null));
  }

  titleOf(room: Room = this.room): string {
    const { words } = this;
    return room.kind === "chat" ? nameOf(room.user, words, this.lang) : room.kind === "board" ? cleanLine(room.board.name) : room.kind === "thread" ? cleanLine(room.title) || words.post : room.kind === "find" ? `${words.findWhat} “${cleanLine(room.query)}”` : room.kind === "help" ? words.commands.help[1] : words.news;
  }

  // —— 对选中的那条
  /** 选中的那条；没选过时，帖子里就是帖子本身 */
  get target(): Target | undefined {
    const { selected } = this.view();
    return this.targets.get(selected ?? "") ?? (this.room.kind === "thread" ? this.targets.get(`p${this.room.id}`) : undefined);
  }
  private newPost(title = ""): void {
    const { room, world } = this, board = room.kind === "board" ? room : room.kind === "thread" ? world.boards.find((one) => one.board.id === room.post?.boardId) : null;
    if (!board) { this.ask(true); return this.result(this.words.commands.post[1], "muted"); }
    if (board !== room) this.enter(board);
    this.focus = "input";
    if (title) this.setText(`${title}\n`);
    this.terminal.invalidate();
  }
  private reply(target = this.target): void {
    const { room } = this;
    if (target?.waiting) return this.retry(target);
    if (room.kind === "chat") { this.focus = "input"; return this.terminal.invalidate(); }
    if (target?.reply) {
      const { id, name, postId, postTitle } = target.reply, thread = room.kind === "thread" ? room : this.openPost(postId, postTitle, `r${id}`);
      this.writing(thread).replyTo = { id, name };
    } else if (target?.post) {
      if (room.kind !== "thread") this.openPost(target.post.id, target.post.title);
      this.writing().replyTo = null;
    } else return this.result(this.words.nothingSelected, "muted");
    if (this.canWrite()) this.focus = "input";
    else this.result(w.problems.post_locked({}), "bad");
    this.terminal.invalidate();
  }
  private openPost(id: number, title: string, at?: string): Thread {
    const thread = this.world.thread(id, title, this.room.key === `p${id}` ? null : this.room.key);
    this.enter(thread, { at });
    return thread;
  }
  private retry({ waiting }: Target): void {
    if (waiting?.state === "failed" && this.client.outbox.retry(waiting.id)) { this.notice = null; this.focus = "input"; this.view().selected = null; this.view().toEnd(); this.wakeAt(Date.now() + 420); }
    this.terminal.invalidate();
  }
  private like(): void {
    const { target, room, words } = this;
    if (!target?.post && !target?.reply) return this.result(words.nothingSelected, "muted");
    const isPost = !target.reply;
    this.doing(this.world.like(room, target.reply?.id ?? target.post!.id, isPost).then((on) => { this.result(on ? words.liked : words.unliked); this.ripple("left"); }), () => {});
  }
  private react(kind: string): void {
    const { target, words } = this;
    if (!target?.post && !target?.reply) return this.result(words.nothingSelected, "muted");
    this.doing(this.client.react(target.reply ? { reply: target.reply.id } : { post: target.post!.id }, kind || null, { signal: this.world.signal }), () => { this.result(kind ? words.reacted(words.reactions[kind]) : words.unreacted); this.ripple("left"); void this.world.open(this.room); });
  }
  private openThings(target = this.target): void {
    const things = target?.things ?? [];
    if (!things.length) {
      // 没选中时，就是最近一条里的
      const last = this.view().selected ? undefined : [...this.targets.values()].reverse().find((one) => one.things.length);
      if (last) return this.openThings(last);
      return target?.post || target?.reply ? this.primary() : this.result(this.words.noMatch, "muted");
    }
    if (things.length === 1) return this.openThing(things[0]);
    this.menu = { title: this.words.hint.link, items: things.slice(0, 40).map((thing, index) => ({ label: thing.label || thing.href, about: thing.own ? undefined : new URL(thing.href).host, value: String(index) })), at: 0, from: null, pick: ({ value }) => this.openThing(things[Number(value)]) };
    this.terminal.invalidate();
  }
  private openThing(thing: Thing): void {
    const { words } = this;
    if (thing.kind === "post" && thing.post) { this.openPost(thing.post, thing.label); return; }
    const go = () => void openBrowser(thing.href).then((opened) => {
      if (opened) return this.result(words.openedLink);
      this.card = { title: words.linkFailed, body: [[span(cleanLine(thing.href), "link", { underline: true })]], actions: [{ key: "c", name: "c", label: words.hint.copy, run: () => this.copy(thing.href) }, { key: "escape", name: "Esc", label: words.hint.back, run: () => {} }] };
      this.terminal.invalidate();
    });
    if (thing.own && hasBrowser()) return go();
    // 别人给的网址，先看清楚是去哪儿
    this.card = { title: words.linkTitle, body: [[span(cleanLine(thing.href), "link", { underline: true })], [span(words.linkBody, "muted")]], actions: [{ key: "enter", name: "Enter", label: words.hint.open, run: go }, { key: "c", name: "c", label: words.hint.copy, run: () => this.copy(thing.href) }, { key: "escape", name: "Esc", label: words.hint.cancel, run: () => {} }] };
    this.terminal.invalidate();
  }
  private look(): void {
    const thing = this.target?.things.find(({ kind }) => kind === "picture"), { words, terminal } = this;
    if (!thing) return this.result(words.noPicture, "muted");
    // 别的网站的图不去取，取了对方就知道谁在看；放不了图的终端就去浏览器看
    if (!thing.own || !canPreview(terminal.env)) return this.openThing(thing);
    this.doing(this.client.picture(thing.href, { signal: this.world.signal, most: 12 * 1024 * 1024 }).then((bytes) => {
      this.picture = preview(bytes, thing.label, terminal.env);
      this.pictureShown = false;
      if (!this.picture) this.result(words.cannotPreview, "muted");
      terminal.invalidate(true);
    }), () => {});
  }
  private copy(text: string): void {
    const { words, terminal } = this, safe = clean(text), done = (failed: boolean) => this.result(failed ? words.copyFailed : words.copied, failed ? "bad" : "good");
    const local = !terminal.env.SSH_CONNECTION && !terminal.env.SSH_TTY, tool = process.platform === "darwin" ? "/usr/bin/pbcopy" : process.platform === "win32" ? "clip.exe" : null;
    if (local && tool) execFile(tool, { env: { ...process.env, LC_CTYPE: "UTF-8" } }, (error) => done(Boolean(error))).stdin?.end(process.platform === "win32" ? Buffer.from(`\ufeff${safe}`, "utf16le") : safe);
    else if (terminal.env.TERM_PROGRAM === "Apple_Terminal") done(true);
    else { terminal.say(`\x1b]52;c;${Buffer.from(safe).toString("base64")}\x07`); done(false); }
  }
  /** 回车：最自然的那件事 */
  private primary(): void {
    const { target, room } = this;
    if (!target) return;
    if (target.waiting) return this.retry(target);
    if (target.reply && room.kind !== "thread") { this.openPost(target.reply.postId, target.reply.postTitle, `r${target.reply.id}`); return; }
    if (target.post && room.kind !== "thread") { this.openPost(target.post.id, target.post.title); return; }
    if (target.person && room.kind !== "chat") return this.enter(this.world.chat(target.person));
    if (target.things.length) return this.openThings(target);
    this.reply(target);
  }
  private attach(files: string[]): void {
    if (!this.canWrite()) return this.result(this.words.notHere, "bad");
    this.writing().files.push(...files);
    this.focus = "input";
    this.result(files.length === 1 ? this.words.attached(cleanLine(path.basename(files[0]))) : this.words.files(files.length));
  }

  /** 去最该去的地方：刚提醒的那个，再是最近有新消息的 */
  private jump(): void {
    const said = this.notice?.room && this.roomAt(this.notice.room), chat = this.world.chats.find((one) => one.unread > 0 && one !== this.room && !this.isMuted(one.key)), news = this.world.news.unread > 0 && this.room !== this.world.news ? this.world.news : null;
    const board = this.world.boards.filter((one) => one.unread > 0 && one !== this.room).sort((a, b) => b.at - a.at)[0], room = (said && said !== this.room ? said : null) ?? chat ?? news ?? board;
    this.notice = null;
    if (room) this.enter(room);
    else if (!this.view().following) { this.view().toEnd(); this.terminal.invalidate(); }
    else this.result(this.words.nothingNew, "muted");
  }
  /** 左边的上一个、下一个 */
  private step(by: number): void {
    const keys = this.layout?.rows.flatMap((row) => (row.is === "room" ? [row.key] : [])) ?? [], at = keys.indexOf(this.room.kind === "thread" && this.room.from ? this.room.from : this.room.key), key = keys[(at + by + keys.length) % keys.length], room = key && this.roomAt(key);
    if (room) this.enter(room);
  }

  // —— 按键
  heard(input: Input): void {
    if (this.gone) return;
    if (input.is === "focus") {
      this.focused = input.on;
      this.world.watching = input.on;
      if (input.on) { void this.world.lookForFriends(); void this.recheck(); }
      return this.terminal.invalidate();
    }
    if (input.is === "key" && input.ctrl) {
      if (input.name === "c") return this.interrupt();
      if (input.name === "z") return this.terminal.suspend();
      if (input.name === "l") return this.terminal.invalidate(true);
    }
    if (this.picture) { this.terminal.say(this.picture.hide); this.picture = null; return this.terminal.invalidate(true); }
    if (this.steps && this.card) {
      const name = input.is === "key" ? input.name : input.is === "text" ? input.text.toLowerCase() : "", action = this.card.actions.find(({ key }) => key === name);
      if (action) this.act(action);
      else if (this.early && this.early.length < EARLY) this.early.push(input);
      return;
    }
    if (this.steps) {
      this.goIn();
      // 已经在打字的，不丢
      if (input.is !== "text" && input.is !== "paste") return;
    }
    if (this.early) { if (this.early.length < EARLY) this.early.push(input); return; }
    this.touched = true;
    if (input.is === "mouse") return this.pointed(input);
    if (input.is === "paste") return this.pasted(input.text);
    if (input.is === "text") return this.wrote(input.text);
    if (input.is === "key") this.pressed(input);
  }

  private interrupt(): void {
    const now = Date.now();
    if (now - this.lastInterrupt < AGAIN_MS) return this.leave();
    this.lastInterrupt = now;
    if (this.steps) return this.leave();
    this.say([span(this.words.pressAgain)], { ms: AGAIN_MS });
  }

  private wrote(text: string): void {
    const { card, focus } = this;
    if (card) {
      const action = card.actions.find(({ key }) => key === text.toLowerCase());
      if (action) return this.act(action);
      return;
    }
    if (this.menu?.title) { this.menu.cancel?.(); this.menu = null; }
    if (!this.asking && focus === "stream" && text.length === 1 && this.letter(text)) return;
    if (!this.asking && focus === "list") return this.ask(true, text);
    if (!this.asking && !this.canWrite() && !text.startsWith("/") && !this.writing().editor.text.startsWith("/")) return this.letter(text.toLowerCase()) ? undefined : this.result(this.room.kind === "thread" ? w.problems.post_locked({}) : this.words.writeNews, "muted");
    if (!this.asking) this.focus = "input";
    this.recalling = null;
    this.editor.insert(text);
    this.typed();
  }
  /** 选中一条以后，一个字母就能做的事 */
  private letter(text: string): boolean {
    const { target, view } = { target: this.target, view: this.view() };
    if (!target && text !== "n") return false;
    const done = (work: () => void) => { work(); return true; };
    switch (text) {
      case "r": return done(() => this.reply(target));
      case "d": return target?.waiting ? done(() => { this.world.drop(target.waiting!.id); view.selected = null; this.terminal.invalidate(); }) : false;
      case "l": return target?.post || target?.reply ? done(() => this.like()) : false;
      case "e": return target?.post || target?.reply ? done(() => this.command("react")) : false;
      case "o": return done(() => this.openThings());
      case "v": return target?.things.some(({ kind }) => kind === "picture") ? done(() => this.look()) : false;
      case "x": return target?.covered ? done(() => { if (!this.revealed.delete(target.key)) this.revealed.add(target.key); this.terminal.invalidate(); }) : false;
      case "c": return done(() => this.copy(target!.text));
      case "n": return this.room.kind === "board" || this.room.kind === "thread" ? done(() => this.newPost()) : false;
      default: return false;
    }
  }

  private pasted(raw: string): void {
    if (this.card) return;
    const files = this.asking ? [] : filesIn(raw);
    if (files.length && this.canWrite()) return this.attach(files);
    const text = clean(raw);
    if (this.asking) { this.asking.editor.insert(text.replace(/\n+/g, " ")); return this.typed(); }
    if (!this.canWrite()) return this.result(this.words.notHere, "muted");
    this.focus = "input";
    this.menu = null;
    this.writing().editor.insert(text.replace(/\n+$/, ""));
    if (text.split("\n").length > BIG.lines || text.length > BIG.chars) this.pastedBig = true;
    this.typed();
  }

  private act(action: Action): void {
    this.card = null;
    action.run();
    this.terminal.invalidate();
  }

  private pressed(input: Extract<Input, { is: "key" }>): void {
    const { name, ctrl, alt, shift } = input, { terminal } = this, view = this.view();
    if (this.card) {
      const action = this.card.actions.find(({ key }) => key === name);
      if (name === "escape") this.card.cancel?.();
      if (action) this.act(action);
      else if (name === "escape") { this.card = null; terminal.invalidate(); }
      return;
    }
    if (ctrl && !alt) {
      if (name === "k") return this.asking?.places ? this.closeAsking() : this.ask(true);
      if (name === "f") return this.ask(false);
      if (name === "n") return this.jump();
      if (name === "t") return this.command("theme");
      if (name === "r") { if (this.client.live.state.is === "approval") return this.approve(this.client.live.state.why); this.client.live.retryNow(); return; }
      if (name === "d" && this.editor.empty) return this.interrupt();
    }
    if (name === "f1") return this.command("help");
    if (alt && (name === "up" || name === "down")) return this.step(name === "up" ? -1 : 1);
    if (name === "pageup" || name === "pagedown") { view.page(name === "pageup" ? -1 : 1); return terminal.invalidate(); }
    if (shift && (name === "up" || name === "down")) { view.scroll(name === "up" ? -1 : 1); return terminal.invalidate(); }
    if (ctrl && name === "end") { view.toEnd(); return terminal.invalidate(); }
    if (this.menu && this.menuKey(name)) return;
    if (this.asking) return this.askingKey(input);
    if (this.focus === "list") return this.listKey(name);
    if ((name === "up" || name === "down") && !ctrl && !alt) return this.arrow(name as "up" | "down");
    if (this.focus === "stream") return this.streamKey(input);
    this.inputKey(input);
  }

  private menuKey(name: string): boolean {
    const menu = this.menu!, { items } = menu;
    if (name === "up" || name === "down") {
      menu.at = (menu.at + (name === "up" ? -1 : 1) + items.length) % items.length;
      menu.move?.(items[menu.at]);
      this.terminal.invalidate();
      return true;
    }
    if (name === "escape") { menu.cancel?.(); this.menu = null; if (this.asking) this.asking = null; this.terminal.invalidate(); return true; }
    if (name !== "enter" && name !== "tab") return false;
    const item = items[menu.at];
    if (!item) return false;
    // 认识的人里没有，论坛还在找：等它回来再走，不急着去全文搜索
    if (this.asking && this.asked && items.length === 1 && item.value === "find" && !this.asking.hurry) { this.asking.hurry = true; return true; }
    if (menu.from === null) {
      this.menu = null;
      menu.pick?.(item);
      this.terminal.invalidate();
      return true;
    }
    const { editor } = this.writing();
    // 已经写全了的，回车就是执行
    if (name === "enter" && editor.text.slice(menu.from, editor.at).trim() === item.value.trim()) { this.menu = null; return false; }
    editor.replace(menu.from, editor.at, item.value);
    this.menu = null;
    // 后面不用再写什么的命令，选了就做
    if (name === "enter" && item.value.startsWith("/") && !item.value.endsWith(" ") && !/\s/.test(item.value)) { this.submit(); return true; }
    this.typed();
    return true;
  }

  private closeAsking(): void { this.asking = null; this.menu = null; this.terminal.invalidate(); }
  private askingKey({ name, ctrl, alt }: Extract<Input, { is: "key" }>): void {
    const asking = this.asking!;
    if (name === "escape") return this.closeAsking();
    if (name === "enter") return asking.done(asking.editor.text.trim());
    if (name === "backspace" && asking.editor.empty) return this.closeAsking();
    if (asking.editor.key(name, { ctrl, alt })) this.typed();
    this.terminal.invalidate();
  }

  private listKey(name: string): void {
    const rows = this.layout?.rows.filter((row) => row.is === "room" || row.is === "more") ?? [], at = rows.findIndex((row) => row.key === this.listAt);
    if (name === "up" || name === "down") { this.listAt = rows[Math.min(rows.length - 1, Math.max(0, at + (name === "up" ? -1 : 1)))]?.key ?? null; return this.terminal.invalidate(); }
    if (name === "enter" || name === "right") return this.chooseRow(this.listAt);
    if (name === "tab" || name === "escape") { this.pane = "main"; this.focus = this.canWrite() ? "input" : "stream"; this.terminal.invalidate(); }
  }
  private chooseRow(key: string | null): void {
    if (key?.startsWith("more ")) { this.unfolded.add(key.slice(5)); return this.terminal.invalidate(); }
    const room = key && this.roomAt(key);
    if (room) this.enter(room);
  }

  /**
   * 上下键。很多终端把滚轮也变成上下键送来，一下子好几个：来得比手快的就是滚轮，用来滚动；
   * 所以要等几毫秒才知道是不是人按的。
   */
  private arrow(way: "up" | "down"): void {
    const now = performance.now(), { wheel } = this, by = way === "up" ? -1 : 1;
    if (wheel && now - wheel.at < 12) {
      const both = wheel.timer !== null;
      if (wheel.timer) clearTimeout(wheel.timer);
      this.wheel = { way, at: now, timer: null };
      this.view().scroll(by * (both && wheel.way === way ? 2 : 1));
      return this.terminal.invalidate();
    }
    this.wheel = { way, at: now, timer: setTimeout(() => { if (this.wheel) this.wheel.timer = null; this.vertical(by); }, 8) };
  }
  private vertical(by: -1 | 1): void {
    const view = this.view();
    if (this.gone) return;
    if (this.focus === "stream") view.move(by);
    else {
      const { editor } = this.writing(), width = this.layout?.input.width ?? 40;
      if (this.recalling === null && !editor.empty && editor.vertical(by, width)) { /* 在几行之间走 */ }
      else if (this.room.kind !== "chat" && editor.empty && !this.recalling) { if (by < 0 && view.move(by)) this.focus = "stream"; }
      else this.recall(by);
    }
    this.terminal.invalidate();
  }
  /** 找回刚才写过的，正在写的那句也留着 */
  private recall(by: -1 | 1): void {
    const { editor } = this.writing(), now = this.recalling ?? { at: this.said.length, draft: editor.text }, at = now.at + by;
    if (at < 0 || at > this.said.length) return;
    this.recalling = { at, draft: now.draft };
    editor.set(at === this.said.length ? now.draft : this.said[at]);
    if (at === this.said.length) this.recalling = null;
    this.prefs?.setDraft(this.room.key, editor.text);
  }

  private streamKey({ name, ctrl }: Extract<Input, { is: "key" }>): void {
    const view = this.view();
    if (name === "enter") return this.primary();
    if (name === "home") { view.scroll(-1e9); }
    else if (name === "end" || (ctrl && name === "e")) view.toEnd();
    else if (name === "tab") { view.selected = null; this.focus = "list"; if (!this.terminalIsWide) this.pane = "list"; }
    else if (name === "escape" || name === "left") {
      if (this.canWrite() && name === "escape") { view.selected = null; this.focus = "input"; }
      else this.back();
    } else if (name === "backspace" && this.canWrite()) this.focus = "input";
    this.terminal.invalidate();
  }

  private inputKey(input: Extract<Input, { is: "key" }>): void {
    const { name, ctrl, alt, shift } = input, writing = this.writing(), { editor } = writing;
    if (name === "enter") {
      if (ctrl || alt || shift) { editor.insert("\n"); return this.typed(); }
      // 行尾一个反斜线再回车，也是换行
      if (editor.at === editor.text.length && editor.text.endsWith("\\")) { editor.replace(editor.at - 1, editor.at, "\n"); return this.typed(); }
      return this.submit();
    }
    if (name === "tab") {
      if (!shift && this.view().move(-1)) this.focus = "stream";
      else { this.focus = "list"; if (!this.terminalIsWide) this.pane = "list"; }
    } else if (name === "escape") {
      if (writing.replyTo) writing.replyTo = null;
      else if (writing.files.length) { writing.files = []; this.result(this.words.detached, "muted"); }
      else this.back();
    } else if (editor.empty && ctrl && name === "e") this.view().toEnd();
    else if (editor.empty && name === "backspace") {
      if (writing.files.length) { writing.files.pop(); this.result(this.words.detached, "muted"); }
      else if (writing.replyTo) writing.replyTo = null;
    } else if (editor.key(name, { ctrl, alt })) { this.recalling = null; return this.typed(); }
    this.terminal.invalidate();
  }

  // —— 鼠标
  private pointed({ what, x, y }: Extract<Input, { is: "mouse" }>): void {
    const { layout } = this;
    if (!layout || what === "release" || what === "drag") return;
    const inside = (box: { x: number; y: number; width: number; height: number } | null) => box !== null && x >= box.x && x < box.x + box.width && y >= box.y && y < box.y + box.height;
    if (what === "up" || what === "down") { if (inside(layout.stream)) this.view().scroll(what === "up" ? -3 : 3); return this.terminal.invalidate(); }
    if (this.card || this.menu) {
      const at = layout.menu && inside(layout.menu) ? layout.menu.first + y - layout.menu.y : -1;
      if (this.menu?.items[at]) { this.menu.at = at; this.menuKey("enter"); }
      return this.terminal.invalidate();
    }
    if (layout.list && inside(layout.list)) { const row = layout.rows[layout.listTop + y - layout.list.y]; if (row && row.is !== "head" && row.is !== "note") { this.listAt = row.key; this.chooseRow(row.key); } }
    else if (layout.stream && inside(layout.stream)) {
      const view = this.view(), block = view.hit(y - layout.stream.y - (layout.stream.offset ?? 0));
      if (block?.pick) { if (view.selected === block.key && this.focus === "stream") return this.primary(); view.selected = block.key; this.focus = "stream"; }
    } else if (y === layout.wave) { if (this.notice?.room) this.jump(); else this.view().toEnd(); }
    else if (this.canWrite()) this.focus = "input";
    this.terminal.invalidate();
  }
}

const fitName = (text: string) => { const plain = cleanLine(text); return plain.length > 30 ? `${plain.slice(0, 29)}…` : plain; };
const isDark = (color: number) => (0.3 * (color >> 16) + 0.59 * ((color >> 8) & 255) + 0.11 * (color & 255)) < 128;

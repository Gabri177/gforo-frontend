import type { App } from "./app.ts";
import { drawLogo, logoSize, noise, RIPPLE_MS, SIDE, wave } from "./art.ts";
import { blocksOf, clock, newsLine } from "./blocks.ts";
import { cleanLine } from "./engine/clean.ts";
import type { Frame } from "./engine/screen.ts";
import { styleOf } from "./engine/style.ts";
import { fit, glyphs, glyphWidth, textWidth } from "./engine/width.ts";
import type { Item } from "./menus.ts";
import { nameOf, seedOf } from "./names.ts";
import { type Line, lineWidth, type Span, span, wrap } from "./rich.ts";
import type { Block } from "./stream.ts";
import { lookIn, type On, personLook, type Role, type Theme } from "./themes.ts";
import type { Room, RoomKey } from "./world.ts";

type Box = { x: number; y: number; width: number; height: number };
/** 左边的一行 */
type Row = { is: "head" | "note"; key: string; label: string; right?: string } | { is: "more"; key: string; label: string } | { is: "room"; key: RoomKey; label: string; seed?: number; unread: number; muted: boolean; online: boolean; board: boolean };
/** 刚画完的画面，哪里是什么。按键和鼠标要用 */
export type Layout = { list: Box | null; listTop: number; rows: Row[]; stream: (Box & { offset: number }) | null; input: Box; menu: (Box & { first: number }) | null; /** 水面在第几行 */ wave: number };

/** 这么宽就两边一起看；再宽，右边多一栏动静 */
const TWO = 76, THREE = 150;
const FOLD = { chats: 8, friends: 6, boards: 12 };
const INPUT_ROWS = 6, MENU_ROWS = 10, CARD = 76;

const paintOf = (theme: Theme) => (role: Role, on: On = "bg", extra: Partial<Span> = {}) => styleOf(extra.seed === undefined ? lookIn(theme, role, on, pick(extra)) : personLook(theme, extra.seed, on, pick(extra)));
const pick = ({ bold, italic, underline, strike }: Partial<Span>) => ({ ...(bold && { bold }), ...(italic && { italic }), ...(underline && { underline }), ...(strike && { strike }) });

/** 写一串不同样子的字，写到 limit 为止，返回写到哪了 */
function putSpans(frame: Frame, theme: Theme, x: number, y: number, spans: Span[], limit: number, on: On = "bg"): number {
  const paint = paintOf(theme);
  for (const one of spans) x = frame.put(x, y, one.text, paint(one.role ?? "ink", one.on && on === "bg" ? one.on : on, one), limit);
  return x;
}
/** 放不下的从后面丢掉，最后留省略号 */
function cutSpans(spans: Span[], width: number): Span[] {
  const cut: Span[] = [];
  let left = width;
  for (const one of spans) {
    if (left <= 0) break;
    const text = fit(one.text, left);
    cut.push({ ...one, text });
    if (text !== one.text) break;
    left -= textWidth(text);
  }
  return cut;
}

// —— 左边
function listRows({ world, words, lang, unfolded }: App, muted: (key: RoomKey) => boolean): Row[] {
  const rows: Row[] = [{ is: "room", key: "news", label: words.news, unread: world.news.unread, muted: muted("news"), online: false, board: false }];
  const section = (name: keyof typeof FOLD, label: string, right: string | undefined, items: Row[], empty: string) => {
    rows.push({ is: "head", key: `head ${name}`, label, right });
    if (!items.length && empty) rows.push({ is: "note", key: `note ${name}`, label: empty });
    // 有新消息的不会被收起来
    const most = unfolded.has(name) ? items.length : Math.max(FOLD[name], items.findLastIndex((row) => row.is === "room" && row.unread > 0 && !row.board) + 1);
    rows.push(...items.slice(0, most));
    if (items.length > most) rows.push({ is: "more", key: `more ${name}`, label: words.moreOf(items.length - most) });
  };
  const chatting = new Set(world.chats.map(({ user }) => user.id));
  section("chats", words.chats, undefined, world.chats.map((chat): Row => ({ is: "room", key: chat.key, label: nameOf(chat.user, words, lang), seed: seedOf(chat.user), unread: chat.unread, muted: muted(chat.key), online: chat.online === true, board: false })), world.can("message") ? words.noChats : words.chatsOff);
  const here = world.friends.filter(({ online }) => online).length, friends = world.friends.filter(({ user }) => user.id !== null && !chatting.has(user.id)).sort((a, b) => Number(b.online === true) - Number(a.online === true));
  if (friends.length || !world.friends.length) section("friends", words.friends, here ? words.online(here) : undefined, friends.map(({ user, online }): Row => ({ is: "room", key: `u${user.id!}`, label: nameOf(user, words, lang), seed: seedOf(user), unread: 0, muted: false, online: online === true, board: false })), world.friends.length ? "" : words.noFriends);
  section("boards", words.boards, undefined, world.boards.map((room): Row => ({ is: "room", key: room.key, label: cleanLine(room.board.name), unread: room.unread, muted: true, online: false, board: true })), "");
  return rows;
}

/** 放得下时，每一段前面空一行 */
const airy = (rows: Row[], height: number): Row[] => (rows.length + 3 > height ? rows : rows.flatMap((row): Row[] => (row.is === "head" ? [{ is: "note", key: `gap ${row.key}`, label: "" }, row] : [row])));

function drawList(app: App, frame: Frame, box: Box, rows: Row[], before: number): number {
  const { theme, focus } = app, paint = paintOf(theme), here: string = app.room.kind === "thread" && app.room.from ? app.room.from : app.room.key;
  const at = rows.findIndex(({ key }) => key === (focus === "list" ? app.listAt : here)), most = Math.max(0, rows.length - box.height);
  let top = Math.min(before, most);
  if (at >= 0) top = Math.min(Math.max(top, at - box.height + 2), Math.max(0, at - 1), most);
  for (let y = 0; y < box.height; y++) {
    const row = rows[top + y], line = box.y + y, end = box.x + box.width - 1;
    if (!row) break;
    if (row.is === "head") {
      const x = frame.put(box.x + 1, line, row.label, paint("muted", "bg", { bold: true }), end);
      if (row.right && end - textWidth(row.right) > x) frame.put(end - textWidth(row.right), line, row.right, paint("muted"), end);
      continue;
    }
    const chosen = focus === "list" && row.key === app.listAt, open = row.key === here, on: On = chosen ? "accent" : open ? "selected" : "bg";
    if (on !== "bg") frame.fill(box.x, line, box.width, 1, paint("ink", on));
    if (open || chosen) frame.put(box.x, line, chosen ? "›" : "⡇", paint("accent", on));
    if (row.is !== "room") { frame.putFit(box.x + 3, line, row.label, paint("muted", on), end); continue; }
    const count = row.unread > 0 ? (row.unread > 99 ? "99+" : String(row.unread)) : "", loud = row.unread > 0 && !row.muted;
    if (row.board) frame.put(box.x + 1, line, "#", paint("faint", on));
    // 在线的：实心的点，和颜色无关也看得出
    else if (row.online) frame.put(box.x + 1, line, "⠶", paint("good", on));
    const limit = end - (count ? textWidth(count) + (loud ? 3 : 1) : 0);
    frame.putFit(box.x + 3, line, row.label, paint("ink", on, { bold: loud || open, ...(row.seed !== undefined && on === "bg" && { seed: row.seed }) }), limit);
    if (count) frame.put(end - textWidth(count) - (loud ? 2 : 0), line, loud ? `• ${count}` : count, paint(loud ? "fresh" : "muted", on, { bold: loud }), end);
  }
  return top;
}

// —— 中间
type Laid = { room: Room; key: string; blocks: Block[]; targets: App["targets"] };
const laid = new WeakMap<App, Laid>();
/** 没变过的不重新排：动画时一秒要画几十次 */
function layBlocks(app: App, width: number, now: number): Block[] {
  const { room, world, words, lang, revealed, justSent } = app, waiting = world.waitingIn(room), old = laid.get(app);
  const key = [lang, room.version, typeof room.loading === "string" ? room.loading : room.loading.code, room.digging, width, [...revealed].join(), [...justSent].join(), waiting.map((item) => `${item.id}${item.state}${now - item.at > 400}${item.upload?.sent ?? ""}`).join(), new Date(now).toDateString(), world.boards.length, world.me?.id].join("|");
  if (old && old.room === room && old.key === key) return old.blocks;
  const { blocks, targets } = blocksOf(room, { width, words, lang, site: app.client.site, me: world.me?.username, world, revealed, problem: (problem) => app.problemText(problem), justSent, now });
  laid.set(app, { room, key, blocks, targets });
  app.targets = targets;
  return blocks;
}

function drawLine(app: App, frame: Frame, box: Box, y: number, line: Line, on: On, veil: number, seed: number, now: number): void {
  const paint = paintOf(app.theme), limit = box.x + box.width, base = on === "bg" && line.on ? line.on : on;
  if (on !== "bg") frame.fill(box.x, y, box.width, 1, paint("ink", on));
  let x = box.x;
  for (const [index, one] of line.spans.entries()) {
    // 代码那样的底，从正文开始的地方才铺
    const under: On = base !== on && index > 0 ? base : on, style = paint(one.role ?? "ink", one.on && on === "bg" ? one.on : under, one), start = x;
    x = frame.put(x, y, one.text, style, limit);
    if (veil >= 1 || one.seed !== undefined || one.role === "faint" || one.role === "accent") continue;
    // 从左到右一个个解开。字早就在那里了，只是先盖着一层点
    const hidden = paint("accent", under);
    let cell = start;
    for (const glyph of glyphs(one.text)) {
      const wide = glyphWidth(glyph), when = 0.75 * ((cell - box.x) / box.width) + 0.25 * (((cell * 7919 + seed * 104729) % 97) / 97);
      if (cell + wide > limit) break;
      if (glyph.trim() && veil < when) frame.put(cell, y, Array.from({ length: wide }, (_, part) => noise(cell * 31 + part + seed + Math.floor(now / 45) * 131)).join(""), hidden, limit);
      cell += wide;
    }
  }
  if (base !== on && x < limit - 1) frame.fill(x, y, Math.min(limit - 1, box.x + 104) - x, 1, paint("ink", base));
}

function drawStream(app: App, frame: Frame, box: Box, now: number): { offset: number; moving: boolean } {
  const { room, theme, focus } = app, view = app.view(), blocks = layBlocks(app, box.width, now), paint = paintOf(theme);
  view.settle(blocks, box.height);
  const wish = app.wishes.get(room.key);
  if (wish && (room.kind === "help" || room.loading === "ready")) {
    app.wishes.delete(room.key);
    if (wish.key === "top") view.scroll(-1e9);
    else if (wish.select) { if (blocks.some(({ key }) => key === wish.key)) { view.select(wish.key); app.focus = "stream"; } }
    else view.reveal(wish.key);
  }
  const offset = room.kind === "chat" || room.kind === "board" || room.kind === "news" ? view.spare : 0;
  let moving = false;
  for (const { row, line, block, index } of view.visible()) {
    const y = box.y + offset + row, chosen = block.key === view.selected, came = app.arriving.get(block.key), part = came === undefined ? 1 : (now - came) / app.arriveMs;
    if (part < 1) moving = true;
    drawLine(app, frame, box, y, line, chosen ? "selected" : "bg", part, index * 17 + (came ?? 0) % 1000, now);
    if (chosen) frame.put(box.x, y, focus === "stream" ? "⣿" : "⡇", paint("accent", "selected"));
  }
  for (const [key, at] of app.arriving) if (now - at > app.arriveMs) app.arriving.delete(key);
  app.reach(room, view, box.height);
  return { offset, moving };
}

/** 最右边：最近的动静，不用离开就看得到 */
function drawSide(app: App, frame: Frame, box: Box): void {
  const { theme, words, lang, world } = app, paint = paintOf(theme), rows: Span[][] = [];
  for (const item of [...world.news.items].reverse()) {
    if (rows.length > box.height) break;
    const { who, what, about, text: said } = newsLine(item, words, lang, app.client.site), text = said || about;
    rows.push(cutSpans([span(item.read ? "  " : "• ", "fresh", { bold: true }), who, span(` ${what}`, "muted")], box.width - 8), ...(text ? [cutSpans([span(`  ${text}`, "muted")], box.width - 1)] : []), []);
    rows[rows.length - (text ? 3 : 2)].push(span(`  ${clock(item.at)}`, "muted"));
  }
  frame.put(box.x + 1, box.y, words.news, paint("muted", "bg", { bold: true }));
  if (!rows.length) for (const [index, spans] of wrap([span(words.noNews, "muted")], box.width - 2).entries()) putSpans(frame, theme, box.x + 1, box.y + 2 + index, spans, box.x + box.width);
  for (const [index, spans] of rows.slice(0, box.height - 2).entries()) putSpans(frame, theme, box.x, box.y + 2 + index, spans, box.x + box.width);
}

function drawEdge(app: App, frame: Frame, x: number, y: number, height: number): void {
  const style = paintOf(app.theme)("faint");
  for (let row = 0; row < height; row++) frame.put(x, y + row, SIDE[row % SIDE.length], style);
}

// —— 上面一行
function drawStatus(app: App, frame: Frame, now: number): void {
  const { theme, words, world, room, client } = app, paint = paintOf(theme), { state } = client.live, W = frame.width;
  let x = frame.put(1, 0, "gforo", paint("accent", "bg", { bold: true }));
  // 断了会自己再连，不是出错，所以不用红的
  const role: Role = state.is === "on" ? "good" : state.is === "starting" || state.is === "off" ? "muted" : state.is === "retrying" ? "fresh" : "bad", mark = state.is === "on" ? "⠶" : state.is === "stopped" || state.is === "approval" ? "✗" : "⠤";
  const seconds = state.is === "retrying" ? Math.max(0, Math.ceil((state.nextAt - now) / 1000)) : 0;
  const link = state.is === "on" ? words.on : state.is === "starting" ? words.starting : state.is === "retrying" ? words.retrying(seconds) : state.is === "approval" ? words.approval : state.is === "stopped" ? words.stopped : words.off;
  const right: Span[][] = [[span(clock(now), "muted")], [span(`${mark} ${link}`, role)]];
  if (app.quiet) right.push([span(words.quietNow, "muted")]);
  if (world.me) right.push([span(nameOf(world.me, words, app.lang), "ink", { seed: seedOf(world.me) })]);
  // 放不下时先丢掉左边的：时间和连没连上总在
  const place = W < TWO && app.pane === "list" ? "" : app.titleOf(), least = Math.min(24, textWidth(place)) + 4;
  let left = W - 1;
  for (const spans of right) {
    const wide = lineWidth(spans);
    if (left - wide < x + least) break;
    left -= wide;
    putSpans(frame, theme, left, 0, spans, W);
    left -= 3;
  }
  if (!place) return;
  x = frame.put(x + 2, 0, room.kind === "board" ? "# " : "", paint("faint"));
  const extra = room.kind === "chat" ? (room.online ? `  ⠶ ${words.onlineNow}` : "") : room.kind === "board" && room.board.anonymous ? `  ${words.anonymous}` : "", muted = app.isMuted(room.key) ? `  ${words.muted}` : "";
  x = frame.putFit(x, 0, app.titleOf(), paint("ink", "bg", { bold: true, ...(room.kind === "chat" && { seed: seedOf(room.user) }) }), left);
  if (x + textWidth(extra + muted) < left) frame.put(x, 0, extra + muted, paint("muted"));
}

// —— 水面
function drawWave(app: App, frame: Frame, y: number, now: number): boolean {
  const { theme, words, client } = app, paint = paintOf(theme), { state } = client.live, W = frame.width, view = app.view();
  app.ripples = app.ripples.filter(({ at }) => now - at < RIPPLE_MS);
  for (const [x, { glyph, high }] of wave(W, { calm: state.is !== "on", ripples: app.ripples, now }).entries()) frame.put(x, y, glyph, paint(high > 0.22 ? "accent" : "faint"));
  const unseen = view.unseen, side = app.pane === "main" || W >= TWO ? (unseen ? [span(` ${words.fresh(unseen)} `, "fresh", { bold: true })] : !view.following && view.below > 2 ? [span(` ${words.below} `, "muted")] : []) : [];
  const right = side.length ? W - 2 - lineWidth(side) : W - 1;
  if (side.length) putSpans(frame, theme, right, y, side, W);
  let said: Span[] = [];
  const { notice } = app;
  if (notice && now < notice.until) {
    const jump = notice.room && notice.room !== app.room.key ? [span(`  ${words.jump}`, "accent")] : [], room = right - 4 - lineWidth(jump);
    said = [...cutSpans(notice.spans, room), ...jump];
  } else if (state.is === "retrying") {
    const seconds = Math.max(0, Math.ceil((state.nextAt - now) / 1000));
    said = cutSpans([span(words.retryingLong(seconds), "fresh")], right - 6);
  }
  if (state.is === "retrying") app.wakeAt(now + 1000);
  if (said.length) putSpans(frame, theme, 2, y, [span(" "), ...said, span(" ")], right);
  return app.ripples.length > 0;
}

// —— 输入
function contextOf(app: App): Span[] | null {
  const { words } = app, { replyTo, files } = app.writing(), spans: Span[] = [];
  if (app.asking) return null;
  if (replyTo) spans.push(span("↳ ", "accent"), span(words.replyTo(replyTo.name), "muted"));
  if (files.length) spans.push(span(`${spans.length ? "   " : ""}↧ `, "accent"), span(files.length > 2 ? words.files(files.length) : files.map((file) => cleanLine(file.split(/[\\/]/).at(-1))).join("  "), "link"));
  return spans.length ? spans : null;
}
function placeholder(app: App): string {
  const { room, words } = app, { replyTo } = app.writing();
  if (app.focus === "list") return words.typeToFind;
  if (!app.canWrite()) return words.listening;
  if (room.kind === "chat") return room.friend === false ? words.notFriend : words.writeTo(nameOf(room.user, words, app.lang));
  if (room.kind === "board") return words.writePost(cleanLine(room.board.name));
  return replyTo ? words.writeReplyTo(replyTo.name) : words.writeReply;
}
function drawInput(app: App, frame: Frame, box: Box, context: Span[] | null): void {
  const { theme, asking, words, focus } = app, paint = paintOf(theme), { editor } = app;
  let { y } = box;
  if (context) putSpans(frame, theme, 1, y++, cutSpans(context, frame.width - 2), frame.width);
  const prompt = asking ? `${asking.prompt} › ` : "› ", active = asking !== null || focus === "input";
  frame.put(1, y, prompt, paint(active ? "accent" : "faint", "bg", { bold: active }));
  const rows = editor.rows(box.width), place = editor.place(box.width), shown = box.height - (context ? 1 : 0), top = Math.min(Math.max(0, place.row - shown + 1), Math.max(0, rows.length - shown));
  if (editor.empty) frame.putFit(box.x, y, asking ? "" : placeholder(app), paint("muted"), frame.width - 1);
  const command = /^\/(?!\/)\S*/.exec(editor.text)?.[0].length ?? 0;
  for (const [index, row] of rows.slice(top, top + shown).entries()) {
    const head = Math.max(0, Math.min(row.text.length, asking ? 0 : command - row.start));
    const x = frame.put(box.x, y + index, row.text.slice(0, head), paint("accent", "bg", { bold: true }));
    frame.put(x, y + index, row.text.slice(head), paint("ink"));
  }
  if (rows.length > shown) frame.put(frame.width - 1, y, top > 0 ? "⠉" : " ", paint("muted"));
  // 快写满了才说还剩多少
  const { room } = app, most = asking || !app.canWrite() || room.kind === "board" ? 0 : room.kind === "chat" || app.writing().replyTo ? 500 : 2000, left = most - editor.text.trim().length;
  if (most && left < 60 && !command) { const text = left < 0 ? words.over(-left) : words.left(left); app.count = [span(text, left < 0 ? "bad" : "muted", { bold: left < 0 })]; } else app.count = null;
  if (active && !app.card) frame.cursor = { x: Math.min(frame.width - 1, box.x + place.column), y: y + place.row - top };
}

/** 最下面：现在按什么有用。放得下几个写几个，最重要的在前面 */
function hintsOf(app: App): [string, string][] {
  const { words: { hint }, card, menu, asking, focus, room, target } = app, view = app.view();
  if (app.picture) return [["Esc", hint.back]];
  if (card) return card.actions.map(({ name, label }) => [name, label]);
  if (menu) return [["↑↓", hint.move], ["Enter", hint.pick], ...(menu.from === null ? [] : [["Tab", hint.complete] as [string, string]]), ["Esc", hint.cancel]];
  if (asking) return [["Enter", hint.find], ["Esc", hint.cancel]];
  const always: [string, string][] = [["Ctrl+K", hint.find], ["/", hint.commands], ["F1", hint.help], ["Ctrl+C", hint.quit]];
  if (focus === "list") return [["↑↓", hint.move], ["Enter", hint.open], ["Tab", hint.back], ...always];
  if (focus === "stream") {
    const all: [string, string][] = [["↑↓", hint.move]], isPost = Boolean(target?.post || target?.reply);
    if (target?.waiting) return [...all, ...(target.waiting.state === "failed" ? [["r", hint.retry], ["d", hint.drop]] as [string, string][] : []), ["Esc", hint.back]];
    if (view.selected && (room.kind !== "thread" && isPost)) all.push(["Enter", hint.open]);
    if (isPost && app.canReply) all.push(["r", hint.reply]);
    if (target?.covered) all.push(["x", hint.reveal]);
    if (target?.things.some(({ kind }) => kind === "picture")) all.push(["v", hint.preview]);
    if (target?.things.length) all.push(["o", hint.link]);
    if (isPost) all.push(["l", hint.like], ["e", hint.react]);
    if (target) all.push(["c", hint.copy]);
    return [...all, ["Esc", app.canWrite() ? hint.write : hint.back], ...always];
  }
  const { editor, replyTo, files } = app.writing();
  if (!editor.empty || files.length) return [["Enter", room.kind === "board" ? hint.publish : hint.send], ["Ctrl+J", hint.newline], ...(replyTo || files.length ? [["Esc", hint.cancel] as [string, string]] : []), ...always.slice(0, 2)];
  return [...(app.hasNews ? [["Ctrl+N", hint.next] as [string, string]] : []), ["Tab", hint.choose], ...always, ["Esc", room.kind === "thread" ? hint.back : hint.list]];
}
function drawHints(app: App, frame: Frame): void {
  const { theme, count } = app, paint = paintOf(theme), y = frame.height - 1, limit = frame.width - 1 - (count ? lineWidth(count) + 2 : 0);
  let x = 1;
  for (const [key, label] of hintsOf(app)) {
    if (x + textWidth(key) + 1 + textWidth(label) > limit) break;
    x = frame.put(x, y, key, paint("accent"));
    x = frame.put(x + 1, y, label, paint("muted")) + 3;
  }
  if (count) putSpans(frame, theme, frame.width - 1 - lineWidth(count), y, count, frame.width);
}

// —— 浮在水面上的：菜单和要人决定的事
/** 上边是一道小水波，和别处的分隔是一家的 */
function float(frame: Frame, theme: Theme, box: Box): void {
  const paint = paintOf(theme);
  // 右边留一格空，不贴着后面的字
  frame.fill(box.x, box.y, box.width + 1, box.height, paint("ink"));
  frame.fill(box.x, box.y, box.width, box.height, paint("ink", "raised"));
  for (const [index, { glyph }] of wave(box.width, { calm: false, ripples: [], now: 0 }).entries()) frame.put(box.x + index, box.y, glyph, paint("accent"));
}
function drawMenu(app: App, frame: Frame, bottom: number): Layout["menu"] {
  const { theme, menu } = app, paint = paintOf(theme);
  if (!menu?.items.length) return null;
  const { items, at, title } = menu, rows = Math.min(items.length, MENU_ROWS, bottom - 2 - (title ? 1 : 0)), first = Math.min(Math.max(0, at - rows + 1, Math.min(at - 1, items.length - rows)), Math.max(0, items.length - rows));
  if (rows < 1) return null;
  const names = Math.min(28, Math.max(...items.map(({ label }) => textWidth(label)))), size = (item: Item) => names + (item.about ? textWidth(item.about) + 3 : 0) + (item.right ? textWidth(item.right) + 3 : 0) + 5;
  const width = Math.min(frame.width - 2, CARD, Math.max(26, title ? textWidth(title) + 4 : 0, ...items.map(size))), height = rows + 1 + (title ? 1 : 0);
  // 给选中的那条选表情、选链接时，靠右边，不挡着它
  const box = { x: app.focus === "stream" && menu.from === null && !app.asking ? Math.max(1, frame.width - width - 2) : 1, y: bottom - height, width, height };
  float(frame, theme, box);
  if (title) frame.putFit(box.x + 2, box.y + 1, title, paint("muted", "raised", { bold: true }), box.x + width - 1);
  const start = box.y + 1 + (title ? 1 : 0), end = box.x + width - 1;
  for (let row = 0; row < rows; row++) {
    const { label, about, right } = items[first + row], y = start + row, on: On = first + row === at ? "accent" : "raised";
    if (on === "accent") { frame.fill(box.x, y, width, 1, paint("ink", on)); frame.put(box.x, y, "›", paint("ink", on)); }
    const limit = right ? end - textWidth(right) - 1 : end, x = frame.putFit(box.x + 2, y, label, paint("ink", on, { bold: true }), Math.min(limit, about ? box.x + 2 + names : limit));
    if (about && box.x + names + 6 < limit) frame.putFit(Math.max(x + 2, box.x + names + 4), y, about, paint("muted", on), limit);
    if (right) frame.put(end - textWidth(right), y, right, paint(right.startsWith("•") ? "fresh" : "muted", on), end);
  }
  if (items.length > rows) frame.put(box.x + width - 1, start + Math.round((first / Math.max(1, items.length - rows)) * (rows - 1)), "⡇", paint("accent", "raised"));
  return { x: box.x, y: start, width, height: rows, first };
}
function drawCard(app: App, frame: Frame, bottom: number, left = 1): void {
  const { theme, card } = app, paint = paintOf(theme);
  if (!card) return;
  const width = cardWidth(frame), inner = width - 4, title = wrap([span(card.title, card.bad ? "bad" : "accent", { bold: true })], inner);
  const body = card.body.flatMap((spans) => (spans.length ? wrap(spans, inner) : [[]])), most = Math.max(1, bottom - 5 - title.length);
  const lines = [...title, ...(body.length ? [[], ...body.slice(0, most), ...(body.length > most ? [[span("…", "muted")]] : [])] : []), []];
  const box = { x: left, y: bottom - lines.length - 2, width, height: lines.length + 2 };
  float(frame, theme, box);
  for (const [index, spans] of lines.entries()) putSpans(frame, theme, box.x + 2, box.y + 1 + index, spans, box.x + width - 1, "raised");
  let x = box.x + 2;
  const y = box.y + box.height - 1;
  for (const [index, { name, label }] of card.actions.entries()) {
    const on: On = index === 0 && card.actions.length > 1 ? "accent" : "raised", text = ` ${name}  ${label} `;
    if (x + textWidth(text) > box.x + width) break;
    x = frame.put(x, y, text, paint(on === "accent" ? "ink" : "muted", on)) + 2;
  }
}

const cardWidth = (frame: Frame) => Math.min(frame.width - 2, CARD);

// —— 开始
/** 第一次来，等本人点一下：名字在上面，要做什么在下面，都在中间 */
function drawJoin(app: App, frame: Frame, now: number): boolean {
  const paint = paintOf(app.theme), W = frame.width, H = frame.height, room = 13, { width, height, unit } = logoSize(Math.min(W - 6, 64), H - room - 3), shown = unit > 1.5;
  const top = Math.max(1, Math.floor((H - room - height - 1) / 2));
  if (shown) drawLogo(frame, Math.max(0, Math.floor((W - width) / 2)), top, unit, 0, now, { dry: paint("muted"), wet: paint("accent"), edge: paint("fresh") });
  drawCard(app, frame, shown ? Math.min(H - 1, top + height + 1 + room) : H - 1, Math.max(1, Math.floor((W - cardWidth(frame)) / 2)));
  return shown;
}

function drawStart(app: App, frame: Frame, now: number): boolean {
  const { theme, steps, words } = app, paint = paintOf(theme), W = frame.width, H = frame.height, list = steps ?? [], done = list.filter((step) => step.done !== null).length;
  const { width, height, unit } = logoSize(Math.min(W - 6, 64), H - list.length - 6), x = Math.max(0, Math.floor((W - width) / 2)), y = Math.max(0, Math.floor((H - height - list.length - 4) / 2));
  // 水涨到做完的那一步，用一小会儿涨上去
  const target = done / Math.max(1, list.length), part = Math.min(1, (now - app.stepsDone) / 380), before = Math.max(0, (done - 1) / Math.max(1, list.length)), level = done ? before + (target - before) * (1 - (1 - part) ** 3) : 0;
  drawLogo(frame, x, y, unit, level, now, { dry: paint("muted"), wet: paint("accent"), edge: paint("fresh") });
  const labels = Math.max(...list.map(({ label }) => textWidth(label))), rowWidth = Math.min(W - 4, labels + 5 + 24), left = Math.max(1, Math.floor((W - rowWidth) / 2));
  for (const [index, step] of list.entries()) {
    const row = y + height + 2 + index, now_ = index === done, mark = step.done === null ? (now_ ? "⠶" : " ") : step.bad ? "✗" : "✓";
    frame.put(left, row, mark, paint(step.done === null ? "accent" : step.bad ? "bad" : "good", "bg", { bold: true }));
    frame.put(left + 2, row, step.label, paint(step.done === null && !now_ ? "faint" : "muted"));
    if (step.done !== null) frame.putFit(left + labels + 5, row, step.done, paint(step.bad ? "bad" : "ink"), W - 1);
  }
  if (H > height + list.length + 5) frame.put(Math.max(0, Math.floor((W - textWidth(words.skip)) / 2)), H - 2, words.skip, paint("muted"));
  return true;
}

/** 画一整屏。返回 true 是还有东西在动 */
export function drawScene(app: App, frame: Frame, now: number): boolean {
  const { theme, words } = app, paint = paintOf(theme), W = frame.width, H = frame.height;
  frame.clear(paint("ink"));
  if (W < 24 || H < 8) { frame.putFit(0, Math.floor(H / 2), words.tooSmall, paint("ink")); return false; }
  if (app.steps) return app.card ? drawJoin(app, frame, now) : drawStart(app, frame, now);
  // 每分钟换一次时间
  app.wakeAt(Math.min((Math.floor(now / 60_000) + 1) * 60_000, app.notice && now < app.notice.until ? app.notice.until : Infinity));
  if (app.picture) {
    const { picture } = app, box = { x: 2, y: 2, width: Math.min(W - 4, 120), height: H - 5 };
    frame.putFit(1, 0, cleanLine(picture.name) || words.picture, paint("ink", "bg", { bold: true }));
    drawHints(app, frame);
    // 图要在这一屏画完以后再放
    if (!app.pictureShown) { app.pictureShown = true; queueMicrotask(() => app.terminal.say(picture.show(box.x, box.y, box.width, box.height))); }
    return false;
  }
  const context = contextOf(app), prompt = app.asking ? textWidth(`${app.asking.prompt} › `) + 1 : 3, inputWidth = Math.max(4, W - prompt - 2);
  const inputRows = Math.min(app.editor.rows(inputWidth).length, Math.max(1, Math.min(INPUT_ROWS, Math.floor(H / 3)))) + (context ? 1 : 0), waveAt = H - 2 - inputRows;
  const body = { y: 2, height: waveAt - 2 }, wide = W >= TWO, listWidth = wide ? Math.min(30, Math.max(22, Math.floor(W * 0.22))) : W, sideWidth = W >= THREE && app.room.kind !== "news" ? 40 : 0;
  const rows = airy(listRows(app, (key) => app.isMuted(key)), body.height), input = { x: prompt, y: waveAt + 1, width: inputWidth, height: inputRows };
  const layout: Layout = { list: null, listTop: app.layout?.listTop ?? 0, rows, stream: null, input, menu: null, wave: waveAt };
  let moving = false;
  if (wide || app.pane === "list") {
    layout.list = { x: 0, y: body.y, width: listWidth, height: body.height };
    layout.listTop = drawList(app, frame, layout.list, rows, layout.listTop);
  }
  if (wide || app.pane === "main") {
    const x = wide ? listWidth + 1 : 0, box = { x, y: body.y, width: W - x - (sideWidth ? sideWidth + 1 : 0), height: body.height };
    if (wide) drawEdge(app, frame, listWidth, 1, waveAt - 1);
    const drawn = drawStream(app, frame, box, now);
    layout.stream = { ...box, offset: drawn.offset };
    moving = drawn.moving;
    if (sideWidth) { drawEdge(app, frame, W - sideWidth - 1, 1, waveAt - 1); drawSide(app, frame, { x: W - sideWidth, y: body.y, width: sideWidth, height: body.height }); }
  }
  drawStatus(app, frame, now);
  moving = drawWave(app, frame, waveAt, now) || moving;
  drawInput(app, frame, input, context);
  drawHints(app, frame);
  if (app.card) drawCard(app, frame, waveAt);
  else layout.menu = drawMenu(app, frame, waveAt);
  app.layout = layout;
  return drawFlow(app, frame, now) || moving;
}

/** 换地方时，新的画面像水一样从左边漫过来 */
function drawFlow(app: App, frame: Frame, now: number): boolean {
  const { flow, layout } = app;
  if (!flow) return false;
  const part = (now - flow.at) / app.flowMs;
  if (part >= 1 || flow.from.width !== frame.width || flow.from.height !== frame.height) { app.flow = null; return false; }
  const box = flow.whole || !layout?.stream ? { x: 0, y: 0, width: frame.width, height: frame.height } : layout.stream, edge = paintOf(app.theme)("accent"), front = part * (box.width + 8) - 4;
  for (let y = box.y; y < box.y + box.height; y++) {
    const at = Math.round(box.x + front + 3 * Math.sin(y * 0.7 + part * 5)), from = Math.max(box.x, at);
    for (let x = from; x < box.x + box.width; x++) {
      const cell = y * frame.width + x, glyph = flow.from.glyphs[cell];
      if (glyph === "" && x === from) { frame.put(x, y, " ", flow.from.styles[cell]); continue; }
      if (glyph === "") continue;
      const wide = x + 1 < frame.width && flow.from.glyphs[cell + 1] === "";
      if (wide && x + 1 >= box.x + box.width) frame.put(x, y, " ", flow.from.styles[cell]);
      else frame.put(x, y, glyph, flow.from.styles[cell]);
    }
    if (at >= box.x && at < box.x + box.width) frame.put(at, y, y % 2 ? "⡱" : "⢎", edge);
  }
  return true;
}

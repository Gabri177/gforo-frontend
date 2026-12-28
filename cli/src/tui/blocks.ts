import type { Outgoing, PostItem, Problem, ReplyHit, User } from "../core/index.ts";
import { CLI } from "../text/words.ts";
import { cleanLine } from "./engine/clean.ts";
import { fit, pad, textWidth } from "./engine/width.ts";
import { brief, layout, read, type Thing } from "./markdown.ts";
import { nameOf, seedOf } from "./names.ts";
import { type Line, lineWidth, type Span, span, wrap } from "./rich.ts";
import type { Block } from "./stream.ts";
import type { Lang, Words } from "./words.ts";
import type { BoardRoom, Chat, Find, News, NewsItem, Room, Thread, ThreadReply, World } from "./world.ts";

export type Showing = {
  width: number; words: Words; lang: Lang; site: string;
  /** 我的登录名，看得出谁在叫我 */
  me: string | undefined;
  world: World;
  /** 打开看过的剧透 */
  revealed: Set<string>;
  problem: (problem: Problem) => string;
  /** 刚发好的，还亮着勾 */
  justSent: Set<string>;
  now: number;
};

/** 选中的那条是什么，能对它做什么 */
export type Target = {
  room: Room; key: string;
  things: Thing[]; covered: boolean;
  /** 复制的是原文 */
  text: string;
  post?: { id: number; title: string };
  reply?: { id: number; name: string; postId: number; postTitle: string };
  person?: User & { id: number };
  waiting?: Outgoing;
};
type Targets = Map<string, Target>;

/** 这么宽时，时间和名字各占一栏 */
const WIDE = 62;
/** 太长的一行看着累，正文最宽到这里 */
const READABLE = 100;
/** 中间的东西对着正文的中间，不是对着很宽的窗口的中间 */
const CENTRED = READABLE + 20;
const BUSY = "⠶";

const two = (n: number) => String(n).padStart(2, "0");
export const clock = (at: number) => { const date = new Date(at); return `${two(date.getHours())}:${two(date.getMinutes())}`; };
const dayOf = (at: number) => { const date = new Date(at); return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime(); };
function dayName(at: number, { words, lang, now }: Showing): string {
  const days = Math.round((dayOf(now) - dayOf(at)) / 86_400_000), date = new Date(at);
  if (days === 0) return words.today;
  if (days === 1) return words.yesterday;
  const how: Intl.DateTimeFormatOptions = days < 7 && days > 0 ? { weekday: "long" } : { ...(date.getFullYear() !== new Date(now).getFullYear() && { year: "numeric" }), month: "long", day: "numeric" };
  return date.toLocaleDateString(lang === "zh" ? "zh-CN" : "en", how);
}
const when = (at: number, showing: Showing) => (dayOf(at) === dayOf(showing.now) ? clock(at) : `${dayName(at, showing)} ${clock(at)}`);

/** 分隔的一行，两边是一小段水面 */
function divider(key: string, text: string, all: number, fresh = false): Block {
  const width = Math.min(all, CENTRED);
  const side = "⠤⠒⠉⠒⠤", role = fresh ? "fresh" : "faint", room = Math.max(0, Math.floor((width - textWidth(text) - 2 - side.length * 2) / 2));
  return { key, pick: false, counts: false, lines: [{ spans: [] }, { spans: [span(" ".repeat(room) + side + " ", role), span(text, fresh ? "fresh" : "muted", { bold: fresh }), span(` ${side}`, role)] }, { spans: [] }] };
}
/** 中间的一句话 */
const middle = (key: string, text: string, all: number, width = Math.min(all, CENTRED)): Block => ({ key, pick: false, counts: false, lines: [{ spans: [] }, ...wrap([span(text, "muted")], width - 4).map((spans) => ({ spans: [span(" ".repeat(Math.max(0, Math.floor((width - lineWidth(spans)) / 2)))), ...spans] })), { spans: [] }] });
const gap = (key: string): Block => ({ key: `gap ${key}`, pick: false, counts: false, lines: [{ spans: [] }] });
const indent = (lines: Line[], by: string): Line[] => lines.map((line) => ({ ...line, spans: [span(by), ...line.spans] }));

/** 发出去的那条后面跟着什么：点、勾，或者为什么没发成 */
function fate(item: Outgoing, { words, problem, world, now }: Showing): { mark: Span[]; note: Span[] | null } {
  if (item.state === "failed") {
    const why = item.why ? problem(item.why) : world.unsure.has(item.id) ? words.unsure : "";
    return { mark: [], note: [span(`✗ ${words.notSent}`, "bad", { bold: true }), span(why && `  ${why}`, "bad"), span(`  r ${words.hint.retry}`, "muted")] };
  }
  if (item.state === "uploading" && item.upload) return { mark: [], note: [span(words.uploading(fit(cleanLine(item.upload.file.split(/[\\/]/).at(-1)), 24), Math.floor((100 * item.upload.sent) / Math.max(1, item.upload.total))), "muted")] };
  if (item.state === "waiting" || item.why) return { mark: [], note: [span(`◦ ${words.queued}`, "muted")] };
  // 很快就好的不闪
  return { mark: now - item.at > 400 ? [span(` ${BUSY}`, "muted")] : [], note: null };
}
/** 还没传完的文件，先写上名字 */
const attached = (item: Outgoing | undefined): Line[] => (item?.draft.files ?? []).map((path) => ({ spans: [span(`↧ ${cleanLine(path.split(/[\\/]/).at(-1))}`, "link")] }));

// —— 私信
type Said = { key: string; mine: boolean; at: number; text: string; via: string | null; waiting?: Outgoing };
function chatBlocks(chat: Chat, showing: Showing, targets: Targets): Block[] {
  const { width, words, lang, world, me, site, justSent } = showing;
  const said: Said[] = [
    ...chat.messages.map((message): Said => ({ key: world.localIds.get(message.id) ?? `m${message.id}`, mine: message.mine, at: Date.parse(message.createdAt), text: message.content, via: message.via === CLI || message.mine && message.via === world.me?.token.name ? null : message.via })),
    ...world.waitingIn(chat).map((item): Said => ({ key: item.id, mine: true, at: item.at, text: item.draft.content, via: null, waiting: item })),
  ];
  const theirs = nameOf(chat.user, words, lang), names = [theirs, words.you].map((name) => fit(name, 12)), column = Math.max(...names.map(textWidth)), wide = width >= WIDE, left = wide ? column + 10 : 2;
  if (!said.length) return [middle("empty", words.sayHello(theirs), width)];
  const blocks: Block[] = chat.older ? [] : [middle("start", words.start, width)];
  let before: Said | null = null;
  for (const one of said) {
    if (!before || dayOf(before.at) !== dayOf(one.at)) blocks.push(divider(`day ${dayOf(one.at)}`, dayName(one.at, showing), width));
    if (chat.freshFrom !== null && one.key === `m${chat.freshFrom}`) blocks.push(divider("fresh", words.newHere, width, true));
    // 同一个人接着说的，不再写一遍名字
    const follows = before !== null && blocks.at(-1)?.key === before.key, same = follows && before?.mine === one.mine && one.at - (before?.at ?? 0) < 5 * 60_000;
    if (follows && !same) blocks.push(gap(one.key));
    const rich = read(one.text, { site, words, me, plain: true }), { mark, note } = one.waiting ? fate(one.waiting, showing) : { mark: justSent.has(one.key) ? [span(" ✓", "good")] : [], note: null };
    const body = [...(one.text ? layout(rich, Math.min(READABLE, width - left - 3)) : []), ...attached(one.waiting)];
    // 全是看不见的字符，也要有一行，不然像是出错了
    if (!body.some(({ spans }) => spans.some(({ text }) => text.trim()))) body.splice(0, body.length, { spans: [span(words.blank, "muted", { italic: true })] });
    body.at(-1)?.spans.push(...mark);
    if (note) body.push(...wrap(note, width - left - 1).map((spans) => ({ spans })));
    const name = one.mine ? names[1] : names[0], who = one.mine ? span(name, "accent", { bold: true }) : span(name, "ink", { bold: true, seed: seedOf(chat.user) });
    const via = one.via && !same ? [span(`  ${words.via(cleanLine(one.via))}`, "muted")] : [];
    const lines: Line[] = wide
      ? body.map((line, index) => ({ ...line, spans: [span(index === 0 ? ` ${clock(one.at)}  ` : "        ", "muted"), index === 0 && !same ? { ...who, text: " ".repeat(column - textWidth(name)) + name } : span(" ".repeat(column)), span("  "), ...line.spans, ...(index === body.length - 1 ? via : [])] }))
      : [...(same ? [] : [{ spans: [span(" "), who, span(`  ${clock(one.at)}`, "muted"), ...via] }]), ...indent(body, "  ")];
    blocks.push({ key: one.key, lines, pick: true, counts: !one.mine });
    targets.set(one.key, { room: chat, key: one.key, things: rich.things, covered: false, text: one.text, waiting: one.waiting, person: chat.user });
    before = one;
  }
  return blocks;
}

// —— 帖子
const marks = (post: PostItem, words: Words): Span[] => [post.pinned && words.pinned, post.featured && words.featured, post.locked && words.locked].filter((text): text is string => Boolean(text)).map((text) => span(` ${text}`, "accent"));
/** 最多留两行 */
function twoLines(rows: Span[][]): Span[][] {
  return rows.length <= 2 ? rows : [rows[0], [...rows[1], span("…", "muted")]];
}
function postCard(post: PostItem, showing: Showing, board?: string): Line[] {
  const { width, words, lang } = showing, room = Math.min(READABLE, width - 5), title = wrap([span(cleanLine(post.title), "ink", { bold: true })], room);
  const about = [when(Date.parse(post.createdAt), showing), board, post.replies > 0 && words.replyCount(post.replies), post.likes > 0 && words.likeCount(post.likes)].filter(Boolean).join("  ");
  const excerpt = cleanLine(post.excerpt), body = excerpt && excerpt !== cleanLine(post.title) ? twoLines(wrap([span(excerpt, "muted")], room)) : [];
  title.at(-1)?.push(...marks(post, words));
  return indent([...title.map((spans) => ({ spans })), { spans: [span(nameOf(post.author, words, lang), "ink", { seed: seedOf(post.author) }), span(`  ${about}`, "muted"), ...(post.via ? [span(`  ${words.via(cleanLine(post.via))}`, "muted")] : [])] }, ...body.map((spans) => ({ spans }))], "  ");
}
function hitLines(reply: ReplyHit, showing: Showing): Line[] {
  const { width, words, lang, site, me } = showing;
  const head: Span[] = [span("  ↳ ", "accent"), span(nameOf(reply.author, words, lang), "ink", { seed: seedOf(reply.author), bold: true }), span(`  ${when(Date.parse(reply.createdAt), showing)}`, "muted")];
  head.push(span(`  ${words.repliedIn(fit(cleanLine(reply.postTitle), Math.max(6, width - lineWidth(head) - 12)))}`, "muted"));
  const body = layout(read(reply.content, { site, words, me }), Math.min(READABLE, width - 7)).filter(({ spans }) => spans.length);
  if (body.length > 4) { body.length = 4; body[3].spans.push(span(" …", "muted")); }
  return [{ spans: head }, ...indent(body, "    ")];
}
const postTarget = (room: Room, post: PostItem): Target => ({ room, key: `p${post.id}`, things: [], covered: false, text: cleanLine(post.title), post: { id: post.id, title: cleanLine(post.title) } });
const hitTarget = (room: Room, reply: ReplyHit, { words, lang }: Showing): Target => ({ room, key: `r${reply.id}`, things: [], covered: false, text: reply.content, reply: { id: reply.id, name: nameOf(reply.author, words, lang), postId: reply.postId, postTitle: cleanLine(reply.postTitle) } });

function boardBlocks(room: BoardRoom, showing: Showing, targets: Targets): Block[] {
  const { width, words, world } = showing, blocks: Block[] = [], waiting = world.waitingIn(room);
  if (!room.items.length && !waiting.length) return [middle("empty", words.noPosts, width)];
  if (!room.older) blocks.push(middle("start", [cleanLine(room.board.name), cleanLine(room.board.description)].filter(Boolean).join("  ·  "), width));
  let day = 0;
  for (const { at, post, reply } of room.items) {
    const key = post ? `p${post.id}` : `r${reply.id}`;
    if (dayOf(at) !== day) { day = dayOf(at); blocks.push(divider(`day ${day}`, dayName(at, showing), width)); } else blocks.push(gap(key));
    targets.set(key, post ? postTarget(room, post) : hitTarget(room, reply, showing));
    blocks.push({ key, lines: post ? postCard(post, showing) : hitLines(reply, showing), pick: true, counts: true });
  }
  for (const item of waiting) {
    if (item.draft.kind !== "post") continue;
    const { mark, note } = fate(item, showing);
    blocks.push(gap(item.id), { key: item.id, pick: true, counts: false, lines: indent([{ spans: [span(cleanLine(item.draft.title), "ink", { bold: true }), ...mark] }, { spans: note ?? [span(words.sending, "muted")] }], "  ") });
    targets.set(item.id, { room, key: item.id, things: [], covered: false, text: item.draft.content, waiting: item });
  }
  return blocks;
}

/** 有多少赞、什么表情 */
function feelings({ likes, liked, reactions }: { likes: number; liked: boolean; reactions: Record<string, number> }, words: Words): Span[] {
  const text = [likes > 0 && words.likeCount(likes), ...Object.entries(reactions).filter(([, count]) => count > 0).map(([kind, count]) => `${words.reactions[kind] ?? cleanLine(kind)} ${count}`)].filter(Boolean).join("  ");
  return text ? [span(`${liked ? "♥ " : ""}${text}`, liked ? "accent" : "muted")] : [];
}
function replyBlock(room: Thread, reply: ThreadReply, showing: Showing, targets: Targets): Block {
  const { width, words, lang, world, site, me, revealed, justSent } = showing, key = `r${reply.id}`, name = nameOf(reply.author, words, lang), left = reply.inner ? "      " : "    ";
  const rich = read(reply.content, { site, words, me, revealed: revealed.has(key) }), liked = feelings(reply, words), space = Math.min(READABLE, width - left.length - 3);
  const head: Span[] = [span(reply.inner ? "    " : "  "), reply.inner ? span("↳ ", "faint") : span(""), reply.mine ? span(words.you, "accent", { bold: true }) : span(name, "ink", { seed: seedOf(reply.author), bold: true })];
  const to = reply.to ?? (reply.toId ? room.replies.find(({ id }) => id === reply.toId)?.author : null);
  if (to) head.push(span(" → ", "muted"), span(nameOf(to, words, lang), "ink", { seed: seedOf(to) }));
  head.push(span(`  ${when(reply.at, showing)}  `, "muted"), ...liked);
  if (reply.via) head.push(span(`  ${words.via(cleanLine(reply.via))}`, "muted"));
  if (justSent.has(world.localIds.get(-reply.id) ?? "")) head.push(span(" ✓", "good"));
  const quote = reply.quote ? twoLines(wrap([span(cleanLine(reply.quote), "muted", { italic: true })], space - 2)).map((spans) => ({ spans: [span("⡇ ", "faint"), ...spans] })) : [];
  targets.set(key, { room, key, things: rich.things, covered: rich.covered, text: reply.content, reply: { id: reply.id, name, postId: room.id, postTitle: room.title } });
  return { key, pick: true, counts: !reply.mine, lines: [{ spans: head }, ...indent([...quote, ...layout(rich, space)], left)] };
}
function threadBlocks(room: Thread, showing: Showing, targets: Targets): Block[] {
  const { width, words, lang, world, site, me, revealed } = showing, { post } = room;
  if (!post) return [];
  const key = `p${post.id}`, rich = read(post.content, { site, words, me, revealed: revealed.has(key) }), board = world.boards.find((one) => one.board.id === post.boardId), space = Math.min(READABLE, width - 5), liked = feelings(post, words);
  const about = `  ${[when(Date.parse(post.createdAt), showing), board && cleanLine(board.board.name), post.locked && words.locked].filter(Boolean).join("  ")}`;
  targets.set(key, { room, key, things: rich.things, covered: rich.covered, text: post.content, post: { id: post.id, title: cleanLine(post.title) } });
  const count = Math.max(room.total, room.replies.length);
  const blocks: Block[] = [gap("top"), {
    key, pick: true, counts: false,
    lines: indent([...wrap([span(cleanLine(post.title), "accent", { bold: true })], space).map((spans) => ({ spans })), { spans: [span(nameOf(post.author, words, lang), "ink", { seed: seedOf(post.author), bold: true }), span(about, "muted"), ...(post.via ? [span(`  ${words.via(cleanLine(post.via))}`, "muted")] : [])] }, ...(cleanLine(post.content) === cleanLine(post.title) ? [] : [{ spans: [] }, ...layout(rich, space)]), ...(liked.length ? [{ spans: [] }, { spans: liked }] : [])], "  "),
  }, divider("replies", count ? words.replyCount(count) : words.noReplies, width)];
  for (const reply of room.replies) blocks.push(replyBlock(room, reply, showing, targets), gap(`r${reply.id}`));
  const left = post.replies.total - room.page * post.replies.size;
  if (left > 0) blocks.push(middle("more", words.notYet(left), width));
  for (const item of world.waitingIn(room)) {
    const { mark, note } = fate(item, showing);
    blocks.push({ key: item.id, pick: true, counts: false, lines: [{ spans: [span("  "), span(words.you, "accent", { bold: true }), ...mark] }, ...indent([...(item.draft.content ? layout(read(item.draft.content, { site, words, me }), space - 2) : []), ...attached(item), ...(note ? wrap(note, space - 2).map((spans) => ({ spans })) : [])], "    ")] }, gap(item.id));
    targets.set(item.id, { room, key: item.id, things: [], covered: false, text: item.draft.content, waiting: item });
  }
  return blocks;
}

// —— 动静、搜索、帮助
export function newsLine({ notice, post, reply, gap: missing }: NewsItem, words: Words, lang: Lang, site: string): { who: Span; what: string; about: string; text: string } {
  if (missing) return { who: span(words.skipped, "fresh", { bold: true }), what: "", about: "", text: words.skippedMore(missing) };
  const from = notice?.from ?? post?.author ?? reply?.author, who = notice && !notice.from ? span(words.system, "accent", { bold: true }) : span(nameOf(from, words, lang), "ink", { bold: true, seed: seedOf(from) });
  if (post) return { who, what: words.posted, about: cleanLine(post.title), text: "" };
  if (reply) return { who, what: words.repliedTo, about: cleanLine(reply.postTitle), text: brief(reply.content, { site, words }) };
  return { who, what: words.notice[notice?.type ?? "announcement"] ?? "", about: cleanLine(notice?.postTitle), text: cleanLine(notice?.text) };
}
function newsBlocks(room: News, showing: Showing, targets: Targets): Block[] {
  const { width, words, lang } = showing, blocks: Block[] = [];
  if (!room.items.length) return [middle("empty", words.noNews, width)];
  let day = 0;
  for (const item of room.items) {
    const { key, at, notice, post, reply, read: old } = item;
    if (dayOf(at) !== day) { day = dayOf(at); blocks.push(divider(`day ${day}`, dayName(at, showing), width)); }
    const { who, what, about, text } = newsLine(item, words, lang, showing.site);
    const head = wrap([who, span(` ${what}`, "muted"), span(about && `  ${about}`)], Math.min(READABLE, width - 11)), body = text ? twoLines(wrap([span(text, "muted")], Math.min(READABLE, width - 11))) : [];
    blocks.push({ key, pick: !item.gap, counts: true, lines: [...head.map((spans, index) => ({ spans: [index ? span("         ") : span(old ? "  " : "• ", "fresh", { bold: true }), span(index ? "" : `${clock(at)}  `, "muted"), ...spans] })), ...indent(body.map((spans) => ({ spans })), "         ")] });
    const from = notice?.from, replyId = notice?.replyId ?? reply?.id, postId = notice?.postId ?? post?.id ?? reply?.postId;
    targets.set(key, { room, key, things: [], covered: false, text: text || about, ...(postId && { post: { id: postId, title: about } }), ...(postId && replyId && { reply: { id: replyId, name: who.text, postId, postTitle: about } }), ...(from?.id && { person: { ...from, id: from.id } }) });
  }
  return blocks;
}
function findBlocks(room: Find, showing: Showing, targets: Targets): Block[] {
  const { width, words, lang, world } = showing, blocks: Block[] = [];
  if (!room.posts.length && !room.replies.length && !room.people.length) return [middle("empty", words.noMatch, width)];
  if (room.people.length) blocks.push(divider("people", words.people, width));
  for (const user of room.people) {
    if (user.id === null) continue;
    const key = `u${user.id}`;
    blocks.push({ key, pick: true, counts: false, lines: [{ spans: [span("  "), span(nameOf(user, words, lang), "ink", { bold: true, seed: seedOf(user) }), span(user.name ? `  @${cleanLine(user.username)}` : "", "muted")] }] });
    targets.set(key, { room, key, things: [], covered: false, text: cleanLine(user.username), person: { ...user, id: user.id } });
  }
  if (room.posts.length) blocks.push(divider("posts", words.posts, width));
  for (const post of room.posts) {
    blocks.push({ key: `p${post.id}`, pick: true, counts: false, lines: postCard(post, showing, cleanLine(world.boards.find((one) => one.board.id === post.boardId)?.board.name)) }, gap(`p${post.id}`));
    targets.set(`p${post.id}`, postTarget(room, post));
  }
  if (room.replies.length) blocks.push(divider("found", words.replies, width));
  for (const reply of room.replies) {
    blocks.push({ key: `r${reply.id}`, pick: true, counts: false, lines: hitLines(reply, showing) }, gap(`r${reply.id}`));
    targets.set(`r${reply.id}`, hitTarget(room, reply, showing));
  }
  return blocks;
}
function helpBlocks({ width, words }: Showing): Block[] {
  const column = Math.max(...words.help.flatMap(([, keys]) => keys.map(([name]) => textWidth(name)))) + 3;
  return words.help.flatMap(([title, keys]): Block[] => [divider(title, title, width), {
    key: `keys ${title}`, pick: false, counts: false,
    lines: keys.flatMap(([name, about]) => wrap([span(about, "muted")], width - column - 4).map((spans, index): Line => ({ spans: [span("   "), span(pad(index ? "" : name, column), "accent", { bold: true }), ...spans] }))),
  }]);
}

/** 一个房间里现在该显示什么。targets 里是每一条能做什么 */
export function blocksOf(room: Room, showing: Showing): { blocks: Block[]; targets: Targets } {
  const targets: Targets = new Map(), { width, words, problem } = showing;
  if (room.kind === "help") return { blocks: helpBlocks(showing), targets };
  if (typeof room.loading !== "string") return { blocks: [middle("problem", `✗ ${problem(room.loading)}`, width)], targets };
  if (room.loading !== "ready") return { blocks: [middle("loading", `${words.loading} ${BUSY}`, width)], targets };
  const blocks = room.kind === "chat" ? chatBlocks(room, showing, targets) : room.kind === "board" ? boardBlocks(room, showing, targets) : room.kind === "thread" ? threadBlocks(room, showing, targets) : room.kind === "news" ? newsBlocks(room, showing, targets) : findBlocks(room, showing, targets);
  if (room.digging) {
    if (room.kind === "thread") blocks.push(middle("digging", `${words.loading} ${BUSY}`, width));
    else blocks.unshift(middle("digging", `${words.loadingOlder} ${BUSY}`, width));
  }
  return { blocks, targets };
}

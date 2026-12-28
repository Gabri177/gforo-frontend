import type { Board, Friend, Page, Post, PostItem, Reactions, Reply, ReplyHit, User } from "../core/index.ts";
import { bold, cyan, dim, fit, green, indent, join, lines, pad, show, type Shown } from "../text/style.ts";
import { ago, day } from "../text/time.ts";
import { w } from "../text/words.ts";
import { hasSpoiler, markdown } from "./markdown.ts";
import { fullName, nameOf } from "./people.ts";

const DOT = show` · `;
const dots = (parts: (Shown | null | false | undefined)[]) => join(parts, DOT.text);
const gap = (cells: number) => lines(" ".repeat(cells));
/** 编号都一样宽，标题才对得齐 */
const numberWidth = (ids: number[]) => Math.max(3, ...ids.map((id) => String(id).length)) + 1;

export type Names = Map<number, string>;
export const boardNames = (boards: Board[]): Names => new Map(boards.map(({ id, name }) => [id, name]));

export function postList(items: PostItem[], room: number, boards: Names): Shown {
  const wide = numberWidth(items.map((item) => item.id));
  return join(items.map((item) => {
    const marks = [item.pinned && w.feed.pinned, item.featured && w.feed.featured, item.locked && w.feed.locked].filter(Boolean).join(" · ");
    const before = gap(wide + 2);
    return join([
      indent(show`${bold(item.title)}${marks ? show`  ${dim(marks)}` : null}`, room, before, { first: show`${pad(show` ${cyan(item.id)}`, wide + 2)}` }),
      indent(dim(dots([boards.has(item.boardId) && show`${boards.get(item.boardId)}`, show`${nameOf(item.author)}`, show`${ago(item.createdAt)}`, item.replies > 0 && show`${w.feed.replies(item.replies)}`, item.likes > 0 && show`${w.feed.likes(item.likes)}`])), room, before),
      item.excerpt && show`${before}${fit(item.excerpt, room - wide - 2)}`,
    ]);
  }), "\n\n");
}

const reacted = (reactions: Reactions, likes: number): Shown | false => {
  const all = [likes > 0 && w.feed.likes(likes), ...Object.entries(reactions).filter(([, count]) => count > 0).map(([kind, count]) => `${w.reactions[kind] ?? kind} ${count}`)].filter(Boolean);
  return all.length > 0 && show`${all.join(" · ")}`;
};

type ReadOptions = { site: string; room: number; boards: Names; spoilers: boolean };
export function postView(post: Post, options: ReadOptions): Shown {
  const { site, room, boards, spoilers } = options, { replies } = post;
  const texts = [post.content, ...post.comments.map((one) => one.content), ...replies.items.flatMap((one) => [one.content, ...(one.replies ?? []).map(({ content }) => content)])];
  return join([
    indent(bold(post.title), room, show` `),
    indent(dim(dots([show`${boards.get(post.boardId)}`.width > 0 && show`${boards.get(post.boardId)}`, show`${nameOf(post.author)}`, show`${ago(post.createdAt)}`, post.via !== null && show`${w.via(post.via)}`, post.locked && show`${w.feed.locked}`])), room, show` `),
    show``,
    markdown(post.content, { site, room, spoilers, before: show` ` }),
    show``,
    reacted(post.reactions, post.likes) && show` ${dim(reacted(post.reactions, post.likes) as Shown)}`,
    show` ${dim(site + post.url)}`,
    post.play && show`\n ${w.read.play}`,
    post.comments.length > 0 && show`\n ${bold(w.read.comments)}`,
    ...post.comments.map((one) => replyView(one, options)),
    show`\n ${dim("─".repeat(Math.max(8, Math.min(room - 2, 40))))}`,
    replies.items.length ? join(replies.items.map((one) => replyView(one, options)), "\n\n") : show` ${dim(w.read.none)}`,
    !spoilers && texts.some(hasSpoiler) && show`\n ${dim(w.read.spoiler)}`,
  ]);
}

function replyView(reply: Reply, options: ReadOptions, deep = 0): Shown {
  const { site, room, spoilers } = options, before = gap(1 + deep * 3), body = gap(3 + deep * 3);
  return join([
    indent(show`${bold(nameOf(reply.author))} ${dim(dots([reply.to && deep > 0 && show`${w.read.to(nameOf(reply.to))}`, show`${ago(reply.createdAt)}`, reacted(reply.reactions, reply.likes), reply.via !== null && show`${w.via(reply.via)}`, show`#${reply.id}`]))}`, room, before),
    reply.quote && indent(dim(reply.quote), room, show`${body}${dim("▏")} `),
    markdown(reply.content, { site, room, spoilers, before: body }),
    ...(reply.replies ?? []).map((one) => replyView(one, options, Math.min(deep + 1, 2))),
  ]);
}

export function replyHits(items: ReplyHit[], room: number): Shown {
  const wide = numberWidth(items.map((item) => item.postId)), before = gap(wide + 2);
  return join(items.map((item) => join([
    indent(bold(item.postTitle), room, before, { first: show`${pad(show` ${cyan(item.postId)}`, wide + 2)}` }),
    indent(dim(dots([show`${nameOf(item.author)}`, show`${ago(item.createdAt)}`])), room, before),
    show`${before}${fit(item.content, room - wide - 2)}`,
  ])), "\n\n");
}

export const peopleList = (users: User[]): Shown => join(users.map((user) => show`  ${fullName(user)}`));
export function friendList(friends: Friend[]): Shown {
  return join(friends.map(({ user, online, since }) => show`  ${online ? green("●") : dim("○")} ${fullName(user)}  ${dim(online ? w.friends.online : since ? w.friends.since(day(since)) : "")}`));
}
export function boardList(boards: Board[], room: number): Shown {
  const wide = numberWidth(boards.map(({ id }) => id));
  return join(boards.map((board) => join([
    show`${pad(show` ${cyan(board.id)}`, wide + 2)}${bold(board.name)}  ${dim(dots([show`${w.boards.posts(board.posts)}`, board.anonymous && show`${w.boards.anonymous}`, board.closesAt !== null && show`${w.boards.closes(day(board.closesAt))}`]))}`,
    board.description && show`${gap(wide + 2)}${dim(fit(board.description, room - wide - 2))}`,
  ])));
}
export const pages = ({ page, size, total }: Page<unknown>): number => Math.max(page, Math.ceil(total / size));

import type { FeedSort, Page, PostItem, ReplyHit, SearchType, User } from "../core/index.ts";
import { bold, dim, show } from "../text/style.ts";
import { w } from "../text/words.ts";
import { boardList, boardNames, pages, peopleList, postList, postView, replyHits } from "../view/posts.ts";
import type { Command } from "./command.ts";
import { findBoard, findPost } from "./find.ts";
import { asWord } from "../view/events.ts";
import { ask, json, mode, next, note, out, person, room } from "./terminal.ts";
import { usage } from "./parse.ts";

const PAGING = { page: "number", size: "number" } as const;
/** 给人看的一页少一点，不然最新的滚到看不见的地方去了 */
const perPage = () => (person() ? 8 : undefined);
/** 同一个命令的下一页 */
const nextPage = (command: string, page: Page<unknown>): [string, string] | false => page.page < pages(page) && [w.feed.next, `${command} --page ${page.page + 1}`];

export const feed: Command = {
  name: "feed", also: ["看帖", "帖子", "ls", "list"], group: "read",
  options: { sort: ["latest", "active", "liked", "following", "friends"], board: "text", ...PAGING },
  examples: [{ zh: "feed --sort active", en: "feed --sort active" }, { zh: "feed --board 旅行", en: "feed --board Travel" }],
  async run({ client, words, options, signal }) {
    const { sort, page, size = perPage() } = options as { sort?: FeedSort; page?: number; size?: number }, wanted = (options.board as string | undefined) ?? words[0];
    const [boards, board] = await Promise.all([client.boards({ signal }), wanted ? findBoard(client, wanted, signal) : undefined]);
    const found = await client.feed({ sort, board: board?.id, page, size, signal });
    if (mode.json) return json(found);
    showPosts(found, boardNames(boards), ["feed", sort && `--sort ${sort}`, board && `--board ${asWord(board.name)}`].filter(Boolean).join(" "), sort === "following" ? w.feed.nobody : sort === "friends" ? w.feed.noFriends : w.feed.empty);
  },
};
function showPosts(found: Page<PostItem>, boards: Map<number, string>, command: string, empty: string) {
  if (!found.items.length) {
    out(show`  ${empty}`);
    return next([w.feed.first, "post"]);
  }
  out(show`${postList(found.items, room(), boards)}`);
  next([w.feed.read, `read ${found.items.find(({ pinned }) => !pinned)?.id ?? found.items[0]!.id}`], nextPage(command, found));
}

export const read: Command = {
  name: "read", also: ["看", "open", "show", "view"], group: "read",
  options: { ...PAGING, newest: "flag", author: "flag", spoilers: "flag" },
  examples: [{ zh: "read 128", en: "read 128" }, { zh: "read 128 --newest", en: "read 128 --newest" }],
  async run({ client, words, options, signal }) {
    const id = await findPost(client, words[0], w.read.which, signal), { page, size } = options as { page?: number; size?: number };
    const post = await client.post(id, { page, size, newestFirst: !!options.newest, onlyAuthor: !!options.author, signal });
    if (mode.json) return json(post);
    const boards = boardNames(await client.boards({ signal }).catch(() => []));
    out(postView(post, { site: client.site, room: room(), boards, spoilers: !!options.spoilers }));
    const { replies } = post, all = pages(replies);
    if (all > 1) note(show`\n ${dim(w.read.page(replies.page, all, replies.total))}`);
    next(nextPage(`read ${id}`, replies), !post.locked && [w.read.reply, `reply ${id}`], !post.liked && [w.read.like, `like ${id}`]);
  },
};

export const search: Command = {
  name: "search", also: ["找", "搜", "搜索", "find"], group: "read",
  options: { type: ["posts", "replies", "people"], ...PAGING },
  examples: [{ zh: "search 看海", en: "search seaside" }, { zh: "search 阿哲 --type people", en: "search mochi --type people" }],
  async run({ client, words, options, signal }) {
    const { type = "posts", page, size = perPage() } = options as { type?: SearchType; page?: number; size?: number };
    let q = words.join(" ").trim();
    if (!q && !person()) throw usage(w.usage.missing(w.help.args.search!));
    while (!q) q = await ask(show`  ${w.search.what}`, { signal });
    const paging = { page, size, signal }, command = `search ${asWord(q)}`;
    const found = type === "people" ? await client.search(q, "people", paging) : type === "replies" ? await client.search(q, "replies", paging) : await client.search(q, "posts", paging);
    if (mode.json) return json(found);
    const others = (["posts", "replies", "people"] as const).filter((one) => one !== type).map((one): [string, string] => [`${w.search.others}: ${w.search[one]}`, `${command} --type ${one}`]);
    if (!found.items.length) {
      out(show`  ${w.search.none(q)}`);
      return next(...others);
    }
    note(show` ${dim(w.search.found(found.total))}\n`);
    if (type === "people") out(peopleList((found as Page<User>).items));
    else if (type === "replies") out(replyHits((found as Page<ReplyHit>).items, room()));
    else out(postList((found as Page<PostItem>).items, room(), boardNames(await client.boards({ signal }))));
    next(type === "posts" && [w.feed.read, `read ${(found as Page<PostItem>).items[0]!.id}`], nextPage(type === "posts" ? command : `${command} --type ${type}`, found), ...others);
  },
};

export const boards: Command = {
  name: "boards", also: ["板块"], group: "read", options: {}, examples: [],
  async run({ client, signal }) {
    const all = await client.boards({ signal });
    if (mode.json) return json(all);
    out(all.length ? boardList(all, room()) : show`  ${bold(w.feed.empty)}`);
    if (all.length) next([w.boards.look, `feed --board ${asWord(all[0]!.name)}`]);
  },
};

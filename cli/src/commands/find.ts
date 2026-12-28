import { type Board, type Client, type User } from "../core/index.ts";
import { bold, dim, join, lines, show } from "../text/style.ts";
import { lang, w } from "../text/words.ts";
import { fullName } from "../view/people.ts";
import { boardNames, postList } from "../view/posts.ts";
import { nearest, postId, usage } from "./parse.ts";
import { Said } from "./say.ts";
import { ask, note, person, pick, room } from "./terminal.ts";

const same = (a: string | null, b: string) => a !== null && a.normalize("NFKC").toLowerCase() === b.normalize("NFKC").toLowerCase();
const names = (list: string[]) => list.join(lang === "zh" ? "、" : ", ");

/** 一次只列这么多，板块多的论坛有几十个 */
const MOST_LISTED = 12;
/** 按名字或编号找板块，写一半也行。人在的话，找不到就让他挑 */
export async function findBoard(client: Client, text: string | undefined, signal: AbortSignal): Promise<Board> {
  const boards = await client.boards({ signal }), open = boards.filter(({ closesAt }) => !closesAt || Date.parse(closesAt) > Date.now());
  const match = (given: string): Board | undefined => {
    const part = open.filter(({ name }) => name.toLowerCase().includes(given.toLowerCase()));
    return boards.find(({ name }) => same(name, given)) ?? boards.find(({ id }) => String(id) === given) ?? (part.length === 1 ? part[0] : undefined);
  };
  const wanted = text?.trim().replace(/^#/, ""), found = wanted ? match(wanted) : undefined;
  if (found) return found;
  const busiest = open.slice().sort((a, b) => b.posts + b.replies - a.posts - a.replies).slice(0, MOST_LISTED);
  if (!person()) {
    const near = wanted && nearest(wanted, open.map(({ name }) => name.toLowerCase())), close = near ? open.find(({ name }) => name.toLowerCase() === near) : undefined;
    throw usage([wanted ? w.post.noBoard(wanted) : w.post.needBoard, names(busiest.map(({ id, name }) => `${name} (${id})`)) + (busiest.length < open.length ? "…" : ""), close && w.usage.meant(close.name)].filter(Boolean).join(" "));
  }
  note(show`\n  ${wanted ? w.post.noBoard(wanted) : w.post.boards}\n`);
  for (;;) {
    const answer = await pick(show`\n  ${busiest.length < open.length ? w.post.whichMore : w.post.which}`, busiest.map((board) => ({ label: show`${bold(board.name)}${board.description ? show`  ${dim(board.description)}` : null}`, value: board })), signal);
    const chosen = "value" in answer ? answer.value : match(answer.text);
    if (chosen) return chosen;
    note(show`  ${w.post.noBoard("text" in answer ? answer.text : "")}\n`);
  }
}

/** 没说哪个帖子：给他看最新的，打编号，或者打几个字来找 */
export async function findPost(client: Client, text: string | undefined, question: string, signal: AbortSignal): Promise<number> {
  if (text !== undefined) return postId(text);
  if (!person()) throw usage(w.usage.missing(lang === "zh" ? "帖子的编号" : "The number of the post"));
  const boards = boardNames(await client.boards({ signal }));
  let { items } = await client.feed({ size: 8, signal });
  for (;;) {
    if (items.length) note(show`\n${postList(items, room(), boards)}\n`);
    const answer = await ask(show`  ${question}`, { signal });
    if (!answer) continue;
    if (/^#?\d+$/.test(answer) || /\/post\/\d/.test(answer)) return postId(answer);
    ({ items } = await client.search(answer, "posts", { size: 8, signal }));
    if (!items.length) note(show`  ${w.search.none(answer)}`);
  }
}

/** 按名字找人。friend：只在好友里找；找不到时说清楚是没有这个人，还是还不是好友 */
export async function findPerson(client: Client, text: string, friend: boolean, signal: AbortSignal): Promise<User & { id: number }> {
  const wanted = text.trim().replace(/^@/, "");
  const choose = async (users: User[]): Promise<User | undefined> => {
    // 用户名只有一个人，显示的名字可以好几个人一样
    const exact = users.find(({ username }) => same(username, wanted));
    const some = exact ? [exact] : users.filter(({ name }) => same(name, wanted));
    if (some.length < 2) return some[0];
    if (!person()) throw usage(`${w.person.manyUse(wanted)} ${names(some.map(({ username }) => `@${username}`))}`);
    note(show`  ${w.person.many(wanted)}`);
    for (;;) {
      const answer = await pick(show`  > `, some.map((user) => ({ label: fullName(user), value: user })), signal);
      if ("value" in answer) return answer.value;
    }
  };
  const friends = (await client.friends({ q: wanted, size: 50, signal })).items.map(({ user }) => user);
  const found = await choose(friends) ?? (friend && friends.length === 1 ? friends[0] : undefined);
  if (found?.id) return found as User & { id: number };
  const others = (await client.search(wanted, "people", { size: 50, signal })).items, other = await choose(others);
  if (!other?.id) throw new Said("not_found", w.person.none(wanted));
  if (friend) throw new Said("not_friends", w.person.notFriend(wanted));
  return other as User & { id: number };
}

/** 没说和谁聊：最近聊过的和好友都列出来 */
export async function pickFriend(client: Client, signal: AbortSignal): Promise<User & { id: number }> {
  if (!person()) throw usage(w.usage.missing(lang === "zh" ? "好友的名字" : "The name of a friend"));
  const [talks, friends] = await Promise.all([client.conversations({ size: 10, signal }), client.friends({ size: 50, signal })]);
  const known = new Map<number, { user: User; unread: number; online: boolean }>();
  for (const { user, unread } of talks.items) if (user.id) known.set(user.id, { user, unread, online: false });
  for (const { user, online } of friends.items) if (user.id) known.set(user.id, { user, unread: known.get(user.id)?.unread ?? 0, online: !!online });
  if (!known.size) throw new Said("not_found", w.friends.none);
  const rows = [...known.values()].slice(0, 20).map(({ user, unread, online }) => ({ label: show`${fullName(user)}${online ? show`  ${dim(w.friends.online)}` : null}${unread ? show`  ${bold(w.notices.unread(unread))}` : null}`, value: user }));
  note(show``);
  const answer = await pick(join([lines(""), show`  ${w.person.which}`]), rows, signal);
  return "value" in answer ? answer.value as User & { id: number } : findPerson(client, answer.text, true, signal);
}

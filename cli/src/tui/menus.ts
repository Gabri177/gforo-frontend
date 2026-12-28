import type { Friend, User } from "../core/index.ts";
import { cleanLine } from "./engine/clean.ts";
import { nameOf } from "./names.ts";
import { THEMES } from "./themes.ts";
import type { CommandName, Lang, Words } from "./words.ts";
import type { Room, RoomKey, World } from "./world.ts";

export type Item = {
  /** 主要的字、后面淡一点的说明、最右边的 */
  label: string; about?: string; right?: string;
  /** 选了以后输入框里放什么，或者交给谁处理 */
  value: string;
};
export type Menu = {
  title?: string;
  items: Item[];
  at: number;
  /** 从输入框的第几个字开始换掉。null 是选了就做，不进输入框 */
  from: number | null;
  /** 选好以后直接执行，不用再按一次回车 */
  runs?: boolean;
  pick?: (item: Item) => void;
  /** 移到这一项上时，比如主题先换给人看 */
  move?: (item: Item) => void;
  cancel?: () => void;
};

export const COMMANDS: readonly CommandName[] = ["go", "post", "reply", "react", "like", "file", "find", "news", "who", "follow", "mute", "quiet", "theme", "language", "effects", "mouse", "help", "quit"];
/** 后面还要写点什么的 */
const NEEDS: readonly CommandName[] = ["go", "file", "find", "react", "theme", "language"];
const PEOPLE = 8;

/** 两种语言的名字都认，写对开头几个字母、而且只有一个对得上也行 */
export function commandNamed(name: string, both: Words[]): CommandName | null {
  const wanted = name.toLowerCase();
  const exact = COMMANDS.find((command) => command === wanted || both.some(({ commands }) => commands[command][0] === wanted));
  if (exact) return exact;
  const near = wanted ? COMMANDS.filter((command) => command.startsWith(wanted)) : [];
  return near.length === 1 ? near[0] : null;
}

export function commandMenu(typed: string, words: Words, usable: (command: CommandName) => boolean): Menu | null {
  const wanted = typed.toLowerCase();
  const items = COMMANDS.filter((command) => command.startsWith(wanted) || words.commands[command][0].includes(wanted)).filter(usable)
    .map((command): Item => ({ label: `/${words.commands[command][0]}`, about: words.commands[command][1], right: words.commands[command][0] === command ? undefined : `/${command}`, value: `/${words.commands[command][0]}${NEEDS.includes(command) ? " " : ""}` }));
  return items.length ? { items, at: 0, from: 0 } : null;
}

/** 名字里有没有要找的字。开头就对上的排前面 */
export function score(query: string, ...names: (string | null | undefined)[]): number {
  const wanted = query.toLowerCase().replace(/^@/, "");
  let best = 0;
  for (const name of names) {
    const at = name?.toLowerCase().indexOf(wanted) ?? -1;
    if (at === 0) best = Math.max(best, name?.length === wanted.length ? 4 : 3);
    else if (at > 0) best = Math.max(best, 1);
  }
  return best;
}

/** 能去的地方：说过话的人、好友、板块。没写字时先给有新消息的 */
export function placeItems(query: string, world: World, found: User[], words: Words, lang: Lang): Item[] {
  const items: { item: Item; score: number; at: number }[] = [], seen = new Set<string>();
  const person = (user: User, unread: number, at: number, online: boolean | null | undefined, sure = false) => {
    const points = sure ? 1 : score(query, cleanLine(user.name), cleanLine(user.username));
    if (user.id === null || points === 0 || seen.has(`u${user.id}`) || user.id === world.me?.id) return;
    seen.add(`u${user.id}`);
    items.push({ score: points + (unread ? 5 : 0), at, item: { label: nameOf(user, words, lang), about: user.name ? `@${cleanLine(user.username)}` : undefined, right: unread ? `• ${unread}` : online ? words.onlineNow : undefined, value: `u${user.id}` } });
  };
  for (const chat of world.chats) person(chat.user, chat.unread, chat.at, chat.online);
  for (const { user, online } of world.friends) person(user, 0, online ? 1 : 0, online);
  for (const { board, unread, at } of world.boards) {
    const points = score(query, cleanLine(board.name));
    if (points) items.push({ score: points - 0.5, at, item: { label: `# ${cleanLine(board.name)}`, about: cleanLine(board.description) || undefined, right: unread ? `• ${unread}` : undefined, value: `b${board.id}` } });
  }
  for (const user of found) person(user, 0, 0, null, true);
  return items.sort((a, b) => b.score - a.score || b.at - a.at).map(({ item }) => item);
}

const MENTIONABLE = /^[\p{L}\p{N}_-]{1,20}$/u;
/** 光标前面正在写 @谁 */
export function mentionMenu(before: string, room: Room, world: World, words: Words, lang: Lang): Menu | null {
  const found = /(?:^|[^A-Za-z0-9_@/.])@([\p{L}\p{N}_-]{0,20})$/u.exec(before);
  if (!found || room.kind === "chat") return null;
  const here: User[] = room.kind === "thread" ? [room.post?.author, ...room.replies.map(({ author }) => author)].filter((user): user is User => Boolean(user)) : [];
  const people = new Map<number, User>();
  for (const user of [...here, ...world.friends.map((friend: Friend) => friend.user), ...world.chats.map((chat) => chat.user)]) if (user.id !== null && user.id !== world.me?.id && MENTIONABLE.test(user.username ?? "")) people.set(user.id, people.get(user.id) ?? user);
  const items = [...people.values()].map((user) => ({ user, points: score(found[1], user.name, user.username) })).filter(({ points }) => points > 0).sort((a, b) => b.points - a.points).slice(0, PEOPLE)
    .map(({ user }): Item => ({ label: nameOf(user, words, lang), about: `@${user.username}`, value: `@${user.username} ` }));
  return items.length ? { items, at: 0, from: before.length - found[1].length - 1 } : null;
}

export const reactionItems = (words: Words): Item[] => Object.entries(words.reactions).map(([value, label]) => ({ label, value }));
/** 用它自己的文字写名字：看不懂现在这种语言的人，也找得到自己的 */
export const languageItems = (): Item[] => [{ label: "中文", about: "Chinese", value: "zh" }, { label: "English", about: "英文", value: "en" }];
export const themeItems = (words: Words): Item[] => THEMES.map(({ name }) => ({ label: words.themes[name][0], about: words.themes[name][1], value: name }));
export const isRoomKey = (value: string): value is RoomKey => /^(news|help|find|[ubp]\d+)$/.test(value);

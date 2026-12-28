import type { Board } from "./api/types";

const WEEK = 7 * 24 * 60 * 60 * 1000;

/** 最近一周有新帖的板块排前面，再按帖子和回复总数排。顺序不会每次刷新都变。 */
export function byActivity(boards: Board[], now: number): Board[] {
  const active = ({ latestPost }: Board) => Number(!!latestPost && now - Date.parse(latestPost.discussPosts.createTime) < WEEK);
  const size = (board: Board) => board.postCount + board.commentCount;
  return [...boards].sort((a, b) => active(b) - active(a) || size(b) - size(a) || a.id - b.id);
}

/** 按名字或简介找板块，名字对上的排前面。 */
export function findBoards<T extends { name: string; description: string | null }>(boards: T[], query: string): T[] {
  const keyword = query.trim().toLowerCase();
  if (!keyword) return boards;
  const inName = boards.filter(({ name }) => name.toLowerCase().includes(keyword));
  return [...inName, ...boards.filter((board) => !inName.includes(board) && board.description?.toLowerCase().includes(keyword))];
}

/** 最近去过的板块，只记在这个浏览器里，形如 3.15.22，最近的在前。 */
export const VISITED_COOKIE = "gf_boards";
const MAX_VISITED = 4;
export const parseVisited = (value = "") => [...new Set(value.split(".").map(Number))].filter((id) => Number.isSafeInteger(id) && id > 0).slice(0, MAX_VISITED);
export const addVisited = (visited: number[], id: number) => [id, ...visited.filter((other) => other !== id)].slice(0, MAX_VISITED);

/** 在浏览器里记下去过这个板块。 */
export function rememberBoard(id: number) {
  const saved = document.cookie.split("; ").find((item) => item.startsWith(`${VISITED_COOKIE}=`))?.slice(VISITED_COOKIE.length + 1);
  document.cookie = `${VISITED_COOKIE}=${addVisited(parseVisited(saved), id).join(".")}; path=/; max-age=31536000; samesite=lax`;
}

/** 和数据库里的长度一致。 */
export const CATEGORY_LIMITS = { name: 20, count: 50 };
export const BOARD_LIMITS = { name: 50, description: 255, iconUrl: 255 };
export const BOARD_STATUS = { normal: 1, disabled: 2 };
/** 后端不接受空的图标地址。没有图标时存这个，显示时会用颜色加首字。 */
export const NO_ICON = "-";
/** 数据库里板块名不能重复，也不分大小写。 */
export const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** 快闪板块到了时间就封存：还能看，不能再说话。 */
export const isClosed = (board: { closeTime?: string | null } | undefined, now: number) => !!board?.closeTime && Date.parse(board.closeTime) <= now;

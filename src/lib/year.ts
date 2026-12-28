import type { Author } from "./api/types";

/** 年度报告，只有自己能看。匿名板块里说的话只算进总数。 */
export type YearCount = { year: number; times: number };
export type YearReport = {
  year: number; posts: number; replies: number; chars: number; likes: number; /** 有几天说过话 */ days: number;
  /** 一天 24 个小时，各说了多少次 */
  hours: number[];
  board: { id: number; name: string; times: number } | null;
  best: { id: number; title: string; likes: number; replies: number } | null;
  first: { id: number; title: string; createTime: string } | null;
  streak: number;
  person: { user: Author; times: number } | null;
  badges: { id: number; name: string; iconUrl: string | null; effect: string | null; conditionType: string }[];
  badgeCount: number;
};

/** 报告里的四个大数，是 0 的不写 */
export const NUMBERS = ["posts", "replies", "chars", "likes"] as const;

/** 说过这么多话才有得看 */
export const ENOUGH = 5;

/** 首页那一条收起来了，记着是哪一年的 */
export const YEAR_CLOSED_COOKIE = "gf_year";

/** 论坛的日历是上海的，和后端一样 */
const today = (now: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(now).split("-").map(Number);
/** 十二月看今年的，一月看去年的，别的月份首页不提。 */
export function yearInSeason(now: number): number | null {
  const [year, month] = today(now);
  return month === 12 ? year : month === 1 ? year - 1 : null;
}
export const thisYear = (now: number) => today(now)[0];
/** 说话最多的那个小时。一样多时取早的。 */
export const busiestHour = (hours: number[]) => hours.indexOf(Math.max(...hours));

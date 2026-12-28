import type { Lang } from "./i18n/dictionaries";

/** 论坛按哪里的日子算，和后端 gforo.time-zone 一致。 */
const FORUM_ZONE = "Asia/Shanghai";

/** 从今天起第几天，写成 2027-01-27。 */
export function dayAfter(days: number, now = Date.now()): string {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: FORUM_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return new Date(Date.parse(today) + days * 86400_000).toISOString().slice(0, 10);
}

/** 2027-01-27 写成“1月27日”，不是今年就带上年份。 */
export function dayText(day: string, lang: Lang, now: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return "";
  const year = day.slice(0, 4) === dayAfter(0, now).slice(0, 4) ? undefined : "numeric" as const;
  return new Intl.DateTimeFormat(lang === "zh" ? "zh-CN" : "en", { timeZone: "UTC", year, month: "long", day: "numeric" }).format(date);
}

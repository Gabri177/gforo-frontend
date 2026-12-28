const MONTH_MS = (365.2425 / 12) * 24 * 60 * 60 * 1000;

/**
 * “那年今日”的帖子是几年前、几个月前的今天。
 * 哪一天算同一天由后端按论坛的时区定好了，这里只数隔了几个月，所以看的人在哪个时区都一样。
 */
export function howLongAgo(iso: string, now: number): { years: number; months: number } {
  const months = Math.round((now - Date.parse(iso)) / MONTH_MS);
  return { years: months % 12 === 0 ? months / 12 : 0, months };
}

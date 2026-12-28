import { locale } from "./words.ts";

/** 刚刚、5 分钟前、昨天；一周以前的写日期 */
export function ago(time: string, now = Date.now()): string {
  const seconds = (Date.parse(time) - now) / 1000;
  if (Number.isNaN(seconds)) return "";
  const relative = new Intl.RelativeTimeFormat(locale(), { numeric: "auto" });
  if (Math.abs(seconds) < 45) return relative.format(0, "second");
  for (const [unit, size, most] of [["minute", 60, 60], ["hour", 3600, 24], ["day", 86400, 7]] as const) if (Math.abs(seconds) < size * most) return relative.format(Math.round(seconds / size) || 0, unit);
  return day(time);
}
export const day = (time: string): string => (Number.isNaN(Date.parse(time)) ? "" : new Intl.DateTimeFormat(locale(), { dateStyle: "medium" }).format(new Date(time)));
/** 几点几分，不是今天的带上日期 */
export function clock(time: string, now = new Date()): string {
  const date = new Date(time);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale(), { hour: "2-digit", minute: "2-digit", hourCycle: "h23", ...(date.toDateString() !== now.toDateString() && { month: "numeric", day: "numeric" }) }).format(date);
}
export const bytes = (size: number): string => (size < 1024 ? `${size} B` : size < 1024 * 1024 ? `${Math.round(size / 1024)} KB` : `${(size / 1024 / 1024).toFixed(size < 10 * 1024 * 1024 ? 1 : 0)} MB`);

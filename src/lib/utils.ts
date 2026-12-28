import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";
import type { Lang } from "./i18n/dictionaries";
import { hideSpoilers } from "./spoilers";

/** 自己加的几种圆角（见 globals.css），后写的要能盖住前面的。 */
const twMerge = extendTailwindMerge({ extend: { theme: { radius: ["drop", "stream", "pond"] } } });
export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [["day", 86400], ["hour", 3600], ["minute", 60]];

/** 按字符截断，不会把表情切成半个。 */
export const cut = (text: string, max: number) => text.slice(0, max).replace(/[\ud800-\udbff]$/, "");
export const firstLetter = (text: string) => (Array.from(text)[0] ?? "").toUpperCase();

/** 去掉空白和看不见的字符后还有没有内容。 */
export const hasText = (text: string) => /[^\s\p{Z}\p{Cc}\p{Cf}\u115f\u1160\u2800\u3164\uffa0]/u.test(text);

/** 一个月内显示“2 小时前”，更早的显示日期。 */
export function timeAgo(iso: string, lang: Lang, now: number): string {
  const locale = lang === "zh" ? "zh-CN" : "en";
  if (Number.isNaN(Date.parse(iso))) return "";
  // 页面的时间是稍早取的，刚写下的内容可能比它晚几秒，不能写成“1 分钟后”
  const seconds = Math.min(0, Math.round((Date.parse(iso) - now) / 1000));
  if (Math.abs(seconds) > 30 * 86400) {
    return new Intl.DateTimeFormat(locale, { year: "numeric", month: "short", day: "numeric" }).format(new Date(iso));
  }
  const format = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) return format.format(Math.trunc(seconds / size), unit);
  }
  return lang === "zh" ? "刚刚" : "just now";
}

/** 还有多久：“3 天后”“明天”。不够一分钟也写一分钟。 */
export function timeUntil(iso: string, lang: Lang, now: number): string {
  const seconds = Math.max(60, Math.round((Date.parse(iso) - now) / 1000));
  const [unit, size] = UNITS.find(([, length]) => seconds >= length) ?? UNITS[UNITS.length - 1];
  return Number.isNaN(seconds) ? "" : new Intl.RelativeTimeFormat(lang === "zh" ? "zh-CN" : "en", { numeric: "auto" }).format(Math.round(seconds / size), unit);
}

/** 聊天里的时间：今天只写几点，昨天写“昨天”，更早的写日期。 */
export function clockTime(iso: string, lang: Lang): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const locale = lang === "zh" ? "zh-CN" : "en";
  const today = new Date();
  const time = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", hour12: false, hourCycle: "h23" }).format(date);
  if (date.toDateString() === today.toDateString()) return time;
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return `${lang === "zh" ? "昨天" : "Yesterday"} ${time}`;
  const year = date.getFullYear() === today.getFullYear() ? undefined : "numeric" as const;
  return `${new Intl.DateTimeFormat(locale, { year, month: "short", day: "numeric" }).format(date)} ${time}`;
}

/** 2026-11 → 2026年11月 / November 2026。 */
export const monthName = (month: string, lang: Lang) =>
  new Intl.DateTimeFormat(lang === "zh" ? "zh-CN" : "en", { year: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));

/** 大数字写短一点：12.8万、1.3M。 */
export const compactNumber = (n: number, lang: Lang) =>
  new Intl.NumberFormat(lang === "zh" ? "zh-CN" : "en", { notation: "compact", maximumFractionDigits: 1 }).format(n);

/** 盖楼数。上万才缩写，免得把 1234 写成 1.2K。 */
export const floorCount = (n: number, lang: Lang) => (n < 10_000 ? String(n) : compactNumber(n, lang));

/** 把 Markdown 压成一段纯文字，用在列表摘要和页面描述里。剧透换成方块；reveal 是照样显示，只给要审内容的管理员用。 */
export function toPlainText(markdown: string | null, max = 160, reveal = false): string {
  const text = (reveal ? markdown ?? "" : hideSpoilers(markdown ?? ""))
    .replace(/```[\s\S]*?(```|$)/g, " ")
    .replace(/!\[[^\]]{0,400}\]\([^)]{0,2000}\)/g, " ")
    .replace(/\[([^\]]{1,400})\]\(\/file\/[^)]*\)/g, (_, name) => ` ${/\.(mp4|webm|mov|m4v)$/i.test(name) ? "🎬" : "📎"} ${name} `)
    .replace(/\[([^\]]{1,400})\]\(\/post\/\d[^)]*\)/g, "「$1」")
    .replace(/\[([^\]]{1,400})\]\([^)]{0,2000}\)/g, "$1")
    // 光秃秃的长网址只留网站名
    .replace(/https?:\/\/(?:www\.|m\.)?([^\s/?#)]+)[^\s)]*/gi, (_, host) => `🔗 ${host}`)
    // 表格里的横线。写成先看这一行有没有横线，很长的一串空格也只走一遍
    .replace(/^(?=[^\n]*[|-])[ \t:|-]+$/gm, " ")
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, "")
    .replace(/[*~`|]+|(?<![A-Za-z0-9])_+|_+(?![A-Za-z0-9])/g, "")
    .replace(/\s+/g, " ")
    // 中文之间的换行不需要变成空格。话题后面的要留着，不然分不清到哪里为止
    .replace(/(?<![#＃][^\s#＃]{0,30})([\u3000-\u9fff\uff00-\uffef]) (?=[\u3000-\u9fff\uff00-\uffef])/g, "$1")
    .trim();
  return text.length > max ? `${cut(text, max).trimEnd()}…` : text;
}

/** 正文里前几张图的地址，用来做缩略图。代码块里的不算，剧透里的也不算（reveal 时才算）。 */
export function imagesIn(markdown: string | null, max = 3, reveal = false): string[] {
  const text = (reveal ? markdown ?? "" : hideSpoilers(markdown ?? "")).replace(/```[\s\S]*?(```|$)/g, " ").replace(/`[^`\n]*`/g, " ");
  return [...new Set(Array.from(text.matchAll(/!\[[^\]]*\]\(\s*<?((?:https?:\/\/|\/file\/)[^)\s>]+)/gi), (match) => match[1]))].slice(0, max);
}

/** 板块颜色，像地铁线路一样固定跟着板块走。深浅两种底色下，上面都能写白字。 */
export const boardColor = (boardId: number) => `var(--line-${((boardId - 1) % 8 + 8) % 8 + 1})`;

/** 同一个颜色的浅底，上面写普通文字。 */
export const boardTint = (boardId: number) => `color-mix(in srgb, ${boardColor(boardId)} 13%, var(--surface))`;

export const pageNumber = (value: string | string[] | undefined) => {
  const n = Number(Array.isArray(value) ? value[0] : value);
  return Number.isInteger(n) && n > 0 && n < 100_000 ? n : 1;
};

/** 在登录、注册之间跳转时，带上登录后要回到的页面。 */
export const withNext = (path: string, next: string) => (next === "/" ? path : `${path}?next=${encodeURIComponent(next)}`);

/** 搜索词最多这么长，输入框和搜索页共用。 */
export const SEARCH_MAX = 50;

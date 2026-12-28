import { displayName, type Author } from "./api/types";
import { firstPicture } from "./files";
import { splitMentions } from "./mentions";
import { hideSpoilers } from "./spoilers";
import { cut, toPlainText } from "./utils";
import type { Dictionary } from "./i18n/dictionaries";

/** 画一张分享图要用的内容。人名和头像用页面上显示的，不带账号。 */
export type CardContent = {
  /** 扫码后打开的地址 */
  path: string;
  name: string; avatar: string | null;
  time: string;
  /** 第几层，主楼和楼里的回复不填 */
  floor?: number;
  /** 已经去掉排版的正文，一行一段；剧透是连着的 COVER_MARK */
  text: string;
  /** 正文里的第一张图，剧透里的不算 */
  picture: string | null;
};

/** 图里画成一团墨水 */
export const COVER_MARK = "▇";
const MAX_TEXT = 700;
/** 每一处剧透都画成一样长，看不出原来有多少字 */
const COVERED = COVER_MARK.repeat(4);

/** 正文变成一行一段的纯文字。@ 到的人换成页面上显示的名字。 */
function cardText(markdown: string, mentions: Author[] | null | undefined, t: Dictionary): string {
  const named = splitMentions(hideSpoilers(markdown, COVERED), mentions).map((part) => (typeof part === "string" ? part : `@${displayName(part, t)}`)).join("");
  const lines = named.replace(/^\s*(`{3,}|~{3,}).*$/gm, "").split("\n").map((row) => {
    // 表格的一行：格子之间用点隔开
    const line = /^\s*\|.*\|\s*$/.test(row) ? row.replace(/^\s*\|\s*|\s*\|\s*$/g, "").replace(/\s*(?<!\\)\|\s*/g, /^[\s:|-]+$/.test(row) ? "" : " · ").replace(/^[\s:-]+$/, "") : row;
    const item = /^\s*(?:[-*+]|(\d{1,9}[.)]))\s+/.exec(line);
    return `${item ? `${item[1] ?? "•"} ` : ""}${toPlainText(line, MAX_TEXT, true)}`;
  }).filter((line) => line.trim() && line !== "• ");
  const text = lines.join("\n");
  return text.length > MAX_TEXT ? `${cut(text, MAX_TEXT)}…` : text;
}

type Source = { content: string; mentions?: Author[] | null; author: Author | null; createTime: string };

export const cardContent = ({ content, mentions, author, createTime }: Source, path: string, t: Dictionary, floor?: number): CardContent => ({
  path, floor, time: createTime, name: displayName(author, t), avatar: author?.headerUrl ?? null, text: cardText(content, mentions, t), picture: firstPicture(content),
});

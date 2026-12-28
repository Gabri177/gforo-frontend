import { cells, letters } from "../../text/width.ts";

/**
 * 一格一格地画，要比打印一行字更较真：这个终端实际上怎么画，打开时量过（见 terminal.ts），以量到的为准。
 * 平常的宽窄和 text/width.ts 是同一套。
 */
export type Measured = {
  /** 👩‍👩‍👧 这种几个连成一个的，画成一个 */
  joined: boolean;
  /** 👍🏽 这种带肤色的，画成一个 */
  toned: boolean;
  /** ❤️ 这种后面跟着“要彩色”的，占两格 */
  styled: boolean;
  /** 🇨🇳 旗子占几格 */
  flag: number;
  /** … ● 这种宽窄看设置的，占几格 */
  ambiguous: number;
};
/** 没量到就按大多数终端来 */
export const USUAL: Measured = { joined: true, toned: true, styled: true, flag: 2, ambiguous: 1 };
export const measured: Measured = { ...USUAL };

/** 大多数内容都落在这里面：ASCII，和常用的汉字、假名、全角标点。不用切词，一个字就是一个字 */
const PLAIN = /^[\x20-\x7e\u2018-\u201d\u2026\u3000-\u3029\u3030-\u303e\u3041-\u3096\u309b-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uff01-\uff60]*$/;
const ASCII = /^[\x20-\x7e]*$/;
const PICTURE = /\p{Extended_Pictographic}/u, EMOJI = /\p{Emoji_Presentation}/u, FLAG = /^[\u{1f1e6}-\u{1f1ff}]{2}/u, TONE = /[\u{1f3fb}-\u{1f3ff}]/gu;
const AMBIGUOUS = /^[\u00a7\u00a8\u00b0-\u00b4\u00b6-\u00ba\u00d7\u00f7\u0391-\u03c9\u0401-\u0451\u2010\u2013-\u2016\u2018-\u201d\u2020-\u2027\u2030-\u203e\u2160-\u2199\u2460-\u254b\u2550-\u2573\u2580-\u2595\u25a0-\u25ef\u2605\u2606]$/;
const sizes = new Map<string, number>();

/** 量过以后，之前记下的都不算 */
export const remeasured = (now: Measured): void => { Object.assign(measured, now); sizes.clear(); };

/** 一个看上去的字（可能由好几个编码拼成）占几格 */
export function glyphWidth(glyph: string): number {
  if (glyph.length === 1 && glyph >= " " && glyph <= "~") return 1;
  const known = sizes.get(glyph);
  if (known !== undefined) return known;
  const size = FLAG.test(glyph) ? measured.flag : !measured.styled && glyph.includes("\ufe0f") && !EMOJI.test(glyph) ? 1 : measured.ambiguous === 2 && AMBIGUOUS.test(glyph) ? 2 : cells(glyph);
  if (sizes.size > 20_000) sizes.clear();
  sizes.set(glyph, size);
  return size;
}

/** 拿不准终端会画多宽的。画完它要重新对一次位置，错了也只错它自己 */
export const isRisky = (glyph: string) => glyph.length > 1 || (glyph > "\u02ff" && !PLAIN.test(glyph) && !/[\u2800-\u28ff]/.test(glyph));

/** 切成一个个看上去的字。终端不会连着画的，拆开给它 */
export function glyphs(text: string): string[] {
  if (PLAIN.test(text)) return text.split("");
  const found: string[] = [];
  for (const letter of letters(text)) {
    if (letter.length > 2 && !measured.joined && letter.includes("\u200d") && PICTURE.test(letter)) found.push(...letter.split("\u200d").flatMap((part) => glyphs(part)).filter((part) => glyphWidth(part) > 0));
    else if (letter.length > 2 && !measured.toned && EMOJI.test(letter)) found.push(letter.replace(TONE, "") || letter);
    else found.push(letter);
  }
  return found;
}

export function textWidth(text: string): number {
  if (ASCII.test(text)) return text.length;
  let width = 0;
  for (const glyph of glyphs(text)) width += glyphWidth(glyph);
  return width;
}

/** 放不下时截断，最后一格是省略号 */
export function fit(text: string, width: number, more = "…"): string {
  if (width <= 0) return "";
  if (text.length * 2 <= width || textWidth(text) <= width) return text;
  const room = width - textWidth(more);
  let used = 0, kept = "";
  for (const glyph of glyphs(text)) {
    const wide = glyphWidth(glyph);
    if (used + wide > room) break;
    used += wide;
    kept += glyph;
  }
  return kept.trimEnd() + (room >= 0 ? more : "");
}

/** 右边补空格，凑满这么宽 */
export const pad = (text: string, width: number) => text + " ".repeat(Math.max(0, width - textWidth(text)));

import type { On, Role } from "./themes.ts";
import { glyphWidth, glyphs, textWidth } from "./engine/width.ts";

/** 一段同样样子的字。seed 是给某个人固定的颜色 */
export type Span = { text: string; role?: Role; seed?: number; bold?: boolean; italic?: boolean; underline?: boolean; strike?: boolean; on?: On };
/** 屏幕上的一行。on 是整行的底 */
export type Line = { spans: Span[]; on?: On; right?: Span[] };

export const span = (text: string, role: Role = "ink", extra: Omit<Span, "text" | "role"> = {}): Span => ({ text, role, ...extra });
export const lineWidth = (spans: Span[]) => spans.reduce((sum, { text }) => sum + textWidth(text), 0);
export const lineText = ({ spans }: Line) => spans.map(({ text }) => text).join("");

/** 不能放在一行开头的，和不能留在一行最后的 */
const NOT_FIRST = /^[，。、！？；：）》」』】〕〉”’…—·,.!?;:)\]}%‰°℃]/u, NOT_LAST = /^[（《「『【〔〈“‘([{$￥#@]$/u;
const WORD = /^[\p{L}\p{N}_'’\-./:?=&%#@+~]$/u;

/**
 * 把一段字按宽度折成几行。英文在词的中间不断，除非一个词比一行还长；中文哪里都能断，但标点不放在开头。
 * first 是第一行前面占掉的宽度。
 */
export function wrap(spans: Span[], width: number): Span[][] {
  const room = Math.max(2, width);
  const lines: Span[][] = [];
  type Piece = { glyph: string; wide: number; from: Span };
  let line: Piece[] = [], used = 0;
  const flush = (pieces: Piece[]) => {
    while (pieces.length && pieces[pieces.length - 1].glyph === " ") pieces.pop();
    const joined: Span[] = [];
    let last: Span | null = null;
    for (const { glyph, from } of pieces) {
      if (from === last) joined[joined.length - 1].text += glyph;
      else joined.push({ ...from, text: glyph });
      last = from;
    }
    lines.push(joined);
  };
  /** 能在 index 这个字前面断开吗 */
  const breaks = (index: number) => {
    const before = line[index - 1]?.glyph, after = line[index].glyph;
    if (before === undefined) return false;
    if (before === " ") return after !== " ";
    if (NOT_FIRST.test(after) || NOT_LAST.test(before) || after === " ") return false;
    return line[index].wide === 2 || line[index - 1].wide === 2 || !(WORD.test(before) && WORD.test(after));
  };
  for (const from of spans)
    for (const glyph of glyphs(from.text)) {
      if (glyph === "\n") {
        flush(line);
        line = [];
        used = 0;
        continue;
      }
      const wide = glyphWidth(glyph);
      if (wide === 0) continue;
      line.push({ glyph, wide, from });
      used += wide;
      while (used > room) {
        // 一行放不下时，多出来的空格就留在行尾，不占地方
        if (glyph === " " && used - wide <= room) break;
        let at = line.length - 1;
        while (at > 0 && !breaks(at)) at--;
        if (at === 0) at = Math.max(1, line.length - 1);
        const rest = line.slice(at);
        flush(line.slice(0, at));
        line = rest;
        used = line.reduce((sum, piece) => sum + piece.wide, 0);
      }
    }
  flush(line);
  return lines;
}

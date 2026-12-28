import type { Depth } from "./color.ts";
import { fit, glyphWidth, glyphs, isRisky } from "./width.ts";
import { sgr } from "./style.ts";

/** 控制字符绝不能写给终端，不管前面有没有洗过 */
const FORBIDDEN = /[\x00-\x1f\x7f-\x9f]/;

/** 一整屏的格子。占两格的字，后面那格是空的字符串。 */
export class Frame {
  readonly width: number;
  readonly height: number;
  readonly glyphs: string[];
  readonly styles: Uint32Array;
  /** 光标在哪，null 是藏起来 */
  cursor: { x: number; y: number } | null = null;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.glyphs = new Array<string>(width * height).fill(" ");
    this.styles = new Uint32Array(width * height);
  }

  clear(style: number): void {
    this.glyphs.fill(" ");
    this.styles.fill(style);
    this.cursor = null;
  }

  /** 一个字占了两格，只剩一半的，那一半换成空格 */
  private free(at: number): void {
    if (this.glyphs[at] === "" && at % this.width > 0) this.glyphs[at - 1] = " ";
    if (at % this.width < this.width - 1 && this.glyphs[at + 1] === "") this.glyphs[at + 1] = " ";
  }

  /** 从 (x, y) 写起，超过 limit（不含）的不写。返回写完以后的 x */
  put(x: number, y: number, text: string, style: number, limit = this.width): number {
    if (y < 0 || y >= this.height) return x;
    const end = Math.min(limit, this.width);
    for (const glyph of glyphs(text)) {
      const wide = glyphWidth(glyph);
      if (wide === 0 || FORBIDDEN.test(glyph)) continue;
      if (x + wide > end) break;
      if (x >= 0) {
        const at = y * this.width + x;
        this.free(at);
        this.glyphs[at] = glyph;
        this.styles[at] = style;
        if (wide === 2) {
          this.free(at + 1);
          this.glyphs[at] = glyph;
          this.glyphs[at + 1] = "";
          this.styles[at + 1] = style;
        }
      }
      x += wide;
    }
    return x;
  }

  /** 放不下就省略号收尾 */
  putFit(x: number, y: number, text: string, style: number, limit = this.width): number {
    return this.put(x, y, fit(text, Math.min(limit, this.width) - x), style, limit);
  }

  fill(x: number, y: number, width: number, height: number, style: number, glyph = " "): void {
    for (let row = Math.max(0, y); row < Math.min(this.height, y + height); row++)
      for (let column = Math.max(0, x); column < Math.min(this.width, x + width); column++) {
        const at = row * this.width + column;
        this.free(at);
        this.glyphs[at] = glyph;
        this.styles[at] = style;
      }
  }

  copyFrom(other: Frame): void {
    for (let at = 0; at < this.glyphs.length; at++) this.glyphs[at] = other.glyphs[at];
    this.styles.set(other.styles);
    this.cursor = other.cursor;
  }

  /** 一行里看得见的字，测试和念给人听时用 */
  line(y: number): string {
    return this.glyphs.slice(y * this.width, (y + 1) * this.width).join("");
  }
}

export type PaintOptions = {
  depth: Depth;
  /** 终端擦掉一行剩下的部分时，会用当前的底色 */
  erases: boolean;
};

const move = (x: number, y: number) => `\x1b[${y + 1};${x + 1}H`;

/** 从 before 变成 after 要写哪些字节。before 是 null 就整屏重画。只写变了的格子。 */
export function paint(before: Frame | null, after: Frame, { depth, erases }: PaintOptions): string {
  const { width, height } = after;
  const old = before && before.width === width && before.height === height ? before : null;
  let out = old ? "" : "\x1b[0m\x1b[2J";
  // 终端的光标在哪、现在是什么样子。不知道就是 -1
  let penX = -1, penY = -1, pen = -1;
  for (let y = 0; y < height; y++) {
    const row = y * width;
    // 一行后面全是一样的空格，一次擦掉
    let blankFrom = width;
    if (erases) {
      const last = after.styles[row + width - 1];
      while (blankFrom > 0 && after.glyphs[row + blankFrom - 1] === " " && after.styles[row + blankFrom - 1] === last) blankFrom--;
      if (width - blankFrom < 8) blankFrom = width;
    }
    for (let x = 0; x < width; x++) {
      const at = row + x, glyph = after.glyphs[at], style = after.styles[at];
      if (glyph === "") continue;
      const wide = x + 1 < width && after.glyphs[at + 1] === "";
      if (old && old.glyphs[at] === glyph && old.styles[at] === style && (!wide || (old.glyphs[at + 1] === "" && old.styles[at + 1] === style))) continue;
      if (penY !== y || penX !== x) {
        const gap = penY === y && penX >= 0 ? x - penX : -1;
        out += gap > 0 && gap < 5 ? `\x1b[${gap === 1 ? "" : gap}C` : move(x, y);
      }
      if (pen !== style) {
        out += sgr(style, depth);
        pen = style;
      }
      if (x >= blankFrom) {
        out += "\x1b[K";
        penX = x;
        penY = y;
        break;
      }
      out += FORBIDDEN.test(glyph) ? " " : glyph;
      penY = y;
      // 写到最右边以后光标停在哪，各家不一样；拿不准宽窄的字也一样，都重新对一次
      penX = x + (wide ? 2 : 1) >= width || isRisky(glyph) ? -1 : x + (wide ? 2 : 1);
    }
  }
  if (out && pen > 0) out += "\x1b[0m";
  const from = old?.cursor, to = after.cursor;
  if (to) {
    if (out || !from || from.x !== to.x || from.y !== to.y) out += move(to.x, to.y);
    if (!old || !from) out += "\x1b[?25h";
  } else if (!old || from) {
    out += "\x1b[?25l";
  }
  return out;
}

import { clean } from "./engine/clean.ts";
import { glyphWidth, glyphs } from "./engine/width.ts";

const words = new Intl.Segmenter(undefined, { granularity: "word" });
/** 输入框里的一行：从第几个字符开始、有哪些字 */
export type Row = { start: number; text: string };

/** 一个输入框：字、光标，还有刚删掉的。光标总在两个看上去的字之间。 */
export class Editor {
  text = "";
  at = 0;
  private cut = "";
  /** 上下移动时想待在第几格 */
  private column: number | null = null;

  constructor(text = "") {
    this.set(text);
  }

  get empty(): boolean { return this.text === ""; }

  set(text: string, at = text.length): void {
    this.text = text;
    this.at = Math.min(at, text.length);
    this.column = null;
  }

  insert(text: string): void {
    const safe = clean(text);
    this.text = this.text.slice(0, this.at) + safe + this.text.slice(this.at);
    this.at += safe.length;
    // 新打的可能和前面的拼成一个字（比如表情加肤色），光标要在整个字后面
    this.at = this.edge(this.at);
    this.column = null;
  }

  replace(start: number, end: number, text: string): void {
    this.text = this.text.slice(0, start) + text + this.text.slice(end);
    this.at = start + text.length;
    this.column = null;
  }

  /** 不小于 at 的第一个字的边 */
  private edge(at: number): number {
    let edge = 0;
    for (const glyph of glyphs(this.text)) {
      if (edge >= at) break;
      edge += glyph.length;
    }
    return Math.min(edge, this.text.length);
  }
  private before(at: number): number {
    const last = glyphs(this.text.slice(0, at)).pop();
    return at - (last?.length ?? 0);
  }
  private after(at: number): number {
    return at + (glyphs(this.text.slice(at))[0]?.length ?? 0);
  }
  private wordBefore(at: number): number {
    let start = 0;
    for (const { index, isWordLike } of words.segment(this.text.slice(0, at))) if (isWordLike) start = index;
    return start;
  }
  private wordAfter(at: number): number {
    for (const { index, segment, isWordLike } of words.segment(this.text.slice(at))) if (isWordLike) return at + index + segment.length;
    return this.text.length;
  }

  private remove(start: number, end: number, keep = false): void {
    if (keep) this.cut = this.text.slice(start, end);
    this.text = this.text.slice(0, start) + this.text.slice(end);
    this.at = start;
    this.column = null;
  }

  /** 处理一个键，返回是不是用上了 */
  key(name: string, { ctrl, alt }: { ctrl: boolean; alt: boolean }): boolean {
    const line = { start: this.text.lastIndexOf("\n", this.at - 1) + 1, end: this.text.indexOf("\n", this.at) < 0 ? this.text.length : this.text.indexOf("\n", this.at) };
    const go = (at: number) => { this.at = at; this.column = null; return true; };
    const far = ctrl || alt;
    if (name === "left") return go(far ? this.wordBefore(this.at) : this.before(this.at));
    if (name === "right") return go(far ? this.wordAfter(this.at) : this.after(this.at));
    if (name === "home" || (ctrl && name === "a")) return go(line.start);
    if (name === "end" || (ctrl && name === "e")) return go(line.end);
    if (alt && name === "b") return go(this.wordBefore(this.at));
    if (alt && name === "f") return go(this.wordAfter(this.at));
    if (name === "backspace" && !far) { this.remove(this.before(this.at), this.at); return true; }
    if ((name === "backspace" && far) || (ctrl && name === "w")) { this.remove(this.wordBefore(this.at), this.at, true); return true; }
    if (name === "delete" || (ctrl && name === "d" && this.text)) { const start = this.at; this.remove(start, this.after(start)); return true; }
    if (ctrl && name === "u") { this.remove(line.start, this.at, true); return true; }
    if (ctrl && name === "y") { this.insert(this.cut); return true; }
    return false;
  }

  /** 按宽度折成几行。和正文不一样：每个字符都要有地方，空格也不能吃掉 */
  rows(width: number): Row[] {
    const rows: Row[] = [];
    let start = 0, used = 0, at = 0;
    for (const glyph of glyphs(this.text)) {
      const wide = glyphWidth(glyph);
      if (glyph === "\n") {
        rows.push({ start, text: this.text.slice(start, at) });
        start = at + 1;
        used = 0;
      } else if (used + wide > width) {
        rows.push({ start, text: this.text.slice(start, at) });
        start = at;
        used = wide;
      } else used += wide;
      at += glyph.length;
    }
    rows.push({ start, text: this.text.slice(start) });
    // 正好写满一行时，光标要有地方去
    if (used >= width && this.text) rows.push({ start: this.text.length, text: "" });
    return rows;
  }

  /** 光标在第几行、第几格 */
  place(width: number): { row: number; column: number } {
    const rows = this.rows(width);
    let row = rows.length - 1;
    while (row > 0 && rows[row].start > this.at) row--;
    const column = glyphs(this.text.slice(rows[row].start, this.at)).reduce((sum, glyph) => sum + glyphWidth(glyph), 0);
    return { row, column };
  }

  /** 上下走一行。已经在最上面（最下面）了就返回 false */
  vertical(by: -1 | 1, width: number): boolean {
    const rows = this.rows(width), { row, column } = this.place(width), next = rows[row + by];
    if (!next) return false;
    const wanted = this.column ?? column;
    let at = next.start, used = 0;
    for (const glyph of glyphs(next.text)) {
      if (used + glyphWidth(glyph) > wanted) break;
      used += glyphWidth(glyph);
      at += glyph.length;
    }
    this.at = at;
    this.column = wanted;
    return true;
  }
}

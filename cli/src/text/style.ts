import { clean, oneLine } from "./safe.ts";
import { fit as fitText, width, wrap } from "./width.ts";

const MADE = Symbol("made here");
/**
 * 能打到屏幕上的字。只能由下面的函数做出来，填进去的字都洗过，所以忘了洗就编译不过。
 */
export class Shown {
  readonly text: string;
  constructor(text: string, made: typeof MADE) {
    if (made !== MADE) throw new Error("Use show`…`");
    this.text = text;
  }
  get width(): number { return width(this.text); }
}
const made = (text: string) => new Shown(text, MADE);

export type Part = string | number | Shown | null | undefined | false;
const part = (value: Part) => (value instanceof Shown ? value.text : value === null || value === undefined || value === false ? "" : oneLine(String(value)));

/** 拼一行字：show`${bold(name)} 说 ${text}`。模板里写死的字原样留着，填进去的都洗过。 */
export const show = (strings: TemplateStringsArray, ...values: Part[]): Shown => made(strings.reduce((text, string, i) => text + part(values[i - 1]) + string));
export const nothing = made("");
/** 空的跳过 */
export const join = (parts: (Shown | null | undefined | false | "" | 0)[], by = "\n"): Shown => made(parts.filter((item): item is Shown => item instanceof Shown).map(({ text }) => text).join(by));
/** 好几行的正文，洗过，换行留着 */
export const lines = (text: string): Shown => made(clean(text));
/** 折成好几行，每行前面加上 before，第一行可以不一样（一样宽）。别人的正文都要这样缩进着写，才没法伪造出工具自己说的话。 */
export function indent(text: Shown, room: number, before: Shown = show`  `, { keep = true, first = before }: { keep?: boolean; first?: Shown } = {}): Shown {
  return made(wrap(text.text, room - before.width, { keep }).map((line, i) => ((i ? before : first).text + line).trimEnd()).join("\n"));
}
/** 比窗口宽的行自己折，折下来的和原来一样缩进；不宽的一个字都不动 */
export const tidy = (text: Shown, columns: number): Shown => made(text.text.split("\n").flatMap((line) => {
  if (width(line) <= columns) return [line];
  const deep = /^ */.exec(line)![0];
  return wrap(line.slice(deep.length), Math.max(8, columns - deep.length), { keep: true }).map((part) => (deep + part).trimEnd());
}).join("\n"));
export const fit = (text: string, room: number, pad = false): Shown => made(fitText(oneLine(text), room, pad));
/** 一行有颜色的字补空格到这么宽 */
export const pad = (text: Shown, room: number): Shown => made(text.text + " ".repeat(Math.max(0, room - text.width)));

/** 能显示多少种颜色：0 是没有，16 是终端自己的那几种（跟着浅色、深色主题走） */
export type Colours = 0 | 16 | 256 | 16777216;
export function coloursOf(stream: NodeJS.WriteStream, env: NodeJS.ProcessEnv = process.env): Colours {
  // NO_COLOR 只要不是空的就算，见 no-color.org
  if (env.NO_COLOR) return 0;
  const forced = env.FORCE_COLOR;
  const depth = forced === "0" || forced === "false" ? 1 : forced !== undefined ? Math.max(4, stream.isTTY ? stream.getColorDepth(env) : 4) : stream.isTTY && env.TERM !== "dumb" ? stream.getColorDepth(env) : 1;
  return depth >= 24 ? 16777216 : depth >= 8 ? 256 : depth >= 4 ? 16 : 0;
}
let colour = coloursOf(process.stdout) > 0;
export const setColour = (on: boolean): void => { colour = on; };

const style = (on: number, off: number) => (value: Part): Shown => {
  const text = part(value);
  return made(colour && text ? `\u001b[${on}m${text}\u001b[${off}m` : text);
};
/** 只用终端自己的颜色，深色浅色背景都看得清。黄、白、亮色在浅色背景上看不见，蓝色在深色背景上看不清，都不用。 */
export const bold = style(1, 22), dim = style(2, 22), italic = style(3, 23), underline = style(4, 24), strike = style(9, 29);
export const red = style(31, 39), green = style(32, 39), magenta = style(35, 39), cyan = style(36, 39);
/** 黑字白底，写死的，只给二维码用 */
export const paper = (rows: string[], before: Shown): Shown => made(rows.map((row) => `${before.text}\u001b[38;5;16;48;5;231m${row}\u001b[0m`).join("\n"));

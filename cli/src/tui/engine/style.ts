import { type Depth, to256 } from "./color.ts";

/** 一格的样子。fg、bg 不写就是终端自己的。ansi 是只有 16 种颜色时用哪个（30–37、90–97），不写就是终端自己的 */
export type Look = { fg?: number; bg?: number; ansi?: number; ansiBg?: number; bold?: boolean; faint?: boolean; italic?: boolean; underline?: boolean; reverse?: boolean; strike?: boolean };

/** 样子都登记成编号，比较两格一不一样只比编号。0 是什么都没有。 */
const looks: Look[] = [{}];
const known = new Map<string, number>([["", 0]]);
const written: Record<Depth, string[]> = { true: [], 256: [], 16: [], none: [] };

export function styleOf(look: Look): number {
  const { fg, bg, ansi, ansiBg, bold, faint, italic, underline, reverse, strike } = look;
  const key = `${fg ?? ""},${bg ?? ""},${ansi ?? ""},${ansiBg ?? ""},${bold ? 1 : 0}${faint ? 1 : 0}${italic ? 1 : 0}${underline ? 1 : 0}${reverse ? 1 : 0}${strike ? 1 : 0}`;
  let id = known.get(key);
  if (id === undefined) {
    id = looks.length;
    looks.push({ ...look });
    known.set(key, id);
  }
  return id;
}
export const lookOf = (id: number): Look => looks[id] ?? looks[0];

/** 换主题、动画里颜色会很多，太多了就从头来过。之前的编号都作废，要整屏重画 */
export const tooMany = () => looks.length > 20_000;
export function forget(): void {
  looks.length = 1;
  known.clear();
  known.set("", 0);
  for (const list of Object.values(written)) list.length = 0;
}

/** 从头写起的一整串，前面是什么样子都不影响 */
export function sgr(id: number, depth: Depth): string {
  const ready = written[depth][id];
  if (ready !== undefined) return ready;
  const { fg, bg, ansi, ansiBg, bold, faint, italic, underline, reverse, strike } = lookOf(id);
  const codes: (number | string)[] = [0];
  if (bold) codes.push(1);
  if (faint && depth !== "true" && depth !== "256") codes.push(2);
  if (italic) codes.push(3);
  if (underline) codes.push(4);
  if (reverse && (depth === "none" || depth === "16")) codes.push(7);
  if (strike) codes.push(9);
  for (const [color, plain, base] of [[fg, ansi, 38], [bg, ansiBg, 48]] as const) {
    if (depth === "true" && color !== undefined) codes.push(`${base};2;${color >> 16};${(color >> 8) & 255};${color & 255}`);
    else if (depth === "256" && color !== undefined) codes.push(`${base};5;${to256(color)}`);
    else if (depth === "16" && plain !== undefined) codes.push(plain);
  }
  const text = `\x1b[${codes.join(";")}m`;
  written[depth][id] = text;
  return text;
}

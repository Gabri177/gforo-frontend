import { encode } from "uqr";
import { paper, show, type Shown } from "../text/style.ts";

/** 用手机扫的码。上下两格合成一个字，底色和前景都写死，深色浅色的窗口里都扫得出。窗口太小就不画。 */
export function qr(text: string, columns: number, rows: number, colour: boolean): Shown | null {
  const { data, size } = encode(text, { border: 2, ecc: "L" });
  if (!colour || columns < size + 4 || rows < size / 2 + 14) return null;
  const out: string[] = [];
  for (let y = 0; y < size; y += 2) out.push(Array.from({ length: size }, (_, x) => { const up = data[y]![x], down = data[y + 1]?.[x]; return up && down ? "█" : up ? "▀" : down ? "▄" : " "; }).join(""));
  return paper(out, show`  `);
}

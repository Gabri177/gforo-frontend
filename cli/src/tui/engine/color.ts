import { coloursOf } from "../../text/style.ts";

/** 颜色都写成 0xRRGGBB，画的时候才换成终端认得的。 */
export type Depth = "true" | "256" | "16" | "none";

/** 终端认得多少颜色。平常听 text/style.ts 的，另外两种它不知道的在这里补上 */
export function depthOf(stream: NodeJS.WriteStream, env: NodeJS.ProcessEnv): Depth {
  const colours = coloursOf(stream, env);
  if (colours === 0) return "none";
  // Windows Terminal 里的 Linux；苹果自带的终端从 macOS 26（465 起）才认得全部颜色
  if (colours === 256 && env.FORCE_COLOR === undefined && (env.WT_SESSION || (env.TERM_PROGRAM === "Apple_Terminal" && Number.parseFloat(env.TERM_PROGRAM_VERSION ?? "0") >= 465))) return "true";
  return colours > 256 ? "true" : colours === 256 ? "256" : "16";
}

const channels = (color: number): [number, number, number] => [color >> 16, (color >> 8) & 255, color & 255];
const join = (r: number, g: number, b: number) => (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);

/** 两种颜色之间，part 是 0 到 1 */
export function mix(from: number, to: number, part: number): number {
  const a = channels(from), b = channels(to), at = Math.min(1, Math.max(0, part));
  return join(a[0] + (b[0] - a[0]) * at, a[1] + (b[1] - a[1]) * at, a[2] + (b[2] - a[2]) * at);
}

function luminance(color: number): number {
  const [r, g, b] = channels(color).map((value) => { const part = value / 255; return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** 看不看得清，和网页的算法一样：正文至少 4.5 */
export function contrast(one: number, other: number): number {
  const [light, dark] = [luminance(one), luminance(other)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

const STEPS = [0, 95, 135, 175, 215, 255];
const nearest = (value: number) => STEPS.reduce((best, step, index) => (Math.abs(step - value) < Math.abs(STEPS[best] - value) ? index : best), 0);
const distance = (a: number, b: number) => { const [r, g, bl] = channels(a), [x, y, z] = channels(b); return 2 * (r - x) ** 2 + 4 * (g - y) ** 2 + 3 * (bl - z) ** 2; };

/** 256 色里最像的那个。前 16 个会被终端的配色改掉，不用 */
export function to256(color: number): number {
  const [r, g, b] = channels(color), [x, y, z] = [nearest(r), nearest(g), nearest(b)];
  const cube = join(STEPS[x], STEPS[y], STEPS[z]);
  const level = Math.min(23, Math.max(0, Math.round((0.3 * r + 0.59 * g + 0.11 * b - 8) / 10))), grey = join(8 + level * 10, 8 + level * 10, 8 + level * 10);
  return distance(color, grey) < distance(color, cube) ? 232 + level : 16 + 36 * x + 6 * y + z;
}
/** 上面那个编号实际是什么颜色，算看不看得清用 */
export function from256(index: number): number {
  if (index >= 232) { const level = 8 + (index - 232) * 10; return join(level, level, level); }
  const rest = index - 16;
  return join(STEPS[Math.floor(rest / 36)], STEPS[Math.floor(rest / 6) % 6], STEPS[rest % 6]);
}

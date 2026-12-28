import type { Frame } from "./engine/screen.ts";

/**
 * 界面里的图都是点出来的：一格是 2×4 个点（盲文字符，每个终端都是一格宽）。
 * 两样东西：输入框上面那道水面，和打开时的名字。名字里的水位就是真正做到了第几步。
 */

/** 一格里 (列, 行) 那个点是哪一位 */
const DOTS = [[0x01, 0x08], [0x02, 0x10], [0x04, 0x20], [0x40, 0x80]] as const;
export const braille = (bits: number) => String.fromCharCode(0x2800 + bits);

/** 竖着的一道水，两行一个来回 */
export const SIDE = ["⢎", "⡱"] as const;

/** 水面上的一阵波：从哪边来、多大、什么时候开始 */
export type Ripple = { from: "left" | "right"; at: number; strong: number };
/** 一阵波跑过去要多久 */
export const RIPPLE_MS = 750;

/** 水面。连着时有起伏，断了就是平的。返回每一格的字，和那里浪有多大（0 到 1，用来上色）。 */
export function wave(width: number, { calm, ripples, now }: { calm: boolean; ripples: Ripple[]; now: number }): { glyph: string; high: number }[] {
  const cells: { glyph: string; high: number }[] = [];
  for (let x = 0; x < width; x++) {
    let bits = 0, high = 0;
    for (const side of [0, 1] as const) {
      const at = x * 2 + side;
      let level = 1.5 + (calm ? 0 : 1.35 * Math.sin(at * 0.36));
      for (const { from, at: began, strong } of ripples) {
        const part = (now - began) / RIPPLE_MS;
        if (part < 0 || part > 1) continue;
        // 波峰从一头跑到另一头，越跑越小
        const head = (from === "left" ? part : 1 - part) * (width * 2 + 30) - 15, away = (at - head) / 7, push = Math.exp(-away * away) * strong * (1 - part * 0.6);
        level += push * 2.4 * Math.sin((at - head) * 0.55);
        high = Math.max(high, push);
      }
      const row = Math.min(3, Math.max(0, Math.round(calm && !ripples.length ? 2 : level)));
      bits |= DOTS[row][side];
    }
    cells.push({ glyph: braille(bits), high: Math.min(1, high) });
  }
  return cells;
}

type Stroke = { kind: "line"; x1: number; y1: number; x2: number; y2: number } | { kind: "arc"; x: number; y: number; r: number; from: number; to: number };
const line = (x1: number, y1: number, x2: number, y2: number): Stroke => ({ kind: "line", x1, y1, x2, y2 });
const arc = (x: number, y: number, r: number, from: number, to: number): Stroke => ({ kind: "arc", x, y, r, from, to });
/** 五个字母，一个圆的半径是 1，y 往下。at 是中心，每个字母自己量好的间距 */
const LETTERS: { at: number; strokes: Stroke[] }[] = [
  { at: 1.3, strokes: [arc(0, 0, 1, 0, 360), line(1, -1, 1, 1.25), arc(0, 1.25, 1, 0, 150)] },
  { at: 3.72, strokes: [arc(0.72, -1.3, 0.72, 180, 300), line(0, -1.3, 0, 1), line(-0.62, -0.72, 0.85, -0.72)] },
  { at: 6.35, strokes: [arc(0, 0, 1, 0, 360)] },
  { at: 8.35, strokes: [line(0, -1, 0, 1), arc(0.92, 0, 0.92, 180, 305)] },
  { at: 11.4, strokes: [arc(0, 0, 1, 0, 360)] },
];
const THICK = 0.3, LEFT = -0.05, WIDTH = 12.8, TOP = -2.35, HEIGHT = 4.95;

function away(stroke: Stroke, x: number, y: number): number {
  if (stroke.kind === "line") {
    const dx = stroke.x2 - stroke.x1, dy = stroke.y2 - stroke.y1, part = Math.min(1, Math.max(0, ((x - stroke.x1) * dx + (y - stroke.y1) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(x - stroke.x1 - dx * part, y - stroke.y1 - dy * part);
  }
  const { x: cx, y: cy, r, from, to } = stroke, angle = ((Math.atan2(y - cy, x - cx) * 180) / Math.PI + 360) % 360;
  if (to - from >= 360 || (angle >= from && angle <= to) || angle + 360 <= to) return Math.abs(Math.hypot(x - cx, y - cy) - r);
  const end = (degrees: number) => Math.hypot(x - cx - r * Math.cos((degrees * Math.PI) / 180), y - cy - r * Math.sin((degrees * Math.PI) / 180));
  return Math.min(end(from), end(to));
}

/** 名字要多大：cells 是能用多宽，返回占几格宽、几行高 */
export function logoSize(cells: number, rows: number): { width: number; height: number; unit: number } {
  const unit = Math.min(10, (cells * 2) / WIDTH, (rows * 4) / HEIGHT);
  return { width: Math.ceil((WIDTH * unit) / 2), height: Math.ceil((HEIGHT * unit) / 4), unit };
}

let known: { unit: number; shape: Float64Array } | null = null;
/** 每个点离笔画多远。同样大小只算一次；圆的最边上单独冒出来的一个点去掉 */
function shapeOf(unit: number, wide: number, high: number): Float64Array {
  if (known?.unit === unit) return known.shape;
  const shape = new Float64Array(wide * high);
  for (let y = 0; y < high; y++)
    for (let x = 0; x < wide; x++) {
      const px = (x + 0.5) / unit + LEFT, py = (y + 0.5) / unit + TOP;
      let near = Infinity;
      for (const { at, strokes } of LETTERS) if (Math.abs(px - at) < 2.2) for (const stroke of strokes) near = Math.min(near, away(stroke, px - at, py));
      shape[y * wide + x] = near;
    }
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < wide && y < high && shape[y * wide + x] <= THICK;
  const alone: number[] = [];
  for (let y = 0; y < high; y++) for (let x = 0; x < wide; x++) if (inside(x, y) && Number(inside(x - 1, y)) + Number(inside(x + 1, y)) + Number(inside(x, y - 1)) + Number(inside(x, y + 1)) < 2) alone.push(y * wide + x);
  for (const at of alone) shape[at] = Infinity;
  known = { unit, shape };
  return shape;
}

/**
 * 画名字。level 是水位，0 是空的，1 是满的；水面以下是实心的，以上只有一圈边，所以没有颜色也看得出到哪了。
 */
export function drawLogo(frame: Frame, x: number, y: number, unit: number, level: number, now: number, styles: { dry: number; wet: number; edge: number }): void {
  const width = Math.ceil((WIDTH * unit) / 2), height = Math.ceil((HEIGHT * unit) / 4), moving = level < 1, wide = width * 2, shape = shapeOf(unit, wide, height * 4);
  for (let row = 0; row < height; row++)
    for (let column = 0; column < width; column++) {
      let bits = 0, wet = 0, dots = 0, edge = false;
      for (let down = 0; down < 4; down++)
        for (const side of [0, 1] as const) {
          const px = (column * 2 + side + 0.5) / unit + LEFT, py = (row * 4 + down + 0.5) / unit + TOP, near = shape[(row * 4 + down) * wide + column * 2 + side];
          if (near > THICK) continue;
          const surface = TOP + HEIGHT * (1 - level) + (moving ? 0.13 * Math.sin(px * 2.1 + now / 170) : 0), under = py >= surface;
          if (!under && near < THICK - 1.15 / unit) continue;
          bits |= DOTS[down][side];
          dots++;
          if (under) wet++;
          if (under && py - surface < 1.6 / unit && moving) edge = true;
        }
      if (bits) frame.put(x + column, y + row, braille(bits), edge ? styles.edge : wet * 2 > dots ? styles.wet : styles.dry);
    }
}

/** 还没解开的字先是这样的点，看得出在变，又不会当成真的内容 */
export function noise(seed: number): string {
  let value = (seed * 2654435761) >>> 0;
  value ^= value >>> 15;
  value = Math.imul(value, 2246822519) >>> 0;
  return braille(((value >>> 8) & 0xff) | 0x12);
}

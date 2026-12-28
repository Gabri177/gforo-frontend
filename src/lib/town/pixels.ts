/** 像素画布：128×128，16 种颜色。和后端 CanvasService 里的数一致。 */
export const SIDE = 128;
export const WAIT_SECONDS = 60;

/** 第几种颜色就是存的那个数，所以只能改颜色，不能换顺序。0 是没画过的纸。前八种鲜艳的和板块的颜色一样。 */
export const PALETTE = [
  "#fbfaf5", "#191a17", "#7b7e74", "#cfd0c8",
  "#d93636", "#dd5418", "#ffd02b", "#3a8c35",
  "#0c8c7d", "#0d7fb0", "#2f66f0", "#7d52e0",
  "#d6307f", "#f6b8a4", "#8a5a34", "#a8dcf0",
] as const;
export const PAPER = 0;

/** 一个字节放了两个点，拆开成一个点一个数 */
export function unpack(text: string): Uint8Array {
  const packed = Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0));
  const pixels = new Uint8Array(SIDE * SIDE);
  packed.forEach((byte, i) => { pixels[2 * i] = byte >> 4; pixels[2 * i + 1] = byte & 15; });
  return pixels;
}

export function pack(pixels: Uint8Array): string {
  let text = "";
  for (let i = 0; i < pixels.length; i += 2) text += String.fromCharCode((pixels[i] << 4) | pixels[i + 1]);
  return btoa(text);
}

export type Rect = { x: number; y: number; width: number; height: number };

export function wipe(pixels: Uint8Array, { x, y, width, height }: Rect) {
  for (let row = y; row < y + height; row++) pixels.fill(PAPER, row * SIDE + x, row * SIDE + x + width);
}

/** 两个角之间的长方形，两头都算 */
export const between = (a: { x: number; y: number }, b: { x: number; y: number }): Rect => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(a.x - b.x) + 1, height: Math.abs(a.y - b.y) + 1 });

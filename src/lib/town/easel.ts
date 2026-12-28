import { calm } from "../motion";
import { PALETTE, PAPER, SIDE, wipe, type Rect } from "./pixels";

export type Spot = { x: number; y: number };
type View = { /** 一格有多大 */ cell: number; /** 左上角是第几格 */ x: number; y: number };

/** 格子这么大时，手指才点得准 */
export const COMFORT = 20;
const LARGEST = 44;
/** 再小就看不清格子线了 */
const LINES_FROM = 9;
const RIPPLE_MS = 760, MOVE_MS = 420, POP_MS = 260;

const RGB = PALETTE.map((colour) => [1, 3, 5].map((i) => Number.parseInt(colour.slice(i, i + 2), 16)));
const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), Math.max(low, high));

/**
 * 画架：把 128×128 的画放大、挪动、画出来，和 React 没有关系。
 * 只在有变化时画一次；有东西在动时才一帧一帧地画。
 */
export class Easel {
  private readonly pen: CanvasRenderingContext2D;
  private readonly sheet = new OffscreenCanvas(SIDE, SIDE);
  private readonly ink = this.sheet.getContext("2d")!;
  private readonly image = this.ink.createImageData(SIDE, SIDE);
  private view: View = { cell: 1, x: 0, y: 0 };
  private moving: { from: View; to: View; start: number } | null = null;
  private ripples: { x: number; y: number; colour: number; start: number }[] = [];
  private popped = 0;
  private frame = 0;
  /** 在屏幕上有多宽 */
  size = 0;
  spot: Spot | null = null;
  hover: Spot | null = null;
  /** 还没画，先在选中的格子里试试这个颜色 */
  preview: number | null = null;
  rect: Rect | null = null;

  constructor(canvas: HTMLCanvasElement, public pixels: Uint8Array, private readonly onZoom: (zoomed: boolean) => void) {
    this.pen = canvas.getContext("2d")!;
    this.load(pixels);
  }

  get fit() { return this.size / SIDE; }
  get zoomed() { return (this.moving?.to ?? this.view).cell > this.fit * 1.02; }

  load(pixels: Uint8Array) {
    this.pixels = pixels;
    pixels.forEach((colour, i) => this.tint(i, colour));
    this.dry();
  }
  private tint(i: number, colour: number) {
    const [r, g, b] = RGB[colour];
    this.image.data.set([r, g, b, 255], i * 4);
  }
  private dry() {
    this.ink.putImageData(this.image, 0, 0);
    this.draw();
  }

  /** 画上一格，水纹从那里散开 */
  set(x: number, y: number, colour: number, ripple = true) {
    const i = y * SIDE + x;
    this.pixels[i] = colour;
    this.tint(i, colour);
    if (ripple && !calm()) this.ripples.push({ x, y, colour, start: performance.now() });
    this.dry();
  }
  wipe(rect: Rect) {
    wipe(this.pixels, rect);
    this.load(this.pixels);
  }
  colourAt = ({ x, y }: Spot) => this.pixels[y * SIDE + x];

  resize(size: number) {
    const whole = !this.zoomed || !this.size;
    const middle = { x: this.view.x + this.size / this.view.cell / 2, y: this.view.y + this.size / this.view.cell / 2 };
    this.size = size;
    const sharp = Math.min(devicePixelRatio, 3);
    this.pen.canvas.width = this.pen.canvas.height = Math.round(size * sharp);
    this.moving = null;
    this.view = whole ? { cell: this.fit, x: 0, y: 0 } : this.hold({ cell: this.view.cell, x: middle.x - size / this.view.cell / 2, y: middle.y - size / this.view.cell / 2 });
    this.draw();
  }

  /** 不让画跑出画框 */
  private hold({ cell, x, y }: View): View {
    const size = clamp(cell, this.fit, LARGEST), last = SIDE - this.size / size;
    return { cell: size, x: clamp(x, 0, last), y: clamp(y, 0, last) };
  }
  private go(to: View, smooth: boolean) {
    const target = this.hold(to);
    if (smooth && !calm()) this.moving = { from: { ...this.view }, to: target, start: performance.now() };
    else { this.moving = null; this.view = target; }
    this.onZoom(this.zoomed);
    this.draw();
  }
  /** 放大几倍，(px, py) 下面的那一格不动 */
  zoom(times: number, px = this.size / 2, py = this.size / 2, smooth = false) {
    const now = smooth ? this.moving?.to ?? this.view : this.view;
    const cell = clamp(now.cell * times, this.fit, LARGEST);
    this.go({ cell, x: now.x + px / now.cell - px / cell, y: now.y + py / now.cell - py / cell }, smooth);
  }
  pan(dx: number, dy: number) { this.go({ cell: this.view.cell, x: this.view.x - dx / this.view.cell, y: this.view.y - dy / this.view.cell }, false); }
  whole() { this.go({ cell: this.fit, x: 0, y: 0 }, true); }

  /** 让这一格看得见。cell 是至少要多大。 */
  reveal({ x, y }: Spot, least = 0) {
    const now = this.moving?.to ?? this.view;
    const cell = Math.max(now.cell, least), across = this.size / cell, edge = Math.min(1.5, across / 4);
    if (cell > now.cell) return this.go({ cell, x: x + 0.5 - across / 2, y: y + 0.5 - across / 2 }, true);
    const near = (at: number, start: number) => clamp(start, at + 1 + edge - across, at - edge);
    const next = { cell, x: near(x, now.x), y: near(y, now.y) };
    if (next.x !== now.x || next.y !== now.y) this.go(next, true);
  }

  choose(spot: Spot | null) {
    if (spot && (spot.x !== this.spot?.x || spot.y !== this.spot.y)) this.popped = performance.now();
    this.spot = spot;
    this.draw();
  }

  /** 屏幕上的这一点是第几格 */
  spotAt(px: number, py: number): Spot {
    const { cell, x, y } = this.view;
    return { x: clamp(Math.floor(x + px / cell), 0, SIDE - 1), y: clamp(Math.floor(y + py / cell), 0, SIDE - 1) };
  }
  /** 这一格的中间在屏幕上的哪里 */
  middleOf({ x, y }: Spot) {
    const { cell, x: left, y: top } = this.moving?.to ?? this.view;
    return { x: (x + 0.5 - left) * cell, y: (y + 0.5 - top) * cell };
  }

  draw() { this.frame ||= requestAnimationFrame(this.paint); }
  stop() { cancelAnimationFrame(this.frame); this.frame = 0; }

  private readonly paint = (now: number) => {
    this.frame = 0;
    const { pen, size } = this;
    if (!size) return;
    if (this.moving) {
      const { from, to, start } = this.moving;
      const t = clamp((now - start) / MOVE_MS, 0, 1), soft = 1 - (1 - t) ** 3;
      // 大小按倍数变，放大时才不会先慢后快
      const cell = from.cell * (to.cell / from.cell) ** soft;
      const part = to.cell === from.cell ? soft : (1 / from.cell - 1 / cell) / (1 / from.cell - 1 / to.cell);
      this.view = { cell, x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part };
      if (t === 1) { this.view = to; this.moving = null; }
    }
    const { cell, x, y } = this.view;
    const sharp = pen.canvas.width / size;
    pen.setTransform(sharp, 0, 0, sharp, 0, 0);
    pen.imageSmoothingEnabled = false;
    pen.fillStyle = PALETTE[PAPER];
    pen.fillRect(0, 0, size, size);
    pen.drawImage(this.sheet, -x * cell, -y * cell, SIDE * cell, SIDE * cell);
    if (cell >= LINES_FROM) this.lines(cell, x, y);
    if (this.hover && cell >= 4) this.frameOf(this.hover, 1, "rgb(25 26 23 / 0.35)", 1.5);
    if (this.spot) {
      const pop = calm() ? 0 : Math.max(0, 1 - (now - this.popped) / POP_MS);
      if (this.preview !== null) {
        pen.fillStyle = PALETTE[this.preview];
        pen.fillRect((this.spot.x - x) * cell, (this.spot.y - y) * cell, cell, cell);
      }
      this.frameOf(this.spot, 1 + pop ** 2 * 1.4, "#fff", 5.5);
      this.frameOf(this.spot, 1 + pop ** 2 * 1.4, "#191a17", 2.5);
      if (pop > 0) this.draw();
    }
    this.ripples = this.ripples.filter(({ start }) => now - start < RIPPLE_MS);
    for (const ripple of this.ripples) {
      const t = clamp((now - ripple.start) / RIPPLE_MS, 0, 1), soft = 1 - (1 - t) ** 3;
      const [cx, cy] = [(ripple.x + 0.5 - x) * cell, (ripple.y + 0.5 - y) * cell];
      const reach = Math.max(16, cell * 1.9);
      pen.globalAlpha = 1 - t;
      pen.strokeStyle = ripple.colour === PAPER ? "#7b7e74" : PALETTE[ripple.colour];
      pen.lineWidth = 3 * (1 - t) + 0.5;
      for (const far of [1, 0.55]) { pen.beginPath(); pen.ellipse(cx, cy, reach * soft * far, reach * soft * far * 0.92, 0.5, 0, Math.PI * 2); pen.stroke(); }
      // 落下来的那一滴先摊大，再缩回一格
      const spread = cell * (1 + 0.9 * Math.sin(Math.min(1, t * 2.2) * Math.PI));
      pen.globalAlpha = 1;
      pen.fillStyle = PALETTE[ripple.colour];
      if (t < 0.46) { pen.beginPath(); pen.roundRect(cx - spread / 2, cy - spread / 2, spread, spread, spread * 0.36); pen.fill(); }
    }
    if (this.rect) {
      const { x: left, y: top, width, height } = this.rect;
      const box = [(left - x) * cell, (top - y) * cell, width * cell, height * cell] as const;
      pen.fillStyle = "rgb(217 54 54 / 0.28)";
      pen.strokeStyle = "#d93636";
      pen.lineWidth = 2.5;
      pen.beginPath(); pen.roundRect(...box, 6); pen.fill(); pen.stroke();
    }
    if (this.moving || this.ripples.length) this.draw();
  };

  private lines(cell: number, x: number, y: number) {
    const { pen, size } = this;
    pen.strokeStyle = `rgb(25 26 23 / ${Math.min(0.11, (cell - LINES_FROM + 2) / 90)})`;
    pen.lineWidth = 1;
    pen.beginPath();
    for (let i = Math.ceil(x); (i - x) * cell < size; i++) { pen.moveTo((i - x) * cell, 0); pen.lineTo((i - x) * cell, size); }
    for (let i = Math.ceil(y); (i - y) * cell < size; i++) { pen.moveTo(0, (i - y) * cell); pen.lineTo(size, (i - y) * cell); }
    pen.stroke();
  }
  private frameOf(spot: Spot, times: number, colour: string, width: number) {
    const { pen, view: { cell, x, y } } = this;
    const side = Math.max(cell, 7) * times + 3, [cx, cy] = [(spot.x + 0.5 - x) * cell, (spot.y + 0.5 - y) * cell];
    pen.strokeStyle = colour;
    pen.lineWidth = width;
    pen.beginPath();
    pen.roundRect(cx - side / 2, cy - side / 2, side, side, [side * 0.3, side * 0.22, side * 0.34, side * 0.24]);
    pen.stroke();
  }
}

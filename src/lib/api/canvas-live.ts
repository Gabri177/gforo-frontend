import "server-only";
import { pack, SIDE, unpack, wipe, type Rect } from "../town/pixels";
import type { CanvasNow } from "../town/types";
import { callBackend } from "./backend";
import { onePerProcess, Upstream } from "./upstream";

type Watcher = { sync: () => void; painted: (x: number, y: number, colour: number) => void; wiped: (rect: Rect) => void };

/** 版本断了这么久还没接上，就是漏了，重新取一次整张 */
const GAP_MS = 3_000;

/** 画布现在的样子留在内存里：新来的人直接给他，不用每个人都去问后端。 */
function canvasHub() {
  let canvas: Omit<CanvasNow, "pixels"> | null = null;
  let pixels: Uint8Array = new Uint8Array(SIDE * SIDE);
  /** 先到的、但前面还缺着的版本 */
  const ahead = new Set<number>();
  /** 每个点最后一次是第几版。几台后端推来的先后可能是乱的，旧的不能盖住新的 */
  const latest = new Map<number, number>();
  let gap: ReturnType<typeof setTimeout> | undefined;

  const load = async (signal?: AbortSignal) => {
    const { pixels: text, ...now } = await callBackend<CanvasNow>("/town/canvas");
    if (signal?.aborted) return;
    clearTimeout(gap);
    gap = undefined;
    ahead.clear();
    latest.clear();
    canvas = now;
    pixels = unpack(text);
    stream.watchers.forEach((watcher) => watcher.sync());
  };

  /** 这一版还没算过才返回 true */
  const isNew = (id: number, version: number) => {
    if (!canvas) return false;
    if (canvas.id !== id) { void load().catch(() => {}); return false; } // 到了新的一个月
    if (version <= canvas.version || ahead.has(version)) return false;
    ahead.add(version);
    while (ahead.delete(canvas.version + 1)) canvas.version += 1;
    if (!ahead.size) { clearTimeout(gap); gap = undefined; }
    else gap ??= setTimeout(() => { gap = undefined; void load().catch(() => {}); }, GAP_MS);
    return true;
  };

  const stream = new Upstream<Watcher>({
    path: "/town/canvas/stream",
    catchUp: load,
    message(event, data) {
      const [id, version, x, y, a, b] = data as number[];
      if (!isNew(id, version) || !canvas) return;
      if (event === "painted") {
        const spot = y * SIDE + x;
        canvas.painted += 1;
        if ((latest.get(spot) ?? 0) > version) return;
        latest.set(spot, version);
        pixels[spot] = a;
        stream.watchers.forEach((watcher) => watcher.painted(x, y, a));
      } else if (event === "wiped") {
        const rect = { x, y, width: a, height: b };
        wipe(pixels, rect);
        for (let row = y; row < y + b; row++) for (let column = x; column < x + a; column++) latest.set(row * SIDE + column, version);
        stream.watchers.forEach((watcher) => watcher.wiped(rect));
      }
    },
    forget: () => { canvas = null; clearTimeout(gap); gap = undefined; },
  });
  return { stream, now: () => canvas && { ...canvas, pixels: pack(pixels) } };
}
const hub = onePerProcess("gforo.canvas", canvasHub);

export const canvasNow = hub.now;
/** 开始看画布，signal 中止时停下。 */
export const watchCanvas = (watcher: Watcher, signal: AbortSignal) => hub.stream.watch(watcher, signal, watcher.sync);

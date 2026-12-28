import { calm, glow, play } from "@/lib/motion";
import { BRICK_PATH, brickColor, pileOf } from "./pile";

const visible = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)].find((element) => element.offsetParent !== null || element instanceof SVGElement && element.getBoundingClientRect().width > 0) ?? null;

/** 第一块砖飞多久才到，隔多久再飞下一块 */
export const FLIGHT_MS = 950;
const GAP_MS = 70;
const PATIENCE_MS = 4000;

/** 刚刚采纳的是哪一条。砖还在路上时，“被采纳”先不出现，等第一块到了再弹出来。 */
let sent = { commentId: 0, at: 0 };
export const isOnTheWay = (commentId: number) => sent.commentId === commentId && performance.now() - sent.at < PATIENCE_MS;

/** 采纳前先记住砖堆在哪：采纳以后那一块就换了样子。滚到看不见的地方时，从屏幕上边进来。 */
export function pilePlace() {
  const box = visible("[data-bounty-pile]")?.getBoundingClientRect();
  if (!box) return { x: innerWidth / 2, y: -30 };
  const y = box.top + box.height / 2;
  return { x: box.left + box.width / 2, y: Math.min(innerHeight + 30, Math.max(-30, y)) };
}

/** 砖一块一块从砖堆飞到那一层，落进“被采纳”里。 */
export function sendBricks(commentId: number, amount: number, from: { x: number; y: number }) {
  sent = { commentId, at: performance.now() };
  const until = performance.now() + PATIENCE_MS;
  const look = () => {
    const mark = visible(`[data-accepted="${commentId}"]`);
    if (!mark) return performance.now() < until ? void requestAnimationFrame(look) : undefined;
    const floor = mark.closest<HTMLElement>(".floor");
    if (calm()) return glow(floor, 2200);
    const place = mark.getBoundingClientRect();
    if (place.top < 80 || place.bottom > innerHeight - 90) mark.scrollIntoView({ block: "center" });
    fly(mark, from, pileOf(amount));
    setTimeout(() => glow(floor, 2200), FLIGHT_MS);
  };
  look();
}

function fly(mark: HTMLElement, from: { x: number; y: number }, count: number) {
  const box = mark.getBoundingClientRect();
  const [endX, endY] = [box.left + 14, box.top + box.height / 2];
  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText = "position:fixed;inset:0;z-index:70;pointer-events:none;overflow:hidden";
  document.body.append(layer);
  // 弯着飞过去，每块弯得不一样，像一小股水
  const lift = Math.min(150, 50 + Math.abs(endX - from.x) / 3 + Math.abs(endY - from.y) / 6);
  for (let i = 0; i < count; i++) {
    const brick = document.createElement("div");
    brick.style.cssText = "position:absolute;left:-14px;top:-7px;width:28px;height:14px;opacity:0";
    brick.innerHTML = `<svg viewBox="0 0 23 11.5" width="28" height="14"><path d="${BRICK_PATH}" fill="${brickColor(i)}"/></svg>`;
    layer.append(brick);
    const [startX, startY] = [from.x + ((i * 17) % 40) - 20, from.y + ((i * 11) % 22) - 11];
    const bend = lift * (0.7 + ((i * 5) % 4) * 0.2) * (i % 2 ? 1 : -1);
    const [dx, dy] = [endX - startX, endY - startY];
    const long = Math.hypot(dx, dy) || 1;
    const at = (t: number) => { const curve = 4 * t * (1 - t) * bend; return `${startX + dx * t - (dy / long) * curve}px ${startY + dy * t + (dx / long) * curve}px`; };
    const turn = (i % 2 ? 1 : -1) * (160 + (i * 40) % 120);
    brick.animate([
      { translate: at(0), rotate: "0deg", scale: "0.6", opacity: 0 },
      { translate: at(0.08), rotate: `${turn * 0.1}deg`, scale: "1.15", opacity: 1, offset: 0.12 },
      ...[0.25, 0.5, 0.75].map((t) => ({ translate: at(t), rotate: `${turn * t}deg`, scale: "1.1", opacity: 1, offset: 0.12 + t * 0.8 })),
      { translate: at(1), rotate: `${turn}deg`, scale: "0.45", opacity: 0.9 },
    ], { duration: FLIGHT_MS, delay: i * GAP_MS, easing: "cubic-bezier(0.45, 0.05, 0.4, 1)", fill: "backwards" })
      // 每到一块，“被采纳”就鼓一下
      .finished.then(() => play(mark, [{ scale: "1" }, { scale: "1.14 0.9" }, { scale: "1" }], { duration: 220 })).catch(() => {});
  }
  setTimeout(() => layer.remove(), FLIGHT_MS + count * GAP_MS + 300);
}

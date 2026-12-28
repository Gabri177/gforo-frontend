import { play } from "@/lib/motion";

const FLY_MS = 520;

/** 一滴水从点的地方飞到它去的地方，落进去时那边弹一下。看得出刚才点的改了哪里。 */
export function drip(from: Element | null | undefined, to: Element | null | undefined, color: string) {
  if (!from || !to) return;
  const [start, end] = [from.getBoundingClientRect(), to.getBoundingClientRect()];
  const drop = document.createElement("span");
  drop.className = "pebble";
  drop.setAttribute("aria-hidden", "true");
  Object.assign(drop.style, { position: "fixed", left: "0", top: "0", width: "18px", height: "18px", zIndex: "60", pointerEvents: "none", background: color });
  const [x, y, toX, toY] = [start.left + start.width / 2 - 9, start.top + start.height / 2 - 9, end.left + end.width / 2 - 9, end.top + end.height / 2 - 9];
  document.body.append(drop);
  const flight = play(drop, [
    { translate: `${x}px ${y}px`, scale: "0.4", easing: "cubic-bezier(0.2, 0.7, 0.5, 1)" },
    { translate: `${(x + toX) / 2}px ${Math.min(y, toY) - 26}px`, scale: "1.15 0.9", offset: 0.5, easing: "cubic-bezier(0.5, 0, 0.8, 0.5)" },
    { translate: `${toX}px ${toY}px`, scale: "0.7 1.1" },
  ], { duration: FLY_MS });
  if (!flight) return drop.remove();
  // 页面一变，要去的地方可能挪了位置，跟着它走
  const follow = () => {
    if (!drop.isConnected || !to.isConnected) return;
    const now = to.getBoundingClientRect();
    drop.style.left = `${now.left + now.width / 2 - end.left - end.width / 2}px`;
    drop.style.top = `${now.top + now.height / 2 - end.top - end.height / 2}px`;
    requestAnimationFrame(follow);
  };
  requestAnimationFrame(follow);
  const land = () => { drop.remove(); play(to, [{ scale: "1" }, { scale: "1.09 0.9", offset: 0.25 }, { scale: "0.96 1.05", offset: 0.55 }, { scale: "1" }], { duration: 460, easing: "ease-out" }); };
  flight.onfinish = land;
  flight.oncancel = () => drop.remove();
}

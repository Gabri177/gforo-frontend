import { calm, play } from "@/lib/motion";

const visible = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)].find((element) => element.offsetParent !== null || element.getClientRects().length) ?? null;

/** 几块砖从 from 飞到右上角的头像里，那里存着我的砖。到了以后调用 landed。少动时直接算到了。 */
export function flyBricks(from: DOMRect, picture: SVGElement, landed: () => void, count = 5) {
  const target = visible("[data-purse]");
  const to = target?.getBoundingClientRect();
  if (calm() || !to) return landed();
  const [x, y] = [from.left + from.width / 2, from.top + from.height / 2];
  const [dx, dy] = [to.left + to.width / 2 - x, to.top + to.height / 2 - y];
  let left = count;
  for (let index = 0; index < count; index++) {
    const piece = picture.cloneNode(true) as SVGElement;
    piece.setAttribute("class", "");
    Object.assign(piece.style, { position: "fixed", left: `${x - 20}px`, top: `${y - 14}px`, width: "40px", height: "28px", zIndex: "60", pointerEvents: "none" });
    document.body.append(piece);
    const side = (index - (count - 1) / 2) * 26;
    const flight = piece.animate([
      { transform: "scale(0.6)", opacity: 0 },
      { transform: `translate(${side}px, ${-44 - (index % 2) * 18}px) rotate(${side}deg) scale(0.95)`, opacity: 1, offset: 0.28, easing: "cubic-bezier(0.5, 0, 0.8, 0.6)" },
      { transform: `translate(${dx}px, ${dy}px) rotate(${side * 3}deg) scale(0.35)`, opacity: 0.9 },
    ], { duration: 950, delay: index * 75, fill: "both", easing: "ease-out" });
    flight.onfinish = () => {
      piece.remove();
      left -= 1;
      play(target, [{ scale: "1" }, { scale: "1.16 1.1", offset: 0.35 }, { scale: "1" }], { duration: 320 });
      if (left === 0) landed();
    };
  }
}

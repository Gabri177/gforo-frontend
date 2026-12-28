/** 会弹一下再停住，和 globals.css 里的 --spring 一样。 */
const SPRING = "linear(0, 0.036 2%, 0.281 6.7%, 0.723 12.9%, 0.938 16.7%, 1.077 20.4%, 1.149 24.3%, 1.163 27%, 1.129 32.8%, 1.051 39.6%, 0.991 46%, 0.974 53.8%, 0.997 69.8%, 1.004 83.8%, 1)";

/** 系统设了“减少动态效果”。 */
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** 播一次动画。系统要求少动时不播，返回 null。spring 表示停下前弹一下。 */
export function play(element: Element | null | undefined, frames: Keyframe[], { spring = false, ...options }: KeyframeAnimationOptions & { spring?: boolean }) {
  if (!element || calm()) return null;
  if (!spring) return element.animate(frames, options);
  try {
    return element.animate(frames, { ...options, easing: SPRING });
  } catch {
    // 旧浏览器不认识 linear()
    return element.animate(frames, { ...options, easing: "ease-out" });
  }
}

/** 亮一下再淡掉，告诉你刚才动的是这一块。 */
export function glow(element: Element | null | undefined, duration = 1600) {
  const lit = "color-mix(in srgb, var(--signal) 42%, var(--surface))";
  // 卡片的底色画在 --glow 上，别的东西直接用背景
  const name = element?.matches(".panel, .floor") ? "--glow" : "background";
  const fade = (at: string) => [{ [at]: lit }, { [at]: lit, offset: 0.3 }, {}];
  play(element, fade(name), { duration, easing: "ease-out" });
  // 连着下一层的那一截画在下一层身上，要一起亮
  if (element?.parentElement?.matches(".floors")) play(element.nextElementSibling, fade("--joint"), { duration, easing: "ease-out" });
}

/** Next 会把刚离开的页面藏在后台，同一个编号可能不止一处，只要看得见的那个。 */
const visible = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)].find((element) => element.offsetParent !== null) ?? null;

const PATIENCE_MS = 3000;

/** 刚发出去的内容一出现在页面上，就滚过去，让它落进来，看得出发到了哪里。 */
export function welcome(selector: string) {
  const until = performance.now() + PATIENCE_MS;
  const look = () => {
    const element = visible(selector);
    if (!element) return performance.now() < until ? void requestAnimationFrame(look) : undefined;
    element.scrollIntoView({ block: element.offsetHeight > innerHeight / 2 ? "start" : "nearest", behavior: calm() ? "instant" : "smooth" });
    play(element, [{ scale: "0.94 0.8", opacity: 0, transformOrigin: "60px 0" }, { opacity: 1, offset: 0.4 }, { scale: "1", opacity: 1, transformOrigin: "60px 0" }], { duration: 700, spring: true });
    glow(element, 2200);
  };
  look();
}

/** 一排里的一张收走：越来越窄，后面的跟着靠过来。 */
export function drainAside(element: HTMLElement | null) {
  if (!element) return;
  const gap = parseFloat(getComputedStyle(element.parentElement ?? element).columnGap) || 0;
  // 高度定住，不然变窄时里面的字一行行往下折，会把整排撑高
  const size = { minWidth: "0px", flexGrow: "0", flexBasis: `${element.offsetWidth}px`, height: `${element.offsetHeight}px`, overflow: "clip" };
  element.animate([
    { ...size, opacity: 1 },
    { ...size, opacity: 0, offset: 0.4 },
    { ...size, flexBasis: "0px", marginRight: `${-gap}px`, paddingInline: "0px", opacity: 0 },
  ], { duration: calm() ? 0 : 460, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "forwards" });
}

/** 删掉的东西先在原地收拢，不用等服务器。没删成时调用返回的函数，它会回来。 */
export function drain(element: HTMLElement | null) {
  if (!element) return () => {};
  const { height, marginTop } = getComputedStyle(element);
  const options = { duration: calm() ? 0 : 420, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "forwards" as const };
  const leaving = element.animate([
    { height, marginTop, opacity: 1, scale: "1", overflow: "clip" },
    { opacity: 0, scale: "0.9 0.8", offset: 0.5 },
    { height: "0px", marginTop: "0px", paddingBlock: "0px", opacity: 0, scale: "0.9 0.8", overflow: "clip" },
  ], options);
  return () => leaving.cancel();
}

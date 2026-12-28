"use client";

import { useLayoutEffect, useRef, type ComponentProps, type CSSProperties } from "react";
import { calm, play } from "@/lib/motion";
import { cn } from "@/lib/utils";

const ACTIVE = "[aria-current]:not([aria-current='false']),[aria-pressed='true']";
type Box = { x: number; y: number; w: number; h: number };

/** 换页后这一排会重新画，从上一次停的地方接着流。 */
const lastSeen = new Map<string, { box: Box; at: number }>();
const REMEMBER_MS = 2500;

const css = ({ x, y, w, h }: Box) => ({ left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
const same = (a: Box, b: Box) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.w - b.w) + Math.abs(a.h - b.h) < 1;

/** 放不下、要滑着看的时候（横的一行或竖的一列），把选中的那个滑到中间。只动这一条，不带着整页跑。 */
function bringIn(strip: HTMLElement | null, spot: HTMLElement, moving: boolean) {
  if (!strip) return;
  const { overflowX, overflowY } = getComputedStyle(strip);
  const slides = (overflow: string, content: number, room: number) => content > room && /auto|scroll/.test(overflow);
  const [outer, inner] = [strip.getBoundingClientRect(), spot.getBoundingClientRect()];
  const behavior = moving && !calm() ? "smooth" : "instant";
  if (slides(overflowX, strip.scrollWidth, strip.clientWidth) && (inner.left < outer.left + 24 || inner.right > outer.right - 24)) strip.scrollBy({ left: inner.left + inner.width / 2 - outer.left - outer.width / 2, behavior });
  if (slides(overflowY, strip.scrollHeight, strip.clientHeight) && (inner.top < outer.top + 24 || inner.bottom > outer.bottom - 40)) strip.scrollBy({ top: inner.top + inner.height / 2 - outer.top - outer.height / 2, behavior });
}

type Props = ComponentProps<"div"> & { /** 同一个 id 的换页后接着流 */ id: string; /** 水的颜色 */ color?: string };

/**
 * 一排可以选的东西，选中的那个底下有一滴水。换一个选时，水先拉长到那边，再收拢，后面跟着一小滴。
 * 哪个选中了看 aria-current 或 aria-pressed；里面有 data-spot 的，水只垫在那一块底下。
 * 脚本还没加载完时，选中的样子由各自的类名负责。
 */
export function Flow({ id, color = "var(--surface)", className, children, ...props }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const update = useRef(() => {});
  useLayoutEffect(() => {
    const host = root.current;
    const [lead, tail] = host?.querySelectorAll<HTMLElement>(":scope > .flow-layer > *") ?? [];
    if (!host || !lead || !tail) return;
    let shown: Box | null = null;
    const move = (from: Box, to: Box) => {
      const [left, top] = [Math.min(from.x, to.x), Math.min(from.y, to.y)];
      const stretched = { x: left, y: top, w: Math.max(from.x + from.w, to.x + to.w) - left, h: Math.max(from.y + from.h, to.y + to.h) - top };
      const across = Math.abs(to.x - from.x) >= Math.abs(to.y - from.y);
      // 拉长时变细，像一股水
      const thin = across ? { ...stretched, y: top + stretched.h * 0.14, h: stretched.h * 0.72 } : { ...stretched, x: left + stretched.w * 0.14, w: stretched.w * 0.72 };
      const diagonal = Math.abs(to.x - from.x) > from.w && Math.abs(to.y - from.y) > from.h / 2;
      play(lead, diagonal ? [css(from), css(to)] : [css(from), { ...css(thin), offset: 0.38, easing: "cubic-bezier(0.2, 0.9, 0.3, 1.25)" }, css(to)], { duration: 480, easing: "cubic-bezier(0.4, 0, 0.3, 1)" });
      const size = Math.min(from.h, from.w) * 0.42;
      const drop = (box: Box, scale: number) => ({ ...css({ x: box.x + (box.w - size) / 2, y: box.y + (box.h - size) / 2, w: size, h: size }), scale: String(scale) });
      play(tail, [drop(from, 1), drop(to, 0.4)], { duration: 560, easing: "cubic-bezier(0.5, 0, 0.2, 1)" });
    };
    update.current = () => {
      const active = host.querySelector<HTMLElement>(ACTIVE);
      const spot = active?.querySelector<HTMLElement>("[data-spot]") ?? active;
      if (!spot || spot.offsetParent === null) {
        shown = null;
        return host.removeAttribute("data-flow");
      }
      // 不用 getBoundingClientRect：小窗弹出来的动画还没停时，量到的是缩小的
      const box = { x: 0, y: 0, w: spot.offsetWidth, h: spot.offsetHeight };
      for (let node: HTMLElement | null = spot; node && node !== host; node = node.offsetParent as HTMLElement | null) {
        box.x += node.offsetLeft;
        box.y += node.offsetTop;
      }
      const before = lastSeen.get(id);
      const from = shown ?? (before && performance.now() - before.at < REMEMBER_MS ? before.box : null);
      if (shown && same(shown, box)) return;
      Object.assign(lead.style, css(box));
      host.dataset.flow = "";
      if (from && !same(from, box)) move(from, box);
      bringIn(host.parentElement, spot, shown !== null);
      shown = box;
      lastSeen.set(id, { box, at: performance.now() });
    };
    update.current();
    const watch = new MutationObserver(() => update.current());
    watch.observe(host, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-current", "aria-pressed"] });
    const resize = new ResizeObserver(() => { if (shown) { shown = null; lastSeen.delete(id); } update.current(); });
    resize.observe(host);
    // 离开这一页时记下时间，下一页接着流
    return () => { watch.disconnect(); resize.disconnect(); if (shown) lastSeen.set(id, { box: shown, at: performance.now() }); };
  }, [id]);
  return (
    <div ref={root} className={cn("flow", className)} style={{ "--flow-color": color } as CSSProperties} {...props}>
      <span aria-hidden className="flow-layer"><span className="rounded-drop" /><span className="pebble" /></span>
      {children}
    </div>
  );
}

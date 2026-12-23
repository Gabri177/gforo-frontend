"use client";

import { useEffect } from "react";
import { play } from "@/lib/motion";

const PRESSABLE = "button,a[href],[role='menuitem'],label:has(input[type='radio'])";
/** 手指按下后等一下，确定不是在滑动页面。 */
const TOUCH_WAIT_MS = 50;
const SLIDE_PX = 8;

/** 按下去时该动的是哪一块。整张卡片都能点的，动整张卡片；正文里的文字链接不动。 */
function surfaceOf(target: EventTarget | null): HTMLElement | null {
  const hit = target instanceof Element ? target.closest<HTMLElement>(PRESSABLE) : null;
  if (!hit || hit.matches(":disabled,[data-quiet]")) return null;
  if (hit.classList.contains("cover")) return hit.closest<HTMLElement>(".panel");
  return getComputedStyle(hit).display === "inline" ? null : hit;
}

/**
 * 所有能点的东西共用的手感：按下去陷一点，水从按的地方漫开；松手弹回来。
 * 水画在单独的一层，不改动按钮本身，用完就拿掉。点开了卡片时，水留在卡片底下。
 */
export function PressFeedback() {
  useEffect(() => {
    let release = () => {};
    let timer = 0;
    let start = { x: 0, y: 0 };

    const press = (surface: HTMLElement, x: number, y: number) => {
      const box = surface.getBoundingClientRect();
      const style = getComputedStyle(surface);
      const { color, borderRadius } = style;
      const depth = 1 - Math.min(0.07, 7 / Math.max(box.width, 1));
      const sink = play(surface, [{ scale: "1" }, { scale: String(depth) }], { duration: 110, easing: "ease-out", fill: "forwards" });
      if (!sink) return;
      const layer = document.createElement("div");
      layer.setAttribute("aria-hidden", "true");
      Object.assign(layer.style, { position: "fixed", zIndex: surface.closest("[role$='dialog']") ? "70" : "45", pointerEvents: "none", overflow: "hidden", left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`, borderRadius });
      // 水只在这一块的边以内漫开，边是弯的就跟着弯
      const edge = surface.classList.contains("wash") ? "::after" : surface.classList.contains("rim") ? "::before" : undefined;
      const cut = getComputedStyle(surface, edge);
      layer.style.clipPath = cut.clipPath;
      for (const name of ["mask-image", "mask-size", "mask-repeat"]) layer.style.setProperty(name, cut.getPropertyValue(name));
      const water = document.createElement("div");
      const reach = Math.hypot(Math.max(x - box.left, box.right - x), Math.max(y - box.top, box.bottom - y)) * 2.1;
      Object.assign(water.style, { position: "absolute", left: `${x - box.left - reach / 2}px`, top: `${y - box.top - reach / 2}px`, width: `${reach}px`, height: `${reach}px`, background: color, opacity: "0.1", borderRadius: "46% 54% 52% 48% / 53% 47% 55% 45%" });
      layer.append(water);
      document.body.append(layer);
      const spread = play(water, [{ scale: "0", rotate: "0deg" }, { scale: "1", rotate: "50deg" }], { duration: 420, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)", fill: "forwards" });
      const clear = () => layer.remove();
      // 按钮不见了或者挪了地方，水不能还留在原处
      const follow = () => {
        if (!layer.isConnected) return;
        const now = surface.getBoundingClientRect();
        const moved = Math.abs(now.left + now.width / 2 - box.left - box.width / 2) + Math.abs(now.top + now.height / 2 - box.top - box.height / 2) > 3;
        if (moved || !surface.isConnected || surface.closest("[data-state='closed'][role]")) clear();
        else requestAnimationFrame(follow);
      };
      requestAnimationFrame(follow);
      release = () => {
        release = () => {};
        play(surface, [{ scale: String(depth) }, { scale: "1" }], { duration: 520, spring: true });
        sink.cancel();
        const fade = () => { const done = play(water, [{ opacity: 0.1 }, { opacity: 0 }], { duration: 240, fill: "forwards" }); if (done) done.onfinish = clear; else clear(); };
        if (spread) spread.finished.then(fade, clear); else clear();
      };
    };
    const cancel = () => { clearTimeout(timer); timer = 0; release(); };
    const onDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      cancel();
      const surface = surfaceOf(event.target);
      if (!surface) return;
      start = { x: event.clientX, y: event.clientY };
      if (event.pointerType === "mouse") press(surface, start.x, start.y);
      else timer = window.setTimeout(() => { timer = 0; press(surface, start.x, start.y); }, TOUCH_WAIT_MS);
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" && Math.hypot(event.clientX - start.x, event.clientY - start.y) > SLIDE_PX) cancel();
    };
    const onUp = () => release();
    // 点得很快时，手指离开得比上面等的还早；用键盘按的没有按下的位置。这两种都补一下
    const onClick = (event: MouseEvent) => {
      const quick = timer;
      clearTimeout(timer);
      timer = 0;
      if (event.detail !== 0 && !quick) return;
      const surface = surfaceOf(event.target);
      if (!surface?.isConnected) return;
      const box = surface.getBoundingClientRect();
      press(surface, event.detail ? start.x : box.left + box.width / 2, event.detail ? start.y : box.top + box.height / 2);
      setTimeout(() => release(), 90);
    };
    const events = [["pointerdown", onDown], ["pointermove", onMove], ["pointerup", onUp], ["pointercancel", cancel], ["click", onClick]] as const;
    events.forEach(([name, run]) => document.addEventListener(name, run as EventListener, { capture: true, passive: true }));
    return () => { cancel(); events.forEach(([name, run]) => document.removeEventListener(name, run as EventListener, { capture: true })); };
  }, []);
  return null;
}

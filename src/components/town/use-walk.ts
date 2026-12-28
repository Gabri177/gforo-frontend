"use client";

import { useEffect, useRef, type PointerEvent, type RefObject } from "react";
import { calm } from "@/lib/motion";

/** 移动不到这么远的，算点了一下，不算拖 */
const SLACK = 6;

/**
 * 用鼠标抓住往两边拖，松手后还会滑一小段。手指和触控板用浏览器自己的滑动，不插手。
 * 拖过以后的那一下点击不算数，不然一松手就点开了一栋房子。
 */
export function useWalk(scroller: RefObject<HTMLElement | null>) {
  const drag = useRef<{ x: number; left: number; speed: number; at: number; moved: boolean } | null>(null);
  const glide = useRef(0);
  const dragged = useRef(false);
  useEffect(() => () => cancelAnimationFrame(glide.current), []);
  return {
    onPointerDown(event: PointerEvent) {
      cancelAnimationFrame(glide.current);
      dragged.current = false;
      if (event.pointerType === "mouse" && event.button === 0 && scroller.current) drag.current = { x: event.clientX, left: scroller.current.scrollLeft, speed: 0, at: event.timeStamp, moved: false };
    },
    onPointerMove(event: PointerEvent) {
      const [held, element] = [drag.current, scroller.current];
      if (!held || !element) return;
      if (!(event.buttons & 1)) { drag.current = null; return; }
      const next = held.left - (event.clientX - held.x);
      if (!held.moved && Math.abs(next - held.left) < SLACK) return;
      if (!held.moved) { held.moved = dragged.current = true; element.setPointerCapture(event.pointerId); element.dataset.held = ""; }
      const time = Math.max(1, event.timeStamp - held.at);
      held.speed = held.speed * 0.6 + ((next - element.scrollLeft) / time) * 0.4;
      held.at = event.timeStamp;
      element.scrollLeft = next;
    },
    onPointerUp(event: PointerEvent) {
      const [held, element] = [drag.current, scroller.current];
      drag.current = null;
      if (!held?.moved || !element) return;
      delete element.dataset.held;
      let speed = event.timeStamp - held.at > 60 || calm() ? 0 : held.speed * 16;
      const slide = () => {
        if (Math.abs(speed) < 0.4) return;
        element.scrollLeft += speed;
        speed *= 0.94;
        glide.current = requestAnimationFrame(slide);
      };
      slide();
    },
    onClickCapture(event: { preventDefault: () => void; stopPropagation: () => void }) {
      if (dragged.current) { event.preventDefault(); event.stopPropagation(); dragged.current = false; }
    },
  };
}

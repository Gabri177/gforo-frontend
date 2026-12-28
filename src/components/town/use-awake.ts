"use client";

import { useEffect, useState, type RefObject } from "react";

/** 在屏幕里、标签页也开着，才需要动。滚走了就停，不费电。 */
export function useAwake(element: RefObject<HTMLElement | null>): boolean {
  const [awake, setAwake] = useState(false);
  useEffect(() => {
    if (!element.current) return;
    let near = false;
    const check = () => setAwake(near && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => { near = entry.isIntersecting; check(); });
    observer.observe(element.current);
    document.addEventListener("visibilitychange", check);
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange", check); };
  }, [element]);
  return awake;
}

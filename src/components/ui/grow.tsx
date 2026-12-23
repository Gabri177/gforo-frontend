"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

/** 里面变高变矮时，高度慢慢跟过去，卡片不会突然长一截。里面只放一个元素。 */
export function Grow({ children }: { children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const outer = frame.current;
    const inner = outer?.firstElementChild;
    if (!outer || !(inner instanceof HTMLElement)) return;
    const fit = () => { outer.style.height = `${inner.offsetHeight}px`; };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(inner);
    return () => observer.disconnect();
  }, []);
  return <div ref={frame} className="grow-frame">{children}</div>;
}

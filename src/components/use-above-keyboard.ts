"use client";

import { useEffect, useRef } from "react";

/** iPhone 弹出键盘时不会缩小页面，要自己把输入框抬到键盘上面。 */
export function useAboveKeyboard(active: boolean) {
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!active || !viewport) return;
    const lift = () => {
      const hidden = window.innerHeight - viewport.height - viewport.offsetTop;
      if (form.current) form.current.style.paddingBottom = hidden > 80 ? `${hidden + 12}px` : "";
    };
    viewport.addEventListener("resize", lift);
    viewport.addEventListener("scroll", lift);
    return () => {
      viewport.removeEventListener("resize", lift);
      viewport.removeEventListener("scroll", lift);
    };
  }, [active]);
  return form;
}

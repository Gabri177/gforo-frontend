"use client";

import { useEffect, useRef } from "react";

/** 顶栏这么高，电脑上底部的回复条这么高。手机上写的时候回复条会藏起来，见 globals.css 的 .dock */
const HEADER = 72;
const DOCK = 92;
const DESKTOP = 768;
const GAP = 12;
/** 键盘弹出来、光标换到另一格以后，Safari 会自己挪一下页面。等它挪完再补差的那一点，不然两边一起滚会滚过头 */
const SETTLE_MS = 300;

/**
 * 夹在页面中间的输入框：打开时、里面的列表出来时、手机键盘弹出来时，都不会被顶栏、回复条或键盘挡住。
 * iPhone 的键盘不会缩小页面，只会缩小 visualViewport，所以要自己滚。用户自己滚走时不管。
 * 看得见的那一截从哪里开始，要用 pageTop - scrollY 算：Safari 里是 0，Chrome 里是 offsetTop。
 */
export function useKeepInView<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    const view = window.visualViewport;
    const reveal = () => {
      const active = document.activeElement;
      if (!active || !box.contains(active)) return;
      const [offset, height] = view ? [view.pageTop - window.scrollY, view.height] : [0, window.innerHeight];
      const top = Math.max(offset, HEADER) + GAP;
      const bottom = Math.min(offset + height, window.innerHeight - (window.innerWidth < DESKTOP ? 0 : DOCK)) - GAP;
      /** 要滚多少，这一块才全在里面。放不下时先保证看得见开头 */
      const need = (from: number, to: number) => to > bottom ? Math.min(to - bottom, from - top) : from < top && to - from <= bottom - top ? from - top : 0;
      const whole = box.getBoundingClientRect();
      let by = need(whole.top, whole.bottom);
      if (whole.height > bottom - top) {
        // 整个放不下：顶到最上面，能看见的最多；正在写的那一格始终看得见
        const cell = active.getBoundingClientRect();
        by = Math.max(whole.top - top, 0);
        by += need(cell.top - by, cell.bottom - by);
      }
      if (Math.abs(by) > 1) window.scrollBy({ top: by, behavior: "instant" });
    };
    const watch = new ResizeObserver(reveal);
    watch.observe(box);
    let timer = 0;
    const settle = () => { clearTimeout(timer); timer = window.setTimeout(reveal, SETTLE_MS); };
    view?.addEventListener("resize", settle);
    box.addEventListener("focusin", settle);
    return () => {
      watch.disconnect();
      clearTimeout(timer);
      view?.removeEventListener("resize", settle);
      box.removeEventListener("focusin", settle);
    };
  }, []);
  return ref;
}

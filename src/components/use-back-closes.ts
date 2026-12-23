"use client";

import { useEffect, useRef } from "react";

/** 现在开着的几层，最上面的在最后。 */
const layers: { close: () => void }[] = [];
/** 自己退回去的那几次，不算用户按的返回。 */
let own = 0;
let listening = false;
/** 刚关掉的层留下的那一步历史，马上就退。这时又开了新的一层，就直接接着用：一边退一边记会多退一页。 */
const spare: { href: string; timer: number }[] = [];

function giveBack(href: string) {
  const step = { href, timer: 0 };
  step.timer = window.setTimeout(() => {
    spare.splice(spare.indexOf(step), 1);
    // 这时已经换到别的页面，就不用退
    if (location.href !== href) return;
    own++;
    history.back();
  });
  spare.push(step);
}

function takeOver(href: string) {
  const step = spare.at(-1);
  if (step?.href !== href) return false;
  clearTimeout(step.timer);
  spare.pop();
  return true;
}

function onPop() {
  if (own > 0) own--;
  else layers.pop()?.close();
}

/** 手机上按返回键、从屏幕边上往回划时，先收起打开的卡片，不离开这一页。 */
export function useBackCloses(open: boolean, close: () => void) {
  const latest = useRef(close);
  useEffect(() => { latest.current = close; });
  useEffect(() => {
    if (!open) return;
    if (!listening) { listening = true; addEventListener("popstate", onPop); }
    const layer = { close: () => latest.current() };
    const here = location.href;
    layers.push(layer);
    // 带上 Next 自己的记录，它才不会当成换页
    if (!takeOver(here)) history.pushState(history.state, "", here);
    return () => {
      const at = layers.indexOf(layer);
      if (at < 0) return;
      layers.splice(at, 1);
      // 是换到别的页面才关的，就不用退
      if (location.href !== here) return;
      giveBack(here);
    };
  }, [open]);
}

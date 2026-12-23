"use client";

import { useEffect, useSyncExternalStore } from "react";

/** 正在去下一页的链接有几个。大多数页面点下去马上就到，超过这么久还没到才提示。 */
const LATE_MS = 140;
let count = 0;
let late = false;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const tell = (next: boolean) => { if (late !== next) { late = next; listeners.forEach((listener) => listener()); } };

function change(by: 1 | -1) {
  count += by;
  clearTimeout(timer);
  if (count > 0) timer = setTimeout(() => tell(true), LATE_MS);
  else tell(false);
}

/** pending 时，顶部有水流过去。 */
export function useGoing(pending: boolean) {
  useEffect(() => {
    if (!pending) return;
    change(1);
    return () => change(-1);
  }, [pending]);
}

const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export const useLate = () => useSyncExternalStore(subscribe, () => late, () => false);

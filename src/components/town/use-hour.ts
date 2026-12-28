"use client";

import { useSyncExternalStore } from "react";
import { hourOf, type Hour } from "@/lib/town/hour";

const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;

/** 打开着跨过傍晚时，天色也要跟着变。样式看的是最外面的 data-hour，一开始是 HOUR_SCRIPT 写的。 */
function look() {
  const hour = hourOf(new Date());
  if (document.documentElement.dataset.hour === hour) return;
  document.documentElement.dataset.hour = hour;
  listeners.forEach((tell) => tell());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  timer ??= setInterval(look, 60_000);
  look();
  return () => {
    listeners.delete(listener);
    if (!listeners.size) { clearInterval(timer); timer = undefined; }
  };
}

/** 看的人那里现在是早上、白天、傍晚还是晚上。服务器不知道，先当作白天。 */
export const useHour = (): Hour => useSyncExternalStore(subscribe, () => (document.documentElement.dataset.hour as Hour | undefined) ?? "day", () => "day");

"use client";

import { useRef, useTransition } from "react";

/**
 * 上一次提交没结束前不再提交，连按快捷键也只发一次。
 * start 里放点下去马上要变的样子；写在 task 里的话，React 要等整件事做完才显示。
 */
export function useSubmit(): [pending: boolean, submit: (task: () => Promise<void>, start?: () => void) => void] {
  const [pending, startTransition] = useTransition();
  const busy = useRef(false);
  const submit = (task: () => Promise<void>, start?: () => void) => {
    if (busy.current) return;
    busy.current = true;
    start?.();
    startTransition(async () => {
      try {
        await task();
      } finally {
        busy.current = false;
      }
    });
  };
  return [pending, submit];
}

"use client";

import { useEffect, useEffectEvent } from "react";
import { onIntent, takeIntent } from "@/lib/intent";

/**
 * 登录前点过这件事的话，登录后接着做。enabled 为 false 表示现在还不能做。
 * 在原地登录时，页面可能比“记下来”先变成登录后的样子，也可能后变，所以两头都看。
 */
export function useIntent(action: string, enabled: boolean, run: () => void) {
  const resume = useEffectEvent(() => { if (enabled && takeIntent(action)) run(); });
  useEffect(() => {
    const timer = setTimeout(resume);
    const stop = onIntent(() => resume());
    return () => { clearTimeout(timer); stop(); };
  }, [enabled]);
}

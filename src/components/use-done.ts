"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const SHOWN_MS = 2200;

/** “做成了”的样子留一会儿再变回去。 */
export function useDone(): [done: boolean, flash: () => void] {
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const flash = useCallback(() => {
    clearTimeout(timer.current);
    setDone(true);
    timer.current = setTimeout(() => setDone(false), SHOWN_MS);
  }, []);
  return [done, flash];
}

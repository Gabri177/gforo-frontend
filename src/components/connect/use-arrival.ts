"use client";

import { useEffect, useEffectEvent, useState } from "react";
import type { Arrival } from "@/lib/connect";

const EVERY_MS = 3000;
/** 开着页面没人管，这么久以后不再问；回到这一页、动一动，又接着问 */
const PATIENCE_MS = 15 * 60_000;

/** 人还在这一页的时候，自己留意有没有新连上的。since 是从什么时候算起，enabled 为 false 时不看。 */
export function useArrival(since: number, enabled: boolean): Arrival | null {
  const [found, setFound] = useState<Arrival | null>(null);
  const fresh = found && Date.parse(found.approveTime) > since ? found : null;
  const look = useEffectEvent(async (signal: AbortSignal) => {
    const response = await fetch("/connect/now", { cache: "no-store", signal }).catch(() => null);
    const latest = response?.ok ? ((await response.json().catch(() => null)) as Arrival | null) : null;
    if (latest && !signal.aborted && Date.parse(latest.approveTime) > since) setFound(latest);
  });
  useEffect(() => {
    if (!enabled || fresh) return;
    const stop = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let until = Date.now() + PATIENCE_MS;
    const ask = async () => {
      clearTimeout(timer);
      if (document.hidden || Date.now() > until) return;
      await look(stop.signal);
      if (!stop.signal.aborted) { clearTimeout(timer); timer = setTimeout(ask, EVERY_MS); }
    };
    const awake = () => { until = Date.now() + PATIENCE_MS; if (!document.hidden) void ask(); };
    timer = setTimeout(ask, EVERY_MS);
    // 点完“连上”回到这一页，马上就看
    document.addEventListener("visibilitychange", awake);
    window.addEventListener("focus", awake);
    return () => { stop.abort(); clearTimeout(timer); document.removeEventListener("visibilitychange", awake); window.removeEventListener("focus", awake); };
  }, [enabled, fresh]);
  return fresh;
}

"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useDictionary } from "@/lib/i18n/client";

/** 过这么久再试一次，越等越久，最后每半分钟一次 */
const WAITS = [1500, 3000, 6000, 12_000, 30_000];

/** 有登录凭证、但连不上后端时，放在头像的位置：不说人家没登录，自己接着试，连上了就换成头像。 */
export function Reconnecting({ tab = false }: { /** 手机底部的一格 */ tab?: boolean }) {
  const t = useDictionary();
  const router = useRouter();
  useEffect(() => {
    if (tab) return;
    let round = 0, timer = 0;
    const next = () => { timer = window.setTimeout(() => { router.refresh(); next(); }, WAITS[Math.min(round++, WAITS.length - 1)]); };
    next();
    return () => window.clearTimeout(timer);
  }, [router, tab]);
  const drops = <span aria-hidden className="reconnecting"><i /><i /><i /></span>;
  if (tab) return <span className="flex flex-col items-center justify-center gap-1 text-muted">{drops}<span className="text-[11px] leading-none font-medium">{t.nav.reconnectingShort}</span></span>;
  return <span role="status" className="flex h-10 items-center gap-2 px-2 text-sm text-muted">{drops}<span className="max-md:sr-only">{t.nav.reconnecting}</span></span>;
}

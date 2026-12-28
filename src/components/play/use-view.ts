"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useActionError } from "@/components/use-action-error";
import { useSubmit } from "@/components/use-submit";
import type { ActionResult } from "@/lib/actions/run";
import { attempt } from "@/lib/attempt";

/** 页面上看到的已经过时了：这一轮结束了、这一队坐满了、那一段不在了 */
const STALE = new Set([70067, 70122, 70123, 70124, 70125, 70128, 70129, 70130, 70131]);

/**
 * 玩法那一块现在的样子。点了以后先用服务器返回的，等页面刷新过来再换成页面的。
 * guess 是猜它会变成什么样，先画出来，不用等；没做成就变回去。
 */
export function useView<V>(fromServer: V) {
  const router = useRouter();
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const [fresh, setFresh] = useState<{ after: V; view: V } | null>(null);
  const view = fresh?.after === fromServer ? fresh.view : fromServer;
  const act = (call: () => Promise<ActionResult<V>>, { guess, then, failed }: { guess?: V; then?: (view: V) => void; failed?: () => void } = {}) => run(async () => {
    const result = await attempt(call());
    if (result.ok) {
      setFresh({ after: fromServer, view: result.data });
      return then?.(result.data);
    }
    setFresh(null);
    failed?.();
    if (STALE.has(result.code)) router.refresh();
    showError(result, () => act(call, { guess, then, failed }));
  }, guess && (() => setFresh({ after: fromServer, view: guess })));
  return { view, pending, act };
}

const SOON_MS = 12 * 3600_000, COUNTING_MS = 8000;

/** 开着页面等到了时间，自己换成新的样子，不用手动刷新。counting 是到了时间、后端正在算。 */
export function useRefreshAt(time: string | null, counting: boolean) {
  const router = useRouter();
  useEffect(() => {
    if (counting) {
      const timer = setInterval(() => router.refresh(), COUNTING_MS);
      return () => clearInterval(timer);
    }
    const wait = time ? Date.parse(time) - Date.now() : Infinity;
    if (!(wait < SOON_MS)) return;
    const timer = setTimeout(() => router.refresh(), Math.max(0, wait) + 1000);
    return () => clearTimeout(timer);
  }, [time, counting, router]);
}

"use client";

import { useState } from "react";
import { useActionError } from "@/components/use-action-error";
import { useSubmit } from "@/components/use-submit";
import { takeSide } from "@/lib/actions/debate";
import { attempt } from "@/lib/attempt";
import type { DebateView, Side } from "@/lib/debate";

/** 选边和换边。选完先用返回的结果，等页面刷新过来再换成新的。帖子里和回复框上面都用它。 */
export function useSide(postId: number, fromServer: DebateView) {
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const [fresh, setFresh] = useState<{ after: DebateView; view: DebateView } | null>(null);
  const [picking, setPicking] = useState<Side | null>(null);
  const view = fresh?.after === fromServer ? fresh.view : fromServer;
  const take = (side: Side, done?: () => void) => run(async () => {
    const result = await attempt(takeSide(postId, side));
    setPicking(null);
    done?.();
    if (!result.ok) return showError(result, () => take(side));
    setFresh({ after: fromServer, view: result.data });
  }, () => setPicking(side));
  return { view, take, pending, picking: pending ? picking : null };
}

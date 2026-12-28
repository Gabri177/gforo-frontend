"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { BrickIcon } from "@/components/brick/brick-icon";
import { actionStyles } from "@/components/post/like-button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useActionError } from "@/components/use-action-error";
import { useSubmit } from "@/components/use-submit";
import { acceptAnswer } from "@/lib/actions/bounty";
import { attempt } from "@/lib/attempt";
import { useLang } from "@/lib/i18n/client";
import { bountyWords } from "@/lib/i18n/features/bounty";
import { play } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { Tick } from "./check";
import { FLIGHT_MS, isOnTheWay, pilePlace, sendBricks } from "./fly";

/** 每条别人的回答下面都有，只有楼主看得到。给出去就收不回，所以先问一句。 */
export function AcceptButton({ postId, commentId, name, amount }: { postId: number; commentId: number; name: string; amount: number }) {
  const w = bountyWords[useLang()];
  const showError = useActionError();
  const [open, setOpen] = useState(false);
  const [pending, run] = useSubmit();
  const give = () => run(async () => {
    const from = pilePlace();
    const result = await attempt(acceptAnswer(postId, commentId));
    setOpen(false);
    if (!result.ok) return showError(result, give);
    sendBricks(commentId, amount, from);
    toast.success(w.accepted(name, amount));
  });
  return (
    <>
      <button type="button" data-accept onClick={() => setOpen(true)} aria-haspopup="dialog" className={cn(actionStyles, "text-ok hover:bg-ok/12 hover:text-ok")}><Tick className="size-[18px]" />{w.accept}</button>
      <ConfirmDialog open={open} onOpenChange={setOpen} tone="signal" icon={BrickIcon} title={w.acceptTitle(name, amount)} body={w.acceptBody} action={w.acceptAction} pending={pending} onConfirm={give} />
    </>
  );
}

/** 一直留在那一层上的“被采纳”。刚采纳时，等第一块砖到了才弹出来。 */
export function AcceptedMark({ commentId, amount, picked }: { commentId: number; amount: number; picked: boolean }) {
  const w = bountyWords[useLang()];
  const mark = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (isOnTheWay(commentId)) play(mark.current, [{ opacity: 0, scale: "0.3" }, { opacity: 1, offset: 0.3 }, { opacity: 1, scale: "1" }], { duration: 600, delay: FLIGHT_MS - 40, fill: "backwards", spring: true });
  }, [commentId]);
  return (
    <span ref={mark} data-accepted={commentId} title={w.won(amount)} className="inline-flex shrink-0 items-center gap-1 rounded-drop bg-ok/14 px-2.5 py-0.5 text-xs font-bold text-ok">
      <Tick className="size-3.5" />
      {picked ? w.mark : w.markLiked}<span className="flex items-center gap-0.5 tabular-nums">+{amount}<BrickIcon className="size-3.5" /></span>
    </span>
  );
}

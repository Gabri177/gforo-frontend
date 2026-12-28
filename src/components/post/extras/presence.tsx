"use client";

import { useEffect } from "react";
import { Rolling } from "@/components/ui/rolling";
import { useLang } from "@/lib/i18n/client";
import { eggsWords } from "@/lib/i18n/features/eggs";
import { cn } from "@/lib/utils";
import { sayTyping, usePostLive } from "./post-live";

/** 回复框的编号都是这样开头的，改自己写过的（edit-）不算正在写回复 */
const REPLY_BOX = 'textarea[id^="reply"]';
const isReplyBox = ({ target }: Event) => target instanceof HTMLTextAreaElement && target.matches(REPLY_BOX);

type Props = { postId: number; signedIn: boolean };

/** 现在有几个人在看这个帖子，有没有人正在写回复。没登录的也算在里面，从来不说是谁。只有自己时不显示。 */
export function Presence({ postId, signedIn }: Props) {
  const w = eggsWords[useLang()];
  const { around } = usePostLive(postId);

  useEffect(() => {
    if (!signedIn) return;
    const writing = (event: Event) => { if (isReplyBox(event)) sayTyping(postId); };
    const stopped = (event: Event) => { if (isReplyBox(event)) sayTyping(postId, true); };
    document.addEventListener("input", writing);
    document.addEventListener("focusout", stopped);
    return () => {
      document.removeEventListener("input", writing);
      document.removeEventListener("focusout", stopped);
      sayTyping(postId, true);
    };
  }, [postId, signedIn]);

  if (!around || (around.watching < 2 && !around.typing)) return null;
  const { watching, typing } = around;
  return (
    <p className="here-now pop mr-auto flex min-w-0 items-center gap-2 text-sm text-muted">
      <span className={cn("flex min-w-0 items-center gap-2", typing && "max-sm:hidden")}>
        <span aria-hidden className="eye-drop" />
        <Rolling value={watching}>{w.watching(watching)}</Rolling>
      </span>
      {typing && <span className="flex min-w-0 items-center gap-1.5 text-link"><span aria-hidden className="ink-drops"><span /><span /><span /></span><span className="truncate">{w.typing}</span></span>}
    </p>
  );
}

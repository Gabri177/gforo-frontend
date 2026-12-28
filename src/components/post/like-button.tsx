"use client";

import { Heart } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Splash } from "@/components/ui/liquid";
import { Rolling } from "@/components/ui/rolling";
import { useActionError } from "@/components/use-action-error";
import { useIntent } from "@/components/use-intent";
import { toggleLike } from "@/lib/actions/forum";
import { attempt } from "@/lib/attempt";
import { useDictionary } from "@/lib/i18n/client";
import { rememberIntent } from "@/lib/intent";
import { switchLike, useLiked } from "@/lib/likes";
import { cn } from "@/lib/utils";

export const actionStyles =
  "inline-flex h-9 items-center gap-1.5 rounded-drop px-3 text-sm font-semibold text-muted transition-colors max-sm:px-2.5 hover:bg-raised hover:text-ink disabled:opacity-60";

type Props = { kind: "post" | "comment"; id: number; liked: boolean; count: number; loginHref: string | null; allowed: boolean };

export function LikeButton({ kind, id, liked, count, loginHref, allowed }: Props) {
  const t = useDictionary();
  const showError = useActionError();
  const intent = `like-${kind}-${id}`;
  const shown = useLiked(intent, liked);
  // 只有在这里点的才溅水花，页面刚打开、别处点的都不溅
  const [splashes, setSplashes] = useState(0);
  const total = Math.max(0, count + (shown === liked ? 0 : shown ? 1 : -1));
  const toggle = () => {
    if (!shown) setSplashes((times) => times + 1);
    return switchLike(intent, shown, async () => {
      const result = await attempt(toggleLike(kind, id));
      if (!result.ok) showError(result, () => void toggle());
      return result.ok;
    });
  };

  // 没登录时点的赞，登录回来后补上
  useIntent(intent, !loginHref && allowed, () => { if (!shown) void toggle(); });

  if (loginHref) {
    return <Link href={loginHref} data-ask="like" data-intent={intent} onClick={() => rememberIntent(intent)} className={actionStyles} aria-label={`${t.thread.like} (${count})`}><Heart className="size-4" aria-hidden /><span className="tabular-nums">{count}</span></Link>;
  }
  const lively = shown && splashes > 0;
  return (
    <button type="button" onClick={toggle} disabled={!allowed} aria-pressed={shown} aria-label={`${shown ? t.thread.unlike : t.thread.like} (${total})`}
      className={cn(actionStyles, shown && "text-danger hover:text-danger")}>
      <span key={splashes} aria-hidden className={cn("relative grid size-4.5 place-items-center", lively && "plump")}>
        <Heart className="size-4.5" />
        {shown && <Heart className={cn("absolute inset-0 size-4.5 fill-current", lively && "pour-in")} />}
        {lively && <Splash />}
      </span>
      <Rolling value={total} />
    </button>
  );
}

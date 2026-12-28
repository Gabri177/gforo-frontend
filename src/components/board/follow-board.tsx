"use client";

import { Check, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { buttonStyles } from "@/components/ui/button";
import { Splash } from "@/components/ui/liquid";
import { useActionError } from "@/components/use-action-error";
import { useIntent } from "@/components/use-intent";
import { setBoardFollow } from "@/lib/actions/social";
import { attempt } from "@/lib/attempt";
import { useLang } from "@/lib/i18n/client";
import { readingWords } from "@/lib/i18n/features/reading";
import { rememberIntent } from "@/lib/intent";
import { switchLike, useLiked } from "@/lib/likes";
import { cn, compactNumber } from "@/lib/utils";

/** 关注板块，新帖会进首页的“关注”。人数跟着自己点的马上变。 */
export function FollowBoard({ id, following, followers, loginHref }: { id: number; following: boolean; followers: number; loginHref: string | null }) {
  const lang = useLang();
  const w = readingWords[lang];
  const showError = useActionError();
  const key = `follow-board-${id}`;
  const shown = useLiked(key, following);
  const [splashes, setSplashes] = useState(0);
  const count = Math.max(0, followers + (shown === following ? 0 : shown ? 1 : -1));
  const toggle = () => {
    if (!shown) setSplashes((times) => times + 1);
    void switchLike(key, shown, async (next) => {
      const result = await attempt(setBoardFollow(id, next));
      if (!result.ok) showError(result, toggle);
      else if (next) toast.success(w.followedBoard, { id: key });
      return result.ok;
    });
  };
  useIntent(key, !loginHref, () => { if (!shown) toggle(); });
  const people = count > 0 && <span className="text-[13px] font-medium opacity-75 tabular-nums" title={w.followers(String(count))}>{compactNumber(count, lang)}<span className="sr-only"> {w.followers(String(count))}</span></span>;
  if (loginHref) return <Link href={loginHref} data-ask="follow" data-intent={key} onClick={() => rememberIntent(key)} className={buttonStyles({ variant: "outline" })}><Plus className="size-4.5" strokeWidth={2.75} aria-hidden />{w.followBoard}{people}</Link>;
  return (
    <button type="button" onClick={toggle} aria-pressed={shown} title={shown ? w.unfollowBoard : undefined} className={buttonStyles({ variant: shown ? "outline" : "signal" })}>
      <span key={splashes} aria-hidden className={cn("relative grid size-4.5 place-items-center", shown && splashes > 0 && "plump")}>
        {shown ? <Check className="size-4.5" strokeWidth={2.75} /> : <Plus className="size-4.5" strokeWidth={2.75} />}
        {shown && splashes > 0 && <Splash />}
      </span>
      {shown ? w.followingBoard : w.followBoard}{people}
    </button>
  );
}

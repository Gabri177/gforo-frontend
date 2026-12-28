"use client";

import { Check, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { buttonStyles } from "@/components/ui/button";
import { Splash } from "@/components/ui/liquid";
import { useActionError } from "@/components/use-action-error";
import { useIntent } from "@/components/use-intent";
import { setTopicFollow } from "@/lib/actions/friends";
import { attempt } from "@/lib/attempt";
import { useLang } from "@/lib/i18n/client";
import { friendsWords } from "@/lib/i18n/features/friends";
import { rememberIntent } from "@/lib/intent";
import { switchLike, useLiked } from "@/lib/likes";
import { cn } from "@/lib/utils";

/** 关注话题：带这个话题的新帖会出现在首页“关注”里。 */
export function TopicFollow({ name, following, loginHref }: { name: string; following: boolean; loginHref: string | null }) {
  const w = friendsWords[useLang()];
  const showError = useActionError();
  const key = `topic-${name.toLowerCase()}`;
  const shown = useLiked(key, following);
  const [splashes, setSplashes] = useState(0);
  const toggle = () => {
    if (!shown) setSplashes((times) => times + 1);
    void switchLike(key, shown, async (next) => {
      const result = await attempt(setTopicFollow(name, next));
      if (!result.ok) showError(result, toggle);
      else toast.success(next ? w.topicFollowed(name) : w.topicUnfollowed(name), { id: key });
      return result.ok;
    });
  };
  useIntent(key, !loginHref, () => { if (!shown) toggle(); });
  if (loginHref) return <Link href={loginHref} data-ask="follow" data-intent={key} onClick={() => rememberIntent(key)} className={buttonStyles()}><Plus className="size-4.5" strokeWidth={2.75} aria-hidden />{w.followTopic}</Link>;
  const lively = shown && splashes > 0;
  return (
    <button type="button" onClick={toggle} aria-pressed={shown} className={buttonStyles()}>
      <span key={splashes} aria-hidden className={cn("relative grid size-4.5 place-items-center", lively && "plump")}>{shown ? <Check className="size-4.5" strokeWidth={2.75} /> : <Plus className="size-4.5" strokeWidth={2.75} />}{lively && <Splash />}</span>
      {shown ? w.followingTopic : w.followTopic}
    </button>
  );
}

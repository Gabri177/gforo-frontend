"use client";

import { CornerDownRight, MessageCircle, PencilLine } from "lucide-react";
import { useState } from "react";
import { AuthorLink } from "@/components/ui/author-link";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Mark } from "@/components/ui/mark";
import { ReadyLink } from "@/components/ui/ready-link";
import { useActionError } from "@/components/use-action-error";
import { useSubmit } from "@/components/use-submit";
import { moreActivity } from "@/lib/actions/friends";
import { displayName } from "@/lib/api/types";
import { attempt } from "@/lib/attempt";
import { ACTIVITY_PER_PAGE, activityHref, activityKey, type Activity } from "@/lib/friends";
import { useDictionary, useLang } from "@/lib/i18n/client";
import { friendsWords } from "@/lib/i18n/features/friends";
import { timeAgo, toPlainText } from "@/lib/utils";

/** 好友最近发的帖子和回复，点了直接到那一层。 */
export function ActivityList({ first, now }: { first: Activity[]; now: number }) {
  const t = useDictionary();
  const lang = useLang();
  const w = friendsWords[lang];
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const [rest, setRest] = useState<{ items: Activity[]; page: number; more: boolean }>({ items: [], page: 1, more: first.length === ACTIVITY_PER_PAGE });
  const items = [...new Map([...first, ...rest.items].map((item) => [activityKey(item), item])).values()];
  const more = () => run(async () => {
    const result = await attempt(moreActivity(rest.page + 1));
    if (!result.ok) return showError(result, more);
    setRest({ items: [...rest.items, ...result.data], page: rest.page + 1, more: result.data.length === ACTIVITY_PER_PAGE });
  });
  return (
    <>
      <ol aria-label={w.stream} className="space-y-3">
        {items.map((item) => {
          const name = displayName(item.user, t);
          const reply = item.commentId !== null;
          const text = toPlainText(item.content, 200);
          return (
            <li key={activityKey(item)} className="panel relative p-4 transition-shadow hover:shadow-lift sm:p-5">
              <div className="flex items-center gap-3">
                <span className="relative shrink-0"><Avatar src={item.user.headerUrl} name={name} className="size-10" /><Mark icon={reply ? MessageCircle : PencilLine} tone={reply ? 7 : 3} className="absolute -right-1.5 -bottom-1 size-6 ring-2 ring-surface" /></span>
                <p className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-1.5 leading-tight"><AuthorLink user={item.user} name={name} className="font-semibold" /><span className="text-muted">{reply ? w.replied : w.posted}</span></p>
                <time dateTime={item.createTime} className="shrink-0 self-start pt-0.5 text-[13px] text-muted">{timeAgo(item.createTime, lang, now)}</time>
              </div>
              {reply ? (
                <>
                  <p className="mt-2.5 line-clamp-3 leading-relaxed wrap-anywhere"><ReadyLink href={activityHref(item)} className="cover after:absolute after:inset-0 after:rounded-panel">{text || "…"}</ReadyLink></p>
                  <p className="mt-2 flex items-center gap-1.5 text-[13px] text-muted"><CornerDownRight className="size-3.5 shrink-0" aria-hidden /><span className="truncate">{item.postTitle}</span></p>
                </>
              ) : (
                <>
                  <h3 className="mt-2.5 text-lg leading-snug font-bold wrap-anywhere"><ReadyLink href={activityHref(item)} className="cover after:absolute after:inset-0 after:rounded-panel">{item.postTitle}</ReadyLink></h3>
                  {text && <p className="mt-1 line-clamp-2 leading-relaxed text-ink/75 wrap-anywhere">{text}</p>}
                </>
              )}
            </li>
          );
        })}
      </ol>
      <div className="mt-4 text-center" role="status">
        {rest.more ? <Button pending={pending} onClick={more}>{w.more}</Button> : rest.page > 1 && <p className="text-sm text-muted">{w.end}</p>}
      </div>
    </>
  );
}

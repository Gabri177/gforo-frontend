"use client";

import { Sparkles, TrendingUp } from "lucide-react";
import { Popover } from "radix-ui";
import { useState } from "react";
import { useDictionary } from "@/lib/i18n/client";
import { isLevel, type OwnTitle } from "@/lib/titles";
import { cn } from "@/lib/utils";
import { Badge } from "./badge";

/** 电脑上一排、手机上两排，正好摆满。 */
const FIT = 8;

/** 主页上的勋章架。点一枚，它会动一下，旁边写着是怎么得来的。 */
export function BadgeShelf({ titles, worn }: { titles: OwnTitle[]; worn: number | null }) {
  const t = useDictionary();
  const [all, setAll] = useState(false);
  const shown = all || titles.length <= FIT ? titles : titles.slice(0, FIT - 1);
  return (
    <ul aria-label={t.user.badges} className="-mx-2 grid grid-cols-[repeat(auto-fill,minmax(5.25rem,1fr))] gap-y-1">
      {shown.map((title) => (
        <li key={title.id} className="min-w-0">
          <Popover.Root>
            <Popover.Trigger className="badge-host group wash flex w-full flex-col items-center gap-1.5 p-2 text-center">
              <Badge art={title} level={isLevel(title)} className="size-14" />
              <span className={cn("w-full line-clamp-2 leading-tight text-balance wrap-anywhere hyphens-auto text-[13px]", title.id === worn ? "font-bold" : "font-medium text-muted")}>{title.name}</span>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content sideOffset={4} collisionPadding={12} className="panel sheet z-40 flex w-64 flex-col items-center px-5 pt-6 pb-5 text-center shadow-lift outline-none">
                <Badge art={title} level={isLevel(title)} lively className="size-24" />
                <p className="mt-3 max-w-full text-lg font-extrabold wrap-anywhere">{title.name}</p>
                {title.description && <p className="mt-0.5 max-w-full text-[15px] text-muted wrap-anywhere">{title.description}</p>}
                <p className="mt-3 flex items-center gap-1.5 rounded-drop bg-raised px-3 py-1 text-[13px] font-medium text-muted">
                  {isLevel(title) ? <><TrendingUp className="size-3.5 shrink-0" aria-hidden />{title.conditionValue ? t.titleAdmin.auto(title.conditionValue.toLocaleString("en-US")) : t.titleAdmin.atStart}</> : <><Sparkles className="size-3.5 shrink-0" aria-hidden />{t.titleAdmin.byHand}</>}
                </p>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        </li>
      ))}
      {shown.length < titles.length && (
        <li><button type="button" onClick={() => setAll(true)} className="wash flex size-full min-h-24 flex-col items-center justify-center gap-1 p-2 text-[13px] font-semibold text-muted"><span className="pebble grid size-14 place-items-center bg-raised text-base">+{titles.length - shown.length}</span>{t.titles.more(titles.length - shown.length)}</button></li>
      )}
    </ul>
  );
}

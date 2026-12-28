"use client";

import { ArrowDown, Clock, MessageCircle, RotateCcw } from "lucide-react";
import Link from "next/link";
import type { MouseEvent } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/ui/avatar";
import { buttonStyles } from "@/components/ui/button";
import { Mark } from "@/components/ui/mark";
import { UserName } from "@/components/ui/user-name";
import type { BountyView } from "@/lib/bounty";
import { useLang } from "@/lib/i18n/client";
import { bountyWords } from "@/lib/i18n/features/bounty";
import { rememberIntent } from "@/lib/intent";
import { glow, play } from "@/lib/motion";
import { cn, compactNumber } from "@/lib/utils";
import { Tick } from "./check";
import { Pile } from "./pile";

type Props = {
  postId: number; view: BountyView; isAuthor: boolean; loginHref: string | null; closed: boolean;
  /** 还有多久，服务端写好的。已经到期了是 null */
  left: string | null; winnerName: string | null; answer: string | null;
};

const shell = "mt-5 rounded-pond bg-raised/70 p-4 sm:p-5";
const seen = (element: HTMLElement) => element.offsetParent !== null;

/** 帖子里的悬赏：砖堆在这里，采纳以后换成“归谁了”，点一下就到那条回答。 */
export function BountyBox({ postId, view, isAuthor, loginHref, closed, left, winnerName, answer }: Props) {
  const lang = useLang();
  const w = bountyWords[lang];
  const { amount, status } = view;

  if (status === "PAID") {
    const goTo = (event: MouseEvent) => {
      // 就在这一页时直接滚过去；不在的话，链接会带到那一页
      const floor = [...document.querySelectorAll<HTMLElement>(`[data-accepted="${view.commentId}"]`)].find(seen)?.closest<HTMLElement>(".floor");
      if (!floor || event.metaKey || event.ctrlKey || event.shiftKey) return;
      event.preventDefault();
      floor.scrollIntoView({ block: "center" });
      glow(floor, 2200);
    };
    const who = winnerName ?? w.someone;
    return (
      <section aria-label={w.label} className={cn(shell, "bounty-settle")}>
        <div className="flex items-center gap-3">
          <span className="relative shrink-0"><Avatar src={view.winner?.headerUrl} name={who} className="size-12" /><span className="pebble absolute -right-1.5 -bottom-1 grid size-6 place-items-center bg-ok text-surface"><Tick className="size-3.5" /></span></span>
          <div className="min-w-0 flex-1 leading-snug">
            <p className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 text-[1.05rem] font-bold"><span>{w.paid(amount)}</span><UserName>{who}</UserName></p>
            <p className="text-sm text-muted">{view.commentId ? (view.picked ? w.picked : w.liked) : w.gone}</p>
          </div>
        </div>
        {view.commentId !== null && (
          <Link href={`/post/${postId}?reply=${view.commentId}`} onClick={goTo} className="group mt-3 block rounded-stream bg-surface px-4.5 py-3 transition-colors hover:bg-signal/20">
            {answer && <span className="line-clamp-3 leading-relaxed wrap-anywhere">{answer}</span>}
            <span className={cn("flex items-center gap-1 text-sm font-semibold text-link", answer && "mt-1.5")}>{w.see}<ArrowDown className="size-4 transition-transform duration-300 group-hover:translate-y-1" strokeWidth={2.5} aria-hidden /></span>
          </Link>
        )}
      </section>
    );
  }
  if (status !== "OPEN") {
    return (
      <section aria-label={w.label} className={cn(shell, "flex items-center gap-3")}>
        <Mark icon={RotateCcw} tone={2} className="size-11" />
        <div className="leading-snug"><p className="font-bold">{w.returned(amount)}</p><p className="text-sm text-muted">{w.returnedWhy}</p></div>
      </section>
    );
  }

  const dock = `dock-${postId}`;
  /** 滚到第一条能采纳的，这一页所有的“采纳”一起跳一下，看得出该点哪里 */
  const showAnswers = () => {
    const buttons = [...document.querySelectorAll<HTMLElement>("[data-accept]")].filter(seen);
    if (!buttons.length) return void toast(w.waiting);
    buttons[0].closest<HTMLElement>(".floor")?.scrollIntoView({ block: "center" });
    buttons.forEach((button, index) => play(button, [{ translate: "0 0" }, { translate: "0 -9px" }, { translate: "0 0" }], { duration: 620, delay: 450 + index * 70, spring: true }));
  };
  return (
    <section aria-label={w.label} className={cn(shell, "flex flex-wrap items-center gap-x-5 gap-y-3")}>
      <Pile amount={amount} data-bounty-pile className="w-21 shrink-0 sm:w-24" />
      <div className="min-w-0 flex-1 basis-40 leading-snug">
        <p className="flex flex-wrap items-baseline gap-x-1.5"><span className="text-sm font-semibold text-muted">{w.label}</span><strong className="font-display text-[2rem] leading-none font-extrabold tabular-nums">{amount.toLocaleString("en-US")}</strong><span className="font-semibold">{w.unit}</span></p>
        <p className="mt-1.5 text-[15px]">{isAuthor && view.answers > 0 ? w.yours : w.win}</p>
        <p className="mt-0.5 flex items-start gap-1.5 text-[13px] text-muted"><Clock className="mt-[3px] size-3.5 shrink-0" aria-hidden />{left ? w.left(left) : w.settling}</p>
      </div>
      {isAuthor
        ? view.answers > 0 && <button type="button" onClick={showAnswers} className={buttonStyles({ variant: "signal", className: "max-sm:w-full" })}>{w.choose(compactNumber(view.answers, lang))}<ArrowDown className="size-4" strokeWidth={2.5} aria-hidden /></button>
        : !closed && (loginHref
          ? <Link href={loginHref} data-ask="reply" data-intent={dock} onClick={() => rememberIntent(dock)} className={buttonStyles({ variant: "signal", className: "max-sm:w-full" })}><MessageCircle className="size-4.5" aria-hidden />{w.answer}</Link>
          : <button type="button" onClick={() => rememberIntent(dock)} className={buttonStyles({ variant: "signal", className: "max-sm:w-full" })}><MessageCircle className="size-4.5" aria-hidden />{w.answer}</button>)}
    </section>
  );
}

"use client";

import { CalendarDays, UsersRound } from "lucide-react";
import Link from "next/link";
import { useRef } from "react";
import { Flow } from "@/components/ui/flow";
import { Level } from "@/components/ui/liquid";
import { Rolling } from "@/components/ui/rolling";
import { useIntent } from "@/components/use-intent";
import { answerProphecy } from "@/lib/actions/rounds";
import { useLang } from "@/lib/i18n/client";
import { prophecyWords } from "@/lib/i18n/features/prophecy";
import { keepDetail, rememberIntent, takeDetail } from "@/lib/intent";
import { dayText } from "@/lib/play-days";
import type { ProphecyView } from "@/lib/play-views";
import { cn, compactNumber, timeUntil } from "@/lib/utils";
import { drip } from "../drip";
import { OrbIcon } from "../play-icons";
import { useRefreshAt, useView } from "../use-view";
import { Seal } from "./seal";

type Props = { postId: number; view: ProphecyView; isAuthor: boolean; loginHref: string | null; now: number };

const YES = "color-mix(in srgb, var(--line-4) 34%, var(--surface))", NO = "color-mix(in srgb, var(--line-7) 32%, var(--surface))";

/** 写得长的预言，手机上放到水晶球下面，不挤成一条 */
const LONG = 60;

/** 点完马上该变成的样子。还看不到票数的时候，只记下我投了什么。 */
function guess(view: ProphecyView, yes: boolean): ProphecyView {
  if (view.phase === "OPEN") {
    const before = view.mine;
    return { ...view, mine: yes, believe: view.believe + (yes ? 1 : 0) - (before === true ? 1 : 0), doubt: view.doubt + (yes ? 0 : 1) - (before === false ? 1 : 0) };
  }
  const before = view.judged;
  const count = (now: number | null, side: boolean) => (now === null || before === null ? now : now + (yes === side ? 1 : 0) - (before === side ? 1 : 0));
  return { ...view, judged: yes, right: count(view.right, true), wrong: count(view.wrong, false), voters: view.voters + (before === null ? 1 : 0) };
}

/** 帖子里的预言：揭晓前是一颗水晶球，信的人越多水越满；到日子了大家投说中没说中；最后盖一个章。 */
export function ProphecyBox({ postId, view: fromServer, isAuthor, loginHref, now }: Props) {
  const lang = useLang();
  const w = prophecyWords[lang];
  const { view, act } = useView(fromServer);
  const orb = useRef<HTMLSpanElement>(null);
  const { phase, result } = view;
  const open = phase === "OPEN", checking = phase === "CHECKING";
  useRefreshAt(open ? view.checkTime : checking ? view.settleTime : null, phase === "COUNTING");

  const intent = `prophecy-${postId}`;
  const mine = open ? view.mine : view.judged;
  const [yes, no] = open ? [view.believe, view.doubt] : [view.right, view.wrong];
  const total = yes === null || no === null ? null : yes + no;
  const share = total ? (yes ?? 0) / total : null;

  const answer = (choice: boolean, from: Element | null) => {
    if (choice === mine) return;
    drip(from, orb.current, choice ? "var(--line-4)" : "var(--line-7)");
    act(() => answerProphecy(postId, open ? "stance" : "verdict", choice), { guess: guess(view, choice) });
  };
  // 没登录时点的，登录后接着算上；以前说过的就不动
  useIntent(intent, !loginHref, () => {
    const kept = takeDetail(intent);
    if (typeof kept === "boolean" && mine === null && !isAuthor && (open || checking)) answer(kept, null);
  });

  const day = dayText(view.checkDate, lang, now);
  const status = open ? w.opens(day, timeUntil(view.checkTime, lang, now)) : checking ? w.checking(timeUntil(view.settleTime, lang, now)) : phase === "COUNTING" ? w.counting : w.settled(day);
  const note = isAuthor ? (open ? w.yours : checking ? w.yoursNow : null) : mine !== null ? (open ? w.change : checking ? w.changeVote : null) : checking ? w.hidden : null;
  const n = (value: number) => compactNumber(value, lang);
  const long = (view.statement?.length ?? 0) > LONG;
  const called = view.mine === (result === "RIGHT");
  const outcome = result && (
    <div className="min-w-0 text-[15px] leading-relaxed">
      <p className="font-semibold">{w.results[result](view.right ?? 0, view.voters)}</p>
      {view.believe + view.doubt > 0 && <p className="text-sm text-muted">{w.stood(n(view.believe), n(view.doubt))}</p>}
      {result !== "UNSURE" && view.mine !== null && <p className={cn("mt-2 w-fit rounded-drop px-3 py-1 text-sm font-semibold", called ? "tint-signal" : "bg-surface text-muted")}>{called ? w.called : w.missed}</p>}
    </div>
  );

  return (
    <section aria-label={w.name} className={cn("mt-5 rounded-pond bg-raised/70 p-4 sm:p-5", result && "thud")}>
      <div className={cn("flex items-center gap-4 sm:gap-5", long && "flex-col items-start sm:flex-row")}>
        {!result && (
          <span className="grid shrink-0 justify-items-center">
            <span ref={orb} className="orb relative grid size-22 place-items-center overflow-hidden sm:size-24">
              <Level value={share ?? 0.42} color={share === null ? "color-mix(in srgb, var(--ink) 9%, transparent)" : YES} />
              <span className="relative z-1 text-center leading-none">
                {share === null || total === null
                  ? <span aria-hidden className="font-display text-4xl font-extrabold text-muted/80">?</span>
                  : <><Rolling value={Math.round(share * 100)} className="font-display text-[1.7rem] font-extrabold">{Math.round(share * 100)}<span className="text-base">%</span></Rolling><span className="mt-0.5 block text-xs font-semibold text-muted">{open ? w.believers : w.right}</span></>}
              </span>
            </span>
            <svg aria-hidden viewBox="0 0 60 13" className="-mt-1.5 w-15 text-ink/70"><path fill="currentColor" d="M13 1C24 4.500 37 4.200 47.500 0.800C48.600 5.500 51 8.800 56 11.200C39 13.600 20 13.200 4 11.500C9 9.200 12 5.800 13 1Z" /></svg>
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-muted"><OrbIcon className="size-4.5 shrink-0 text-(--line-4)" aria-hidden />{w.name}</p>
          {view.statement
            ? <><p className={cn("mt-1 leading-snug font-bold wrap-anywhere", !long && "text-[17px]")}>{view.statement}</p><p className="mt-1.5 flex items-start gap-1.5 text-sm text-muted"><CalendarDays className="mt-0.5 size-4 shrink-0" aria-hidden />{status}</p></>
            : <p className="mt-1 text-[17px] leading-snug font-bold">{status}</p>}
          {outcome && <div className="mt-2.5 hidden sm:block">{outcome}</div>}
        </div>
        {result && <span className="hidden sm:block"><Seal verdict={result} text={w.seals[result]} /></span>}
      </div>

      {result && (
        <div className="mt-3 flex items-center justify-between gap-3 sm:hidden">{outcome}<Seal verdict={result} text={w.seals[result]} /></div>
      )}

      {(open || checking) && !isAuthor && <>
        {(checking || total === 0) && <p className="mt-4 mb-2 text-[15px] font-semibold">{checking ? w.ask : w.first}</p>}
        <Flow id={`${intent}-${phase}`} color={mine === false ? NO : YES} role="group" aria-label={checking ? w.ask : view.statement ?? w.name} className={cn("grid grid-cols-2 gap-2.5", !checking && total !== 0 && "mt-4")}>
          {[true, false].map((side) => {
            const count = side ? yes : no;
            const look = cn("group flex min-h-12 items-center justify-center gap-2 rounded-stream bg-surface px-3 py-2 text-center font-semibold transition-[background-color,scale] active:scale-97", side ? "hover:bg-[color-mix(in_srgb,var(--line-4)_12%,var(--surface))]" : "hover:bg-[color-mix(in_srgb,var(--line-7)_12%,var(--surface))]");
            const inside = <><span>{open ? (side ? w.yes : w.no) : side ? w.right : w.wrong}</span>{count !== null && (total ?? 0) > 0 && <Rolling value={count} className="text-sm font-medium text-muted">{n(count)}</Rolling>}</>;
            return loginHref
              ? <Link key={String(side)} href={loginHref} data-ask="vote" data-intent={intent} data-detail={JSON.stringify(side)} onClick={() => { keepDetail(intent, side); rememberIntent(intent); }} className={look}>{inside}</Link>
              : <button key={String(side)} type="button" aria-pressed={mine === side} onClick={(event) => answer(side, event.currentTarget)} className={look}>{inside}</button>;
          })}
        </Flow>
      </>}
      {(open || checking) && (note || (checking && view.voters > 0)) && (
        <p className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted">
          {checking && view.voters > 0 && <span className="flex items-center gap-1.5 tabular-nums"><UsersRound className="size-3.5" aria-hidden />{w.voters(n(view.voters))}</span>}
          {note && <span>{note}</span>}
          {checking && view.voters < 3 && <span>{w.enough}</span>}
        </p>
      )}
    </section>
  );
}

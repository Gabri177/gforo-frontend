"use client";

import { ArrowLeftRight, Check, Clock, Heart, MessageCircle, Swords, Trophy, UsersRound } from "lucide-react";
import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { Avatar } from "@/components/ui/avatar";
import { buttonStyles } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Splash } from "@/components/ui/liquid";
import { Rolling } from "@/components/ui/rolling";
import { UserName } from "@/components/ui/user-name";
import { useIntent } from "@/components/use-intent";
import { displayName } from "@/lib/api/types";
import { percents, shareOf, SIDE_COLOR, sideName, SIDES, type DebateView, type Score, type Side } from "@/lib/debate";
import { useDictionary, useLang } from "@/lib/i18n/client";
import { debateWords } from "@/lib/i18n/features/debate";
import { keepDetail, rememberIntent, takeDetail } from "@/lib/intent";
import { glow, play } from "@/lib/motion";
import { cn, compactNumber, toPlainText } from "@/lib/utils";
import { useSide } from "./use-side";

/** 开着这一页时，隔这么久问一次现在几比几 */
const POLL_MS = 15_000;

type Props = { postId: number; view: DebateView; loginHref: string | null; closed: boolean; /** 什么时候结束，服务端写好的 */ ends: string | null };

export function DebateBox({ postId, view: fromServer, loginHref, closed, ends }: Props) {
  const lang = useLang();
  const t = useDictionary();
  const w = debateWords[lang];
  const { view, take, pending, picking } = useSide(postId, fromServer);
  const [live, setLive] = useState<{ after: DebateView; score: Score } | null>(null);
  const [asking, setAsking] = useState(false);
  const root = useRef<HTMLElement>(null);
  const score = live?.after === view ? live.score : view.score;
  const { over } = score;
  const { mine } = view;
  const total = score.a + score.b;
  const percent = percents(score);
  const winner: Side | null = over && score.a !== score.b ? (score.a > score.b ? "A" : "B") : null;
  const intent = `side-${postId}`;
  const other: Side = mine === "A" ? "B" : "A";

  // 看得见的时候才问，有变化水面就动
  const check = useEffectEvent(async () => {
    const box = root.current?.getBoundingClientRect();
    if (document.hidden || pending || !box || box.bottom < 0 || box.top > innerHeight || !box.width) return;
    try {
      const next = (await (await fetch(`/play/debate/${postId}`, { cache: "no-store" })).json()) as Score | null;
      if (next && (next.a !== score.a || next.b !== score.b || next.switched !== score.switched || next.over !== score.over)) setLive({ after: view, score: next });
    } catch { /* 断网了，保留上次的 */ }
  });
  useEffect(() => {
    if (over) return;
    const timer = setInterval(() => void check(), POLL_MS);
    return () => clearInterval(timer);
  }, [over]);

  // 选完以后按钮没了，光标留在这一块，用键盘的人不用从头再找
  const chose = useRef(mine);
  useEffect(() => {
    if (mine !== chose.current && document.activeElement === document.body) root.current?.focus({ preventScroll: true });
    chose.current = mine;
  }, [mine]);

  // 没登录时选的那边，登录后自动站过去；以前选过的就不动
  useIntent(intent, !loginHref, () => {
    const side = takeDetail(intent);
    if ((side === "A" || side === "B") && !fromServer.mine && !fromServer.score.over) take(side);
  });

  return (
    <section ref={root} tabIndex={-1} aria-label={w.label} aria-busy={pending || undefined} className="mt-5 outline-none" style={{ "--side-a": SIDE_COLOR.A, "--side-b": SIDE_COLOR.B } as CSSProperties}>
      <p className="mb-2.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-semibold"><Swords className="size-4.5 text-(--line-6)" strokeWidth={2.3} aria-hidden />{w.label}
        <span className={cn(winner ? "text-ink" : "font-normal text-muted")}>{over ? (!total ? w.empty : winner ? w.won(sideName(view, winner), Math.abs(score.a - score.b)) : w.tie) : mine ? w.dockOn(sideName(view, mine)) : w.choose}</span></p>
      <div className="arena grid grid-cols-2 rounded-pond">
        <Water share={shareOf(score)} />
        {SIDES.map((side) => {
          const right = side === "B";
          const votes = right ? score.b : score.a;
          const here = mine === side;
          const inside = (
            <>
              <span className={cn("flex items-start gap-1.5 text-[1.05rem] leading-snug font-bold sm:text-lg", right && "flex-row-reverse")}>
                {winner === side && <Trophy className="pop mt-0.5 size-4.5 shrink-0 text-award" strokeWidth={2.5} aria-hidden />}<span className="wrap-anywhere hyphens-auto">{sideName(view, side)}</span>
              </span>
              <span className={cn("mt-auto flex flex-wrap items-baseline gap-x-2 pt-3", right && "flex-row-reverse")}>
                {total > 0 && <span className="font-display text-[2.1rem] leading-none font-extrabold" style={{ color: `color-mix(in srgb, ${SIDE_COLOR[side]} 72%, var(--ink))` }}><Rolling value={percent[side]}>{percent[side]}%</Rolling></span>}
                <span className="flex items-center gap-1 text-sm font-medium text-ink/70"><UsersRound className="size-3.5" aria-hidden /><Rolling value={votes}>{w.people(compactNumber(votes, lang))}</Rolling></span>
              </span>
              {!over && (
                <span className={cn("mt-3 flex h-9 items-center", right && "justify-end")}>
                  {here
                    ? <span className="arena-chip pop relative" data-on style={{ "--side": SIDE_COLOR[side] } as CSSProperties}><Check className="size-4" strokeWidth={3.2} aria-hidden />{w.standing}{fromServer !== view && <Splash />}</span>
                    : !mine ? <span className="arena-chip" aria-hidden style={{ "--side": SIDE_COLOR[side] } as CSSProperties}>{picking === side && <span className="level filling" style={{ "--level": 0.9, "--water": "rgb(255 255 255 / 0.28)" } as CSSProperties} />}{w.stand}</span>
                      : view.maySwitch && !closed && <button type="button" onClick={() => setAsking(true)} className="arena-chip" data-quiet style={{ "--side": SIDE_COLOR[side] } as CSSProperties}><ArrowLeftRight className="size-3.5" strokeWidth={2.6} aria-hidden />{w.move}</button>}
                </span>
              )}
            </>
          );
          const look = cn("arena-side relative flex min-h-36 min-w-0 flex-col p-4 sm:p-5", right ? "items-end text-right" : "items-start text-left");
          // 还没选时，整半边都能点
          if (over || mine) return <div key={side} className={look}>{inside}</div>;
          const label = `${w.stand}: ${sideName(view, side)}`;
          return loginHref
            ? <Link key={side} href={loginHref} data-ask="side" data-intent={intent} data-detail={JSON.stringify(side)} onClick={() => { keepDetail(intent, side); rememberIntent(intent); }} aria-label={label} className={look}>{inside}</Link>
            : <button key={side} type="button" disabled={pending} onClick={() => take(side)} aria-label={label} className={cn(look, "disabled:cursor-progress")}>{inside}</button>;
        })}
      </div>
      <p className="mt-2.5 flex min-h-9 flex-wrap items-center gap-x-4 gap-y-1 px-1 text-[13px] text-muted tabular-nums">
        {!over && <span className="flex items-center gap-1.5"><UsersRound className="size-3.5" aria-hidden />{total ? w.total(compactNumber(total, lang)) : w.nobody}</span>}
        {over && total > 0 && <span className="flex items-center gap-1.5"><UsersRound className="size-3.5" aria-hidden />{w.total(compactNumber(total, lang))}</span>}
        {score.switched > 0 && <span className="flex items-center gap-1.5"><ArrowLeftRight className="size-3.5" aria-hidden />{w.switched(compactNumber(score.switched, lang))}</span>}
        {!over && ends && <span className="flex items-center gap-1.5"><Clock className="size-3.5" aria-hidden />{ends}</span>}
        {/* 选好了边，下一步是说说为什么 */}
        {!over && mine && !view.spoke && !closed && !loginHref && <button type="button" onClick={() => rememberIntent(`dock-${postId}`)} className={buttonStyles({ variant: "signal", size: "sm", className: "pop ml-auto" })}><MessageCircle className="size-4" aria-hidden />{w.say}</button>}
      </p>
      <Best postId={postId} view={view} name={(person) => displayName(person, t)} />
      <ConfirmDialog open={asking} onOpenChange={setAsking} tone="signal" icon={ArrowLeftRight} title={w.moveTitle(sideName(view, other))} body={w.moveBody} action={w.moveAction} pending={pending} onConfirm={() => take(other, () => setAsking(false))} />
    </section>
  );
}

/** 两边的水。票数变了，中间那道波浪推到新的位置，一边推一边起伏；平时不动。 */
function Water({ share }: { share: number }) {
  const water = useRef<HTMLSpanElement>(null);
  const last = useRef(share);
  useEffect(() => {
    if (last.current === share) return;
    last.current = share;
    play(water.current, [{ "--wave-y": "0px" }, { "--wave-y": "88px" }] as Keyframe[], { duration: 1300, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)" });
  }, [share]);
  // 一边倒时也留一条边，看得出是两边
  return <span ref={water} aria-hidden className="arena-water" style={{ width: `${Math.min(0.95, Math.max(0.05, share)) * 100}%` }} />;
}

function Best({ postId, view, name }: { postId: number; view: DebateView; name: (person: NonNullable<DebateView["best"]["A"]>["author"]) => string }) {
  const w = debateWords[useLang()];
  const lang = useLang();
  const lines = SIDES.flatMap((side) => { const line = view.best[side]; return line ? [{ side, ...line }] : []; });
  if (!lines.length) return view.mine && !view.score.over ? <p className="px-1 text-[13px] text-muted">{w.waitBest}</p> : null;
  const goTo = (event: MouseEvent, id: number) => {
    const floor = [...document.querySelectorAll<HTMLElement>(`[data-said="${id}"]`)].find((element) => element.offsetParent)?.closest<HTMLElement>(".floor");
    if (!floor || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    floor.scrollIntoView({ block: "center" });
    glow(floor, 2200);
  };
  return (
    <ul className="mt-1 grid gap-2 sm:grid-cols-2">
      {lines.map(({ side, commentId, author, content, likes }) => (
        <li key={side} className={cn("min-w-0", side === "B" && "sm:col-start-2")}>
          <Link href={`/post/${postId}?reply=${commentId}`} onClick={(event) => goTo(event, commentId)} className="arena-line block h-full rounded-stream px-4.5 py-3" style={{ "--side": SIDE_COLOR[side] } as CSSProperties}>
            <span className="block text-xs font-semibold" style={{ color: `color-mix(in srgb, ${SIDE_COLOR[side]} 78%, var(--ink))` }}>{w.best}</span>
            <span className="mt-1 line-clamp-3 leading-relaxed wrap-anywhere">{toPlainText(content, 160)}</span>
            <span className="mt-2 flex min-w-0 items-center gap-1.5 text-[13px] text-muted"><Avatar src={author?.headerUrl} name={name(author)} className="size-5 text-[10px]" /><UserName>{name(author)}</UserName><span className="ml-auto flex shrink-0 items-center gap-1 tabular-nums"><Heart className="size-3.5" aria-hidden />{compactNumber(likes, lang)}<span className="sr-only">{w.likes(String(likes))}</span></span></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

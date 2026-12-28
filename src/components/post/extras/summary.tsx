"use client";

import { ChevronDown, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useEffect, useEffectEvent, useState, type CSSProperties, type MouseEvent } from "react";
import { Button, buttonStyles } from "@/components/ui/button";
import { Grow } from "@/components/ui/grow";
import { useActionError } from "@/components/use-action-error";
import { useIntent } from "@/components/use-intent";
import { useSubmit } from "@/components/use-submit";
import { readSummary, writeSummary } from "@/lib/actions/summary";
import type { SummaryView } from "@/lib/api/types";
import { attempt } from "@/lib/attempt";
import { floorHref, type Building } from "@/lib/floors";
import { useLang } from "@/lib/i18n/client";
import { summaryWords } from "@/lib/i18n/features/summary";
import { rememberIntent } from "@/lib/intent";
import { calm, glow } from "@/lib/motion";
import { cn, compactNumber } from "@/lib/utils";

const BUSY = 70236;
const LOOK_AGAIN_MS = 2500;
const NEXT_STEP_MS = 5000;

/** 几行字从上面流下来，收成一滴。正在写的时候一直流。 */
function Distill({ flowing = false, className }: { flowing?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={cn("distill", className)} data-flowing={flowing || undefined} aria-hidden>
      <path d="M3 4.2c5-1 13 .9 18-.1" /><path d="M5.6 8.4c4-.9 9 .8 12.9-.1" /><path d="M8.7 12.4c2.2-.6 4.6.5 6.7-.1" />
      <path className="drop" d="M12 15.400c1.9 2.1 3 3.3 3 4.700a3 3 0 0 1-6 0c0-1.4 1.1-2.6 3-4.700Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

type Props = { building: Building; first: SummaryView | null; /** 没登录时先去登录，回来接着写 */ loginHref: string | null; /** 写的时间，服务端算好的 */ written: string | null };

/** 省流总结：长帖子主楼上面的一小块。没写过时只是一个按钮，写好以后先看一句话，要点点开再看。 */
export function Summary({ building, first, loginHref, written }: Props) {
  const lang = useLang();
  const w = summaryWords[lang];
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const [view, setView] = useState(first);
  const [open, setOpen] = useState(false);
  const [fresh, setFresh] = useState(false);
  const [waiting, setWaiting] = useState(first?.busy === true);
  const [step, setStep] = useState(0);
  const { postId } = building;
  const working = pending || waiting;

  const show = (next: SummaryView | null) => { setView(next); setWaiting(false); if (next?.summary) { setFresh(true); setOpen(true); } };
  const write = () => run(async () => {
    const result = await attempt(writeSummary(postId));
    if (result.ok) show(result.data);
    else if (result.code === BUSY) setWaiting(true);
    else showError(result, write);
  }, () => setStep(0));
  useIntent(`summary-${postId}`, !loginHref, () => { if (!view?.summary) write(); });

  // 别人正在写同一个帖子，等它写好一起看
  const look = useEffectEvent(async () => {
    const result = await attempt(readSummary(postId));
    if (!result.ok) setWaiting(false);
    else if (!result.data?.busy) show(result.data);
  });
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => void look(), LOOK_AGAIN_MS);
    return () => clearInterval(timer);
  }, [waiting]);
  useEffect(() => {
    if (!working) return;
    const timer = setInterval(() => setStep((now) => Math.min(now + 1, 2)), NEXT_STEP_MS);
    return () => clearInterval(timer);
  }, [working]);

  if (!view) return null;
  const { summary } = view;
  const number = (n: number) => compactNumber(n, lang);

  if (working) return (
    <div className="mx-4 mt-3 sm:mx-6">
      <p role="status" data-fresh className="wash sip sip-in flex w-fit items-center gap-3 px-4 py-3 font-semibold"><Distill flowing className="size-6 shrink-0 text-award" /><span key={step} className="roll-up">{w.steps[step]}</span></p>
    </div>
  );

  if (!summary) return (
    <div className="mx-4 mt-3 sm:mx-6">
      {loginHref
        ? <Link href={loginHref} data-ask="summary" data-intent={`summary-${postId}`} onClick={() => rememberIntent(`summary-${postId}`)} className={buttonStyles({ size: "sm" })}><Distill className="size-4.5 text-award" />{w.offer}</Link>
        : <Button size="sm" onClick={write}><Distill className="size-4.5 text-award" />{w.offer}</Button>}
    </div>
  );

  // 就在这一页的，滚过去亮一下；在别的页，走正常的链接
  const goTo = (event: MouseEvent, floor: number) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    const target = event.currentTarget.closest("[data-columns]")?.querySelector(`#f-${floor}`);
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView({ behavior: calm() ? "instant" : "smooth" });
    setTimeout(() => glow(target, 2200), calm() ? 0 : 450);
  };
  const { points } = summary;
  return (
    <section aria-label={w.heading} className="mx-4 mt-3 sm:mx-6">
      <div data-fresh className={cn("wash sip", fresh && "sip-in")}>
        <Grow>
          <div className="px-4 py-3.5 sm:px-5">
            <div className="flex items-start gap-3">
              <Distill className="mt-0.5 size-5.5 shrink-0 text-award" />
              <p className="min-w-0 flex-1 leading-relaxed font-semibold wrap-anywhere"><span className="sr-only">{w.heading}: </span>{summary.gist}</p>
            </div>
            {open && (
              <ol className="mt-3 space-y-2.5 pl-8.5" id={`points-${postId}`}>
                {points.map(({ text, floors }, index) => (
                  <li key={index} style={{ "--at": index } as CSSProperties} className="drip relative text-[15px] leading-relaxed wrap-anywhere">
                    <span aria-hidden data-shape={index % 4} className="pebble absolute top-[0.55em] -left-4 size-2 bg-signal" />
                    {text}
                    {floors.map((floor) => <Link key={floor.id} href={floorHref(building, floor.number)} onClick={(event) => goTo(event, floor.number)} aria-label={w.goTo(floor.number)} className="ml-1.5 inline-block rounded-stream bg-surface px-2 text-[13px] font-semibold text-link tabular-nums hover:bg-signal hover:text-on-signal">{w.floor(floor.number)}</Link>)}
                  </li>
                ))}
              </ol>
            )}
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 pl-8.5 text-[13px] text-muted">
              <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls={`points-${postId}`} className="-ml-1 inline-flex h-8 items-center gap-1 px-1 text-sm font-semibold text-link">
                {open ? w.less : w.more(points.length)}<ChevronDown className={cn("size-4 transition-transform duration-300", open && "rotate-180")} aria-hidden />
              </button>
              {open && <span>{w.byAi} · {summary.seen < summary.total ? w.readSome(number(summary.seen), number(summary.total)) : w.readAll(number(summary.total))}{written && !fresh && ` · ${written}`}</span>}
              {view.ready && !loginHref && (
                <span className="flex items-center gap-1.5">{view.newer > 0 ? w.grown(number(view.newer)) : w.changed}
                  <button type="button" onClick={write} className="inline-flex h-8 items-center gap-1 font-semibold text-link"><RotateCcw className="size-3.5" aria-hidden />{w.again}</button>
                </span>
              )}
            </div>
          </div>
        </Grow>
      </div>
    </section>
  );
}

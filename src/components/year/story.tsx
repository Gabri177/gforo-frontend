"use client";

import { ArrowLeft, ArrowRight, ImageDown, RotateCcw } from "lucide-react";
import Link from "next/link";
import { createElement, useEffect, useEffectEvent, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { CardWaiting } from "@/components/post/share-card";
import { useDictionary, useLang } from "@/lib/i18n/client";
import { yearWords } from "@/lib/i18n/features/year";
import { latePart } from "@/lib/late-part";
import { calm, play } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { busiestHour, NUMBERS, type YearReport } from "@/lib/year";
import { Bricks, Bridge, Medal, Party, Pen, Sprout } from "./pictures";
import type { YearPictureProps } from "./picture";

const { load: loadPicture, usePart } = latePart<YearPictureProps>(() => import("./picture"));

/** 服务端准备好的：person 是名字、头像；icon 是板块的图标 */
export type StoryProps = {
  report: Omit<YearReport, "person">; name: string; avatar: string | null; person: { id: number; name: string; avatar: string | null; times: number } | null;
  icon: ReactNode; /** 第一个帖子是哪天发的 */ firstDay: string; /** 这一年还没过完 */ running: boolean;
};

/** 每一张一种底色，上面的白字都看得清 */
const COLORS = { purple: "#5c38b8", orange: "#b5430f", blue: "#2450c4", teal: "#0b6f64", pink: "#a92462", green: "#2c6b29", sea: "#0a6189", brown: "#7d4f00", ink: "#26271f" };
const SWIPE = 46;
const inside = (target: EventTarget, selector: string) => target instanceof Element && !!target.closest(selector);

/** 数字从 0 涨到它自己。读屏软件只听到最后的数。 */
function Count({ value, on }: { value: number; on: boolean }) {
  const text = useRef<HTMLSpanElement>(null);
  const said = value.toLocaleString("en-US");
  useEffect(() => {
    const element = text.current;
    if (!on || !element || calm()) return;
    const start = performance.now() + 180;
    let frame = 0;
    const step = (now: number) => {
      const passed = Math.min(1, Math.max(0, (now - start) / 950));
      element.textContent = Math.round(value * (1 - (1 - passed) ** 3)).toLocaleString("en-US");
      if (passed < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(frame); element.textContent = said; };
  }, [on, value, said]);
  return <><span className="sr-only">{said}</span><span ref={text} aria-hidden className="tabular-nums">{said}</span></>;
}

type Page = { key: string; color: string; render: (on: boolean) => ReactNode };
const Kicker = ({ children }: { children: ReactNode }) => <p className="year-rise text-lg font-semibold text-white/85 sm:text-xl" style={{ "--i": 0 } as CSSProperties}>{children}</p>;
const Big = ({ children, className }: { children: ReactNode; className?: string }) => <p className={cn("year-rise font-display text-6xl leading-[1.08] font-extrabold tracking-tight wrap-anywhere sm:text-7xl", className)} style={{ "--i": 1 } as CSSProperties}>{children}</p>;
const Note = ({ children, i = 2 }: { children: ReactNode; i?: number }) => <p className="year-rise max-w-[30ch] text-lg leading-relaxed text-white/90 wrap-anywhere" style={{ "--i": i } as CSSProperties}>{children}</p>;
const Art = ({ children }: { children: ReactNode }) => <div className="mt-auto self-end pt-6">{children}</div>;
const link = "underline decoration-white/50 decoration-2 underline-offset-4 transition-colors hover:decoration-white";

export function YearStory({ report, name, avatar, person, icon, firstDay, running }: StoryProps) {
  const t = useDictionary();
  const lang = useLang();
  const w = yearWords[lang];
  const { year, board, best, first, badges } = report;
  const [{ at, from }, setAt] = useState({ at: 0, from: -1 });
  const [open, setOpen] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const swiped = useRef(false);

  const peak = busiestHour(report.hours);
  const most = report.hours[peak];
  const pages: Page[] = [
    { key: "cover", color: COLORS.purple, render: () => <>
      <div className="year-rise flex items-center gap-3 text-lg font-semibold" style={{ "--i": 0 } as CSSProperties}><Avatar src={avatar} name={name} className="size-12" /><bdi className="min-w-0 truncate">{name}</bdi></div>
      <h1 className="year-rise mt-5 font-display text-[5.5rem] leading-none font-extrabold tracking-tight text-[#ffd02b] sm:text-[8rem]" style={{ "--i": 1 } as CSSProperties}><span className="sr-only">{w.report(year)}</span><span aria-hidden>{year}</span></h1>
      <Note>{w.cover}<br />{w.days(report.days)}</Note>
      {running && <p className="year-rise mt-2 text-sm text-white/85" style={{ "--i": 3 } as CSSProperties}>{w.soFar}</p>}
      <Art><Bricks /></Art>
    </> },
    { key: "words", color: COLORS.orange, render: (on) => <>
      <Kicker>{w.wrote}</Kicker>
      <Big><Count value={report.chars} on={on} /> <span className="text-3xl sm:text-4xl">{w.chars}</span></Big>
      <Note>{w.from(report.posts, report.replies)}</Note>
      <Note i={3}>{w.like(report.chars)}</Note>
      <Art><Pen /></Art>
    </> },
    { key: "hours", color: COLORS.blue, render: () => <>
      <Kicker>{w.hourTitle}</Kicker>
      <Big className="text-[#ffd02b]">{w.hour(peak)}</Big>
      <Note>{w.hourNote(peak)}</Note>
      <div className="mt-auto w-full pt-8">
        <ol className="flex h-28 items-end gap-[3px] sm:h-36 sm:gap-1.5">
          {report.hours.map((count, hour) => (
            <li key={hour} title={w.hourTimes(hour, count)} className="flex h-full flex-1 items-end">
              <span className="sr-only">{w.hourTimes(hour, count)}</span>
              <span aria-hidden className={cn("year-bar w-full", hour === peak ? "bg-[#ffd02b]" : count ? "bg-white/75" : "bg-white/25")} style={{ height: count ? `${Math.max(9, (count / most) * 100)}%` : 5, "--at": `${0.15 + hour * 0.025}s` } as CSSProperties} />
            </li>
          ))}
        </ol>
        <div aria-hidden className="relative mt-2 h-5 text-sm text-white/85 tabular-nums">{[0, 6, 12, 18].map((hour) => <span key={hour} className="absolute" style={{ left: `${(hour / 24) * 100}%` }}>{w.hour(hour)}</span>)}</div>
      </div>
    </> },
    ...(board ? [{ key: "board", color: COLORS.teal, render: () => <>
      <Kicker>{w.boardTitle}</Kicker>
      <Big className="text-5xl sm:text-6xl"><Link href={`/board/${board.id}`} className={link}>{board.name}</Link></Big>
      <Note>{w.boardTimes(board.times)}</Note>
      <Art><span className="year-pop block" style={{ "--at": "0.35s" } as CSSProperties}>{icon}</span></Art>
    </> }] : []),
    ...(best ? [{ key: "best", color: COLORS.pink, render: () => <>
      <Kicker>{w.bestTitle}</Kicker>
      <p className="year-rise text-3xl leading-snug font-bold wrap-anywhere sm:text-4xl" style={{ "--i": 1 } as CSSProperties}><Link href={`/post/${best.id}`} className={cn(link, "line-clamp-4")}>{best.title}</Link></p>
      <Note>{[best.likes > 0 && w.likes(best.likes), best.replies > 0 && w.replies(best.replies)].filter(Boolean).join(" · ")}</Note>
      {report.likes > best.likes && <Note i={3}>{w.allLikes(report.likes)}</Note>}
      <Art><Party /></Art>
    </> }] : []),
    ...(first && first.id !== best?.id ? [{ key: "first", color: COLORS.green, render: () => <>
      <Kicker>{w.firstTitle}</Kicker>
      <p className="year-rise text-3xl leading-snug font-bold wrap-anywhere sm:text-4xl" style={{ "--i": 1 } as CSSProperties}><Link href={`/post/${first.id}`} className={cn(link, "line-clamp-4")}>{first.title}</Link></p>
      <Note>{w.firstOn(firstDay)}</Note>
      <Art><Sprout /></Art>
    </> }] : []),
    ...(person ? [{ key: "person", color: COLORS.sea, render: () => <>
      <Kicker>{w.personTitle}</Kicker>
      <Big className="text-5xl sm:text-6xl"><Link href={`/user/${person.id}`} className={link}><bdi>{person.name}</bdi></Link></Big>
      <Note>{w.personTimes(person.times)}</Note>
      <div className="mt-auto flex w-full items-center justify-center gap-3 pt-8 sm:gap-6">
        <span className="year-meet block" style={{ "--side": "-46px" } as CSSProperties}><Avatar src={avatar} name={name} className="size-20 sm:size-24" /></span>
        <Bridge />
        <span className="year-meet block" style={{ "--side": "46px" } as CSSProperties}><Avatar src={person.avatar} name={person.name} className="size-20 sm:size-24" /></span>
      </div>
    </> }] : []),
    ...(report.streak > 1 || badges.length ? [{ key: "streak", color: COLORS.brown, render: (on: boolean) => <>
      {report.streak > 1 && <><Kicker>{w.streakTitle}</Kicker><Big><Count value={report.streak} on={on} /> <span className="text-3xl sm:text-4xl">{w.streakDays}</span></Big></>}
      {badges.length > 0 && (
        <div className={cn(report.streak > 1 && "pt-5")}>
          <p className="year-rise text-lg font-semibold text-white/85 sm:text-xl" style={{ "--i": 2 } as CSSProperties}>{w.badgesTitle} <span className="tabular-nums">{w.badges(report.badgeCount)}</span></p>
          <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-5">
            {badges.slice(0, 8).map((badge, index) => (
              <li key={badge.id} className="year-pop w-18 text-center text-sm leading-tight font-medium" style={{ "--at": `${0.35 + index * 0.08}s` } as CSSProperties}>
                <Badge art={badge} level={badge.conditionType === "exp"} className="mx-auto mb-1.5 size-14" /><span className="line-clamp-2 wrap-anywhere">{badge.name}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <Art><Medal /></Art>
    </> }] : []),
    { key: "end", color: COLORS.ink, render: (on) => <>
      <h2 className="year-rise font-display text-4xl leading-tight font-extrabold tracking-tight sm:text-5xl" style={{ "--i": 0 } as CSSProperties}>{w.end(year)}</h2>
      <Note i={1}>{w.thanks}</Note>
      <dl className="my-3 grid w-full sm:my-6 max-w-md grid-cols-2 gap-x-6 gap-y-4">
        {NUMBERS.filter((what) => report[what] > 0).map((what, index) => (
          <div key={what} className="year-rise flex flex-col-reverse" style={{ "--i": 2 + index * 0.6 } as CSSProperties}><dt className="text-white/85">{w.numbers[what]}</dt><dd className="font-display text-4xl font-extrabold text-[#ffd02b]"><Count value={report[what]} on={on} /></dd></div>
        ))}
      </dl>
      <div className="year-rise mt-auto space-y-3" style={{ "--i": 5 } as CSSProperties}>
        <div className="flex flex-wrap gap-2">
          <Button variant="signal" onPointerEnter={() => void loadPicture()} onClick={() => setOpen(true)}><ImageDown className="size-4.5" aria-hidden />{w.picture}</Button>
          <button type="button" onClick={() => go(0)} className="inline-flex min-h-11 items-center gap-2 rounded-drop bg-white/15 px-4 font-semibold transition-colors hover:bg-white/25"><RotateCcw className="size-4" aria-hidden />{w.again}</button>
        </div>
        <p className="max-w-[44ch] text-sm text-white/80">{w.pictureNote}</p>
      </div>
    </> },
  ];
  const last = pages.length - 1;

  const go = (next: number) => {
    if (next < 0 || next > last) {
      // 到头了：晃一下，不是没点着
      play(stage.current, [{ translate: "0" }, { translate: `${next < 0 ? 12 : -12}px`, offset: 0.35 }, { translate: "0" }], { duration: 320 });
    } else if (next !== at) setAt({ at: next, from: at });
  };

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented || inside(event.target ?? document, "input, textarea, select, [role=dialog], [role=menu]")) return;
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    go(at + step);
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey(event);
    addEventListener("keydown", listen);
    return () => removeEventListener("keydown", listen);
  }, []);

  // 手指按着左右拖，整张跟着走一点；松开时够远就翻，不够就弹回来
  const down = (event: PointerEvent) => { swiped.current = false; if (event.pointerType !== "mouse" && event.isPrimary) drag.current = { x: event.clientX, y: event.clientY, moved: false }; };
  const move = (event: PointerEvent) => {
    const start = drag.current;
    if (!start || !stage.current) return;
    const [dx, dy] = [event.clientX - start.x, event.clientY - start.y];
    if (!start.moved && (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy))) return;
    start.moved = true;
    stage.current.style.translate = `${dx * 0.3}px`;
  };
  const up = (event: PointerEvent) => {
    const start = drag.current;
    drag.current = null;
    if (!start?.moved || !stage.current) return;
    const dx = event.clientX - start.x;
    swiped.current = true;
    stage.current.style.translate = "";
    play(stage.current, [{ translate: `${dx * 0.3}px` }, { translate: "0" }], { duration: 500, spring: true });
    if (event.type === "pointerup" && Math.abs(dx) > SWIPE) go(at + (dx < 0 ? 1 : -1));
  };
  const tap = (event: MouseEvent) => {
    if (swiped.current || inside(event.target, "a, button") || getSelection()?.toString()) return;
    const box = event.currentTarget.getBoundingClientRect();
    go(at + (event.clientX - box.left < box.width * 0.3 ? -1 : 1));
  };

  return (
    <section aria-roledescription="carousel" aria-label={w.report(year)}>
      <div ref={stage} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClick={tap} data-back={from > at || undefined} className="year-stage picture grid cursor-pointer touch-pan-y text-white" data-shape="1">
        {pages.map(({ key, color, render }, index) => (
          <article key={key} aria-roledescription="slide" aria-label={w.card(index + 1, pages.length)} inert={index !== at} data-on={index === at || undefined} data-under={index === from || undefined} data-first={from < 0 || undefined}
            className="year-card relative flex min-w-0 flex-col items-start gap-3 overflow-hidden px-7 pt-9 pb-9 [grid-area:1/1] sm:px-12 sm:pt-13 sm:pb-14" style={{ background: color }}>
            <span aria-hidden className="year-water" /><span aria-hidden className="year-water low" />
            {render(index === at)}
          </article>
        ))}
      </div>
      <p role="status" className="sr-only">{w.card(at + 1, pages.length)}</p>
      {/* 矮的手机上贴着底栏停住，不会被挡住 */}
      <div className="mt-3 flex items-center justify-between gap-3 max-md:sticky max-md:bottom-[calc(5.25rem+env(safe-area-inset-bottom))] max-md:z-10">
        <button type="button" onClick={() => go(at - 1)} aria-label={w.back} aria-disabled={at === 0} data-shape="1" className="pebble grid size-12 shrink-0 place-items-center bg-surface transition-colors hover:bg-raised aria-disabled:text-muted aria-disabled:opacity-50"><ArrowLeft className="size-5" aria-hidden /></button>
        <div aria-hidden className="flex min-w-0 items-center gap-1.5">
          {pages.map(({ key }, index) => <span key={key} className={cn("year-dot h-2", index === at ? "w-7 bg-ink" : index < at ? "w-2 bg-ink/45" : "w-2 bg-rule")} />)}
        </div>
        <button type="button" onClick={() => go(at === last ? 0 : at + 1)} aria-label={at === last ? w.again : w.next} data-shape="2" className="tint-signal pebble grid size-12 shrink-0 place-items-center transition-[filter] hover:brightness-95">{at === last ? <RotateCcw className="size-5" aria-hidden /> : <ArrowRight className="size-5" aria-hidden />}</button>
      </div>
      <Modal open={open} onOpenChange={setOpen} title={t.card.title} icon={ImageDown} tone={6} className="max-w-md"><Ready report={report} name={name} avatar={avatar} /></Modal>
    </section>
  );
}

function Ready(props: YearPictureProps) {
  const Part = usePart();
  return Part ? createElement(Part, props) : <CardWaiting />;
}

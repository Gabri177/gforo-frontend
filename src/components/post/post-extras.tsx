"use client";

import { ChartNoAxesColumn, Hourglass, Sparkles, X } from "lucide-react";
import { useRef, useState, type CSSProperties } from "react";
import { PollEditor } from "@/components/editor/poll-editor";
import { playForm, playForms } from "@/components/play/forms";
import { Input } from "@/components/ui/field";
import { Mark, type Icon } from "@/components/ui/mark";
import type { PlayKind } from "@/lib/api/types";
import { PICKS, pickedTime, SOONEST_MS, toLocalInput, type Pick } from "@/lib/capsule";
import { useLang } from "@/lib/i18n/client";
import { extrasWords } from "@/lib/i18n/features/extras";
import { play as animate } from "@/lib/motion";
import type { PlayDraft } from "@/lib/play";
import { NEW_POLL, type PollDraft } from "@/lib/poll";
import { cn } from "@/lib/utils";

/** 一个帖子只选一样：投票、一种玩法，或者封成时间胶囊。openTime 是浏览器时间框里的写法。 */
export type Extras = { poll: PollDraft | null; play: PlayDraft | null; openTime: string };
export const NO_EXTRAS: Extras = { poll: null, play: null, openTime: "" };
export const hasExtras = ({ poll, play, openTime }: Extras) => poll !== null || play !== null || openTime !== "";

type Kind = PlayKind | "POLL" | "CAPSULE";
type Choice = { kind: Kind; icon: Icon; tone: number; label: string; hint?: string; anonymous: boolean };
type Props = { value: Extras; onChange: (extras: Extras) => void; error?: string; /** 选的是匿名板块 */ anonymous: boolean };

/** 正文下面的一排：点一个，就地展开要填的几样。什么都不选，就和平常发帖一样。 */
export function PostExtras({ value, onChange, error, anonymous }: Props) {
  const lang = useLang();
  const w = extrasWords[lang];
  const root = useRef<HTMLDivElement>(null);
  const choices: Choice[] = [
    { kind: "POLL", icon: ChartNoAxesColumn, tone: 3, label: w.poll, anonymous: true },
    ...playForms.map((form) => ({ kind: form.kind, icon: form.icon, tone: form.tone, label: form.label(lang), hint: form.hint(lang), anonymous: form.anonymous })),
    { kind: "CAPSULE", icon: Hourglass, tone: 6, label: w.capsule, hint: w.capsuleHint, anonymous: true },
  ];
  const chosen: Kind | null = value.poll ? "POLL" : value.play ? value.play.kind : value.openTime ? "CAPSULE" : null;
  const current = choices.find(({ kind }) => kind === chosen);

  const choose = (kind: Kind, from: HTMLElement) => {
    const start = from.getBoundingClientRect();
    onChange({
      poll: kind === "POLL" ? NEW_POLL : null,
      play: kind === "POLL" || kind === "CAPSULE" ? null : { kind, setting: playForm(kind)?.start() },
      openTime: kind === "CAPSULE" ? toLocalInput(pickedTime("month")) : "",
    });
    // 点的那个图标飞到展开的那一块的标题前面，看得出打开的就是它
    requestAnimationFrame(() => {
      const mark = root.current?.querySelector<HTMLElement>("[data-chosen]");
      if (!mark) return;
      const end = mark.getBoundingClientRect();
      animate(mark, [{ translate: `${start.left - end.left}px ${start.top - end.top}px`, scale: "0.7" }, { translate: "0px 0px", scale: "1" }], { duration: 520, spring: true });
      const field = root.current?.querySelector<HTMLElement>("input:not([type=checkbox]):not([type=radio]), textarea");
      field?.focus({ preventScroll: true });
      // 展开完才知道有多高。底下贴着发布按钮，要多让出一截
      const box = root.current;
      const opening = box?.querySelector(".unfold")?.getAnimations()[0];
      void (opening?.finished ?? Promise.resolve()).then(() => box?.scrollIntoView({ block: "nearest", behavior: "smooth" }), () => undefined);
    });
  };
  const drop = () => { onChange(NO_EXTRAS); requestAnimationFrame(() => root.current?.querySelector("button")?.focus({ preventScroll: true })); };

  if (current) {
    const form = value.play && playForm(value.play.kind);
    return (
      <div ref={root} className="scroll-mt-20 scroll-mb-28">
        <fieldset className="unfold min-w-0"><div className="min-h-0 rounded-pond bg-raised/70 p-4 sm:p-5">
          <div className="mb-3.5 flex items-start gap-3">
            <span data-chosen className="z-1 shrink-0"><Mark icon={current.icon} tone={current.tone} className="size-9" /></span>
            <div className="min-w-0 flex-1 self-center leading-snug"><p className="font-semibold">{current.label}</p>{current.hint && <p className="text-sm text-muted">{current.hint}</p>}</div>
            <button type="button" onClick={drop} aria-label={w.drop} title={w.drop} className="pebble -mt-0.5 -mr-1 grid size-9 shrink-0 place-items-center text-muted hover:bg-surface hover:text-ink"><X className="size-4.5" aria-hidden /></button>
          </div>
          {value.poll && <PollEditor value={value.poll} onChange={(poll) => onChange({ ...value, poll })} />}
          {value.play && form && <form.Editor value={value.play.setting} onChange={(setting) => onChange({ ...value, play: { kind: form.kind, setting } })} error={error} />}
          {value.openTime && <CapsuleTime value={value.openTime} onChange={(openTime) => onChange({ ...value, openTime })} />}
          {error && <p role="alert" className="wobble mt-3 text-sm font-semibold text-danger">{error}</p>}
        </div></fieldset>
      </div>
    );
  }
  return (
    <div ref={root}>
      <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold"><Sparkles className="size-4 text-award" aria-hidden />{w.heading}<span className="font-normal text-muted">{w.hint}</span></p>
      <div className="flex flex-wrap gap-2">
        {choices.map(({ kind, icon: Icon, tone, label, hint, anonymous: allowed }, index) => {
          const off = anonymous && !allowed;
          return (
            <button key={kind} type="button" disabled={off} title={off ? w.notHere : hint} onClick={(event) => choose(kind, event.currentTarget)} style={{ "--tone": `var(--line-${tone})`, "--i": index } as CSSProperties}
              className="group rim flex h-10 items-center gap-2 rounded-drop px-3.5 text-[15px] font-medium transition-[scale] hover:[--rim:var(--tone)] active:scale-95 disabled:opacity-45 disabled:hover:[--rim:var(--rule)]">
              <Icon className="size-4.5 text-(--tone) transition-transform duration-300 group-enabled:group-hover:-rotate-8 group-enabled:group-hover:scale-115" strokeWidth={2.4} aria-hidden />{label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function CapsuleTime({ value, onChange }: { value: string; onChange: (local: string) => void }) {
  const lang = useLang();
  const w = extrasWords[lang];
  const [custom, setCustom] = useState(false);
  const [now] = useState(() => new Date());
  const times = PICKS.map((pick) => [pick, toLocalInput(pickedTime(pick, now))] as const);
  const picked: Pick | undefined = custom ? undefined : times.find(([, time]) => time === value)?.[0];
  const date = new Date(value);
  const pill = (on: boolean) => cn("rim h-10 rounded-drop px-3.5 text-[15px] font-medium transition-[scale] active:scale-95 hover:[--rim:var(--ink)]", on && "font-semibold [--fill:color-mix(in_srgb,var(--signal)_38%,var(--surface))] [--rim-w:2.2px] [--rim:var(--ink)]");
  return (
    <div role="group" aria-label={w.when}>
      <div className="flex flex-wrap gap-2">
        {times.map(([pick, time]) => <button key={pick} type="button" aria-pressed={picked === pick} onClick={() => { setCustom(false); onChange(time); }} className={pill(picked === pick)}>{w.picks[pick]}</button>)}
        <button type="button" aria-pressed={!picked} onClick={() => setCustom(true)} className={pill(!picked)}>{w.custom}</button>
      </div>
      {!picked && <Input type="datetime-local" value={value} min={toLocalInput(new Date(now.getTime() + SOONEST_MS))} onChange={(event) => { setCustom(true); if (event.target.value) onChange(event.target.value); }} aria-label={w.when} className="mt-3 h-11 max-w-72" />}
      {!Number.isNaN(date.getTime()) && <p className="mt-3 flex items-center gap-2 text-[15px] text-muted"><Hourglass key={value} className="turn-over size-4.5 shrink-0 text-(--line-6)" aria-hidden />{w.opens(new Intl.DateTimeFormat(lang === "zh" ? "zh-CN" : "en", { dateStyle: "long", timeStyle: "short" }).format(date))}</p>}
    </div>
  );
}

"use client";

import { Swords } from "lucide-react";
import { useRef, type CSSProperties } from "react";
import { Input } from "@/components/ui/field";
import { DEBATE, SIDE_COLOR, SIDES, type DebateSetting, type Side } from "@/lib/debate";
import { useLang } from "@/lib/i18n/client";
import { debateWords } from "@/lib/i18n/features/debate";
import type { PlayForm } from "@/lib/play";
import { cn, hasText } from "@/lib/utils";

const FIELD: Record<Side, "a" | "b"> = { A: "a", B: "b" };
const textOf = (setting: DebateSetting, side: Side) => { const text: unknown = setting?.[FIELD[side]]; return typeof text === "string" ? text : ""; };
const clean = (text: string) => text.replace(/\s+/g, " ").trim();
const pill = (on: boolean) => cn("rim h-10 rounded-drop px-3.5 text-[15px] font-medium transition-[scale] active:scale-95 hover:[--rim:var(--ink)]", on && "font-semibold [--fill:color-mix(in_srgb,var(--signal)_38%,var(--surface))] [--rim-w:2.2px] [--rim:var(--ink)]");

/** 直接写在擂台的两边，写的时候就看得到发出去是什么样子。 */
function Editor({ value, onChange, error }: { value: DebateSetting; onChange: (setting: DebateSetting) => void; error?: string }) {
  const w = debateWords[useLang()];
  const root = useRef<HTMLDivElement>(null);
  return (
    <>
      <div ref={root} className="arena grid rounded-pond sm:grid-cols-2" data-form style={{ "--side-a": SIDE_COLOR.A, "--side-b": SIDE_COLOR.B } as CSSProperties}>
        <span aria-hidden className="arena-water max-sm:hidden" style={{ width: "50%" }} />
        {SIDES.map((side, index) => {
          const text = textOf(value, side);
          const length = [...text].length;
          return (
            <label key={side} className={cn("relative block min-w-0 p-4 sm:p-5", index === 0 && "max-sm:bg-[color-mix(in_srgb,var(--side-a)_24%,var(--surface))]", index === 1 && "sm:text-right")}>
              <span className={cn("mb-2 flex items-baseline justify-between gap-2 text-sm font-semibold", index === 1 && "sm:flex-row-reverse")}>{w.side[side]}<span className={cn("font-normal text-ink/60 tabular-nums transition-opacity", length < 12 && "opacity-0")}>{w.count(length)}</span></span>
              <Input value={text} placeholder={w.sample[side]} autoComplete="off" enterKeyHint={index ? "done" : "next"} aria-invalid={(error && !hasText(text)) || undefined}
                onChange={(event) => onChange({ ...value, [FIELD[side]]: [...event.target.value].slice(0, DEBATE.length).join("") })}
                onKeyDown={(event) => { if (event.key === "Enter" && !event.nativeEvent.isComposing && !event.metaKey && !event.ctrlKey) { event.preventDefault(); if (!index) root.current?.querySelectorAll("input")[1]?.focus(); } }}
                className="h-11" inputClassName={cn("font-semibold", index === 1 && "sm:text-right")} />
            </label>
          );
        })}
      </div>
      <div role="group" aria-label={w.until} className="mt-4">
        <p className="mb-2 text-sm font-semibold">{w.until}</p>
        <div className="flex flex-wrap gap-2">{DEBATE.days.map((days) => <button key={days} type="button" aria-pressed={value?.days === days} onClick={() => onChange({ ...value, days })} className={pill(value?.days === days)}>{w.days(days)}</button>)}</div>
      </div>
    </>
  );
}

export const form: PlayForm<DebateSetting> | null = {
  icon: Swords, tone: 6, anonymous: true,
  label: (lang) => debateWords[lang].label,
  hint: (lang) => debateWords[lang].hint,
  start: () => ({ a: "", b: "", days: 3 }),
  check: (setting, lang) => {
    const w = debateWords[lang];
    const [a, b] = SIDES.map((side) => clean(textOf(setting, side)));
    if (!hasText(a) || !hasText(b)) return w.missing;
    if (a.toLowerCase() === b.toLowerCase()) return w.same;
    return [...a].length > DEBATE.length || [...b].length > DEBATE.length || !DEBATE.days.includes(setting.days) ? w.long : null;
  },
  send: (setting) => ({ a: clean(setting.a), b: clean(setting.b), days: setting.days }),
  Editor,
};

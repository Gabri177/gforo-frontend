"use client";

import { ChartNoAxesColumn, Plus, X } from "lucide-react";
import { useId, useRef, type KeyboardEvent } from "react";
import { Choose } from "@/components/ui/choose";
import { Input } from "@/components/ui/field";
import { useDictionary } from "@/lib/i18n/client";
import { NEW_POLL, POLL_DAYS, POLL_LIMITS, type PollDraft } from "@/lib/poll";

type Props = { value: PollDraft | null; onChange: (poll: PollDraft | null) => void; error?: string };

/** 发帖时顺便加一个投票。平时只是一个按钮。 */
export function PollEditor({ value, onChange, error }: Props) {
  const t = useDictionary();
  const id = useId();
  const list = useRef<HTMLOListElement>(null);
  const focus = (index: number) => requestAnimationFrame(() => list.current?.querySelectorAll("input")[index]?.focus());
  if (!value) {
    return (
      <button type="button" onClick={() => { onChange(NEW_POLL); focus(0); requestAnimationFrame(() => list.current?.closest("fieldset")?.scrollIntoView({ block: "center" })); }} className="-mt-1 flex h-10 items-center gap-2 rounded-drop px-3 text-[15px] font-semibold text-muted transition-colors hover:bg-raised hover:text-ink">
        <ChartNoAxesColumn className="size-4.5" strokeWidth={2.5} aria-hidden />{t.poll.add}
      </button>
    );
  }
  const { options } = value;
  const write = (index: number, text: string) => onChange({ ...value, options: options.map((option, at) => (at === index ? text : option)) });
  const add = () => { if (options.length < POLL_LIMITS.options) { onChange({ ...value, options: [...options, ""] }); focus(options.length); } };
  /** 写完一个按回车，去下一个；已经是最后一个就再加一个。 */
  const onKeyDown = (event: KeyboardEvent, index: number) => {
    if (event.key === "Enter" && !event.nativeEvent.isComposing && !event.metaKey && !event.ctrlKey) {
      event.preventDefault();
      if (index < options.length - 1) focus(index + 1);
      else if (options[index].trim()) add();
    } else if (event.key === "Backspace" && !options[index] && options.length > 2) {
      event.preventDefault();
      onChange({ ...value, options: options.filter((_, at) => at !== index) });
      focus(Math.max(0, index - 1));
    }
  };
  return (
    <fieldset className="unfold min-w-0"><div className="min-h-0 rounded-pond bg-raised/70 p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between">
        <p className="flex items-center gap-2 font-semibold"><ChartNoAxesColumn className="size-4.5 text-link" strokeWidth={2.5} aria-hidden />{t.poll.heading}</p>
        <button type="button" onClick={() => onChange(null)} aria-label={t.poll.drop} title={t.poll.drop} className="pebble -my-1 grid size-9 place-items-center text-muted hover:bg-surface hover:text-ink"><X className="size-4.5" aria-hidden /></button>
      </div>
      <ol ref={list} className="space-y-2">
        {options.map((option, index) => (
          <li key={index} className="flex items-center gap-1">
            <Input value={option} maxLength={POLL_LIMITS.text} aria-label={t.poll.option(index + 1)} placeholder={t.poll.option(index + 1)} autoComplete="off" enterKeyHint="next" onChange={(event) => write(index, event.target.value)} onKeyDown={(event) => onKeyDown(event, index)} className="h-11 flex-1" />
            {options.length > 2 && <button type="button" onClick={() => onChange({ ...value, options: options.filter((_, at) => at !== index) })} aria-label={t.poll.removeOption(index + 1)} className="pebble grid size-9 shrink-0 place-items-center text-muted hover:bg-surface hover:text-ink"><X className="size-4" aria-hidden /></button>}
          </li>
        ))}
      </ol>
      {options.length < POLL_LIMITS.options && <button type="button" onClick={add} className="mt-1.5 flex h-9 items-center gap-1.5 rounded-drop px-3 text-sm font-semibold text-link hover:underline"><Plus className="size-4" strokeWidth={2.5} aria-hidden />{t.poll.addOption}</button>}
      {error && <p role="alert" className="wobble mt-2 text-sm font-semibold text-danger">{error}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-3 text-[15px]">
        <label className="flex items-center gap-2"><input type="checkbox" checked={value.multiple} onChange={(event) => onChange({ ...value, multiple: event.target.checked })} />{t.poll.multiple}</label>
        <div className="flex items-center gap-2"><label htmlFor={id} className="shrink-0">{t.poll.until}</label><Choose id={id} value={String(value.days)} onChange={(days) => onChange({ ...value, days: Number(days) })} options={POLL_DAYS.map((days) => ({ value: String(days), label: t.poll.days(days) }))} className="h-10 w-36 text-[15px]" /></div>
      </div>
    </div></fieldset>
  );
}

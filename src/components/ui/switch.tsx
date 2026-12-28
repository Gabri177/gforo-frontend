"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type Props = { on: boolean; onChange: (on: boolean) => void; label: string; hint?: ReactNode; disabled?: boolean; /** 正在存 */ busy?: boolean; className?: string };

/** 一行开关：整行都能点。里面的水滴流到另一头，槽里跟着涨满颜色。 */
export function SwitchRow({ on, onChange, label, hint, disabled, busy, className }: Props) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-busy={busy || undefined} disabled={disabled} onClick={() => onChange(!on)}
      className={cn("group/switch flex w-full items-start gap-3.5 py-2.5 text-left disabled:cursor-not-allowed", className)}>
      <span className="min-w-0 flex-1 leading-snug"><span className="block font-semibold">{label}</span>{hint && <span className="mt-0.5 block text-[15px] text-muted">{hint}</span>}</span>
      <span aria-hidden className="switch mt-0.5"><span /></span>
    </button>
  );
}

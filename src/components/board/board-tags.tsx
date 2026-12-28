"use client";

import { DoorClosed, Tent, VenetianMask } from "lucide-react";
import { useLang } from "@/lib/i18n/client";
import { readingWords } from "@/lib/i18n/features/reading";
import { cn } from "@/lib/utils";

/** 匿名、快闪、已封存。ends 是“3 天后”这样的字，在服务端算好；封存了是空的。普通板块什么都不显示。 */
export function BoardTags({ anonymous, ends, closed, className }: { anonymous: boolean; ends: string | null; closed: boolean; className?: string }) {
  const w = readingWords[useLang()];
  if (!anonymous && !ends && !closed) return null;
  const tag = "inline-flex h-6 items-center gap-1 rounded-drop px-2 text-xs font-semibold whitespace-nowrap";
  return (
    <span className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {anonymous && <span className={tag} style={{ background: "color-mix(in srgb, var(--line-6) 16%, var(--surface))" }}><VenetianMask className="size-3.5" style={{ color: "var(--line-6)" }} aria-hidden />{w.anonymous}</span>}
      {ends && <span className={tag} style={{ background: "color-mix(in srgb, var(--line-1) 15%, var(--surface))" }}><Tent className="size-3.5" style={{ color: "var(--line-1)" }} aria-hidden />{w.popup} · {w.endsIn(ends)}</span>}
      {closed && <span className={cn(tag, "bg-raised text-muted")}><DoorClosed className="size-3.5" aria-hidden />{w.sealed}</span>}
    </span>
  );
}

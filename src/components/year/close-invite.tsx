"use client";

import { X } from "lucide-react";
import { useRef } from "react";
import { toast } from "sonner";
import { useLang } from "@/lib/i18n/client";
import { yearWords } from "@/lib/i18n/features/year";
import { drain, drainAside } from "@/lib/motion";
import { YEAR_CLOSED_COOKIE } from "@/lib/year";

export function CloseInvite({ year, aside }: { year: number; /** 是一排里的一张 */ aside: boolean }) {
  const w = yearWords[useLang()];
  const button = useRef<HTMLButtonElement>(null);
  const close = () => {
    document.cookie = `${YEAR_CLOSED_COOKIE}=${year}; path=/; max-age=${90 * 86_400}; samesite=lax`;
    (aside ? drainAside : drain)(button.current?.closest<HTMLElement>("[data-invite]") ?? null);
    toast(w.closed);
  };
  return <button ref={button} type="button" onClick={close} aria-label={w.close} title={w.close} className="relative z-10 grid size-11 shrink-0 place-items-center rounded-drop text-muted transition-colors hover:bg-raised hover:text-ink"><X className="size-4.5" aria-hidden /></button>;
}

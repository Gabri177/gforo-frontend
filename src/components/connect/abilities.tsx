"use client";

import { Check } from "lucide-react";
import { SCOPE_ICONS } from "@/components/tokens/scope-icons";
import { useLang } from "@/lib/i18n/client";
import { connectWords } from "@/lib/i18n/features/connect";
import { SCOPES, type Scope } from "@/lib/tokens";
import { cn } from "@/lib/utils";

type Props = { on: Scope[]; onChange: (next: Scope[], changed: Scope) => void; /** 这次新要的，标出来 */ fresh?: Scope[]; busy?: Scope | null; describedBy?: string; /** 单独摆在别处的，这里不列 */ apart?: Scope };

/** 能做的事，一样一滴，点一下打开或关掉。看帖一直开着：别的都要先看得到。 */
export function Abilities({ on, onChange, fresh = [], busy = null, describedBy, apart }: Props) {
  const w = connectWords[useLang()];
  return (
    <ul aria-describedby={describedBy} className="flex flex-wrap gap-2">
      {SCOPES.filter((scope) => scope !== apart).map((scope) => {
        const [Icon, tone] = SCOPE_ICONS[scope];
        const lit = on.includes(scope);
        return (
          <li key={scope}>
            <button type="button" role="switch" aria-checked={lit} aria-busy={busy === scope || undefined} aria-disabled={scope === "read" || undefined} title={scope === "read" ? w.alwaysRead : undefined}
              onClick={() => { if (scope !== "read" && !busy) onChange(SCOPES.filter((item) => (item === scope ? !lit : on.includes(item))), scope); }}
              className={cn("rim rounded-drop flex h-11 items-center gap-2 pr-4 pl-3 text-[15px] font-semibold transition-colors", lit ? "tint-signal text-ink" : "text-muted hover:text-ink", busy === scope && "opacity-60", scope === "read" && "cursor-default")}>
              <span aria-hidden className={cn("pebble grid size-6 place-items-center transition-colors", lit ? "bg-ink text-surface" : "bg-raised text-muted")}>
                {lit ? <Check className="pop size-3.5" strokeWidth={3.6} /> : <Icon className="size-3.5" strokeWidth={2.5} style={{ color: `var(--line-${tone})` }} />}
              </span>
              {w.can[scope]}
              {fresh.includes(scope) && <span className="rounded-drop -mr-1.5 bg-danger px-2 text-xs leading-5 text-surface">{w.ask.extra}</span>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

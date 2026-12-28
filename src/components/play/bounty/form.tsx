"use client";

import { useEffect, useEffectEvent, useId, useState } from "react";
import { BrickIcon } from "@/components/brick/brick-icon";
import { useUnread } from "@/components/shell/unread";
import { Input } from "@/components/ui/field";
import { Rolling } from "@/components/ui/rolling";
import { BOUNTY, type BountySetting } from "@/lib/bounty";
import { useLang } from "@/lib/i18n/client";
import { bountyWords } from "@/lib/i18n/features/bounty";
import type { PlayForm } from "@/lib/play";
import { cn, compactNumber } from "@/lib/utils";
import { Pile } from "./pile";

const pill = (on: boolean) => cn("rim h-10 min-w-13 rounded-drop px-3.5 text-[15px] font-medium tabular-nums transition-[scale] active:scale-95 hover:[--rim:var(--ink)] disabled:opacity-40 disabled:hover:[--rim:var(--field)]", on && "font-semibold [--fill:color-mix(in_srgb,var(--signal)_38%,var(--surface))] [--rim-w:2.2px] [--rim:var(--ink)]");
const amountOf = (setting: BountySetting) => (Number.isInteger(setting?.amount) ? setting.amount : 0);

/** 出多少砖、几天内选。左边的砖堆跟着变高变矮，下面写着发出后还剩多少。 */
function Editor({ value, onChange }: { value: BountySetting; onChange: (setting: BountySetting) => void }) {
  const lang = useLang();
  const w = bountyWords[lang];
  const id = useId();
  const { bricks } = useUnread();
  const balance = bricks?.balance ?? null;
  const amount = amountOf(value);
  const [custom, setCustom] = useState(amount > 0 && !BOUNTY.picks.includes(amount));
  const poor = balance !== null && balance < BOUNTY.least;
  const most = balance ?? BOUNTY.most;
  // 刚知道有多少砖：一开始选的那个付不起，就换成付得起的
  const fit = useEffectEvent(() => {
    if (balance === null || poor || amount <= balance) return;
    const affordable = BOUNTY.picks.filter((pick) => pick <= balance).at(-1) ?? BOUNTY.least;
    onChange({ ...value, amount: affordable });
  });
  useEffect(() => fit(), [balance]);

  if (poor) return <p className="rounded-stream bg-surface px-4.5 py-3 text-[15px]">{w.poor(balance)}</p>;
  return (
    <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
      <Pile amount={amount} className="w-24 shrink-0 max-sm:mx-auto" />
      <div className="min-w-0 flex-1 basis-64 space-y-4">
        <div role="group" aria-label={w.howMany}>
          <p className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 text-sm"><span className="font-semibold">{w.howMany}</span>
            {balance !== null && <span className="text-muted tabular-nums">{w.balance(compactNumber(balance, lang))}{amount >= BOUNTY.least && <Rolling value={balance - amount}>{w.after(compactNumber(balance - amount, lang))}</Rolling>}</span>}</p>
          <div className="flex flex-wrap items-center gap-2">
            {BOUNTY.picks.map((pick) => <button key={pick} type="button" aria-pressed={!custom && amount === pick} disabled={pick > most} onClick={() => { setCustom(false); onChange({ ...value, amount: pick }); }} className={pill(!custom && amount === pick)}>{pick}</button>)}
            {custom
              ? <Input id={id} type="text" inputMode="numeric" autoFocus onFocus={(event) => event.target.select()} aria-label={w.other} value={amount || ""} maxLength={7} autoComplete="off" onChange={(event) => onChange({ ...value, amount: Math.min(most, Number(event.target.value.replace(/\D/g, "")) || 0) })} className="h-10 w-26" inputClassName="px-3.5 text-[15px] tabular-nums" />
              : <button type="button" onClick={() => setCustom(true)} disabled={most <= BOUNTY.least} className={pill(false)}>{w.other}</button>}
          </div>
        </div>
        <div role="group" aria-label={w.until}>
          <p className="mb-2 text-sm font-semibold">{w.until}</p>
          <div className="flex flex-wrap gap-2">
            {BOUNTY.days.map((days) => <button key={days} type="button" aria-pressed={value?.days === days} onClick={() => onChange({ ...value, days })} className={pill(value?.days === days)}>{w.days(days)}</button>)}
          </div>
        </div>
      </div>
      <p className="basis-full text-sm text-muted">{w.rule}</p>
    </div>
  );
}

export const form: PlayForm<BountySetting> | null = {
  icon: BrickIcon, tone: 2, anonymous: false,
  label: (lang) => bountyWords[lang].label,
  hint: (lang) => bountyWords[lang].hint,
  start: () => ({ amount: 10, days: 7 }),
  check: (setting, lang) => (amountOf(setting) < BOUNTY.least || !BOUNTY.days.includes(setting.days) ? bountyWords[lang].tooFew : null),
  Editor,
};

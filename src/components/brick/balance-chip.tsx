"use client";

import { useUnread } from "@/components/shell/unread";
import { ReadyLink } from "@/components/ui/ready-link";
import { Rolling } from "@/components/ui/rolling";
import { useDictionary } from "@/lib/i18n/client";
import { BrickIcon } from "./brick-icon";

/** 我有几块砖。添了砖马上跟着变，点了去看明细。 */
export function BalanceChip() {
  const t = useDictionary();
  const { bricks } = useUnread();
  if (!bricks) return null;
  return (
    <ReadyLink href="/bricks" aria-label={t.proposals.balance(bricks.balance.toLocaleString("en-US"))} className="tint-signal inline-flex h-10 items-center gap-1.5 rounded-drop px-4 text-[15px] font-semibold tabular-nums transition-colors hover:bg-signal/45">
      <BrickIcon className="size-5" aria-hidden /><Rolling value={bricks.balance} />
    </ReadyLink>
  );
}

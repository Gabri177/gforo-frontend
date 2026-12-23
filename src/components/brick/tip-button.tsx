"use client";

import Link from "next/link";
import { Popover } from "radix-ui";
import { useState } from "react";
import { toast } from "sonner";
import { actionStyles } from "@/components/post/like-button";
import { useUnread } from "@/components/shell/unread";
import { Level, Splash } from "@/components/ui/liquid";
import { Rolling } from "@/components/ui/rolling";
import { useActionError } from "@/components/use-action-error";
import { useIntent } from "@/components/use-intent";
import { useSubmit } from "@/components/use-submit";
import { tip } from "@/lib/actions/bricks";
import { attempt } from "@/lib/attempt";
import { TIP_AMOUNTS } from "@/lib/bricks";
import { useDictionary } from "@/lib/i18n/client";
import { rememberIntent } from "@/lib/intent";
import { cn } from "@/lib/utils";
import { BrickIcon } from "./brick-icon";

type Props = {
  postId: number;
  /** 不填就是送给主楼 */
  commentId?: number;
  name: string; total: number; loginHref: string | null;
  /** 自己写的，或者作者注销了，就只显示收到多少 */
  canGive: boolean;
};

/** 送砖：点开选一个数就送出去，不用再确认。 */
export function TipButton({ postId, commentId, name, total, loginHref, canGive }: Props) {
  const t = useDictionary();
  const showError = useActionError();
  const { bricks, reload } = useUnread();
  const [open, setOpen] = useState(false);
  const [pending, run] = useSubmit();
  /** 正在送几块；刚送出去的那次，按钮上飘一个 +5 */
  const [sending, setSending] = useState(0);
  const [sent, setSent] = useState({ times: 0, amount: 0 });
  const intent = `tip-${postId}-${commentId ?? 0}`;
  useIntent(intent, !loginHref && canGive, () => setOpen(true));

  const label = total > 0 ? `${t.bricks.tip} (${t.bricks.received(total)})` : t.bricks.tip;
  const face = <><BrickIcon className="size-[18px]" /><span className="tabular-nums">{total > 0 ? <Rolling value={total} /> : <span className="max-[359px]:sr-only">{t.bricks.tip}</span>}</span></>;
  if (!canGive) return total > 0 ? <span title={t.bricks.received(total)} className={cn(actionStyles, "hover:bg-transparent hover:text-muted")}>{face}<span className="sr-only">{t.bricks.received(total)}</span></span> : null;
  if (loginHref) return <Link href={loginHref} data-ask="tip" data-intent={intent} onClick={() => rememberIntent(intent)} aria-label={label} className={actionStyles}>{face}</Link>;

  const balance = bricks?.balance ?? 0;
  const give = (amount: number) => run(async () => {
    const result = await attempt(tip({ postId, commentId, amount, requestId: crypto.randomUUID() }));
    reload();
    setSending(0);
    if (!result.ok) return showError(result);
    setOpen(false);
    setSent(({ times }) => ({ times: times + 1, amount }));
    toast.success(t.bricks.tipped(amount));
  }, () => setSending(amount));
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger aria-label={label} className={cn(actionStyles, "relative aria-expanded:bg-raised aria-expanded:text-ink")}>
        {face}
        {sent.times > 0 && <span key={sent.times} aria-hidden className="absolute top-1/2 left-5 text-award"><Splash /><span className="float-up text-base font-extrabold">+{sent.amount}</span></span>}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content side="top" align="center" sideOffset={6} collisionPadding={12} aria-label={t.bricks.tipTo(name)} className="panel sheet z-40 w-72 max-w-[calc(100vw-24px)] p-4 shadow-lift outline-none">
          <p className="font-semibold wrap-anywhere">{t.bricks.tipTo(name)}</p>
          <div className="mt-3 grid grid-cols-4 gap-2">
            {TIP_AMOUNTS.map((amount) => (
              <button key={amount} type="button" disabled={pending || amount > balance} onClick={() => give(amount)} aria-label={t.bricks.amount(amount)}
                aria-busy={sending === amount || undefined} className="relative isolate h-12 rounded-drop bg-raised text-lg font-bold tabular-nums transition-colors hover:bg-signal hover:text-on-signal disabled:not-aria-busy:opacity-40 disabled:hover:bg-raised disabled:hover:text-ink">{sending === amount && <Level value={0.88} color="var(--signal)" className="filling -z-1" />}{amount}</button>
            ))}
          </div>
          <p className="mt-3 flex justify-between gap-3 text-sm text-muted"><Rolling value={balance}>{t.bricks.have(balance)}</Rolling><Link href="/bricks" className="font-semibold text-link hover:underline">{t.bricks.earn}</Link></p>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

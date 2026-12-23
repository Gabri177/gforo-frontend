"use client";

import { Check, CheckCheck } from "lucide-react";
import { useUnread } from "@/components/shell/unread";
import { iconButtonStyles } from "@/components/shell/styles";
import { Button } from "@/components/ui/button";
import { useActionError } from "@/components/use-action-error";
import { useSubmit } from "@/components/use-submit";
import { readAllNotices, readNotice } from "@/lib/actions/notices";
import type { ActionResult } from "@/lib/actions/run";
import { attempt } from "@/lib/attempt";
import { useDictionary } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

function useRead(onRead?: () => void) {
  const showError = useActionError();
  const { reload } = useUnread();
  const [pending, run] = useSubmit();
  const read = (call: () => Promise<ActionResult>) => run(async () => {
    const result = await attempt(call());
    if (!result.ok) return showError(result);
    onRead?.();
    reload();
  });
  return [pending, read] as const;
}

/** onRead：在小窗里时，马上把那里的红点去掉。 */
export function ReadAll({ onRead }: { onRead?: () => void }) {
  const t = useDictionary();
  const { notices } = useUnread();
  const [pending, read] = useRead(onRead);
  if (!notices) return null;
  return <Button variant="ghost" size="sm" pending={pending} onClick={() => read(readAllNotices)}><CheckCheck className="size-4" aria-hidden />{t.notifications.readAll}</Button>;
}

/** 系统通知没有可以点进去的地方，用这个标为已读。小窗里地方小，只放一个勾。 */
export function ReadOne({ id, onRead }: { id: number; onRead?: () => void }) {
  const t = useDictionary();
  const [pending, read] = useRead(onRead);
  const mark = () => read(() => readNotice(id));
  if (onRead) return <button type="button" onClick={mark} disabled={pending} title={t.notifications.read} aria-label={t.notifications.read} className={cn(iconButtonStyles, "bg-surface disabled:opacity-50")}><Check className="size-[18px]" strokeWidth={2.4} aria-hidden /></button>;
  return <Button size="sm" pending={pending} onClick={mark}>{t.notifications.read}</Button>;
}

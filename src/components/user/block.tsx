"use client";

import { Ban, EyeOff } from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useActionError } from "@/components/use-action-error";
import { useSubmit } from "@/components/use-submit";
import { setBlocked } from "@/lib/actions/social";
import { attempt } from "@/lib/attempt";
import { useDictionary } from "@/lib/i18n/client";

export type Person = { id: number; name: string };

function useBlocking({ id, name }: Person) {
  const t = useDictionary();
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const change = (on: boolean, done?: () => void) => run(async () => {
    const result = await attempt(setBlocked(id, on));
    if (!result.ok) return showError(result, () => change(on, done));
    done?.();
    if (on) toast.success(t.social.blocked(name), { duration: 6000, action: { label: t.editor.undo, onClick: () => change(false) } });
    else toast.success(t.social.unblocked(name));
  }, done);
  return [pending, change] as const;
}

/** 拉黑之前说清楚会怎样。 */
export function BlockDialog({ person, open, onOpenChange }: { person: Person; open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useDictionary();
  const [pending, change] = useBlocking(person);
  return <ConfirmDialog open={open} onOpenChange={onOpenChange} pending={pending} onConfirm={() => change(true, () => onOpenChange(false))} action={t.social.block} icon={Ban} title={t.social.blockTitle(person.name)} body={t.social.blockBody} />;
}

export function UnblockButton({ person, className }: { person: Person; className?: string }) {
  const t = useDictionary();
  const [pending, change] = useBlocking(person);
  return <Button size="sm" className={className} pending={pending} onClick={() => change(false)}>{t.social.unblock}</Button>;
}

/** 拉黑了的人写的内容先收起来，想看再点开。 */
export function Folded({ name, number, children }: { name: string; number?: number; children: ReactNode }) {
  const t = useDictionary();
  const [open, setOpen] = useState(false);
  if (open) return children;
  return (
    <div className="flex min-h-9 items-center gap-2 text-sm text-muted">
      <EyeOff className="size-4 shrink-0" aria-hidden />
      <p className="min-w-0 truncate">{t.thread.hiddenReply(name)}</p>
      <button type="button" onClick={() => setOpen(true)} className="shrink-0 rounded-drop px-2 py-1.5 font-semibold text-link hover:underline">{t.thread.showIt}</button>
      {number !== undefined && <span aria-hidden className="ml-auto shrink-0 font-display text-xl leading-none font-extrabold text-muted/70 tabular-nums">{number}F</span>}
    </div>
  );
}

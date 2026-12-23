"use client";

import { Check, Flag } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Area } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useActionError } from "@/components/use-action-error";
import { useSubmit } from "@/components/use-submit";
import { submitReport } from "@/lib/actions/admin";
import { attempt } from "@/lib/attempt";
import { useDictionary } from "@/lib/i18n/client";
import { cn, hasText } from "@/lib/utils";

type Props = { kind: "post" | "comment" | "message"; id: number; open: boolean; onOpenChange: (open: boolean) => void };

/** 选一个原因就能提交，想多说几句再写。 */
export function ReportDialog({ kind, id, open, onOpenChange }: Props) {
  const t = useDictionary();
  const showError = useActionError();
  const [reason, setReason] = useState("");
  const [detail, setDetail] = useState("");
  const [pending, run] = useSubmit();
  const send = () => run(async () => {
    const result = await attempt(submitReport({ kind, id, reason: [reason, detail.trim()].filter(hasText).join("\n") }));
    if (!result.ok) return showError(result);
    onOpenChange(false);
    setReason("");
    setDetail("");
    toast.success(t.report.done);
  });
  return (
    <Modal open={open} onOpenChange={onOpenChange} title={kind === "message" ? t.report.message : t.report.title} icon={Flag} tone={8} className="max-w-md">
      <form onSubmit={(event) => { event.preventDefault(); send(); }} className="space-y-4">
        {kind === "message" && <p className="-mt-1 text-sm text-muted">{t.report.messageNote}</p>}
        <div role="radiogroup" aria-label={t.report.pick} className="flex flex-wrap gap-2">
          {t.report.reasons.map((text) => (
            <button key={text} type="button" role="radio" aria-checked={reason === text} onClick={() => setReason(text)}
              className={cn("flex h-10 items-center gap-1.5 rounded-drop rim px-4 text-[15px] font-medium hover:[--rim:var(--ink)]", reason === text && "tint-signal")}>{reason === text && <Check className="pop size-4" strokeWidth={3} aria-hidden />}{text}</button>
          ))}
        </div>
        <Area value={detail} onChange={(event) => setDetail(event.target.value)} maxLength={250} rows={3} aria-label={t.report.other} placeholder={t.report.other} />
        <div className="flex justify-end"><Button type="submit" variant="signal" pending={pending} disabled={!reason && !hasText(detail)}>{t.report.submit}</Button></div>
      </form>
    </Modal>
  );
}

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { BrickIcon } from "@/components/brick/brick-icon";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field, Input } from "@/components/ui/field";
import { useActionError } from "@/components/use-action-error";
import { useSubmit } from "@/components/use-submit";
import { grantBricks } from "@/lib/actions/bricks";
import { attempt } from "@/lib/attempt";
import { GRANT_LIMITS } from "@/lib/bricks";
import { useDictionary } from "@/lib/i18n/client";
import { hasText } from "@/lib/utils";

/** 发砖。没有 userId 就是发给所有人，发之前再问一次。 */
export function GrantForm({ userId, onDone }: { userId?: number; onDone?: () => void }) {
  const t = useDictionary();
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const [confirming, setConfirming] = useState<{ amount: number; note: string } | null>(null);
  // 网络断了再点一次，还是同一笔，不会发两遍；换了内容就是新的一笔
  const request = useRef({ content: "", id: "" });
  const min = userId === undefined ? 1 : -GRANT_LIMITS.amount;
  const schema = useMemo(() => {
    const range = t.validation.between(min, GRANT_LIMITS.amount);
    return z.object({
      amount: z.string().trim().regex(/^-?\d{1,5}$/, range).transform(Number).refine((n) => n !== 0 && n >= min && n <= GRANT_LIMITS.amount, range),
      note: z.string().trim().refine(hasText, t.validation.required).max(GRANT_LIMITS.note, t.validation.max(GRANT_LIMITS.note)),
    });
  }, [t, min]);
  const { register, handleSubmit, reset, formState: { errors } } = useForm({ resolver: zodResolver(schema), defaultValues: { amount: "", note: "" } });

  const grant = (values: { amount: number; note: string }) => run(async () => {
    const content = JSON.stringify([userId, values]);
    if (request.current.content !== content) request.current = { content, id: crypto.randomUUID() };
    const result = await attempt(grantBricks({ ...values, userId, requestId: request.current.id }));
    setConfirming(null);
    if (!result.ok) return showError(result);
    request.current = { content: "", id: "" };
    toast.success(userId === undefined ? t.admin.granted(result.data, values.amount) : t.admin.changed(result.data));
    reset();
    onDone?.();
  });
  return (
    <form onSubmit={(event) => void handleSubmit((values) => (userId === undefined ? setConfirming(values) : grant(values)))(event)} noValidate className="space-y-4">
      <Field id="grant-amount" label={t.admin.amount} hint={!errors.amount && userId !== undefined && t.admin.amountHint} error={errors.amount?.message}>
        <Input id="grant-amount" inputMode={min < 0 ? "text" : "numeric"} autoComplete="off" aria-invalid={!!errors.amount} aria-describedby={errors.amount && "grant-amount-error"} className="max-w-40" {...register("amount")} />
      </Field>
      <Field id="grant-note" label={t.admin.reason} error={errors.note?.message}>
        <Input id="grant-note" autoComplete="off" placeholder={t.admin.reasonHint} aria-invalid={!!errors.note} aria-describedby={errors.note && "grant-note-error"} {...register("note")} />
      </Field>
      <div className="flex justify-end"><Button type="submit" variant="signal" pending={pending}>{t.admin.grantIt}</Button></div>
      <ConfirmDialog open={confirming !== null} onOpenChange={(open) => !open && setConfirming(null)} pending={pending} onConfirm={() => confirming && grant(confirming)} tone="signal" icon={BrickIcon}
        title={t.admin.confirmAll(confirming?.amount ?? 0)} body={t.admin.confirmAllBody} action={t.admin.grantIt} />
    </form>
  );
}

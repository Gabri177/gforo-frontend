"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Hammer, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { useUnread } from "@/components/shell/unread";
import { Button } from "@/components/ui/button";
import { Area, Field, Input } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useActionError } from "@/components/use-action-error";
import { useIntent } from "@/components/use-intent";
import { useSubmit } from "@/components/use-submit";
import { proposeBoard } from "@/lib/actions/bricks";
import { attempt } from "@/lib/attempt";
import { PROPOSAL_LIMITS as MAX } from "@/lib/bricks";
import { useDictionary } from "@/lib/i18n/client";
import { errorText } from "@/lib/i18n/dictionaries";
import { hasText } from "@/lib/utils";

/** name：从“没有找到这个板块”点过来时，名字已经填好，窗口直接打开。 */
export function ProposeButton({ stake, name = "" }: { stake: number; name?: string }) {
  const t = useDictionary();
  const [open, setOpen] = useState(name !== "");
  useIntent("propose", true, () => setOpen(true));
  return (
    <>
      <Button variant="signal" onClick={() => setOpen(true)}><Plus className="size-[18px]" strokeWidth={2.8} aria-hidden />{t.proposals.add}</Button>
      <Modal open={open} onOpenChange={setOpen} title={t.proposals.heading} icon={Hammer} tone={2} className="max-w-md"><ProposeForm stake={stake} name={name} onDone={() => setOpen(false)} /></Modal>
    </>
  );
}

function ProposeForm({ stake, name, onDone }: { stake: number; name: string; onDone: () => void }) {
  const t = useDictionary();
  const showError = useActionError();
  const { reload } = useUnread();
  const [pending, run] = useSubmit();
  const schema = useMemo(() => {
    const text = (max: number) => z.string().trim().refine(hasText, t.validation.required).max(max, t.validation.max(max));
    return z.object({ name: text(MAX.name), description: text(MAX.description) });
  }, [t]);
  const { register, handleSubmit, setError, formState: { errors } } = useForm({ resolver: zodResolver(schema), defaultValues: { name: name.slice(0, MAX.name), description: "" } });
  const submit = handleSubmit((values) => run(async () => {
    const result = await attempt(proposeBoard(values));
    // 名字已经有人用了
    if (!result.ok) return result.code === 70024 || result.code === 70025 ? setError("name", { message: errorText(t, result.code) }, { shouldFocus: true }) : showError(result);
    reload();
    toast.success(t.proposals.proposed);
    onDone();
  }));
  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <Field id="proposal-name" label={t.proposals.name} error={errors.name?.message}>
        <Input id="proposal-name" autoComplete="off" autoFocus={!name} placeholder={t.proposals.nameHint} aria-invalid={!!errors.name} aria-describedby={errors.name && "proposal-name-error"} {...register("name")} />
      </Field>
      <Field id="proposal-about" label={t.proposals.description} error={errors.description?.message}>
        <Area id="proposal-about" rows={3} autoFocus={!!name} placeholder={t.proposals.descriptionHint} aria-invalid={!!errors.description} aria-describedby={errors.description && "proposal-about-error"} {...register("description")} />
      </Field>
      <Button type="submit" variant="signal" size="lg" className="w-full" pending={pending}>{t.proposals.submit(stake)}</Button>
    </form>
  );
}

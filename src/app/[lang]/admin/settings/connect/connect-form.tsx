"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Clock, Info } from "lucide-react";
import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Heading } from "@/components/ui/heading";
import { useActionError } from "@/components/use-action-error";
import { useSubmit } from "@/components/use-submit";
import { saveConnectSettings } from "@/lib/actions/connect";
import { attempt } from "@/lib/attempt";
import { CONNECT_LIMITS, type ConnectSettings } from "@/lib/connect";
import { useDictionary, useLang } from "@/lib/i18n/client";
import { connectWords } from "@/lib/i18n/features/connect";

export function ConnectSettingsForm({ settings }: { settings: ConnectSettings }) {
  const t = useDictionary();
  const w = connectWords[useLang()].admin;
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const schema = useMemo(() => {
    const days = (max: number) => z.number({ error: t.validation.required }).int().min(1, t.validation.required).max(max, w.most(max));
    return z.object({ idleDays: days(CONNECT_LIMITS.idle), ageDays: days(CONNECT_LIMITS.age) }).refine((value) => value.idleDays <= value.ageDays, { path: ["idleDays"], message: w.order });
  }, [t, w]);
  const { register, handleSubmit, formState: { errors, isDirty } } = useForm({ resolver: zodResolver(schema), defaultValues: { idleDays: settings.idleDays, ageDays: settings.ageDays } });
  const submit = handleSubmit((values) => run(async () => {
    const result = await attempt(saveConnectSettings(values));
    if (result.ok) toast.success(w.saved);
    else showError(result);
  }));
  const field = (name: "idleDays" | "ageDays", label: string, hint: string, max: number) => (
    <Field id={name} label={label} hint={!errors[name] && hint} error={errors[name]?.message}>
      <Input id={name} type="number" inputMode="numeric" min={1} max={max} className="max-w-40" inputClassName="tabular-nums" aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `${name}-error` : `${name}-hint`} {...register(name, { valueAsNumber: true })} />
    </Field>
  );
  return (
    <form onSubmit={submit} noValidate autoComplete="off" data-unsaved={isDirty || undefined} className="panel space-y-5 p-5 sm:p-7">
      <Heading icon={Clock} tone={3}>{w.formHeading}</Heading>
      {field("idleDays", w.idle, w.idleHint(settings.idleDefault), CONNECT_LIMITS.idle)}
      {field("ageDays", w.age, w.ageHint(settings.ageDefault), CONNECT_LIMITS.age)}
      <p className="flex items-start gap-2 text-sm leading-relaxed text-muted"><Info className="mt-0.5 size-4 shrink-0" aria-hidden />{w.now}</p>
      <Button type="submit" variant="signal" size="lg" pending={pending}>{t.mail.save}</Button>
    </form>
  );
}

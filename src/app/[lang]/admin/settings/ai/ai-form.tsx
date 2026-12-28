"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ExternalLink, KeyRound, ListChecks } from "lucide-react";
import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button, buttonStyles } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Heading } from "@/components/ui/heading";
import { useActionError } from "@/components/use-action-error";
import { useSubmit } from "@/components/use-submit";
import { saveAiSettings } from "@/lib/actions/summary";
import type { AiSettings } from "@/lib/api/types";
import { attempt } from "@/lib/attempt";
import { useDictionary, useLang } from "@/lib/i18n/client";
import { errorText } from "@/lib/i18n/dictionaries";
import { summaryWords } from "@/lib/i18n/features/summary";
import { cn } from "@/lib/utils";

const CONSOLE = "https://platform.claude.com/";
/** 密钥没填、密钥不对、这把密钥用不了这个模型 */
const [KEY_REQUIRED, KEY_REJECTED, NO_MODEL] = [70231, 70232, 70233];
const DAY_MAX = 10_000;

export function AiSteps() {
  const w = summaryWords[useLang()].admin;
  return (
    <section className="panel p-5 sm:p-7">
      <Heading icon={ListChecks} tone={5}>{w.stepsHeading}</Heading>
      <ol className="mt-5 space-y-5">
        {w.steps.map((text, index) => (
          <li key={text} className="flex gap-3.5">
            <span aria-hidden data-shape={index % 4} className="pebble grid size-8 shrink-0 place-items-center bg-signal font-display font-extrabold text-on-signal">{index + 1}</span>
            <div className="min-w-0 flex-1 pt-1 leading-relaxed">{text}{index === 0 && <div><a href={CONSOLE} target="_blank" rel="noreferrer" className={buttonStyles({ size: "sm", className: "mt-2.5" })}>{w.openConsole}<ExternalLink className="size-3.5" aria-hidden /></a></div>}</div>
          </li>
        ))}
      </ol>
      <p className="mt-5 text-sm leading-relaxed text-muted">{w.sent}</p>
    </section>
  );
}

export function AiSettingsForm({ settings, className }: { settings: AiSettings; className?: string }) {
  const t = useDictionary();
  const w = summaryWords[useLang()].admin;
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const schema = useMemo(() => z.object({
    key: z.string().trim().max(300, t.validation.max(300)),
    model: z.string(),
    dayMax: z.number({ error: t.validation.required }).int().min(1, t.validation.required).max(DAY_MAX, t.validation.max(DAY_MAX)),
    enabled: z.boolean(),
  }), [t]);
  const { register, handleSubmit, setError, formState: { errors, isDirty } } = useForm({
    resolver: zodResolver(schema),
    // 第一次来填的人，填完就是想打开
    defaultValues: { key: "", model: settings.model, dayMax: settings.dayMax, enabled: settings.enabled || !settings.keySet },
  });
  const submit = handleSubmit((values) => {
    if (values.enabled && !settings.keySet && !values.key) return setError("key", { message: t.validation.required }, { shouldFocus: true });
    run(async () => {
      const result = await attempt(saveAiSettings(values));
      if (result.ok) return void toast.success(values.enabled ? w.turnedOn : w.turnedOff);
      if (result.code === KEY_REQUIRED || result.code === KEY_REJECTED) setError("key", { message: errorText(t, result.code) }, { shouldFocus: true });
      else if (result.code === NO_MODEL) setError("model", { message: errorText(t, result.code) });
      else showError(result);
    });
  });
  return (
    <form onSubmit={submit} noValidate autoComplete="off" data-unsaved={isDirty || undefined} className={cn("panel space-y-5 p-5 sm:p-7", className)}>
      <Heading icon={KeyRound} tone={3}>{w.formHeading}</Heading>
      <Field id="ai-key" label={w.key} hint={!errors.key && w.keyHint} error={errors.key?.message}>
        <Input id="ai-key" type="password" autoComplete="new-password" aria-invalid={!!errors.key} aria-describedby={errors.key ? "ai-key-error" : "ai-key-hint"} placeholder={settings.keySet ? t.mail.passwordSet : t.mail.passwordUnset} {...register("key")} />
      </Field>
      <fieldset>
        <legend className="mb-2 font-semibold">{w.model}</legend>
        <div className="space-y-1">
          {settings.models.map((model) => (
            <label key={model} className="wash flex cursor-pointer items-center gap-3 px-3.5 py-2.5">
              <input type="radio" value={model} {...register("model")} />
              <span className="leading-snug"><span className="block font-semibold">{w.models[model]?.[0] ?? model}</span><span className="text-sm text-muted">{w.models[model]?.[1]}</span></span>
            </label>
          ))}
        </div>
        {errors.model && <p role="alert" className="mt-1.5 text-sm font-semibold text-danger">{errors.model.message}</p>}
      </fieldset>
      <Field id="ai-day-max" label={w.dayMax} hint={!errors.dayMax && w.dayMaxHint} error={errors.dayMax?.message}>
        <Input id="ai-day-max" type="number" inputMode="numeric" min={1} max={DAY_MAX} className="max-w-40" inputClassName="tabular-nums" aria-invalid={!!errors.dayMax} aria-describedby={errors.dayMax ? "ai-day-max-error" : "ai-day-max-hint"} {...register("dayMax", { valueAsNumber: true })} />
      </Field>
      <label className="flex cursor-pointer items-start gap-3"><input type="checkbox" className="mt-0.5" {...register("enabled")} /><span className="leading-snug"><span className="block font-semibold">{w.enable}</span><span className="text-sm text-muted">{w.enableHint}</span></span></label>
      <div className="flex justify-end"><Button type="submit" variant="signal" pending={pending} disabled={!isDirty}>{pending ? w.checking : t.settings.save}</Button></div>
    </form>
  );
}

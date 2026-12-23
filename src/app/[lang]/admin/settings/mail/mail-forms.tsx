"use client";

import { Mailbox, Send } from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState, useTransition, type FormEvent } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Choose } from "@/components/ui/choose";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { useActionError } from "@/components/use-action-error";
import { saveMailSettings, sendTestMail } from "@/lib/actions/mail";
import type { MailEncryption, MailSettings } from "@/lib/api/types";
import { attempt } from "@/lib/attempt";
import { useDictionary } from "@/lib/i18n/client";
import { Heading } from "@/components/ui/heading";

const PRESETS: { name: string; host: string; port: string; encryption: MailEncryption }[] = [
  { name: "Gmail", host: "smtp.gmail.com", port: "587", encryption: "STARTTLS" },
  { name: "QQ", host: "smtp.qq.com", port: "465", encryption: "SSL" },
  { name: "163", host: "smtp.163.com", port: "465", encryption: "SSL" },
];

export function MailSettingsForm({ settings }: { settings: MailSettings }) {
  const t = useDictionary();
  const showError = useActionError();
  const [pending, startTransition] = useTransition();
  const saved = {
    host: settings.host ?? "", port: settings.port ? String(settings.port) : "587", encryption: settings.encryption ?? "STARTTLS",
    username: settings.username ?? "", password: "", fromName: settings.fromName ?? "",
  };
  const schema = useMemo(() => z.object({
    host: z.string().trim().min(1, t.validation.required).max(255, t.validation.max(255)),
    port: z.string().trim().refine((value) => /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 65535, t.validation.port),
    encryption: z.enum(["STARTTLS", "SSL", "NONE"]),
    username: z.string().trim().min(1, t.validation.required).max(255, t.validation.max(255)),
    password: z.string().max(255, t.validation.max(255)),
    fromName: z.string().trim().max(100, t.validation.max(100)),
  }), [t]);
  const { register, control, handleSubmit, setValue, setError, formState: { errors, isDirty } } = useForm({ resolver: zodResolver(schema), defaultValues: saved });
  const [host, port, encryption, username] = useWatch({ control, name: ["host", "port", "encryption", "username"] });
  const accountChanged = host !== saved.host || port !== saved.port || encryption !== saved.encryption || username !== saved.username;
  const needsPassword = !settings.passwordSet || accountChanged;

  const submit = handleSubmit((values) => {
    if (needsPassword && !values.password) {
      setError("password", { message: settings.passwordSet ? t.mail.passwordAgain : t.validation.required }, { shouldFocus: true });
      return;
    }
    startTransition(async () => {
      const result = await attempt(saveMailSettings({ ...values, port: Number(values.port) }));
      if (!result.ok) return showError(result);
      toast.success(t.mail.saved);
    });
  });

  const applyPreset = (preset: (typeof PRESETS)[number]) => {
    for (const key of ["host", "port", "encryption"] as const) setValue(key, preset[key], { shouldDirty: true, shouldValidate: true });
  };

  return (
    <form onSubmit={submit} noValidate autoComplete="off" className="panel space-y-5 p-5 sm:p-7">
      <Heading icon={Mailbox} tone={7}>{t.mail.accountHeading}</Heading>
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-sm font-bold">{t.mail.preset}</span>
        {PRESETS.map((preset) => (
          <Button key={preset.name} size="sm" aria-pressed={host === preset.host} className="aria-pressed:[--rim-w:2.2px] aria-pressed:[--rim:var(--ink)]" onClick={() => applyPreset(preset)}>{preset.name}</Button>
        ))}
      </div>
      <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_7rem_10rem]">
        <Field id="mail-host" label={t.mail.host} error={errors.host?.message}>
          <Input id="mail-host" placeholder="smtp.example.com" spellCheck={false} aria-invalid={!!errors.host} {...register("host")} />
        </Field>
        <Field id="mail-port" label={t.mail.port} error={errors.port?.message}>
          <Input id="mail-port" inputMode="numeric" aria-invalid={!!errors.port} {...register("port")} />
        </Field>
        <Field id="mail-encryption" label={t.mail.encryption}>
          <Controller control={control} name="encryption" render={({ field }) => <Choose id="mail-encryption" value={field.value} onChange={field.onChange} options={[{ value: "STARTTLS", label: "STARTTLS" }, { value: "SSL", label: "SSL / TLS" }, { value: "NONE", label: t.mail.none }]} />} />
        </Field>
      </div>
      <Field id="mail-username" label={t.mail.username} error={errors.username?.message}>
        <Input id="mail-username" type="email" placeholder="forum@example.com" autoComplete="off" spellCheck={false} aria-invalid={!!errors.username} {...register("username")} />
      </Field>
      <Field id="mail-password" label={t.mail.password} error={errors.password?.message} hint={t.mail.passwordHint}>
        <Input id="mail-password" type="password" autoComplete="new-password" aria-invalid={!!errors.password} aria-describedby="mail-password-hint"
          placeholder={!settings.passwordSet ? t.mail.passwordUnset : accountChanged ? "" : t.mail.passwordSet} {...register("password")} />
      </Field>
      <Field id="mail-from" label={t.mail.fromName} error={errors.fromName?.message}>
        <Input id="mail-from" placeholder="Gforo" autoComplete="off" aria-invalid={!!errors.fromName} {...register("fromName")} />
      </Field>
      <div className="flex flex-wrap items-center justify-end gap-3">
        {isDirty && <p className="text-sm text-muted">{t.mail.testDirty}</p>}
        <Button type="submit" variant="signal" pending={pending} disabled={!isDirty}>{t.mail.save}</Button>
      </div>
    </form>
  );
}

export function TestMailForm({ disabled }: { disabled: boolean }) {
  const t = useDictionary();
  const showError = useActionError();
  const [to, setTo] = useState("");
  const [pending, startTransition] = useTransition();
  const [outcome, setOutcome] = useState<{ ok: boolean; text: string } | null>(null);

  const send = (event: FormEvent) => {
    event.preventDefault();
    if (!z.email().safeParse(to.trim()).success) return setOutcome({ ok: false, text: t.validation.email });
    setOutcome(null);
    startTransition(async () => {
      const result = await attempt(sendTestMail(to));
      if (!result.ok) return showError(result);
      setOutcome(result.data.success ? { ok: true, text: t.mail.testOk(to.trim()) } : { ok: false, text: result.data.message ? t.mail.testFailed(result.data.message) : t.errors.generic });
    });
  };

  return (
    <form onSubmit={send} noValidate className="panel p-5 sm:p-7">
      <Heading icon={Send} tone={3}>{t.mail.testHeading}</Heading>
      <p className="mt-1 mb-4 text-muted">{t.mail.testIntro}</p>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end lg:flex-col lg:items-stretch">
        <Field id="mail-test-to" label={t.mail.testTo} className="flex-1">
          <Input id="mail-test-to" type="email" value={to} onChange={(event) => setTo(event.target.value)} placeholder="you@example.com" disabled={disabled} aria-describedby="mail-test-result" />
        </Field>
        <Button type="submit" pending={pending} disabled={disabled || !to.trim()} className="h-11">{pending ? t.mail.testSending : t.mail.testSend}</Button>
      </div>
      <p id="mail-test-result" role="status" className={`mt-3 font-semibold wrap-anywhere empty:hidden ${outcome?.ok ? "text-ok" : "text-danger"}`}>{outcome?.text}</p>
    </form>
  );
}

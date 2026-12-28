"use client";

import { ExternalLink, KeyRound, ListChecks } from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, type ReactNode } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button, buttonStyles } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Heading } from "@/components/ui/heading";
import { useActionError } from "@/components/use-action-error";
import { useDone } from "@/components/use-done";
import { useSubmit } from "@/components/use-submit";
import { saveGoogleSettings } from "@/lib/actions/google";
import type { GoogleSettings } from "@/lib/api/types";
import { attempt } from "@/lib/attempt";
import { useDictionary } from "@/lib/i18n/client";
import { errorText } from "@/lib/i18n/dictionaries";
import { copyText } from "@/lib/share";
import { cn } from "@/lib/utils";

const CLIENTS_PAGE = "https://console.developers.google.com/auth/clients";
const AUDIENCE_PAGE = "https://console.developers.google.com/auth/audience";
/** 和后端 GoogleSettings 里的一样 */
const CLIENT_ID = /^[\w.-]+\.apps\.googleusercontent\.com$/;
const [REJECTED, SECRET_REQUIRED] = [70050, 70051];

/** 谷歌只收 https 的网址，本机除外。 */
const refused = (callback: string) => {
  const { protocol, hostname } = new URL(callback);
  return protocol !== "https:" && hostname !== "localhost" && hostname !== "127.0.0.1";
};

/** 在谷歌那边要做的几步。这个网站自己的网址已经写好，复制过去就行。 */
export function GoogleSteps({ callback }: { callback: string }) {
  const t = useDictionary();
  const [copied, flash] = useDone();
  const copy = async () => { if (await copyText(callback)) flash(); else toast.error(t.thread.copyFailed); };
  const outside = (href: string, text: string) => <a href={href} target="_blank" rel="noreferrer" className={buttonStyles({ size: "sm", className: "mt-2.5" })}>{text}<ExternalLink className="size-3.5" aria-hidden /></a>;
  const steps: { text: string; more?: ReactNode }[] = [
    { text: t.google.steps[0], more: outside(CLIENTS_PAGE, t.google.openClients) },
    { text: t.google.steps[1] },
    {
      text: t.google.steps[2],
      more: (
        <>
          <div className="mt-2.5 flex items-center gap-2 rounded-stream bg-raised py-2 pr-2 pl-4">
            <code className="min-w-0 flex-1 font-mono text-[13px] leading-snug wrap-anywhere select-all">{callback}</code>
            <Button size="sm" variant="signal" done={copied} onClick={() => void copy()}>{copied ? t.admin.copied : t.admin.copy}</Button>
          </div>
          {refused(callback) && <p className="mt-2 text-sm font-semibold text-danger">{t.google.needsHttps}</p>}
        </>
      ),
    },
    { text: t.google.steps[3] },
    { text: t.google.steps[4], more: outside(AUDIENCE_PAGE, t.google.openAudience) },
  ];
  return (
    <section className="panel p-5 sm:p-7">
      <Heading icon={ListChecks} tone={5}>{t.google.stepsHeading}</Heading>
      <ol className="mt-5 space-y-5">
        {steps.map(({ text, more }, index) => (
          <li key={text} className="flex gap-3.5">
            <span aria-hidden data-shape={index % 4} className="pebble grid size-8 shrink-0 place-items-center bg-signal font-display font-extrabold text-on-signal">{index + 1}</span>
            <div className="min-w-0 flex-1 pt-1 leading-relaxed">{text}{more && <div>{more}</div>}</div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function GoogleSettingsForm({ settings, className }: { settings: GoogleSettings; className?: string }) {
  const t = useDictionary();
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const schema = useMemo(() => z.object({
    clientId: z.string().trim().min(1, t.validation.required).regex(CLIENT_ID, t.google.clientIdWrong),
    clientSecret: z.string().trim().max(200, t.validation.max(200)),
    enabled: z.boolean(),
  }), [t]);
  // 第一次来填的人，填完就是想打开
  const saved = { clientId: settings.clientId, clientSecret: "", enabled: settings.enabled || !settings.secretSet };
  const { register, control, handleSubmit, setError, formState: { errors, isDirty } } = useForm({ resolver: zodResolver(schema), defaultValues: saved });
  const clientId = useWatch({ control, name: "clientId" }).trim();
  const keepsSecret = settings.secretSet && clientId === settings.clientId;
  const submit = handleSubmit((values) => {
    if (!keepsSecret && !values.clientSecret) return setError("clientSecret", { message: settings.secretSet ? t.google.secretAgain : t.validation.required }, { shouldFocus: true });
    run(async () => {
      const result = await attempt(saveGoogleSettings(values));
      if (result.ok) return void toast.success(values.enabled ? t.google.turnedOn : t.google.turnedOff);
      if (result.code === REJECTED || result.code === SECRET_REQUIRED) setError("clientSecret", { message: errorText(t, result.code) }, { shouldFocus: true });
      else showError(result);
    });
  });
  return (
    <form onSubmit={submit} noValidate autoComplete="off" className={cn("panel space-y-5 p-5 sm:p-7", className)}>
      <Heading icon={KeyRound} tone={3}>{t.google.keysHeading}</Heading>
      <Field id="google-client" label={t.google.clientId} error={errors.clientId?.message}>
        <Input id="google-client" placeholder="123456-abc.apps.googleusercontent.com" autoComplete="off" autoCapitalize="none" spellCheck={false} aria-invalid={!!errors.clientId} aria-describedby={errors.clientId && "google-client-error"} {...register("clientId")} />
      </Field>
      <Field id="google-secret" label={t.google.secret} hint={!errors.clientSecret && t.google.secretHint} error={errors.clientSecret?.message}>
        <Input id="google-secret" type="password" autoComplete="new-password" aria-invalid={!!errors.clientSecret} aria-describedby={errors.clientSecret ? "google-secret-error" : "google-secret-hint"} placeholder={keepsSecret ? t.mail.passwordSet : settings.secretSet ? "" : t.mail.passwordUnset} {...register("clientSecret")} />
      </Field>
      <label className="flex cursor-pointer items-start gap-3"><input type="checkbox" className="mt-0.5" {...register("enabled")} /><span className="leading-snug"><span className="block font-semibold">{t.google.enable}</span><span className="text-sm text-muted">{t.google.enableHint}</span></span></label>
      <div className="flex flex-wrap items-center justify-end gap-3">
        <Button type="submit" variant="signal" pending={pending} disabled={!isDirty}>{pending ? t.google.checking : t.settings.save}</Button>
      </div>
    </form>
  );
}

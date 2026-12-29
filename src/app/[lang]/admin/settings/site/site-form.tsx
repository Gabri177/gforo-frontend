"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Clock, Globe, Info } from "lucide-react";
import { useMemo } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Heading } from "@/components/ui/heading";
import { useActionError } from "@/components/use-action-error";
import { useSubmit } from "@/components/use-submit";
import { saveSiteSettings } from "@/lib/actions/site";
import { attempt } from "@/lib/attempt";
import { useDictionary, useLang } from "@/lib/i18n/client";
import { siteWords } from "@/lib/i18n/features/site";
import { isPublicAddress, SITE_LIMITS, SITE_TIMES, tidyAddress, type SiteSettings, type SiteTime } from "@/lib/site-address";

/** here 是管理员现在打开的网址。 */
export function SiteSettingsForm({ settings, here }: { settings: SiteSettings; here: string }) {
  const t = useDictionary();
  const w = siteWords[useLang()];
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const schema = useMemo(() => {
    const time = (key: SiteTime) => {
      const [min, max] = SITE_LIMITS[key];
      return z.number({ error: w.range(min, max) }).int(w.range(min, max)).min(min, w.range(min, max)).max(max, w.range(min, max));
    };
    return z.object({
      address: z.string().trim().max(200, t.validation.max(200)).refine((value) => !value || tidyAddress(value) !== null, w.wrong),
      codeMinutes: time("codeMinutes"), mailMinutes: time("mailMinutes"), loginTries: time("loginTries"), usernameDays: time("usernameDays"), emailDays: time("emailDays"),
    });
  }, [t, w]);
  const { address: saved, codeMinutes, mailMinutes, loginTries, usernameDays, emailDays } = settings;
  const { register, control, handleSubmit, setValue, formState: { errors, isDirty } } = useForm({ resolver: zodResolver(schema), defaultValues: { address: saved ?? "", codeMinutes, mailMinutes, loginTries, usernameDays, emailDays } });
  const address = tidyAddress(useWatch({ control, name: "address" }));
  const fill = (value: string) => setValue("address", value, { shouldDirty: true, shouldValidate: true });
  const typed = register("address");
  // 一次只提醒最要紧的一件
  const note = !address || errors.address ? null : !isPublicAddress(address) ? w.local : address.startsWith("http:") ? w.plain : address !== here && address !== saved ? w.other(here) : null;
  const submit = handleSubmit((values) => run(async () => {
    const result = await attempt(saveSiteSettings(values));
    if (result.ok) toast.success(w.saved);
    else showError(result);
  }));
  return (
    <form onSubmit={submit} noValidate autoComplete="off" data-unsaved={isDirty || undefined} className="panel space-y-5 p-5 sm:p-7">
      <Heading icon={Globe} tone={3}>{w.addressHeading}</Heading>
      <div>
        <Field id="site-address" label={w.address} hint={!errors.address && w.addressHint} error={errors.address?.message}>
          <Input id="site-address" type="url" inputMode="url" placeholder="https://forum.example.com" autoCapitalize="none" spellCheck={false} aria-invalid={!!errors.address} aria-describedby={`${errors.address ? "site-address-error" : "site-address-hint"} site-address-note`}
            {...typed} onBlur={(event) => { void typed.onBlur(event); const tidy = tidyAddress(event.target.value); if (tidy && tidy !== event.target.value) fill(tidy); }} />
        </Field>
        {address !== here && <Button size="sm" className="mt-3" onClick={() => fill(here)}>{w.useThis}</Button>}
        <p id="site-address-note" role="status" className="mt-3 flex items-start gap-2 text-sm leading-relaxed font-semibold empty:hidden">{note && <><Info className="mt-0.5 size-4 shrink-0" aria-hidden /><span className="min-w-0 wrap-anywhere">{note}</span></>}</p>
      </div>
      <Heading icon={Clock} tone={7} className="pt-2">{w.timesHeading}</Heading>
      <div className="grid gap-5 sm:grid-cols-2">
        {SITE_TIMES.map((key) => (
          <Field key={key} id={key} label={w.time[key]} hint={!errors[key] && w.hint[key]} error={errors[key]?.message}>
            <span className="flex items-center gap-2.5">
              <Input id={key} type="number" inputMode="numeric" min={SITE_LIMITS[key][0]} max={SITE_LIMITS[key][1]} className="w-full max-w-36" inputClassName="tabular-nums" aria-invalid={!!errors[key]} aria-describedby={errors[key] ? `${key}-error` : `${key}-hint`} {...register(key, { valueAsNumber: true })} />
              <span aria-hidden className="text-muted">{w.unit[key]}</span>
            </span>
          </Field>
        ))}
      </div>
      <div className="flex justify-end"><Button type="submit" variant="signal" pending={pending} disabled={!isDirty}>{t.settings.save}</Button></div>
    </form>
  );
}

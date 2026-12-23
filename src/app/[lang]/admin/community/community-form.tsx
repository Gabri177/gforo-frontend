"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ExternalLink, Gauge, MessageSquareOff, ScrollText, ShieldCheck } from "lucide-react";
import { useMemo } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Area, Field, Input } from "@/components/ui/field";
import { Mark, type Icon } from "@/components/ui/mark";
import { useActionError } from "@/components/use-action-error";
import { useLeaveWarning } from "@/components/use-leave-warning";
import { useSubmit } from "@/components/use-submit";
import { saveCommunity } from "@/lib/actions/admin";
import type { CommunitySettings } from "@/lib/api/types";
import { attempt } from "@/lib/attempt";
import { BUILT_IN, COMMUNITY_LIMITS } from "@/lib/community";
import { useDictionary, useLang } from "@/lib/i18n/client";

const Heading = ({ icon, tone, children }: { icon: Icon; tone: number; children: string }) => <h2 className="flex items-center gap-2.5 text-lg font-bold"><Mark icon={icon} tone={tone} className="size-9" />{children}</h2>;

export function CommunityForm({ settings }: { settings: CommunitySettings }) {
  const t = useDictionary();
  const lang = useLang();
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const schema = useMemo(() => {
    const upTo = (max: number) => {
      const message = t.admin.limitRange(max);
      return z.number(message).int(message).min(1, message).max(max, message);
    };
    const [rate, day] = [upTo(COMMUNITY_LIMITS.rate), upTo(COMMUNITY_LIMITS.day)];
    const text = (max: number) => z.string().max(max, t.validation.max(max));
    return z.object({ posts: rate, replies: rate, messages: rate, dayPosts: day, dayReplies: day, dayMessages: day, words: text(COMMUNITY_LIMITS.words), rules: text(COMMUNITY_LIMITS.page), privacy: text(COMMUNITY_LIMITS.page) });
  }, [t]);
  const { register, control, handleSubmit, reset, setValue, formState: { errors, isDirty } } = useForm<CommunitySettings>({ resolver: zodResolver(schema), defaultValues: settings });
  const [rules, privacy] = useWatch({ control, name: ["rules", "privacy"] });
  useLeaveWarning(isDirty && !pending);
  const submit = handleSubmit((values) => run(async () => {
    const result = await attempt(saveCommunity(values));
    if (!result.ok) return showError(result, () => void submit());
    reset(values);
    toast.success(t.admin.communitySaved);
  }));
  const described = (name: keyof CommunitySettings) => ({ "aria-invalid": !!errors[name], "aria-describedby": errors[name] ? `community-${name}-error` : undefined });
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <section className="panel space-y-4 p-5 sm:p-6">
        <Heading icon={Gauge} tone={2}>{t.admin.limits}</Heading>
        <div className="grid gap-4 sm:grid-cols-3">
          {([
            ["posts", t.admin.postLimit, COMMUNITY_LIMITS.rate], ["replies", t.admin.replyLimit, COMMUNITY_LIMITS.rate], ["messages", t.admin.messageLimit, COMMUNITY_LIMITS.rate],
            ["dayPosts", t.admin.dayPostLimit, COMMUNITY_LIMITS.day], ["dayReplies", t.admin.dayReplyLimit, COMMUNITY_LIMITS.day], ["dayMessages", t.admin.dayMessageLimit, COMMUNITY_LIMITS.day],
          ] as const).map(([name, label, max]) => (
            <Field key={name} id={`community-${name}`} label={label} error={errors[name]?.message} className="flex flex-col justify-between">
              <Input id={`community-${name}`} type="number" inputMode="numeric" min={1} max={max} inputClassName="tabular-nums" {...described(name)} {...register(name, { valueAsNumber: true })} />
            </Field>
          ))}
        </div>
        <p className="text-sm text-muted">{t.admin.limitsHint}</p>
      </section>
      <section className="panel space-y-3 p-5 sm:p-6">
        <Heading icon={MessageSquareOff} tone={8}>{t.admin.words}</Heading>
        <Field id="community-words" label="" hint={t.admin.wordsHint} error={errors.words?.message}>
          <Area id="community-words" aria-label={t.admin.words} rows={6} spellCheck={false} {...described("words")} {...register("words")} />
        </Field>
      </section>
      {([["rules", ScrollText, 5, rules], ["privacy", ShieldCheck, 7, privacy]] as const).map(([name, icon, tone, value]) => (
        <section key={name} className="panel space-y-3 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Heading icon={icon} tone={tone}>{t.nav[name]}</Heading>
            <a href={`/${name}`} target="_blank" className="flex items-center gap-1.5 rounded-drop px-2 py-1.5 text-sm font-semibold text-link hover:underline"><ExternalLink className="size-4" aria-hidden />{t.admin.seePage}</a>
          </div>
          <Field id={`community-${name}`} label="" hint={name === "privacy" ? `${t.admin.rulesHint} ${t.admin.contactHint}` : t.admin.rulesHint} error={errors[name]?.message}>
            <Area id={`community-${name}`} aria-label={t.nav[name]} rows={8} {...described(name)} {...register(name)} />
          </Field>
          {!value?.trim() && <Button size="sm" onClick={() => setValue(name, BUILT_IN[name][lang], { shouldDirty: true, shouldValidate: true })}>{t.admin.fillDefault}</Button>}
        </section>
      ))}
      <div className="panel sticky bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-10 max-md:bottom-[calc(5.25rem+env(safe-area-inset-bottom))] flex justify-end p-3 shadow-lg"><Button type="submit" variant="signal" pending={pending} disabled={!isDirty}>{t.mail.save}</Button></div>
    </form>
  );
}

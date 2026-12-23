"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useId, useMemo, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { AvatarPicker } from "@/components/auth/avatar-picker";
import { avatarUrl } from "@/lib/avatars";
import { CAPTCHA_ERRORS, CaptchaField, PasswordInput, useCaptcha } from "@/components/auth/fields";
import { AuthTabs } from "@/components/auth/auth-tabs";
import { usePlace } from "@/components/auth/place";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input } from "@/components/ui/field";
import { registerAccount, type Captcha } from "@/lib/actions/auth";
import { attempt, OFFLINE } from "@/lib/attempt";
import { useDictionary } from "@/lib/i18n/client";
import { errorText } from "@/lib/i18n/dictionaries";
import { ActivateForm } from "./activate-form";

const USERNAME_ERRORS = [40022, 40037];
const EMAIL_ERRORS = [40023, 40035, 40036];

export function RegisterForm({ next, initialCaptcha, initialAvatar }: { next: string; initialCaptcha?: Captcha; initialAvatar?: number }) {
  const t = useDictionary();
  const id = useId();
  const place = usePlace();
  const { captcha, captchaId, loading, wait, reload } = useCaptcha(initialCaptcha);
  const [own, setOwn] = useState(initialAvatar ?? 1);
  // 在原地登录的卡片里，头像就是水面上的那只小动物
  const [avatar, setAvatar] = place ? [place.avatar, place.setAvatar] : [own, setOwn];
  const [sentTo, setSentTo] = useState<{ email: string; username: string; password: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const schema = useMemo(() => z.object({
    username: z.string().trim().min(6, t.validation.length(6, 20)).max(20, t.validation.length(6, 20)),
    email: z.string().trim().pipe(z.email(t.validation.email).max(100, t.validation.max(100))),
    password: z.string().min(6, t.validation.length(6, 20)).max(20, t.validation.length(6, 20)),
    verCode: z.string().trim().min(1, t.validation.required),
  }), [t]);
  const { register, handleSubmit, setError, resetField, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { username: "", email: "", password: "", verCode: "" },
  });

  const loadCaptcha = async (used = false) => {
    await reload(used);
    resetField("verCode");
  };

  const submit = handleSubmit((values) => startTransition(async () => {
    const result = await attempt(registerAccount({ ...values, captchaId, avatar }));
    if (result.ok) return setSentTo({ email: values.email, username: values.username, password: values.password });
    // 断网时没发出去，验证码还能用
    if (result.code !== OFFLINE) await loadCaptcha(true);
    const field = CAPTCHA_ERRORS.includes(result.code) ? "verCode" : USERNAME_ERRORS.includes(result.code) ? "username" : EMAIL_ERRORS.includes(result.code) ? "email" : "root";
    setError(field, { message: errorText(t, result.code, result.detail) }, { shouldFocus: field !== "root" });
  }));

  if (sentTo) {
    return (
      <ActivateForm
        email={sentTo.email}
        account={sentTo}
        next={next}
        title={t.register.checkHeading}
        intro={t.register.checkIntro(sentTo.email)}
        onBack={() => startTransition(async () => {
          await loadCaptcha(true);
          setSentTo(null);
        })}
      />
    );
  }

  return (
    <>
      <AuthTabs current="register" intro={t.register.intro} />
      <form method="post" onSubmit={submit} noValidate className="space-y-5">
        <FormError message={errors.root?.message} />
        <AvatarPicker src={avatarUrl(avatar)} onChange={setAvatar} bare={!!place} />
        <Field id={`${id}-username`} label={t.login.username} hint={!errors.username && t.register.usernameHint} error={errors.username?.message}>
          <Input id={`${id}-username`} autoFocus={!place} autoComplete="username" autoCapitalize="none" spellCheck={false} aria-invalid={!!errors.username} aria-describedby={errors.username ? `${id}-username-error` : `${id}-username-hint`} {...register("username")} />
        </Field>
        <Field id={`${id}-email`} label={t.register.email} hint={!errors.email && t.register.emailHint} error={errors.email?.message}>
          <Input id={`${id}-email`} type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} aria-invalid={!!errors.email} aria-describedby={errors.email ? `${id}-email-error` : `${id}-email-hint`} {...register("email")} />
        </Field>
        <Field id={`${id}-password`} label={t.login.password} hint={!errors.password && t.register.passwordHint} error={errors.password?.message}>
          <PasswordInput id={`${id}-password`} autoComplete="new-password" aria-invalid={!!errors.password} aria-describedby={errors.password ? `${id}-password-error` : `${id}-password-hint`} {...register("password")} />
        </Field>
        <CaptchaField captcha={captcha} loading={loading} wait={wait} error={errors.verCode?.message} onRefresh={() => loadCaptcha()} {...register("verCode")} />
        <Button type="submit" variant="signal" size="lg" pending={pending} className="w-full">{pending ? t.register.submitting : t.register.submit}</Button>
        <p className="text-center text-[13px] text-muted">{t.register.agree[0]}<a href="/rules" target="_blank" className="font-semibold text-link hover:underline">{t.nav.rules}</a>{t.register.agree[1]}<a href="/privacy" target="_blank" className="font-semibold text-link hover:underline">{t.nav.privacy}</a>{t.register.agree[2]}</p>
      </form>
    </>
  );
}

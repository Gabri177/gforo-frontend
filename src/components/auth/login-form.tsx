"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useId, useMemo, useTransition } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { CAPTCHA_ERRORS, CaptchaField, PasswordInput, useCaptcha } from "@/components/auth/fields";
import { GoogleEntry } from "@/components/auth/google";
import { AuthLink, useEntered, usePlace } from "@/components/auth/place";
import { useBack } from "@/components/shell/use-back";
import { Button, buttonStyles } from "@/components/ui/button";
import { Field, FormError, Input } from "@/components/ui/field";
import { login, type Captcha } from "@/lib/actions/auth";
import { attempt, OFFLINE } from "@/lib/attempt";
import { useDictionary } from "@/lib/i18n/client";
import { errorText } from "@/lib/i18n/dictionaries";

/** initialCaptcha 不填时自己去取，见 useCaptcha。 */
export function LoginForm({ next, initialCaptcha, google }: { next: string; initialCaptcha?: Captcha; google?: boolean }) {
  const t = useDictionary();
  const id = useId();
  const place = usePlace();
  const entered = useEntered(next);
  const back = useBack();
  const { captcha, captchaId, loading, wait, reload } = useCaptcha(initialCaptcha);
  const [pending, startLogin] = useTransition();
  const schema = useMemo(() => z.object({
    username: z.string().trim().min(6, t.validation.length(6, 20)).max(20, t.validation.length(6, 20)),
    password: z.string().min(6, t.validation.length(6, 20)).max(20, t.validation.length(6, 20)),
    verCode: z.string().trim().min(1, t.validation.required),
  }), [t]);
  const { register, handleSubmit, setError, resetField, reset, setFocus, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { username: "", password: "", verCode: "" },
  });

  const loadCaptcha = async (used = false) => {
    await reload(used);
    resetField("verCode");
  };

  const submit = handleSubmit((values) => startLogin(async () => {
    const result = await attempt(login({ ...values, captchaId }));
    if (result.ok) {
      reset();
      return entered();
    }
    // 断网时没发出去，验证码还能用
    if (result.code !== OFFLINE) await loadCaptcha(true);
    if (CAPTCHA_ERRORS.includes(result.code)) {
      setError("verCode", { message: errorText(t, result.code, result.detail) });
      setFocus("verCode");
    } else {
      setError("root", { message: errorText(t, result.code, result.detail) });
    }
  }));

  // method="post" 是给脚本还没加载完时用的：那时提交走浏览器默认行为，用 GET 会把密码写进网址。其他表单同理。
  return (
    <>
    <GoogleEntry next={next} google={google} or={t.google.orPassword} />
    <form method="post" onSubmit={submit} noValidate className="space-y-5">
      <FormError message={errors.root?.message} />
      <Field id={`${id}-name`} label={t.login.username} error={errors.username?.message}>
        <Input id={`${id}-name`} autoFocus={!place} autoComplete="username" autoCapitalize="none" spellCheck={false} aria-invalid={!!errors.username} aria-describedby={errors.username && `${id}-name-error`} {...register("username")} />
      </Field>
      <Field id={`${id}-password`} label={t.login.password} error={errors.password?.message}>
        <PasswordInput id={`${id}-password`} autoComplete="current-password" aria-invalid={!!errors.password} aria-describedby={errors.password && `${id}-password-error`} {...register("password")} />
      </Field>
      <CaptchaField captcha={captcha} loading={loading} wait={wait} error={errors.verCode?.message} onRefresh={() => loadCaptcha()} {...register("verCode")} />
      <div className="flex gap-3 pt-1">
        <Button type="submit" variant="signal" size="lg" pending={pending || place?.leaving} className="flex-1">{pending ? t.login.submitting : t.login.submit}</Button>
        {!place && <Link href="/" onClick={(event) => { event.preventDefault(); back(); }} className={buttonStyles({ size: "lg" })}>{t.login.back}</Link>}
      </div>
      <p><AuthLink to="forgot-password" next={next} className="font-bold text-link hover:underline">{t.login.forgot}</AuthLink></p>
    </form>
    </>
  );
}

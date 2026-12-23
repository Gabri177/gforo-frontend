"use client";

import { KeyRound, LockKeyhole } from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useId, useMemo, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Mark } from "@/components/ui/mark";
import { AuthDone } from "@/components/auth/done";
import { CAPTCHA_ERRORS, CaptchaField, EMAIL_CODE_ERRORS, EmailCodeInput, PasswordInput, useCaptcha } from "@/components/auth/fields";
import { AuthHeading } from "@/components/auth/heading";
import { AuthLink } from "@/components/auth/place";
import { Button, buttonStyles } from "@/components/ui/button";
import { Field, FormError, Input } from "@/components/ui/field";
import { resetPassword, sendResetCode, type Captcha } from "@/lib/actions/auth";
import { attempt, OFFLINE } from "@/lib/attempt";
import { useDictionary } from "@/lib/i18n/client";
import { errorText } from "@/lib/i18n/dictionaries";

const USER_NOT_FOUND = 40003;

export function ForgotPasswordForm({ next, initialCaptcha }: { next: string; initialCaptcha?: Captcha }) {
  const t = useDictionary();
  const id = useId();
  const { captcha, captchaId, loading, wait, reload } = useCaptcha(initialCaptcha);
  const [step, setStep] = useState<"request" | "reset" | "done">("request");
  const [sentTo, setSentTo] = useState("");
  const [pending, startTransition] = useTransition();
  const schema = useMemo(() => z.object({
    email: z.string().trim().pipe(z.email(t.validation.email).max(100, t.validation.max(100))),
    verCode: z.string().trim().min(1, t.validation.required),
  }), [t]);
  const { register, handleSubmit, setError, resetField, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: "", verCode: "" },
  });

  const loadCaptcha = async (used = false) => {
    await reload(used);
    resetField("verCode");
  };

  const submit = handleSubmit((values) => startTransition(async () => {
    const result = await attempt(sendResetCode({ ...values, captchaId }));
    if (result.ok) {
      setSentTo(values.email);
      setStep("reset");
      return;
    }
    // 断网时没发出去，验证码还能用
    if (result.code !== OFFLINE) await loadCaptcha(true);
    const field = CAPTCHA_ERRORS.includes(result.code) ? "verCode" : result.code === USER_NOT_FOUND ? "email" : "root";
    setError(field, { message: result.code === USER_NOT_FOUND ? t.forgot.noAccount : errorText(t, result.code, result.detail) }, { shouldFocus: field !== "root" });
  }));

  if (step === "done") return <AuthDone title={t.forgot.doneHeading} intro={t.forgot.doneIntro} next={next} />;

  if (step === "reset") {
    return (
      <ResetForm
        email={sentTo}
        onDone={() => setStep("done")}
        onResend={() => startTransition(async () => {
          await loadCaptcha(true);
          setStep("request");
        })}
      />
    );
  }

  return (
    <>
      <AuthHeading mark={<Mark icon={KeyRound} tone={6} className="size-11" />} title={t.forgot.heading} intro={t.forgot.intro} />
      <form method="post" onSubmit={submit} noValidate className="space-y-5">
        <FormError message={errors.root?.message} />
        <Field id={`${id}-email`} label={t.register.email} error={errors.email?.message}>
          <Input id={`${id}-email`} type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} aria-invalid={!!errors.email} aria-describedby={errors.email && `${id}-email-error`} {...register("email")} />
        </Field>
        <CaptchaField captcha={captcha} loading={loading} wait={wait} error={errors.verCode?.message} onRefresh={() => loadCaptcha()} {...register("verCode")} />
        <div className="flex gap-3 pt-1">
          <Button type="submit" variant="signal" size="lg" pending={pending} className="flex-1">{pending ? t.forgot.submitting : t.forgot.submit}</Button>
          <AuthLink to="login" next={next} className={buttonStyles({ size: "lg" })}>{t.forgot.back}</AuthLink>
        </div>
      </form>
    </>
  );
}

function ResetForm({ email, onDone, onResend }: { email: string; onDone: () => void; onResend: () => void }) {
  const t = useDictionary();
  const [pending, startTransition] = useTransition();
  const schema = useMemo(() => z.object({
    code: z.string().trim().regex(/^\d{6}$/, t.validation.emailCode),
    password: z.string().min(6, t.validation.length(6, 20)).max(20, t.validation.length(6, 20)),
  }), [t]);
  const { register, handleSubmit, setError, formState: { errors } } = useForm({ resolver: zodResolver(schema), defaultValues: { code: "", password: "" } });

  const submit = handleSubmit((values) => startTransition(async () => {
    const result = await attempt(resetPassword({ ...values, email }));
    if (result.ok) return onDone();
    const field = EMAIL_CODE_ERRORS.includes(result.code) ? "code" : "root";
    setError(field, { message: errorText(t, result.code, result.detail) }, { shouldFocus: field === "code" });
  }));

  return (
    <>
      <AuthHeading mark={<Mark icon={LockKeyhole} tone={6} className="size-11" />} title={t.forgot.resetHeading} intro={t.forgot.resetIntro(email)} />
      <form method="post" onSubmit={submit} noValidate className="space-y-5">
        <FormError message={errors.root?.message} />
        <Field id="reset-code" label={t.register.code} hint={!errors.code && t.register.codeHint} error={errors.code?.message}>
          <EmailCodeInput id="reset-code" autoFocus aria-invalid={!!errors.code} aria-describedby={errors.code ? "reset-code-error" : "reset-code-hint"} {...register("code")} />
        </Field>
        <Field id="reset-password" label={t.forgot.password} hint={!errors.password && t.register.passwordHint} error={errors.password?.message}>
          <PasswordInput id="reset-password" autoComplete="new-password" aria-invalid={!!errors.password} aria-describedby={errors.password ? "reset-password-error" : "reset-password-hint"} {...register("password")} />
        </Field>
        <div className="flex gap-3 pt-1">
          <Button type="submit" variant="signal" size="lg" pending={pending} className="flex-1">{pending ? t.forgot.resetting : t.forgot.reset}</Button>
          <Button size="lg" onClick={onResend}>{t.forgot.resend}</Button>
        </div>
      </form>
    </>
  );
}

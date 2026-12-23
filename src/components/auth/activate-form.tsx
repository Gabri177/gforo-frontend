"use client";

import { MailCheck } from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useId, useMemo, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Mark } from "@/components/ui/mark";
import { AuthDone } from "@/components/auth/done";
import { EMAIL_CODE_ERRORS, EmailCodeInput } from "@/components/auth/fields";
import { AuthHeading } from "@/components/auth/heading";
import { AuthLink } from "@/components/auth/place";
import { QuickLogin, type Account } from "@/components/auth/quick-login";
import { Button, buttonStyles } from "@/components/ui/button";
import { Field, FormError } from "@/components/ui/field";
import { activateAccount } from "@/lib/actions/auth";
import { attempt } from "@/lib/attempt";
import { useDictionary } from "@/lib/i18n/client";
import { errorText } from "@/lib/i18n/dictionaries";

type Props = {
  email: string; code?: string; next: string;
  /** 刚在这个页面注册的话，激活后不用再填一遍用户名和密码 */
  account?: Account;
  title: string; intro: string; onBack?: () => void;
};

/** 注册后填验证码，和从邮件链接打开的激活页共用。 */
export function ActivateForm({ email, code = "", next, account, title, intro, onBack }: Props) {
  const t = useDictionary();
  const id = useId();
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();
  const schema = useMemo(() => z.object({ code: z.string().trim().regex(/^\d{6}$/, t.validation.emailCode) }), [t]);
  const { register, handleSubmit, setError, formState: { errors } } = useForm({ resolver: zodResolver(schema), defaultValues: { code } });

  const submit = handleSubmit((values) => startTransition(async () => {
    const result = await attempt(activateAccount({ email, code: values.code }));
    if (result.ok) return setDone(true);
    const field = EMAIL_CODE_ERRORS.includes(result.code) ? "code" : "root";
    setError(field, { message: errorText(t, result.code, result.detail) }, { shouldFocus: field === "code" });
  }));

  // 从邮件链接打开时验证码已经填好，不用再提醒去哪里找
  const showHint = !code && !errors.code;

  if (done && account) return <QuickLogin account={account} next={next} />;
  if (done) return <AuthDone title={t.register.doneHeading} intro={t.register.doneIntro} next={next} />;

  return (
    <>
      <AuthHeading mark={<Mark icon={MailCheck} tone={5} className="size-11" />} title={title} intro={intro} />
      <form method="post" onSubmit={submit} noValidate className="space-y-5">
        <FormError message={errors.root?.message} />
        <Field id={id} label={t.register.code} hint={showHint && t.register.codeHint} error={errors.code?.message}>
          <EmailCodeInput id={id} defaultValue={code} autoFocus={!code} aria-invalid={!!errors.code} aria-describedby={errors.code ? `${id}-error` : showHint ? `${id}-hint` : undefined} {...register("code")} />
        </Field>
        <div className="flex gap-3 pt-1">
          <Button type="submit" variant="signal" size="lg" pending={pending} className="flex-1">{pending ? t.register.activating : t.register.activate}</Button>
          {onBack
            ? <Button size="lg" onClick={onBack}>{t.register.edit}</Button>
            : <Link href="/register" className={buttonStyles({ size: "lg" })}>{t.register.again}</Link>}
        </div>
        <p className="text-muted">{t.register.haveAccount} <AuthLink to="login" next={next} className="font-bold text-link hover:underline">{t.register.logIn}</AuthLink></p>
      </form>
    </>
  );
}

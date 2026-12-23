"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/field";
import { login } from "@/lib/actions/auth";
import { attempt } from "@/lib/attempt";
import { useDictionary } from "@/lib/i18n/client";
import { errorText } from "@/lib/i18n/dictionaries";
import { CAPTCHA_ERRORS, CaptchaField, useCaptcha } from "./fields";
import { AuthHeading } from "./heading";
import { AuthLink, useEntered, usePlace } from "./place";

export type Account = { username: string; password: string };

/** 刚注册并激活完：用户名和密码刚填过，只差后端要求的图片验证码就能进去。 */
export function QuickLogin({ account, next }: { account: Account; next: string }) {
  const t = useDictionary();
  const place = usePlace();
  const entered = useEntered(next);
  const { captcha, captchaId, loading, wait, reload } = useCaptcha();
  const [code, setCode] = useState("");
  const [error, setError] = useState<{ field: "code" | "root"; message: string } | null>(null);
  const [pending, startLogin] = useTransition();

  const load = async (used = false) => { await reload(used); setCode(""); };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!code.trim()) return setError({ field: "code", message: t.validation.required });
    startLogin(async () => {
      const result = await attempt(login({ username: account.username, password: account.password, captchaId, verCode: code.trim() }));
      if (result.ok) return entered();
      await load(true);
      setError({ field: CAPTCHA_ERRORS.includes(result.code) ? "code" : "root", message: errorText(t, result.code, result.detail) });
    });
  };
  return (
    <>
      <AuthHeading title={t.register.doneHeading} intro={t.register.quickIntro} />
      <form method="post" onSubmit={submit} noValidate className="space-y-5">
        <FormError message={error?.field === "root" ? error.message : undefined} />
        <CaptchaField captcha={captcha} loading={loading} wait={wait} autoFocus value={code} onChange={(event) => setCode(event.target.value)} error={error?.field === "code" ? error.message : undefined} onRefresh={() => load()} />
        <Button type="submit" variant="signal" size="lg" pending={pending || place?.leaving} className="w-full">{t.register.enter}</Button>
        <p className="text-muted"><AuthLink to="login" next={next} className="font-bold text-link hover:underline">{t.register.otherAccount}</AuthLink></p>
      </form>
    </>
  );
}

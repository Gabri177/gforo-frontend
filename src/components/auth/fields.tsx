"use client";

import { Eye, EyeOff, RefreshCw } from "lucide-react";
import { useEffect, useEffectEvent, useId, useState, useTransition, type ComponentProps } from "react";
import { Field, Input } from "@/components/ui/field";
import { newCaptcha, type Captcha } from "@/lib/actions/auth";
import { attempt, OFFLINE } from "@/lib/attempt";
import { useDictionary } from "@/lib/i18n/client";

export const CAPTCHA_ERRORS = [40002, 40015, 40019];
export const EMAIL_CODE_ERRORS = [40005, 40006];

export function PasswordInput(props: Omit<ComponentProps<typeof Input>, "type" | "className">) {
  const t = useDictionary();
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <Input type={shown ? "text" : "password"} inputClassName="pr-12" {...props} />
      <button type="button" onClick={() => setShown((value) => !value)} aria-label={shown ? t.login.hidePassword : t.login.showPassword}
        className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted hover:text-ink">
        {shown ? <EyeOff className="size-[18px]" aria-hidden /> : <Eye className="size-[18px]" aria-hidden />}
      </button>
    </div>
  );
}

/** 邮件里的六位验证码 */
export function EmailCodeInput(props: Omit<ComponentProps<typeof Input>, "className">) {
  return <Input inputMode="numeric" autoComplete="one-time-code" maxLength={6} inputClassName="font-mono text-xl tracking-[0.35em]" {...props} />;
}

/** 图片验证码只能用一次，提交失败后总要换新的。登录页会先取好第一张；没给（undefined）就自己去取。 */
export function useCaptcha(initial?: Captcha | null) {
  const [captcha, setCaptcha] = useState(initial ?? null);
  const [loading, startLoading] = useTransition();
  const reload = async () => {
    const result = await attempt(newCaptcha(captcha?.captchaId));
    if (result.ok) setCaptcha(result.data);
    // 断网时手上这张还没用过，留着
    else if (result.code !== OFFLINE) setCaptcha(null);
  };
  const loadFirst = useEffectEvent(() => { if (initial === undefined && !captcha) startLoading(reload); });
  useEffect(() => { loadFirst(); }, []);
  // 打开时正好断网，连上后自己补一张
  const loadMissing = useEffectEvent(() => { if (!captcha && !loading) startLoading(reload); });
  useEffect(() => {
    const onOnline = () => loadMissing();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, []);
  return { captcha, captchaId: captcha?.captchaId ?? "", loading, reload };
}

type CaptchaFieldProps = { captcha: Captcha | null; /** 第一张还在路上 */ loading?: boolean; error?: string; onRefresh: () => Promise<void> } & Omit<ComponentProps<typeof Input>, "id" | "onError">;

export function CaptchaField({ captcha, loading = false, error, onRefresh, ...props }: CaptchaFieldProps) {
  const t = useDictionary();
  const id = useId();
  const [refreshing, startRefresh] = useTransition();
  return (
    <Field id={id} label={t.login.captcha} error={error}>
      <div className="flex gap-2">
        <Input id={id} autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={10} aria-invalid={!!error} aria-describedby={error && `${id}-error`} {...props} />
        <button type="button" onClick={() => startRefresh(onRefresh)} disabled={refreshing} title={t.login.refreshCaptcha} aria-label={t.login.refreshCaptcha}
          className="flex h-12 shrink-0 items-center gap-2 rounded-drop rim pr-3.5 pl-2.5 text-[#566166] [--fill:#fff] hover:[--rim:var(--ink)] disabled:opacity-60">
          {captcha
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={captcha.captchaBase64} alt="" width={114} height={42} className="h-[42px] w-[114px] mix-blend-multiply" />
            : <span className={loading ? "w-[114px]" : "pl-3 text-sm font-semibold"}>{!loading && t.login.captchaFailed}</span>}
          <RefreshCw className={refreshing || loading ? "size-4 animate-spin" : "size-4"} aria-hidden />
        </button>
      </div>
    </Field>
  );
}

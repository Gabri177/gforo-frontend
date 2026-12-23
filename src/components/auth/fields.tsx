"use client";

import { Eye, EyeOff, Hourglass, RefreshCw } from "lucide-react";
import { useEffect, useEffectEvent, useId, useState, useTransition, type ComponentProps } from "react";
import { Field, Input } from "@/components/ui/field";
import { newCaptcha, type Captcha } from "@/lib/actions/auth";
import { attempt, OFFLINE } from "@/lib/attempt";
import { useDictionary } from "@/lib/i18n/client";

export const CAPTCHA_ERRORS = [40002, 40015, 40019];
export const EMAIL_CODE_ERRORS = [40005, 40006];
const TOO_FAST = 70036;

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

/**
 * 图片验证码只能用一次，提交失败后总要换新的。登录页会先取好第一张；没给（undefined）就自己去取。
 * 换得太快会被后端拦下，wait 是还要等几秒。
 */
export function useCaptcha(initial?: Captcha) {
  const [captcha, setCaptcha] = useState(initial ?? null);
  const [loading, startLoading] = useTransition();
  const [readyAt, setReadyAt] = useState(0);
  const [wait, setWait] = useState(0);
  /** used：手上这张已经交上去了，不能再留 */
  const reload = async (used = false) => {
    const result = await attempt(newCaptcha(captcha?.captchaId));
    if (result.ok) return setCaptcha(result.data);
    // 断网时手上这张还没用过，留着
    if (result.code === OFFLINE) return;
    const seconds = result.code === TOO_FAST ? result.detail?.seconds ?? 0 : 0;
    if (used || !seconds) setCaptcha(null);
    setWait(seconds);
    setReadyAt(seconds && Date.now() + seconds * 1000);
  };
  const loadMissing = useEffectEvent(() => { if (!captcha && !loading) startLoading(() => reload()); });
  useEffect(() => {
    loadMissing();
    // 打开时正好断网，连上后自己补一张
    const onOnline = () => loadMissing();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, []);
  useEffect(() => {
    if (!readyAt) return;
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((readyAt - Date.now()) / 1000));
      setWait(left);
      if (left) return;
      clearInterval(timer);
      loadMissing();
    }, 500);
    return () => clearInterval(timer);
  }, [readyAt]);
  return { captcha, captchaId: captcha?.captchaId ?? "", loading, wait, reload };
}

type CaptchaFieldProps = { captcha: Captcha | null; /** 第一张还在路上 */ loading?: boolean; /** 换得太快，还要等几秒 */ wait?: number; error?: string; onRefresh: () => Promise<void> } & Omit<ComponentProps<typeof Input>, "id" | "onError">;

export function CaptchaField({ captcha, loading = false, wait = 0, error, onRefresh, ...props }: CaptchaFieldProps) {
  const t = useDictionary();
  const id = useId();
  const [refreshing, startRefresh] = useTransition();
  const waitText = wait > 0 && (captcha ? t.login.captchaWait : t.login.captchaSoon)(t.errors.seconds(wait));
  return (
    <Field id={id} label={t.login.captcha} error={error} hint={waitText}>
      <div className="flex gap-2">
        <Input id={id} autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={10} aria-invalid={!!error} aria-describedby={error && `${id}-error`} {...props} />
        <button type="button" onClick={() => startRefresh(onRefresh)} disabled={refreshing || wait > 0} title={waitText || t.login.refreshCaptcha} aria-label={waitText || t.login.refreshCaptcha}
          className="flex h-12 min-w-41 shrink-0 items-center justify-center gap-2 rounded-drop rim pr-3.5 pl-2.5 text-[#566166] [--fill:#fff] hover:[--rim:var(--ink)] disabled:opacity-60">
          {captcha
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={captcha.captchaBase64} alt="" width={114} height={42} className="h-[42px] w-[114px] mix-blend-multiply" />
            : !loading && !wait && <span className="pl-3 text-sm font-semibold">{t.login.captchaFailed}</span>}
          {wait > 0
            ? wait < 100 ? <span className="min-w-4 text-center text-sm font-bold tabular-nums" aria-hidden>{wait}</span> : <Hourglass className="size-4" aria-hidden />
            : <RefreshCw className={refreshing || loading ? "size-4 animate-spin" : "size-4"} aria-hidden />}
        </button>
      </div>
    </Field>
  );
}

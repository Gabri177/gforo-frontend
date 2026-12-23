"use client";

import { toast } from "sonner";
import { useLogin } from "@/components/auth/login-here";
import type { ActionResult } from "@/lib/actions/run";
import { useDictionary } from "@/lib/i18n/client";
import { errorText } from "@/lib/i18n/dictionaries";

/**
 * 统一提示操作失败。登录过期时在原地登录，写了一半的内容不动；
 * 传了 retry 的，登录后自动再做一次，不用重新点。
 */
export function useActionError() {
  const t = useDictionary();
  const login = useLogin();
  return (result: Extract<ActionResult<unknown>, { ok: false }>, retry?: () => void) => {
    if (result.session !== "expired") toast.error(errorText(t, result.code, result.detail));
    else if (login) login(retry ? { kind: "resend", retry } : { kind: "expired" });
    else toast.error(t.errors.session);
  };
}

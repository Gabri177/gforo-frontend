"use client";

import { Activity, useEffect, useRef, type FocusEvent, type FormEvent } from "react";
import { Grow } from "@/components/ui/grow";
import { AuthTabs } from "./auth-tabs";
import { ForgotPasswordForm } from "./forgot-password-form";
import { LoginForm } from "./login-form";
import type { AuthView } from "./place";
import { RegisterForm } from "./register-form";

export type AuthCardProps = { view: AuthView; /** 填了几成，0 到 1 */ onFilled: (level: number) => void };

const boxes = (root: HTMLElement) => [...root.querySelectorAll<HTMLInputElement>("form input[name]")].filter((input) => input.offsetParent !== null);

/** 原地登录的卡片里面。登录和注册都留着，来回切换时填过的字还在。 */
export default function AuthCard({ view, onFilled }: AuthCardProps) {
  const root = useRef<HTMLDivElement>(null);

  // 电脑上直接就能打字；手机上不自动弹键盘，先看清楚这是什么
  useEffect(() => {
    if (root.current && matchMedia("(hover: hover)").matches) boxes(root.current)[0]?.focus({ preventScroll: true });
  }, [view]);

  const measure = ({ currentTarget }: FormEvent<HTMLDivElement> | FocusEvent<HTMLDivElement>) => {
    const all = boxes(currentTarget);
    onFilled(all.filter((input) => input.value.trim()).length / Math.max(1, all.length));
  };
  return (
    <Grow>
      <div ref={root} onInput={measure} onFocus={measure} className="px-5 pt-12 pb-6 md:px-8 md:pt-9 md:pb-5">
        {view === "forgot-password" ? <ForgotPasswordForm next="/" /> : (
          <>
            <Activity mode={view === "login" ? "visible" : "hidden"}><AuthTabs current="login" /><LoginForm next="/" /></Activity>
            <Activity mode={view === "register" ? "visible" : "hidden"}><RegisterForm next="/" /></Activity>
          </>
        )}
      </div>
    </Grow>
  );
}

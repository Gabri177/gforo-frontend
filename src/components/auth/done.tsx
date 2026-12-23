"use client";

import { buttonStyles } from "@/components/ui/button";
import { ResultDrop } from "@/components/ui/liquid";
import { useDictionary } from "@/lib/i18n/client";
import { AuthHeading } from "./heading";
import { AuthLink } from "./place";

/** 流程走完的画面。原来的表单已经消失，把焦点移过来，读屏软件才会念出结果。 */
export function AuthDone({ title, intro, next }: { title: string; intro: string; next: string }) {
  const t = useDictionary();
  return (
    <div tabIndex={-1} ref={(element) => element?.focus()} className="focus-visible:shadow-none focus-visible:outline-none">
      <ResultDrop className="mb-4 size-14" />
      <AuthHeading title={title} intro={intro} />
      <AuthLink to="login" next={next} className={buttonStyles({ variant: "signal", size: "lg", className: "w-full" })}>{t.register.logIn}</AuthLink>
    </div>
  );
}

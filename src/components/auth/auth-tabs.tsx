"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Flow } from "@/components/ui/flow";
import { useDictionary } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { AuthLink, usePlace } from "./place";

type Props = { current: "login" | "register"; intro?: string };

/** 登录和注册是同一张卡片，在最上面切换。换的时候不留下历史记录，按返回直接回到原来看的那一页。 */
export function AuthTabs({ current, intro }: Props) {
  const t = useDictionary();
  const place = usePlace();
  if (place) {
    return (
      <>
        <p aria-hidden className="font-display text-[26px] leading-tight font-extrabold tracking-tight">{place.title}</p>
        <p className="mt-1 mb-4 text-muted wrap-anywhere">{current === "login" ? place.note : t.register.intro}</p>
        <Tabs current={current} next="/" small />
      </>
    );
  }
  return (
    <>
      <h1 className="sr-only">{current === "login" ? t.login.heading : t.register.heading}</h1>
      <Suspense fallback={<Tabs current={current} next="/" />}><TabsWithNext current={current} /></Suspense>
      <p className="mt-4 mb-6 text-muted wrap-anywhere">{intro}</p>
    </>
  );
}

const TabsWithNext = ({ current }: Pick<Props, "current">) => <Tabs current={current} next={useSearchParams().get("next") ?? "/"} />;

function Tabs({ current, next, small = false }: Pick<Props, "current"> & { next: string; small?: boolean }) {
  const t = useDictionary();
  const tabs = [{ key: "login" as const, label: t.login.heading }, { key: "register" as const, label: t.register.heading }];
  return (
    <nav aria-label={t.login.tabs} className={cn("-mx-2", small && "mb-5")}>
      <Flow id="auth" color="color-mix(in srgb, var(--signal) 42%, var(--surface))" className="flex">
        {tabs.map(({ key, label }) => (
          <AuthLink key={key} to={key} next={next} replace scroll={false} aria-current={key === current ? "page" : undefined}
            className={cn("flex items-center rounded-drop font-extrabold text-muted transition-colors hover:text-ink aria-[current=page]:bg-signal/42 aria-[current=page]:text-ink", small ? "h-10 px-5 text-[17px]" : "h-13 px-6 font-display text-2xl tracking-tight")}>
            {label}
          </AuthLink>
        ))}
      </Flow>
    </nav>
  );
}

"use client";

import type { ReactNode } from "react";
import { usePlace } from "./place";

export function AuthHeading({ title, intro, mark }: { title: string; intro: string; /** 标题前的图标，只在单独的页面上显示 */ mark?: ReactNode }) {
  // 在原地的卡片里，页面自己已经有一个大标题了
  const place = usePlace();
  const Heading = place ? "h2" : "h1";
  return (
    <>
      <Heading className="flex items-center gap-3 font-display text-3xl leading-tight font-extrabold tracking-tight">{!place && mark}<span className="min-w-0 wrap-anywhere">{title}</span></Heading>
      <p className="mt-2 mb-6 text-muted wrap-anywhere">{intro}</p>
    </>
  );
}

export const AuthSkeleton = () => <div className="panel h-96 loading [--glow:color-mix(in_srgb,var(--rule)_50%,transparent)]" />;

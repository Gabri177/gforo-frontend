"use client";

import { usePlace } from "./place";

export function AuthHeading({ title, intro }: { title: string; intro: string }) {
  // 在原地的卡片里，页面自己已经有一个大标题了
  const Heading = usePlace() ? "h2" : "h1";
  return (
    <>
      <Heading className="font-display text-3xl font-extrabold tracking-tight">{title}</Heading>
      <p className="mt-1.5 mb-6 text-muted wrap-anywhere">{intro}</p>
    </>
  );
}

export const AuthSkeleton = () => <div className="panel h-96 loading [--glow:color-mix(in_srgb,var(--rule)_50%,transparent)]" />;

"use client";

import type { ReactNode } from "react";
import { useCurrentPath } from "./nav-link";

/** 帖子页和聊天窗口的底部留给输入框，写帖子时留给发布按钮，都不显示标签栏。 */
export const hasTabBar = (path: string) => !/^\/(new|messages\/\d+|post\/\d+(\/edit)?)$/.test(path);

export function TabBarFrame({ label, children }: { label: string; children: ReactNode }) {
  if (!hasTabBar(useCurrentPath())) return null;
  return (
    <nav aria-label={label} className="tab-bar fixed inset-x-0 bottom-0 z-30 bg-surface pb-[env(safe-area-inset-bottom)] [filter:drop-shadow(0_-1px_0_var(--rule))_drop-shadow(0_-8px_16px_rgb(25_26_23/0.05))] md:hidden">
      {/* 上边是水面，中间鼓起来一块，托着发帖按钮 */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-[17px] flex h-[18px] text-surface">
        <svg viewBox="0 0 100 18" preserveAspectRatio="none" className="h-full min-w-0 flex-1"><path fill="currentColor" d="M0 18V13C22 6 48 9 66 14C78 17 90 18 101 18Z" /></svg>
        <svg viewBox="0 0 148 18" className="h-full w-[148px] shrink-0"><path fill="currentColor" d="M0 18C38 18 40 0 74 0S110 18 148 18Z" /></svg>
        <svg viewBox="0 0 100 18" preserveAspectRatio="none" className="h-full min-w-0 flex-1"><path fill="currentColor" d="M-1 18C12 18 24 16 36 12.500C56 7 78 8 100 14.500V18Z" /></svg>
      </div>
      {children}
    </nav>
  );
}

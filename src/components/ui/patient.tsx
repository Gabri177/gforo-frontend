"use client";

import { use, type ReactNode } from "react";
import { patience } from "@/lib/patience";

/**
 * 放在 Suspense 的 fallback 里：自己先不出来，React 就会让上一页多留一会儿。
 * 内容先到就直接换成内容，等不及了才显示占位。
 */
export function Patient({ children }: { children?: ReactNode }) {
  const waiting = patience();
  if (waiting) use(waiting);
  return children;
}

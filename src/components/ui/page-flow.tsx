import { ViewTransition, type ReactNode } from "react";

/** 整页的切换，放在各组页面的 template.tsx 里。往哪边流由 components/shell/page-current.tsx 记在 html 的 data-go 上，样子在 globals.css。 */
export function PageFlow({ children }: { children: ReactNode }) {
  return <ViewTransition enter="page" exit="page" default="none">{children}</ViewTransition>;
}

/** 页面不换，只换其中一块，比如换排序、翻页。key 变了才算换。 */
export function Swap({ children }: { children: ReactNode }) {
  return <ViewTransition enter="swap" exit="swap" default="none">{children}</ViewTransition>;
}

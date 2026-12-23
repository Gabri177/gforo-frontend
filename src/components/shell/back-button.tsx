"use client";

import { ArrowLeft } from "lucide-react";
import { useDictionary } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { useCurrentPath } from "./nav-link";
import { iconButtonStyles } from "./styles";
import { useBack } from "./use-back";

/** 底部标签直接能到的页面，不用再放返回。 */
const TAB_ROOTS = ["/", "/boards", "/notifications", "/messages"];

/** 返回上一页。 */
export function BackButton({ className }: { className?: string }) {
  const t = useDictionary();
  const back = useBack();
  const path = useCurrentPath();
  if (TAB_ROOTS.includes(path)) return null;
  return <button type="button" onClick={back} aria-label={t.nav.back} title={t.nav.back} className={cn(iconButtonStyles, "text-ink", className)}><ArrowLeft className="size-[22px]" aria-hidden /></button>;
}

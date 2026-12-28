"use client";

import { LayoutGrid, ShieldCheck } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useCurrentPath } from "@/components/shell/nav-link";
import { iconButtonStyles } from "@/components/shell/styles";
import { Modal } from "@/components/ui/modal";
import { useDictionary } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/** 手机上后台的页面一行滑不完，点这里一次看全。换到别的页面后自己收起来。 */
export function AllPages({ children }: { children: ReactNode }) {
  const t = useDictionary();
  const path = useCurrentPath();
  const [openedAt, setOpenedAt] = useState<string | null>(null);
  return (
    <>
      <button type="button" onClick={() => setOpenedAt(path)} aria-haspopup="dialog" aria-label={t.admin.all} title={t.admin.all} className={cn(iconButtonStyles, "bg-surface text-ink")}><LayoutGrid className="size-[18px]" aria-hidden /></button>
      <Modal open={openedAt === path} onOpenChange={(open) => setOpenedAt(open ? path : null)} title={t.admin.heading} icon={ShieldCheck} tone={2}>{children}</Modal>
    </>
  );
}

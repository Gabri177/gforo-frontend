import type { CSSProperties } from "react";
import type { Icon } from "@/components/ui/mark";

/** 列表卡片上，名字旁边说明这个帖子能玩什么。 */
export const PlayTag = ({ icon: Icon, tone, children }: { icon: Icon; tone: number; children: string }) => (
  <span className="flex min-w-0 items-center gap-1 rounded-drop bg-[color-mix(in_srgb,var(--tone)_12%,var(--surface))] px-2 py-0.5 text-xs font-semibold text-[color-mix(in_srgb,var(--tone)_80%,var(--ink))]" style={{ "--tone": `var(--line-${tone})` } as CSSProperties}>
    <Icon className="size-3.5 shrink-0" aria-hidden /><span className="truncate">{children}</span>
  </span>
);

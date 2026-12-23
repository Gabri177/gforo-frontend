import type { ComponentType, CSSProperties, SVGProps } from "react";
import { cn } from "@/lib/utils";

export type Icon = ComponentType<SVGProps<SVGSVGElement>>;

/** 一小滴颜色里放一个图标，摆在文字旁边。tone 是八种板块颜色里的哪一种，不填就是品牌黄。 */
export function Mark({ icon: Icon, tone, className, iconClassName = "size-1/2" }: { icon: Icon; tone?: number; className?: string; iconClassName?: string }) {
  const color = tone && `var(--line-${tone})`;
  const style: CSSProperties | undefined = color ? { background: `color-mix(in srgb, ${color} 12%, var(--surface))`, color: `color-mix(in srgb, ${color} 82%, var(--ink))` } : undefined;
  return <span aria-hidden data-shape={(tone ?? 0) % 4} style={style} className={cn("pebble grid size-10 shrink-0 place-items-center", !color && "tint-signal", className)}><Icon className={iconClassName} /></span>;
}

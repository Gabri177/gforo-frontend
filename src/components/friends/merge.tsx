import type { CSSProperties } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Splash } from "@/components/ui/liquid";
import { cn } from "@/lib/utils";

export type Face = { name: string; avatar: string | null };

/** 两个人的头像流到一起。底下的两滴水先碰上，头像跟着靠拢，溅起一点水花。动画在 globals.css 的“好友”那一段。 */
export function Merge({ one, other, size = 56, className }: { one: Face; other: Face; /** 一个头像多大 */ size?: number; className?: string }) {
  return (
    <span aria-hidden className={cn("merge", className)} style={{ "--face": `${size}px` } as CSSProperties}>
      <span className="merge-water"><span /><span /></span>
      <Avatar src={one.avatar} name={one.name} className="merge-face" />
      <Avatar src={other.avatar} name={other.name} className="merge-face" />
      <span className="merge-drops"><Splash /></span>
    </span>
  );
}

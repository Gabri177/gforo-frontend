import type { ReactNode } from "react";
import { avatarUrl } from "@/lib/avatars";
import { cn } from "@/lib/utils";
import { Mark, type Icon } from "./mark";

/** 各种“还没有”配的小动物，都是自己画的那套头像 */
const PETS = { asleep: 40, waiting: 21, looking: 10, builder: 3, shy: 35, happy: 28, busy: 27, reading: 31, storing: 13 } as const;

type Props = { pet: keyof typeof PETS; icon: Icon; tone?: number; /** 粗一点的一句，可以不要 */ title?: ReactNode; /** 整页只有它时，title 就是这一页的标题 */ page?: boolean; children?: ReactNode; action?: ReactNode; className?: string; /** 已经在一张卡片里了，不再画一张 */ bare?: boolean };

/** 什么都没有的时候：一只小动物浮在水面上，旁边写着为什么没有、可以做什么。 */
export function Empty({ pet, icon, tone, title, page, children, action, className, bare }: Props) {
  return (
    <div className={cn("flex flex-col items-center px-6 text-center", bare ? "py-7" : "panel py-12", className)}>
      <span aria-hidden className="bobbing relative mb-4 block">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={avatarUrl(PETS[pet])} alt="" width={88} height={88} className="pebble size-22" />
        <Mark icon={icon} tone={tone} className="absolute -right-3 -bottom-1 size-10 ring-4 ring-surface" />
      </span>
      {title && (page ? <h1 className="max-w-full text-2xl font-extrabold wrap-anywhere">{title}</h1> : <p role="status" className="max-w-full font-bold wrap-anywhere">{title}</p>)}
      {children && <p role={title ? undefined : "status"} className="mt-1 max-w-prose text-muted wrap-anywhere">{children}</p>}
      {action && <div className="mt-5 flex max-w-full flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

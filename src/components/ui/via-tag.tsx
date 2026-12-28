"use client";

import { useLang } from "@/lib/i18n/client";
import { CLI, friendsWords } from "@/lib/i18n/features/friends";
import { cn } from "@/lib/utils";

/** 用令牌发的内容旁边的“由 … 代发”，自己在命令行里写的是“来自命令行”。匿名板块里只说是代发的，不说名字。 */
export function ViaTag({ via, className }: { via: string | null | undefined; className?: string }) {
  const w = friendsWords[useLang()];
  if (via === null || via === undefined) return null;
  return (
    <span title={w.viaHint} className={cn("inline-flex max-w-full min-w-0 items-center gap-1 text-[13px] text-muted", className)}>
      {/* 命令行是一个提示符，后面跟着一道水纹；别的是一把钥匙，头是一滴水 */}
      <svg viewBox="0 0 24 24" className="size-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={via === CLI ? "M4.200 6.300c2.100 1.700 4.100 3.500 5.900 5.700-1.700 2.200-3.700 4.100-6 5.600M12.600 17.300c1.300-1.200 2.500-1.200 3.700-.1 1.200 1.100 2.400 1.100 3.600 0" : "M7.200 9.600c2.900-.4 5.400 1.700 5.500 4.600.1 2.900-2 5.200-4.800 5.300-2.900.1-5.100-2-5.200-4.800-.1-2.600 1.700-4.700 4.500-5.100ZM11.500 11.200 19.800 3.600M16.200 7l3.200 3.100M7.700 14.500v.1"} /></svg>
      <bdi className="truncate">{via ? w.via(via) : w.viaUnnamed}</bdi>
    </span>
  );
}

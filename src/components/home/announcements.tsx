"use client";

import { ArrowUpRight, Megaphone } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { buttonStyles } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { RemoteImage } from "@/components/ui/remote-image";
import type { Announcement } from "@/lib/api/types";
import { useDictionary } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { Mark } from "@/components/ui/mark";

type Props = { items: Announcement[]; /** aside：右侧栏里的一张卡片；strip：窄屏时正文上方可以横着滑的一排 */ place: "aside" | "strip" };

/** 首页公告。只占很小的地方，点开看大图和全文。 */
export function Announcements({ items, place }: Props) {
  const t = useDictionary();
  const [shown, setShown] = useState<Announcement | null>(null);
  const [open, setOpen] = useState(false);
  const aside = place === "aside";
  return (
    <section aria-label={t.home.announcements} className={aside ? "panel p-2 pt-4 max-lg:hidden" : "lg:hidden"}>
      {aside && <h2 className="mb-1.5 flex items-center gap-2 px-3 text-[17px] font-bold"><Mark icon={Megaphone} tone={4} className="size-8" />{t.home.announcements}</h2>}
      <ul className={aside ? undefined : "no-scrollbar flex snap-x scroll-px-3 gap-2.5 overflow-x-auto max-md:-mx-3 max-md:px-3"}>
        {items.map((item) => (
          <li key={item.id} className={cn(!aside && "shrink-0 snap-start", !aside && (items.length === 1 ? "w-full" : "w-[min(16rem,78%)]"))}>
            <button type="button" onClick={() => { setShown(item); setOpen(true); }}
              className={cn("flex w-full items-center gap-3 text-left", aside ? "wash px-3 py-2.5" : "panel p-2.5")}>
              <RemoteImage src={item.imageUrl} minWidth={2} loading="eager" className="size-11 shrink-0 blob rounded-drop object-cover"
                fallback={<span aria-hidden className="grid size-11 shrink-0 place-items-center blob rounded-drop bg-raised text-muted"><Megaphone className="size-5" /></span>} />
              <span className="min-w-0 flex-1 leading-snug">
                <span className="block truncate font-medium">{item.title || t.home.announcements}</span>
                {item.description && <span className="block truncate text-[13px] text-muted">{item.description}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <Modal open={open} onOpenChange={setOpen} title={shown?.title || t.home.announcements}>
        <RemoteImage src={shown?.imageUrl} minWidth={2} loading="eager" className="mb-4 max-h-80 w-full picture bg-raised object-contain" fallback={null} />
        <p className="wrap-anywhere whitespace-pre-line">{shown?.description}</p>
        {shown?.targetUrl && <OpenTarget href={shown.targetUrl} label={t.home.open} />}
      </Modal>
    </section>
  );
}

function OpenTarget({ href, label }: { href: string; label: string }) {
  const style = buttonStyles({ variant: "signal", className: "mt-5" });
  return href.startsWith("/")
    ? <Link href={href} className={style}>{label}</Link>
    : <a href={href} target="_blank" rel="noopener noreferrer" className={style}>{label}<ArrowUpRight className="size-4" aria-hidden /></a>;
}

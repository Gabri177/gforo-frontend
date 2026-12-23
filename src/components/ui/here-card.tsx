"use client";

import { X } from "lucide-react";
import { usePathname } from "next/navigation";
import { Dialog } from "radix-ui";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { useBackCloses } from "@/components/use-back-closes";
import { useDictionary } from "@/lib/i18n/client";
import { growFrom, type Source } from "@/lib/source";
import { Grow } from "./grow";
import { InCard } from "./in-card";
import { keepOpenForToast } from "./modal";

type Props = {
  open: boolean; onClose: () => void;
  /** 从哪里点开的 */
  from: RefObject<Source>;
  title: string;
  /** 关闭按钮左边放什么 */
  header: ReactNode;
  /** 换了另一份内容时，回到开头 */
  part?: string;
  children: ReactNode;
};

/** 看一眼就走的内容，在原地打开：从点的地方长出来，关掉后还停在原来的地方。用在社区规则和公告上。 */
export function HereCard({ open, onClose, from, title, ...inside }: Props) {
  useBackCloses(open, onClose);
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="veil fixed inset-0 z-50 bg-black/30 backdrop-blur-[2px]" />
        <Dialog.Content aria-describedby={undefined} onInteractOutside={keepOpenForToast}
          onOpenAutoFocus={(event) => { event.preventDefault(); (event.currentTarget as HTMLElement).querySelector<HTMLElement>("[data-reading]")?.focus({ preventScroll: true }); }}
          onCloseAutoFocus={(event) => { event.preventDefault(); if (from.current.element?.isConnected) from.current.element.focus({ preventScroll: true }); }}
          style={{ "--card": "38rem" } as CSSProperties} className="spring-card fixed z-50 isolate flex flex-col outline-none">
          <Dialog.Title className="sr-only">{title}</Dialog.Title>
          <Inside from={from} onLeave={onClose} {...inside} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Inside({ from, onLeave, header, part, children }: Pick<Props, "from" | "header" | "part" | "children"> & { onLeave: () => void }) {
  const t = useDictionary();
  const scroller = useRef<HTMLDivElement>(null);
  // 点了里面的链接，换到别的页面后，不留在屏幕上
  const path = usePathname();
  const [openedOn] = useState(path);
  useEffect(() => { if (path !== openedOn) onLeave(); }, [path, openedOn, onLeave]);
  // 刚离开的页面会被 Next 藏起来留着，上面那句就不会再跑；趁它被藏的时候关掉，回来时才不会还挡着
  useEffect(() => {
    const here = location.pathname;
    return () => { if (location.pathname !== here) onLeave(); };
  }, [onLeave]);

  useLayoutEffect(() => {
    const card = scroller.current?.closest<HTMLElement>(".spring-card");
    if (card) growFrom(card, from.current);
  }, [from]);
  useLayoutEffect(() => { if (scroller.current) scroller.current.scrollTop = 0; }, [part]);
  return (
    <>
      <div aria-hidden className="shore-top absolute inset-0 -z-1 bg-surface md:hidden" />
      <div aria-hidden className="panel lifted absolute inset-0 -z-1 max-md:hidden" />
      <div className="flex items-center justify-between gap-2 px-3 pt-3 pb-1 md:px-5 md:pt-4">
        {header}
        <Dialog.Close aria-label={t.nav.close} className="pebble grid size-10 shrink-0 place-items-center text-muted hover:bg-raised hover:text-ink"><X className="size-5" strokeWidth={2.5} aria-hidden /></Dialog.Close>
      </div>
      <div ref={scroller} data-reading tabIndex={-1} className="fade-ends min-h-0 overflow-y-auto overscroll-contain outline-none [scrollbar-width:thin] md:mr-1.5 md:mb-3">
        <InCard value><Grow><div className="px-5 pt-3 pb-[calc(2rem+env(safe-area-inset-bottom))] md:px-8">{children}</div></Grow></InCard>
      </div>
    </>
  );
}

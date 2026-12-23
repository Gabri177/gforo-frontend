"use client";

import { X } from "lucide-react";
import { Dialog } from "radix-ui";
import { useRef, type ReactNode } from "react";
import { useDictionary } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { Mark, type Icon } from "./mark";

/** 刚打开时焦点落在窗口本身，不落在第一个按钮上，免得“关闭”外面平白多一圈框。里面有 autoFocus 的输入框时不会走到这里。 */
export const focusCard = (event: Event) => { event.preventDefault(); (event.currentTarget as HTMLElement).focus({ preventScroll: true }); };

type Props = { open: boolean; onOpenChange: (open: boolean) => void; title: string; /** 标题前面的图标和它的颜色，见 Mark */ icon: Icon; tone?: number; className?: string; children: ReactNode };

/** 点提示条不算点到窗口外面，窗口里写的东西不能因此没了。 */
export const keepOpenForToast = (event: Event) => {
  if (event.target instanceof Element && event.target.closest("[data-sonner-toaster]")) event.preventDefault();
};

/** 输入框下面正展开着候选列表：这时按 Esc 只收起列表。 */
const choosing = (event: KeyboardEvent) => event.target instanceof Element && event.target.matches('[role="combobox"][aria-expanded="true"]');

/** 弹出的小窗口。内容多时在窗口里滚动，标题和关闭按钮一直看得见。 */
export function Modal({ open, onOpenChange, title, icon, tone, className, children }: Props) {
  const t = useDictionary();
  const content = useRef<HTMLDivElement>(null);
  // 表单上标了 data-unsaved，就是写了一半还没存。这时不小心点到外面、按到 Esc 都不关，点叉或“取消”才关
  const half = () => !!content.current?.querySelector("form[data-unsaved]");
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="veil fixed inset-0 z-50" />
        <Dialog.Content aria-describedby={undefined} ref={content} onOpenAutoFocus={focusCard}
          onInteractOutside={(event) => { keepOpenForToast(event); if (half()) event.preventDefault(); }} onEscapeKeyDown={(event) => { if (choosing(event) || half()) event.preventDefault(); }}
          className={cn("panel sheet [--radix-popper-transform-origin:50%_50%] fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col shadow-2xl outline-none", className)}>
          <div className="flex items-center justify-between gap-4 pt-4 pr-3 pb-1 pl-5 sm:pl-6">
            <Dialog.Title className="flex min-w-0 items-center gap-2.5 text-xl leading-snug font-extrabold"><Mark icon={icon} tone={tone} /><span className="min-w-0 wrap-anywhere">{title}</span></Dialog.Title>
            <Dialog.Close aria-label={t.nav.close} className="grid size-10 shrink-0 place-items-center pebble text-muted hover:bg-raised hover:text-ink"><X className="size-5" strokeWidth={2.5} aria-hidden /></Dialog.Close>
          </div>
          {/* 底下有一排按钮时，滚动区停在弯边里面，滚过去的内容不会从边上漏出来 */}
          <div className="modal-body min-h-0 overflow-y-auto overscroll-contain px-5 pt-3 pb-7 [scrollbar-width:thin] has-[.panel-foot]:mb-2 has-[.panel-foot]:rounded-b-[44px] has-[.panel-foot]:pb-5 sm:px-6">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

"use client";

import { CloudOff, ScrollText, ShieldCheck, X, type LucideIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { Dialog } from "radix-ui";
import { createContext, createElement, use, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode, type RefObject } from "react";
import { wantsNewTab } from "@/components/inbox/notice-link";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";
import { Flow } from "@/components/ui/flow";
import { Grow } from "@/components/ui/grow";
import { keepOpenForToast } from "@/components/ui/modal";
import { useBackCloses } from "@/components/use-back-closes";
import type { Notice } from "@/lib/community";
import { useDictionary } from "@/lib/i18n/client";
import { latePart } from "@/lib/late-part";
import { growFrom, middle, type Source } from "@/lib/source";

export type NoticeTexts = Record<Notice, string>;

const TABS: [Notice, LucideIcon][] = [["rules", ScrollText], ["privacy", ShieldCheck]];
const body = latePart(() => import("./notice-text"));

/** 取过的先留着用，隔这么久再打开才重新取。 */
const FRESH_MS = 60_000;
const GIVE_UP_MS = 15_000;

/** 两份说明的文字。取不到时，手上有旧的就接着显示旧的。 */
function useTexts() {
  const [texts, setTexts] = useState<NoticeTexts | "failed" | null>(null);
  const asked = useRef(-Infinity);
  const ask = useCallback(async () => {
    void body.load();
    if (performance.now() - asked.current < FRESH_MS) return;
    asked.current = performance.now();
    const next: NoticeTexts | null = await fetch("/community", { cache: "no-store", signal: AbortSignal.timeout(GIVE_UP_MS) }).then((response) => (response.ok ? response.json() : null)).catch(() => null);
    if (!next) asked.current = -Infinity;
    setTexts((before) => next ?? (before === null ? "failed" : before));
  }, []);
  return { texts, ask, retry: () => { setTexts(null); void ask(); } };
}

const ReadContext = createContext<(name: Notice, from: Source) => void>(() => {});
/** 就地打开社区规则或隐私说明。普通的链接不用管，下面会统一拦下来。 */
export const useReadNotice = () => use(ReadContext);

const noticeOf = (target: EventTarget) => {
  const link = (target as Element).closest?.("a");
  return link && link.origin === location.origin ? { link, name: TABS.find(([name]) => link.pathname === `/${name}`)?.[0] } : null;
};

/**
 * 社区规则和隐私说明不换页：卡片从点的地方长出来，看完关掉，还停在原来的地方，填了一半的东西也在。
 * 在外面统一拦下链接，帖子里贴的也算；脚本没加载完、想在新标签页打开时，照常去整页。
 */
export function CommunityHere({ children }: { children: ReactNode }) {
  const from = useRef<Source>({ x: 0, y: 0, element: null });
  const [name, setName] = useState<Notice>("rules");
  const [open, setOpen] = useState(false);
  const { texts, ask, retry } = useTexts();
  const close = useCallback(() => setOpen(false), []);
  useBackCloses(open, close);

  const read = useCallback((next: Notice, source: Source) => {
    void ask();
    from.current = source;
    setName(next);
    setOpen(true);
  }, [ask]);
  const onClickCapture = (event: MouseEvent) => {
    const { link, name: next } = noticeOf(event.target) ?? {};
    if (!link || !next || wantsNewTab(event)) return;
    event.preventDefault();
    // 这份说明里提到了另一份：在同一张卡片里换过去
    if (open) return setName(next);
    // 用键盘打开的没有位置，从链接那里出来
    read(next, { ...(event.detail > 0 ? { x: event.clientX, y: event.clientY } : middle(link)), element: link });
  };
  return (
    <ReadContext value={read}>
      <div className="contents" onClickCapture={onClickCapture} onPointerDownCapture={(event) => { if (noticeOf(event.target)?.name) void ask(); }}>
        {children}
        <Dialog.Root open={open} onOpenChange={setOpen}>
          <Dialog.Portal>
            <Dialog.Overlay className="veil fixed inset-0 z-50 bg-black/30 backdrop-blur-[2px]" />
            <Dialog.Content aria-describedby={undefined} onInteractOutside={keepOpenForToast}
              onOpenAutoFocus={(event) => { event.preventDefault(); (event.currentTarget as HTMLElement).querySelector<HTMLElement>("[data-reading]")?.focus({ preventScroll: true }); }}
              onCloseAutoFocus={(event) => { event.preventDefault(); if (from.current.element?.isConnected) from.current.element.focus({ preventScroll: true }); }}
              style={{ "--card": "38rem" } as CSSProperties} className="spring-card fixed z-50 isolate flex flex-col outline-none">
              <Reader name={name} onName={setName} texts={texts} retry={retry} from={from} onLeave={close} />
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    </ReadContext>
  );
}

type ReaderProps = { name: Notice; onName: (name: Notice) => void; texts: NoticeTexts | "failed" | null; retry: () => void; from: RefObject<Source>; onLeave: () => void };

function Reader({ name, onName, texts, retry, from, onLeave }: ReaderProps) {
  const t = useDictionary();
  const Text = body.usePart();
  const scroller = useRef<HTMLDivElement>(null);
  // 点了里面的链接，换到别的页面后，不留在屏幕上
  const path = usePathname();
  const [openedOn] = useState(path);
  useEffect(() => { if (path !== openedOn) onLeave(); }, [path, openedOn, onLeave]);

  useLayoutEffect(() => {
    const card = scroller.current?.closest<HTMLElement>(".spring-card");
    if (card) growFrom(card, from.current);
  }, [from]);
  useLayoutEffect(() => { if (scroller.current) scroller.current.scrollTop = 0; }, [name]);
  return (
    <>
      <Dialog.Title className="sr-only">{t.nav[name]}</Dialog.Title>
      <div aria-hidden className="shore-top absolute inset-0 -z-1 bg-surface md:hidden" />
      <div aria-hidden className="panel lifted absolute inset-0 -z-1 max-md:hidden" />
      <div className="flex items-center justify-between gap-2 px-3 pt-3 pb-1 md:px-5 md:pt-4">
        <Flow id="community" color="var(--raised)" className="flex min-w-0 gap-1">
          {TABS.map(([key, Icon]) => (
            <button key={key} type="button" aria-pressed={name === key} onClick={() => onName(key)}
              className="group flex h-10 items-center gap-2 rounded-drop px-3 font-semibold whitespace-nowrap text-muted transition-colors hover:text-ink aria-pressed:bg-raised aria-pressed:text-ink sm:px-4">
              <Icon className="size-[18px] shrink-0 group-aria-pressed:text-award max-[23rem]:hidden" aria-hidden />{t.nav[key]}
            </button>
          ))}
        </Flow>
        <Dialog.Close aria-label={t.nav.close} className="pebble grid size-10 shrink-0 place-items-center text-muted hover:bg-raised hover:text-ink"><X className="size-5" strokeWidth={2.5} aria-hidden /></Dialog.Close>
      </div>
      <div ref={scroller} data-reading tabIndex={-1} className="fade-ends min-h-0 overflow-y-auto overscroll-contain outline-none [scrollbar-width:thin] md:mr-1.5 md:mb-3">
        <Grow>
          <div className="px-5 pt-3 pb-[calc(2rem+env(safe-area-inset-bottom))] md:px-8">
            {texts === "failed" ? <Empty bare pet="looking" icon={CloudOff} tone={7} action={<Button size="sm" onClick={retry}>{t.errors.retry}</Button>}>{t.nav.noticeOffline}</Empty>
              : texts && Text ? createElement(Text, { key: name, text: texts[name] })
              : <Waiting />}
          </div>
        </Grow>
      </div>
    </>
  );
}

function Waiting() {
  return (
    <div aria-hidden className="space-y-3 pt-1">
      {["w-4/5", "w-1/4", "w-3/5", "w-3/4", "w-2/3", "w-1/4", "w-4/5", "w-3/5", "w-2/3", "w-1/2"].map((width, index) => <span key={index} className={`loading block h-4 rounded-drop bg-raised ${width}`} />)}
    </div>
  );
}

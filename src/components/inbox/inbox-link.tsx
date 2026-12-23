"use client";

import { ArrowRight, Bell, CloudOff, MessagesSquare, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { Popover } from "radix-ui";
import { createElement, useCallback, useEffect, useRef, useState, type ComponentProps, type MouseEvent } from "react";
import { useLogin } from "@/components/auth/login-here";
import { useCurrentPath } from "@/components/shell/nav-link";
import { inMessages, useUnread } from "@/components/shell/unread";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";
import { Flow } from "@/components/ui/flow";
import { keepOpenForToast } from "@/components/ui/modal";
import { useBackCloses } from "@/components/use-back-closes";
import { useDictionary } from "@/lib/i18n/client";
import { latePart } from "@/lib/late-part";
import { wantsNewTab } from "./notice-link";
import type { InboxPeek, InboxTab } from "./peek-list";
import { ReadAll } from "./read-buttons";

const list = latePart(() => import("./peek-list"));

/** 鼠标刚碰到时取过一次，马上点开就不用再取。 */
const FRESH_MS = 4000;

type Peek = { data: InboxPeek; now: number } | "failed" | "signed-out" | null;

/** 小窗的内容。未读数变了会重新取；取的时候先留着上一次的。 */
function usePeek(open: boolean) {
  const { notices, chats, latest } = useUnread();
  const key = `${notices} ${chats} ${latest}`;
  const [peek, setPeek] = useState<Peek>(null);
  const asked = useRef<{ key: string; at: number } | null>(null);

  const ask = useCallback(async () => {
    if (asked.current?.key === key && Date.now() - asked.current.at < FRESH_MS) return;
    const mine = (asked.current = { key, at: Date.now() });
    const next: Peek = await fetch("/unread/latest", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return "failed" as const;
        const data = (await response.json()) as InboxPeek | null;
        return data ? { data, now: Date.now() } : ("signed-out" as const);
      })
      .catch(() => "failed" as const);
    if (asked.current !== mine) return;
    if (typeof next === "string") asked.current = null;
    setPeek((before) => (next === "failed" && before && typeof before === "object" ? before : next));
  }, [key]);
  useEffect(() => { if (open) void ask(); }, [open, ask]);

  const markRead = (id?: number) => setPeek((before) => before && typeof before === "object"
    ? { ...before, data: { ...before.data, notices: before.data.notices.map((notice) => (id === undefined || notice.id === id ? { ...notice, isRead: true } : notice)) } }
    : before);
  return { peek, ask, retry: () => { setPeek(null); asked.current = null; void ask(); }, markRead };
}

/**
 * 铃铛。点一下，最近的通知和私信像水一样从这里涌出来，看一眼就能收起，不离开这一页。
 * 本来就是个链接：脚本没加载完、想在新标签页打开、已经在消息页时，照样去整页。
 */
export function InboxLink({ side = "bottom", children, ...props }: Omit<ComponentProps<typeof Link>, "href"> & { side?: "top" | "bottom" }) {
  const t = useDictionary();
  const login = useLogin();
  const path = useCurrentPath();
  const { notices, chats } = useUnread();
  /** 在哪一页打开的，换了页就算关了 */
  const [openAt, setOpenAt] = useState<string | null>(null);
  if (openAt !== null && openAt !== path) setOpenAt(null);
  const open = openAt === path;
  const [tab, setTab] = useState<InboxTab>("notifications");
  const { peek, ask, retry, markRead } = usePeek(open);
  const List = list.usePart();
  const close = () => setOpenAt(null);
  useBackCloses(open, close);

  const inInbox = path === "/notifications" || inMessages(path);
  // 只有私信没读时，先看私信
  const first: InboxTab = chats > 0 && notices === 0 ? "messages" : "notifications";
  const click = (event: MouseEvent) => {
    if (inInbox || wantsNewTab(event)) return;
    event.preventDefault();
    if (open) return close();
    setTab(first);
    setOpenAt(path);
  };
  const prepare = () => { if (!inInbox) void ask(); };

  const tabs: { key: InboxTab; label: string; icon: LucideIcon; unread: number }[] = [
    { key: "notifications", label: t.nav.notifications, icon: Bell, unread: notices },
    { key: "messages", label: t.nav.messages, icon: MessagesSquare, unread: chats },
  ];
  return (
    <Popover.Root open={open} onOpenChange={(next) => { if (!next) close(); }}>
      <Popover.Trigger asChild type={undefined}>
        <Link href={`/${first}`} aria-current={inInbox ? "page" : undefined} onClick={click} onPointerEnter={prepare} onPointerDown={prepare} onFocus={prepare} {...props}>{children}</Link>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content side={side} align={side === "top" ? "center" : "end"} sideOffset={side === "top" ? 14 : 8} collisionPadding={12} aria-label={t.nav.inbox}
          onOpenAutoFocus={(event) => { event.preventDefault(); (event.currentTarget as HTMLElement).focus({ preventScroll: true }); }}
          onInteractOutside={keepOpenForToast}
          className="panel sheet z-40 flex max-h-[min(37rem,var(--radix-popover-content-available-height))] w-[min(25.5rem,calc(100vw-1.5rem))] flex-col shadow-lift outline-none">
          <Flow id="peek" color="var(--raised)" className="flex gap-1 px-3 pt-3 pb-1.5">
            {tabs.map(({ key, label, icon: Icon, unread }) => (
              <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}
                className="group flex h-10 items-center gap-2 rounded-drop px-4 font-semibold text-muted transition-colors hover:text-ink aria-pressed:bg-raised aria-pressed:text-ink">
                <Icon className="size-[18px] shrink-0 group-aria-pressed:text-award" aria-hidden />{label}
                {unread > 0 && <span className="text-sm text-danger tabular-nums">{unread > 99 ? "99+" : unread}</span>}
              </button>
            ))}
          </Flow>
          <div className="fade-end min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-4 [scrollbar-width:thin]">
            {peek === "failed" ? <Empty bare pet="looking" icon={CloudOff} tone={7} action={<Button size="sm" onClick={retry}>{t.errors.retry}</Button>}>{t.notifications.offline}</Empty>
              : peek === "signed-out" ? <Empty bare pet="asleep" icon={Bell} action={<Button variant="signal" size="sm" onClick={() => { close(); login?.({ kind: "resend", retry }); }}>{t.nav.login}</Button>}>{t.notifications.signedOut}</Empty>
              : peek && List ? createElement(List, { key: tab, data: peek.data, tab, now: peek.now, onRead: markRead, onOpened: close })
              : <Waiting />}
          </div>
          <div className="flex items-center justify-between gap-2 px-3 pb-3">
            {tab === "notifications" ? <ReadAll onRead={() => markRead()} /> : null}
            <Link href={`/${tab}`} replace className="group ml-auto flex h-9 items-center gap-1.5 rounded-drop px-3.5 text-sm font-semibold text-muted hover:bg-raised hover:text-ink">
              {tab === "messages" ? t.chat.seeAll : t.notifications.seeAll}<ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function Waiting() {
  return (
    <div aria-hidden>
      {["w-3/5", "w-4/5", "w-1/2", "w-2/3"].map((width) => (
        <div key={width} className="flex items-center gap-3 p-2.5">
          <span className="pebble loading size-10 shrink-0 bg-raised" />
          <span className="flex-1 space-y-2"><span className={`loading block h-3.5 rounded-drop bg-raised ${width}`} /><span className="loading block h-3 w-1/4 rounded-drop bg-raised" /></span>
        </div>
      ))}
    </div>
  );
}

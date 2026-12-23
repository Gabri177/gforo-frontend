"use client";

import { createContext, use, useCallback, useEffect, useState, type ReactNode } from "react";
import { useDictionary } from "@/lib/i18n/client";
import { useInBrowser } from "@/lib/in-browser";
import { cn } from "@/lib/utils";
import { useCurrentPath } from "./nav-link";
import { useLiveNotices } from "./use-live-notices";

/** 平时有变化会马上推过来，见 useLiveNotices。这是推不过来时的后备 */
const POLL_MS = 60_000;
/** 正在看私信时查得勤一点 */
const CHAT_POLL_MS = 10_000;

export const inMessages = (path: string) => path === "/messages" || path.startsWith("/messages/");

/** notices：未读通知数；chats：几个人发来了没读的私信；latest：最近一条私信的时间；bricks：我的砖。 */
export type UnreadCounts = { notices: number; chats: number; latest: string | null; bricks: { balance: number; checkedIn: boolean } | null };
const NONE: UnreadCounts = { notices: 0, chats: 0, latest: null, bricks: null };

const UnreadContext = createContext<UnreadCounts & { reload: () => void }>({ ...NONE, reload: () => {} });
/** 页面是一块一块送来的，未读数可能比后面的块先到，所以每一块接手后才用真正的数字。 */
export function useUnread() {
  const unread = use(UnreadContext);
  return useInBrowser() ? unread : { ...NONE, reload: unread.reload };
}

/** 未读数。有新的马上更新，换页、回到这个标签页时也更新；没登录就不查。 */
export function UnreadProvider({ children }: { children: ReactNode }) {
  const path = useCurrentPath();
  const [counts, setCounts] = useState(NONE);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((value) => value + 1), []);

  useEffect(() => {
    const abort = new AbortController();
    const check = async () => {
      if (document.hidden) return;
      try {
        const response = await fetch("/unread", { signal: abort.signal, cache: "no-store" });
        const next = (await response.json()) as UnreadCounts | null;
        setCounts(next ?? NONE);
        if (next === null) clearInterval(timer);
      } catch { /* 查不到就保留上次的数字 */ }
    };
    const timer = setInterval(check, inMessages(path) ? CHAT_POLL_MS : POLL_MS);
    void check();
    document.addEventListener("visibilitychange", check);
    return () => {
      abort.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [path, version]);

  // 登录了才有砖
  useLiveNotices(counts.bricks !== null, reload);

  return <UnreadContext value={{ ...counts, reload }}>{children}</UnreadContext>;
}

/** 角标：一滴水挂在铃铛上，旁边连着一小滴。 */
export function UnreadBadge({ className }: { className?: string }) {
  const t = useDictionary();
  const { notices, chats } = useUnread();
  const count = notices + chats;
  if (!count) return null;
  return (
    <span key={count} className={cn("count-drop pop", className)}>
      <span aria-hidden className="relative">{count > 99 ? "99+" : count}</span><span className="sr-only">{t.nav.unread(count)}</span>
    </span>
  );
}

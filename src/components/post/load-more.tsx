"use client";

import { startTransition, useEffect, useEffectEvent, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { buttonStyles } from "@/components/ui/button";
import { Level } from "@/components/ui/liquid";
import { useActionError } from "@/components/use-action-error";
import { morePosts } from "@/lib/actions/feed";
import { attempt, OFFLINE } from "@/lib/attempt";
import type { FeedOrder } from "@/lib/feed";
import { useDictionary, useLang } from "@/lib/i18n/client";
import { LiveList, type Live } from "./live-list";

export type FeedItem = { id: number; card: ReactNode };

/** 连着自动加载这么多页后停一下，让人自己决定要不要继续。 */
const AUTO_PAGES = 5;
/** 离底部还有这么远时就开始取，滑到时已经在了。 */
const AHEAD = "1200px";

/** 首页的帖子，往下看时自动接着加载，不用翻页也不用点。没有脚本时，按钮就是去第二页的链接。 */
export function LoadMore({ first, hasMore, order, nextHref, className, live }: { first: FeedItem[]; hasMore: boolean; order: FeedOrder; nextHref: string; className: string; /** 按时间排时才有，见 LiveList */ live?: Live }) {
  const t = useDictionary();
  const lang = useLang();
  const showError = useActionError();
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const [failed, setFailed] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const [rest, setRest] = useState<{ items: FeedItem[]; page: number; more: boolean }>({ items: [], page: 1, more: hasMore });

  // 加载时别人可能发了新帖，后一页会和前一页重复几个
  const seen = new Set(first.map(({ id }) => id));
  // 比第一页还新的不接在后面，由上面的提示放到最前面
  const newest = live ? Math.max(0, ...seen) : Infinity;
  const later = rest.items.filter(({ id }) => id <= newest && !seen.has(id) && seen.add(id));

  // 不用 useTransition：加载没结束时点开帖子，React 会让跳转一起等着
  const load = async (byHand: boolean) => {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    const result = await attempt(morePosts(order, rest.page + 1, lang));
    busy.current = false;
    setPending(false);
    // 自动加载失败时不弹提示，留着按钮，想看的人自己点
    setFailed(!result.ok);
    if (!result.ok) return !byHand ? undefined : result.code === OFFLINE ? void toast.error(t.feed.offline) : showError(result);
    // 新卡片还没完全到时，直接更新会让整个列表退回骨架屏，看到的位置也丢了
    startTransition(() => setRest(({ items, page }) => ({ items: [...items, ...result.data.items], page: page + 1, more: result.data.more })));
  };
  const onClick = (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    void load(true);
  };
  const auto = rest.more && !failed && rest.page % AUTO_PAGES !== 0;
  const loadAhead = useEffectEvent(() => void load(false));
  useEffect(() => {
    if (!auto || !end.current) return;
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) loadAhead(); }, { rootMargin: `0px 0px ${AHEAD}` });
    observer.observe(end.current);
    return () => observer.disconnect();
    // 加载完一页后重新看一次：内容不够长时，按钮可能一直在屏幕里
  }, [auto, rest.page]);
  // 断网时停下的，网络一恢复就接着自动加载
  useEffect(() => {
    if (!failed) return;
    const retry = () => setFailed(false);
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [failed]);
  return (
    <>
      {live
        ? <LiveList live={live} items={first} className={className} onRestart={() => setRest({ items: [], page: 1, more: true })}>{later.map(({ card }) => card)}</LiveList>
        : <ol className={className}>{first.map(({ card }) => card)}{later.map(({ card }) => card)}</ol>}
      <div ref={end} className="mt-5 text-center [overflow-anchor:none]" role="status">
        {rest.more
          ? <a href={nextHref} onClick={onClick} aria-busy={pending} className={buttonStyles({ size: "lg", className: "px-10 [--rim:transparent]" })}>{pending && <Level value={0.88} color="color-mix(in srgb, var(--ink) 11%, transparent)" className="filling -z-1" />}{pending ? t.feed.loading : t.feed.more}</a>
          : rest.page > 1 && <p className="text-sm text-muted">{t.feed.end}</p>}
      </div>
    </>
  );
}

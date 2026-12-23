"use client";

import { useRouter } from "next/navigation";
import { startTransition, useLayoutEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { useActionError } from "@/components/use-action-error";
import { newerPosts } from "@/lib/actions/feed";
import { attempt, OFFLINE } from "@/lib/attempt";
import { useDictionary, useLang } from "@/lib/i18n/client";
import { calm, glow, play } from "@/lib/motion";
import type { FeedItem } from "./load-more";
import { NewPostsPill } from "./new-posts-pill";
import { useNewPosts } from "./use-new-posts";

export type Live = { /** 只看这个板块，null 是全部 */ board: number | null; me: number | null; /** 拉黑了的人，发了新帖不提醒 */ hidden?: number[]; /** 翻到后面几页时填第一页的地址，点了先回到第一页 */ firstPage?: string };

type Props = {
  live: Live; items: FeedItem[]; className: string;
  /** 接在后面的 */
  children?: ReactNode;
  /** 一个帖子都没有时显示 */
  empty?: ReactNode;
  /** 新帖太多，接不上现在的列表，已经整个重新取了 */
  onRestart?: () => void;
};

/** 顶栏的高度，再留一点空。手机上的顶栏矮一些。 */
const topGap = () => (matchMedia("(min-width: 48rem)").matches ? 84 : 68);

/** 按时间排的帖子列表。有人发新帖时，上面落下来一滴提示；点一下回到最上面，新帖就在那里。看到一半的内容不会自己跳。 */
export function LiveList({ live: { board, me, hidden, firstPage }, items, className, children, empty, onRestart }: Props) {
  const router = useRouter();
  const t = useDictionary();
  const lang = useLang();
  const showError = useActionError();
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const [going, startGoing] = useTransition();
  const [fetching, setFetching] = useState(false);
  const [fresh, setFresh] = useState<FeedItem[]>([]);
  /** 每次点完加一，用来播放落下来的动画 */
  const [landed, setLanded] = useState({ times: 0, count: 0 });
  const newest = firstPage ? null : Math.max(0, ...items.map(({ id }) => id));
  const { posts: all, from, markSeen } = useNewPosts({ board, newest, me });
  const posts = hidden?.length ? all.filter(({ userId }) => !hidden.includes(userId)) : all;
  // 页面自己刷新过以后，前面的就已经在里面了
  const added = fresh.filter(({ id }) => id > (newest ?? 0));

  const show = async () => {
    if (fetching || going) return;
    if (firstPage) return startGoing(() => { router.push(firstPage); router.refresh(); });
    setFetching(true);
    const result = await attempt(newerPosts({ board, after: from ?? 0, lang }));
    setFetching(false);
    if (!result.ok) return result.code === OFFLINE ? void toast.error(t.feed.offline) : showError(result);
    const { items: more, whole } = result.data;
    startTransition(() => {
      if (whole) setFresh((before) => [...more, ...before]);
      else { setFresh([]); onRestart?.(); }
      markSeen(Math.max(from ?? 0, ...all.map(({ id }) => id), ...more.map(({ id }) => id)));
      setLanded(({ times }) => ({ times: times + 1, count: more.length }));
    });
  };

  useLayoutEffect(() => {
    if (!landed.times || !list.current) return;
    const top = list.current.getBoundingClientRect().top - topGap();
    if (top < 0) {
      // 隔得很远时先跳到附近，不用看着几十屏滚过去
      if (top < -innerHeight * 1.5) scrollBy({ top: top + innerHeight * 0.7, behavior: "instant" });
      scrollTo({ top: scrollY + list.current.getBoundingClientRect().top - topGap(), behavior: calm() ? "instant" : "smooth" });
    }
    const cards = [...list.current.children].slice(0, landed.count);
    cards.slice(0, 6).forEach((card, i) => {
      play(card, [{ translate: "0 -46px", scale: "0.94 0.8", opacity: 0 }, { opacity: 1, offset: 0.4 }, { translate: "0", scale: "1", opacity: 1 }], { duration: 720, delay: i * 70, fill: "backwards", spring: true });
      glow(card, 2200);
    });
    // 提示收起来以后，键盘接着从第一个新帖走。这时已经在点别的东西，就不抢
    if (root.current?.firstElementChild?.contains(document.activeElement)) cards[0]?.querySelector<HTMLElement>("a.cover, h2 a")?.focus({ preventScroll: true });
  }, [landed]);

  return (
    <div ref={root}>
      <NewPostsPill posts={posts} pending={fetching || going} onClick={() => void show()} />
      {added.length + items.length > 0 || !empty ? <ol ref={list} className={className}>{added.map(({ card }) => card)}{items.map(({ card }) => card)}{children}</ol> : empty}
    </div>
  );
}

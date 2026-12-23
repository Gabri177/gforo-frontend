"use client";

import { useEffect, useEffectEvent, useState } from "react";
import type { NewPost } from "@/lib/api/types";

const FIRST_RETRY_MS = 2_000;
const LAST_RETRY_MS = 60_000;

type Options = { /** 只看这个板块，null 是全部 */ board: number | null; /** 页面上最新的帖子编号。翻到后面几页时不知道，是 null */ newest: number | null; /** 自己发的不用提醒 */ me: number | null };

/**
 * 列表打开以后，别人又发了哪些帖子。服务器有新帖就推过来，不用一直问。
 * 切到别的标签页时断开，回来时重连并补上错过的：浏览器对一个网站能开的连接很少，开着很多页时不能都占着。
 */
export function useNewPosts({ board, newest, me }: Options) {
  const [seen, setSeen] = useState(newest);
  const [posts, setPosts] = useState<NewPost[]>([]);
  const from = newest === null ? seen : Math.max(newest, seen ?? 0);
  const startingFrom = useEffectEvent(() => from);

  useEffect(() => {
    let source: EventSource | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let wait = FIRST_RETRY_MS;
    const close = () => { clearTimeout(timer); source?.close(); source = null; };
    const open = () => {
      if (source || document.hidden) return;
      const query = new URLSearchParams();
      const start = startingFrom();
      if (board !== null) query.set("board", String(board));
      if (start !== null) query.set("after", String(start));
      source = new EventSource(`/live?${query}`);
      const on = <T,>(name: string, run: (data: T) => void) => source?.addEventListener(name, (event) => run(JSON.parse((event as MessageEvent<string>).data)));
      on<{ newest: number; posts: NewPost[] }>("sync", (now) => {
        wait = FIRST_RETRY_MS;
        setPosts(now.posts);
        setSeen((value) => value ?? now.newest);
      });
      on<NewPost>("created", (post) => setPosts((all) => [...all.filter(({ id }) => id !== post.id), post]));
      on<number>("deleted", (gone) => setPosts((all) => all.filter(({ id }) => id !== gone)));
      // 自己重连，不靠浏览器：要带上现在看到哪里了
      source.onerror = () => {
        close();
        timer = setTimeout(open, wait * (0.7 + Math.random() * 0.6));
        wait = Math.min(wait * 2, LAST_RETRY_MS);
      };
    };
    const reopen = () => { close(); open(); };
    const onVisible = () => (document.hidden ? close() : reopen());
    open();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", reopen);
    return () => {
      close();
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", reopen);
    };
  }, [board]);

  return { from, posts: posts.filter((post) => post.id > (from ?? 0) && post.userId !== me), markSeen: setSeen };
}

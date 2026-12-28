"use client";

import { useState } from "react";
import { useLive } from "@/components/use-live";
import type { NewPost } from "@/lib/api/types";

type Options = { /** 只看这个板块，null 是全部 */ board: number | null; /** 页面上最新的帖子编号。翻到后面几页时不知道，是 null */ newest: number | null; /** 自己发的不用提醒 */ me: number | null };

/** 列表打开以后，别人又发了哪些帖子。 */
export function useNewPosts({ board, newest, me }: Options) {
  const [seen, setSeen] = useState(newest);
  const [posts, setPosts] = useState<NewPost[]>([]);
  const from = newest === null ? seen : Math.max(newest, seen ?? 0);

  useLive({
    part: board,
    address: () => {
      const query = new URLSearchParams();
      if (board !== null) query.set("board", String(board));
      if (from !== null) query.set("after", String(from));
      return `/live?${query}`;
    },
    on: {
      sync: (now: { newest: number; posts: NewPost[] }) => {
        setPosts(now.posts);
        setSeen((value) => value ?? now.newest);
      },
      created: (post: NewPost) => setPosts((all) => [...all.filter(({ id }) => id !== post.id), post]),
      deleted: (gone: number) => setPosts((all) => all.filter(({ id }) => id !== gone)),
    },
  });

  return { from, posts: posts.filter((post) => post.id > (from ?? 0) && post.userId !== me), markSeen: setSeen };
}

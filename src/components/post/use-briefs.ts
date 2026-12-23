"use client";

import { useEffect, useState } from "react";
import type { Briefs, PostBrief } from "@/lib/post-brief";

const TYPING_MS = 250;
const GIVE_UP_MS = 12_000;
/** 查过的帖子，写回复的这段时间里不再问一遍 */
const known = new Map<number, PostBrief | null>();

export const rememberBrief = (post: PostBrief) => { known.set(post.id, post); };
export const knownTitle = (id: number) => known.get(id)?.title;

/** 按编号取。断网时就不记，下次再问。 */
export async function loadBriefs(ids: number[], signal?: AbortSignal): Promise<void> {
  const missing = ids.filter((id) => !known.has(id));
  if (!missing.length) return;
  const giveUp = AbortSignal.timeout(GIVE_UP_MS);
  const response = await fetch(`/posts/find?ids=${missing.join(",")}`, { signal: signal ? AbortSignal.any([signal, giveUp]) : giveUp }).catch(() => null);
  const posts: PostBrief[] | null = response?.ok ? await response.json().catch(() => null) : null;
  if (!posts) return;
  posts.forEach(rememberBrief);
  missing.forEach((id) => { if (!known.has(id)) known.set(id, null); });
}

const pick = (ids: number[]): Briefs => new Map(ids.flatMap((id) => { const post = known.get(id); return post === undefined ? [] : [[id, post] as const]; }));

/** 编辑框里的小卡片和预览都用它。 */
export function useBriefs(ids: number[]): Briefs {
  const [, refresh] = useState(0);
  const wanted = ids.join(",");
  useEffect(() => {
    const missing = wanted.split(",").filter(Boolean).map(Number).filter((id) => !known.has(id));
    if (!missing.length) return;
    const stop = new AbortController();
    const timer = setTimeout(() => loadBriefs(missing, stop.signal).then(() => { if (!stop.signal.aborted) refresh((n) => n + 1); }), TYPING_MS);
    return () => { clearTimeout(timer); stop.abort(); };
  }, [wanted]);
  return pick(ids);
}

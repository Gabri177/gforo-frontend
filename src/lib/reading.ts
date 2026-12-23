"use client";

import { useSyncExternalStore } from "react";

/** 每个帖子看到了第几层，只记在这个浏览器里，最多记最近的 200 个帖子。 */
const KEY = "gf_read";
const MAX = 200;

type Spots = [postId: number, floor: number][];

function load(): Spots {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter((item): item is Spots[number] => Array.isArray(item) && Number.isSafeInteger(item[0]) && Number.isSafeInteger(item[1])) : [];
  } catch {
    return [];
  }
}

const floorIn = (spots: Spots, postId: number) => spots.find(([id]) => id === postId)?.[1] ?? 0;

/** 一次最多往前走这么多层才算接着看，比一页多一点。 */
const NEAR = 12;

/** 只记一路看下来的：回头翻看，或者跳到最新一层看一眼，都不会忘掉真正看到哪里。 */
export function rememberFloor(postId: number, floor: number) {
  const spots = load();
  const before = floorIn(spots, postId);
  if (floor <= before || floor > before + NEAR) return;
  try { localStorage.setItem(KEY, JSON.stringify([[postId, floor], ...spots.filter(([id]) => id !== postId)].slice(0, MAX))); } catch { /* 存不了就算了 */ }
}

/** 最近打开过的帖子，新的在前。引用帖子时先列出来，多半就是刚看过的那个。也只记在这个浏览器里。 */
const SEEN = "gf_seen";
const SEEN_MAX = 12;

export function recentPosts(): number[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(SEEN) ?? "[]");
    return Array.isArray(saved) ? saved.filter((id): id is number => Number.isSafeInteger(id) && id > 0) : [];
  } catch {
    return [];
  }
}

export function rememberPost(postId: number) {
  try { localStorage.setItem(SEEN, JSON.stringify([postId, ...recentPosts().filter((id) => id !== postId)].slice(0, SEEN_MAX))); } catch { /* 存不了就算了 */ }
}

export function clearReading() {
  try { [KEY, SEEN].forEach((key) => localStorage.removeItem(key)); } catch { /* 同上 */ }
}

/** 打开帖子那一刻记着的楼层。看的过程中不变，不然提示会跟着滚动变来变去。 */
const opened = new Map<number, number>();
/** 每次回到帖子开头时重新读一次。 */
export function useLastFloor(postId: number): number {
  return useSyncExternalStore(
    () => {
      opened.set(postId, floorIn(load(), postId));
      return () => { opened.delete(postId); };
    },
    () => opened.get(postId) ?? 0,
    () => 0,
  );
}

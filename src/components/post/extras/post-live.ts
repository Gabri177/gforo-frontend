"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { Around, ShortReply } from "@/lib/api/watching";

/** 页面先忙完自己的，再去连。一翻而过的不连 */
const SETTLE_MS = 1_200;
const FIRST_RETRY_MS = 3_000;
const LAST_RETRY_MS = 60_000;
const KEEP = 60;

type State = { around: Around | null; /** 短回复，从旧到新 */ short: ShortReply[]; /** 金砖是什么时候被挖走的 */ found: number };
type Post = { state: State; listeners: Set<() => void>; /** 几处在用，其中几处要短回复 */ uses: number; shorts: number; source: EventSource | null; timer?: ReturnType<typeof setTimeout>; wait: number; /** 现在连着的这条带不带短回复 */ withShort: boolean };
const EMPTY: State = { around: null, short: [], found: 0 };
const posts = new Map<number, Post>();
const postOf = (id: number): Post => {
  const there = posts.get(id) ?? { state: EMPTY, listeners: new Set(), uses: 0, shorts: 0, source: null, wait: FIRST_RETRY_MS, withShort: false };
  posts.set(id, there);
  return there;
};

/** 一个浏览器开几页只算一个人。编号是随便取的，和账号没有关系。 */
let who = "";
function whoAmI() {
  if (who) return who;
  const fresh = crypto.randomUUID?.() ?? `${Math.random()}`.slice(2).padEnd(8, "0");
  try {
    who = localStorage.getItem("gf-here") ?? "";
    if (!who) localStorage.setItem("gf-here", (who = fresh));
  } catch { who = fresh; }
  return who;
}

function change(post: Post, next: Partial<State>) {
  post.state = { ...post.state, ...next };
  post.listeners.forEach((listener) => listener());
}

function leave(post: Post) {
  clearTimeout(post.timer);
  post.timer = undefined;
  post.source?.close();
  post.source = null;
}

function connect(id: number, post: Post) {
  const short = post.shorts > 0;
  const source = (post.source = new EventSource(`/post-live?post=${id}&who=${whoAmI()}${short ? "&short" : ""}`));
  post.withShort = short;
  source.onopen = () => { post.wait = FIRST_RETRY_MS; };
  source.addEventListener("around", ({ data }: MessageEvent<string>) => change(post, { around: JSON.parse(data) as Around }));
  source.addEventListener("found", ({ data }: MessageEvent<string>) => change(post, { found: Number(data) }));
  source.addEventListener("short", ({ data }: MessageEvent<string>) => {
    const newest = post.state.short.at(-1)?.id ?? 0;
    const fresh = (JSON.parse(data) as ShortReply[]).filter((reply) => reply.id > newest);
    if (fresh.length) change(post, { short: [...post.state.short, ...fresh].slice(-KEEP) });
  });
  source.onerror = () => {
    // 服务器说不用连了（204），浏览器会直接关掉，那就过很久再试
    const wait = source.readyState === EventSource.CLOSED ? LAST_RETRY_MS : post.wait;
    source.close();
    if (post.source !== source) return;
    post.source = null;
    post.timer = setTimeout(() => { post.timer = undefined; connect(id, post); }, wait * (0.7 + Math.random() * 0.6));
    post.wait = Math.min(post.wait * 2, LAST_RETRY_MS);
  };
}

/** 该连的连上，该断的断开。切到别的标签页就不算在看了。 */
function settle(id: number, post: Post) {
  if (!post.uses || document.hidden) {
    leave(post);
    if (post.state.around) change(post, { around: null });
    if (!post.uses && !post.listeners.size) posts.delete(id);
    return;
  }
  if (post.source && post.shorts > 0 && !post.withShort) leave(post);
  if (!post.source && !post.timer) post.timer = setTimeout(() => { post.timer = undefined; connect(id, post); }, post.state.around ? 0 : SETTLE_MS);
}

function join(id: number, short: boolean) {
  const mine = postOf(id);
  mine.uses += 1;
  if (short) mine.shorts += 1;
  const look = () => settle(id, mine);
  look();
  document.addEventListener("visibilitychange", look);
  return () => {
    document.removeEventListener("visibilitychange", look);
    mine.uses -= 1;
    if (short) mine.shorts -= 1;
    // 换一页楼层时，马上又有人用，先不急着断
    setTimeout(look, 300);
  };
}

/** 这个帖子现在的动静。同一页上几处一起用，也只连一条。on 为 false 时只听，不为它去连。 */
export function usePostLive(postId: number, { on = true, short = false }: { on?: boolean; short?: boolean } = {}): State {
  const [store] = useState(() => ({
    subscribe: (listener: () => void) => {
      const { listeners } = postOf(postId);
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    read: () => posts.get(postId)?.state ?? EMPTY,
  }));
  useEffect(() => (on ? join(postId, short) : undefined), [postId, on, short]);
  return useSyncExternalStore(store.subscribe, store.read, () => EMPTY);
}

const SAY_EVERY_MS = 4_000;
const said = new Map<number, number>();
/** 告诉大家我正在写。几秒才说一次；写完了说一声 stop，不用等它自己过去。 */
export function sayTyping(postId: number, stop = false) {
  const last = said.get(postId) ?? 0;
  if (stop ? !last : Date.now() - last < SAY_EVERY_MS) return;
  if (stop) said.delete(postId);
  else said.set(postId, Date.now());
  void fetch(`/post-live?post=${postId}&who=${whoAmI()}${stop ? "&stop" : ""}`, { method: "POST", keepalive: true }).catch(() => {});
}

"use client";

import { useSyncExternalStore } from "react";

/**
 * 这次打开网站后点过的赞和收藏。点了马上按点的显示，不等服务器；
 * 同一个帖子的赞在页面上不止一处，这里记一份，点一处，处处都变。
 */
const chosen = new Map<string, boolean>();
const busy = new Set<string>();
const listeners = new Set<() => void>();

function set(key: string, liked: boolean) {
  chosen.set(key, liked);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** 现在该显示成赞了还是没赞。没点过时以服务器给的为准。 */
export const useLiked = (key: string, fromServer: boolean) => useSyncExternalStore(subscribe, () => chosen.get(key) ?? fromServer, () => fromServer);

/**
 * 连着点几下时等上一次结束，再看最后想要的是哪种，不一样才再发一次。
 * send 收到的是要变成哪种，返回有没有成功；没成功就变回去。
 */
export async function switchLike(key: string, shown: boolean, send: (next: boolean) => Promise<boolean>) {
  set(key, !shown);
  if (busy.has(key)) return;
  busy.add(key);
  let saved = shown;
  while (saved !== chosen.get(key)) {
    if (!(await send(!saved))) {
      set(key, saved);
      break;
    }
    saved = !saved;
  }
  busy.delete(key);
}

/** 换了账号，之前点的就不算了。 */
export function forgetLikes() {
  chosen.clear();
  listeners.forEach((listener) => listener());
}

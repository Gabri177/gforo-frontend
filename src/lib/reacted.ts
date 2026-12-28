"use client";

import { useSyncExternalStore } from "react";
import type { ReactionKind } from "./reactions";

/** 这次打开网站后点过的表情，点了马上按点的显示。null 是收回了。做法和 likes.ts 一样。 */
const chosen = new Map<string, ReactionKind | null>();
const busy = new Set<string>();
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

export const useReacted = (key: string, fromServer: ReactionKind | null) =>
  useSyncExternalStore(subscribe, () => (chosen.has(key) ? chosen.get(key) ?? null : fromServer), () => fromServer);

/** 连着换几个时，等上一次结束，再发最后选的那个。send 返回有没有成功，没成功就变回去。 */
export async function chooseReaction(key: string, shown: ReactionKind | null, next: ReactionKind | null, send: (kind: ReactionKind | null) => Promise<boolean>) {
  chosen.set(key, next);
  tell();
  if (busy.has(key)) return;
  busy.add(key);
  let saved = shown;
  while (saved !== (chosen.get(key) ?? null)) {
    const wanted = chosen.get(key) ?? null;
    if (!(await send(wanted))) { chosen.set(key, saved); tell(); break; }
    saved = wanted;
  }
  busy.delete(key);
}

/** 换了账号，之前点的就不算了。 */
export function forgetReactions() {
  chosen.clear();
  tell();
}

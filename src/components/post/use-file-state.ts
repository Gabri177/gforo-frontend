import { useCallback, useSyncExternalStore } from "react";
import { MAX_STATES, type FileState } from "@/lib/media";

/** 问到的。null 是问过了，但是没有回答：断网了，或者文件已经删掉 */
const states = new Map<string, FileState | null>();
const watching = new Map<string, Set<() => void>>();
/** 正在压的，隔一会儿再问一次。刚开始问得勤，封面一两秒就好；压得久的，问得少一点 */
const every = (waited: number) => (waited < 8000 ? 1500 : waited < 2 * 60_000 ? 4000 : 15_000);
let since = 0;
let gather: ReturnType<typeof setTimeout> | undefined;
let again: ReturnType<typeof setTimeout> | undefined;
const fresh = new Set<string>();

async function ask(keys: string[]) {
  for (let i = 0; i < keys.length; i += MAX_STATES) {
    const some = keys.slice(i, i + MAX_STATES);
    const answer = await fetch(`/file/state?keys=${some.join(",")}`).then((response) => (response.ok ? (response.json() as Promise<FileState[]>) : null), () => null);
    for (const key of some) {
      // 没问成的时候，原来知道的还算数
      const next = answer ? (answer.find(({ fileKey }) => fileKey === key) ?? null) : (states.get(key) ?? null);
      if (JSON.stringify(next) === JSON.stringify(states.get(key))) continue;
      states.set(key, next);
      watching.get(key)?.forEach((notify) => notify());
    }
  }
  plan();
}

const pending = () => [...watching.keys()].filter((key) => states.get(key)?.pending);
const look = () => void ask(pending());
/** 有还在压的才接着问，页面看不见时不问。 */
function plan() {
  clearTimeout(again);
  if (!pending().length) { since = 0; return; }
  since ||= Date.now();
  again = setTimeout(() => (document.hidden ? document.addEventListener("visibilitychange", look, { once: true }) : look()), every(Date.now() - since));
}

function watch(key: string, notify: () => void) {
  const group = watching.get(key) ?? new Set();
  watching.set(key, group.add(notify));
  // 一页里有好几个视频时，攒在一起只问一次
  if (!states.get(key) || states.get(key)?.pending) {
    fresh.add(key);
    gather ??= setTimeout(() => { gather = undefined; const keys = [...fresh]; fresh.clear(); void ask(keys); }, 30);
  }
  return () => {
    group.delete(notify);
    if (!group.size) watching.delete(key);
  };
}

/** 再问一次，拿到最新的。 */
export async function refreshFileState(key: string): Promise<FileState | null> {
  await ask([key]);
  return states.get(key) ?? null;
}

/** 传上来的视频现在是什么样，还在压的话压好了会自己变。undefined 是还没问到，null 是问不到。ready 是 false 时先不问。 */
export function useFileState(key: string, ready = true): FileState | null | undefined {
  const subscribe = useCallback((notify: () => void) => (ready ? watch(key, notify) : () => {}), [key, ready]);
  return useSyncExternalStore(subscribe, () => (ready ? states.get(key) : undefined), () => undefined);
}

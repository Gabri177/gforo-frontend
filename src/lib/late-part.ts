"use client";

import { useEffect, useSyncExternalStore, type ComponentType } from "react";

const RETRY_MS = 3000;

/**
 * 有点大、不是每个人都用的部分，用到才下载。
 * 不用 next/dynamic：它第一次显示时固定会闪 0.3 秒的“正在打开”，哪怕早就下载好了；断网时还会让整页出错。
 * usePart 没下载完时返回 null，会一直试到成功；load 用来提前下载。
 */
export function latePart<Props>(fetchPart: () => Promise<{ default: ComponentType<Props> }>) {
  let Part: ComponentType<Props> | null = null;
  let loading: Promise<void> | null = null;
  const listeners = new Set<() => void>();

  const load = (): Promise<void> => {
    loading ??= fetchPart().then(
      (module) => {
        Part = module.default;
        listeners.forEach((listener) => listener());
      },
      () => { loading = null; },
    );
    return loading;
  };
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  };
  const usePart = () => {
    const Ready = useSyncExternalStore(subscribe, () => Part, () => null);
    useEffect(() => {
      if (Ready) return;
      void load();
      const timer = setInterval(load, RETRY_MS);
      return () => clearInterval(timer);
    }, [Ready]);
    return Ready;
  };
  return { load, usePart };
}

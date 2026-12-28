"use client";

import { useRouter } from "next/navigation";
import { flowBack } from "./page-current";

/** 返回上一页。从别的网站直接点进来时没有上一页，就去首页。 */
export function useBack() {
  const router = useRouter();
  return () => {
    const { navigation } = window as { navigation?: { canGoBack: boolean } };
    if (navigation ? navigation.canGoBack : history.length > 1) flowBack(() => router.back());
    else router.push("/");
  };
}

/** 浏览器里的上一页是不是这个地址。问不出来的浏览器一律当作不是。 */
export function cameFrom(path: string): boolean {
  const { navigation } = window as { navigation?: { currentEntry: { index: number } | null; entries: () => { url: string | null }[] } };
  const before = navigation?.entries()[(navigation.currentEntry?.index ?? 0) - 1]?.url;
  return !!before && new URL(before).pathname === path;
}

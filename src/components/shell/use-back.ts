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

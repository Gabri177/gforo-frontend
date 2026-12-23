"use client";

import { useLang } from "@/lib/i18n/client";
import { useInBrowser } from "@/lib/in-browser";
import { clockTime } from "@/lib/utils";

/** 几点几分要按看的人所在的时区算，服务器不知道，所以到了浏览器里才显示。 */
export function ChatTime({ iso }: { iso: string }) {
  const lang = useLang();
  const inBrowser = useInBrowser();
  return <time dateTime={iso} className="my-3 block text-center text-xs text-muted">{inBrowser ? clockTime(iso, lang) : "\u00a0"}</time>;
}

"use client";

import { useDictionary } from "@/lib/i18n/client";

/** 注册就表示同意规则和隐私说明。 */
export function Agreement() {
  const t = useDictionary();
  const [before, and, after] = t.register.agree;
  return <p className="text-center text-[13px] text-muted">{before}<a href="/rules" target="_blank" className="font-semibold text-link hover:underline">{t.nav.rules}</a>{and}<a href="/privacy" target="_blank" className="font-semibold text-link hover:underline">{t.nav.privacy}</a>{after}</p>;
}

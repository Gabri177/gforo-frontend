import { BUILT_IN, type Notice } from "@/lib/community";
import type { Lang } from "@/lib/i18n/dictionaries";
import { ApiError } from "./backend";
import { getCommunityPage } from "./queries";

/** 社区规则或隐私说明。站长没写过、后端连不上时，用网站自带的那一份。 */
export async function getNoticeText(name: Notice, lang: Lang) {
  const saved = await getCommunityPage(name).catch((error) => { if (error instanceof ApiError) return null; throw error; });
  return saved?.content.trim() || BUILT_IN[name][lang];
}

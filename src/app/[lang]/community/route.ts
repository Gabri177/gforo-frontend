import type { NoticeTexts } from "@/components/community/community-here";
import { getNoticeText } from "@/lib/api/community";
import { DEFAULT_LANG, isLang } from "@/lib/i18n/dictionaries";

/** 就地弹出的社区规则和隐私说明，两份一起给，来回切换不用等。 */
export async function GET(_: Request, { params }: RouteContext<"/[lang]/community">) {
  const { lang: asked } = await params;
  const lang = isLang(asked) ? asked : DEFAULT_LANG;
  const [rules, privacy] = await Promise.all([getNoticeText("rules", lang), getNoticeText("privacy", lang)]);
  return Response.json({ rules, privacy } satisfies NoticeTexts);
}

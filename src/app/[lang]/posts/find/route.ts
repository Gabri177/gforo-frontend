import type { NextRequest } from "next/server";
import { ApiError } from "@/lib/api/backend";
import { toBriefs } from "@/lib/api/briefs";
import { getFeed, getPostsByIds, searchPosts } from "@/lib/api/queries";
import { DEFAULT_LANG, dictionaries, isLang } from "@/lib/i18n/dictionaries";
import { postIdIn } from "@/lib/post-brief";
import { SEARCH_MAX } from "@/lib/utils";

const SHOWN = 8;
const SEEN_SHOWN = 4;

const idsIn = (value: string | null) => [...new Set((value ?? "").split(",").filter((id) => /^[1-9]\d{0,14}$/.test(id)).map(Number))];

/**
 * 选帖子时用。q 是打的字；还没打字时，先列 seen 里刚看过的，再列最新的。
 * 只给 ids 时，按编号取，正在写的正文里引用到的帖子用它。
 */
export async function GET(request: NextRequest, { params }: RouteContext<"/[lang]/posts/find">) {
  const { lang } = await params;
  const { searchParams } = request.nextUrl;
  const t = dictionaries[isLang(lang) ? lang : DEFAULT_LANG];
  const query = (searchParams.get("q") ?? "").trim();
  const id = postIdIn(query);
  try {
    if (searchParams.has("ids")) return Response.json(await toBriefs(await getPostsByIds(idsIn(searchParams.get("ids"))), t));
    const first = await getPostsByIds(id ? [id] : query ? [] : idsIn(searchParams.get("seen")).slice(0, SEEN_SHOWN));
    // 贴了完整的链接就不用再搜文字
    const found = query.includes("/post/") && id ? [] : (query ? await searchPosts(query.slice(0, SEARCH_MAX), 1) : await getFeed(1, "latest")).discussPosts ?? [];
    const has = new Set(first.map(({ discussPosts }) => discussPosts.id));
    return Response.json(await toBriefs([...first, ...found.filter(({ discussPosts }) => !has.has(discussPosts.id))].slice(0, SHOWN), t));
  } catch (error) {
    if (error instanceof ApiError) return Response.json({ code: error.code }, { status: 503 });
    throw error;
  }
}

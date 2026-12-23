import type { NextRequest } from "next/server";
import { ApiError } from "@/lib/api/backend";
import { toBriefs } from "@/lib/api/briefs";
import { getFeed, getThread, searchPosts } from "@/lib/api/queries";
import type { PostSummary } from "@/lib/api/types";
import { DEFAULT_LANG, dictionaries, isLang } from "@/lib/i18n/dictionaries";
import { postIdIn } from "@/lib/post-brief";
import { SEARCH_MAX } from "@/lib/utils";

const SHOWN = 8;

/** 贴的是链接或数字时，直接找到那一个。 */
async function byId(id: number): Promise<PostSummary[]> {
  const thread = await getThread(id, 1, true);
  if (!thread) return [];
  const { originalPost: post, totalRows } = thread;
  return [{ discussPosts: { id, title: post.title ?? "", content: post.content, type: post.type, createTime: post.createTime, boardId: post.boardId ?? 0 }, user: post.author, likeCount: post.likeCount, commentCount: totalRows }];
}

/** 选帖子时用。还没打字时，列出最近的。 */
export async function GET(request: NextRequest, { params }: RouteContext<"/[lang]/posts/find">) {
  const { lang } = await params;
  const query = (request.nextUrl.searchParams.get("q") ?? "").trim();
  const id = postIdIn(query);
  try {
    const exact = id ? await byId(id) : [];
    // 贴了完整的链接就不用再搜文字
    const found = query.includes("/post/") && id ? [] : (query ? await searchPosts(query.slice(0, SEARCH_MAX), 1) : await getFeed(1, "latest")).discussPosts ?? [];
    return Response.json(await toBriefs([...exact, ...found.filter(({ discussPosts }) => discussPosts.id !== id)].slice(0, SHOWN), dictionaries[isLang(lang) ? lang : DEFAULT_LANG]));
  } catch (error) {
    if (error instanceof ApiError) return Response.json({ code: error.code }, { status: 503 });
    throw error;
  }
}

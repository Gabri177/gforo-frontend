"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { postCards } from "@/components/post/feed";
import type { FeedItem } from "@/components/post/load-more";
import { ApiError, callBackend } from "../api/backend";
import { FEED_TAG, getFeed, PAGE_SIZE } from "../api/queries";
import type { PostPage } from "../api/types";
import { FEED_ORDERS, type FeedOrder } from "../feed";
import { isLang, type Lang } from "../i18n/dictionaries";
import type { ActionResult } from "./run";

/** 首页接着往下看：返回渲染好的卡片，和第一页长得一样。 */
export async function morePosts(order: FeedOrder, page: number, lang: Lang): Promise<ActionResult<{ items: FeedItem[]; more: boolean }>> {
  const parsed = z.object({ order: z.enum(FEED_ORDERS), page: z.number().int().min(2).max(100_000), lang: z.string().refine(isLang) }).safeParse({ order, page, lang });
  if (!parsed.success) return { ok: false, code: 40018 };
  try {
    const data = await getFeed(parsed.data.page, parsed.data.order);
    return { ok: true, data: { items: await postCards(data.discussPosts ?? [], parsed.data.lang, { showBoard: true, heading: "h2" }), more: parsed.data.page * PAGE_SIZE < data.totalRows } };
  } catch (error) {
    if (error instanceof ApiError) return { ok: false, code: error.code };
    throw error;
  }
}

/** 一次最多接上这么多个新帖，也是后端一页的上限。 */
const NEWER_MAX = 50;

/** 比 after 新的帖子，渲染好直接放在列表最前面。多到接不上现有的列表时 whole 是 false，整页重新取。 */
export async function newerPosts(input: { board: number | null; after: number; lang: Lang }): Promise<ActionResult<{ items: FeedItem[]; whole: boolean }>> {
  const parsed = z.object({ board: z.number().int().positive().nullable(), after: z.number().int().min(0), lang: z.string().refine(isLang) }).safeParse(input);
  if (!parsed.success) return { ok: false, code: 40018 };
  const { board, after, lang } = parsed.data;
  try {
    const page = await callBackend<PostPage>(`${board === null ? "/post/feed" : `/post/board/${board}`}?currentPage=1&pageSize=${NEWER_MAX}&orderMode=0`);
    const posts = page.discussPosts ?? [];
    const newer = posts.filter(({ discussPosts: post }) => post.id > after);
    if (newer.length === NEWER_MAX) {
      updateTag(FEED_TAG);
      refresh();
      return { ok: true, data: { items: [], whole: false } };
    }
    return { ok: true, data: { items: await postCards(newer, lang, { showBoard: board === null, heading: "h2" }), whole: true } };
  } catch (error) {
    if (error instanceof ApiError) return { ok: false, code: error.code };
    throw error;
  }
}

import "server-only";
import type { AnnouncementItem } from "../announcements";
import type { Dictionary } from "../i18n/dictionaries";
import { toBrief, type Briefs, type PostBrief } from "../post-brief";
import { quotedIds } from "../quotes";
import { ApiError } from "./backend";
import { getBoards, getPostsByIds, MAX_CARDS } from "./queries";
import type { Announcement, PostSummary } from "./types";

// 语言由用的地方传进来：route.ts 里取不到当前语言
const names = async (t: Dictionary) => ({ boards: await getBoards(), deletedUser: t.thread.deletedUser });

export async function toBriefs(posts: PostSummary[], t: Dictionary): Promise<PostBrief[]> {
  const known = await names(t);
  return posts.map((post) => toBrief(post, known));
}

/** 网站自己的网址，正式环境在 SITE_URL 里。正文里写了完整网址的，也认得出是站内的帖子。 */
export const siteOrigin = process.env.SITE_URL ? new URL(process.env.SITE_URL).origin : undefined;

/** 这些正文里引用到的帖子。取不到时，页面照常打开，引用显示成普通链接。 */
export async function getQuotes(texts: (string | null | undefined)[], t: Dictionary): Promise<Briefs> {
  const ids = quotedIds(texts, siteOrigin).slice(0, MAX_CARDS);
  if (!ids.length) return new Map();
  try {
    const found = new Map((await toBriefs(await getPostsByIds(ids), t)).map((post) => [post.id, post]));
    return new Map(ids.map((id) => [id, found.get(id) ?? null]));
  } catch (error) {
    if (error instanceof ApiError) return new Map();
    throw error;
  }
}

export async function toAnnouncementItems(items: Announcement[], t: Dictionary): Promise<AnnouncementItem[]> {
  const known = await names(t);
  return items.map((item) => ({ ...item, posts: item.posts.map((post) => toBrief(post, known)) }));
}

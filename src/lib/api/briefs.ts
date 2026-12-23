import "server-only";
import type { AnnouncementItem } from "../announcements";
import type { Dictionary } from "../i18n/dictionaries";
import { toBrief, type PostBrief } from "../post-brief";
import { getBoards } from "./queries";
import type { Announcement, PostSummary } from "./types";

// 语言由用的地方传进来：route.ts 里取不到当前语言
const names = async (t: Dictionary) => ({ boards: await getBoards(), deletedUser: t.thread.deletedUser });

export async function toBriefs(posts: PostSummary[], t: Dictionary): Promise<PostBrief[]> {
  const known = await names(t);
  return posts.map((post) => toBrief(post, known));
}

export async function toAnnouncementItems(items: Announcement[], t: Dictionary): Promise<AnnouncementItem[]> {
  const known = await names(t);
  return items.map((item) => ({ ...item, posts: item.posts.map((post) => toBrief(post, known)) }));
}

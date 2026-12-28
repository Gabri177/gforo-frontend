import "server-only";
import { requestTime } from "@/lib/api/queries";
import type { Board } from "@/lib/api/types";
import { getLang } from "@/lib/i18n/server";
import { isClosed } from "@/lib/boards";
import { timeAgo, timeUntil } from "@/lib/utils";
import type { BoardItem } from "./board-card";

/** 只把卡片要用的字段传给浏览器，时间在服务端算好。 */
export async function toBoardItems(boards: Board[]): Promise<BoardItem[]> {
  const [lang, now] = await Promise.all([getLang(), requestTime()]);
  // 几个板块用同一张图时，图标起不到区分的作用，改用首字
  const icons = boards.map((board) => board.iconUrl);
  const ownIcon = (url: string | null) => (icons.indexOf(url) === icons.lastIndexOf(url) ? url : null);
  return boards.map(({ latestPost, id, categoryId, name, description, iconUrl, postCount, commentCount, anonymous, closeTime }) => {
    const post = latestPost?.discussPosts;
    return { id, categoryId: categoryId ?? 0, name, description, iconUrl: ownIcon(iconUrl), postCount, commentCount, anonymous: anonymous === true, closed: isClosed({ closeTime }, now), ends: closeTime && !isClosed({ closeTime }, now) ? timeUntil(closeTime, lang, now) : null, latest: post ? { id: post.id, title: post.title, time: timeAgo(post.createTime, lang, now) } : null };
  });
}

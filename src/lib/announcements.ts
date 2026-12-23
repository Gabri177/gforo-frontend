import type { Announcement } from "./api/types";
import type { PostBrief } from "./post-brief";

/** 页面上用的公告，帖子只留小卡片要显示的那几样。 */
export type AnnouncementItem = Omit<Announcement, "posts"> & { posts: PostBrief[] };

/** 和后端、数据库里的长度一致。posts 是最多带几个帖子。 */
export const ANNOUNCEMENT_LIMITS = { title: 100, description: 500, imageUrl: 255, targetUrl: 255, posts: 5 };
/** 站内页面以 / 开头，别的网站写完整网址。 */
export const isTarget = (value: string) => /^\/(?!\/)/.test(value) || (/^https?:\/\//i.test(value) && URL.canParse(value));

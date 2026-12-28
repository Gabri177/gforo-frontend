import type { Author } from "../api/types";

export type Weather = {
  sky: "METEOR" | "RAIN" | "FOG" | "SUNNY" | "BREEZE";
  why: "RECORD" | "DEBATE" | "PUZZLED" | "SILENT" | "SLOW" | "LAUGH" | "LIVELY" | "WARM" | "STEADY";
  count: number;
  /** 正热闹的那个帖子 */
  post: { id: number; title: string } | null;
};
export type District = {
  id: number; name: string; categoryId: number | null; anonymous: boolean; closeTime: string | null;
  posts: number; replies: number; bricks: number;
  /** 最近 7 天 */
  latelyPosts: number; latelyReplies: number; latelyBricks: number;
  /** 今天的帖子加回复 */
  today: number;
};
export type Town = { weather: Weather; districts: District[] };

export type Season = { season: string; painted: number };
export type CanvasNow = Season & { id: number; version: number; pixels: string; finished: Season[] };
export type PixelMark = { user: Author | null; createTime: string };

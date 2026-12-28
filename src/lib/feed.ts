/** 帖子有几种排法。following 是关注的人、板块和话题，friends 是里面只看好友的，都要登录。 */
export const FEED_ORDERS = ["latest", "active", "liked", "following", "friends"] as const;
export const isFollowing = (order: FeedOrder) => order === "following" || order === "friends";
export type FeedOrder = (typeof FEED_ORDERS)[number];
/** 板块里的几种排法 */
export type BoardOrder = "time" | "active" | "heat";

export const feedOrder = (value: string | string[] | undefined, signedIn: boolean): FeedOrder =>
  FEED_ORDERS.find((order) => order === value && (!isFollowing(order) || signedIn)) ?? "latest";

export function feedHref(base: string, sort: string | null, page = 1): string {
  const query = new URLSearchParams({ ...(sort && { sort }), ...(page > 1 && { page: String(page) }) });
  return query.size ? `${base}?${query}` : base;
}

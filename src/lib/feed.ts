/** 帖子有几种排法。following 只看关注的人，要登录。 */
export const FEED_ORDERS = ["latest", "active", "liked", "following"] as const;
export type FeedOrder = (typeof FEED_ORDERS)[number];
/** 板块里的几种排法 */
export type BoardOrder = "time" | "active" | "heat";

export const feedOrder = (value: string | string[] | undefined, signedIn: boolean): FeedOrder =>
  FEED_ORDERS.find((order) => order === value && (order !== "following" || signedIn)) ?? "latest";

export function feedHref(base: string, sort: string | null, page = 1): string {
  const query = new URLSearchParams({ ...(sort && { sort }), ...(page > 1 && { page: String(page) }) });
  return query.size ? `${base}?${query}` : base;
}

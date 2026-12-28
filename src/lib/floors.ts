/** 每页多少层。后端定位某条回复时也按 10 层一页算，两边要一致。 */
export const FLOORS_PER_PAGE = 10;

/** 一个帖子的楼层怎么排：总层数，以及正序还是倒序。 */
export type Building = { postId: number; total: number; ascending: boolean; /** 只看楼主盖的楼。这时层数是跳着的，直达某一层要回到全部里 */ onlyAuthor?: boolean };

export function threadHref({ postId, ascending, onlyAuthor }: Building, page = 1): string {
  const params = new URLSearchParams();
  if (onlyAuthor) params.set("author", "1");
  if (!ascending) params.set("order", "desc");
  if (page > 1) params.set("page", String(page));
  return params.size ? `/post/${postId}?${params}` : `/post/${postId}`;
}

/** 直达某一层的链接。0 是主楼，主楼总在第一页。 */
export function floorHref(building: Building, number: number): string {
  const position = building.ascending ? number : building.total - number + 1;
  const page = number === 0 ? 1 : Math.ceil(position / FLOORS_PER_PAGE);
  return `${threadHref(building, page)}#f-${number}`;
}

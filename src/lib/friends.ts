import type { Author } from "./api/types";

/** 一个好友，或者关注了我的人。online 是 null 表示不该知道。 */
export type Friend = { user: Author; since: string; online: boolean | null };
export type FriendPage = { friends: Friend[]; totalRows: number };
/** 好友发的帖子或回复，commentId 是空的就是帖子。 */
export type Activity = { user: Author; postId: number; postTitle: string; commentId: number | null; content: string; createTime: string };
/** 每个人自己的两个选择。 */
export type Privacy = { friendsOnly: boolean; showOnline: boolean };

export const FRIENDS_PER_PAGE = 30;
export const ACTIVITY_PER_PAGE = 20;
export const activityKey = ({ commentId, postId }: Activity) => (commentId ? `c${commentId}` : `p${postId}`);
export const activityHref = ({ commentId, postId }: Activity) => (commentId ? `/post/${postId}?reply=${commentId}` : `/post/${postId}`);

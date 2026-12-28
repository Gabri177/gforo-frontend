import { words } from "./i18n/features/words";

/** 和后端的 ReactionKindEnum 一致。表情自己画，见 components/post/reaction-face。 */
export const REACTIONS = ["LAUGH", "WOW", "TOUCHED", "CHEER", "LEARNED", "PUZZLED"] as const;
export type ReactionKind = (typeof REACTIONS)[number];
export const isReaction = (value: unknown): value is ReactionKind => REACTIONS.includes(value as ReactionKind);
/** 一条内容收到了几个这种表情。commentId 是 0 表示主楼。 */
export type Reaction = { commentId: number; kind: ReactionKind; count: number; mine: boolean };

export const reactionWords = words({
  add: "回应表情", names: { LAUGH: "哈哈", WOW: "哇", TOUCHED: "感动", CHEER: "加油", LEARNED: "学到了", PUZZLED: "没看懂" } as Record<ReactionKind, string>,
  count: (name: string, count: number) => `${name}，${count} 个人`, undo: (name: string) => `收回“${name}”`,
  noticePost: (name: string) => `对你的帖子表示“${name}”`, noticeComment: (name: string) => `对你的回复表示“${name}”`,
}, {
  add: "React", names: { LAUGH: "Haha", WOW: "Wow", TOUCHED: "Touched", CHEER: "Go for it", LEARNED: "Learned something", PUZZLED: "Puzzled" },
  count: (name: string, count: number) => `${name}, ${count}`, undo: (name: string) => `Take back “${name}”`,
  noticePost: (name: string) => `reacted “${name}” to your post`, noticeComment: (name: string) => `reacted “${name}” to your reply`,
});

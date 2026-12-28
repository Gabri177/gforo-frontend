import type { Author } from "./api/types";

/** 悬赏的砖现在在哪：押着、给了一条回复、退回去了。WITHDRAWN 只在帖子被删掉时出现。和后端 BountyStatusEnum 一致。 */
export type BountyStatus = "OPEN" | "PAID" | "RETURNED" | "WITHDRAWN";
/** 和后端 BountyVO 一致。commentId 是砖给了哪条回复，那条删了就是 null；answers 是有几条别人的回复，只在还没有结果时有。 */
export type BountyView = { amount: number; status: BountyStatus; deadline: string; commentId: number | null; winner: Author | null; answer: string | null; picked: boolean; answers: number };
export type BountyCard = Pick<BountyView, "amount" | "status">;

export type BountySetting = { amount: number; days: number };
export const BOUNTY = { least: 5, most: 1_000_000, days: [3, 7, 14], picks: [5, 10, 20, 50, 100] };

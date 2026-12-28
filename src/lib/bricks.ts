/** 论坛币叫“砖”：发帖、回帖攒砖，给喜欢的内容送砖，也能给想要的新板块添砖。 */
export type BrickReason = "WELCOME" | "CHECK_IN" | "POST" | "REPLY" | "LIKED" | "UNDO" | "RESTORED" | "GRANT" | "TIP_OUT" | "TIP_IN" | "BACK" | "REFUND" | "BOUNTY" | "BOUNTY_WON" | "BOUNTY_BACK" | "TREASURE";

export type MyBricks = {
  balance: number;
  checkedIn: boolean;
  streak: number;
  nextCheckIn: number;
  rules: { reason: BrickReason; amount: number; dailyLimit: number; doneToday: number }[];
};

type Person = { id: number; username: string; nickname: string | null; headerUrl: string | null };
export type BrickLog = { id: number; amount: number; balanceAfter: number; reason: BrickReason; refId: number | null; note: string | null; other: Person | null; createTime: string };
export type BrickLogPage = { totalRows: number; logs: BrickLog[] };
export type BrickGrant = { id: number; people: number; amount: number; note: string; createTime: string; operator: Person | null; user: Person | null };

/** 送砖时直接点的几个数。 */
export const TIP_AMOUNTS = [1, 5, 10, 50];
export const GRANT_LIMITS = { amount: 10_000, note: 60 };

export type ProposalStatus = "CANCELLED" | "OPEN" | "BUILT" | "REJECTED" | "EXPIRED";
export type Proposal = {
  id: number; name: string; description: string; goal: number; perPerson: number; raised: number; backers: number;
  /** 我添了多少，没登录时是 0 */
  mine: number;
  status: ProposalStatus; boardId: number | null; closeNote: string | null; author: Person | null;
  createTime: string; deadline: string; finishTime: string | null;
};
export type ProposalPage = { totalRows: number; proposals: Proposal[]; goal: number; stake: number; days: number; /** 我已经有一个正在凑砖的提议 */ hasOpen: boolean };
export const PROPOSAL_LIMITS = { name: 20, description: 200, note: 200, goal: [50, 100_000] as const };
export const BRICKS_NOT_ENOUGH = 70021;

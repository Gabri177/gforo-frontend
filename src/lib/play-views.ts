import type { Author } from "./api/types";

/** 三种要等时间的玩法，后端给的样子。和后端 vo/play 里的一致。 */
export type Verdict = "RIGHT" | "WRONG" | "UNSURE";
export type ProphecyView = {
  /** 发帖时写下的预言。和标题一样是 null，不用说两遍；后来改了标题，这里还是当初说的 */
  statement: string | null;
  /** 论坛时区里的哪一天，不管看的人在哪里都是同一天 */
  checkDate: string; checkTime: string; settleTime: string;
  phase: "OPEN" | "CHECKING" | "COUNTING" | "SETTLED"; result: Verdict | null;
  believe: number; doubt: number;
  /** 我信不信，没表态是 null */
  mine: boolean | null;
  /** 我投了说中还是没说中 */
  judged: boolean | null;
  /** 还在投、自己没投时看不到，是 null */
  right: number | null; wrong: number | null; voters: number;
};
export type ProphecyCard = Pick<ProphecyView, "checkDate" | "checkTime" | "phase" | "result" | "believe" | "doubt">;

export type Passage = { id: number; round: number; author: Author | null; content: string; votes: number; mine: boolean; /** 被撤下来了，只有自己看得到 */ removed: boolean };
export type RelayView = {
  hours: number; chapters: number; round: number; roundEnd: string | null;
  /** WAITING 是上一轮没人写，有人写了才重新算时间 */
  phase: "OPEN" | "WAITING" | "COUNTING" | "DONE";
  story: Passage[]; candidates: Candidates; mine: Passage | null; voted: number | null;
  /** 我是版主，接进故事里的也能撤 */
  moderate: boolean;
};
export type Candidates = { total: number; list: Passage[] };
export type RelayCard = { chapters: number; round: number; written: number; candidates: number; roundEnd: string | null; done: boolean };

/** marks 从第一天到今天，每天一个字：1 打了，0 没打 */
export type Mate = { user: Author | null; me: boolean; marks: string; today: boolean; note: string | null; nudged: boolean; finished: boolean };
export type MyTeam = { id: number; number: number; day: number; endDate: string; checkIns: number; seats: number; done: boolean; mates: Mate[] };
export type Team = { id: number; number: number; day: number; checkIns: number; today: number; seats: number; done: boolean; members: (Author | null)[] };
export type Teams = { list: Team[]; more: boolean };
export type ChallengeView = { /** 和标题一样是 null */ goal: string | null; days: number; size: number; needed: number; joinDays: number; people: number; finished: number; mine: MyTeam | null; others: Teams };
export type ChallengeCard = { days: number; size: number; people: number; finished: number };

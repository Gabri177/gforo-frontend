import type { Author } from "./api/types";

export type Side = "A" | "B";
export const SIDES: Side[] = ["A", "B"];
/** switched 是有几个人改过主意 */
export type Score = { a: number; b: number; switched: number; over: boolean };
/** 和后端 DebateVO 一致。sides 是说过话的人各站哪边，键见 speakerKey。 */
export type DebateView = {
  a: string; b: string; score: Score; deadline: string | null;
  /** 我站哪边，没选是 null */
  mine: Side | null; maySwitch: boolean;
  /** 我在这个帖子里说过话了。匿名板块里从 sides 看不出来 */
  spoke: boolean;
  sides: Record<string, Side>;
  best: Partial<Record<Side, { commentId: number; author: Author | null; content: string; likes: number }>>;
};
export type DebateCard = { a: string; b: string; votesA: number; votesB: number; over: boolean };
export type DebateSetting = { a: string; b: string; days: number };
export const DEBATE = { length: 20, days: [1, 3, 7, 0] };

/** 两边的颜色。蓝和橙，分不清红绿的人也看得出来。 */
export const SIDE_COLOR: Record<Side, string> = { A: "var(--line-3)", B: "var(--line-2)" };
export const sideName = (view: Pick<DebateView, "a" | "b">, side: Side) => (side === "A" ? view.a : view.b);
/** 匿名板块里按代号认人 */
export const speakerKey = (author: Author | null) => (!author ? "" : typeof author.alias === "number" ? `a${author.alias}` : `u${author.id}`);
/** 左边占几成，没人选时一半一半 */
export const shareOf = ({ a, b }: Pick<Score, "a" | "b">) => (a + b ? a / (a + b) : 0.5);
/** 两边加起来正好 100 */
export const percents = (score: Pick<Score, "a" | "b">): Record<Side, number> => { const a = Math.round(shareOf(score) * 100); return { A: a, B: 100 - a }; };

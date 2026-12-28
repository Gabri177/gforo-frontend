import type { Problem } from "./problem.ts";
import type { Created, Message } from "./types.ts";

/** 要发的东西。files 是这台电脑上的路径，会先传上去，再接在正文后面 */
export type Draft =
  | { kind: "post"; boardId: number; title: string; content: string; files?: string[] }
  | { kind: "reply"; postId: number; content: string; /** 回复哪一层 */ to?: number; /** 评原文的哪一句 */ quote?: string; files?: string[] }
  | { kind: "message"; userId: number; content: string; files?: string[] };

export type SendState = "waiting" | "uploading" | "sending" | "sent" | "failed";

/** 发出去的一件。每次变化都是一个新的对象，id 不变 */
export type Outgoing = {
  /** 本机的编号，也是 Idempotency-Key：不管重来几次，论坛那边只会有一份 */
  readonly id: string;
  readonly draft: Draft;
  /** 什么时候写的（毫秒） */
  readonly at: number;
  readonly state: SendState;
  readonly upload?: { file: string; index: number; count: number; sent: number; total: number };
  /** 断网时会自己再试，这时 state 还是 sending，why 是刚才为什么没成 */
  readonly why?: Problem;
  /** 发好了：帖子和回复是 Created，私信是 Message */
  readonly result?: Created | Message;
};

/**
 * 发帖、回复、私信都从这里走。先存在本机再发，关掉窗口、断网、断电都不会丢，也不会发两遍。
 * 给同一个人的私信按先后一条一条发。
 */
export interface Outbox {
  on(name: "change", listener: (item: Outgoing) => void): () => void;
  /** 马上返回，带着本机的编号；后面的变化从 change 来 */
  send(draft: Draft): Outgoing;
  /** 等它有结果：发好了 resolve，没发成抛 Problem（内容还留着，可以 retry） */
  done(id: string, options?: { signal?: AbortSignal }): Promise<Outgoing>;
  /** 没发成的再来一次，编号不变 */
  retry(id: string): Outgoing | null;
  /** 不发了，本机也不留 */
  discard(id: string): void;
  /** 这次打开以后的 */
  list(): Outgoing[];
  /** 以前没发完就断了的（别的窗口正在发的不算）。问过人再 retry 或 discard。sure 是 false：过了一天，说不准当时发出去没有 */
  left(): (Outgoing & { sure: boolean })[];
}

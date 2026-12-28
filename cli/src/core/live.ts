import type { Problem } from "./problem.ts";
import type { LiveEvent } from "./types.ts";

/** 实时连接现在怎么样。变了会从 live.on("state") 送来。 */
export type LiveState =
  | { is: "off" }
  /** 第一次连，或者在补上次之后的 */
  | { is: "starting" }
  /** again：断过，现在又连上了，中间的已经补齐 */
  | { is: "on"; again: boolean }
  /** 断了，第 attempt 次重连会在 nextAt（毫秒）开始 */
  | { is: "retrying"; attempt: number; nextAt: number; why: Problem }
  /** 要本人再点一次。点好以后自己接着连 */
  | { is: "approval"; why: Problem }
  /** 不会再自己连了：同一台电脑开了太多个实时窗口（too_many_live），或者没有权限 */
  | { is: "stopped"; why: Problem };

/** 正开着哪些板块、哪些帖子 */
export type Looking = { boards: number[]; posts: number[] };

export type Kind = LiveEvent["type"];

/** missed：是不在的时候来的，不是刚刚 */
export type Heard = { missed: boolean };

/**
 * 新私信、通知、关注的帖子和回复。按编号去重，断了自己接上，从断的地方接着给，不漏也不重复。
 * 电脑睡醒、换网络、后端重启都一样。
 */
export interface Live {
  readonly state: LiveState;
  /** 论坛答应送的，见 look */
  readonly looking: Looking;
  on(name: "event", listener: (event: LiveEvent, how: Heard) => void): () => void;
  on(name: "state", listener: (state: LiveState) => void): () => void;
  /** 离开太久，这几种前面有一段不会再送来，要自己去普通的列表里看。在 state 变成 on 之前说，一段只说一次 */
  on(name: "skipped", listener: (kinds: Kind[]) => void): () => void;
  /**
   * 开始收。bookmark：先给上次看到的地方之后的（missed 是 true），再接着给新的；now：只要现在开始的。
   * 已经开着就什么都不做。
   */
  start(from?: "bookmark" | "now"): void;
  /** 停下，不影响已经收到的 */
  stop(): void;
  /** 不等了，现在就重连（比如人按了一下） */
  retryNow(): void;
  /**
   * 人正开着什么，那里的新帖子、新回复也会当成普通的 post、reply 送来。换了就再说一次，会盖掉上一次的；空的就是都不看。
   * 加起来最多 5 个。断线重连以后会自己再说一遍。
   */
  look(at: Partial<Looking>): void;
  /** 不开着，只问一次：上次看过之后有什么。看完一样要叫 shown。more：还有 */
  missed(options?: { signal?: AbortSignal }): Promise<{ events: LiveEvent[]; more: boolean; /** 见 on("skipped") */ skipped: Kind[] }>;
  /**
   * 这件事真的显示给人看过了（屏蔽掉不显示的也要叫），书签才会往前走，下次不再给。
   * 中间有一件没叫，书签就停在它前面，它下次还会来。写在本机是马上的，告诉论坛会攒一会儿。
   */
  shown(event: LiveEvent): void;
  /** 在别处看过的私信（比如翻聊天记录时），下次也不用再提 */
  shownMessages(ids: number[]): void;
}

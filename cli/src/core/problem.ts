/** 后端会说的错，见 openapi.json 的 Error。 */
export const PROBLEMS_OF_SERVER = ["missing_token", "invalid_token", "wrong_place", "missing_scope", "forbidden", "not_found", "invalid_request", "rate_limited", "duplicate_content", "content_not_allowed", "quote_not_found", "muted", "post_locked", "board_closed", "blocked", "not_friends",
  "waiting_for_reply", "file_too_large", "storage_full", "file_type_not_allowed", "still_running", "key_reused", "server_error", "busy", "unavailable"] as const;

/** 哪一种错。给人看的话在 text/words.ts，按它找。 */
export type ProblemCode =
  | (typeof PROBLEMS_OF_SERVER)[number]
  // 网络。moved：论坛搬到 what 去了
  | "unreachable" | "timeout" | "not_a_forum" | "moved"
  // 连接。access_denied：在网页上点了不同意；other_person：点的是另一个人，what 是名字
  | "not_connected" | "approval_needed" | "access_denied" | "other_person" | "too_many_live"
  // 这台电脑上的文件，what 是哪个
  | "file_missing" | "file_is_folder" | "file_empty" | "file_unreadable" | "file_changed" | "storage_unwritable"
  // 命令写得不对，见 commands
  | "usage"
  | "cancelled" | "unknown";

/** 为什么要本人再点一次。不认识的当成 unknown */
export type ApprovalReason = "idle" | "age" | "revoked" | "reused" | "password" | "disabled" | "unknown";

export type ProblemInfo = {
  status?: number;
  /** 还要等几秒 */
  retryAfter?: number;
  /** 禁言到什么时候 */
  until?: string;
  reason?: ApprovalReason;
  /** 哪个文件、哪个网址、哪个词 */
  what?: string;
  /** 后端或系统原来的说法，只在 --json 和找问题时用 */
  detail?: string;
};

export class Problem extends Error {
  readonly code: ProblemCode;
  readonly info: ProblemInfo;
  constructor(code: ProblemCode, info: ProblemInfo = {}) {
    super(info.detail ? `${code}: ${info.detail}` : code);
    this.name = "Problem";
    this.code = code;
    this.info = info;
  }
}

/** 不管抛出来的是什么，都变成 Problem。 */
export function toProblem(error: unknown): Problem {
  if (error instanceof Problem) return error;
  if (error instanceof Error && error.name === "AbortError") return new Problem("cancelled");
  return new Problem("unknown", { detail: error instanceof Error ? error.message : String(error) });
}

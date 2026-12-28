import type { Problem, ProblemCode } from "../core/index.ts";

/** 结束时的编号，写在帮助里，脚本靠它分得出是哪一种错。改了就是改了约定。 */
const GROUPS: [number, ProblemCode[]][] = [
  [2, ["usage", "invalid_request", "quote_not_found", "duplicate_content", "content_not_allowed"]],
  [3, ["not_connected", "missing_token", "invalid_token", "approval_needed", "access_denied", "other_person"]],
  [4, ["missing_scope", "forbidden", "wrong_place", "muted", "post_locked", "board_closed", "blocked", "not_friends", "waiting_for_reply", "storage_full", "too_many_live"]],
  [5, ["not_found"]],
  [6, ["rate_limited"]],
  [7, ["unreachable", "timeout", "not_a_forum", "moved", "server_error", "busy", "unavailable", "still_running", "key_reused"]],
  [8, ["file_missing", "file_is_folder", "file_empty", "file_unreadable", "file_changed", "file_too_large", "file_type_not_allowed", "storage_unwritable"]],
  [130, ["cancelled"]],
];
export const exitCode = ({ code }: Problem): number => GROUPS.find(([, codes]) => codes.includes(code))?.[0] ?? 1;

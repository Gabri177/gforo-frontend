import path from "node:path";
import { Problem, type ProblemCode } from "../core/index.ts";
import { lines, red, show } from "../text/style.ts";
import { clock, day } from "../text/time.ts";
import { w } from "../text/words.ts";
import { hint, mode, note } from "./terminal.ts";

/** 自己带着话的错，比按 code 说得更清楚 */
export class Said extends Problem {
  readonly sentence: string;
  constructor(code: ProblemCode, sentence: string) {
    super(code);
    this.sentence = sentence;
  }
}

/** 一个错说成人话 */
export function sentence(problem: Problem): string {
  if (problem instanceof Said) return problem.sentence;
  const { code, info } = problem;
  const { until, what } = info, when = until && (Date.parse(until) - Date.now() < 86_400_000 ? clock(until) : day(until));
  const file = /^file_|^storage_full/.test(code) && what ? path.basename(what) : undefined;
  return (w.problems[code] ?? w.problems.unknown!)({ ...info, when, file: code === "file_missing" ? what : file });
}

/** 出错以后接着能做什么 */
const REMEDY: Partial<Record<ProblemCode, string>> = { not_connected: "login", missing_token: "login", approval_needed: "login", invalid_token: "login", access_denied: "login", missing_scope: "login", not_found: "search", not_friends: "friends", too_many_live: "help" };
export function complain(problem: Problem): void {
  if (mode.json) {
    const { retryAfter, until, reason, what, status, detail } = problem.info;
    process.stderr.write(`${JSON.stringify({ error: { code: problem.code, message: sentence(problem), retryAfter, until, reason, what, status, detail } })}\n`);
    return;
  }
  if (problem.code === "cancelled") return;
  note(show`${red("✗")} ${lines(sentence(problem))}`);
  const remedy = REMEDY[problem.code];
  if (remedy) note(show`  ${w.next}: ${hint(remedy)}`);
}
export const plain = (text: string): void => note(show`  ${lines(text)}`);
export const blank = (): void => note(show``);

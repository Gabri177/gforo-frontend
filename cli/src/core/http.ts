import { Problem, PROBLEMS_OF_SERVER, type ProblemCode } from "./problem.ts";
import { pause } from "./store.ts";

const PATIENCE_MS = 20_000;
/** 太快了的时候，这么多秒以内自己等，再久就告诉人 */
const WAIT_MOST = 30;

export type Ask = {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  query?: Record<string, string | number | boolean | undefined>;
  json?: unknown;
  form?: Record<string, string | undefined>;
  body?: FormData | Uint8Array<ArrayBuffer>;
  token?: string;
  /** Idempotency-Key：带上它，断网时可以放心再来一次 */
  key?: string;
  timeoutMs?: number;
  signal?: AbortSignal;
  onWait?: (seconds: number) => void;
  /** 断网时最多试几次，不写就看能不能放心重复 */
  tries?: number;
  /** /oauth 的接口用 400 说“还没点”，那不算出错，照样返回 */
  oauth?: boolean;
};
export type Answer = { status: number; body: unknown; headers: Headers };

/** 论坛的钟比这台电脑的快多少（毫秒）。用来判断一件事是刚刚的，还是不在的时候的 */
let ahead = 0;
export const forumNow = (): number => Date.now() + ahead;

/** 网址只要开头那一段。没写 http 的补上：自己电脑上的用 http，别的用 https */
export function toSite(text: string): string | null {
  const wanted = text.trim();
  try {
    const url = new URL(/^https?:\/\//i.test(wanted) ? wanted : `${/^(localhost|127\.|\[::1\])/i.test(wanted) ? "http" : "https"}://${wanted}`);
    return url.hostname && !url.username && !url.password ? url.origin : null;
  } catch {
    return null;
  }
}

export function netProblem(error: unknown, site: string): Problem {
  if (error instanceof Problem) return error;
  const { name, message, code: own, cause } = error as Error & { code?: string; cause?: { code?: string; message?: string; errors?: { code?: string }[] } };
  const code = cause?.code ?? cause?.errors?.[0]?.code ?? own;
  if (name === "TimeoutError" || code === "ETIMEDOUT" || code?.includes("TIMEOUT")) return new Problem("timeout", { what: site, detail: code ?? message });
  return new Problem("unreachable", { what: site, detail: code ?? cause?.message ?? message });
}
/** 过一会儿再来可能就好了 */
export const passing = (problem: Problem): boolean => ["unreachable", "timeout", "unavailable", "busy", "server_error"].includes(problem.code);

/** 发一次。只有没收到回答才抛。不跟着转去别的地方，免得把令牌带过去。 */
async function once(site: string, path: string, ask: Ask): Promise<Answer> {
  const url = new URL(path, `${site}/`);
  for (const [name, value] of Object.entries(ask.query ?? {})) if (value !== undefined) url.searchParams.set(name, String(value));
  const headers: Record<string, string> = { Accept: "application/json", "User-Agent": "gforo-cli" };
  if (ask.token) headers.Authorization = `Bearer ${ask.token}`;
  if (ask.key) headers["Idempotency-Key"] = ask.key;
  let body: string | URLSearchParams | FormData | Uint8Array<ArrayBuffer> | undefined;
  if (ask.json !== undefined) { headers["Content-Type"] = "application/json"; body = JSON.stringify(ask.json); }
  else if (ask.form) body = new URLSearchParams(Object.entries(ask.form).filter((entry): entry is [string, string] => entry[1] !== undefined));
  else if (ask.body) { body = ask.body; if (ask.body instanceof Uint8Array) headers["Content-Type"] = "application/octet-stream"; }
  const timeout = AbortSignal.timeout(ask.timeoutMs ?? PATIENCE_MS);
  try {
    const response = await fetch(url, { method: ask.method ?? "GET", headers, body, redirect: "manual", signal: ask.signal ? AbortSignal.any([ask.signal, timeout]) : timeout });
    const text = await response.text();
    const said = Date.parse(response.headers.get("date") ?? "");
    if (said) ahead = Math.abs(said - Date.now()) > 2000 ? said - Date.now() : 0;
    let parsed: unknown;
    try { parsed = text ? JSON.parse(text) : null; } catch { parsed = undefined; }
    return { status: response.status, body: parsed, headers: response.headers };
  } catch (error) {
    if (ask.signal?.aborted) throw new Problem("cancelled");
    throw netProblem(error, site);
  }
}

type Said = { error?: { code?: string; message?: string; retryAfter?: number; until?: string } | string };

function problemOf(site: string, { status, body, headers }: Answer): Problem {
  if (status >= 300 && status < 400) {
    const to = headers.get("location");
    return new Problem("moved", { status, what: to && URL.canParse(to, site) ? new URL(to, site).origin : site });
  }
  const said = (body as Said | null | undefined)?.error, error = typeof said === "object" ? said : undefined;
  const info = { status, retryAfter: error?.retryAfter ?? (Number(headers.get("retry-after")) || undefined), until: error?.until, detail: error?.message };
  if (error?.code) {
    const known = PROBLEMS_OF_SERVER.find((code) => code === error.code);
    const guess: ProblemCode = status >= 500 ? "server_error" : status === 404 ? "not_found" : status === 403 ? "forbidden" : "invalid_request";
    // 去哪里打开：不用重新连，网页上开一下就行
    return new Problem(known ?? guess, { ...info, ...(known === "missing_scope" && { what: `${site}/connect` }), detail: error.message ?? error.code });
  }
  if (status === 429) return new Problem("rate_limited", info);
  if (status === 413) return new Problem("file_too_large", info);
  if (status >= 500) return new Problem("unavailable", info);
  // 不是我们的格式：网址写错了，或者中间有别的东西（比如酒店的登录页）
  return new Problem("not_a_forum", { ...info, what: site });
}

/** 发一次；网断了、论坛忙、太快了，能放心重复的自己再来。成功返回，失败抛 Problem。 */
export async function call(site: string, path: string, ask: Ask = {}): Promise<Answer> {
  const tries = ask.tries ?? (ask.key !== undefined || (ask.method ?? "GET") !== "POST" ? 4 : 1);
  for (let failed = 0, waits = 0; ;) {
    let problem: Problem;
    try {
      const answer = await once(site, path, ask);
      const good = answer.status >= 200 && answer.status < 300;
      if (answer.body !== undefined && (good || (ask.oauth && [400, 401].includes(answer.status) && typeof (answer.body as Said)?.error === "string"))) return answer;
      problem = good ? new Problem("not_a_forum", { what: site, status: answer.status }) : problemOf(site, answer);
    } catch (error) {
      problem = netProblem(error, site);
    }
    // 这两种都是还没做，等一下再来不会重复
    const seconds = problem.info.retryAfter ?? 0;
    if (problem.code === "rate_limited" && seconds > 0 && seconds <= WAIT_MOST && waits < 3) {
      waits++;
      if (seconds > 1) ask.onWait?.(seconds);
      await pause(seconds * 1000 + 100, ask.signal);
    } else if (problem.code === "still_running" && waits < 60) {
      waits++;
      await pause(1000, ask.signal);
    } else if (passing(problem) && ++failed < tries) {
      await pause(300 * 3 ** (failed - 1) * (0.8 + Math.random() * 0.4), ask.signal);
    } else {
      throw problem;
    }
  }
}

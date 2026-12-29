import type { Lang } from "../i18n/dictionaries";
import type { Session } from "../session";
import { limitTime } from "./time-limit";

// 后端地址只在服务器上使用，浏览器不会直接访问 Java 服务。
export const API_BASE = (process.env.GFORO_API_BASE ?? "http://localhost/api").replace(/\/+$/, "");

/** 后端的 WebSocket 用的是另一个端口，只有本站服务器去连，浏览器不会直接访问。 */
export const WS_BASE = (process.env.GFORO_WS_BASE ?? `ws://${URL.canParse(API_BASE) ? new URL(API_BASE).hostname : "localhost"}:8081`).replace(/\/+$/, "");

const SUCCESS = 20000;
export const CODE = {
  unreachable: 0,
  notLoggedIn: 40028,
  accessInvalid: 70001,
  accessExpired: 70002,
  refreshInvalid: 70003,
  refreshExpired: 70004,
  userNotFound: 40003,
  noPermission: 40007,
  postNotFound: 40024,
  boardNotFound: 40045,
} as const;

export class ApiError extends Error {
  constructor(readonly code: number, message: string, readonly status = 0, /** 后端另外附的信息，比如还要等几秒 */ readonly data: unknown = null) {
    super(message);
    this.name = "ApiError";
  }
}

type Options = {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  session?: Session | null;
  /** 没登录也能用、但限次数的接口要带上，见 getVisitor */
  visitor?: string;
  /** 会发邮件的接口要带上，邮件才会用对方正在看的语言 */
  lang?: Lang;
  /** 对方正在用的网址（siteOf）。后端要写进答复里的才带上 */
  site?: string;
  timeoutMs?: number;
  next?: { revalidate?: number; tags?: string[] };
};

const sessionHeaders = ({ access, device }: Session) => ({ Authorization: `Bearer ${access}`, "gforo-deviceId": device });

/** 连上后端的推送（SSE）。连不上时返回 null。 */
export async function openStream(path: string, signal: AbortSignal, session?: Session): Promise<ReadableStream<Uint8Array> | null> {
  const response = await fetch(`${API_BASE}${path}`, { headers: { Accept: "text/event-stream", ...(session && sessionHeaders(session)) }, cache: "no-store", signal });
  if (response.ok) return response.body;
  await response.body?.cancel();
  return null;
}

/** 推给浏览器时用。no-transform：压缩会把消息攒在一起；X-Accel-Buffering：nginx 也不要攒。 */
export const STREAM_HEADERS = { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" };

export async function callBackend<T>(path: string, options: Options = {}): Promise<T> {
  const { method = "GET", body, session, visitor, lang, site, timeoutMs = 10_000, next } = options;
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (visitor) headers["X-Forwarded-For"] = visitor;
  if (lang) headers["Accept-Language"] = lang;
  if (site) headers["X-Gforo-Site"] = site;
  if (session) Object.assign(headers, sessionHeaders(session));

  let status = 0;
  let payload: { code: number; message: string; data: T };
  const limit = limitTime(timeoutMs);
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: limit.signal,
      ...(next ? { next } : { cache: "no-store" as const }),
    });
    status = response.status;
    payload = await response.json();
  } catch (error) {
    // 预渲染阶段 Next 会用特殊的 rejection 中断请求，必须原样抛出。
    if (error instanceof Error && "digest" in error) throw error;
    throw new ApiError(CODE.unreachable, "Backend unreachable", status);
  } finally {
    limit.done();
  }
  if (payload?.code !== SUCCESS) throw new ApiError(payload?.code ?? CODE.unreachable, payload?.message ?? "", status, payload?.data);
  return payload.data;
}

export type RefreshResult = { status: "ok"; access: string } | { status: "rejected" } | { status: "unavailable" };

// 刷新后旧 token 立刻失效，所以同时到达的请求要共用同一次刷新的结果。
const inFlight = new Map<string, Promise<RefreshResult>>();

export function refreshAccessToken(refreshToken: string, device: string): Promise<RefreshResult> {
  const pending = inFlight.get(refreshToken);
  if (pending) return pending;

  const request = callBackend<{ newAccessToken: string }>("/auth/refresh-token", {
    method: "POST",
    body: { refreshToken, symbol: device },
  }).then<RefreshResult, RefreshResult>(
    (data) => ({ status: "ok", access: data.newAccessToken }),
    (error) => {
      const rejected = error instanceof ApiError && (error.code === CODE.refreshInvalid || error.code === CODE.refreshExpired);
      return { status: rejected ? "rejected" : "unavailable" };
    },
  );
  inFlight.set(refreshToken, request);
  void request.then((result) => {
    const keepMs = result.status === "ok" ? 30_000 : 0;
    setTimeout(() => inFlight.delete(refreshToken), keepMs).unref?.();
  });
  return request;
}

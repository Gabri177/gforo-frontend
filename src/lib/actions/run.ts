import "server-only";
import { cookies, headers } from "next/headers";
import { ApiError, CODE, refreshAccessToken } from "../api/backend";
import { COOKIE, secondsLeft, sessionCookieOptions, type Session } from "../session";

/** 光有错误码说不清楚时，补上的细节：还要等几秒，或者哪个词不能发。 */
export type ErrorDetail = { seconds?: number; /** 是一天的次数用完了，不是手太快 */ day?: boolean; word?: string };
export type ActionFailure = { ok: false; code: number; session?: "expired"; detail?: ErrorDetail };
export type ActionResult<T = null> = { ok: true; data: T } | ActionFailure;

export function failure({ code, data }: Pick<ApiError, "code" | "data">): ActionFailure {
  const { seconds, day, word } = (data ?? {}) as Record<string, unknown>;
  const detail: ErrorDetail = { ...(typeof seconds === "number" && { seconds, ...(day === true && { day }) }), ...(typeof word === "string" && { word }) };
  return Object.keys(detail).length ? { ok: false, code, detail } : { ok: false, code };
}

export async function isSecureRequest() {
  return (await headers()).get("x-forwarded-proto") === "https";
}

export async function clearSession() {
  const store = await cookies();
  store.delete(COOKIE.access);
  store.delete(COOKIE.refresh);
}

const RENEW_BEFORE_SECONDS = 60;

/** 上传时用：文件只能发一次，不能像 runAsUser 那样失败了再来一遍，所以快过期就先续上。 */
export async function freshSession(): Promise<ActionResult<Session>> {
  const store = await cookies();
  const access = store.get(COOKIE.access)?.value;
  const refresh = store.get(COOKIE.refresh)?.value;
  const device = store.get(COOKIE.device)?.value;
  if (device && access && secondsLeft(access) > RENEW_BEFORE_SECONDS) return { ok: true, data: { access, device } };
  if (!device || !refresh) return expired(CODE.notLoggedIn);
  const renewed = await refreshAccessToken(refresh, device);
  if (renewed.status === "unavailable") return { ok: false, code: CODE.unreachable };
  if (renewed.status === "rejected") return expired(CODE.accessInvalid);
  store.set(COOKIE.access, renewed.access, sessionCookieOptions(await isSecureRequest(), secondsLeft(renewed.access)));
  return { ok: true, data: { access: renewed.access, device } };
}

const expired = (code: number): ActionResult<never> => ({ ok: false, code, session: "expired" });

/**
 * 用当前登录身份调用后端。登录过期时刷新一次再重试。
 * 刷新被拒时不在这里删 cookie：改 cookie 会让整页按未登录重新渲染，用户写了一半的内容就没了。
 * 失效的 cookie 对后端没有用处，重新登录会覆盖，proxy 也会在它到期后清掉。
 */
export async function runAsUser<T>(call: (session: Session) => Promise<T>): Promise<ActionResult<T>> {
  const store = await cookies();
  const access = store.get(COOKIE.access)?.value;
  const refresh = store.get(COOKIE.refresh)?.value;
  const device = store.get(COOKIE.device)?.value;
  if (!access || !device) return expired(CODE.notLoggedIn);

  try {
    return { ok: true, data: await call({ access, device }) };
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    if (error.code !== CODE.accessExpired && error.code !== CODE.accessInvalid) return failure(error);
  }

  const renewed = refresh ? await refreshAccessToken(refresh, device) : { status: "rejected" as const };
  if (renewed.status === "unavailable") return { ok: false, code: CODE.unreachable };
  if (renewed.status === "rejected") return expired(CODE.accessInvalid);
  store.set(COOKIE.access, renewed.access, sessionCookieOptions(await isSecureRequest(), secondsLeft(renewed.access)));
  try {
    return { ok: true, data: await call({ access: renewed.access, device }) };
  } catch (error) {
    if (error instanceof ApiError) return failure(error);
    throw error;
  }
}

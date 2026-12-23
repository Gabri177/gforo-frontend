import "server-only";
import { freshSession, type ActionResult } from "../actions/run";
import { TOO_LARGE } from "../files";
import { API_BASE, CODE } from "./backend";

/** 用当前登录的身份，把浏览器发来的内容边收边转给后端，不在这里存。回答和 Server Action 的格式一样。 */
export async function relay(path: string, { signal, timeout = 60_000, headers, ...init }: RequestInit & { signal: AbortSignal; timeout?: number }): Promise<Response> {
  const answer = (result: ActionResult<unknown>) => Response.json(result);
  const signedIn = await freshSession();
  if (!signedIn.ok) return answer(signedIn);
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: { ...(headers as Record<string, string>), Authorization: `Bearer ${signedIn.data.access}`, "gforo-deviceId": signedIn.data.device },
      ...(init.body instanceof ReadableStream && { duplex: "half" }),
      cache: "no-store",
      signal: AbortSignal.any([signal, AbortSignal.timeout(timeout)]),
    } as RequestInit);
    if (response.status === 413) return answer({ ok: false, code: TOO_LARGE });
    const payload = (await response.json()) as { code: number; data: unknown };
    if (payload.code === 20000) return answer({ ok: true, data: payload.data });
    const expired = payload.code === CODE.accessInvalid || payload.code === CODE.accessExpired || payload.code === CODE.notLoggedIn;
    return answer({ ok: false, code: payload.code, ...(expired && { session: "expired" as const }) });
  } catch {
    return answer({ ok: false, code: CODE.unreachable });
  }
}

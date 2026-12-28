import { cookies } from "next/headers";
import { isSecureRequest, runAsUser } from "@/lib/actions/run";
import { ApiError, callBackend } from "@/lib/api/backend";
import { googleCallback, saveTrip } from "@/lib/api/google";
import { getVisitor, getVisitorLang } from "@/lib/api/visitor";
import { goTo } from "@/lib/go-to";
import { COOKIE, safeNext, sessionCookieOptions } from "@/lib/session";

const YEAR = 60 * 60 * 24 * 365;

/** 出发去谷歌。link=1 时是给现在的账号连上谷歌，要先登录。 */
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const link = query.has("link");
  // 别的网站不能替人点“连接”
  if (link && request.headers.get("sec-fetch-site") === "cross-site") return goTo("/settings");
  const store = await cookies();
  const device = store.get(COOKIE.device)?.value ?? crypto.randomUUID();
  store.set(COOKIE.device, device, sessionCookieOptions(await isSecureRequest(), YEAR));
  await saveTrip({ way: query.get("way") === "popup" ? "popup" : "page", next: safeNext(query.get("next") ?? undefined), ...(link && { link }) });

  const body = { symbol: device, redirectUri: await googleCallback(), lang: (await getVisitorLang()) === "zh" ? "zh-CN" : "en" };
  try {
    if (!link) return goTo((await callBackend<{ url: string }>("/auth/google/start", { method: "POST", visitor: await getVisitor(), body })).url);
    const started = await runAsUser((session) => callBackend<{ url: string }>("/user/google/start", { method: "POST", session, body }));
    return goTo(started.ok ? started.data.url : `/auth/google/done?error=${started.code}`);
  } catch (error) {
    if (error instanceof ApiError) return goTo(`/auth/google/done?error=${error.code}`);
    throw error;
  }
}

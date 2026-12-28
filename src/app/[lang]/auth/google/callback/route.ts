import { cookies } from "next/headers";
import { keepSession, type Tokens } from "@/lib/actions/run";
import { ApiError, callBackend } from "@/lib/api/backend";
import { endTrip, readTrip, saveTrip } from "@/lib/api/google";
import { getVisitor } from "@/lib/api/visitor";
import { goTo } from "@/lib/go-to";
import { GREETING_COOKIE, type GoogleNews } from "@/lib/google";
import { COOKIE } from "@/lib/session";

type Outcome = { status: "in" | "linked" | "new" | "taken"; tokens?: Tokens; ticket?: string; email?: string; name?: string };
const EXPIRED = 70048;
/** 后端要再去问一次谷歌，最多等这么久 */
const ASK_GOOGLE_MS = 16_000;

/** 从谷歌回来。code 交给后端去换，这里只管接下来去哪一页。 */
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const trip = await readTrip();
  const device = (await cookies()).get(COOKIE.device)?.value;
  const [code, state] = [query.get("code"), query.get("state")];

  const arrive = async (news: GoogleNews) => {
    if (trip?.way === "popup") return goTo(`/auth/google/done?news=${news}`);
    await endTrip();
    if (news !== "closed") (await cookies()).set(GREETING_COOKIE, news, { path: "/", maxAge: 60, sameSite: "lax" });
    return goTo(trip?.next ?? "/");
  };

  // 在谷歌那边点了取消
  if (query.get("error") === "access_denied") return arrive("closed");
  if (!trip || !device || !code || !state) return goTo(`/auth/google/done?error=${EXPIRED}`);
  try {
    const { status, tokens, ticket, email, name } = await callBackend<Outcome>("/auth/google/finish", { method: "POST", visitor: await getVisitor(), body: { symbol: device, code, state }, timeoutMs: ASK_GOOGLE_MS });
    if (status === "in" && tokens) {
      await keepSession(tokens, device);
      return await arrive("in");
    }
    if (status === "linked") return await arrive("linked");
    await saveTrip({ ...trip, email, name, ticket });
    return goTo(status === "new" ? "/welcome" : "/auth/google/done?error=taken");
  } catch (error) {
    if (error instanceof ApiError) return goTo(`/auth/google/done?error=${error.code}`);
    throw error;
  }
}

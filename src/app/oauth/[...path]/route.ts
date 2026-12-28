import type { NextRequest } from "next/server";
import { allowed, passOn } from "@/lib/api/pass-on";

/** 命令行工具和 agent 自己来登录的几个口子，标准的 OAuth。它们说的话不能带登录状态：点“连上”的那一下在 /connect/ok。 */
const pass = passOn({
  under: "/oauth/",
  sent: ["content-type", "accept", "user-agent", "x-forwarded-for"],
  returned: ["content-type", "retry-after", "location", "referrer-policy"],
  open: true,
  most: () => 64 * 1024,
  refuse: (status, message) => Response.json({ error: status === 503 ? "temporarily_unavailable" : "invalid_request", error_description: message }, { status, headers: status === 503 ? { "Retry-After": "5" } : undefined }),
});

/** 这一个是人的浏览器来的：出了问题也要给看得懂的网页，不给代码。 */
async function get(request: NextRequest) {
  const answer = await pass(request);
  if (request.nextUrl.pathname !== "/oauth/authorize" || answer.status === 302) return answer;
  await answer.body?.cancel();
  return new Response(null, { status: 302, headers: { Location: "/connect/ok?problem=busy", "Cache-Control": "no-store" } });
}

export { allowed as OPTIONS, get as GET, pass as POST };

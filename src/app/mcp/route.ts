import type { NextRequest } from "next/server";
import { allowed, passOn } from "@/lib/api/pass-on";

/** Claude、Cursor、VS Code 这些 agent 连的地址。没登录时后端回 401 和去哪里登录，agent 看到就会自己带人去。 */
const pass = passOn({
  under: "/mcp",
  sent: ["authorization", "content-type", "accept", "origin", "x-forwarded-for", "mcp-protocol-version", "mcp-method", "mcp-name"],
  returned: ["content-type", "retry-after", "www-authenticate", "allow"],
  open: true, // 本机的调试页面要用；别人家网站的网页，后端看 Origin 会拒绝
  most: () => 256 * 1024,
  refuse: (status, message) => Response.json({ jsonrpc: "2.0", id: null, error: { code: status === 503 ? -32603 : -32600, message } }, { status }),
});

/** 有人把这个地址贴进了浏览器：带去看怎么连。 */
const look = (request: NextRequest) =>
  request.headers.get("accept")?.includes("text/html") ? new Response(null, { status: 307, headers: { Location: "/connect", "Cache-Control": "no-store" } }) : pass(request);

export { pass as DELETE, look as GET, allowed as OPTIONS, pass as POST };

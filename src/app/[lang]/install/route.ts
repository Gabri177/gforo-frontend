import type { NextRequest } from "next/server";
import { installer } from "@/lib/api/cli";

/** curl -fsSL 网站/install | sh。用浏览器打开的人不是要看脚本，带到“连接”页，那里有整行可以复制。 */
export function GET(request: NextRequest) {
  if (request.headers.get("accept")?.includes("text/html")) return new Response(null, { status: 302, headers: { Location: "/connect", "Cache-Control": "no-store", Vary: "Accept" } });
  return installer(request.headers, "install.sh");
}

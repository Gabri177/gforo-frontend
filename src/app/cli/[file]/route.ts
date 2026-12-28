import type { NextRequest } from "next/server";
import { plain, toolFor } from "@/lib/api/cli";

/** 命令行工具自己、它的指纹，和最新是哪一版（gforo update 来问）。想自己核对的人：shasum -a 256 -c gforo.cjs.sha256 */
export async function GET(request: NextRequest, { params }: RouteContext<"/cli/[file]">) {
  const { file } = await params;
  if (!["gforo.cjs", "gforo.cjs.sha256", "version.json"].includes(file)) return Response.json({ error: { code: "not_found", message: "There is no such file" } }, { status: 404 });
  const tool = await toolFor(request.headers);
  if (!tool) return Response.json({ error: { code: "unavailable", message: "The command line tool isn't ready on this site yet" } }, { status: 503, headers: { "Cache-Control": "no-store" } });
  if (file === "gforo.cjs") return plain(tool.text, 200, "text/javascript");
  if (file === "gforo.cjs.sha256") return plain(`${tool.sha256}  gforo.cjs\n`);
  return Response.json({ version: tool.version, sha256: tool.sha256, size: tool.size }, { headers: { "Cache-Control": "no-store" } });
}

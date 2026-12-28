import type { NextRequest } from "next/server";
import { whole } from "@/lib/api/pass-on";
import { relay } from "@/lib/api/relay";

/** 开始一块一块地传一个大文件。 */
export async function POST(request: NextRequest) {
  // 只是说一声叫什么、有多大，用不着更长
  const wanted = request.body && (await whole(request.body, 8 * 1024));
  if (!wanted || typeof wanted === "number") return Response.json({ ok: false, code: 40018 });
  return relay("/file/pieces", { method: "POST", headers: { "Content-Type": "application/json" }, body: wanted, signal: request.signal });
}

import type { NextRequest } from "next/server";
import { relay } from "@/lib/api/relay";

/** 上传图片和小文件。不经过 proxy（那里会先攒在内存里，还限制大小）。大文件走 pieces。 */
export async function POST(request: NextRequest) {
  const type = request.headers.get("content-type") ?? "";
  if (!type.startsWith("multipart/form-data") || !request.body) return Response.json({ ok: false, code: 40018 });
  return relay("/file", { method: "POST", headers: { "Content-Type": type }, body: request.body, signal: request.signal, timeout: 4 * 60_000 });
}

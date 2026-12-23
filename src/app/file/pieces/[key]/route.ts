import type { NextRequest } from "next/server";
import { relay } from "@/lib/api/relay";
import { FILE_KEY } from "@/lib/files";

type Context = RouteContext<"/file/pieces/[key]">;
const INVALID = { ok: false, code: 40018 };

/** 收一块，从 offset 开始。 */
export async function PUT(request: NextRequest, { params }: Context) {
  const { key } = await params;
  const offset = Number(request.nextUrl.searchParams.get("offset"));
  if (!FILE_KEY.test(key) || !Number.isSafeInteger(offset) || offset < 0 || !request.body) return Response.json(INVALID);
  return relay(`/file/pieces/${key}?offset=${offset}`, { method: "PUT", headers: { "Content-Type": "application/octet-stream" }, body: request.body, signal: request.signal, timeout: 4 * 60_000 });
}

/** 不传了，已经收到的也不留。 */
export async function DELETE(request: NextRequest, { params }: Context) {
  const { key } = await params;
  return FILE_KEY.test(key) ? relay(`/file/${key}`, { method: "DELETE", signal: request.signal }) : Response.json(INVALID);
}

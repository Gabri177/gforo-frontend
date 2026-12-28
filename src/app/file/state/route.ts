import type { NextRequest } from "next/server";
import { callBackend } from "@/lib/api/backend";
import { getVisitor } from "@/lib/api/visitor";
import { FILE_KEY } from "@/lib/files";
import { MAX_STATES, type FileState } from "@/lib/media";

/** 这几个视频现在是哪一份、压好了没有。 */
export async function GET(request: NextRequest) {
  const keys = (request.nextUrl.searchParams.get("keys") ?? "").split(",").filter((key) => FILE_KEY.test(key)).slice(0, MAX_STATES);
  if (!keys.length) return Response.json([]);
  try {
    return Response.json(await callBackend<FileState[]>(`/file/state?keys=${keys.join(",")}`, { visitor: await getVisitor() }), { headers: { "cache-control": "no-store" } });
  } catch {
    return new Response(null, { status: 502 });
  }
}

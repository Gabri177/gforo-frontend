import type { NextRequest } from "next/server";
import { API_BASE } from "@/lib/api/backend";
import { FILE_KEY } from "@/lib/files";

const ASK = ["range", "if-range", "if-none-match", "if-modified-since"];
const PASS = ["content-type", "content-length", "content-range", "content-disposition", "accept-ranges", "cache-control", "etag", "last-modified", "x-content-type-options", "content-security-policy"];

/** 看图、放视频、下载。原样转发后端的回答，包括分段（拖动视频进度条要用）。 */
export async function GET(request: NextRequest, { params }: RouteContext<"/file/[key]">) {
  const { key } = await params;
  if (!FILE_KEY.test(key)) return new Response(null, { status: 404 });
  const pick = (from: Headers, names: string[]) => names.flatMap((name): [string, string][] => { const value = from.get(name); return value === null ? [] : [[name, value]]; });
  try {
    const upstream = await fetch(`${API_BASE}/file/raw/${key}`, {
      headers: [...pick(request.headers, ASK), ["accept-encoding", "identity"]],
      cache: "no-store",
      signal: request.signal,
    });
    if (!upstream.ok && upstream.status !== 304 && upstream.status !== 416) return new Response(null, { status: upstream.status === 404 ? 404 : 502 });
    return new Response(upstream.body, { status: upstream.status, headers: pick(upstream.headers, PASS) });
  } catch {
    return new Response(null, { status: 502 });
  }
}

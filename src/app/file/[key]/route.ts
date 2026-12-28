import type { NextRequest } from "next/server";
import { API_BASE } from "@/lib/api/backend";
import { FILE_KEY } from "@/lib/files";

const ASK = ["range", "if-range", "if-none-match", "if-modified-since"];
const PASS = ["content-type", "content-length", "content-range", "content-disposition", "accept-ranges", "cache-control", "etag", "last-modified", "x-content-type-options", "content-security-policy"];
/** 要哪一份，后端认得的才转过去。没压过的是 0，封面是 poster */
const VERSION = /^[\w-]{1,12}$/;

/** 别人分享的链接，文件已经删了：直接在浏览器里打开的，带去网站自己的“没有这一页”，不留一张白纸。图片、视频那些照旧回 404。 */
const gone = (request: NextRequest) => (request.headers.get("sec-fetch-dest") === "document" ? new Response(null, { status: 307, headers: { location: "/file-gone" } }) : new Response(null, { status: 404 }));

/** 看图、放视频、下载。原样转发后端的回答，包括分段（拖动视频进度条要用），和转到写明了哪一份的网址去。 */
export async function GET(request: NextRequest, { params }: RouteContext<"/file/[key]">) {
  const { key } = await params;
  if (!FILE_KEY.test(key)) return gone(request);
  const version = request.nextUrl.searchParams.get("v") ?? "";
  const pick = (from: Headers, names: string[]) => names.flatMap((name): [string, string][] => { const value = from.get(name); return value === null ? [] : [[name, value]]; });
  try {
    const upstream = await fetch(`${API_BASE}/file/raw/${key}${VERSION.test(version) ? `?v=${version}` : ""}`, {
      headers: [...pick(request.headers, ASK), ["accept-encoding", "identity"]],
      cache: "no-store",
      redirect: "manual",
      signal: request.signal,
    });
    if (upstream.status === 302) return new Response(null, { status: 302, headers: pick(upstream.headers, ["location", "cache-control"]) });
    if (!upstream.ok && upstream.status !== 304 && upstream.status !== 416) return upstream.status === 404 ? gone(request) : new Response(null, { status: 502 });
    return new Response(upstream.body, { status: upstream.status, headers: pick(upstream.headers, PASS) });
  } catch {
    return new Response(null, { status: 502 });
  }
}

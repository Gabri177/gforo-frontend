import "server-only";
import type { NextRequest } from "next/server";
import { siteOf } from "../site";
import { API_BASE } from "./backend";
import { limitTime, whenOver } from "./time-limit";

/** 不是文件的，说的话都很短，这么久还没说完就不等了 */
const SHORT_PATIENCE_MS = 10_000;
/** 传大文件的一块也要在这之内传完 */
const PATIENCE_MS = 5 * 60_000;
/** agent 有的跑在网页里。这里不看 cookie，所以谁家的网页来问都可以 */
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "authorization, content-type, mcp-protocol-version, mcp-method, mcp-name", "Access-Control-Expose-Headers": "www-authenticate", "Access-Control-Max-Age": "86400" };

type Rules = {
  /** 只准转到后端的这个地址下面 */
  under: string;
  /** 带过去的头 */
  sent: string[];
  /** 带回来的头 */
  returned: string[];
  /** 别人家的网页也能直接来问 */
  open?: boolean;
  /** 说的话最多这么长，先在这里收齐了再转过去。返回 undefined 的是传文件，边收边转 */
  most: (path: string) => number | undefined;
  /** 没办成时怎么说：503 后端连不上，413 太长，408 太慢 */
  refuse: (status: 503 | 413 | 408, message: string) => Response;
};

const SAID = { 503: "The forum is not reachable right now. Try again in a moment", 413: "The request is too large", 408: "The request took too long to arrive" };

/** 收齐再转。不然谁都可以慢慢地说，每说一句占着后端一个位置，占满了别人就进不来。 */
export async function whole(body: ReadableStream<Uint8Array>, most: number): Promise<Uint8Array<ArrayBuffer> | 413 | 408> {
  const reader = body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  let late = false;
  const timer = setTimeout(() => { late = true; void reader.cancel().catch(() => {}); }, SHORT_PATIENCE_MS);
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (late) return 408;
      if (done) break;
      size += value.length;
      if (size > most) {
        void reader.cancel().catch(() => {});
        return 413;
      }
      parts.push(value);
    }
  } finally {
    clearTimeout(timer);
  }
  const all = new Uint8Array(size);
  parts.reduce((at, part) => { all.set(part, at); return at + part.length; }, 0);
  return all;
}

/** 命令行工具、agent 和自己写的程序走的几个口子：原样转给后端，不带 cookie，是谁由后端认。 */
export const passOn = ({ under, sent, returned, open, most, refuse }: Rules) => async (request: NextRequest): Promise<Response> => {
  const { pathname, search } = request.nextUrl;
  const target = new URL(`${API_BASE}${pathname}${search}`);
  // 编码过的“..”会在这里还原，不能让它跑到别的接口去
  if (!target.pathname.startsWith(new URL(API_BASE).pathname.replace(/\/$/, "") + under)) return Response.json({ error: { code: "not_found", message: "There is no such endpoint" } }, { status: 404 });
  const headers = new Headers({ Accept: "application/json" });
  for (const name of sent) {
    const value = request.headers.get(name);
    // 地址一站一站往后加，前面的谁都能乱写：太长时留后面的，不然自己的机器加上去的反而被剪掉了
    if (value) headers.set(name, name === "x-forwarded-for" ? value.slice(-1000) : value.slice(0, 1000));
  }
  // 网站的网址总是自己写，不用对方带来的：给人点的链接是照它拼的
  headers.set("X-Gforo-Site", await siteOf(request.headers));
  const fail = (status: 503 | 413 | 408) => {
    const answer = refuse(status, SAID[status]);
    if (open) for (const [name, value] of Object.entries(CORS)) answer.headers.set(name, value);
    return answer;
  };
  let body: ReadableStream<Uint8Array> | Uint8Array<ArrayBuffer> | undefined = request.method === "GET" || request.method === "HEAD" ? undefined : request.body ?? undefined;
  const limit = most(pathname);
  let time: ReturnType<typeof limitTime> | undefined;
  try {
    if (body instanceof ReadableStream && limit !== undefined) {
      if (Number(request.headers.get("content-length") ?? 0) > limit) return fail(413);
      const all = await whole(body, limit);
      if (typeof all === "number") return fail(all);
      body = all;
    }
    time = limitTime(PATIENCE_MS, request.signal);
    const response = await fetch(target, {
      method: request.method, headers, body, redirect: "manual", cache: "no-store",
      ...(body instanceof ReadableStream && { duplex: "half" }), signal: time.signal,
    } as RequestInit);
    const answer = new Headers({ "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...(open && CORS) });
    for (const name of returned) {
      const value = response.headers.get(name);
      if (value) answer.set(name, value);
    }
    return new Response(whenOver(response.body, time.done), { status: response.status, headers: answer });
  } catch {
    time?.done();
    return fail(503);
  }
};

/** 别人家的网页来之前先问一声可不可以。 */
export const allowed = () => new Response(null, { status: 204, headers: CORS });

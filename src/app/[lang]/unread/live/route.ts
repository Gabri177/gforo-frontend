import { openStream, STREAM_HEADERS } from "@/lib/api/backend";
import { getSession } from "@/lib/api/queries";

/** 有新通知或新私信时告诉浏览器（SSE）：后端推什么就转什么，里面只说有变化。没登录时是 204，浏览器就不再连。 */
export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return new Response(null, { status: 204 });
  const stream = await openStream("/notification/stream", request.signal, session).catch(() => null);
  return stream ? new Response(stream, { headers: STREAM_HEADERS }) : new Response(null, { status: 503 });
}

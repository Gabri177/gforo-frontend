import { ApiError, CODE } from "@/lib/api/backend";
import { getMessages } from "@/lib/api/chat";
import { getSession } from "@/lib/api/queries";

/** 浏览器开着聊天时，定时来问有没有新消息；往上翻时，来要更早的消息。 */
export async function GET(request: Request, { params }: RouteContext<"/[lang]/messages/[id]/updates">) {
  const { id } = await params;
  const query = new URL(request.url).searchParams;
  const number = (key: string) => {
    const value = Number(query.get(key) ?? NaN);
    return Number.isSafeInteger(value) && value >= 0 ? value : undefined;
  };
  if (!/^[1-9]\d{0,15}$/.test(id)) return new Response(null, { status: 404 });
  if (!(await getSession())) return new Response(null, { status: 401 });
  try {
    return Response.json(await getMessages(Number(id), { chat: number("chat") ?? null, after: number("after"), before: number("before") }));
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    return new Response(null, { status: error.code === CODE.unreachable ? 502 : 401 });
  }
}

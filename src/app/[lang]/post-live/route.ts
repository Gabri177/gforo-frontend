import { STREAM_HEADERS } from "@/lib/api/backend";
import { getSession } from "@/lib/api/queries";
import { getVisitor } from "@/lib/api/visitor";
import { isTyping, sitDown } from "@/lib/api/watching";

/** 隔一会儿送一个空消息，中间的代理才不会当成没用的连接断掉。 */
const BEAT_MS = 25_000;
/** 手机没了信号时不会说一声再走，所以每条连接只用这么久，浏览器还在就会再连。 */
const LONGEST_MS = 4 * 60_000;

const asked = (request: Request) => {
  const query = new URL(request.url).searchParams;
  const [post, who] = [query.get("post") ?? "", query.get("who") ?? ""];
  return /^[1-9]\d{0,14}$/.test(post) && /^[\w-]{8,40}$/.test(who) ? { post: Number(post), who, query } : null;
};

/** 看着一个帖子（SSE）。around：几个人在看、有没有人在写；short：短回复，开了弹幕才送；found：这里的金砖刚被挖走。 */
export async function GET(request: Request) {
  const found = asked(request);
  if (!found) return new Response(null, { status: 204 });
  const visitor = (await getVisitor())?.split(",").at(-1)?.trim() ?? "";
  const stop = new AbortController();
  request.signal.addEventListener("abort", () => stop.abort());

  const encoder = new TextEncoder();
  let full = false;
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const write = (text: string) => {
        if (!stop.signal.aborted) controller.enqueue(encoder.encode(text));
      };
      const beat = setInterval(() => write(":\n\n"), BEAT_MS);
      const enough = setTimeout(() => stop.abort(), LONGEST_MS * (0.8 + Math.random() * 0.4));
      stop.signal.addEventListener("abort", () => {
        clearInterval(beat);
        clearTimeout(enough);
        try { controller.close(); } catch { /* 浏览器已经先断开了 */ }
      }, { once: true });
      write(":\n\n");
      full = !sitDown(found.post, { who: found.who, visitor, short: found.query.has("short"), send: (event, data) => write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`) }, stop.signal);
    },
    cancel: () => stop.abort(),
  });
  if (!full) return new Response(body, { headers: STREAM_HEADERS });
  stop.abort();
  // 204：浏览器就不再连了
  return new Response(null, { status: 204 });
}

/** 我正在写，或者写完、不写了（stop）。只有登录了才能回复，所以没登录的不听。 */
export async function POST(request: Request) {
  const found = asked(request);
  if (found && (await getSession())) isTyping(found.post, found.who, found.query.has("stop"));
  return new Response(null, { status: 204 });
}

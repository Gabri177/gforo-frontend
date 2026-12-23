import { watchPosts } from "@/lib/api/live";
import type { NewPost } from "@/lib/api/types";

/** 隔一会儿送一个空消息，中间的代理才不会当成没用的连接断掉。 */
const BEAT_MS = 25_000;

/**
 * 有新帖时推给浏览器（SSE）。board：只要这个板块的；after：页面上最新的帖子编号，比它新的一连上就先送来。
 * sync 是现在一共有哪些新帖，created 和 deleted 是之后的变化。
 */
export function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const number = (key: string) => {
    const value = Number(query.get(key) ?? NaN);
    return Number.isSafeInteger(value) && value >= 0 ? value : null;
  };
  const [board, after] = [number("board"), number("after")];
  const wanted = (post: NewPost) => board === null || post.boardId === board;
  const stop = new AbortController();
  request.signal.addEventListener("abort", () => stop.abort());

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const write = (text: string) => {
        if (!stop.signal.aborted) controller.enqueue(encoder.encode(text));
      };
      const send = (event: string, data: unknown) => write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      const beat = setInterval(() => write(":\n\n"), BEAT_MS);
      stop.signal.addEventListener("abort", () => {
        clearInterval(beat);
        try { controller.close(); } catch { /* 浏览器已经先断开了 */ }
      }, { once: true });
      write(":\n\n");
      void watchPosts({
        start: (recent) => send("sync", { newest: recent.at(-1)?.id ?? 0, posts: after === null ? [] : recent.filter((post) => post.id > after && wanted(post)) }),
        created: (post) => { if (wanted(post)) send("created", post); },
        deleted: (id) => send("deleted", id),
      }, stop.signal);
    },
    cancel: () => stop.abort(),
  });
  // no-transform：压缩会把消息攒在一起；X-Accel-Buffering：nginx 也不要攒
  return new Response(body, { headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" } });
}

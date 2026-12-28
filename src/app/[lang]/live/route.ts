import { STREAM_HEADERS } from "@/lib/api/backend";
import { watchPosts } from "@/lib/api/live";
import type { NewPost } from "@/lib/api/types";
import { eventStream } from "@/lib/api/upstream";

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
  return eventStream(request, STREAM_HEADERS, (send, signal) => void watchPosts({
    start: (recent) => send("sync", { newest: recent.at(-1)?.id ?? 0, posts: after === null ? [] : recent.filter((post) => post.id > after && wanted(post)) }),
    created: (post) => { if (wanted(post)) send("created", post); },
    deleted: (id) => send("deleted", id),
  }, signal));
}

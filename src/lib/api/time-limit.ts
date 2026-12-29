/**
 * 限时：到点就停；other 先停了也跟着停。用完一定要 done()。
 * 不用 AbortSignal.timeout 和 AbortSignal.any：Node 会一直抓着用过它们的那次访问，每打开一页就多占一点内存，永远不还。
 */
export function limitTime(ms: number, other?: AbortSignal) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), ms);
  const follow = () => stop.abort();
  if (other?.aborted) follow();
  else other?.addEventListener("abort", follow, { once: true });
  const done = () => {
    clearTimeout(timer);
    other?.removeEventListener("abort", follow);
  };
  return { signal: stop.signal, done };
}

/** 边收边给的内容，给完了、断了或者对方走了，都说一声。 */
export function whenOver(body: ReadableStream<Uint8Array> | null, over: () => void): ReadableStream<Uint8Array> | null {
  if (!body) {
    over();
    return null;
  }
  const reader = body.getReader();
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { done, value } = await reader.read();
        if (!done) return controller.enqueue(value);
        over();
        controller.close();
      } catch (error) {
        over();
        controller.error(error);
      }
    },
    cancel(reason) {
      over();
      return reader.cancel(reason);
    },
  }, { highWaterMark: 0 });
}

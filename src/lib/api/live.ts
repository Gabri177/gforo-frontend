import "server-only";
import { API_BASE, callBackend } from "./backend";
import { displayName, type Author, type NewPost, type PostPage } from "./types";

/**
 * 新帖推送的中转站：整个网站只和后端连一条，收到后分给所有正在看列表的浏览器。
 * 没有人看时断开。后端推不过来时，隔一会儿自己去看一眼，所以只会慢一点，不会收不到。
 */
type Watcher = { /** 刚连上：最近的新帖，编号从小到大 */ start: (recent: NewPost[]) => void; created: (post: NewPost) => void; deleted: (id: number) => void };
type Hub = { recent: NewPost[]; watchers: Set<Watcher>; watching: number; stop: AbortController | null; ready: Promise<void>; markReady: () => void; leaving?: ReturnType<typeof setTimeout> };

/** 记住最近这么多个，刚连上的人先补上没看到的。 */
const KEEP = 200;
/** 后端每 20 秒会送一次空消息，超过这么久没有动静就当断了。 */
const SILENT_MS = 50_000;
/** 没人看以后再等一会儿才断开，换页时不用重连。 */
const LINGER_MS = 30_000;
const READY_MS = 5_000;
const FIRST_RETRY_MS = 1_000;
const LAST_RETRY_MS = 30_000;

const KEY = Symbol.for("gforo.live");
const hub: Hub = ((globalThis as Record<symbol, unknown>)[KEY] ??= { recent: [], watchers: new Set(), watching: 0, stop: null, ready: Promise.resolve(), markReady: () => {} }) as Hub;

type User = Pick<Author, "id" | "username" | "nickname" | "headerUrl"> | null;
const toNewPost = (id: number, boardId: number, user: User): NewPost => ({ id, boardId, userId: user?.id ?? 0, name: displayName(user, ""), avatar: user?.headerUrl ?? null });

function add(post: NewPost) {
  if (hub.recent.some(({ id }) => id === post.id)) return;
  hub.recent = [...hub.recent, post].sort((a, b) => a.id - b.id).slice(-KEEP);
  hub.watchers.forEach((watcher) => watcher.created(post));
}

function remove(id: number) {
  hub.recent = hub.recent.filter((post) => post.id !== id);
  hub.watchers.forEach((watcher) => watcher.deleted(id));
}

/** 对一遍最近的帖子：断开的时候错过的，这里补上。 */
async function catchUp(signal: AbortSignal) {
  const page = await callBackend<PostPage>("/post/feed?currentPage=1&pageSize=50&orderMode=0");
  if (signal.aborted) return;
  const posts = (page.discussPosts ?? []).map(({ discussPosts: post, user }) => toNewPost(post.id, post.boardId, user)).sort((a, b) => a.id - b.id);
  const newest = hub.recent.at(-1)?.id;
  if (newest === undefined) hub.recent = posts;
  else {
    const there = new Set(posts.map(({ id }) => id));
    if (posts.length) hub.recent.filter(({ id }) => id >= posts[0].id && !there.has(id)).forEach(({ id }) => remove(id));
    posts.filter(({ id }) => id > newest).forEach(add);
  }
  hub.markReady();
}

function receive(message: string) {
  const field = (name: string) => message.split("\n").filter((line) => line.startsWith(`${name}:`)).map((line) => line.slice(name.length + 1).trimStart()).join("\n");
  const event = field("event");
  if (event !== "created" && event !== "deleted") return;
  const { id, boardId, user } = JSON.parse(field("data")) as { id: number; boardId: number; user: User };
  if (event === "created") add(toNewPost(id, boardId, user));
  else remove(id);
}

/** 连上后端，一直听到断开为止。 */
async function listen(signal: AbortSignal) {
  const silence = new AbortController();
  let timer = setTimeout(() => silence.abort(), SILENT_MS);
  try {
    const response = await fetch(`${API_BASE}/post/stream`, { headers: { Accept: "text/event-stream" }, cache: "no-store", signal: AbortSignal.any([signal, silence.signal]) });
    if (!response.ok || !response.body) throw new Error(`stream ${response.status}`);
    // 先连上再对一遍，中间发的帖子才不会漏
    await catchUp(signal);
    let buffer = "";
    const decoder = new TextDecoder();
    for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
      clearTimeout(timer);
      timer = setTimeout(() => silence.abort(), SILENT_MS);
      const messages = (buffer + decoder.decode(chunk, { stream: true })).split("\n\n");
      buffer = messages.pop() ?? "";
      messages.forEach(receive);
    }
  } finally {
    clearTimeout(timer);
  }
}

async function keepListening(signal: AbortSignal) {
  let wait = FIRST_RETRY_MS;
  while (!signal.aborted) {
    const since = Date.now();
    await listen(signal).catch(() => {});
    if (signal.aborted) return;
    await catchUp(signal).catch(() => {});
    wait = Date.now() - since > LAST_RETRY_MS ? FIRST_RETRY_MS : Math.min(wait * 2, LAST_RETRY_MS);
    await new Promise((done) => setTimeout(done, wait));
  }
}

/** 开始看有没有新帖，signal 中止时停下。 */
export async function watchPosts(watcher: Watcher, signal: AbortSignal) {
  hub.watching += 1;
  clearTimeout(hub.leaving);
  signal.addEventListener("abort", () => {
    hub.watchers.delete(watcher);
    hub.watching -= 1;
    if (hub.watching > 0) return;
    hub.leaving = setTimeout(() => { hub.stop?.abort(); hub.stop = null; hub.recent = []; }, LINGER_MS);
    hub.leaving.unref?.();
  }, { once: true });
  if (!hub.stop) {
    hub.stop = new AbortController();
    hub.ready = new Promise((done) => { hub.markReady = done; });
    void keepListening(hub.stop.signal);
  }
  await Promise.race([hub.ready, new Promise((done) => setTimeout(done, READY_MS))]);
  if (signal.aborted) return;
  watcher.start(hub.recent);
  hub.watchers.add(watcher);
}

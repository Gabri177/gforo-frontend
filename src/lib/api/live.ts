import "server-only";
import { callBackend } from "./backend";
import { displayName, type Author, type NewPost, type PostPage } from "./types";
import { onePerProcess, Upstream } from "./upstream";

/** 新帖推送。后端推不过来时，隔一会儿自己去看一眼，所以只会慢一点，不会收不到。 */
type Watcher = { /** 刚连上：最近的新帖，编号从小到大 */ start: (recent: NewPost[]) => void; created: (post: NewPost) => void; deleted: (id: number) => void };

/** 记住最近这么多个，刚连上的人先补上没看到的。 */
const KEEP = 200;

type User = Pick<Author, "id" | "username" | "nickname" | "headerUrl"> | null;
const toNewPost = (id: number, boardId: number, user: User): NewPost => ({ id, boardId, userId: user?.id ?? 0, name: displayName(user, ""), avatar: user?.headerUrl ?? null });

function postHub() {
  let recent: NewPost[] = [];
  const add = (post: NewPost) => {
    if (recent.some(({ id }) => id === post.id)) return;
    recent = [...recent, post].sort((a, b) => a.id - b.id).slice(-KEEP);
    stream.watchers.forEach((watcher) => watcher.created(post));
  };
  const remove = (id: number) => {
    recent = recent.filter((post) => post.id !== id);
    stream.watchers.forEach((watcher) => watcher.deleted(id));
  };
  const stream = new Upstream<Watcher>({
    path: "/post/stream",
    async catchUp(signal) {
      const page = await callBackend<PostPage>("/post/feed?currentPage=1&pageSize=50&orderMode=0");
      if (signal.aborted) return;
      const posts = (page.discussPosts ?? []).map(({ discussPosts: post, user }) => toNewPost(post.id, post.boardId, user)).sort((a, b) => a.id - b.id);
      const newest = recent.at(-1)?.id;
      if (newest === undefined) recent = posts;
      else {
        const there = new Set(posts.map(({ id }) => id));
        if (posts.length) recent.filter(({ id }) => id >= posts[0].id && !there.has(id)).forEach(({ id }) => remove(id));
        posts.filter(({ id }) => id > newest).forEach(add);
      }
    },
    message(event, data) {
      const { id, boardId, user } = data as { id: number; boardId: number; user: User };
      if (event === "created") add(toNewPost(id, boardId, user));
      else if (event === "deleted") remove(id);
    },
    forget: () => { recent = []; },
  });
  return { stream, recent: () => recent };
}
const hub = onePerProcess("gforo.live", postHub);

/** 开始看有没有新帖，signal 中止时停下。 */
export const watchPosts = (watcher: Watcher, signal: AbortSignal) => hub.stream.watch(watcher, signal, () => watcher.start(hub.recent()));

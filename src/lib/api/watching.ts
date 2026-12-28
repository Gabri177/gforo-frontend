import "server-only";
import { spoilersIn } from "../spoilers";
import { hasText, toPlainText } from "../utils";
import { callBackend } from "./backend";

/**
 * 正在看同一个帖子的人。浏览器都连在网站这里，网站隔几秒告诉后端每个帖子有几个人，后端把几台网站的加起来。
 * 所以不管有多少人开着，一台网站每次只问后端一回；人数没变，就什么都不往浏览器发。
 */
export type ShortReply = { id: number; userId: number | null; text: string };
export type Around = { /** 一共几个人在看，算上自己 */ watching: number; /** 除了自己，有没有人正在写回复 */ typing: boolean };
type Viewer = { who: string; visitor: string; /** 开着弹幕 */ short: boolean; seen: Around | null; send: (event: "around" | "short" | "found", data: unknown) => void };
type Room = { viewers: Set<Viewer>; /** 谁在写，写到什么时候还算 */ typing: Map<string, number>; total: { watching: number; typing: number }; newest: number; recent: Promise<ShortReply[]> | null; found: number };
type Hub = { site: string; rooms: Map<number, Room>; beat?: ReturnType<typeof setTimeout>; due: number; busy: boolean };

/** 和后端的 Watching.TRUST 配着：漏了两次，人还算在 */
const BEAT_MS = 8_000;
/** 有人来、有人走、有人开始写：攒一下再说 */
const SOON_MS = 600;
const TYPING_MS = 6_000;
/** 同一个网络地址在同一个帖子里最多连这么多个 */
const PER_VISITOR = 40;
const ROOMS_AT_ONCE = 1_000;
const MAX_ROOMS = 20_000;
const LONGEST_REPLY = 30;
const RECENT = 40;

const KEY = Symbol.for("gforo.watching");
const hub = ((globalThis as Record<symbol, unknown>)[KEY] ??= { site: crypto.randomUUID().replaceAll("-", ""), rooms: new Map(), due: Infinity, busy: false }) as Hub;

/** 人多了只说大概，不然每来一个人都要告诉所有人一遍。 */
export const roughly = (count: number) => (count < 100 ? count : count < 1000 ? Math.floor(count / 10) * 10 : Math.floor(count / 100) * 100);

const people = (room: Room) => new Set(Array.from(room.viewers, ({ who }) => who)).size;
const typers = (room: Room) => {
  const now = Date.now();
  room.typing.forEach((until, who) => { if (until <= now) room.typing.delete(who); });
  return room.typing.size;
};

function tell(room: Room) {
  // 自己这台知道得更早，另外几台的要等下一次问
  const watching = roughly(Math.max(room.total.watching, people(room)));
  const typing = Math.max(room.total.typing, typers(room));
  room.viewers.forEach((viewer) => {
    const next = { watching, typing: typing > (room.typing.has(viewer.who) ? 1 : 0) };
    if (viewer.seen?.watching === next.watching && viewer.seen.typing === next.typing) return;
    viewer.seen = next;
    viewer.send("around", next);
  });
}

type RawShort = { id: number; userId: number | null; content: string };
/** 有剧透的、只有图的、太长的不飘。 */
const toShort = (found: RawShort[]): ShortReply[] => found.flatMap(({ id, userId, content }) => {
  if (spoilersIn(content).length) return [];
  const text = toPlainText(content, 200);
  return hasText(text) && Array.from(text).length <= LONGEST_REPLY ? [{ id, userId, text }] : [];
});
const askShort = (postId: number, after = 0) => callBackend<RawShort[]>(`/comment/short/${postId}${after ? `?after=${after}` : ""}`);

/** 从旧到新。第一个开弹幕的人来了才去取，后面的人用同一份。 */
function recentOf(postId: number, room: Room) {
  return (room.recent ??= askShort(postId).then((found) => {
    room.newest = Math.max(room.newest, found[0]?.id ?? 0);
    return toShort(found).slice(0, RECENT).reverse();
  }, () => { room.recent = null; return []; }));
}

async function bringNew(postId: number, room: Room) {
  const before = await room.recent;
  if (!before) return;
  const found = await askShort(postId, room.newest).catch(() => []);
  if (!found.length) return;
  room.newest = Math.max(room.newest, found[0].id);
  const fresh = toShort(found).reverse();
  if (!fresh.length) return;
  room.recent = Promise.resolve([...before, ...fresh].slice(-RECENT));
  room.viewers.forEach((viewer) => { if (viewer.short) viewer.send("short", fresh); });
}

type Now = { watching: number; typing: number; reply: number | null; found: number | null };

async function sync() {
  hub.busy = true;
  const rooms = [...hub.rooms];
  try {
    for (let from = 0; from < rooms.length; from += ROOMS_AT_ONCE) {
      const some = rooms.slice(from, from + ROOMS_AT_ONCE);
      const posts = some.map(([id, room]) => ({ id, watching: people(room), typing: typers(room) }));
      const now = await callBackend<Record<string, Now>>("/watching", { method: "PUT", body: { site: hub.site, posts }, timeoutMs: 5_000 }).catch(() => null);
      for (const [id, room] of some) {
        const total = now?.[id];
        room.total = total ?? { watching: 0, typing: 0 };
        tell(room);
        // 刚挖走的那一下才说，之前就挖走了的，打开页面时已经知道
        if (total?.found && total.found > room.found) {
          room.found = total.found;
          room.viewers.forEach((viewer) => viewer.send("found", total.found));
        }
        if (total?.reply && total.reply > room.newest && room.recent) void bringNew(id, room);
        // 最后一次已经告诉后端这里没人了
        if (!room.viewers.size && !room.typing.size) hub.rooms.delete(id);
      }
    }
  } finally {
    hub.busy = false;
    if (hub.rooms.size) wake(BEAT_MS);
  }
}

/** 最晚这么久以后对一次。已经约了更早的就不动。 */
function wake(within: number) {
  const due = Date.now() + within;
  if (hub.beat && hub.due <= due) return;
  clearTimeout(hub.beat);
  hub.due = due;
  hub.beat = setTimeout(() => {
    hub.beat = undefined;
    if (hub.busy) return wake(SOON_MS);
    void sync();
  }, within);
  hub.beat.unref?.();
}

function roomOf(postId: number): Room | null {
  const there = hub.rooms.get(postId);
  if (there) return there;
  if (hub.rooms.size >= MAX_ROOMS) return null;
  const room: Room = { viewers: new Set(), typing: new Map(), total: { watching: 0, typing: 0 }, newest: 0, recent: null, found: Date.now() };
  hub.rooms.set(postId, room);
  return room;
}

/** 坐下来看。人太多、同一个地址连得太多时返回 false。signal 中止时算离开。 */
export function sitDown(postId: number, { who, visitor, short, send }: Omit<Viewer, "seen">, signal: AbortSignal): boolean {
  const room = roomOf(postId);
  if (!room || Array.from(room.viewers).filter((viewer) => viewer.visitor === visitor).length >= PER_VISITOR) return false;
  const viewer: Viewer = { who, visitor, short, send, seen: null };
  room.viewers.add(viewer);
  signal.addEventListener("abort", () => {
    room.viewers.delete(viewer);
    if (!Array.from(room.viewers).some((other) => other.who === who)) room.typing.delete(who);
    wake(SOON_MS);
  }, { once: true });
  wake(SOON_MS);
  if (short) void recentOf(postId, room).then((items) => { if (!signal.aborted) send("short", items); });
  return true;
}

/** 正在写。停下来几秒以后就不算了。没坐下来的不听。 */
export function isTyping(postId: number, who: string, stopped: boolean) {
  const room = hub.rooms.get(postId);
  if (!room || !Array.from(room.viewers).some((viewer) => viewer.who === who)) return;
  const known = room.typing.has(who);
  if (stopped) room.typing.delete(who);
  else {
    room.typing.set(who, Date.now() + TYPING_MS);
    setTimeout(() => { if (hub.rooms.get(postId) === room) { typers(room); tell(room); } }, TYPING_MS + 50).unref?.();
  }
  if (known === stopped) { tell(room); wake(SOON_MS); }
}

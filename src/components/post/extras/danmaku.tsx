"use client";

import { MessageCircleHeart } from "lucide-react";
import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";
import type { ShortReply } from "@/lib/api/watching";
import { useDictionary, useLang } from "@/lib/i18n/client";
import { eggsWords } from "@/lib/i18n/features/eggs";
import { cn } from "@/lib/utils";
import { usePostLive } from "./post-live";

/** 说过这么多话的帖子才有弹幕 */
const HOT = 30;
const KEY = "gf-danmaku";
const CHANGED = "gf-danmaku";
const LANES = 2;
/** 一秒走多少像素 */
const SPEED = 58;
const GAP = 28;
const LOOK_MS = 260;
/** 都飘过一遍了，歇一会儿再从头来 */
const REST_MS = 5_000;
const STILL_SHOWN = 6;

const read = () => { try { return localStorage.getItem(KEY) === "on"; } catch { return false; } };
const subscribe = (listener: () => void) => {
  window.addEventListener(CHANGED, listener);
  window.addEventListener("storage", listener);
  return () => { window.removeEventListener(CHANGED, listener); window.removeEventListener("storage", listener); };
};
/** 开没开，每个帖子都一样，下次来还记得。 */
const useOn = () => useSyncExternalStore(subscribe, read, () => false);
const onCalm = (listener: () => void) => {
  const query = matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
};
const useCalm = () => useSyncExternalStore(onCalm, () => matchMedia("(prefers-reduced-motion: reduce)").matches, () => false);

type Props = { postId: number; /** 一共说了多少句，楼里的也算 */ total: number };

/** 标题旁边的小开关。 */
export function DanmakuSwitch({ total }: Pick<Props, "total">) {
  const w = eggsWords[useLang()];
  const on = useOn();
  if (total < HOT) return null;
  const toggle = () => {
    try { localStorage.setItem(KEY, on ? "off" : "on"); } catch { /* 记不住就开不了，也不影响看帖 */ }
    window.dispatchEvent(new Event(CHANGED));
  };
  return (
    <button type="button" onClick={toggle} aria-pressed={on} aria-label={w.danmaku} title={on ? w.danmakuOff : w.danmakuOn}
      className={cn("flex h-9 items-center gap-1.5 rounded-drop px-3 text-sm font-semibold transition-colors", on ? "tint-signal" : "text-muted hover:bg-raised hover:text-ink")}>
      <MessageCircleHeart className="size-4.5" aria-hidden /><span className="max-sm:hidden">{w.danmaku}</span>
    </button>
  );
}

/** 热帖顶上飘过去的短回复，点一条就去那一层。平时关着。 */
export function Danmaku({ postId, total, blocked, me }: Props & { blocked: number[]; me: number | null }) {
  const on = useOn();
  return on && total >= HOT ? <Band postId={postId} blocked={blocked} me={me} /> : null;
}

const pill = "flex h-8 max-w-[80vw] items-center rounded-stream px-3.5 text-sm font-medium whitespace-nowrap transition-colors hover:bg-signal hover:text-on-signal";
const look = (reply: ShortReply, me: number | null, fresh: boolean) => cn(pill, me !== null && reply.userId === me ? "tint-signal" : fresh ? "bg-link/14 text-ink" : "bg-raised text-ink");

type Flight = { key: number; reply: ShortReply; lane: number; fresh: boolean };

function Band({ postId, blocked, me }: { postId: number; blocked: number[]; me: number | null }) {
  const t = useDictionary();
  const w = eggsWords[useLang()];
  const still = useCalm();
  const band = useRef<HTMLDivElement>(null);
  const { short } = usePostLive(postId, { short: true });
  const replies = short.filter(({ userId }) => userId === null || !blocked.includes(userId));
  const [flights, setFlights] = useState<Flight[]>([]);
  const [seen, setSeen] = useState(true);
  // 鼠标动了、碰到某一条，才停下来等人看。鼠标没动时不能停：刚点开时，这一带就展开在鼠标底下
  const [held, setHeld] = useState(false);
  const paused = !seen || held;
  /** 下一条从哪里接着放；第一次收到时最新的是哪条，比它新的是刚刚才说的；歇到什么时候 */
  const turn = useRef({ key: 0, last: 0, first: 0, rest: 0 });

  const launch = useEffectEvent(() => {
    const box = band.current;
    if (!box || !replies.length) return;
    const now = turn.current;
    now.first ||= replies[replies.length - 1].id;
    const edge = box.getBoundingClientRect().right;
    const lane = Array.from({ length: LANES }, (_, index) => index).find((index) => Array.from(box.querySelectorAll(`[data-lane="${index}"]`)).every((item) => item.getBoundingClientRect().right + GAP + index * 46 < edge));
    if (lane === undefined) return;
    const flying = new Set(flights.map(({ reply }) => reply.id));
    const fresh = replies.find(({ id }) => id > now.first && !flying.has(id));
    let next = fresh ?? replies.find(({ id }) => id > now.last);
    if (!next) {
      if (!now.rest) now.rest = performance.now() + REST_MS;
      if (performance.now() < now.rest) return;
      next = replies[0];
    }
    if (flying.has(next.id)) return;
    now.rest = 0;
    if (fresh) now.first = fresh.id;
    else now.last = next.id;
    now.key += 1;
    const flight = { key: now.key, reply: next, lane, fresh: next === fresh };
    setFlights((all) => [...all, flight]);
  });

  useEffect(() => {
    if (paused || still) return;
    const timer = setInterval(() => launch(), LOOK_MS);
    return () => clearInterval(timer);
  }, [paused, still]);

  useEffect(() => {
    const watcher = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting));
    if (band.current) watcher.observe(band.current);
    return () => watcher.disconnect();
  }, []);

  const href = (reply: ShortReply) => `/post/${postId}?reply=${reply.id}`;
  return (
    <div className="unfold"><div className="overflow-hidden">
      <div ref={band} role="group" aria-label={w.band} onPointerMove={(event) => { if (event.pointerType === "mouse") setHeld((event.target as Element).closest("a") !== null); }} onPointerLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}
        className={cn("drift relative mx-1 mt-2 overflow-hidden sm:mx-2", still ? "h-12" : "h-[5.25rem]")}>
        {!replies.length && <p className="grid h-full place-items-center px-4 text-center text-sm text-muted">{w.waiting}</p>}
        {still
          ? <div className="flex h-full items-center gap-2 px-4">{replies.slice(-STILL_SHOWN).reverse().map((reply) => <Link key={reply.id} href={href(reply)} prefetch={false} className={cn(look(reply, me, false), "shrink-0")}>{reply.text}</Link>)}</div>
          : flights.map(({ key, reply, lane, fresh }) => <Drifting key={key} href={href(reply)} lane={lane} paused={paused} className={look(reply, me, fresh)} onGone={() => setFlights((all) => all.filter((flight) => flight.key !== key))} label={`${reply.text} (${t.thread.goSee})`}>{reply.text}</Drifting>)}
      </div>
    </div></div>
  );
}

function Drifting({ href, lane, paused, className, label, onGone, children }: { href: string; lane: number; paused: boolean; className: string; label: string; onGone: () => void; children: string }) {
  const item = useRef<HTMLAnchorElement>(null);
  const flight = useRef<Animation | null>(null);
  const gone = useEffectEvent(onGone);
  useEffect(() => {
    const element = item.current;
    const room = element?.parentElement?.clientWidth ?? 0;
    if (!element) return;
    const own = element.offsetWidth;
    // 每条快慢差一点，看起来是漂着的
    const speed = SPEED * (0.92 + ((own * 7) % 16) / 100);
    const animation = element.animate([{ transform: `translateX(${room}px)` }, { transform: `translateX(${-own}px)` }], { duration: ((room + own) / speed) * 1000, fill: "both" });
    animation.onfinish = () => gone();
    flight.current = animation;
    return () => animation.cancel();
  }, []);
  useEffect(() => { if (paused) flight.current?.pause(); else if (flight.current?.playState === "paused") flight.current.play(); }, [paused]);
  return <Link ref={item} href={href} prefetch={false} aria-label={label} data-lane={lane} style={{ top: `${lane * 2.4 + 0.3}rem`, transform: "translateX(200vw)" }} className={cn("absolute left-0", className)}>{children}</Link>;
}

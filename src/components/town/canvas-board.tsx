"use client";

import { Eraser, Maximize, Minus, Plus, WifiOff } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/ui/avatar";
import { AuthorLink } from "@/components/ui/author-link";
import { buttonStyles } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Rolling } from "@/components/ui/rolling";
import { useActionError } from "@/components/use-action-error";
import { useIntent } from "@/components/use-intent";
import { useLive } from "@/components/use-live";
import { useSubmit } from "@/components/use-submit";
import { paint, wipeCanvas } from "@/lib/actions/town";
import { displayName } from "@/lib/api/types";
import { attempt } from "@/lib/attempt";
import { useLang } from "@/lib/i18n/client";
import { townWords } from "@/lib/i18n/features/town";
import { rememberIntent, takeDetail } from "@/lib/intent";
import { calm, play } from "@/lib/motion";
import { middle } from "@/lib/source";
import { COMFORT, Easel, type Spot } from "@/lib/town/easel";
import { between, PALETTE, SIDE, unpack, WAIT_SECONDS, type Rect } from "@/lib/town/pixels";
import type { CanvasNow, PixelMark } from "@/lib/town/types";
import { cn, floorCount, timeAgo } from "@/lib/utils";
import { useAwake } from "./use-awake";

/** 登录前选好的那一格，登录后接着画 */
const INTENT = "town-paint";
/** 手指动了这么一点点，还算点 */
const SLACK = 7;

type Props = {
  canvas: CanvasNow;
  /** 还要等几秒 */ wait: number;
  loginHref: string | null; mayPaint: boolean; mayWipe: boolean;
  /** 标题和一句说明 */ children: ReactNode; /** 往月画完的画 */ gallery?: ReactNode;
};
type Choice = Spot & { colour: number };
/** 画过一笔，要歇这么多秒。round 是第几次歇 */
type Rest = { seconds: number; round: number };
type Known = { mark: PixelMark | null; /** 什么时候问到的 */ asked: number; /** 后来又有人画过，要重新问。问到以前先显示原来的，不闪一下空白 */ stale?: boolean };

/** 大家的画布：点一格，看见是谁画的；再点一种颜色，那一滴就飞过去落下。 */
export function CanvasBoard({ canvas, wait, loginHref, mayPaint, mayWipe, children, gallery }: Props) {
  const lang = useLang();
  const w = townWords[lang];
  const router = useRouter();
  const showError = useActionError();

  const section = useRef<HTMLElement>(null);
  const board = useRef<HTMLCanvasElement>(null);
  const palette = useRef<HTMLDivElement>(null);
  const easel = useRef<Easel>(null);
  /** 手里这一张是哪个月的、第几版 */
  const held = useRef({ id: canvas.id, version: canvas.version });
  const [painted, setPainted] = useState(canvas.painted);
  const [zoomed, setZoomed] = useState(false);
  const [spot, setSpot] = useState<Spot | null>(null);
  const [last, setLast] = useState(10);
  const [rest, setRest] = useState<Rest | null>(wait > 0 ? { seconds: wait, round: 0 } : null);
  const takeRest = (seconds: number) => setRest((before) => ({ seconds, round: (before?.round ?? 0) + 1 }));
  const [wiping, setWiping] = useState(false);
  const [doomed, setDoomed] = useState<Rect | null>(null);
  const [marks, setMarks] = useState<ReadonlyMap<number, Known>>(new Map());
  const [busy, submit] = useSubmit();

  useLayoutEffect(() => {
    const element = board.current;
    if (!element) return;
    const stand = new Easel(element, unpack(canvas.pixels), setZoomed);
    easel.current = stand;
    const fit = new ResizeObserver(([entry]) => stand.resize(entry.contentRect.width));
    fit.observe(element);
    return () => { fit.disconnect(); stand.stop(); easel.current = null; };
    // 只在打开时摆一次，之后的变化都从推送里来
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // 在原地登录以后，才知道自己还要等几秒
  const [waitSeen, setWaitSeen] = useState(wait);
  if (waitSeen !== wait) { setWaitSeen(wait); if (wait > 0) takeRest(wait); }

  const forget = (at: number) => setMarks((marks) => {
    const known = marks.get(at);
    return known ? new Map(marks).set(at, { ...known, stale: true }) : marks;
  });
  const near = useAwake(section);
  const lost = useLive({
    enabled: near,
    address: () => `/town/live?canvas=${held.current.id}&version=${held.current.version}`,
    on: {
      sync: (now: Pick<CanvasNow, "id" | "version" | "painted" | "pixels"> | null) => {
        if (!now) return;
        easel.current?.load(unpack(now.pixels));
        setPainted(now.painted);
        setMarks(new Map());
        if (now.id !== held.current.id) { toast(w.newMonth); router.refresh(); }
        held.current = { id: now.id, version: now.version };
      },
      painted: ([x, y, colour]: [number, number, number]) => {
        // 自己画的那一格已经在上面了，不用再落一次
        if (easel.current?.colourAt({ x, y }) !== colour) easel.current?.set(x, y, colour);
        held.current.version = -1;
        setPainted((count) => count + 1);
        forget(y * SIDE + x);
      },
      wiped: (rect: Rect) => {
        easel.current?.wipe(rect);
        held.current.version = -1;
        setMarks(new Map());
      },
    },
  });

  const choose = (next: Spot | null, least = 0) => {
    easel.current?.choose(next);
    if (next) easel.current?.reveal(next, least);
    setSpot(next);
  };
  const preview = (colour: number | null) => { if (easel.current) { easel.current.preview = colour; easel.current.draw(); } };

  /** 那一滴从调色盘飞过去。落下以后才算画上。 */
  const fly = async (from: Element | null, to: Choice) => {
    const [stand, canvas] = [easel.current, board.current?.getBoundingClientRect()];
    if (!stand || !canvas) return;
    if (from && !calm()) {
      const [a, b] = [middle(from), stand.middleOf(to)];
      const [dx, dy] = [canvas.left + b.x - a.x, canvas.top + b.y - a.y];
      const drop = document.createElement("i");
      drop.className = "canvas-drop";
      drop.style.cssText = `left:${a.x}px;top:${a.y}px;background:${PALETTE[to.colour]}`;
      document.body.append(drop);
      const lift = Math.max(46, Math.abs(dx) * 0.22);
      await play(drop, [
        { translate: "0 0", scale: "1.2" },
        { translate: `${dx * 0.5}px ${dy * 0.5 - lift}px`, scale: "0.86 1.2", offset: 0.5 },
        { translate: `${dx}px ${dy}px`, scale: "0.5" },
      ], { duration: 460, easing: "cubic-bezier(0.45, 0.05, 0.6, 1)" })?.finished.catch(() => {});
      drop.remove();
    }
    stand.set(to.x, to.y, to.colour);
  };

  const put = (to: Choice, from: Element | null) => submit(async () => {
    const before = easel.current?.colourAt(to) ?? 0;
    const [result] = await Promise.all([attempt(paint(to.x, to.y, to.colour)), fly(from, to)]);
    if (result.ok) {
      takeRest(result.data);
      forget(to.y * SIDE + to.x);
      return;
    }
    if (easel.current?.colourAt(to) === to.colour) easel.current.set(to.x, to.y, before, false);
    if (result.detail?.seconds) takeRest(result.detail.seconds);
    showError(result, () => put(to, from));
  }, () => { setLast(to.colour); preview(null); });

  const nudge = (selector: string) => play(section.current?.querySelector(selector), [{ translate: "0" }, { translate: "-7px" }, { translate: "6px" }, { translate: "-3px" }, { translate: "0" }], { duration: 380 });
  const dip = (colour: number, from: Element | null) => {
    if (rest) return void nudge("[data-refill]");
    if (!spot) return void nudge("[data-aim]");
    put({ ...spot, colour }, from);
  };
  useIntent(INTENT, !loginHref && mayPaint, () => {
    const saved = takeDetail(INTENT) as Choice | null;
    if (!saved || ![saved.x, saved.y].every((at) => Number.isInteger(at) && at >= 0 && at < SIDE) || !PALETTE[saved.colour]) return;
    section.current?.scrollIntoView({ block: "nearest", behavior: calm() ? "instant" : "smooth" });
    choose({ x: saved.x, y: saved.y }, COMFORT);
    put(saved, palette.current?.children[saved.colour] ?? null);
  });

  // —— 手指、鼠标、滚轮、键盘 ——
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef({ travelled: 0, start: null as Spot | null, eager: false });
  const place = (event: { clientX: number; clientY: number }) => { const box = board.current!.getBoundingClientRect(); return { x: event.clientX - box.left, y: event.clientY - box.top }; };
  const onPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0) return;
    const at = place(event);
    if (!fingers.current.size) gesture.current = { travelled: 0, start: easel.current!.spotAt(at.x, at.y), eager: true };
    fingers.current.set(event.pointerId, at);
    if (wiping || event.pointerType === "mouse" || zoomed) event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const stand = easel.current!, at = place(event), before = fingers.current.get(event.pointerId);
    if (!before) {
      if (event.pointerType !== "mouse") return;
      stand.hover = stand.spotAt(at.x, at.y);
      return stand.draw();
    }
    const other = [...fingers.current].find(([id]) => id !== event.pointerId)?.[1];
    fingers.current.set(event.pointerId, at);
    gesture.current.travelled += Math.hypot(at.x - before.x, at.y - before.y);
    if (other) {
      // 两根手指：张开就放大，一起动就挪
      const [was, is] = [before, at].map((finger) => Math.hypot(finger.x - other.x, finger.y - other.y));
      stand.zoom(is / Math.max(1, was), (at.x + other.x) / 2, (at.y + other.y) / 2);
      stand.pan((at.x - before.x) / 2, (at.y - before.y) / 2);
      gesture.current.travelled = SLACK + 1;
    } else if (wiping) {
      stand.rect = between(gesture.current.start!, stand.spotAt(at.x, at.y));
      stand.draw();
    } else if (gesture.current.travelled > SLACK && stand.zoomed) {
      stand.hover = null;
      stand.pan(at.x - before.x, at.y - before.y);
    }
  };
  const onPointerUp = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!fingers.current.delete(event.pointerId) || fingers.current.size) return;
    const stand = easel.current!, at = place(event);
    if (wiping) { setDoomed(stand.rect ?? between(gesture.current.start!, gesture.current.start!)); return; }
    if (gesture.current.travelled > SLACK) return;
    // 格子太小时先凑近，点到的那一格留在正中间
    choose(stand.spotAt(at.x, at.y), event.pointerType === "mouse" ? COMFORT * 0.7 : COMFORT);
  };
  const onPointerCancel = (event: PointerEvent) => { fingers.current.delete(event.pointerId); };
  const onPointerLeave = () => { gesture.current.eager = false; if (easel.current) { easel.current.hover = null; easel.current.draw(); } };
  // 点过画布以后滚轮才放大，不然滚页面时会被它拦住
  const onWheel = useEffectEvent((event: WheelEvent) => {
    if (!event.ctrlKey && !gesture.current.eager) return;
    event.preventDefault();
    const at = place(event);
    easel.current?.zoom(Math.exp(-event.deltaY * (event.ctrlKey ? 0.012 : 0.0035)), at.x, at.y);
  });
  useEffect(() => {
    const element = board.current;
    const turn = (event: WheelEvent) => onWheel(event);
    element?.addEventListener("wheel", turn, { passive: false });
    return () => element?.removeEventListener("wheel", turn);
  }, []);
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    const from = spot ?? { x: SIDE / 2, y: SIDE / 2 }, far = event.shiftKey ? 8 : 1;
    if (way) choose({ x: Math.min(SIDE - 1, Math.max(0, from.x + (spot ? way[0] * far : 0))), y: Math.min(SIDE - 1, Math.max(0, from.y + (spot ? way[1] * far : 0))) }, COMFORT);
    else if ((event.key === "Enter" || event.key === " ") && !loginHref) dip(last, palette.current?.children[last] ?? null);
    else if (event.key === "+" || event.key === "=") easel.current?.zoom(1.6, undefined, undefined, true);
    else if (event.key === "-") easel.current?.zoom(1 / 1.6, undefined, undefined, true);
    else if (event.key === "Escape" && (spot || wiping)) { choose(null); setWiping(false); }
    else return;
    event.preventDefault();
  };

  // 停在一格上，看看是谁画的
  const at = spot && spot.y * SIDE + spot.x;
  const known = at === null ? undefined : marks.get(at);
  const missing = at !== null && (!known || known.stale === true);
  useEffect(() => {
    if (!missing || !spot) return;
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      const mark = await fetch(`/town/pixel?x=${spot.x}&y=${spot.y}`, { signal: stop.signal }).then((answer) => (answer.ok ? (answer.json() as Promise<PixelMark | null>) : null), () => undefined);
      const asked = Date.now();
      if (mark !== undefined && !stop.signal.aborted) setMarks((marks) => new Map(marks).set(spot.y * SIDE + spot.x, { mark, asked }));
    }, 180);
    return () => { clearTimeout(timer); stop.abort(); };
  }, [missing, spot]);

  const erase = () => submit(async () => {
    const result = await attempt(wipeCanvas(doomed!));
    if (!result.ok) return showError(result);
    toast.success(w.wiped);
    stopWiping();
  });
  const stopWiping = () => { setDoomed(null); setWiping(false); if (easel.current) { easel.current.rect = null; easel.current.draw(); } };

  const disabled = !loginHref && !mayPaint;
  return (
    <section ref={section} aria-labelledby="canvas-title" className="canvas-section panel">
      <header className="canvas-head">{children}<p className="text-sm text-muted tabular-nums"><Rolling value={painted}>{w.painted(floorCount(painted, lang))}</Rolling></p></header>
      <div className="canvas-frame">
        <canvas ref={board} tabIndex={0} role="application" aria-label={w.board} data-zoomed={zoomed || undefined} data-wiping={wiping || undefined} className="canvas-paper"
          onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerCancel} onPointerLeave={onPointerLeave} onKeyDown={onKeyDown} />
        {lost && <p role="status" className="canvas-lost rounded-drop"><WifiOff className="size-4" aria-hidden />{w.offline}</p>}
      </div>
      <div className="canvas-side">
        <div className="canvas-row">
          <div data-aim className="canvas-aim rounded-stream" aria-live="polite">{wiping ? <p>{w.wipeHint}</p> : !spot ? <p>{w.aim}</p> : <Painter known={known} />}</div>
          {zoomed && <Tool label={w.whole} onClick={() => easel.current?.whole()} shape="1"><Maximize className="size-4.5" /></Tool>}
          {zoomed && <Tool label={w.zoomOut} onClick={() => easel.current?.zoom(1 / 1.8, undefined, undefined, true)} shape="2"><Minus className="size-5" /></Tool>}
          <Tool label={w.zoomIn} onClick={() => easel.current?.zoom(1.8, undefined, undefined, true)}><Plus className="size-5" /></Tool>
        </div>
        <div ref={palette} role="group" aria-label={w.colours} className={cn("canvas-colours", disabled && "opacity-40")} onPointerLeave={() => preview(null)}>
          {PALETTE.map((colour, i) => {
            const shared = {
              className: "canvas-colour pebble", "data-shape": String(i % 3), "aria-label": w.paintIt(w.colour[i]), title: w.colour[i], style: { "--ink-drop": colour } as CSSProperties,
              onPointerEnter: (event: PointerEvent) => { if (event.pointerType === "mouse" && spot && !rest) preview(i); }, onFocus: () => { if (spot && !rest) preview(i); }, onBlur: () => preview(null),
            };
            return loginHref && spot
              ? <Link key={colour} {...shared} href={loginHref} data-ask="paint" data-intent={INTENT} data-detail={JSON.stringify({ ...spot, colour: i })} onClick={() => rememberIntent(INTENT)}><Dip /></Link>
              : <button key={colour} type="button" {...shared} aria-disabled={busy || !!rest || !spot || disabled || undefined} onClick={(event) => { if (!disabled) dip(i, event.currentTarget); }}><Dip key={rest?.round} rest={rest} order={i} /></button>;
          })}
        </div>
        <Refill key={rest?.round} rest={rest} onReady={() => setRest(null)} idle={loginHref ? w.login : spot ? w.ready : ""} />
        {mayWipe && <button type="button" aria-pressed={wiping} onClick={() => (wiping ? stopWiping() : (choose(null), setWiping(true)))} className={buttonStyles({ variant: wiping ? "danger" : "outline", size: "sm", className: "mt-3 self-start" })}><Eraser className="size-4" aria-hidden />{wiping ? w.cancel : w.wipe}</button>}
        {gallery}
      </div>
      {mayWipe && <ConfirmDialog open={doomed !== null} onOpenChange={(open) => { if (!open) stopWiping(); }} icon={Eraser} title={w.wipeTitle} body={doomed ? w.wipeBody(doomed.width, doomed.height) : ""} action={w.wipeAction} pending={busy} onConfirm={erase} />}
    </section>
  );
}

const Tool = ({ label, onClick, shape = "0", children }: { label: string; onClick: () => void; shape?: string; children: ReactNode }) => (
  <button type="button" onClick={onClick} aria-label={label} title={label} data-shape={shape} className="canvas-tool pebble">{children}</button>
);

/** 调色盘里的一滴。画过以后是干的，一分钟里慢慢涨满。 */
const Dip = ({ rest = null, order = 0 }: { rest?: Rest | null; order?: number }) => (
  <i aria-hidden data-filling={rest ? "" : undefined} style={rest ? { animationDelay: `${rest.seconds - WAIT_SECONDS}s`, animationDuration: `${WAIT_SECONDS}s` } : { animationDelay: `${order * 22}ms` }} />
);

/** 还要等几秒。到了就说一声。 */
function Refill({ rest, onReady, idle }: { rest: Rest | null; onReady: () => void; idle: string }) {
  const w = townWords[useLang()];
  const seconds = rest?.seconds ?? 0;
  const [left, setLeft] = useState(seconds);
  const ready = useEffectEvent(onReady);
  useEffect(() => {
    if (!seconds) return;
    // 按钟算，不数次数：标签页在后台时计时会变慢
    const until = Date.now() + seconds * 1000;
    const timer = setInterval(() => {
      const now = Math.ceil((until - Date.now()) / 1000);
      if (now > 0) setLeft(now);
      else ready();
    }, 250);
    return () => clearInterval(timer);
  }, [seconds]);
  return <p data-refill className="canvas-refill">{rest ? <span className="text-muted tabular-nums">{w.wait(left)}</span> : <span role="status">{idle}</span>}</p>;
}

/** 这一格是谁画的。undefined 是还不知道。 */
function Painter({ known }: { known: Known | undefined }) {
  const lang = useLang();
  const w = townWords[lang];
  if (!known) return <p className="canvas-late text-muted">{w.finding}</p>;
  const { mark, asked } = known;
  if (mark === null) return <p>{w.blank}</p>;
  const name = displayName(mark.user, w.gone);
  return (
    <p className="settle-in flex min-w-0 items-center gap-2">
      <Avatar src={mark.user?.headerUrl ?? null} name={name} className="size-7" />
      <AuthorLink user={mark.user} name={name} className="font-semibold" />
      <span className="shrink-0 text-muted">{timeAgo(mark.createTime, lang, asked)}</span>
    </p>
  );
}

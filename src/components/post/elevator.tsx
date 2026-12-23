"use client";

import { ChevronDown, ChevronUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { Popover } from "radix-ui";
import { useEffect, useRef, useState, useTransition, type FormEvent, type MouseEvent, type RefObject } from "react";
import { Input } from "@/components/ui/field";
import { Flow } from "@/components/ui/flow";
import { Level } from "@/components/ui/liquid";
import { floorHref, type Building } from "@/lib/floors";
import { useGoing } from "@/lib/going";
import { useDictionary } from "@/lib/i18n/client";
import { rememberFloor } from "@/lib/reading";
import { cn } from "@/lib/utils";

/**
 * 只在当前这一页里找楼层。Next 会把刚离开的页面隐藏在后台，
 * 另一个帖子也有 #f-1，用 document.getElementById 会找错。
 */
const findFloor = (root: HTMLElement | null, number: number) =>
  root?.closest("[data-columns]")?.querySelector<HTMLElement>(`#f-${number}`) ?? null;

/** 刚按过电梯：要去的楼层、滚动大概什么时候结束、是不是还在等新的一页。 */
type Ride = { number: number; until: number; turning: boolean };
const RIDE_MS = 1200;

/** 记录屏幕上正看到这一页的第几个楼层：最后一个越过“视线”的。 */
function useCurrentStop(stops: number[], root: RefObject<HTMLElement | null>) {
  const [current, setCurrent] = useState(0);
  const ride = useRef<Ride | null>(null);
  const key = stops.join();
  useEffect(() => {
    const numbers = key.split(",").map(Number);
    let frame = 0;
    const measure = () => {
      frame = 0;
      // 页底的几层滚不到顶部，按位置算会一直停在最后一层。按过电梯后以按的为准，直到再次滚动。
      const riding = ride.current ? numbers.indexOf(ride.current.number) : -1;
      if (riding >= 0) return setCurrent(riding);
      const view = window.innerHeight;
      const remaining = document.documentElement.scrollHeight - view - window.scrollY;
      // 快到页底时最后几层滚不到顶部，所以把视线逐渐移到屏幕下方。
      const nearEnd = Math.max(0, view * 0.7 - remaining) * Math.min(1, window.scrollY / (view * 0.3));
      const line = view * 0.22 + nearEnd;
      let next = 0;
      numbers.forEach((number, index) => {
        const element = findFloor(root.current, number);
        if (element && element.getBoundingClientRect().top <= line) next = index;
      });
      setCurrent(next);
    };
    const schedule = () => { frame ||= requestAnimationFrame(measure); };
    const onScroll = () => {
      if (ride.current && !ride.current.turning && performance.now() > ride.current.until) ride.current = null;
      schedule();
    };
    const arrive = (number: number) => {
      ride.current = { number, until: performance.now() + RIDE_MS, turning: false };
      findFloor(root.current, number)?.scrollIntoView({ behavior: "instant" });
    };
    // 楼层是流式到达的，浏览器处理网址里的 #f-12 时它可能还不存在，这里补滚一次。
    const target = Number(/^#f-(\d+)$/.exec(window.location.hash)?.[1] ?? 0);
    if (ride.current?.turning && numbers.includes(ride.current.number)) arrive(ride.current.number);
    else if (window.scrollY === 0 && numbers.indexOf(target) > 0) arrive(target);
    schedule();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", schedule);
    };
  }, [key, root]);
  const startRide = (number: number, turning: boolean) => { ride.current = { number, until: performance.now() + RIDE_MS, turning }; };
  return [Math.min(current, stops.length - 1), startRide] as const;
}

type Props = {
  building: Building;
  /** 这一页有哪些楼层，按显示顺序；0 是主楼 */
  stops: number[];
  /** 上一页的最后一层、下一页的第一层 */
  before: number | null;
  after: number | null;
  /** aside：宽屏的右侧栏；dock：窄屏时在回复框旁边，点开再选 */
  place: "aside" | "dock";
};

/** 电梯：上下楼会自动翻页，也能直接去某一层。 */
export function Elevator({ building, stops, before, after, place }: Props) {
  const t = useDictionary();
  const router = useRouter();
  const root = useRef<HTMLDivElement>(null);
  const [current, startRide] = useCurrentStop(stops, root);
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  useGoing(pending);
  const { total } = building;
  // 倒着看时，看到的是最后几层，不能算看过前面的
  const seen = building.ascending ? stops[current] : 0;
  useEffect(() => { if (seen > 0) rememberFloor(building.postId, seen); }, [building.postId, seen]);
  /** 鼠标或手指碰到时先取好那一页，见 ReadyLink。 */
  const prepare = (number: number | null) => { if (number !== null && !stops.includes(number)) router.prefetch(floorHref(building, number), { kind: "full" }); };
  const label = (number: number) => (number === 0 ? t.thread.ground : `${number}F`);

  const go = (number: number) => {
    setOpen(false);
    const floor = findFloor(root.current, number);
    startRide(number, !floor);
    if (!floor) return startTransition(() => router.push(floorHref(building, number)));
    floor.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    window.dispatchEvent(new Event("scroll")); // 已经在屏幕上、不需要滚动时，也要更新显示的楼层
    history.replaceState(history.state, "", `#f-${number}`);
  };
  const stopLink = (number: number) => ({ href: floorHref(building, number), "aria-label": t.thread.goto(label(number)) });
  const onStopClick = (event: MouseEvent, number: number) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    go(number);
  };
  const jump = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const input = event.currentTarget.elements.namedItem("floor") as HTMLInputElement;
    const wanted = Number.parseInt(input.value.normalize("NFKC"), 10);
    input.value = "";
    if (Number.isNaN(wanted)) input.focus();
    else go(Math.min(Math.max(wanted, 0), total));
  };

  const up = current > 0 ? stops[current - 1] : before;
  const down = current < stops.length - 1 ? stops[current + 1] : after;
  const arrow = (name: string, target: number | null, Icon: typeof ChevronUp) => (
    <button type="button" aria-label={name} title={name} disabled={target === null} onPointerEnter={() => prepare(target)} onClick={() => target !== null && go(target)}
      className="grid size-11 place-items-center pebble bg-raised transition-colors hover:bg-rule disabled:opacity-35 disabled:hover:bg-raised">
      <Icon className="size-5" strokeWidth={2.5} aria-hidden />
    </button>
  );
  const shortcut = "grid h-10 place-items-center rounded-drop bg-raised px-2 text-sm font-semibold whitespace-nowrap transition-colors hover:bg-rule";

  const water = <Level value={stops[current] / total} color="color-mix(in srgb, var(--signal) var(--flood), var(--raised))" className="-z-1" />;

  const panel = (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        {arrow(t.thread.up, up, ChevronUp)}
        {/* 水位就是看到了第几层 */}
        <p className={cn("pebble relative isolate grid h-20 w-28 place-content-center overflow-hidden bg-raised text-center transition-opacity", pending && "opacity-60")}>
          {water}
          <span className="block font-display text-[1.75rem] leading-none font-bold tabular-nums">{label(stops[current])}</span>
          <span className="mt-1 block text-[13px] text-ink/75">{t.thread.total(total)}</span>
        </p>
        {arrow(t.thread.down, down, ChevronDown)}
      </div>
      <Flow id={`floors-${place}`} color="color-mix(in srgb, var(--signal) 45%, var(--surface))">
      <ol className="grid grid-cols-5 gap-1.5">
        {stops.map((number, index) => number > 0 && (
          <li key={number}>
            <a {...stopLink(number)} onClick={(event) => onStopClick(event, number)} aria-current={index === current ? "location" : undefined}
              className={cn("grid h-10 place-items-center rounded-drop font-display leading-none font-semibold tabular-nums transition-colors hover:bg-raised", number > 9999 && "text-sm",
                index === current && "tint-signal font-bold")}>
              {number}
            </a>
          </li>
        ))}
      </ol>
      </Flow>
      <div className="grid grid-cols-2 gap-2">
        <a {...stopLink(0)} onPointerEnter={() => prepare(0)} onClick={(event) => onStopClick(event, 0)} className={shortcut}>{t.thread.ground}</a>
        <a {...stopLink(total)} onPointerEnter={() => prepare(total)} onClick={(event) => onStopClick(event, total)} className={shortcut}>{t.thread.latest(total)}</a>
      </div>
      {total > stops.length && (
        <form onSubmit={jump} className="flex gap-2">
          {!building.ascending && <input type="hidden" name="order" value="desc" />}
          <Input name="floor" inputMode="numeric" autoComplete="off" enterKeyHint="go" maxLength={9} aria-label={t.thread.jump} placeholder={t.thread.jump}
            className="h-11 flex-1" inputClassName="px-4 placeholder:text-sm" />
          <button type="submit" className="h-11 shrink-0 rounded-drop bg-raised px-5 text-sm font-semibold transition-colors hover:bg-rule">{t.thread.jumpGo}</button>
        </form>
      )}
    </div>
  );

  if (place === "aside") return <div ref={root} className="max-lg:hidden"><nav aria-label={t.thread.elevator} aria-busy={pending} className="panel p-4">{panel}</nav></div>;
  return (
    <div ref={root} className="lg:hidden">
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger aria-label={t.thread.pick(label(stops[current]))} className={cn("pebble relative isolate flex h-12 min-w-15 flex-col items-center justify-center overflow-hidden bg-raised px-3 transition-opacity", pending && "opacity-60")}>
          {water}
          <span className="font-display leading-none font-extrabold whitespace-nowrap tabular-nums">{label(stops[current])}</span>
          <span className="mt-0.5 text-[11px] leading-none text-muted tabular-nums">/ {total}</span>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content side="top" align="end" sideOffset={14} collisionPadding={12} aria-label={t.thread.elevator} onOpenAutoFocus={(event) => event.preventDefault()}
            className="panel sheet z-30 w-72 p-4 shadow-lift ring-1 ring-rule lg:hidden">
            {panel}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}

"use client";

import { ChevronLeft, ChevronRight, CloudFog, CloudRain, Sparkles, Sun, Wind } from "lucide-react";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { HereCard } from "@/components/ui/here-card";
import { ReadyLink } from "@/components/ui/ready-link";
import { townWords } from "@/lib/i18n/features/town";
import { useLang } from "@/lib/i18n/client";
import { calm, play } from "@/lib/motion";
import { middle, type Source } from "@/lib/source";
import { blob, draw, HEADROOM, seeded } from "@/lib/town/art";
import { ground, lay, LOT, type City as Plan, type Plot } from "@/lib/town/city";
import type { Town } from "@/lib/town/types";
import { boardColor, compactNumber } from "@/lib/utils";
import { DistrictCard, DistrictTitle } from "./district-card";
import { Sky } from "./sky";
import { useAwake } from "./use-awake";
import { useHour } from "./use-hour";
import { useWalk } from "./use-walk";
import { WeatherEffects } from "./weather-effects";
import "./art.css";
import "./town.css";

export const WEATHER_ICONS = { METEOR: Sparkles, RAIN: CloudRain, FOG: CloudFog, SUNNY: Sun, BREEZE: Wind };

/** 小镇的高度，和 town.css 里的一致 */
const HEIGHT = 460;
/** 电脑上最宽能显示这么多。镇子比这还小时，两边也要有地 */
const LEAST = 1180;
/** 远山走得比房子慢，看起来就远 */
const FAR = 0.1;
/** 上次逛到了哪里。进板块看完再回来，还站在那栋房子跟前 */
let stood: number | null = null;

const place = (plan: Plan): Plan => {
  if (plan.width >= LEAST) return plan;
  const shift = (LEAST - plan.width) / 2;
  return { plots: plan.plots.map((plot) => ({ ...plot, x: plot.x + shift })), end: plan.end + shift, width: LEAST };
};

/** 从上往下讲：天气为什么是这样，镇子长成了什么样；点一片街区看看它，再走进去。 */
export function City({ town, now }: { town: Town; now: number }) {
  const lang = useLang();
  const w = townWords[lang];
  const plan = useMemo(() => place(lay(town.districts, now)), [town.districts, now]);
  const walkOrder = useMemo(() => [...plan.plots].sort((a, b) => a.x + a.width / 2 - b.x - b.width / 2), [plan]);
  const scene = useRef<HTMLElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const ridge = useRef<SVGSVGElement>(null);
  const hour = useHour();
  const awake = useAwake(scene);
  const walk = useWalk(scroller);

  const from = useRef<Source>({ x: 0, y: 0, element: null });
  const [shown, setShown] = useState<Plot | null>(null);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const visit = useCallback((plot: Plot, event: MouseEvent<HTMLElement>) => {
    from.current = { ...middle(event.currentTarget), element: event.currentTarget };
    // 被点到的房子先蹲一下再跳起来，卡片就从它那里长出来
    play(event.currentTarget.querySelector("svg"), [{ scale: "1" }, { scale: "1.08 0.9", offset: 0.25 }, { scale: "0.97 1.06", offset: 0.55 }, { scale: "1" }], { duration: 520, easing: "ease-out" });
    setShown(plot);
    setOpen(true);
  }, []);

  /** 房子和空地从哪里到哪里，再往两边就只有草了 */
  const [first, last] = [walkOrder[0]?.x ?? 0, plan.end + LOT];
  // 一打开就站在镇子跟前。整座镇子一眼看得完时，让它在正中间
  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const scale = scaleOf(element);
    const spare = element.clientWidth - (last - first) * scale;
    element.scrollLeft = stood ?? first * scale - (spare > 0 ? spare / 2 : 70 * scale);
  }, [first, last]);

  /** 哪一边还有没看到的 */
  const [ends, setEnds] = useState({ left: false, right: false });
  useEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const look = () => {
      const { scrollLeft, clientWidth, scrollWidth } = element;
      if (!clientWidth) return;
      stood = scrollLeft;
      if (ridge.current) ridge.current.style.translate = `${-Math.min(scrollLeft * FAR, 900)}px 0`;
      const scale = scaleOf(element);
      const next = { left: scrollLeft > 8 && first * scale < scrollLeft - 8, right: scrollLeft + clientWidth < scrollWidth - 8 && last * scale > scrollLeft + clientWidth + 8 };
      setEnds((ends) => (ends.left === next.left && ends.right === next.right ? ends : next));
    };
    look();
    element.addEventListener("scroll", look, { passive: true });
    const resized = new ResizeObserver(look);
    resized.observe(element);
    return () => { element.removeEventListener("scroll", look); resized.disconnect(); };
  }, [first, last]);
  const stroll = (way: 1 | -1) => scroller.current?.scrollBy({ left: way * scroller.current.clientWidth * 0.75, behavior: calm() ? "instant" : "smooth" });

  // 整座镇子只占一个 Tab：进来以后用方向键一片一片走
  const [stop, setStop] = useState(0);
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const next = { ArrowRight: stop + 1, ArrowLeft: stop - 1, Home: 0, End: walkOrder.length - 1 }[event.key];
    if (next === undefined || !walkOrder[next]) return;
    event.preventDefault();
    setStop(next);
    const button = event.currentTarget.querySelector<HTMLElement>(`[data-plot="${walkOrder[next].district.id}"]`);
    button?.focus({ preventScroll: true });
    button?.scrollIntoView({ inline: "center", block: "nearest", behavior: calm() ? "instant" : "smooth" });
  };

  const { weather } = town;
  const Icon = WEATHER_ICONS[weather.sky];
  return (
    <section ref={scene} aria-labelledby="town-title" data-sky={weather.sky} data-awake={awake || undefined} className="town">
      <Sky ridge={ridge} />
      <div ref={scroller} {...walk} className="town-scroll no-scrollbar">
        <div className="town-world" style={{ width: plan.width }}>
          <Ground width={plan.width} />
          <ul aria-label={w.map} onKeyDown={onKeyDown}>
            {walkOrder.map((plot, i) => <House key={plot.district.id} plot={plot} label={w.district(plot.district.name, w.talk(compactNumber(plot.district.posts, lang), compactNumber(plot.district.replies, lang)), plot.district.today, w.looks[plot.look])} tabIndex={i === stop ? 0 : -1} onVisit={visit} />)}
          </ul>
          <span aria-hidden className="town-boat"><svg viewBox="0 0 46 40"><path fill="#ffd02b" d="M22 3Q35 13 34 25 28 27 22 26Z" /><path fill="#fffaf0" d="M19 8Q9 15 9 24 14 26 19 26Z" /><path className="k" d="M20.5 2V29" /><path fill="#d93636" d="M4 28Q23 32 42 27 39 38 23 38 8 38 4 28Z" /></svg></span>
          <ReadyLink href="/proposals" className="town-lot group" style={{ left: plan.end, bottom: ground(plan.end + 70, "front") - 12 }}>
            <EmptyLot />
            <span className="town-name rounded-drop">{w.lot}</span>
          </ReadyLink>
        </div>
      </div>
      <WeatherEffects sky={weather.sky} hour={hour} awake={awake} />
      <div className="town-story">
        <h1 id="town-title">{w.town}</h1>
        <p className="town-air"><Icon className="size-5 shrink-0" aria-hidden /><span><strong>{w.sky[weather.sky]}</strong><span aria-hidden> · </span>{w.why[weather.why](weather.count)}</span></p>
        {weather.post ? <ReadyLink href={`/post/${weather.post.id}`} className="town-hot rounded-drop"><span>{w.busiest(weather.post.title)}</span><ChevronRight className="size-4 shrink-0" aria-hidden /></ReadyLink>
          : weather.sky === "FOG" && <ReadyLink href="/new" className="town-hot rounded-drop"><span>{w.speak}</span><ChevronRight className="size-4 shrink-0" aria-hidden /></ReadyLink>}
      </div>
      <button type="button" aria-hidden tabIndex={-1} onClick={() => stroll(-1)} data-on={ends.left || undefined} className="town-step pebble left-3"><ChevronLeft className="size-6" /></button>
      <button type="button" aria-hidden tabIndex={-1} onClick={() => stroll(1)} data-on={ends.right || undefined} className="town-step pebble right-3" data-shape="2"><ChevronRight className="size-6" /></button>
      <HereCard open={open} onClose={close} from={from} title={shown?.district.name ?? ""} header={shown && <DistrictTitle plot={shown} />}>
        {shown && <DistrictCard plot={shown} now={now} />}
      </HereCard>
    </section>
  );
}

/** 手机上整座镇子缩小一点 */
const scaleOf = (element: HTMLElement) => Number.parseFloat(getComputedStyle(element).getPropertyValue("--shrink")) || 1;

const House = memo(function House({ plot, label, tabIndex, onVisit }: { plot: Plot; label: string; tabIndex: number; onVisit: (plot: Plot, event: MouseEvent<HTMLElement>) => void }) {
  const { district, x, width, height, row, look, building } = plot;
  const art = useMemo(() => ({ __html: draw(plot) }), [plot]);
  return (
    <li className="contents">
      <button type="button" data-plot={district.id} data-row={row} data-look={look} data-building={building || undefined} tabIndex={tabIndex} aria-label={label} onClick={(event) => onVisit(plot, event)}
        className="town-house" style={{ left: x, bottom: ground(x + width / 2, row) - 8, width, height: height + HEADROOM, "--c": boardColor(district.id) } as React.CSSProperties}>
        <svg aria-hidden viewBox={`0 0 ${width} ${height + HEADROOM}`} dangerouslySetInnerHTML={art} />
        <span className="town-name rounded-drop">{district.name}</span>
      </button>
    </li>
  );
});

/** 地：后面的坡、前面的坡、最前面的水 */
const Ground = memo(function Ground({ width }: { width: number }) {
  const rnd = seeded(width);
  const hill = (row: Plot["row"]) => {
    let d = `M0 ${HEIGHT}V${HEIGHT - ground(0, row)}`;
    for (let x = 0; x < width; x += 30) d += `Q${x + 15} ${(HEIGHT - ground(x + 15, row)).toFixed(1)} ${Math.min(x + 30, width)} ${(HEIGHT - ground(Math.min(x + 30, width), row)).toFixed(1)}`;
    return `${d}V${HEIGHT}Z`;
  };
  // 草丛散在坡上，不让一大片地空着
  const bush = (row: Plot["row"], every: number, size: number) => {
    let d = "";
    for (let x = 20; x < width; x += every * (0.5 + rnd())) d += blob(x, HEIGHT - ground(x, row) + 1, size * (0.8 + rnd()), size * (0.5 + rnd() * 0.5), rnd, 6);
    return d;
  };
  // 坡上零零散散的树，站在房子后面
  const trees = { trunks: "", crowns: "" };
  for (let x = 40; x < width; x += 70 + rnd() * 120) {
    const [foot, size] = [HEIGHT - ground(x, "back") + 2, 17 + rnd() * 13];
    trees.trunks += `M${x.toFixed(0)} ${foot.toFixed(0)}v${(-size * 0.8).toFixed(0)}`;
    trees.crowns += blob(x, foot - size, size * 0.5, size * 0.6, rnd, 6);
  }
  const wave = (from: number) => {
    let d = `M0 ${HEIGHT}V${HEIGHT - from}`;
    for (let x = 0; x < width + 120; x += 120) d += `q30-7 60 0t60 0`;
    return `${d}V${HEIGHT}Z`;
  };
  const glints = Array.from({ length: Math.round(width / 70) }, () => `M${(rnd() * width).toFixed(0)} ${(HEIGHT - 6 - rnd() * 22).toFixed(0)}q${(9 + rnd() * 12).toFixed(0)}-4 ${(20 + rnd() * 22).toFixed(0)} 0`).join("");
  return (
    <svg aria-hidden className="town-ground" width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`}>
      <defs>
        <symbol id="town-bear" viewBox="0 0 120 120">
          <g fill="#a8714a"><ellipse cx="31" cy="42" rx="12.5" ry="12.5" /><ellipse cx="89" cy="42" rx="12.5" ry="12.5" /><path d="M60 34C81 34 96 50 96 70 96 91 82 98 60 98 38 98 24 91 24 70 24 50 39 34 60 34Z" /></g>
          <path fill="#e9793f" d="M24 124Q24 99 43 95 60 106 77 95 96 99 97 124Z" /><ellipse cx="60" cy="80" rx="14.5" ry="11" fill="#f0d6b8" />
          <g fill="#2c2521"><ellipse cx="44" cy="67" rx="4.4" ry="5.4" /><ellipse cx="76" cy="67" rx="4.4" ry="5.4" /><path d="M55 74Q60 72 65 74 63 79 60 79 57 79 55 74Z" /></g>
          <path fill="none" stroke="#2c2521" strokeWidth="2.6" strokeLinecap="round" d="M54 81Q60 87 66 81" /><path fill="#ffc928" d="M34 46Q34 21 60 21 86 21 86 46Z" /><path fill="#e5a500" d="M31 42Q60 37 90 42 93 49 88 50 60 45 32 50 27 49 31 42Z" />
        </symbol>
      </defs>
      <path className="g-bush far" d={bush("back", 46, 11)} />
      <path className="k far" d={trees.trunks} /><path className="g-bush far" d={trees.crowns} />
      <path className="g-back" d={hill("back")} />
      <path className="g-bush" d={bush("front", 62, 9)} />
      <path className="g-front" d={hill("front")} />
      <path className="g-water" d={wave(34)} />
      <path className="g-glint" d={glints} />
    </svg>
  );
});

/** 镇子尽头的空地：一圈绳子，一堆砖，熊在等人来 */
function EmptyLot() {
  return (
    <svg aria-hidden viewBox="0 0 140 96" className="town-lot-art">
      <path className="s" d="M6 86Q40 78 72 82T134 86Q104 95 70 93T6 86Z" />
      <path className="k" d="M14 84V60M126 84V58M14 64Q40 76 70 66T126 62" />
      <path className="y" d="M40 76q8-2 15 0 1 5 0 9-7 2-15 0-1-5 0-9ZM58 76q8-2 15 0 1 5 0 9-7 2-15 0-1-5 0-9ZM49 65q8-2 15 0 1 5 0 9-7 2-15 0-1-5 0-9Z" />
      <g className="bear"><use href="#town-bear" x="78" y="50" width="40" height="40" /></g>
    </svg>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useLang } from "@/lib/i18n/client";
import { eggsWords } from "@/lib/i18n/features/eggs";
import { play } from "@/lib/motion";
import { FloorScene, type SceneKind } from "./floor-egg-scenes";

type Props = {
  commentId: number; /** 盖好那时是第几层：100、666、1000、2000…… */ egg: number; /** 现在是第几层，前面的删过就会不一样 */ number: number;
  /** 是不是我盖的 */ mine: boolean; /** 匿名板块里不发徽章 */ anonymous: boolean;
};

const ART: Record<SceneKind, { badge: string; tone: string }> = {
  100: { badge: "/badges/roof.svg", tone: "#3d8a78" }, 666: { badge: "/badges/sixes.svg", tone: "#3a7ac8" }, 1000: { badge: "/badges/clouds.svg", tone: "#7a70d6" },
};
const SCENE_MS = 3400;

/** 第 100、666、1000 层的小彩蛋：第一次滑到这里时演一小段，演完缩进一条小绸带里，以后只留绸带。 */
export function FloorEgg({ commentId, egg, number, mine, anonymous }: Props) {
  const w = eggsWords[useLang()];
  const ribbon = useRef<HTMLDivElement>(null);
  const icon = useRef<HTMLImageElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [showing, setShowing] = useState(false);
  const kind: SceneKind = egg === 100 || egg === 666 ? egg : 1000;
  const { badge, tone } = ART[kind];

  useEffect(() => {
    const key = `gf-egg-${commentId}`;
    try { if (localStorage.getItem(key)) return; } catch { return; }
    const watcher = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || document.hidden) return;
      watcher.disconnect();
      try { localStorage.setItem(key, "1"); } catch { /* 下次再演一遍 */ }
      setShowing(true);
    }, { threshold: 1, rootMargin: "-15% 0px -20% 0px" });
    if (ribbon.current) watcher.observe(ribbon.current);
    return () => watcher.disconnect();
  }, [commentId]);

  useEffect(() => {
    if (!showing) return;
    const scene = stage.current;
    // 系统要求少动时不演，绸带本来就在
    const enter = play(scene, [{ transform: "scale(0.2, 0.1)", opacity: 0 }, { opacity: 1, offset: 0.3 }, { transform: "none", opacity: 1 }], { duration: 620, spring: true, fill: "backwards" });
    const timer = setTimeout(() => {
      const [from, to] = [scene?.getBoundingClientRect(), icon.current?.getBoundingClientRect()];
      const x = from && to ? to.left + to.width / 2 - (from.left + from.width / 2) : 0;
      const y = from && to ? to.top + to.height / 2 - (from.top + from.height / 2) : 0;
      const leave = play(scene, [{ transform: "none", opacity: 1 }, { opacity: 1, offset: 0.8 }, { transform: `translate(${x}px, ${y}px) scale(0.08)`, opacity: 0.2 }], { duration: 520, easing: "cubic-bezier(0.5, 0, 0.75, 0.4)", fill: "forwards" });
      const land = () => {
        setShowing(false);
        play(icon.current, [{ scale: "0.4" }, { scale: "1.5", offset: 0.4 }, { scale: "1" }], { duration: 620, spring: true });
      };
      if (leave) leave.onfinish = land; else land();
    }, enter ? SCENE_MS : 0);
    return () => clearTimeout(timer);
  }, [showing]);

  return (
    <div ref={ribbon} className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 sm:pl-14">
      <p style={{ background: `color-mix(in srgb, ${tone} 16%, var(--surface))` }} className="inline-flex max-w-full items-center gap-1.5 rounded-drop py-1 pr-3.5 pl-2.5 text-[13px] font-semibold">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={icon} src={badge} alt="" width={20} height={20} className="size-5 shrink-0" />
        <span className="wrap-anywhere">{egg === number ? w.built(egg) : w.builtThen(egg)} · {w.floors[kind]}</span>
      </p>
      {mine && <p className="text-[13px] text-muted">{w.yours}{!anonymous && <> · <Link href="/titles" className="font-semibold text-link hover:underline">{w.seeBadge}</Link></>}</p>}
      {showing && <div ref={stage} aria-hidden className="pointer-events-none absolute top-2 right-2 z-2 w-52 sm:right-4 sm:w-60"><FloorScene kind={kind} /></div>}
    </div>
  );
}

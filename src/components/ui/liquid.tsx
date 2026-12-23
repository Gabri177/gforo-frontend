import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

/** 让靠得近的形状像水一样连起来的滤镜，整个网站共用一份。 */
export function LiquidFilters() {
  const goo = (id: string, blur: number, gain: number, cut: number) => (
    <filter id={id} colorInterpolationFilters="sRGB">
      <feGaussianBlur in="SourceGraphic" stdDeviation={blur} />
      <feColorMatrix values={`1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 ${gain} ${cut}`} />
    </filter>
  );
  return <svg aria-hidden width="0" height="0" className="absolute">{goo("goo", 5, 20, -9)}{goo("goo-fine", 2, 18, -7)}</svg>;
}

const vars = (values: Record<`--${string}`, string | number>) => values as CSSProperties;

/** 装在一个形状里的水。外面那层要有 relative 和圆角；value 从 0 到 1。 */
export function Level({ value, color, className }: { value: number; color: string; className?: string }) {
  return <span aria-hidden className={cn("level", className)} style={vars({ "--level": Math.min(1, Math.max(0, value)), "--water": color })} />;
}

const DROPS = [[-15, -13, 7], [2, -20, 6], [16, -12, 7], [19, 5, 5], [8, 17, 6], [-9, 17, 5], [-19, 4, 6]];

/** 溅起来的几滴水。放在 relative 的外层里，颜色跟着文字。 */
export function Splash() {
  return <span aria-hidden className="splash">{DROPS.map(([x, y, size]) => <span key={x} style={vars({ "--x": `${x}px`, "--y": `${y}px`, "--size": `${size}px` })} />)}</span>;
}

/** 一滴水里打一个勾，或者一个叹号。 */
export function ResultDrop({ failed = false, className }: { failed?: boolean; className?: string }) {
  return (
    <span aria-hidden className={cn("pop pebble grid size-6 shrink-0 place-items-center", failed ? "bg-danger text-surface" : "bg-ok text-surface", className)}>
      <svg viewBox="0 0 24 24" className="size-[62%]" fill="none" stroke="currentColor" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round">
        <path pathLength={1} className="draw" d={failed ? "M12 5.5v8M12 18.4v.1" : "M5.5 12.8c1.8 1.2 3 2.8 4.2 4.9C11.900 13.300 14.600 9.700 18.800 6.600"} />
      </svg>
    </span>
  );
}

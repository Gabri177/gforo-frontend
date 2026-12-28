import type { RefObject } from "react";
import { blob, seeded } from "@/lib/town/art";

const rnd = seeded(20);
const CLOUDS = Array.from({ length: 5 }, (_, i) => {
  const wide = 74 + rnd() * 70;
  return { d: [blob(wide * 0.3, 26, wide * 0.24, 13, rnd), blob(wide * 0.55, 19, wide * 0.24, 17, rnd), blob(wide * 0.76, 27, wide * 0.2, 11, rnd), blob(wide * 0.52, 31, wide * 0.44, 9, rnd)].join(""), wide, left: [8, 34, 58, 76, 92][i], top: [21, 9, 27, 13, 31][i], time: 70 + rnd() * 50 };
});
const STARS = Array.from({ length: 90 }, () => { const [x, y, r] = [rnd() * 1200, rnd() ** 1.4 * 290, 0.6 + rnd() ** 3 * 1.6]; return `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r.toFixed(1)} ${(r * 1.2).toFixed(1)} 0 1 0 ${(r * 2).toFixed(1)} 0a${r.toFixed(1)} ${(r * 1.2).toFixed(1)} 0 1 0 ${(-r * 2).toFixed(1)} 0Z`; });
const RIDGE = (() => {
  let d = "M0 200V96";
  for (let x = 0; x < 2400; x += 120) d += `Q${x + 60} ${(76 + rnd() * 62 - 34).toFixed(0)} ${x + 120} ${(74 + rnd() * 34).toFixed(0)}`;
  return `${d}V200Z`;
})();
const SUN = blob(50, 50, 30, 29, rnd, 9);
const SUN_GLOW = blob(50, 50, 46, 44, rnd, 8);

/** 天：太阳、月亮、星星、云、远山。什么时候出现哪些，由 town.css 按天色和天气决定。 */
export function Sky({ ridge }: { ridge: RefObject<SVGSVGElement | null> }) {
  return (
    <div aria-hidden className="town-sky">
      <svg className="town-stars" viewBox="0 0 1200 300" preserveAspectRatio="xMidYMin slice"><path d={STARS.slice(30).join("")} /><path className="twinkle" d={STARS.slice(0, 30).join("")} /></svg>
      <svg className="town-sun" viewBox="0 0 100 100"><path className="glow" d={SUN_GLOW} /><path d={SUN} /></svg>
      <svg className="town-moon" viewBox="0 0 100 100"><path className="glow" d={SUN_GLOW} /><path d="M58 21C40 19 24 33 25 51S42 80 59 77C68 75 75 70 78 63 66 68 50 62 47 47 45 35 50 26 58 21Z" /></svg>
      <svg ref={ridge} className="town-ridge" viewBox="0 0 2400 200" preserveAspectRatio="xMinYMax slice"><path d={RIDGE} /></svg>
      {CLOUDS.map(({ d, wide, left, top, time }) => <svg key={left} className="town-cloud" viewBox={`0 0 ${wide.toFixed(0)} 46`} style={{ width: `${(wide * 1.35).toFixed(0)}px`, left: `${left}%`, top: `${top}%`, animationDuration: `${time.toFixed(0)}s` }}><path d={d} /></svg>)}
      <div className="town-fog"><i /><i /><i /></div>
    </div>
  );
}

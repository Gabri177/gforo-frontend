import { boardColor } from "../utils";
import type { Plot } from "./city";

/**
 * 每个板块画成什么样。同一个板块每次画出来都一样；越大的房子越高，今天越热闹亮着的窗越多。
 * 画出来是一段 SVG 文字，里面只有数字和写死的类名，没有任何用户写的字。颜色在 town.css 里，跟着天色变。
 */

type Rnd = () => number;
/** 每次都给出同一串数 */
export function seeded(seed: number): Rnd {
  let a = (seed * 2_654_435_761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}
const n = (value: number) => String(Math.round(value * 10) / 10);
const between = (rnd: Rnd, from: number, to: number) => from + (to - from) * rnd();
const path = (name: string, d: string) => (d ? `<path class="${name}" d="${d}"/>` : "");

type Point = [x: number, y: number];
/** 一圈弯弯的线。只写每一步走了多远，一座镇子能少传一小半的字。 */
function loop(from: Point, bends: [through: Point, to: Point][]): string {
  const tenth = (value: number) => Math.round(value * 10);
  const step = (value: number, first: boolean) => `${value < 0 || first ? "" : " "}${String(value / 10).replace(/^(-?)0\./, "$1.")}`;
  let [x, y] = from.map(tenth);
  let d = `M${x / 10} ${y / 10}q`;
  bends.forEach(([through, to], i) => {
    const [cx, cy, ex, ey] = [...through, ...to].map(tenth);
    d += step(cx - x, i === 0) + step(cy - y, false) + step(ex - x, false) + step(ey - y, false);
    [x, y] = [ex, ey];
  });
  return `${d}Z`;
}

/** 一块软软的方砖：四个角弯得不一样，边微微鼓出来 */
function slab(x: number, y: number, w: number, h: number, rnd: Rnd, round = 7): string {
  const most = Math.min(w, h) / 2;
  const [a, b, c, d] = [0, 0, 0, 0].map(() => Math.min(most, round * between(rnd, 0.6, 1.5)));
  const [up, side] = [between(rnd, 0.4, 2), between(rnd, 0.3, 1.6)];
  const [r, u] = [x + w, y + h];
  return loop([x + a, y], [
    [[x + w / 2, y - up], [r - b, y]], [[r, y], [r, y + b]], [[r + side, y + h / 2], [r, u - c]], [[r, u], [r - c, u]],
    [[x + w / 2, u + up / 2], [x + d, u]], [[x, u], [x, u - d]], [[x - side, y + h / 2], [x, y + a]], [[x, y], [x + a, y]],
  ]);
}

/** 不圆的一团：云、树、水滴 */
export function blob(cx: number, cy: number, rx: number, ry: number, rnd: Rnd, points = 7): string {
  const at = Array.from({ length: points }, (_, i): Point => {
    const angle = (i / points) * Math.PI * 2 + rnd() * 0.3;
    const r = between(rnd, 0.86, 1.12);
    return [cx + Math.cos(angle) * rx * r, cy + Math.sin(angle) * ry * r];
  });
  const mid = (i: number): Point => { const [p, q] = [at[i % points], at[(i + 1) % points]]; return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; };
  return loop(mid(points - 1), at.map((through, i) => [through, mid(i)]));
}

/** 窗：一格一格的小水滴。亮着的和黑着的分开画 */
class Panes {
  on = ""; off = "";
  constructor(private readonly rnd: Rnd, /** 亮着的有几成 */ private readonly lively: number) {}
  add(x: number, y: number, w: number, h: number) {
    const r = n(Math.min(w, h) * 0.42);
    const d = `M${n(x)} ${n(y + h)}v-${n(h * 0.6)}q0-${n(h * 0.4)} ${n(w / 2)}-${n(h * 0.4)}t${n(w / 2)} ${n(h * 0.4)}v${n(h * 0.6 - Number(r))}q0 ${r}-${r} ${r}Z`;
    if (this.rnd() < this.lively) this.on += d; else this.off += d;
  }
  row(x: number, y: number, w: number, count: number, size = 7, tall = 9) {
    const gap = (w - count * size) / (count + 1);
    for (let i = 0; i < count; i++) this.add(x + gap + i * (size + gap), y, size, tall);
  }
  draw = () => path("w0", this.off) + path("w1", this.on);
}

type Site = { rnd: Rnd; lively: number; /** 主楼顶上插旗；正在盖的不插，那里是起重机 */ flagged: boolean };
/** 在 x 处、以 base 为地面，盖一栋 w 宽 h 高的 */
type Style = (site: Site, x: number, base: number, w: number, h: number) => string;

const FLOOR = 17;

/** 一层一层码起来的石头，每层宽窄不一样：长高一层看得最清楚 */
const stack: Style = ({ rnd, lively, flagged }, x, base, w, h) => {
  const floors = Math.max(1, Math.round(h / FLOOR));
  const panes = new Panes(rnd, lively);
  let [even, odd] = ["", ""];
  for (let i = 0; i < floors; i++) {
    const [left, right] = [between(rnd, 0, w * 0.11), between(rnd, 0, w * 0.11)];
    const [at, wide, y] = [x + left, w - left - right, base - (i + 1) * FLOOR];
    const piece = slab(at, y, wide, FLOOR + 1.5, rnd, 8);
    if (i % 2) odd += piece; else even += piece;
    if (i > 0 || floors < 3) panes.row(at + 2, y + 5, wide - 4, Math.max(1, Math.round(wide / 17)), 7, 8);
  }
  const top = base - floors * FLOOR;
  return path("a", even) + path("c", odd) + panes.draw() + (floors > 3 ? path("d", blob(x + w / 2, top + 1, w * 0.26, 8, rnd)) + (flagged ? flag(x + w / 2, top - 6, 15) : "") : path("d", dome(x + w * 0.1, top + 3, w * 0.8, 12)));
};

const dome = (x: number, y: number, w: number, h: number) => `M${n(x)} ${n(y)}C${n(x + w * 0.02)} ${n(y - h * 1.25)} ${n(x + w * 0.96)} ${n(y - h * 1.4)} ${n(x + w)} ${n(y)}Q${n(x + w / 2)} ${n(y + 3)} ${n(x)} ${n(y)}Z`;
const flag = (x: number, y: number, h: number) => `<path class="k" d="M${n(x)} ${n(y)}v${-h}"/>${path("y", `M${n(x)} ${n(y - h)}q6-3 11 0t8 1q-4 3-3 7-5-2-9 0t-7-1Z`)}`;

/** 一整栋高楼，顶上扣着一朵软帽子 */
const tall: Style = ({ rnd, lively }, x, base, w, h) => {
  const y = base - h;
  const panes = new Panes(rnd, lively);
  const across = Math.max(2, Math.round(w / 16));
  for (let at = y + 14; at < base - 18; at += FLOOR) panes.row(x + 3, at, w - 6, across, 7, 9);
  const shade = `M${n(x + w * 0.74)} ${n(y + 4)}Q${n(x + w * 0.7)} ${n(y + h / 2)} ${n(x + w * 0.76)} ${n(base)}H${n(x + w - 6)}Q${n(x + w)} ${n(base)} ${n(x + w)} ${n(base - 6)}V${n(y + 8)}Z`;
  return path("a", slab(x, y, w, h + 2, rnd, 9)) + path("b", shade) + path("d", dome(x - 4, y + 9, w + 8, 17)) + panes.draw() + path("e", door(x + w * 0.36, base, 11, 14));
};
const door = (x: number, base: number, w: number, h: number) => `M${n(x)} ${n(base + 1)}V${n(base - h * 0.55)}q0-${n(h * 0.5)} ${n(w / 2)}-${n(h * 0.5)}t${n(w / 2)} ${n(h * 0.5)}V${n(base + 1)}Z`;

/** 小屋：弯弯的坡顶，烟囱，一扇门 */
const house: Style = ({ rnd, lively }, x, base, w, h) => {
  const roof = Math.min(h * 0.55, w * 0.52), wall = h - roof;
  const y = base - wall, lean = between(rnd, -0.08, 0.08) * w;
  const panes = new Panes(rnd, Math.max(0.5, lively));
  const doorAt = rnd() < 0.5 ? 0.16 : 0.6;
  panes.add(x + w * (doorAt < 0.5 ? 0.6 : 0.2), y + wall * 0.24, w * 0.2, Math.min(13, wall * 0.42));
  const eaves = `M${n(x - 6)} ${n(y + 5)}Q${n(x + w * 0.24)} ${n(y - roof * 0.32)} ${n(x + w * 0.42 + lean)} ${n(y - roof * 0.92)}Q${n(x + w / 2 + lean)} ${n(y - roof * 1.14)} ${n(x + w * 0.58 + lean)} ${n(y - roof * 0.92)}Q${n(x + w * 0.78)} ${n(y - roof * 0.3)} ${n(x + w + 6)} ${n(y + 5)}Q${n(x + w / 2)} ${n(y + 1)} ${n(x - 6)} ${n(y + 5)}Z`;
  return path("b", slab(x + w * 0.7, y - roof * 0.86, w * 0.13, roof * 0.7, rnd, 3)) + path("a", slab(x, y, w, wall + 2, rnd, 6)) + path("d", eaves) + panes.draw() + path("e", door(x + w * doorAt, base, w * 0.22, Math.min(18, wall * 0.62)));
};

/** 圆肚瓶子一样的塔，越往上越细 */
const bottle: Style = ({ rnd, lively }, x, base, w, h) => {
  const y = base - h, m = x + w / 2;
  const body = `M${n(x + 5)} ${n(base + 1)}C${n(x - 5)} ${n(base - h * 0.3)} ${n(x + w * 0.2)} ${n(base - h * 0.5)} ${n(m - w * 0.17)} ${n(y + 9)}Q${n(m)} ${n(y - 5)} ${n(m + w * 0.17)} ${n(y + 9)}C${n(x + w * 0.82)} ${n(base - h * 0.5)} ${n(x + w + 5)} ${n(base - h * 0.28)} ${n(x + w - 5)} ${n(base + 1)}Q${n(m)} ${n(base + 3)} ${n(x + 5)} ${n(base + 1)}Z`;
  const panes = new Panes(rnd, lively);
  for (let at = y + 24, i = 0; at < base - 20; at += FLOOR, i++) {
    const wide = w * (0.3 + 0.55 * Math.min(1, (at - y) / (h * 0.75)));
    panes.row(m - wide / 2, at, wide, Math.max(1, Math.round(wide / 15)), 6.5, 8.5);
  }
  return path("a", body) + path("d", blob(m, y + 3, w * 0.24, 8, rnd)) + `<path class="k" d="M${n(m)} ${n(y - 3)}v-12"/>${path("y", blob(m, y - 17, 3.6, 3.6, rnd, 5))}` + panes.draw() + path("e", door(m - 6, base, 12, 14));
};

/** 大圆顶，像天文台，也像倒扣的碗 */
const hall: Style = ({ rnd, lively, flagged }, x, base, w, h) => {
  const wall = h * 0.48, y = base - wall;
  const panes = new Panes(rnd, lively);
  panes.row(x + 3, y + wall * 0.28, w - 6, Math.max(2, Math.round(w / 15)), 7.5, Math.min(14, wall * 0.5));
  return path("a", slab(x, y, w, wall + 2, rnd, 7)) + path("d", dome(x - 3, y + 4, w + 6, h * 0.46)) + path("c", dome(x + w * 0.3, y + 3, w * 0.4, h * 0.44)) + panes.draw() + (flagged ? flag(x + w / 2, base - h * 0.96, 11) : "");
};

const HIGH = [stack, tall, bottle], LOW = [house, hall, house, stack];

const tree = (x: number, base: number, size: number, rnd: Rnd) =>
  `<path class="k" d="M${n(x)} ${n(base + 1)}v${n(-size * 0.7)}"/>` + path(rnd() < 0.5 ? "t" : "t2", blob(x, base - size, size * 0.52, size * 0.62, rnd));

/** 起重机吊着一块砖，熊在旁边看着。x 是楼的中间，top 是楼顶 */
const crane = (x: number, top: number, side: 1 | -1) =>
  `<g class="crane"><path class="k" d="M${n(x)} ${n(top + 6)}v-40M${n(x - 12 * side)} ${n(top - 26)}Q${n(x + 14 * side)} ${n(top - 35)} ${n(x + 34 * side)} ${n(top - 29)}M${n(x)} ${n(top - 34)}l${n(18 * side)} 3"/><g class="hook" style="transform-origin:${n(x + 30 * side)}px ${n(top - 30)}px"><path class="k" d="M${n(x + 30 * side)} ${n(top - 30)}v13"/><path class="y" d="M${n(x + 22 * side)} ${n(top - 17)}q8-2 16 0 1 5 0 9-8 2-16 0-1-5 0-9Z"/></g></g>`;
/** 熊画在 city.tsx 的 defs 里，大家用同一只 */
const bear = (x: number, top: number, size = 30) => `<g class="bear"><use href="#town-bear" x="${n(x - size / 2)}" y="${n(top - size * 0.72)}" width="${size}" height="${size}"/></g>`;

/** 画布的底边留给地上的影子和草 */
const FOOT = 8;
/** 楼顶上面留给旗子和起重机 */
export const HEADROOM = 46;

/** 一个板块的画。宽和高就是 Plot 里的，外加上面的 HEADROOM。 */
export function draw({ district, level, look, width, height, building }: Plot): string {
  const rnd = seeded(district.id);
  const base = height + HEADROOM - FOOT;
  const lively = look === "shut" ? 0 : Math.min(0.92, 0.3 + Math.log10(1 + district.today) * 0.3);
  const site = { rnd, lively, flagged: !building };
  const shadow = path("s", `M4 ${n(base + 1)}Q${n(width * 0.3)} ${n(base - 4)} ${n(width / 2)} ${n(base - 1)}T${n(width - 4)} ${n(base + 1)}Q${n(width * 0.7)} ${n(base + 8)} ${n(width / 2)} ${n(base + 6)}T4 ${n(base + 1)}Z`);
  if (look === "lot") return shadow + lot(rnd, width, base, building);
  if (look === "wood") return shadow + wood(rnd, width, base, height, level, district.today);
  if (look === "tent") return shadow + tents(rnd, width, base, height - FOOT);

  const main = height - FOOT - 10;
  const wide = Math.min(62, 34 + level * 2.6);
  const style = level >= 4 ? HIGH[Math.floor(rnd() * HIGH.length)] : LOW[Math.floor(rnd() * LOW.length)];
  const middle = width * between(rnd, 0.42, 0.58);
  const left = middle - wide / 2;
  // 旁边的小楼从外往里画，越靠近主楼越高，再把主楼放在最前面
  const sides: string[] = [];
  const count = Math.min(4, Math.floor(level / 2) + (level > 1 ? 1 : 0));
  for (let i = count - 1; i >= 0; i--) {
    const near = Math.floor(i / 2), right = i % 2 === 0;
    const w = between(rnd, 27, 36) + level * 0.7;
    const h = main * between(rnd, 0.42, 0.62) * (1 - near * 0.28);
    const x = right ? middle + wide / 2 - 9 + near * 20 : left + 9 - w - near * 20;
    const at = Math.min(width - w - 6, Math.max(6, x));
    sides.push((h > 62 ? HIGH[Math.floor(rnd() * HIGH.length)] : LOW[Math.floor(rnd() * LOW.length)])({ ...site, flagged: false }, at, base, w, Math.max(30, h)));
  }
  const trees = [tree(between(rnd, 9, 16), base, between(rnd, 16, 24), rnd), tree(width - between(rnd, 9, 16), base, between(rnd, 14, 22), rnd)].join("");
  const side = middle < width / 2 ? 1 : -1;
  const top = base - main;
  return shadow + sides.join("") + (building ? crane(middle + wide * 0.18 * side, top, side) + bear(middle - wide * 0.24 * side, top + 2) : "") + style(site, left, base, wide, main) + trees;
}

/** 还没长出房子的空地：一棵小苗，一堆砖 */
function lot(rnd: Rnd, width: number, base: number, building: boolean): string {
  const m = width / 2;
  const bricks = [[4, 0], [18, 0], [11, -8]].map(([x, y]) => slab(m + x, base - 8 + y, 13, 7.5, rnd, 2)).join("");
  return `<path class="k" d="M${n(m - 14)} ${n(base)}q2-12 0-20"/>` + path("t", `M${n(m - 14)} ${n(base - 17)}q-13 0-13-12 12-1 13 12Zq0-13 12-14 1 13-12 14Z`) + path("y", bricks) + (building ? bear(m + 30, base + 2, 34) : "");
}

/** 匿名板块是一片小树林，看不清里面是谁 */
function wood(rnd: Rnd, width: number, base: number, height: number, level: number, today: number): string {
  const count = 7 + level;
  let [back, front, trunks] = ["", "", ""];
  for (let i = 0; i < count; i++) {
    const x = 16 + ((width - 32) * (i + between(rnd, 0.1, 0.9))) / count;
    const tall = (height - 26) * between(rnd, 0.6, 0.95) * (1 - Math.abs(x / width - 0.5) * 0.7);
    trunks += `M${n(x)} ${n(base + 1)}V${n(base - tall * 0.5)}`;
    const crown = blob(x, base - tall * 0.62, between(rnd, 15, 22), tall * 0.42, rnd);
    if (i % 2) front += crown; else back += crown;
  }
  const eyes = [0.34, 0.68].map((at) => { const [x, y] = [width * at, base - height * between(rnd, 0.2, 0.34)]; return `<g class="eyes"><ellipse cx="${n(x)}" cy="${n(y)}" rx="2.1" ry="2.7"/><ellipse cx="${n(x + 7.5)}" cy="${n(y + 0.4)}" rx="2.1" ry="2.7"/></g>`; }).join("");
  const flies = Array.from({ length: Math.min(12, 4 + Math.ceil(Math.log2(1 + today))) }, (_, i) => `<circle class="fly" style="animation-delay:${n(-rnd() * 6)}s;animation-duration:${n(between(rnd, 3.4, 6))}s" cx="${n(width * between(rnd, 0.08, 0.92))}" cy="${n(base - height * between(rnd, 0.1, 0.95))}" r="${i % 3 ? 1.7 : 2.4}"/>`).join("");
  return `<path class="k" d="${trunks}"/>` + path("f2", back) + path("f1", front) + eyes + flies;
}

/** 快闪板块是帐篷，到点就收摊 */
function tents(rnd: Rnd, width: number, base: number, height: number): string {
  const one = (m: number, w: number, h: number) => {
    const wall = h * 0.36, y = base - wall, top = base - h;
    const edge = (at: number) => m - w / 2 + w * at;
    const cloth = (from: number, to: number) => `M${n(m)} ${n(top)}Q${n(m + (edge(from) - m) * 0.42)} ${n(y - (y - top) * 0.3)} ${n(edge(from))} ${n(y)}V${n(base + 1)}H${n(edge(to))}V${n(y)}Q${n(m + (edge(to) - m) * 0.42)} ${n(y - (y - top) * 0.3)} ${n(m)} ${n(top)}Z`;
    const scallop = Array.from({ length: 6 }, (_, i) => `M${n(edge(i / 6))} ${n(y - 1)}q${n(w / 12)} 11 ${n(w / 6)} 0Z`).join("");
    return path("p", cloth(0, 1)) + path("a", cloth(0, 0.2) + cloth(0.4, 0.6) + cloth(0.8, 1)) + path("d", scallop) + path("e", `M${n(m - 7)} ${n(base + 1)}Q${n(m - 4)} ${n(base - wall * 0.9)} ${n(m)} ${n(base - wall * 0.95)}Q${n(m + 5)} ${n(base - wall * 0.9)} ${n(m + 8)} ${n(base + 1)}Z`) + flag(m, top + 2, 14);
  };
  const m = width * 0.44;
  const string = `M${n(m)} ${n(base - height + 4)}Q${n(width * 0.72)} ${n(base - height * 0.42)} ${n(width - 8)} ${n(base - height * 0.62)}V${n(base)}`;
  const bulbs = [0.2, 0.4, 0.6, 0.8].map((t) => { const u = 1 - t; const x = u * u * m + 2 * u * t * width * 0.72 + t * t * (width - 8); const y = u * u * (base - height + 4) + 2 * u * t * (base - height * 0.42) + t * t * (base - height * 0.62); return blob(x, y + 4, 3, 3.6, rnd, 5); }).join("");
  return one(width * 0.78, width * 0.36, height * 0.52) + one(m, width * 0.62, height) + `<path class="k" d="${string}"/>` + path("w1", bulbs);
}

/** 一小条里的天际线：最大的几个板块一个一栋，高高低低，中间夹着树。 */
export function skyline(plots: Plot[], width: number, height: number): string {
  const chosen = [...plots].sort((a, b) => b.level - a.level || b.district.today - a.district.today || a.district.id - b.district.id).slice(0, Math.floor(width / 26));
  const [most, least] = [chosen[0]?.level ?? 0, chosen.at(-1)?.level ?? 0];
  // 高的在中间偏右，像远远看过去的一座城
  const row = chosen.reduce<Plot[]>((all, plot, i) => (i % 2 ? [plot, ...all] : [...all, plot]), []);
  const base = height - 8, step = Math.min(27, (width - 24) / Math.max(1, row.length));
  const start = width - 12 - step * row.length;
  let [homes, trees] = ["", ""];
  row.forEach(({ district, look, level }, i) => {
    const rnd = seeded(district.id);
    // 都差不多高时，也要看得出谁更高
    const share = 0.4 * (level / 12) + 0.6 * (most > least ? (level - least) / (most - least) : 0.6);
    const h = 13 + share * (height - 32) * between(rnd, 0.86, 1), w = between(rnd, 15, 22), x = start + step * i + between(rnd, 0, 4), y = base - h;
    const panes = new Panes(rnd, look === "shut" ? 0 : Math.min(0.95, 0.35 + Math.log10(1 + district.today) * 0.3));
    let body: string;
    if (look === "wood") body = path("t", blob(x + w * 0.3, base - h * 0.45, w * 0.45, h * 0.5, rnd, 6)) + path("t2", blob(x + w * 0.8, base - h * 0.36, w * 0.4, h * 0.4, rnd, 6));
    else if (look === "tent") body = path("a", `M${n(x)} ${n(base)}Q${n(x + w * 0.42)} ${n(y + h * 0.5)} ${n(x + w / 2)} ${n(y)}Q${n(x + w * 0.58)} ${n(y + h * 0.5)} ${n(x + w)} ${n(base)}Z`);
    else {
      const kind = rnd(), cone = kind < 0.3;
      for (let top = y + (cone ? 12 : 7); top < base - 6; top += 8) panes.row(x + (cone ? 4 : 1), top, w - (cone ? 8 : 2), w > 18 && !cone ? 3 : 2, 3, 4.2);
      if (cone) body = path("a", `M${n(x)} ${n(base)}C${n(x - 2)} ${n(base - h * 0.4)} ${n(x + w * 0.3)} ${n(y + h * 0.3)} ${n(x + w * 0.34)} ${n(y + 2)}Q${n(x + w / 2)} ${n(y - 3)} ${n(x + w * 0.66)} ${n(y + 2)}C${n(x + w * 0.7)} ${n(y + h * 0.3)} ${n(x + w + 2)} ${n(base - h * 0.4)} ${n(x + w)} ${n(base)}Z`) + path("d", dome(x + w * 0.25, y + 4, w / 2, 6));
      else if (kind < 0.6) body = path("b", slab(x + w * 0.55, y + h * 0.4, w * 0.75, h * 0.6, rnd, 4)) + path("a", slab(x, y, w, h, rnd, 5)) + path("d", dome(x - 1, y + 3, w + 2, 8));
      else body = path("a", slab(x, y, w, h, rnd, 4)) + path("d", `M${n(x - 2)} ${n(y + 3)}Q${n(x + w * 0.35)} ${n(y - 3)} ${n(x + w / 2)} ${n(y - 8)}Q${n(x + w * 0.65)} ${n(y - 3)} ${n(x + w + 2)} ${n(y + 3)}Q${n(x + w / 2)} ${n(y + 1)} ${n(x - 2)} ${n(y + 3)}Z`);
      body += panes.draw();
    }
    homes += `<g${look === "shut" ? ' data-look="shut"' : ""} style="--c:${boardColor(district.id)}">${body}</g>`;
    if (rnd() < 0.55) trees += tree(x + w + 2, base + 1, between(rnd, 9, 14), rnd);
  });
  return path("g-back", `M0 ${height}V${base + 2}Q${n(width * 0.24)} ${base - 5} ${n(width * 0.5)} ${base - 1}T${width} ${base - 2}V${height}Z`) + homes + trees + path("g-front", `M0 ${height}V${base + 5}Q${n(width * 0.3)} ${base - 1} ${n(width * 0.55)} ${base + 3}T${width} ${base + 2}V${height}Z`);
}

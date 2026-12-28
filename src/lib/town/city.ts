import { isClosed } from "../boards";
import type { District } from "./types";

/** 长到每一层要多大。前面几层很快，新板块说几句话就看得到变化；越往后越慢。 */
const STEPS = [3, 10, 25, 60, 130, 280, 600, 1_300, 3_000, 7_000, 16_000, 40_000];
export const TOP_LEVEL = STEPS.length;

/** 一个帖子算两句话，五块砖算一句。 */
const sizeOf = ({ posts, replies, bricks }: District) => posts * 2 + replies + Math.floor(bricks / 5);

/** 长到第几层，离下一层还差几句话，走到了几成。 */
export function growth(district: District) {
  const size = sizeOf(district);
  const found = STEPS.findIndex((step) => size < step);
  if (found < 0) return { level: TOP_LEVEL, need: 0, ratio: 1 };
  const [from, to] = [STEPS[found - 1] ?? 0, STEPS[found]];
  return { level: found, need: to - size, ratio: (size - from) / (to - from) };
}

export type Look = "lot" | "houses" | "tent" | "wood" | "shut";
export type Plot = {
  district: District; level: number; look: Look;
  /** 站在后面的坡上，还是前面的水边 */
  row: "back" | "front";
  x: number; width: number; height: number;
  /** 正在盖：起重机和戴安全帽的熊 */
  building: boolean;
};
export type City = { plots: Plot[]; /** 镇子最右边那块空地从哪里开始 */ end: number; width: number };

const lookOf = (district: District, level: number, now: number): Look =>
  isClosed(district, now) ? "shut" : district.anonymous ? "wood" : district.closeTime ? "tent" : level === 0 ? "lot" : "houses";

const widthOf = (look: Look, level: number) => ({ lot: 100, houses: 90 + level * 7.5, tent: 96 + level * 6, wood: 110 + level * 9, shut: 90 + level * 7.5 })[look];
const heightOf = (look: Look, level: number) => ({ lot: 70, houses: 70 + level * 14, tent: 88 + level * 5, wood: 78 + level * 6, shut: 70 + level * 14 })[look];

/** 正在盖的最多这么多处，再多就不稀奇了，也吵 */
const MOST_BUILDING = 5;
/** 这么少的板块不用分前后两排 */
const ONE_ROW = 4;
const EDGE = 60, STREET = 46, OVERLAP = 10;
/** 最右边那块空地有多宽 */
export const LOT = 150;

/** 大的放中间，往两边越来越矮，像一座小山 */
const hill = <T,>(sorted: T[]): T[] => sorted.reduce<T[]>((row, item, i) => (i % 2 ? [item, ...row] : [...row, item]), []);

/**
 * 把板块排成一座小镇：同一个分类的挨在一起，最热闹的分类在最左边，一打开就看得到。
 * 高的站在后面的坡上，矮的在前面水边，谁也不挡谁的房顶。
 */
export function lay(districts: District[], now: number): City {
  const grown = districts.map((district) => {
    const { level } = growth(district);
    const look = lookOf(district, level, now);
    return { district, level, look, size: sizeOf(district), width: widthOf(look, level), height: heightOf(look, level) };
  });
  const busiest = new Set([...grown].filter(({ district, look }) => district.today > 0 && (look === "houses" || look === "lot"))
    .sort((a, b) => b.district.today - a.district.today || a.district.id - b.district.id).slice(0, MOST_BUILDING).map(({ district }) => district.id));

  const streets = new Map<number | null, typeof grown>();
  for (const plot of grown) streets.set(plot.district.categoryId, [...(streets.get(plot.district.categoryId) ?? []), plot]);
  const total = (plots: typeof grown) => plots.reduce((sum, { size }) => sum + size, 0);
  const ordered = [...streets.values()].sort((a, b) => total(b) - total(a) || a[0].district.id - b[0].district.id);

  const plots: Plot[] = [];
  let x = EDGE;
  for (const street of ordered) {
    const sorted = street.sort((a, b) => b.height - a.height || a.district.id - b.district.id);
    const behind = grown.length <= ONE_ROW ? sorted.length : Math.ceil(sorted.length / 2);
    const rows = [["back", hill(sorted.slice(0, behind))], ["front", hill(sorted.slice(behind))]] as const;
    const lengths = rows.map(([, row]) => row.reduce((sum, { width }) => sum + width - OVERLAP, OVERLAP));
    const length = Math.max(...lengths);
    rows.forEach(([name, row], i) => {
      let at = x + (length - lengths[i]) / 2;
      for (const { district, level, look, width, height } of row) {
        plots.push({ district, level, look, row: name, x: Math.round(at), width, height, building: busiest.has(district.id) });
        at += width - OVERLAP;
      }
    });
    x += length + STREET;
  }
  return { plots, end: x, width: x + LOT + EDGE };
}

/** 地面有多高（从底边往上量）。画坡和放房子用的是同一条线。 */
export const ground = (x: number, row: Plot["row"]) => (row === "back"
  ? 128 + Math.sin(x / 210) * 9 + Math.sin(x / 87 + 1) * 4
  : 62 + Math.sin(x / 170 + 2) * 6 + Math.sin(x / 71) * 2.5);

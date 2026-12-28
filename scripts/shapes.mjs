// 生成 src/app/shapes.css：整站的鹅卵石、卡片和长条都从这里来。改下面的数字，再跑 node scripts/shapes.mjs
import { writeFileSync } from "node:fs";

/* 鹅卵石：[椭圆的程度, 方向, 三瓣的程度, 方向, 四瓣的程度, 方向]。前两个程度越大越不像圆；三瓣超过 0.07 就会尖得像拨片。
   第一个是默认的，2、3、4 给 data-shape 是 1、2、3 的，最后一个是鼠标移上去时变成的样子 */
const PEBBLES = [[0.095, 0.9, 0.038, 2.4, 0.02, 0.6], [0.07, 2.4, 0.055, -0.5, 0.022, 2], [0.09, -1.1, 0.044, 2.7, 0.024, 1], [0.07, 3.7, 0.055, 0.3, 0.024, -1], [0.085, 2.2, 0.05, 1.2, 0.022, 2.6]];

/* 卡片：四个角 [宽, 高]，再是上、下、左、右四条边往里弯多少（1 就是 --a 或 --s 那么多），最后是上下两条边在百分之几的地方弯。
   只往里弯，不会超出框，所以放在能滚动的地方也不会被裁平 */
const CARDS = [
  { tl: [44, 38], tr: [64, 44], br: [48, 42], bl: [70, 48], top: [0.2, 1, 0], bottom: [0.1, 0.9, 0], left: [0.6, 0], right: [0.1, 0.9], at: [34, 60] },
  { tl: [50, 42], tr: [46, 36], br: [60, 44], bl: [44, 38], top: [0, 0.95, 0.25], bottom: [0.25, 0, 0.3], left: [0, 0.9], right: [0.8, 0], at: [63, 38] },
  { tl: [42, 36], tr: [58, 50], br: [46, 38], bl: [60, 44], top: [0.3, 0, 0.9], bottom: [0, 1, 0.2], left: [0.8, 0.1], right: [0, 0.7], at: [46, 62] },
];

/* 图片和视频。每条边都不在正中间弯，也不和对面那条边对着弯，不然看着像苹果或者鱼。
   四个角 [宽, 高] 大小要悬殊；top、right、bottom 是 [起点的深浅, [在两个角之间的百分之几, 深浅]…, 终点的深浅]，1 就是 --dip 那么多，只往里收。
   左边那条边不用写：和前一种的右边正好互补，几张并排时中间那条缝就像一股水 */
const PICTURES = [
  { tl: [128, 88], tr: [34, 44], br: [92, 66], bl: [40, 30], top: [0.95, [30, 0.35], [62, 0.55], 0], right: [0, [66, 1], 0.6], bottom: [0, [32, 0.6], [70, 0.3], 1] },
  { tl: [36, 40], tr: [112, 74], br: [42, 36], bl: [84, 92], top: [0.1, [27, 0.5], [68, 0.15], 1], right: [0.9, [30, 0.25], 0], bottom: [0.9, [44, 0.05], [78, 0.45], 0.2] },
  { tl: [72, 52], tr: [46, 38], br: [138, 96], bl: [34, 42], top: [0.7, [36, 0], [78, 0.6], 0.35], right: [0, [62, 0.35], 1], bottom: [0, [40, 0.4], 1] },
  { tl: [44, 34], tr: [78, 98], br: [36, 40], bl: [122, 72], top: [0, [57, 1], 0.55], right: [0.9, [70, 0], 0.25], bottom: [1, [35, 0.55], [80, 0], 0.35] },
  { tl: [104, 60], tr: [40, 34], br: [66, 48], bl: [52, 78], top: [0.9, [28, 0.25], [66, 0.5], 0], right: [0.1, [28, 0.75], 0.9], bottom: [0.6, [25, 0], [72, 0.8], 0.45] },
];

const n1 = (value) => Number(value.toFixed(1));

function pebble([a2, p2, a3, p3, a4, p4], steps = 8) {
  const radius = (t) => 1 + a2 * Math.cos(2 * t + p2) + a3 * Math.cos(3 * t + p3) + a4 * Math.cos(4 * t + p4);
  const raw = (t) => [radius(t) * Math.cos(t), radius(t) * Math.sin(t)];
  const all = Array.from({ length: 720 }, (_, i) => raw((Math.PI * i) / 360));
  const [low, high] = [0, 1].map((axis) => all.map((point) => point[axis])).reduce(([lows, highs], values) => [[...lows, Math.min(...values)], [...highs, Math.max(...values)]], [[], []]);
  const at = (t) => raw(t).map((value, axis) => ((value - low[axis]) / (high[axis] - low[axis])) * 100);
  const slope = (t) => at(t + 1e-4).map((value, axis) => (value - at(t - 1e-4)[axis]) / 2e-4);
  const third = (2 * Math.PI) / steps / 3;
  const text = (point) => point.map((value) => `${n1(value)}%`).join(" ");
  const angles = Array.from({ length: steps + 1 }, (_, i) => (2 * Math.PI * i) / steps - Math.PI);
  const curves = angles.slice(1).map((to, i) => {
    const from = angles[i];
    const [first, second] = [[from, 1], [to, -1]].map(([t, sign]) => at(t).map((value, axis) => value + sign * slope(t)[axis] * third));
    return `curve to ${text(at(to))} with ${text(first)} / ${text(second)}`;
  });
  return `shape(from ${text(at(angles[0]))}, ${curves.join(", ")})`;
}

const calc = (value) => `calc(${value})`;
const far = (value) => `calc(100% - (${value}))`;
const mix = (a, b, share) => `calc((${a}) * ${share} + (${b}) * ${n1(1 - share) === 1 - share ? 1 - share : (1 - share).toFixed(2)})`;
const dip = (share) => `var(--a) * ${share}`;
const lean = (share) => `var(--s) * ${share}`;
const wide = ([width]) => `min(${width}px * var(--k), 30%)`;
const high = ([, height]) => `min(${height}px * var(--k), 34%)`;

function card({ tl, tr, br, bl, top, bottom, left, right, at }) {
  const points = [
    [calc(lean(left[0])), calc(high(tl))], [calc(wide(tl)), calc(dip(top[0]))], [`${at[0]}%`, calc(dip(top[1]))], [far(wide(tr)), calc(dip(top[2]))], [far(lean(right[0])), calc(high(tr))],
    [far(lean(right[1])), far(high(br))], [far(wide(br)), far(dip(bottom[0]))], [`${at[1]}%`, far(dip(bottom[1]))], [calc(wide(bl)), far(dip(bottom[2]))], [calc(lean(left[1])), far(high(bl))],
  ];
  const flat = (i) => [[mix(points[i][0], points[i + 1][0], 0.55), points[i][1]], [mix(points[i + 1][0], points[i][0], 0.55), points[i + 1][1]]];
  const upright = (i, j) => [[points[i][0], mix(points[i][1], points[j][1], 0.5)], [points[j][0], mix(points[j][1], points[i][1], 0.5)]];
  const handles = [
    [[points[0][0], calc(`${high(tl)} * 0.36`)], [calc(`${wide(tl)} * 0.36`), points[1][1]]], flat(1), flat(2),
    [[far(`${wide(tr)} * 0.36`), points[3][1]], [points[4][0], calc(`${high(tr)} * 0.36`)]], upright(4, 5),
    [[points[5][0], far(`${high(br)} * 0.36`)], [far(`${wide(br)} * 0.36`), points[6][1]]], flat(6), flat(7),
    [[calc(`${wide(bl)} * 0.36`), points[8][1]], [points[9][0], far(`${high(bl)} * 0.36`)]], upright(9, 0),
  ];
  const text = (point) => point.join(" ");
  return `shape(from ${text(points[0])},\n    ${points.map((_, i) => `curve to ${text(points[(i + 1) % 10])} with ${handles[i].map(text).join(" / ")}`).join(",\n    ")})`;
}

/** 卡片最下面那排按钮的底：两条直边接着第一种卡片的下半截，角的大小写死，和卡片对得上 */
function foot(shape) {
  const [, ...curves] = card(shape).replace(/min\((\d+px \* var\(--k\)), \d+%\)/g, "($1)").split(/,\n\s+/);
  const [lowRight, first, second, lowLeft] = curves.slice(5, 9);
  return `shape(from ${calc(lean(shape.left[1]))} 0px, hline to ${far(lean(shape.right[1]))},\n    vline to ${far(`${shape.br[1]}px * var(--k)`)},\n    ${[lowRight, first, second, lowLeft].join(",\n    ").replace(/\)$/, ")")}, close)`;
}

/** 一条边：[起点, …中间的点, 终点]，每个点是 [在两个角之间的百分之几, 深浅]。中间的点顺着前后两点的方向走，两头是平的，好和角接上 */
function edge(side, start, end, place) {
  const points = side.map((value, i) => (Array.isArray(value) ? value : [i ? 100 : 0, value]));
  const slope = (i) => (i === 0 || i === points.length - 1 ? 0 : (points[i + 1][1] - points[i - 1][1]) / (points[i + 1][0] - points[i - 1][0]));
  const at = ([where, deep]) => place(where <= 0 ? start : where >= 100 ? end : mix(end, start, Number((where / 100).toFixed(2))), deep);
  return points.slice(1).map((to, i) => {
    const from = points[i], reach = (to[0] - from[0]) * 0.42;
    return { from: at(from), to: at(to), first: at([from[0] + reach, from[1] + slope(i) * reach]), second: at([to[0] - reach, to[1] - slope(i + 1) * reach]) };
  });
}

function picture({ tl, tr, br, bl, top, right, bottom }, i, all) {
  const left = all[(i + all.length - 1) % all.length].right.map((value) => (Array.isArray(value) ? [value[0], 1 - value[1]] : 1 - value));
  const W = ([w]) => `min(${w}px * var(--bend, 1), 30%)`;
  const H = ([, h]) => `min(${h}px * var(--bend, 1), 30%)`;
  const deep = (value) => `var(--dip, min(16px, 3.4%)) * ${Number(Math.max(0, value).toFixed(3))}`;
  // 每条边都从左到右、从上到下写，下边和左边再倒过来
  const back = (parts) => parts.reverse().map(({ to, from, first, second }) => ({ to: from, from: to, first: second, second: first }));
  const north = edge(top, calc(W(tl)), far(W(tr)), (x, d) => [x, calc(deep(d))]);
  // 两侧短，起伏要比上下浅，不然像邮票的齿
  const east = edge(right, calc(H(tr)), far(H(br)), (y, d) => [far(deep(d * 0.8)), y]);
  const south = back(edge(bottom, calc(W(bl)), far(W(br)), (x, d) => [x, far(deep(d))]));
  const west = back(edge(left, calc(H(tl)), far(H(bl)), (y, d) => [calc(deep(d * 0.8)), y]));
  const curve = ({ to, first, second }) => `curve to ${to.join(" ")} with ${first.join(" ")} / ${second.join(" ")}`;
  const corner = (before, after, x, y, wide) => {
    const from = before.at(-1).to, to = after[0].from;
    return curve({ to, first: wide ? [x, from[1]] : [from[0], y], second: wide ? [to[0], y] : [x, to[1]] });
  };
  const pull = 0.4;
  return `shape(from ${north[0].from.join(" ")},\n    ${[
    ...north.map(curve), corner(north, east, far(`${W(tr)} * ${pull}`), calc(`${H(tr)} * ${pull}`), true),
    ...east.map(curve), corner(east, south, far(`${W(br)} * ${pull}`), far(`${H(br)} * ${pull}`), false),
    ...south.map(curve), corner(south, west, calc(`${W(bl)} * ${pull}`), far(`${H(bl)} * ${pull}`), true),
    ...west.map(curve), corner(west, north, calc(`${W(tl)} * ${pull}`), calc(`${H(tl)} * ${pull}`), false),
  ].join(",\n    ")})`;
}

/** 不认识 shape() 的浏览器用的蒙版：同一个形状，按一张 720×400 的图算好，再跟着图片拉伸 */
function pictureMask(text) {
  const [w, h] = [720, 400];
  const value = (source, size) => {
    const plain = source.replace(/var\(--bend, 1\)/g, "1").replace(/var\(--dip, min\(16px, 3\.4%\)\)/g, "16").replace(/([\d.]+)%/g, (_, share) => `${(share * size) / 100}`).replace(/([\d.]+)px/g, "$1")
      .replace(/calc\(/g, "(").replace(/min\(/g, "Math.min(");
    return Function(`return ${plain}`)();
  };
  // 一个坐标是两个用空格隔开的值，空格要在括号外面
  const split = (source) => {
    const parts = [""]; let depth = 0;
    for (const char of source.trim()) { if (char === "(") depth++; if (char === ")") depth--; if (char === " " && !depth) parts.push(""); else parts[parts.length - 1] += char; }
    return parts.filter(Boolean);
  };
  const point = (source) => { const [x, y] = split(source); return `${Math.round((value(x, w) / w) * 1000) / 10} ${Math.round((value(y, h) / h) * 1000) / 10}`; };
  const [start, ...curves] = text.slice("shape(from ".length, -1).split(/,\n\s+/);
  const path = curves.map((curve) => {
    const [to, handles] = curve.slice("curve to ".length).split(" with ");
    const [first, second] = handles.split(" / ");
    return `C${point(first)} ${point(second)} ${point(to)}`;
  }).join("");
  return `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' preserveAspectRatio='none'%3E%3Cpath d='M${point(start)}${path}z'/%3E%3C/svg%3E")`;
}

const pictures = PICTURES.map(picture);

writeFileSync(new URL("../src/app/shapes.css", import.meta.url), `/* 由 scripts/shapes.mjs 生成，不要直接改这里：改脚本里的数字，再跑 node scripts/shapes.mjs */
:root {
${PEBBLES.map((numbers, i) => `  --pebble-${i}: ${pebble(numbers)};`).join("\n")}
}

/* 里面用到 --a（上下起伏）、--s（左右起伏）、--k（角的大小），要写在用它的那一层上 */
.panel::before, .pool::before, .pool::after, .wash::after, .panel-foot::after {
  --a: min(9px, 8%); --s: 4.5px; --k: 1;
${CARDS.map((shape, i) => `  --card-${i}: ${card(shape)};`).join("\n")}
  --card-foot: ${foot(CARDS[0])};
}

/* 图片和视频：每张都是一摊不规则的水，data-shape 是第几种。--bend 是角的大小，--dip 是边上起伏的深浅，都只往里收，不会露出图片原来的直边 */
${pictures.map((shape, i) => `.picture${i ? `[data-shape="${i}"]` : ""} { clip-path: ${shape}; }`).join("\n")}
@supports not (clip-path: shape(from 0 0, curve to 1px 1px with 0 1px)) {
${pictures.map((shape, i) => `  .picture${i ? `[data-shape="${i}"]` : ""} { mask: ${pictureMask(shape)} 0 0 / 100% 100% no-repeat; }`).join("\n")}
}
`);

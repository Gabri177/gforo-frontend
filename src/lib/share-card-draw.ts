import { encode } from "uqr";
import { avatarNumber, avatarUrl, isBorrowed } from "./avatars";
import type { Lang } from "./i18n/dictionaries";
import { COVER_MARK, type CardContent } from "./share-card";
import { firstLetter } from "./utils";

/** 在浏览器里画分享图。形状和颜色都照着网站：几摊水、鹅卵石、墨水盖住的剧透。 */
export const LOOKS = ["light", "dark", "color"] as const;
export type Look = (typeof LOOKS)[number];

export type CardScene = {
  content: CardContent; title: string; board: { id: number; name: string } | null; lang: Lang;
  words: { /** 二维码旁边的话 */ scan: string; /** 正文没放完时 */ more: string; /** 回复下面，帖子标题前面的话 */ from: string };
};

type Palette = { back: string; front: string; ink: string; muted: string; raised: string; blot: string; /** 直接写在底色上的字 */ onBack: string; onBackMuted: string };
const LIGHT = { front: "#ffffff", ink: "#191a17", muted: "#666860", raised: "#f1f1ed", blot: "#26271f" };
const PALETTES: Record<Look, Palette> = {
  light: { ...LIGHT, back: "#f4f4f1", onBack: "#191a17", onBackMuted: "#666860" },
  dark: { back: "#0f100e", front: "#1a1b18", ink: "#eeeee9", muted: "#a0a399", raised: "#262823", blot: "#565950", onBack: "#eeeee9", onBackMuted: "#a0a399" },
  color: { ...LIGHT, back: "", onBack: "#ffffff", onBackMuted: "rgb(255 255 255 / 0.86)" },
};
const SIGNAL = "#ffd02b";

const WIDTH = 1080;
const EDGE = 48;
const PAD = 64;
const INNER = WIDTH - 2 * (EDGE + PAD);
const HEADER = 196;
const FOOTER = 330;

// ---------- 形状 ----------

/** 一摊水，和网站上图片的形状一样，见 globals.css 的 .picture。bend 是角的大小，dip 是边上起伏的深浅。 */
function pool(x: number, y: number, w: number, h: number, bend = 1, dip = 14): Path2D {
  const [a, b, c, d] = [Math.min(50 * bend, h * 0.33), Math.min(62 * bend, w * 0.27), Math.min(44 * bend, w * 0.24), Math.min(58 * bend, h * 0.36)];
  const [e, f, g, i] = [Math.min(46 * bend, h * 0.31), Math.min(66 * bend, w * 0.28), Math.min(48 * bend, w * 0.25), Math.min(60 * bend, h * 0.35)];
  const mix = (from: number, to: number) => from * 0.55 + to * 0.45;
  const path = new Path2D();
  const curve = (...p: [number, number, number, number, number, number]) => path.bezierCurveTo(x + p[0], y + p[1], x + p[2], y + p[3], x + p[4], y + p[5]);
  path.moveTo(x + dip * 0.15, y + a);
  curve(dip * 0.15, a * 0.36, b * 0.36, 0, b, 0);
  curve(mix(b, w * 0.56), 0, mix(w * 0.56, b), dip, w * 0.56, dip);
  curve(mix(w * 0.56, w - c), dip, mix(w - c, w * 0.56), dip * 0.1, w - c, dip * 0.1);
  curve(w - c * 0.36, dip * 0.1, w, d * 0.36, w, d);
  curve(w, (d + h - e) / 2, w - dip * 0.85, (d + h - e) / 2, w - dip * 0.85, h - e);
  curve(w - dip * 0.85, h - e * 0.36, w - f * 0.36, h - dip * 0.05, w - f, h - dip * 0.05);
  curve(mix(w - f, w * 0.45), h - dip * 0.05, mix(w * 0.45, w - f), h - dip * 0.9, w * 0.45, h - dip * 0.9);
  curve(mix(w * 0.45, g), h - dip * 0.9, mix(g, w * 0.45), h, g, h);
  curve(g * 0.36, h, dip * 0.9, h - i * 0.36, dip * 0.9, h - i);
  curve(dip * 0.9, (h - i + a) / 2, dip * 0.15, (h - i + a) / 2, dip * 0.15, a);
  path.closePath();
  return path;
}

/** 鹅卵石的四种形状直接从网站的样式里读，改了那边这里跟着变。 */
function pebble(kind: number, x: number, y: number, size: number): Path2D {
  const n = (getComputedStyle(document.documentElement).getPropertyValue(`--pebble-${kind}`).match(/-?\d*\.?\d+(?=%)/g) ?? []).map((value) => (Number(value) / 100) * size);
  const path = new Path2D();
  if (n.length < 8) path.ellipse(x + size / 2, y + size / 2, size / 2, size * 0.47, 0, 0, Math.PI * 2);
  else {
    path.moveTo(x + n[0], y + n[1]);
    // 样式里先写终点，再写两个控制点
    for (let i = 2; i + 5 < n.length; i += 6) path.bezierCurveTo(x + n[i + 2], y + n[i + 3], x + n[i + 4], y + n[i + 5], x + n[i], y + n[i + 1]);
  }
  path.closePath();
  return path;
}

/** 盖住剧透的一团墨水。 */
const blot = (x: number, y: number, w: number, h: number) => pool(x, y, w, h, h / 95, h * 0.1);

// ---------- 文字 ----------

const WIDE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Extended_Pictographic}\u3000-\u303f\uff00-\uffef▇]/u;
const NOT_FIRST = /^[，。！？；：、）》」』】〉…—～·,.!?;:)\]}%”’]/;
const NOT_LAST = /[（《「『【〈([{“‘]$/;

/** 按看得见的字切开，表情和带声调的字不会被切成两半。 */
const graphemes = (text: string) => ("Segmenter" in Intl ? Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text), ({ segment }) => segment) : Array.from(text));

/** 不能从中间换行的小块：一个英文单词，一个汉字和跟着它的标点，连着的一团墨水。 */
function unitsOf(text: string): string[] {
  const units: string[] = [];
  let last = "";
  for (const char of graphemes(text)) {
    const together = last && char !== " " && last !== " " && ((char === COVER_MARK && last === COVER_MARK) || (char !== COVER_MARK && last !== COVER_MARK && (NOT_FIRST.test(char) || NOT_LAST.test(last) || (!WIDE.test(char) && !WIDE.test(last)))));
    if (together) units[units.length - 1] += char;
    else units.push(char);
    last = char;
  }
  return units;
}

type Piece = { text: string; width: number; covered: boolean };
type Line = Piece[];

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number, size: number, max: number): { lines: Line[]; cut: boolean } {
  const measure = (unit: string): Piece => (unit.startsWith(COVER_MARK) ? { text: unit, covered: true, width: unit.length * size * 0.82 } : { text: unit, covered: false, width: ctx.measureText(unit).width });
  const lines: Line[] = [];
  for (const paragraph of text.split("\n")) {
    let line: Line = [];
    let used = 0;
    const next = () => { while (line.at(-1)?.text === " ") line.pop(); lines.push(line); line = []; used = 0; };
    for (const unit of unitsOf(paragraph)) {
      let piece = measure(unit);
      if (used + piece.width > width && line.length) next();
      if (!line.length && unit === " ") continue;
      // 比一行还长的，比如网址，只好从中间切
      if (piece.width > width && !piece.covered) {
        let part = "";
        for (const char of graphemes(unit)) {
          if (part && measure(part + char).width > width) { line = [measure(part)]; next(); part = ""; }
          part += char;
        }
        piece = measure(part);
      }
      line.push(piece);
      used += piece.width;
    }
    next();
    if (lines.length > max) break;
  }
  if (lines.length <= max) return { lines, cut: false };
  const kept = lines.slice(0, max);
  const end = kept[max - 1];
  const dots = measure("…");
  while (end.length && end.reduce((sum, { width: w }) => sum + w, dots.width) > width) end.pop();
  while (/^[，。、；：,;:\s]?$/.test(end.at(-1)?.text ?? "x")) end.pop();
  end.push(dots);
  return { lines: kept, cut: true };
}

function drawLines(ctx: CanvasRenderingContext2D, lines: Line[], x: number, y: number, size: number, leading: number, ink: string, cover: string) {
  lines.forEach((line, index) => {
    const middle = y + leading * (index + 0.5);
    let at = x;
    let run = "";
    let start = x;
    const flush = () => { if (run) { ctx.fillStyle = ink; ctx.fillText(run, start, middle); } run = ""; };
    for (const { text, width, covered } of line) {
      if (covered) {
        flush();
        ctx.fillStyle = cover;
        ctx.fill(blot(at + size * 0.08, middle - size * 0.62, width - size * 0.16, size * 1.24));
      } else {
        if (!run) start = at;
        run += text;
      }
      at += width;
    }
    flush();
  });
}

const ellipsis = (ctx: CanvasRenderingContext2D, text: string, width: number) => {
  if (ctx.measureText(text).width <= width) return text;
  const chars = graphemes(text);
  while (chars.length && ctx.measureText(`${chars.join("")}…`).width > width) chars.pop();
  return `${chars.join("").trimEnd()}…`;
};

// ---------- 图片 ----------

const WAIT_MS = 5000;
/** 匿名的人借用的头像罩着一层夜色，和 globals.css 里的 [data-anon] 一样 */
const NIGHT = "grayscale(0.55) sepia(0.35) hue-rotate(195deg) saturate(1.25) brightness(0.82) contrast(1.02)";

/** 别的网站的图要对方同意才能画进来，不同意、打不开、太慢都当作没有，不会让整张图存不下来。 */
async function loadPicture(src: string, filter = ""): Promise<HTMLImageElement | null> {
  const outside = new URL(src, location.href).origin !== location.origin;
  let address = src;
  try {
    if (!outside && /\.svg$/.test(src)) {
      // 有的浏览器画不出没写宽高的 SVG
      const text = await (await fetch(src, { signal: AbortSignal.timeout(WAIT_MS) })).text();
      address = URL.createObjectURL(new Blob([text.replace("<svg ", `<svg width="240" height="240" style="filter:${filter || "none"}" `)], { type: "image/svg+xml" }));
    }
    const image = new Image();
    image.referrerPolicy = "no-referrer";
    if (outside) image.crossOrigin = "anonymous";
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(reject, WAIT_MS);
      image.onload = () => { clearTimeout(timer); resolve(); };
      image.onerror = () => { clearTimeout(timer); reject(new Error()); };
      image.src = address;
    });
    return image.naturalWidth > 1 ? image : null;
  } catch {
    return null;
  } finally {
    if (address !== src) setTimeout(() => URL.revokeObjectURL(address), 1000);
  }
}

/** 铺满这一块，多出来的裁掉。 */
function drawCover(ctx: CanvasRenderingContext2D, image: HTMLImageElement, shape: Path2D, x: number, y: number, w: number, h: number) {
  const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
  const [width, height] = [image.naturalWidth * scale, image.naturalHeight * scale];
  ctx.save();
  ctx.clip(shape);
  ctx.drawImage(image, x + (w - width) / 2, y + (h - height) / 2, width, height);
  ctx.restore();
}

/** 二维码：挨着的格子连成一股，单独的是一滴。 */
function drawCode(ctx: CanvasRenderingContext2D, url: string, right: number, middle: number, box: number) {
  const { data, size } = encode(url, { ecc: "M", border: 0 });
  const cell = Math.max(4, Math.floor(box / size));
  const [x, y] = [Math.round(right - cell * size - 48), Math.round(middle - (cell * size) / 2)];
  const quiet = Math.max(40, cell * 4 + 8);
  ctx.fillStyle = "#ffffff";
  ctx.fill(pool(x - quiet, y - quiet, cell * size + quiet * 2, cell * size + quiet * 2, 1, 8));
  const dark = (row: number, column: number) => !!data[row]?.[column];
  ctx.beginPath();
  for (let row = 0; row < size; row++) for (let column = 0; column < size; column++) {
    if (!dark(row, column)) continue;
    const [up, down, left, next] = [dark(row - 1, column), dark(row + 1, column), dark(row, column - 1), dark(row, column + 1)];
    const r = cell / 2;
    ctx.roundRect(x + column * cell, y + row * cell, cell, cell, [up || left ? 0 : r, up || next ? 0 : r, down || next ? 0 : r, down || left ? 0 : r]);
  }
  ctx.fillStyle = "#191a17";
  ctx.fill();
  return x - quiet;
}

// ---------- 每张图都有的 ----------

const font = (weight: number, size: number, family: string) => `${weight} ${size}px ${family}`;

/** 字体和颜色。line 是网站八种颜色里的第几种。 */
async function supplies(look: Look, line: number) {
  const css = getComputedStyle(document.body);
  const sans = css.fontFamily;
  const display = `${css.getPropertyValue("--font-gabarito") || "Gabarito"}, ${sans}`;
  const accent = css.getPropertyValue(`--line-${((line - 1) % 8 + 8) % 8 + 1}`).trim() || "#2f66f0";
  await Promise.all([[800, display, "Gforo"], [700, sans, "Aa"], [400, sans, "Aa"]].map(([weight, family, text]) => document.fonts.load(font(Number(weight), 48, String(family)), String(text)).catch(() => null)));
  return { look, accent, sans, display, colors: { ...PALETTES[look], ...(look === "color" && { back: accent }) } };
}
type Supplies = Awaited<ReturnType<typeof supplies>>;

/** 底色上的几摊水，最上面的标志，右上角的一小块字。 */
function drawBack(ctx: CanvasRenderingContext2D, { look, accent, sans, display, colors }: Supplies, height: number, label: string | null) {
  ctx.fillStyle = colors.back;
  ctx.fillRect(0, 0, WIDTH, height);
  const splash = (color: string, alpha: number, shape: Path2D) => { ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.fill(shape); ctx.globalAlpha = 1; };
  if (look === "color") {
    splash("#ffffff", 0.13, pool(560, -150, 700, 560, 4.6, 40));
    splash("#000000", 0.13, pool(-190, height - 470, 760, 620, 4.8, 46));
  } else {
    splash(accent, look === "dark" ? 0.3 : 0.16, pool(600, -170, 660, 560, 4.6, 40));
    splash(SIGNAL, look === "dark" ? 0.16 : 0.5, pool(-190, height - 430, 700, 600, 4.8, 46));
  }
  const top = 104;
  ctx.fillStyle = SIGNAL;
  ctx.fill(pebble(0, EDGE + 16, top - 42, 84));
  ctx.fillStyle = "#191a17";
  ctx.textAlign = "center";
  ctx.font = font(900, 52, display);
  ctx.fillText("G", EDGE + 58, top + 2);
  ctx.textAlign = "left";
  ctx.fillStyle = colors.onBack;
  ctx.font = font(800, 54, display);
  ctx.fillText("Gforo", EDGE + 120, top + 2);
  if (!label) return;
  ctx.font = font(600, 32, sans);
  const name = ellipsis(ctx, label, 420);
  const width = ctx.measureText(name).width;
  const x = WIDTH - EDGE - 16 - width - 60;
  ctx.fillStyle = look === "color" ? "#ffffff" : colors.front;
  ctx.fill(pool(x, top - 35, width + 60, 70, 0.75, 7));
  ctx.fillStyle = look === "dark" ? colors.ink : accent;
  ctx.fillText(name, x + 30, top + 1);
}

/** 中间写字的一大张。 */
function drawSheet(ctx: CanvasRenderingContext2D, { look, colors }: Supplies, height: number) {
  ctx.save();
  ctx.shadowColor = look === "dark" ? "rgb(0 0 0 / 0.5)" : "rgb(25 26 23 / 0.12)";
  ctx.shadowBlur = 48;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = colors.front;
  ctx.fill(pool(EDGE, HEADER, WIDTH - EDGE * 2, height, 1.75, 20));
  ctx.restore();
}

function drawFace(ctx: CanvasRenderingContext2D, { colors, sans }: Supplies, face: HTMLImageElement | null, name: string, x: number, y: number, size: number) {
  const shape = pebble(name.length % 4, x, y, size);
  if (face) return drawCover(ctx, face, shape, x, y, size, size);
  ctx.fillStyle = colors.raised;
  ctx.fill(shape);
  ctx.fillStyle = colors.muted;
  ctx.textAlign = "center";
  ctx.font = font(700, 44, sans);
  ctx.fillText(firstLetter(name), x + size / 2, y + size / 2 + 2);
  ctx.textAlign = "left";
}

/** 最下面：扫码，旁边一句话和网址。 */
function drawFoot(ctx: CanvasRenderingContext2D, { colors, sans }: Supplies, height: number, path: string, words: string) {
  const left = EDGE + PAD;
  const middle = height - FOOTER / 2 + 8;
  const edge = drawCode(ctx, new URL(path, location.origin).href, WIDTH - EDGE, middle, 176);
  const room = edge - left - 24;
  ctx.fillStyle = colors.onBack;
  ctx.font = font(700, 40, sans);
  const hint = wrap(ctx, words, room, 40, 2).lines;
  const hintTop = middle - (hint.length * 54 + 50) / 2;
  drawLines(ctx, hint, left, hintTop, 40, 54, colors.onBack, colors.blot);
  ctx.fillStyle = colors.onBackMuted;
  ctx.font = font(500, 30, sans);
  ctx.fillText(ellipsis(ctx, location.host, room), left, hintTop + hint.length * 54 + 30);
}

const loadFace = (avatar: string | null) => {
  const number = avatar ? avatarNumber(avatar) : null;
  return avatar ? loadPicture(number ? avatarUrl(number) : avatar, isBorrowed(avatar) ? NIGHT : "") : null;
};

async function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("toBlob");
  return blob;
}

// ---------- 整张图 ----------

export async function drawCard({ content, title, board, lang, words }: CardScene, look: Look): Promise<Blob> {
  const [tools, face, picture] = await Promise.all([supplies(look, board?.id ?? 3), loadFace(content.avatar), content.picture ? loadPicture(content.picture) : null]);
  const { colors, sans, display } = tools;

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  const isReply = content.path.includes("reply=");

  // 先量好每一块有多高
  const length = graphemes(content.text).length;
  const size = length < 45 && !picture ? 50 : length < 140 ? 42 : 36;
  const leading = Math.round(size * 1.66);
  ctx.font = font(400, size, sans);
  const body = content.text ? wrap(ctx, content.text, INNER, size, picture ? 8 : 15) : { lines: [], cut: false };
  const titleSize = isReply ? 34 : 56;
  const titleLeading = Math.round(titleSize * 1.36);
  ctx.font = font(700, titleSize, sans);
  const heading = wrap(ctx, title.replace(/\s+/g, " "), isReply ? INNER - 72 : INNER, titleSize, isReply ? 2 : 3).lines;
  const headingHeight = heading.length * titleLeading;
  const bodyHeight = body.lines.length * leading;
  const pictureHeight = picture ? Math.round(Math.min(600, Math.max(220, (INNER * picture.naturalHeight) / picture.naturalWidth))) : 0;
  const face_ = 96;
  const parts = [
    isReply ? 0 : headingHeight + 34, face_, bodyHeight && bodyHeight + 34, pictureHeight && pictureHeight + 40, isReply ? headingHeight + 44 + 62 + 40 : 0,
  ];
  const panelHeight = PAD + parts.reduce((sum, part) => sum + part, 0) + PAD - 6;
  const height = Math.round(HEADER + panelHeight + FOOTER);
  canvas.width = WIDTH;
  canvas.height = height;
  ctx.textBaseline = "middle";

  drawBack(ctx, tools, height, board?.name ?? null);

  // 中间一大张
  const left = EDGE + PAD;
  let y = HEADER;
  drawSheet(ctx, tools, panelHeight);
  y += PAD;

  if (!isReply) {
    ctx.font = font(700, titleSize, sans);
    drawLines(ctx, heading, left, y, titleSize, titleLeading, colors.ink, colors.blot);
    y += headingHeight + 34;
  }

  drawFace(ctx, tools, face, content.name, left, y, face_);
  const floor = content.floor ? `${content.floor}F` : "";
  ctx.font = font(800, 48, display);
  const floorWidth = floor ? ctx.measureText(floor).width : 0;
  ctx.fillStyle = colors.muted;
  if (floor) ctx.fillText(floor, left + INNER - floorWidth, y + 34);
  ctx.fillStyle = colors.ink;
  ctx.font = font(700, 37, sans);
  ctx.fillText(ellipsis(ctx, content.name, INNER - face_ - 28 - (floorWidth && floorWidth + 24)), left + face_ + 28, y + 29);
  const date = new Date(content.time);
  ctx.fillStyle = colors.muted;
  ctx.font = font(400, 28, sans);
  if (!Number.isNaN(date.getTime())) ctx.fillText(new Intl.DateTimeFormat(lang === "zh" ? "zh-CN" : "en", { dateStyle: "long" }).format(date), left + face_ + 28, y + 73);
  y += face_;

  if (bodyHeight) {
    ctx.font = font(400, size, sans);
    drawLines(ctx, body.lines, left, y + 28, size, leading, colors.ink, colors.blot);
    y += bodyHeight + 34;
  }
  if (picture) {
    drawCover(ctx, picture, pool(left, y + 26, INNER, pictureHeight, 1.1, 14), left, y + 26, INNER, pictureHeight);
    y += pictureHeight + 40;
  }
  if (isReply) {
    ctx.fillStyle = colors.raised;
    ctx.fill(pool(left - 8, y + 36, INNER + 16, headingHeight + 106, 0.95, 11));
    ctx.fillStyle = colors.muted;
    ctx.font = font(500, 26, sans);
    ctx.fillText(words.from, left + 32, y + 82);
    ctx.font = font(700, titleSize, sans);
    drawLines(ctx, heading, left + 32, y + 106, titleSize, titleLeading, colors.ink, colors.blot);
  }

  drawFoot(ctx, tools, height, content.path, body.cut ? words.more : words.scan);
  return toBlob(canvas);
}

// ---------- 年度报告 ----------

/** 字都在外面写好了，这里只管画。badges 是徽章图案的地址。 */
export type YearScene = {
  path: string; name: string; avatar: string | null; /** 右上角 */ label: string; heading: string; /** 名字下面的一句 */ note: string;
  numbers: { value: string; label: string }[]; lines: { label: string; value: string }[]; badges: string[]; scan: string;
};
/** 用八种颜色里的第几种 */
export const YEAR_LINE = 6;
const BADGES = 7;

export async function drawYear({ path, name, avatar, label, heading, note, numbers, lines, badges, scan }: YearScene, look: Look): Promise<Blob> {
  const [tools, face, ...art] = await Promise.all([supplies(look, YEAR_LINE), loadFace(avatar), ...badges.slice(0, BADGES).map((src) => loadPicture(src))]);
  const { colors, sans, display, accent } = tools;
  const medals = art.filter((image) => image !== null);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");

  const [cell, row, gap, medal] = [158, 122, 18, 96];
  const panelHeight = PAD + 96 + 40 + 110 + 20 + Math.ceil(numbers.length / 2) * cell + 16 + lines.length * (row + gap) + (medals.length ? medal + 34 : 0) + PAD - gap;
  const height = Math.round(HEADER + panelHeight + FOOTER);
  canvas.width = WIDTH;
  canvas.height = height;
  ctx.textBaseline = "middle";
  drawBack(ctx, tools, height, label);
  drawSheet(ctx, tools, panelHeight);

  const left = EDGE + PAD;
  let y = HEADER + PAD;
  drawFace(ctx, tools, face, name, left, y, 96);
  ctx.fillStyle = colors.ink;
  ctx.font = font(700, 37, sans);
  ctx.fillText(ellipsis(ctx, name, INNER - 124), left + 124, y + 29);
  ctx.fillStyle = colors.muted;
  ctx.font = font(400, 28, sans);
  ctx.fillText(ellipsis(ctx, note, INNER - 124), left + 124, y + 73);
  y += 96 + 40;

  ctx.fillStyle = colors.ink;
  ctx.font = font(900, 96, display);
  ctx.fillText(ellipsis(ctx, heading, INNER), left - 4, y + 55);
  y += 110 + 20;

  numbers.forEach(({ value, label: what }, index) => {
    const x = left + (index % 2) * (INNER / 2);
    const top = y + Math.floor(index / 2) * cell;
    ctx.fillStyle = look === "dark" ? colors.ink : accent;
    ctx.font = font(800, 78, display);
    ctx.fillText(ellipsis(ctx, value, INNER / 2 - 24), x, top + 44);
    ctx.fillStyle = colors.muted;
    ctx.font = font(500, 30, sans);
    ctx.fillText(ellipsis(ctx, what, INNER / 2 - 24), x + 2, top + 108);
  });
  y += Math.ceil(numbers.length / 2) * cell + 16;

  for (const { label: what, value } of lines) {
    ctx.fillStyle = colors.raised;
    ctx.fill(pool(left - 8, y, INNER + 16, row, 0.95, 9));
    ctx.fillStyle = colors.muted;
    ctx.font = font(500, 26, sans);
    ctx.fillText(ellipsis(ctx, what, INNER - 56), left + 30, y + 38);
    ctx.fillStyle = colors.ink;
    ctx.font = font(700, 36, sans);
    ctx.fillText(ellipsis(ctx, value.replace(/\s+/g, " "), INNER - 56), left + 30, y + 82);
    y += row + gap;
  }
  medals.forEach((image, index) => ctx.drawImage(image, left + index * (medal + 24), y + 16, medal, medal));

  drawFoot(ctx, tools, height, path, scan);
  return toBlob(canvas);
}

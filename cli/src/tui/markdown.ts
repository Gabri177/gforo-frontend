import { clean, cleanLine } from "./engine/clean.ts";
import { fit, textWidth } from "./engine/width.ts";
import { type Line, lineText, type Span, span, wrap } from "./rich.ts";
import type { Words } from "./words.ts";

/** 正文里能打开的东西。href 是完整的网址，只会是 http 或 https */
export type Thing = { kind: "link" | "picture" | "video" | "audio" | "file" | "post"; href: string; label: string; /** 是不是这个论坛自己的 */ own: boolean; post?: number };
/** 一段：可能是标题、列表的一项、引用、代码 */
type Paragraph = { spans: Span[]; /** 每行前面的，第一行可以不一样 */ first?: Span[]; rest?: Span[]; code?: boolean };
export type Rich = { paragraphs: Paragraph[]; things: Thing[]; /** 有盖住的 */ covered: boolean };
export type Reading = {
  site: string; words: Words;
  /** 私信里没有排版，写什么就是什么，只认链接和文件 */
  plain?: boolean;
  /** 剧透打开了 */
  revealed?: boolean;
  /** 我的名字，@ 到我时亮一点 */
  me?: string;
};

const VIDEO = /\.(mp4|webm|mov|m4v)$/i, AUDIO = /\.(mp3|m4a|wav|ogg|flac|aac)$/i;
const LINK = /(!?)\[([^\]\n]{0,300})\]\(\s*<?([^\s)<>]{1,2000}(?:\([^\s)]*\)[^\s)]*)?)>?(?:\s+"([^"\n]{0,200})")?\s*\)/y;
const ADDRESS = /https?:\/\/[^\s<>"'`，。；！？、（）《》「」【】\u3000]+/iy;
const TOPIC = /[#＃][\p{L}\p{M}\p{N}_]{1,30}/uy, MENTION = /@[\p{L}\p{N}_-]{1,20}/uy;
/** 一篇最多排这么多字、这么多段，再多的不是给人看的 */
const MOST = 40_000, MOST_PARAGRAPHS = 2000;

/** 只留 http 和 https；站内的写成完整的网址。别的（javascript:、file: 之类）一律不要 */
export function safeAddress(href: string, site: string): URL | null {
  try {
    const url = new URL(href, `${site}/`);
    return (url.protocol === "http:" || url.protocol === "https:") && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

function thingOf(href: string, label: string, picture: boolean, size: string | undefined, { site, words }: Reading): Thing | null {
  const url = safeAddress(href, site);
  if (!url) return null;
  const own = url.origin === new URL(site).origin, name = cleanLine(label);
  const post = own ? /^\/(?:[a-z]{2}\/)?post\/(\d+)$/.exec(url.pathname) : null;
  if (post) return { kind: "post", href: url.href, label: name || words.post, own, post: Number(post[1]) };
  const dimensions = /^#(\d{1,5})x(\d{1,5})$/.exec(url.hash);
  if (own) url.hash = dimensions ? "" : url.hash;
  const file = own && url.pathname.startsWith("/file/");
  if (picture) return { kind: "picture", href: url.href, own, label: [words.picture, name, dimensions && `${dimensions[1]}×${dimensions[2]}`].filter(Boolean).join(" ") };
  if (file) return { kind: VIDEO.test(name) ? "video" : AUDIO.test(name) ? "audio" : "file", href: url.href, own, label: [name || words.file, size && cleanLine(size)].filter(Boolean).join("  ") };
  return { kind: "link", href: url.href, label: name, own };
}

const SIGN: Record<Thing["kind"], string> = { link: "↗", picture: "▧", video: "▸", audio: "♪", file: "↧", post: "»" };

function thingSpans(thing: Thing, shown: boolean): Span[] {
  if (thing.kind === "link") {
    const host = new URL(thing.href).host;
    // 名字和真正去的地方不一样时，两个都写出来，不会被骗
    return shown ? [span(thing.label, "link", { underline: true }), span(` ${SIGN.link}${host}`, "muted")] : [span(thing.href, "link", { underline: true })];
  }
  return [span(`${SIGN[thing.kind]} ${thing.label}`, "link", { underline: true })];
}

/** 一行里的：粗、斜、删除、代码、链接、剧透、话题、@ */
function inline(text: string, reading: Reading, things: Thing[], base: Omit<Span, "text">, state: { covered: boolean }): Span[] {
  const spans: Span[] = [];
  let plain = "", bold = base.bold ?? false, italic = base.italic ?? false, strike = base.strike ?? false, hidden = false;
  const look = (): Omit<Span, "text"> => ({ ...base, bold, italic, strike });
  const push = (piece: Span[]) => {
    if (plain) spans.push({ ...look(), text: plain });
    plain = "";
    spans.push(...piece);
  };
  /** 盖住的话返回 true；打开了的照常往下排，只是记着这里有过 */
  const cover = () => {
    state.covered = true;
    if (!reading.revealed) push([span("▇▇▇", "muted")]);
    return !reading.revealed;
  };
  for (let i = 0; i < text.length;) {
    const char = text[i], two = text.slice(i, i + 2);
    if (!reading.plain) {
      if (char === "\\" && /[!-/:-@[-`{-~]/.test(text[i + 1] ?? "")) { plain += text[i + 1]; i += 2; continue; }
      if (char === "`") {
        const run = /^`+/.exec(text.slice(i))?.[0] ?? "`", end = text.indexOf(run, i + run.length);
        if (end > 0) { push([span(` ${text.slice(i + run.length, end).trim()} `, "ink", { on: "raised" })]); i = end + run.length; continue; }
      }
      if (two === "||" && text[i + 2] && text[i + 2] !== "|") {
        const end = text.indexOf("||", i + 2);
        if (!hidden && end > i + 2 && !/\s/.test(text[i + 2]) && !/\s/.test(text[end - 1])) {
          if (cover()) { i = end + 2; continue; }
          hidden = true;
          i += 2;
          continue;
        }
        if (hidden) { hidden = false; i += 2; continue; }
      } else if (two === "||" && hidden) { hidden = false; i += 2; continue; }
      if ((two === "**" || two === "__") && (bold ? text[i - 1] !== " " : text.indexOf(two, i + 2) > 0 && !/\s/.test(text[i + 2] ?? " "))) { push([]); bold = !bold; i += 2; continue; }
      if (two === "~~" && (strike || text.indexOf("~~", i + 2) > 0)) { push([]); strike = !strike; i += 2; continue; }
      if (char === "*" && two !== "**" && (italic ? text[i - 1] !== " " : text.indexOf("*", i + 1) > 0 && !/\s/.test(text[i + 1] ?? " "))) { push([]); italic = !italic; i += 1; continue; }
    }
    if (char === "!" || char === "[") {
      LINK.lastIndex = i;
      const found = LINK.exec(text);
      const thing = found && thingOf(found[3], found[2], found[1] === "!", found[4], reading);
      // 私信里只有站内的文件和帖子才是记号，别的照原样
      if (found && thing && (!reading.plain || thing.own)) {
        things.push(thing);
        push(thingSpans(thing, thing.label !== ""));
        i += found[0].length;
        continue;
      }
    }
    if ((char === "h" || char === "H") && !/[A-Za-z0-9]/.test(text[i - 1] ?? " ")) {
      ADDRESS.lastIndex = i;
      const found = ADDRESS.exec(text)?.[0].replace(/[.,;:!?)\]}*_~|]+$/, "");
      const thing = found && thingOf(found, "", false, undefined, reading);
      if (found && thing) {
        things.push(thing);
        push(thingSpans(thing, false));
        i += found.length;
        continue;
      }
    }
    if ((char === "#" || char === "＃") && !/[A-Za-z0-9_/&#＃.=?]/.test(text[i - 1] ?? " ")) {
      TOPIC.lastIndex = i;
      const found = TOPIC.exec(text)?.[0];
      if (found && /\p{L}/u.test(found)) { push([{ ...look(), text: found, role: "accent" }]); i += found.length; continue; }
    }
    if (char === "@" && !/[A-Za-z0-9_@/.]/.test(text[i - 1] ?? " ")) {
      MENTION.lastIndex = i;
      const found = MENTION.exec(text)?.[0];
      const mine = reading.me && found?.toLowerCase().startsWith(`@${reading.me.toLowerCase()}`);
      if (found) { const said = mine ? found.slice(0, reading.me!.length + 1) : found; push([{ ...look(), text: said, role: mine ? "fresh" : "accent", bold: Boolean(mine) || bold }]); i += said.length; continue; }
    }
    plain += char;
    i++;
  }
  push([]);
  return spans;
}

/** 读一篇正文。不认识的写法照原样显示，绝不会出错。 */
export function read(source: string | null, reading: Reading): Rich {
  const text = clean(source).slice(0, MOST).replace(/\n+$/, ""), things: Thing[] = [], paragraphs: Paragraph[] = [], state = { covered: false };
  const line = (raw: string, base: Omit<Span, "text"> = {}) => inline(raw, reading, things, base, state);
  if (reading.plain) return { paragraphs: text.split("\n").slice(0, MOST_PARAGRAPHS).map((raw) => ({ spans: line(raw) })), things, covered: false };
  let fence = "", blank = false;
  for (const raw of text.split("\n")) {
    if (paragraphs.length >= MOST_PARAGRAPHS) break;
    const mark = /^\s{0,3}(`{3,}|~{3,})/.exec(raw)?.[1];
    if (fence) {
      if (mark && mark.startsWith(fence) && raw.trim() === mark) fence = "";
      else paragraphs.push({ spans: [span(raw.replace(/\s+$/, "") || " ", "ink", { on: "raised" })], first: [span("⡇ ", "faint", { on: "raised" })], rest: [span("⡇ ", "faint", { on: "raised" })], code: true });
      continue;
    }
    if (mark) { fence = mark; continue; }
    if (!raw.trim()) { blank = paragraphs.length > 0; continue; }
    if (blank) paragraphs.push({ spans: [] });
    blank = false;
    const quote = /^\s{0,3}((?:>\s?)+)(.*)$/.exec(raw), heading = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*$/.exec(raw), item = /^(\s*)([-*+]|\d{1,9}[.)])\s+(\[[ xX]\]\s+)?(.*)$/.exec(raw);
    if (/^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(raw)) paragraphs.push({ spans: [span("⠤⠤⠤⠤⠤⠤⠤⠤", "faint")] });
    else if (quote) { const bar = [span("⡇ ", "faint")]; paragraphs.push({ spans: line(quote[2], { role: "muted" }), first: bar, rest: bar }); }
    else if (heading) paragraphs.push({ spans: line(heading[2], { role: "accent", bold: true }) });
    else if (item) {
      const deep = " ".repeat(Math.min(8, Math.floor(item[1].length / 2) * 2)), sign = item[3] ? (/x/i.test(item[3]) ? "✓ " : "◦ ") : /\d/.test(item[2]) ? `${item[2]} ` : "‣ ";
      paragraphs.push({ spans: line(item[4]), first: [span(deep + sign, "accent")], rest: [span(" ".repeat(deep.length + textWidth(sign)))] });
    } else paragraphs.push({ spans: line(raw) });
  }
  return { paragraphs, things, covered: state.covered };
}

/** 用一行说个大概：提醒里、动静里用。剧透还是盖着，图片只写名字 */
export const brief = (source: string | null | undefined, reading: Reading): string => cleanLine(layout(read(source ?? null, reading), 200).slice(0, 4).map(lineText).join(" ")).slice(0, 300);

export function layout({ paragraphs }: Pick<Rich, "paragraphs">, width: number): Line[] {
  return paragraphs.flatMap(({ spans, first = [], rest = [], code }): Line[] => {
    if (!spans.length) return [{ spans: [] }];
    const used = first.reduce((sum, { text }) => sum + textWidth(text), 0);
    // 代码不折行，折了就看不懂了，放不下的截掉；完整的可以复制
    if (code) return [{ spans: [...first, { ...spans[0], text: fit(spans[0].text, Math.max(2, width - used)) }], on: "raised" }];
    return wrap(spans, width - used).map((row, index) => ({ spans: [...(index === 0 ? first : rest), ...row] }));
  });
}

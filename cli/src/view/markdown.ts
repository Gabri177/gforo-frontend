import { bold, cyan, dim, indent, italic, join, lines, show, strike, underline, type Shown } from "../text/style.ts";
import { w } from "../text/words.ts";

/** 盖住剧透用的，和网站的列表里一样 */
const COVER = "▇▇▇";
/** 链接后面的地址，里面可以再有一层括号，也可以带一句说明 */
const target = (name: string) => String.raw`\(\s*<?(?<${name}>[^()\s<>]*(?:\([^()\s]*\)[^()\s<>]*)*)>?(?:\s+"[^"\n]*")?\s*\)`;
const INLINE = new RegExp([
  String.raw`(?<ticks>\x60+)(?<code>[^\x60]|[^\x60].*?[^\x60])\k<ticks>(?!\x60)`,
  String.raw`!\[(?<alt>[^\]\n]*)\]${target("src")}`,
  String.raw`\[(?<label>[^\]\n]+)\]${target("href")}`,
  String.raw`\|\|(?=\S)(?<spoiler>[^\n]*?\S)\|\|`,
  String.raw`(?<!\*)\*\*(?=\S)(?<strong>[^\n]*?\S)\*\*`,
  String.raw`~~(?=\S)(?<gone>[^\n]*?\S)~~`,
  String.raw`(?<![\w*])[*_](?=[^\s*_])(?<em>[^*_\n]*[^\s*_])[*_](?![\w*])`,
  String.raw`(?<url>https?:\/\/[^\s<>"'）。，、]+[^\s<>"'）。，、.,;:!?)])`,
  String.raw`(?<![\w/&])(?<tag>[#@][\p{L}\p{N}_-]{1,40})`,
].join("|"), "gu");

export type MarkdownOptions = { site: string; room: number; spoilers?: boolean; before?: Shown };
const VIDEO = /\.(mp4|webm|mov|m4v|mkv)$/i, SOUND = /\.(mp3|m4a|ogg|wav|flac|aac)$/i;
const absolute = (address: string, site: string) => (address.startsWith("/") && !address.startsWith("//") ? site + address : address);

function inline(text: string, options: MarkdownOptions, depth = 0): Shown {
  if (depth > 4) return show`${text}`;
  const parts: Shown[] = [];
  let at = 0;
  // 空格要留着，所以普通的字不走 show 的压成一行
  const plain = (part: string) => { if (part) parts.push(lines(part.replace(/\\([\\`*_{}[\]()#+.!|~>-])/g, "$1"))); };
  for (const found of text.matchAll(INLINE)) {
    plain(text.slice(at, found.index));
    at = found.index + found[0].length;
    const g = found.groups!, inside = (value: string) => inline(value, options, depth + 1);
    if (g.code !== undefined) parts.push(cyan(g.code));
    else if (g.src !== undefined) parts.push(show`${dim(`[${g.alt ? `${w.upload.picture}: ${g.alt}` : w.upload.picture}]`)} ${underline(absolute(g.src, options.site))}`);
    else if (g.href !== undefined) {
      const kind = g.href.startsWith("/file/") ? (VIDEO.test(g.label!) ? w.upload.video : SOUND.test(g.label!) ? w.upload.sound : w.upload.file) : null;
      const address = absolute(g.href, options.site);
      parts.push(kind ? show`${dim(`[${kind}: ${g.label}]`)} ${underline(address)}` : g.label === address ? underline(address) : show`${inside(g.label!)} (${underline(address)})`);
    } else if (g.spoiler !== undefined) parts.push(options.spoilers ? inside(g.spoiler) : dim(COVER));
    else if (g.strong !== undefined) parts.push(bold(inside(g.strong)));
    else if (g.gone !== undefined) parts.push(strike(inside(g.gone)));
    else if (g.em !== undefined) parts.push(italic(inside(g.em)));
    else if (g.url !== undefined) parts.push(underline(g.url));
    else if (g.tag !== undefined) parts.push(cyan(g.tag));
  }
  plain(text.slice(at));
  return join(parts, "");
}
export const hasSpoiler = (text: string): boolean => /\|\|(?=\S)[^\n]*?\S\|\|/.test(text);

/** 帖子、回复的正文。只认网站上常用的写法，不认识的原样给看。 */
export function markdown(text: string, options: MarkdownOptions): Shown {
  const { room, before = show`  ` } = options, out: Shown[] = [];
  const put = (value: Shown, lead: Shown = before) => { out.push(indent(value, room, lead)); };
  let fence: string | null = null, gap = false;
  for (const line of text.replace(/\r\n?/g, "\n").trim().split("\n")) {
    const mark = /^\s{0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (fence) {
      if (mark?.startsWith(fence)) { fence = null; continue; }
      // 代码不折行，终端自己会折，复制出来才是对的
      out.push(show`${before}${dim("│")} ${cyan(lines(line))}`);
      continue;
    }
    if (mark) { fence = mark; continue; }
    if (!line.trim()) { if (out.length && !gap) out.push(indent(show``, room, before)); gap = true; continue; }
    gap = false;
    let found: RegExpExecArray | null;
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) put(dim("─".repeat(Math.min(24, room - before.width))));
    else if ((found = /^\s{0,3}#{1,6}\s+(.*?)\s*#*$/.exec(line))) put(bold(inline(found[1]!, options)));
    else if ((found = /^\s*((?:>\s?)+)(.*)$/.exec(line))) put(dim(inline(found[2]!, options)), show`${before}${dim("▏")} `);
    else if ((found = /^(\s*)([-*+]|\d{1,9}[.)])\s+(.*)$/.exec(line))) {
      const deep = lines("  ".repeat(Math.min(3, Math.floor(found[1]!.replace(/\t/g, "  ").length / 2)))), bullet = /\d/.test(found[2]!) ? found[2]! : "·";
      const task = /^\[([ xX])\]\s+(.*)$/.exec(found[3]!), body = inline(task ? task[2]! : found[3]!, options);
      const first = show`${before}${deep}${dim(bullet)} `;
      out.push(indent(task ? show`${task[1] === " " ? "☐" : "☑"} ${body}` : body, room, lines(" ".repeat(first.width)), { first }));
    } else put(inline(line, options));
  }
  return join(out);
}

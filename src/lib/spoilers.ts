/**
 * 正文里的 ||剧透||。页面上盖住的、摘要里换成方块的，都以这里找到的为准，所以不会一处盖住、另一处露出来。
 * 刚好两根竖线才算；开头那对后面、结尾那对前面不能是空格（a || b 不算）。代码、表格和链接的地址里不算，也不会跨过空行、列表的下一项。
 */
export type Spoiler = { /** 开头那对竖线的位置 */ start: number; /** 结尾那对竖线之后 */ end: number };

/** 列表摘要里，剧透换成这个。 */
export const COVER = "▇▇▇";

const BLANK = /^[\s>]*$/;
/** 列表的一项、标题，都是新的一段 */
const NEW_BLOCK = /^[\s>]*(?:[-*+]|\d{1,9}[.)]|#{1,6})\s/;
const FENCE = /^(?:[\s>]|[-*+]\s|\d{1,9}[.)]\s)*(`{3,}(?!.*`)|~{3,})/;
/** 表格第二行的 |---|---| */
const TABLE_RULE = /^(?=[^-]*-)[\s>]*(?:\|\s*)?:?-+:?\s*(?:\|\s*:?-+:?\s*)*(?:\|\s*)?$/;
/** 链接的地址，里面可以再有一层括号 */
const TARGET = /\]\([^()\n]*(?:\([^()\n]*\)[^()\n]*)*\)/y;
const isSpace = (char: string | undefined) => char === undefined || /\s/.test(char);

/** 切成一段一段，代码块和表格不要。 */
function blocksOf(text: string): [start: number, end: number][] {
  const blocks: [number, number][] = [];
  let start = -1;
  let at = 0;
  let before = "";
  let fence = "";
  let table = false;
  const close = (end: number) => { if (start >= 0 && end > start) blocks.push([start, end]); start = -1; };
  for (const line of text.split("\n")) {
    const lineStart = at;
    at += line.length + 1;
    if (fence) {
      const mark = /^[\s>]*(`{3,}|~{3,})\s*$/.exec(line)?.[1];
      if (mark?.startsWith(fence)) fence = "";
      continue;
    }
    fence = FENCE.exec(line)?.[1] ?? "";
    if (fence || BLANK.test(line)) {
      close(lineStart);
      table = false;
    } else if (!table) {
      if (start >= 0 && before.includes("|") && line.includes("|") && TABLE_RULE.test(line)) {
        close(lineStart - before.length - 1);
        table = true;
      } else {
        if (NEW_BLOCK.test(line)) close(lineStart);
        if (start < 0) start = lineStart;
      }
    }
    before = line;
  }
  close(text.length);
  return blocks;
}

/** 从 i 开始，同一个字连着有几个。 */
function runAt(text: string, i: number): number {
  let end = i;
  while (text[end] === text[i]) end++;
  return end - i;
}

export function spoilersIn(text: string): Spoiler[] {
  if (!text.includes("||")) return [];
  const found: Spoiler[] = [];
  for (const [from, end] of blocksOf(text)) {
    let open = -1;
    for (let i = from; i < end;) {
      const char = text[i];
      if (char === "\\") i += 2;
      else if (char === "`") {
        // 行内代码：找一串一样长的反引号，中间的都跳过
        const run = runAt(text, i);
        let next = i + run;
        while (next < end && !(text[next] === "`" && runAt(text, next) === run)) next += text[next] === "`" ? runAt(text, next) : 1;
        i = next < end ? next + run : i + run;
      } else if (char === "]" && text[i + 1] === "(") {
        TARGET.lastIndex = i;
        i += TARGET.exec(text)?.[0].length ?? 1;
      } else if (char === "|") {
        const run = runAt(text, i);
        if (run === 2 && open >= 0 && !isSpace(text[i - 1])) {
          found.push({ start: open, end: i + 2 });
          open = -1;
        } else if (run === 2 && open < 0 && i + 2 < end && !isSpace(text[i + 2])) open = i;
        i += run;
      } else i++;
    }
  }
  return found;
}

/** 把每一处剧透，连同两边的竖线，换成别的。 */
function replace(text: string, by: (inside: string) => string): string {
  let result = "";
  let done = 0;
  for (const { start, end } of spoilersIn(text)) {
    result += text.slice(done, start) + by(text.slice(start + 2, end - 2));
    done = end;
  }
  return result + text.slice(done);
}

/** 不能露出剧透的地方用：摘要、通知、缩略图、分享的图片。 */
export const hideSpoilers = (text: string, cover = COVER) => replace(text, () => cover);

/** 排版之前先换成的记号，正常内容里不会有这两个字。见 components/post/markdown.tsx */
export const SPOILER_START = "\ue1f0";
export const SPOILER_END = "\ue1f1";
export const markSpoilers = (text: string) => replace(text.replace(/[\ue1f0\ue1f1]/g, ""), (inside) => SPOILER_START + inside + SPOILER_END);

/** 编辑框里选中的字盖起来。选了好几行就一行一行地盖，列表和引用前面的记号留在外面。 */
export function coverLines(selected: string): [before: string, inside: string, after: string] {
  const parts = (line: string) => /^(\s*(?:>\s?)*(?:(?:[-*+]|\d{1,9}[.)]|#{1,6})\s+)?)(.*?)(\s*)$/.exec(line)?.slice(1) ?? ["", line, ""];
  if (!selected.includes("\n")) {
    const [before, inside, after] = parts(selected);
    return [`${before}||`, inside, `||${after}`];
  }
  return ["", selected.split("\n").map((line) => { const [before, inside, after] = parts(line); return inside ? `${before}||${inside}||${after}` : line; }).join("\n"), ""];
}

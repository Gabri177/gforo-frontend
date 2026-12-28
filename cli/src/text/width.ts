/** 在终端里占几格。中文、日文、韩文和表情占两格，附加符号不占。带着颜色的字也能量，颜色不占格。 */
const WIDE = /^[\u1100-\u115f\u231a\u231b\u2329\u232a\u23e9-\u23ec\u23f0\u23f3\u2e80-\u303e\u3041-\u33ff\u3400-\u4dbf\u4e00-\ua4cf\ua960-\ua97c\uac00-\ud7a3\uf900-\ufaff\ufe10-\ufe19\ufe30-\ufe6f\uff01-\uff60\uffe0-\uffe6\u{16fe0}-\u{18aff}\u{1b000}-\u{1b2ff}\u{1f200}-\u{1f265}\u{20000}-\u{3fffd}]/u;
const EMOJI = /^(?:\p{Emoji_Presentation}|\p{Regional_Indicator}{2})|\ufe0f/u;
const NOTHING = /^[\p{M}\p{Cc}\p{Cf}\u200b-\u200f]+$/u;
const PLAIN = /^[\u0020-\u007e]*$/;
/** 只认得自己加的颜色。别人的字里的控制符早就去掉了，见 safe.ts */
export const COLOUR = /\u001b\[[0-9;]*m/g;
const segmenter = new Intl.Segmenter();

/** 一个一个地拆，拼在一起的表情、带声调的字母算一个。 */
export const letters = (text: string): string[] => (PLAIN.test(text) ? [...text] : Array.from(segmenter.segment(text), ({ segment }) => segment));
export const cells = (letter: string): number => (letter.length === 1 && letter >= " " && letter <= "~" ? 1 : NOTHING.test(letter) ? 0 : WIDE.test(letter) || EMOJI.test(letter) ? 2 : 1);

export function width(text: string): number {
  if (PLAIN.test(text)) return text.length;
  let sum = 0;
  for (const letter of letters(text.replace(COLOUR, ""))) sum += cells(letter);
  return sum;
}

/** 太长的截断，加上 …；pad：短的补空格，用来对齐。只给没有颜色的一行字用。 */
export function fit(text: string, room: number, pad = false): string {
  const has = width(text);
  if (has <= room) return pad ? text + " ".repeat(room - has) : text;
  if (room < 1) return "";
  let used = 0, kept = "";
  for (const letter of letters(text)) {
    const size = cells(letter);
    if (used + size > room - 1) break;
    used += size;
    kept += letter;
  }
  return `${kept.trimEnd()}…${pad ? " ".repeat(Math.max(0, room - 1 - width(kept.trimEnd()))) : ""}`;
}

/** 不能放在一行开头的标点，和不能放在一行结尾的 */
const NOT_FIRST = /^[，。、；：？！…—～）】》〉」』”’％·,.;:?!)\]}%]/;
const NOT_LAST = /^[（【《〈「『“‘([{#@]$/;
/**
 * 按宽度折行。英文不从单词中间断，中文到边就折，标点不会跑到行首。颜色跨行时，每一行自己开、自己关。
 * 比一行还长的一串（多半是网址）：keep 就整串放在一行里交给终端，这样还能点、能复制；不然硬断开。
 */
export function wrap(text: string, room: number, { keep = false } = {}): string[] {
  const most = Math.max(2, room);
  return text.split("\n").flatMap((line) => (width(line) <= most ? [line] : wrapLine(line, most, keep)));
}

type Bit = { text: string; size: number; colour?: boolean };
function wrapLine(line: string, room: number, keep: boolean): string[] {
  const bits: Bit[] = [];
  let at = 0;
  const plain = (part: string) => { for (const letter of letters(part)) bits.push({ text: letter, size: cells(letter) }); };
  for (const found of line.matchAll(COLOUR)) {
    plain(line.slice(at, found.index));
    bits.push({ text: found[0], size: 0, colour: true });
    at = found.index + found[0].length;
  }
  plain(line.slice(at));

  // 先切成不能断开的小段：一个英文单词、一个汉字（后面跟着的标点算在一起）、一串空格。开始的颜色跟着后面的字走，结束的跟着前面的
  const chunks: Bit[][] = [];
  let last: Bit | undefined, held: Bit[] = [];
  for (const bit of bits) {
    if (bit.colour) {
      (closes(bit.text) && !held.length ? chunks.at(-1) ?? held : held).push(bit);
      continue;
    }
    const joined = last !== undefined && ((last.text !== " " && NOT_FIRST.test(bit.text) && bit.size > 0) || NOT_LAST.test(last.text) || (last.size < 2 && bit.size < 2 && (last.text === " ") === (bit.text === " ")));
    if (joined) chunks[chunks.length - 1]!.push(...held, bit); else chunks.push([...held, bit]);
    held = [];
    last = bit;
  }
  if (held.length) chunks.push(held);

  const lines: Bit[][] = [];
  let now: Bit[] = [], used = 0;
  const next = () => { lines.push(now); now = []; used = 0; };
  for (const chunk of chunks) {
    const size = chunk.reduce((sum, bit) => sum + bit.size, 0);
    const blank = chunk.every((bit) => bit.colour || bit.text === " ");
    if (used + size > room && blank) {
      // 折行的地方不留空格，颜色要留下
      now.push(...chunk.filter((bit) => bit.colour));
      next();
      continue;
    }
    if (used + size > room && used > 0) next();
    if (size > room && !keep) {
      for (const bit of chunk) {
        if (used + bit.size > room) next();
        now.push(bit);
        used += bit.size;
      }
    } else {
      now.push(...chunk);
      used += size;
    }
  }
  if (now.length) next();

  let open: string[] = [];
  return lines.filter((bitsOfLine) => bitsOfLine.length).map((bitsOfLine) => {
    const before = open.join("");
    for (const bit of bitsOfLine) if (bit.colour) open = after(open, bit.text);
    return before + bitsOfLine.map((bit) => bit.text).join("").replace(/ +$/, "") + open.map(closing).reverse().join("");
  });
}

const CLOSED_BY: Record<string, string> = { "1": "22", "2": "22", "3": "23", "4": "24", "7": "27", "9": "29" };
const ENDS = ["0", "", "22", "23", "24", "27", "29", "39", "49"];
const closes = (colour: string) => ENDS.includes(codeOf(colour));
const codeOf = (colour: string) => colour.slice(2, -1).split(";")[0]!;
const closerOf = (code: string) => CLOSED_BY[code] ?? (/^(4[0-8]|10[0-7])$/.test(code) ? "49" : "39");
const closing = (colour: string) => `\u001b[${closerOf(codeOf(colour))}m`;
function after(open: string[], colour: string): string[] {
  const code = codeOf(colour);
  if (code === "0" || code === "") return [];
  if (closes(colour)) return open.filter((one) => closerOf(codeOf(one)) !== code);
  return [...open, colour];
}

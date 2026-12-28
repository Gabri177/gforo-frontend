import { Problem } from "../core/index.ts";
import { lang, w } from "../text/words.ts";
import type { Command } from "./command.ts";

export type Value = "text" | "number" | "file" | "flag" | readonly string[];
export type Options = { [name: string]: string | number | boolean | string[] | undefined };
/** 每个命令都能加的 */
export const EVERYWHERE = { json: "flag", yes: "flag", plain: "flag", help: "flag", version: "flag", lang: ["zh", "en"], site: "text" } as const satisfies Record<string, Value>;
const SHORT: Record<string, string> = { h: "help", v: "version", V: "version", y: "yes", f: "file", b: "board", t: "text", p: "page" };

export const usage = (detail: string, what?: string): Problem => new Problem("usage", { detail, what });

/** 打错一两个字时，最像哪一个 */
export function nearest(word: string, words: string[]): string | undefined {
  const all = words.map((one) => ({ one, far: distance(word.toLowerCase(), one) })).sort((a, b) => a.far - b.far);
  const [best] = all;
  const start = word.length >= 2 ? words.find((one) => one.startsWith(word.toLowerCase())) : undefined;
  return best && best.far <= (word.length <= 3 ? 1 : 2) ? best.one : start;
}
function distance(a: string, b: string): number {
  const rows = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i ? (j ? 0 : i) : j)));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    rows[i]![j] = Math.min(rows[i - 1]![j]! + 1, rows[i]![j - 1]! + 1, rows[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) rows[i]![j] = Math.min(rows[i]![j]!, rows[i - 2]![j - 2]! + 1);
  }
  return rows[a.length]![b.length]!;
}

/** 拆成一个个词，和 shell 里差不多：引号里的算一个。给里面的输入行用，也用来认拖进来的文件 */
export function split(line: string): string[] {
  const words: string[] = [];
  let word = "", quote = "", open = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i]!;
    // Windows 的路径里到处是反斜杠，不能当成转义
    if (char === "\\" && quote !== "'" && process.platform !== "win32" && i + 1 < line.length) { word += line[++i]; open = true; }
    else if (quote) { if (char === quote) quote = ""; else word += char; }
    else if ((char === '"' || char === "'") && !word) { quote = char; open = true; }
    else if (/\s/.test(char)) { if (open || word) words.push(word); word = ""; open = false; }
    else word += char;
  }
  if (open || word) words.push(word);
  return words;
}

/** 先看是哪个命令：选项可以写在前面 */
export function findName(args: string[]): { name: string | undefined; rest: string[] } {
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    if (arg === "--") break;
    if (!arg.startsWith("-")) return { name: arg, rest: [...args.slice(0, i), ...args.slice(i + 1)] };
    if (/^--(site|lang)$/.test(arg)) i++;
  }
  return { name: undefined, rest: args };
}

export function parse(args: string[], command: Pick<Command, "options"> | null): { words: string[]; options: Options } {
  const known: Record<string, Value> = { ...command?.options, ...EVERYWHERE }, words: string[] = [], options: Options = {};
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    if (arg === "--") { words.push(...args.slice(i + 1)); break; }
    if (!/^-(-?[a-zA-Z]|-$)/.test(arg)) { words.push(arg); continue; }
    const [, dashes, body, , given] = /^(--?)([^=]*)(=([\s\S]*))?$/.exec(arg)!;
    const name = dashes === "-" ? SHORT[body!] ?? body! : body!, kind = known[name], shown = `${dashes}${body}`;
    if (!kind) {
      const near = nearest(name, Object.keys(known));
      throw usage(w.usage.option(shown) + (near ? ` ${w.usage.meant(`--${near}`)}` : ""));
    }
    if (kind === "flag") { options[name] = true; continue; }
    const value = given ?? args[++i];
    if (value === undefined || (given === undefined && /^--[a-z]/.test(value))) throw usage(w.usage.value(shown));
    if (kind === "number") {
      if (!/^#?\d{1,15}$/.test(value)) throw usage(w.usage.number(shown));
      options[name] = Number(value.replace("#", ""));
    } else if (kind === "file") options[name] = [...((options[name] as string[] | undefined) ?? []), value];
    else if (kind === "text") options[name] = value;
    else if (kind.includes(value)) options[name] = value;
    else throw usage(w.usage.choice(shown, kind.join(lang === "zh" ? "、" : ", ")));
  }
  return { words, options };
}

/** 帖子：编号、#编号，或者粘贴的网址 */
export function postId(text: string): number {
  const found = /^#?([1-9]\d{0,14})$/.exec(text.trim()) ?? /\/post\/([1-9]\d{0,14})(?:[/?#]|$)/.exec(text.trim());
  if (!found) throw usage(w.usage.id(text));
  return Number(found[1]);
}

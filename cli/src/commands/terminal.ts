import { createInterface } from "node:readline";
import { Problem } from "../core/index.ts";
import { bold, cyan, dim, fit, green, setColour, coloursOf, show, tidy, type Shown } from "../text/style.ts";
import { bytes } from "../text/time.ts";
import { width } from "../text/width.ts";
import { w } from "../text/words.ts";

/**
 * 唯一碰到终端的地方（全屏界面除外）。结果写到标准输出，提示、进度、错误写到标准错误，管道里的程序读不到它们。
 */
export const mode = {
  json: false,
  /** 不用再问，直接发 */
  yes: false,
  /** 在 gforo 里面打命令，前面不用写 gforo */
  inside: false,
};
/** 有人坐在终端前面，可以问他 */
export const person = (): boolean => !!process.stdin.isTTY && !!process.stdout.isTTY && !mode.json;
export const room = (): number => Math.max(20, Math.min(process.stdout.columns || 80, 92));

export function setOutput(json: boolean): void {
  mode.json = json;
  // 错误和提示走标准错误，标准输出接着管道时，两边都不上色
  setColour(!json && coloursOf(process.stdout) > 0);
}
// 管道的另一头先关了（gforo feed | head），不算出错
for (const stream of [process.stdout, process.stderr]) stream.on("error", (error: NodeJS.ErrnoException) => { if (error.code === "EPIPE") process.exit(0); });

/** 下面有一行正在打字时，别的字都要写到它上面去，见 typing */
let above: ((text: Shown) => void) | null = null;
/** 终端里，比窗口宽的行自己折好；管道里原样 */
const tidied = (text: Shown, stream: NodeJS.WriteStream) => (stream.isTTY && stream.columns ? tidy(text, stream.columns) : text);
export const out = (text: Shown): void => { if (above) above(tidied(text, process.stdout)); else process.stdout.write(`${tidied(text, process.stdout).text}\n`); };
export const note = (text: Shown): void => { if (mode.json) return; if (above) above(tidied(text, process.stdout)); else process.stderr.write(`${tidied(text, process.stderr).text}\n`); };
/** 响一下，终端会在标签上提醒 */
export const ring = (): void => { if (process.stdout.isTTY && !mode.json) process.stdout.write("\u0007"); };

/** JSON 里的控制符也写成 \\u 的样子：程序读到的不变，直接显示在终端里也安全。line：一件一行 */
export function json(value: unknown, line = false): void {
  const text = JSON.stringify(value, null, line ? undefined : 2).replace(/[\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`);
  process.stdout.write(`${text}\n`);
}

/** 接着该打的命令，在 gforo 里面时前面不写 gforo */
export const hint = (command: string): Shown => cyan(mode.inside ? command : `gforo ${command}`);
/** 每一屏最后说接下来能做什么：[做什么, 命令] */
export function next(...steps: ([string, string] | false | null | undefined)[]): void {
  const real = steps.filter((step): step is [string, string] => !!step);
  if (!real.length || mode.json || !process.stderr.isTTY) return;
  const most = Math.max(...real.map(([what]) => show`${what}`.width));
  note(show``);
  for (const [what, command] of real) {
    const step = hint(command);
    // 窗口太窄，命令写在下一行，好整个选中
    note(most + step.width + 4 > (process.stderr.columns || 80) ? show`  ${what}\n    ${step}` : show`  ${fit(what, most, true)}  ${step}`);
  }
}

/** 打进来还没用的行（一次粘贴了好几行），和最后没有按回车的半行 */
let typed: string[] = [], half = "";
export const unasked = (): void => { typed = []; half = ""; };
type Reading = { /** 粘贴进来的好几行当成一次给 */ whole?: boolean; /** 不用上次粘贴剩下的，怕粘贴里的回车替人点了头 */ fresh?: boolean; signal?: AbortSignal };

/** 整个程序要停下了（Ctrl+C、窗口关了）。正在问的那一句也不等了 */
let stopping: AbortSignal | undefined;
export const stopWith = (signal: AbortSignal): void => { stopping = signal; };

/** 问一句，返回打的字。按 Ctrl+C 或 Ctrl+D 抛 cancelled */
export function ask(question: Shown, { whole, fresh, signal = stopping }: Reading = {}): Promise<string> {
  if (signal?.aborted) return Promise.reject(new Problem("cancelled"));
  if (fresh) unasked();
  if (typed.length) {
    const line = whole ? typed.join("\n") : typed.shift()!;
    if (whole) typed = [];
    process.stderr.write(`${question.text}${show`${line}`.text}\n`);
    return Promise.resolve(whole ? line : line.trim());
  }
  return new Promise((resolve, reject) => {
    const input = createInterface({ input: process.stdin, output: process.stderr, terminal: true, historySize: 0, prompt: question.text });
    const got: string[] = [];
    let timer: NodeJS.Timeout | null = null;
    const stop = () => input.close();
    signal?.addEventListener("abort", stop, { once: true });
    input.on("line", (line) => {
      got.push(line);
      // 人打不了这么快，一起来的都是同一次粘贴
      // 粘贴的最后半行还没按回车：正文就等他按，别的留给下一个问题
      timer ??= setTimeout(() => { timer = null; if (!whole || !input.line) input.close(); }, 30);
    });
    let stopped = false;
    input.on("SIGINT", () => { stopped = true; input.close(); });
    input.once("close", () => {
      const rest = input.line;
      if (timer) clearTimeout(timer);
      signal?.removeEventListener("abort", stop);
      if (stopped || !got.length) {
        process.stderr.write("\n");
        // 正文写到一半的，交给外面留着
        const text = [...got, rest].join("\n");
        return reject(whole && text.trim() ? new Unfinished(text) : new Problem("cancelled"));
      }
      if (whole) return resolve(got.join("\n"));
      typed = got.slice(1);
      half = rest;
      resolve(got[0]!.trim());
    });
    input.prompt();
    if (half) input.write(half);
    half = "";
  });
}

/** 好或者不好。yes：直接按回车算好 */
export async function confirm(question: Shown, yes = true): Promise<boolean> {
  const answer = (await ask(show`${question} ${dim(yes ? w.keys.yesNo : w.keys.noYes)} `, { fresh: true })).toLowerCase();
  return answer === "" ? yes : /^(y|yes|是|好|嗯|对|发|1)/.test(answer);
}

/** 一段正文：空行上再按一次回车就写完了。粘贴进来的空行不算 */
export async function askText(question: Shown, signal?: AbortSignal): Promise<string> {
  note(question);
  const parts: string[] = [];
  for (;;) {
    let part: string;
    try {
      part = await ask(show`${dim("│")} `, { whole: true, signal });
    } catch (error) {
      const all = [...parts, ...(error instanceof Unfinished ? [error.text] : [])].join("\n").trim();
      throw all ? new Unfinished(all) : error;
    }
    if (!part.trim() && !part.includes("\n")) return parts.join("\n").trim();
    parts.push(part);
  }
}
/** 写到一半按了 Ctrl+C。写的还在里面 */
export class Unfinished extends Problem {
  readonly text: string;
  constructor(text: string) {
    super("cancelled");
    this.text = text;
  }
}

/** 从几个里挑一个：打前面的数字。打了别的字，就原样返回 */
export async function pick<T>(question: Shown, rows: { label: Shown; value: T }[], signal?: AbortSignal): Promise<{ value: T } | { text: string }> {
  rows.forEach(({ label }, i) => note(show`  ${cyan(String(i + 1).padStart(2))}  ${label}`));
  for (;;) {
    const answer = await ask(question, { signal });
    const row = /^\d+$/.test(answer) ? rows[Number(answer) - 1] : undefined;
    if (row) return { value: row.value };
    if (answer) return { text: answer };
  }
}

const FRAMES = ["·  ", "·· ", "···", " ··", "  ·", "   "];
/** 在等的时候，最后一行会动。没有终端就什么都不写 */
export function waiting(text: Shown): () => void {
  if (!process.stderr.isTTY || mode.json) return () => {};
  if (above) { above(show`  ${text}`); return () => {}; }
  let frame = 0;
  const draw = () => process.stderr.write(`\r\u001b[K${show`  ${text} ${cyan(FRAMES[frame++ % FRAMES.length])}`.text}`);
  // 很快就好的不闪这一下
  const start = setTimeout(draw, 150), timer = setInterval(draw, 300);
  return () => { clearTimeout(start); clearInterval(timer); if (frame) process.stderr.write("\r\u001b[K"); };
}

/** 传文件的进度，写在同一行上 */
export function progress(): { update(name: string, sent: number, total: number): void; end(): void } {
  if (!process.stderr.isTTY || mode.json || above) return { update() {}, end() {} };
  let last = 0, drawn = false;
  return {
    update(name, sent, total) {
      if (Date.now() - last < 60 && sent < total) return;
      last = Date.now();
      drawn = true;
      const ratio = total ? sent / total : 0, wide = Math.max(6, Math.min(24, room() - 50)), full = Math.round(ratio * wide);
      process.stderr.write(`\r\u001b[K${show`  ${fit(w.upload.sending(name), Math.min(30, room() - wide - 16), true)} ${cyan("█".repeat(full))}${dim("░".repeat(wide - full))} ${String(Math.floor(ratio * 100)).padStart(3)}%${room() > 60 ? show`  ${dim(bytes(total))}` : null}`.text}`);
    },
    end() { if (drawn) process.stderr.write("\r\u001b[K"); drawn = false; },
  };
}

/** 做好了 */
export const good = (text: string): Shown => show`${green("✓")} ${bold(text)}`;

type Inner = { prevRows: number };
/**
 * 一边打字，一边有新的消息从上面冒出来。每打完一行叫 onLine；一次粘贴的好几行一起给。
 * 返回的 done 在离开时 resolve（/quit、Ctrl+C、Ctrl+D）。
 */
export function typing(prompt: Shown, onLine: (text: string, pasted: number) => void): { done: Promise<void>; close(): void } {
  const { stdout } = process, input = createInterface({ input: process.stdin, output: stdout, terminal: true, historySize: 50, prompt: prompt.text });
  const lift = (write: () => void) => {
    // 正在打的那几行先擦掉，写完再放回来
    const { rows } = input.getCursorPos();
    stdout.write(`\r${rows ? `\u001b[${rows}A` : ""}\u001b[J`);
    write();
    (input as unknown as Inner).prevRows = 0;
    input.prompt(true);
  };
  above = (text) => lift(() => stdout.write(`${text.text}\n`));
  let got: string[] = [], timer: NodeJS.Timeout | null = null, closed = false;
  input.on("line", (line) => {
    // 打完的那几行擦掉：发出去的会按聊天的样子再显示一次
    const rows = Math.max(1, Math.ceil((prompt.width + width(line) + 1) / (stdout.columns || 80)));
    stdout.write(`\u001b[${rows}A\r\u001b[J`);
    got.push(line);
    timer ??= setTimeout(() => {
      timer = null;
      // 粘贴的最后半行还没按回车，等他按
      if (input.line) return;
      const all = got;
      got = [];
      onLine(all.join("\n").trim(), all.length);
      (input as unknown as Inner).prevRows = 0;
      if (!closed) input.prompt();
    }, 30);
  });
  const done = new Promise<void>((resolve) => input.once("close", () => {
    closed = true;
    above = null;
    if (timer) clearTimeout(timer);
    stdout.write("\r\u001b[J");
    resolve();
  }));
  input.prompt();
  return { done, close: () => input.close() };
}

/** 从管道里读完 */
export async function piped(): Promise<string> {
  const pieces: Buffer[] = [];
  for await (const piece of process.stdin) pieces.push(Buffer.from(piece as Buffer));
  return Buffer.concat(pieces).toString("utf8");
}

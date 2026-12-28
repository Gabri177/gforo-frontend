import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { after } from "node:test";
import { fileURLToPath } from "node:url";
import { cells, letters } from "../src/text/width.ts";
import { until, world } from "./help.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
/** 测试平时跑源码；GFORO_PROGRAM 指着打包好的那一个文件时，跑它 */
const PROGRAM = process.env.GFORO_PROGRAM ? [process.env.GFORO_PROGRAM] : ["--disable-warning=ExperimentalWarning", "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", path.join(here, "../src/main.ts")];
const NODE = process.env.GFORO_NODE ?? process.execPath;

/** 跑的时候的环境：家是空的，浏览器是假的（只记下要打开什么），绝不碰真的 */
export function surroundings(extra: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const bin = path.join(world.home, "browser");
  fs.mkdirSync(bin, { recursive: true });
  for (const name of ["open", "xdg-open"]) fs.writeFileSync(path.join(bin, name), `#!/bin/sh\necho "$1" >> "${world.home}/opened"\n`, { mode: 0o755 });
  const { PATH, TMPDIR } = process.env;
  return { PATH: `${bin}:${PATH}`, TMPDIR, HOME: world.home, LANG: "zh_CN.UTF-8", GFORO_SITE: world.fake.site, TERM: "xterm-256color", DISPLAY: ":9", ...extra };
}
/** 浏览器被叫去打开过的网址 */
export const opened = (): string[] => { try { return fs.readFileSync(path.join(world.home, "opened"), "utf8").trim().split("\n"); } catch { return []; } };

export type Ran = { code: number | null; out: string; err: string };
/** 像脚本那样跑：没有终端 */
export function run(args: string[], { input, env = {}, onStart }: { input?: string; env?: NodeJS.ProcessEnv; onStart?: (child: ReturnType<typeof spawn>) => void } = {}): Promise<Ran> {
  const child = spawn(NODE, [...PROGRAM, ...args], { env: surroundings(env), cwd: world.home, stdio: ["pipe", "pipe", "pipe"] });
  let out = "", err = "";
  child.stdout.setEncoding("utf8").on("data", (data: string) => { out += data; });
  child.stderr.setEncoding("utf8").on("data", (data: string) => { err += data; });
  child.stdin.on("error", () => {});
  child.stdin.end(input);
  onStart?.(child);
  return new Promise((resolve) => child.on("close", (code) => resolve({ code, out, err })));
}

/** 一块小屏幕，懂我们用到的那几种控制符，才看得到人看到的样子 */
export class Screen {
  rows: string[][] = [[]];
  x = 0;
  y = 0;
  /** 写过的最宽的一行。超过窗口就是会折乱的 */
  bells = 0;
  private rest = "";
  columns: number;
  height: number;
  constructor(columns: number, height: number) { this.columns = columns; this.height = height; }
  write(data: string): void {
    const text = this.rest + data;
    this.rest = "";
     
    for (const part of text.match(/\u001b\[[0-9;?]*[ -/]*[@-~]|\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)|\u001b[78=>]|\u001b[^]*$|[\u0000-\u001a\u007f]|[^\u0000-\u001f\u007f]+/g) ?? []) {
      if (part[0] === "\u001b") {
         
        const found = /^\u001b\[([0-9;?]*)([@-~])$/.exec(part);
        if (found) this.move(found[1]!, found[2]!);
        else if (!/^\u001b[\]78=>]/.test(part)) this.rest = part;
      } else if (part === "\n") { this.y++; this.row(); } else if (part === "\r") this.x = 0;
      else if (part === "\b") this.x = Math.max(0, this.x - 1);
      else if (part === "\u0007") this.bells++;
      else if (part >= " ") for (const letter of letters(part)) this.put(letter);
    }
  }
  private row(): string[] { while (this.rows.length <= this.y) this.rows.push([]); return this.rows[this.y]!; }
  private put(letter: string) {
    const wide = cells(letter);
    if (this.x + wide > this.columns) { this.x = 0; this.y++; }
    const row = this.row();
    while (row.length < this.x) row.push(" ");
    row[this.x] = letter;
    if (wide === 2) row[this.x + 1] = "";
    this.x += wide;
  }
  private move(given: string, what: string) {
    const [first = 0, second = 0] = given.replace("?", "").split(";").map(Number), n = first || 1, top = Math.max(0, this.rows.length - this.height);
    if (what === "A") this.y = Math.max(top, this.y - n);
    else if (what === "B") this.y += n;
    else if (what === "C") this.x = Math.min(this.columns - 1, this.x + n);
    else if (what === "D") this.x = Math.max(0, this.x - n);
    else if (what === "G") this.x = n - 1;
    else if (what === "H") { this.y = top + n - 1; this.x = (second || 1) - 1; } else if (what === "K") {
      if (first === 0) this.row().length = Math.min(this.row().length, this.x);
      else if (first === 2) this.row().length = 0;
    } else if (what === "J" && first === 0) { this.row().length = Math.min(this.row().length, this.x); this.rows.length = this.y + 1; }
    this.row();
  }
  text(): string { return this.rows.map((row) => row.join("").trimEnd()).join("\n"); }
}

/** 没过的测试会剩下还开着的，最后都关掉 */
const running = new Set<ReturnType<typeof spawn>>();
after(() => { for (const child of running) child.kill(); });
/** 像人那样用：一个真的终端，能打字，能看屏幕 */
export class Terminal {
  readonly screen: Screen;
  /** 原样的，带颜色和控制符 */
  raw = "";
  code: number | null | undefined;
  private readonly child: ReturnType<typeof spawn>;
  constructor(args: string[], { columns = 80, rows = 24, env = {}, program = [NODE, ...PROGRAM] }: { columns?: number; rows?: number; env?: NodeJS.ProcessEnv; program?: string[] } = {}) {
    this.screen = new Screen(columns, rows);
    this.child = spawn("python3", [path.join(here, "in-terminal.py"), String(columns), String(rows), ...program, ...args], { env: surroundings(env), cwd: world.home, stdio: ["pipe", "pipe", "inherit"] });
    this.child.stdout!.setEncoding("utf8").on("data", (data: string) => { this.raw += data; this.screen.write(data); });
    this.child.stdin!.on("error", () => {});
    running.add(this.child);
    this.child.on("close", (code) => { this.code = code; running.delete(this.child); });
  }
  get text(): string { return this.screen.text(); }
  /** 等屏幕上出现 */
  async see(what: string | RegExp, ms = 10_000): Promise<string> {
    try {
      await until(() => (typeof what === "string" ? this.text.includes(what) : what.test(this.text)), ms);
    } catch {
      throw new Error(`did not see ${what} on:\n${this.text}\n— ended with ${this.code}`);
    }
    return this.text;
  }
  /** 打字；一个一个来，像人那样 */
  async type(text: string, enter = true): Promise<void> {
    for (const letter of letters(text)) { this.child.stdin!.write(letter); await new Promise((resolve) => setTimeout(resolve, 2)); }
    if (enter) { await new Promise((resolve) => setTimeout(resolve, 20)); this.child.stdin!.write("\r"); await new Promise((resolve) => setTimeout(resolve, 60)); }
  }
  /** 一下子全来：粘贴 */
  paste(text: string): void { this.child.stdin!.write(text.replace(/\n/g, "\r")); }
  press(key: "ctrl+c" | "ctrl+d" | "enter"): void { this.child.stdin!.write({ "ctrl+c": "\u0003", "ctrl+d": "\u0004", enter: "\r" }[key]); }
  resize(columns: number, rows: number): void { this.screen.columns = columns; this.child.stdin!.write(`\u001e${columns},${rows}\n`); }
  /** 等它结束，返回编号 */
  async ended(ms = 10_000): Promise<number | null> {
    try { await until(() => this.code !== undefined, ms); } catch { const { text } = this; this.child.kill(); throw new Error(`did not end:\n${text}`); }
    return this.code!;
  }
}

import { randomBytes, randomUUID } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Problem } from "./problem.ts";

/**
 * 存在这台电脑上的东西，都在一个文件夹里，只有本人能读（0700 / 0600）。
 * 每次都是先写好一个新文件再换上去，所以断电也不会剩下半个文件；几个窗口同时在用时，改之前先拿锁。
 */
export const folder = (): string => (process.platform === "win32" ? path.join(process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming"), "gforo") : path.join(os.homedir(), ".config", "gforo"));
export const place = (name: string): string => path.join(folder(), name);

function unwritable(error: unknown): never {
  throw new Problem("storage_unwritable", { what: folder(), detail: error instanceof Error ? error.message : String(error) });
}

export function prepare(directory: string): void {
  try {
    fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
    // 以前就有、别人也能看的，收紧
    if (process.platform !== "win32" && fs.statSync(directory).mode & 0o077) fs.chmodSync(directory, 0o700);
  } catch (error) {
    unwritable(error);
  }
}

export function read<T>(name: string): T | null {
  const file = place(name);
  try {
    if (process.platform !== "win32" && fs.statSync(file).mode & 0o077) fs.chmodSync(file, 0o600);
    return JSON.parse(fs.readFileSync(file, "utf8")) as T;
  } catch {
    // 没有，或者坏了，都当成没有
    return null;
  }
}

/**
 * sure：等它真的写到硬盘上再返回，登录和没发出去的内容用。
 * still：写到硬盘要几毫秒，换上去之前再问一次还该不该写（锁可能刚被别的窗口接手）。返回写了没有。
 */
export function write(name: string, value: unknown, sure = true, still?: () => boolean): boolean {
  const file = place(name), fresh = `${file}.${process.pid}-${randomBytes(4).toString("hex")}`;
  prepare(folder());
  prepare(path.dirname(file));
  try {
    const handle = fs.openSync(fresh, "wx", 0o600);
    try {
      fs.writeFileSync(handle, `${JSON.stringify(value, null, 2)}\n`);
      if (sure) fs.fsyncSync(handle);
    } finally {
      fs.closeSync(handle);
    }
    if (still && !still()) {
      fs.rmSync(fresh, { force: true });
      return false;
    }
    replace(fresh, file);
    return true;
  } catch (error) {
    fs.rmSync(fresh, { force: true });
    return unwritable(error);
  }
}

/** Windows 上别的程序（多半是杀毒软件）正开着这个文件时换不了，等一下就好 */
function replace(fresh: string, file: string) {
  for (let tries = 0; ; tries++) {
    try {
      return fs.renameSync(fresh, file);
    } catch (error) {
      if (process.platform !== "win32" || tries > 9) throw error;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20 * (tries + 1));
    }
  }
}

export function remove(name: string): void {
  try {
    fs.rmSync(place(name), { recursive: true, force: true });
  } catch (error) {
    unwritable(error);
  }
}
export const names = (directory: string): string[] => { try { return fs.readdirSync(place(directory)); } catch { return []; } };

/** 那个程序还在不在。没有权限问也说明它在 */
export function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

const LOCK_BEAT_MS = 5000;
/** 主人还在、可是这么久没动静，锁才作废。按自己亲眼看着的时间算：电脑刚睡醒时，主人也才刚醒，要给它机会动一下 */
const LOCK_STALE_MS = 25_000;
const LOCK_PATIENCE_MS = 60_000;
/**
 * 排队做一件事，几个窗口也不会同时做。拿着锁的程序没了，或者太久没动静，锁就作废。
 * mine：锁还是不是自己的。做的事中间等了很久，写东西之前要看一眼。
 */
export async function locked<T>(name: string, action: (mine: () => boolean) => Promise<T>, signal?: AbortSignal): Promise<T> {
  const file = place(`${name}.lock`), mine = `${process.pid} ${randomUUID()}`;
  prepare(folder());
  const until = performance.now() + LOCK_PATIENCE_MS;
  let watched = { beat: 0, since: 0 };
  for (;;) {
    try {
      fs.writeFileSync(file, mine, { flag: "wx", mode: 0o600 });
      break;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST" && process.platform !== "win32") unwritable(error);
    }
    let beat = -1;
    try { beat = fs.statSync(file).mtimeMs; } catch { /* 刚好放开了 */ }
    if (beat !== watched.beat) watched = { beat, since: performance.now() };
    drop(file, performance.now() - watched.since > LOCK_STALE_MS);
    if (performance.now() > until) throw new Problem("storage_unwritable", { what: file, detail: "locked for too long" });
    await pause(40 + Math.random() * 60, signal);
  }
  // 做得久的（网很慢）要让别人知道还在做
  const beat = setInterval(() => { try { fs.utimesSync(file, new Date(), new Date()); } catch { /* 锁不在了也没关系 */ } }, LOCK_BEAT_MS);
  beat.unref();
  try {
    return await action(() => { try { return fs.readFileSync(file, "utf8") === mine; } catch { return false; } });
  } finally {
    clearInterval(beat);
    try { if (fs.readFileSync(file, "utf8") === mine) fs.rmSync(file, { force: true }); } catch { /* 已经不在了 */ }
  }
}

/** 锁的主人不在了就拿掉。先改名再看，两个窗口同时来拿也不会把别人刚建的新锁拿掉。 */
function drop(file: string, still: boolean) {
  try {
    const held = fs.readFileSync(file, "utf8"), age = Date.now() - fs.statSync(file).mtimeMs, pid = Number(held.split(" ")[0]);
    if (held === "" ? age < 2000 : alive(pid) && !still) return;
    const aside = `${file}.${randomBytes(4).toString("hex")}`;
    fs.renameSync(file, aside);
    if (fs.readFileSync(aside, "utf8") !== held) try { fs.linkSync(aside, file); } catch { /* 又有新的了 */ }
    fs.rmSync(aside, { force: true });
  } catch { /* 刚好被放开了 */ }
}

export function pause(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new Problem("cancelled"));
    const stop = () => { clearTimeout(timer); reject(new Problem("cancelled")); };
    const timer = setTimeout(() => { signal?.removeEventListener("abort", stop); resolve(); }, ms);
    signal?.addEventListener("abort", stop, { once: true });
  });
}

/** 各种设置，不是秘密 */
export type Settings = { site?: string; lang?: "zh" | "en"; device?: string; /** 哪天提醒过快到期、看过有没有新版本 */ reminded?: string; checked?: string };
export const settings = (): Settings => read<Settings>("settings.json") ?? {};
export const saveSettings = (change: Settings): void => void write("settings.json", { ...settings(), ...change });
/** 这台电脑的随机编号，再来授权时论坛就知道是同一台，接着用原来那条连接。和人、和机器都没有关系。 */
export function deviceId(): string {
  const known = settings().device;
  if (known) return known;
  const device = randomUUID();
  saveSettings({ device });
  return device;
}

/** 每个论坛各存各的 */
export const siteName = (site: string): string => new URL(site).host.replace(/[^a-z0-9.-]/gi, "_");

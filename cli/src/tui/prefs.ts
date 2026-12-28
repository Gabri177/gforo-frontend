import fs from "node:fs";
import path from "node:path";
import type { ThemeName } from "./themes.ts";
import type { RoomKey } from "./world.ts";

export type Quiet = { on: boolean; /** 每天从几点到几点，像 23:00 */ from?: string; to?: string };
type Saved = { theme?: ThemeName; effects?: boolean; mouse?: boolean; muted?: RoomKey[]; quiet?: Quiet; /** 上次待在哪里 */ last?: RoomKey; /** 没写完的，每个地方一份。名字不能改，退出登录前会数它 */ drafts?: Record<string, string> };
const SAVE_MS = 400, FILE = "screen.json";

/** 记在这台电脑上的：主题、静音、没写完的。几个窗口同时开着时，各自只写自己改过的那几样。 */
export class Prefs {
  private readonly folder: string;
  private readonly changes: Partial<Saved> = {};
  private readonly drafts = new Map<string, string>();
  private data: Saved;
  private timer: NodeJS.Timeout | undefined;

  constructor(folder: string) {
    this.folder = folder;
    this.data = this.load();
  }

  private load(): Saved {
    try {
      const found: unknown = JSON.parse(fs.readFileSync(path.join(this.folder, FILE), "utf8"));
      return found && typeof found === "object" && !Array.isArray(found) ? found : {};
    } catch {
      return {};
    }
  }

  get<K extends keyof Saved>(name: K): Saved[K] { return this.data[name]; }
  set<K extends Exclude<keyof Saved, "drafts">>(name: K, value: Saved[K]): void {
    this.data[name] = this.changes[name] = value;
    this.later();
  }
  draft(key: string): string { const text: unknown = this.data.drafts?.[key]; return typeof text === "string" ? text : ""; }
  setDraft(key: string, text: string): void {
    if (this.draft(key) === text) return;
    this.data.drafts = { ...this.data.drafts, [key]: text };
    this.drafts.set(key, text);
    this.later();
  }

  private later(): void {
    // 不能每按一个键就重新等：一直不停地写，就会一直没存
    this.timer ??= setTimeout(() => this.save(), SAVE_MS);
  }

  /** 马上写好。走之前、出错时也叫 */
  save(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
    if (!Object.keys(this.changes).length && !this.drafts.size) return;
    const now = this.load(), drafts = { ...now.drafts };
    for (const [key, text] of this.drafts) if (text) drafts[key] = text; else delete drafts[key];
    this.data = { ...now, ...this.changes, drafts };
    const file = path.join(this.folder, FILE), fresh = `${file}.${process.pid}`;
    try {
      fs.mkdirSync(this.folder, { recursive: true, mode: 0o700 });
      fs.writeFileSync(fresh, JSON.stringify(this.data), { mode: 0o600 });
      fs.renameSync(fresh, file);
      for (const name of Object.keys(this.changes)) delete this.changes[name as keyof Saved];
      this.drafts.clear();
    } catch {
      // 磁盘满了、不让写：这次先记在内存里，下次改动时再试
      fs.rmSync(fresh, { force: true });
    }
  }
}

const minutes = (time: string | undefined) => { const [, h, m] = /^(\d{1,2})(?::(\d{2}))?$/.exec(time ?? "") ?? []; return h === undefined || Number(h) > 24 || Number(m ?? 0) > 59 ? null : (Number(h) % 24) * 60 + Number(m ?? 0); };
/** 现在该不该安静。跨过半夜的也算 */
export function isQuiet(quiet: Quiet | undefined, now = new Date()): boolean {
  if (!quiet) return false;
  if (quiet.on) return true;
  const from = minutes(quiet.from), to = minutes(quiet.to), at = now.getHours() * 60 + now.getMinutes();
  if (from === null || to === null || from === to) return false;
  return from < to ? at >= from && at < to : at >= from || at < to;
}
/** 认 23:00-8:00、23-8、“23:00 到 8:00” */
export function hoursIn(text: string): { from: string; to: string } | null {
  const [from, to] = text.split(/\s*(?:-|–|—|~|到|to)\s*/).map((part) => minutes(part.trim()));
  const show = (at: number) => `${String(Math.floor(at / 60)).padStart(2, "0")}:${String(at % 60).padStart(2, "0")}`;
  return from === undefined || to === undefined || from === null || to === null || from === to ? null : { from: show(from), to: show(to) };
}

import { read, write } from "./store.ts";
import type { LiveEvent } from "./types.ts";

/** 是哪一件事。同一件事不管从收件箱还是实时连接来，都是同一个名字。通知会合并（“3 个人回复了”），编号不变、时间变了，算新的一件 */
export const keyOf = (event: LiveEvent): string => (event.type === "message" ? `message:${event.data.message.id}` : event.type === "notification" ? `notification:${event.data.id}:${event.data.createdAt}` : `${event.type}:${event.data.id}`);

/** 位置是几个数字，每一段各走各的，取远的那个。看不懂的格式就信新的 */
const PLACE = /^\d+(\.\d+)*$/;
export function further(a: string | undefined, b: string): string {
  const one = a?.split("."), two = b.split(".");
  if (!one || !PLACE.test(a!) || !PLACE.test(b) || one.length !== two.length) return b;
  return one.map((part, i) => (BigInt(part) > BigInt(two[i]!) ? part : two[i]!)).join(".");
}

type Kept = { /** 看到哪里了 */ place?: string; /** 论坛知道我们看到哪里了 */ told?: string; /** 最近看过的，用来不重复 */ keys: string[] };
const KEEP = 400;

/** 看到哪里了，写在本机。几个窗口一起用时合在一起，只往前不往回。 */
export class Seen {
  private readonly file: string;
  private keys: Set<string>;

  constructor(folder: string) {
    this.file = `${folder}/seen.json`;
    this.keys = new Set(this.kept().keys);
  }

  private kept(): Kept {
    const kept = read<Kept>(this.file);
    return kept && Array.isArray(kept.keys) ? kept : { keys: [] };
  }

  has = (key: string): boolean => this.keys.has(key);
  /** 别的窗口也可能写过，取之前重新读一遍 */
  refresh(): void { for (const key of this.kept().keys) this.keys.add(key); }

  add(keys: string[], place?: string): void {
    const kept = this.kept();
    this.keys = new Set([...this.keys, ...kept.keys, ...keys]);
    write(this.file, { ...kept, place: place ? further(kept.place, place) : kept.place, keys: [...new Set([...kept.keys, ...keys])].slice(-KEEP) } satisfies Kept, false);
  }

  /** 还没告诉论坛的位置 */
  get untold(): string | undefined {
    const { place, told } = this.kept();
    return place && place !== told ? place : undefined;
  }
  told(place: string): void { write(this.file, { ...this.kept(), told: place } satisfies Kept, false); }
}

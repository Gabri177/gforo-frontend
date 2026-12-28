import type { Line } from "./rich.ts";

/** 一条：一条消息、一个帖子、一条分隔线 */
export type Block = {
  key: string;
  lines: Line[];
  /** 能不能选中 */
  pick: boolean;
  /** 数“几条新的”时算不算它 */
  counts: boolean;
};

/**
 * 往下长的一串东西，看到哪里由“哪一条的第几行在最上面”来记，不记第几行，
 * 所以上面插进来旧的、下面来了新的、窗口变宽变窄，眼前的都不动。
 */
export class View {
  /** 屏幕最上面是哪一条的第几行。null 是一直跟着最新的 */
  private anchor: { key: string; offset: number } | null = null;
  selected: string | null = null;
  /** 离开最下面时，最后一条是谁，用来数后面来了几条 */
  private last: string | null = null;
  private blocks: Block[] = [];
  private starts: number[] = [];
  private total = 0;
  private height = 1;

  get following(): boolean { return this.anchor === null; }
  /** 上面还有多少行，快到头时就该往前翻了 */
  get above(): number { return this.top(); }
  /** 内容比屏幕短时，空着几行 */
  get spare(): number { return Math.max(0, this.height - this.total); }
  get below(): number { return Math.max(0, this.total - this.top() - this.height); }

  /** 排好的东西交进来 */
  settle(blocks: Block[], height: number): void {
    const before = this.blocks;
    this.blocks = blocks;
    this.height = Math.max(1, height);
    this.starts = [];
    this.total = 0;
    for (const { lines } of blocks) {
      this.starts.push(this.total);
      this.total += lines.length;
    }
    if (this.anchor && !blocks.some(({ key }) => key === this.anchor?.key)) {
      // 原来在最上面的那条没了：找它后面还在的第一条
      const at = before.findIndex(({ key }) => key === this.anchor?.key), now = new Set(blocks.map(({ key }) => key)), next = at < 0 ? undefined : before.slice(at).find(({ key }) => now.has(key));
      this.anchor = next ? { key: next.key, offset: 0 } : null;
    }
    // 全都放得下，就没有什么“上面”和“下面”
    if (this.total <= this.height) this.toEnd();
    if (this.selected && !blocks.some(({ key, pick }) => pick && key === this.selected)) this.selected = null;
  }

  private top(): number {
    const most = Math.max(0, this.total - this.height);
    if (!this.anchor) return most;
    const at = this.blocks.findIndex(({ key }) => key === this.anchor?.key);
    return at < 0 ? most : Math.min(most, this.starts[at] + Math.min(this.anchor.offset, Math.max(0, this.blocks[at].lines.length - 1)));
  }

  private put(wanted: number): void {
    const top = Math.max(0, wanted);
    if (top >= Math.max(0, this.total - this.height)) return this.toEnd();
    if (!this.anchor) this.last = this.blocks.at(-1)?.key ?? null;
    const at = this.at(top);
    this.anchor = this.blocks[at] ? { key: this.blocks[at].key, offset: top - this.starts[at] } : null;
  }

  /** 第几行属于第几条 */
  private at(line: number): number {
    let at = this.starts.length - 1;
    while (at > 0 && this.starts[at] > line) at--;
    return at;
  }

  /** 滚动几行。滚不动了返回 false */
  scroll(by: number): boolean {
    const before = this.top();
    this.put(before + by);
    return this.top() !== before;
  }
  page(by: number): boolean { return this.scroll(by * Math.max(1, this.height - 2)); }
  toEnd(): void { this.anchor = null; this.last = null; }
  /** 从这一条看起。它已经看得见，或者还没有它，就不动 */
  reveal(key: string): boolean {
    const at = this.blocks.findIndex((block) => block.key === key);
    if (at >= 0 && this.starts[at] < this.top()) this.put(this.starts[at]);
    return at >= 0;
  }

  /** 往上看的时候，后面来了几条还没露出来的 */
  get unseen(): number {
    if (!this.anchor || !this.last) return 0;
    const at = this.blocks.findIndex(({ key }) => key === this.last);
    const end = this.top() + this.height;
    return at < 0 ? 0 : this.blocks.filter(({ counts }, index) => counts && index > at && this.starts[index] >= end).length;
  }

  /** 上一条、下一条。还没选过的，从看得见的最后一条开始 */
  move(by: number): boolean {
    const picks = this.blocks.flatMap(({ key, pick }, index) => (pick ? [{ key, index }] : []));
    if (!picks.length) return false;
    const now = picks.findIndex(({ key }) => key === this.selected);
    if (now < 0) {
      const end = this.top() + this.height, seen = picks.filter(({ index }) => this.starts[index] < end);
      this.select((seen.at(-1) ?? picks[0]).key);
      return true;
    }
    const next = Math.min(picks.length - 1, Math.max(0, now + by));
    if (next === now) return this.scroll(by * 3);
    // 比屏幕还长的一条，先把它看完再去下一条
    const start = this.starts[picks[now].index], size = this.blocks[picks[now].index].lines.length, top = this.top();
    if (size > this.height && (by > 0 ? start + size > top + this.height : start < top)) return this.scroll(by * Math.max(1, Math.floor(this.height / 2)));
    this.select(picks[next].key, by);
    return true;
  }

  /** 选中这一条，并让它看得见 */
  select(key: string | null, by = -1): void {
    this.selected = key;
    const at = this.blocks.findIndex((block) => block.key === key);
    if (at < 0) return;
    const start = this.starts[at], size = this.blocks[at].lines.length, top = this.top();
    if (size > this.height) this.put(by > 0 ? start : start + size - this.height);
    else if (start < top) this.put(start);
    else if (start + size > top + this.height) this.put(start + size - this.height);
  }

  /** 屏幕上第几行是哪一条，鼠标点的时候用 */
  hit(row: number): Block | undefined { return this.blocks[this.at(this.top() + row)]; }

  /** 屏幕上每一行该画什么 */
  *visible(): Generator<{ row: number; line: Line; block: Block; index: number }> {
    const top = this.top();
    for (let at = Math.max(0, this.at(top)); at < this.blocks.length; at++) {
      const block = this.blocks[at];
      for (let index = Math.max(0, top - this.starts[at]); index < block.lines.length; index++) {
        const row = this.starts[at] + index - top;
        if (row >= this.height) return;
        yield { row, line: block.lines[index], block, index };
      }
    }
  }
}

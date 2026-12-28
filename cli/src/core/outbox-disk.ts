import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { Emitter } from "./events.ts";
import { passing, type Ask } from "./http.ts";
import type { Draft, Outbox, Outgoing } from "./outbox.ts";
import { Problem, toProblem } from "./problem.ts";
import { unless } from "./session.ts";
import { alive, names, pause, read, remove, write } from "./store.ts";
import type { Created, Message, StoredFile } from "./types.ts";
import { markOf, sendFile } from "./upload.ts";

/** 论坛记得同一个 Idempotency-Key 24 小时，留一点余地 */
const REMEMBERED_MS = 23 * 3600_000;
/** 断网时自己再试，每次多等一会儿，加起来大约一分半。还不行就留着，等人说再来 */
const PAUSES = [3, 6, 12, 20, 30];

/** 存在本机的一件。body 定下来以后就不变，重来时要一模一样 */
type Kept = { id: string; key: string; pid: number; at: number; mark: string; draft: Draft; body?: string; files?: Record<string, { mark: string; key?: string; markdown?: string }> };

export class DiskOutbox extends Emitter<{ change: [Outgoing] }> implements Outbox {
  private readonly folder: () => string;
  private readonly request: <T>(path: string, ask?: Ask) => Promise<T>;
  private readonly items = new Map<string, Outgoing>();
  private readonly kept = new Map<string, Kept>();
  /** 给同一个人的按先后来 */
  private readonly lines = new Map<string, Promise<void>>();
  private readonly stops = new Map<string, AbortController>();

  /** folder：相对我们自己文件夹的路径 */
  constructor(folder: () => string, request: <T>(path: string, ask?: Ask) => Promise<T>) {
    super();
    this.folder = folder;
    this.request = request;
  }

  private file(id: string): string { return `${this.folder()}/outbox/${id}.json`; }
  private save(kept: Kept) { this.kept.set(kept.id, kept); write(this.file(kept.id), kept); }

  send(draft: Draft): Outgoing {
    const wanted = { ...draft, files: draft.files?.map((file) => path.resolve(file)) }, mark = markOfDraft(wanted);
    // 一模一样的上次断在半路，就接着那一次来，用同一个编号，不会发出两份
    const before = this.leftovers().find((kept) => kept.mark === mark && Date.now() - kept.at < REMEMBERED_MS);
    const kept: Kept = before ? { ...before, pid: process.pid } : { id: randomUUID(), key: randomUUID(), pid: process.pid, at: Date.now(), mark, draft: wanted };
    this.save(kept);
    return this.queue(kept);
  }

  private queue(kept: Kept): Outgoing {
    const item = this.set({ id: kept.id, draft: kept.draft, at: kept.at, state: "waiting" });
    const line = kept.draft.kind === "message" ? `m${kept.draft.userId}` : kept.id;
    const stop = new AbortController();
    this.stops.set(kept.id, stop);
    const turn = (this.lines.get(line) ?? Promise.resolve()).then(() => this.run(kept, stop.signal));
    this.lines.set(line, turn);
    void turn.then(() => { if (this.lines.get(line) === turn) this.lines.delete(line); });
    return item;
  }

  private set(item: Outgoing): Outgoing {
    this.items.set(item.id, item);
    this.emit("change", item);
    return item;
  }

  private async run(kept: Kept, signal: AbortSignal) {
    const { id, draft, at } = kept, base = { id, draft, at };
    try {
      for (let failed = 0; ;) {
        try {
          kept = await this.withFiles(kept, signal);
          if (signal.aborted) return;
          this.set({ ...base, state: "sending" });
          const where = draft.kind === "post" ? "/posts" : draft.kind === "reply" ? `/posts/${draft.postId}/replies` : `/conversations/${draft.userId}/messages`;
          const result = await this.request<Created | Message>(where, { method: "POST", json: JSON.parse(kept.body!), key: kept.key, signal });
          remove(this.file(id));
          this.kept.delete(id);
          this.set({ ...base, state: "sent", result });
          return;
        } catch (error) {
          const why = toProblem(error);
          if (signal.aborted) return;
          if (!passing(why) || failed >= PAUSES.length) throw why;
          this.set({ ...base, state: "sending", why });
          await pause(PAUSES[failed++]! * 1000, signal);
        }
      }
    } catch (error) {
      if (!signal.aborted) this.set({ ...base, state: "failed", why: toProblem(error) });
    }
  }

  /** 先把文件传上去，再定下正文。传好一个记一个，重来时不用再传 */
  private async withFiles(kept: Kept, signal: AbortSignal): Promise<Kept> {
    if (kept.body) return kept;
    const { draft } = kept, files = draft.files ?? [], done: Record<string, { mark: string; key?: string; markdown?: string }> = { ...kept.files };
    const keep = () => { kept = { ...kept, files: { ...done } }; this.save(kept); };
    for (const [index, file] of files.entries()) {
      const mark = await markOf(file), before = done[file]?.mark === mark ? done[file] : undefined;
      if (before?.markdown) continue;
      const base = { id: kept.id, draft, at: kept.at, state: "uploading" as const };
      const saved: StoredFile = await sendFile(this.request, file, {
        signal, key: before?.key,
        onKey: (key) => { done[file] = { mark, key }; keep(); },
        onProgress: (sent, total) => { if (!signal.aborted) this.set({ ...base, upload: { file, index, count: files.length, sent, total } }); },
      });
      done[file] = { mark, markdown: saved.markdown };
      keep();
    }
    const content = [draft.content.trim(), ...files.map((file) => done[file]!.markdown!)].filter(Boolean).join("\n\n");
    const body = draft.kind === "post" ? { boardId: draft.boardId, title: draft.title, content } : draft.kind === "reply" ? { content, to: draft.to, quote: draft.quote } : { content };
    kept = { ...kept, body: JSON.stringify(body) };
    this.save(kept);
    return kept;
  }

  done(id: string, { signal }: { signal?: AbortSignal } = {}): Promise<Outgoing> {
    let off = () => {};
    const settled = new Promise<Outgoing>((resolve, reject) => {
      const check = (item: Outgoing | undefined) => {
        if (!item) reject(new Problem("not_found", { what: id }));
        else if (item.id === id && item.state === "sent") resolve(item);
        else if (item.id === id && item.state === "failed") reject(item.why ?? new Problem("unknown"));
      };
      off = this.on("change", check);
      check(this.items.get(id));
    });
    return unless(signal, settled).finally(() => off());
  }

  retry(id: string): Outgoing | null {
    const running = this.items.get(id);
    if (running && running.state !== "failed") return running;
    const kept = this.kept.get(id) ?? this.leftovers().find((one) => one.id === id);
    if (!kept) return null;
    // 论坛已经不记得那个编号了，用新的
    const fresh: Kept = { ...kept, pid: process.pid, ...(Date.now() - kept.at > REMEMBERED_MS && { key: randomUUID(), at: Date.now() }) };
    this.save(fresh);
    return this.queue(fresh);
  }

  discard(id: string): void {
    this.stops.get(id)?.abort();
    this.stops.delete(id);
    this.items.delete(id);
    this.kept.delete(id);
    remove(this.file(id));
  }

  list(): Outgoing[] { return [...this.items.values()]; }

  /** 写它的那个窗口已经不在了的 */
  private leftovers(): Kept[] {
    return names(`${this.folder()}/outbox`).filter((name) => /^[0-9a-f-]{36}\.json$/.test(name)).map((name) => read<Kept>(`${this.folder()}/outbox/${name}`))
      .filter((kept): kept is Kept => !!kept?.draft && !this.items.has(kept.id) && (kept.pid === process.pid || !alive(kept.pid))).sort((a, b) => a.at - b.at);
  }

  left(): (Outgoing & { sure: boolean })[] {
    return this.leftovers().map(({ id, draft, at }) => ({ id, draft, at, state: "failed", sure: Date.now() - at < REMEMBERED_MS }));
  }
}

function markOfDraft(draft: Draft): string {
  const files = draft.files?.map((file) => { try { const { size, mtimeMs } = fs.statSync(file); return `${size}-${mtimeMs}`; } catch { return ""; } });
  return createHash("sha256").update(JSON.stringify([draft, files])).digest("hex");
}

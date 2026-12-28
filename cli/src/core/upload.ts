import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { Ask } from "./http.ts";
import { kindOf, withoutPlace } from "./photo.ts";
import { Problem } from "./problem.ts";
import type { StoredFile, Upload } from "./types.ts";

/** 不是图片的，比这个大就一块一块传，断了能接着传 */
const WHOLE_MOST = 1024 * 1024;
/** 论坛一次请求最多收 50 MB，再大的图片也要一块一块传 */
const PICTURE_MOST = 48 * 1024 * 1024;
type Request = <T>(path: string, ask?: Ask) => Promise<T>;
export type Sending = {
  onProgress?: (sent: number, total: number) => void;
  signal?: AbortSignal;
  /** 上次传到一半的那个 */
  key?: string;
  /** 开始分块传了，记下它，断了能接着 */
  onKey?: (key: string) => void;
};

/** 文件现在的样子。传到一半被改了，就对不上了 */
export const markOf = async (file: string): Promise<string> => { const { size, mtimeMs } = await check(file); return `${size}-${Math.round(mtimeMs)}`; };

async function check(file: string) {
  let found;
  try {
    found = await fs.stat(file);
  } catch (error) {
    throw new Problem((error as NodeJS.ErrnoException).code === "ENOENT" ? "file_missing" : "file_unreadable", { what: file });
  }
  if (found.isDirectory()) throw new Problem("file_is_folder", { what: file });
  if (!found.isFile()) throw new Problem("file_unreadable", { what: file });
  if (!found.size) throw new Problem("file_empty", { what: file });
  return found;
}

export async function sendFile(request: Request, file: string, options: Sending = {}): Promise<StoredFile> {
  const { size, mtimeMs } = await check(file);
  let handle;
  try {
    handle = await fs.open(file, "r");
  } catch {
    throw new Problem("file_unreadable", { what: file });
  }
  try {
    const head = Buffer.alloc(32);
    await handle.read(head, 0, 32, 0);
    const kind = kindOf(head), name = path.basename(file);
    if (kind === "heic") return await converted(request, file, options);
    if (kind !== "other" || size <= WHOLE_MOST) {
      options.onProgress?.(0, size);
      const data = withoutPlace(Uint8Array.from(await fs.readFile(file)));
      if (data.length > PICTURE_MOST) return await big(request, name, data, options);
      const form = new FormData();
      form.append("file", new Blob([data]), name);
      const saved = await request<StoredFile>("/files", { method: "POST", body: form, timeoutMs: 5 * 60_000, tries: 3, signal: options.signal });
      options.onProgress?.(size, size);
      return saved;
    }
    return await pieces(request, handle, { file, name, size, mtimeMs }, options);
  } catch (error) {
    // 说清楚是哪个文件
    if (error instanceof Problem && ["file_too_large", "file_type_not_allowed", "storage_full"].includes(error.code)) throw new Problem(error.code, { ...error.info, what: file });
    throw error;
  } finally {
    await handle.close();
  }
}

async function pieces(request: Request, handle: fs.FileHandle, about: { file: string; name: string; size: number; mtimeMs: number }, { onProgress, signal, key, onKey }: Sending): Promise<StoredFile> {
  const { file, name, size, mtimeMs } = about;
  const start = () => request<Upload>("/uploads", { method: "POST", json: { name, size }, tries: 3, signal });
  const piece = (at: number, state: Upload, content: Uint8Array<ArrayBuffer>) => request<Upload>(`/uploads/${encodeURIComponent(state.key)}`, { method: "PUT", query: { offset: at }, body: content, timeoutMs: 5 * 60_000, tries: 6, signal });
  let state: Upload | null = null;
  if (key) {
    // 问一声上次收到哪儿了：对不上的位置什么都不会写，只会告诉我们该从哪儿接
    try { state = await piece(size, { key, received: 0, pieceSize: 0, file: null }, new Uint8Array(0)); } catch (error) { if (!(error instanceof Problem) || !["not_found", "invalid_request", "forbidden"].includes(error.code)) throw error; }
  }
  state ??= await start();
  onKey?.(state.key);
  for (let stuck = 0; !state.file;) {
    onProgress?.(state.received, size);
    const at = state.received, content = new Uint8Array(Math.min(state.pieceSize || 4 * WHOLE_MOST, size - at));
    let filled = 0;
    while (filled < content.length) {
      const { bytesRead } = await handle.read(content, filled, content.length - filled, at + filled);
      if (!bytesRead) break;
      filled += bytesRead;
    }
    if (filled < content.length || (await handle.stat()).mtimeMs !== mtimeMs) throw new Problem("file_changed", { what: file });
    state = await piece(at, state, content);
    if (!state.file && state.received <= at && ++stuck > 5) throw new Problem("server_error", { what: file, detail: "the upload does not move" });
  }
  onProgress?.(size, size);
  return state.file;
}

/** 去掉了拍摄地点的大图片，先放在临时的地方，再一块一块传。临时的每次都是新的，所以不记到哪儿了 */
async function big(request: Request, name: string, data: Uint8Array, { onProgress, signal }: Sending): Promise<StoredFile> {
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), "gforo-")), file = path.join(folder, "picture");
  try {
    await fs.writeFile(file, data, { mode: 0o600 });
    const handle = await fs.open(file, "r");
    try {
      return await pieces(request, handle, { file, name, size: data.length, mtimeMs: (await handle.stat()).mtimeMs }, { onProgress, signal });
    } finally {
      await handle.close();
    }
  } finally {
    await fs.rm(folder, { recursive: true, force: true });
  }
}

/** 苹果手机拍的 HEIC，论坛不收。Mac 上自己带着转换工具，转成 JPEG 再传；别的电脑上只能说不收 */
async function converted(request: Request, file: string, options: Sending): Promise<StoredFile> {
  if (process.platform !== "darwin") throw new Problem("file_type_not_allowed", { what: file, detail: "HEIC" });
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), "gforo-"));
  try {
    const fresh = path.join(folder, `${path.basename(file, path.extname(file))}.jpg`);
    const done = await new Promise<boolean>((resolve) => execFile("/usr/bin/sips", ["-s", "format", "jpeg", "-s", "formatOptions", "88", path.resolve(file), "--out", fresh], { signal: options.signal, timeout: 60_000 }, (error) => resolve(!error)));
    if (!done) throw new Problem("file_type_not_allowed", { what: file, detail: "HEIC" });
    return await sendFile(request, fresh, options);
  } finally {
    await fs.rm(folder, { recursive: true, force: true });
  }
}

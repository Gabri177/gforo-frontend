"use client";

import type { ActionResult } from "./actions/run";
import { OFFLINE } from "./attempt";
import { IMAGE_MAX, mediaKind, NO_SPACE, NOT_ALLOWED, PIECE, TOO_LARGE, type FileLimits, type StoredFile } from "./files";

/** 短边超过这么多就缩小。按短边算，长截图才不会缩得看不清字。 */
const SHORT_SIDE = 1600;
/** 苹果手机的浏览器能画的最大面积。 */
const MAX_AREA = 16_000_000;
/** 尺寸不大，但是文件这么大的图，也重新存一遍。 */
const HEAVY = 3 * 1024 * 1024;

const isHeic = (file: File) => /hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name);

async function hasExif(file: File) {
  const head = new Uint8Array(await file.slice(0, 65_536).arrayBuffer());
  for (let i = 0; i < head.length - 4; i++) if (head[i] === 0x45 && head[i + 1] === 0x78 && head[i + 2] === 0x69 && head[i + 3] === 0x66) return true;
  return false;
}

/**
 * 手机拍的照片先缩小再传，传得快，也顺便去掉照片里记着的拍摄地点。
 * square：裁成正方形，头像用。动图不处理，不然就不动了。
 */
async function prepareImage(file: File, square?: number): Promise<File> {
  const jpeg = file.type === "image/jpeg";
  if (!square && !jpeg && file.type !== "image/png" && !isHeic(file)) return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file; // 浏览器打不开的，交给后端判断
  }
  try {
    const { width, height } = bitmap;
    const short = Math.min(width, height);
    const scale = square ? Math.min(1, square / short) : Math.min(1, SHORT_SIDE / short, Math.sqrt(MAX_AREA / (width * height)));
    if (!square && scale === 1 && file.size < HEAVY && !isHeic(file) && !(jpeg && (await hasExif(file)))) return file;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round((square ? short : width) * scale));
    canvas.height = Math.max(1, Math.round((square ? short : height) * scale));
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.imageSmoothingQuality = "high";
    if (square) context.drawImage(bitmap, (width - short) / 2, (height - short) / 2, short, short, 0, 0, canvas.width, canvas.height);
    else context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const type = jpeg || isHeic(file) ? "image/jpeg" : "image/webp";
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.88));
    // 照片哪怕变大一点也用新的，因为原图里可能有拍摄地点
    if (!blob || (!square && !jpeg && !isHeic(file) && blob.size >= file.size)) return file;
    return new File([blob], `${file.name.replace(/\.[^.]*$/, "") || "image"}.${blob.type.split("/")[1]}`, { type: blob.type });
  } finally {
    bitmap.close();
  }
}

/** 读出视频的宽和高，正文里先留好位置，免得放出来时下面的字跳一下。读不出来就算了。 */
async function videoSize(file: File): Promise<{ width: number; height: number } | null> {
  const video = document.createElement("video");
  const url = URL.createObjectURL(file);
  try {
    return await new Promise((resolve) => {
      const done = () => resolve(video.videoWidth && video.videoHeight ? { width: video.videoWidth, height: video.videoHeight } : null);
      video.onloadedmetadata = done;
      video.onerror = () => resolve(null);
      setTimeout(done, 3000);
      video.muted = true;
      video.preload = "metadata";
      video.src = url;
    });
  } finally {
    video.removeAttribute("src");
    URL.revokeObjectURL(url);
  }
}

type Sending = { onProgress?: (ratio: number) => void; signal?: AbortSignal };

/** 用 XMLHttpRequest 是因为 fetch 看不到上传进度。 */
function send<T>(method: string, url: string, body: XMLHttpRequestBodyInit | null, { onProgress, signal }: Sending = {}, type?: string): Promise<ActionResult<T>> {
  return new Promise((resolve) => {
    const request = new XMLHttpRequest();
    const fail = () => resolve({ ok: false, code: OFFLINE });
    if (signal?.aborted) return fail();
    request.open(method, url);
    request.responseType = "json";
    if (type) request.setRequestHeader("Content-Type", type);
    request.upload.onprogress = (event) => { if (event.lengthComputable) onProgress?.(event.loaded / event.total); };
    request.onload = () => (request.response && "ok" in request.response ? resolve(request.response) : fail());
    request.onerror = fail;
    request.onabort = fail;
    signal?.addEventListener("abort", () => request.abort(), { once: true });
    request.send(body);
  });
}

/** 网站在，后端没应 */
const UNREACHABLE = 0;

/** 有网时最多连着试这么多次，每次等得久一点；断网时一直等，连上了接着传。 */
const MAX_TRIES = 7;
const waitForNetwork = (tries: number, signal?: AbortSignal) => new Promise<void>((resolve) => {
  const done = () => { clearTimeout(timer); window.removeEventListener("online", done); signal?.removeEventListener("abort", done); resolve(); };
  const timer = setTimeout(done, navigator.onLine ? Math.min(15_000, 800 * 2 ** tries) : 60_000);
  window.addEventListener("online", done);
  signal?.addEventListener("abort", done);
});

/** 大文件分成很多块传，每一块单独发，断了就从断的地方接着传。 */
async function sendPieces(file: File, { onProgress, onWaiting, signal }: Options): Promise<ActionResult<StoredFile>> {
  type Progress = { fileKey: string; received: number; file: StoredFile | null };
  const started = await send<Progress>("POST", "/file/pieces", JSON.stringify({ name: file.name, size: file.size }), { signal }, "application/json");
  if (!started.ok) return started;
  const { fileKey } = started.data;
  let { received } = started.data;
  for (let tries = 0; ;) {
    const piece = file.slice(received, received + PIECE);
    const from = received;
    const result = await send<Progress>("PUT", `/file/pieces/${fileKey}?offset=${from}`, piece, { signal, onProgress: (ratio) => onProgress?.((from + piece.size * ratio) / file.size) }, "application/octet-stream");
    if (result.ok && result.data.file) return { ok: true, data: result.data.file };
    if (result.ok && result.data.received !== received) {
      received = result.data.received;
      tries = 0;
      onWaiting?.(false);
      continue;
    }
    const broken = !result.ok && result.code !== OFFLINE && result.code !== UNREACHABLE;
    if (signal?.aborted || broken || tries >= MAX_TRIES) {
      // 已经收到的那些不会有人用了。登录过期时后端过几个小时会自己清掉
      void send("DELETE", `/file/pieces/${fileKey}`, null);
      return result.ok ? { ok: false, code: OFFLINE } : result;
    }
    if (navigator.onLine) tries++;
    onWaiting?.(true);
    await waitForNetwork(tries, signal);
  }
}

type Options = Sending & { square?: number; /** 断网了，在等着接上 */ onWaiting?: (waiting: boolean) => void };
/** 太大或者空间满了时，limits 是这个人现在的上限，好告诉对方怎么办 */
export type UploadResult = ActionResult<StoredFile> & { limits?: FileLimits; size?: number };

/** 传一个文件。 */
export async function uploadFile(original: File, { square, ...options }: Options = {}): Promise<UploadResult> {
  const image = original.type.startsWith("image/") || isHeic(original);
  const file = image ? await prepareImage(original, square) : original;
  if (file.size === 0) return { ok: false, code: NOT_ALLOWED };
  if (image && file.size > IMAGE_MAX) return { ok: false, code: TOO_LARGE, size: file.size };
  const known = image ? null : mediaKind(file.name) === "video" ? await videoSize(file) : null;
  const small = image || file.size <= PIECE;
  if (!small) {
    // 大文件传到一半才说太大，就白等了
    const limits = await send<FileLimits>("GET", "/file/limits", null, options);
    if (!limits.ok) return limits;
    const code = file.size > limits.data.file ? TOO_LARGE : limits.data.used + file.size > limits.data.quota ? NO_SPACE : 0;
    if (code) return { ok: false, code, limits: limits.data, size: file.size };
  }
  const form = new FormData();
  form.append("file", file);
  const result = await (small ? send<StoredFile>("POST", "/file", form, options) : sendPieces(file, options));
  return result.ok && known ? { ok: true, data: { ...result.data, ...known } } : result;
}

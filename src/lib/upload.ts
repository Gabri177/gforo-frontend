"use client";

import type { ActionResult } from "./actions/run";
import { OFFLINE } from "./attempt";
import { mediaKind, NEVER_TOO_LARGE, NO_SPACE, NOT_ALLOWED, PIECE, TOO_LARGE, type FileLimits, type StoredFile } from "./files";

/** 短边超过这么多就缩小。按短边算，长截图才不会缩得看不清字。 */
const SHORT_SIDE = 1600;
/** 苹果手机的浏览器能画的最大面积。 */
const MAX_AREA = 16_000_000;
/** 尺寸不用缩小，但是文件这么大的，也重新存一遍，不然要传很久。PNG 多半是截图，尽量原样传，后端能把它压小又不糊。 */
const HEAVY = { photo: 3 * 1024 * 1024, png: 6 * 1024 * 1024 };
/** 后端收到以后还会压一次。这里留得清楚一点，压两次才不会糊；WebP 比 JPEG 省一半流量，Safari 存不了 WebP。 */
const QUALITY = 0.92;

const isHeic = (file: File) => /hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name);

let webp: boolean | undefined;
function canSaveWebp() {
  if (webp === undefined) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    webp = canvas.toDataURL("image/webp").startsWith("data:image/webp");
  }
  return webp;
}

/**
 * 手机拍的照片先缩小再传，传得快。真正压到最小、去掉拍摄地点，是后端的事。
 * square：裁成正方形，头像用。动图不处理，不然就不动了。
 */
async function prepareImage(file: File, square?: number): Promise<File> {
  const png = file.type === "image/png";
  const heic = isHeic(file);
  if (!square && !heic && !png && file.type !== "image/jpeg") return file;
  if (!square && png && file.size < HEAVY.png) return file;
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
    if (!square && scale === 1 && !heic && !png && file.size < HEAVY.photo) return file;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round((square ? short : width) * scale));
    canvas.height = Math.max(1, Math.round((square ? short : height) * scale));
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.imageSmoothingQuality = "high";
    if (square) context.drawImage(bitmap, (width - short) / 2, (height - short) / 2, short, short, 0, 0, canvas.width, canvas.height);
    else context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    // PNG 可能有透明的地方，JPEG 存不了
    const type = canSaveWebp() ? "image/webp" : png ? "image/png" : "image/jpeg";
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, QUALITY));
    if (!blob || (!square && !heic && blob.size >= file.size)) return file;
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
export type UploadResult = ActionResult<StoredFile> & { limits?: FileLimits; size?: number; image?: boolean };

const askLimits = (signal?: AbortSignal) => send<FileLimits>("GET", "/file/limits", null, { signal });

/** 一块一块传的，后端先看名字才知道是不是图片。粘贴来的图有时没有后缀 */
const named = (file: File) => (/\.(png|jpe?g|gif|webp)$/i.test(file.name) ? file : new File([file], `${file.name || "image"}.${file.type.split("/")[1]?.replace(/\W.*/, "") || "png"}`, { type: file.type }));

/** 传一个文件。 */
export async function uploadFile(original: File, { square, ...options }: Options = {}): Promise<UploadResult> {
  const { signal } = options;
  const image = original.type.startsWith("image/") || isHeic(original);
  // 大的传到一半才说太大，就白等了。缩小图片也要一会儿，趁这时候问，不用多等
  const asking = original.size > NEVER_TOO_LARGE ? askLimits(signal) : null;
  const file = image ? await prepareImage(original, square) : original;
  if (file.size === 0) return { ok: false, code: NOT_ALLOWED };
  const known = image ? null : mediaKind(file.name) === "video" ? await videoSize(file) : null;
  if (asking && file.size > NEVER_TOO_LARGE) {
    const limits = await asking;
    if (!limits.ok) return limits;
    const code = file.size > (image ? limits.data.image : limits.data.file) ? TOO_LARGE : limits.data.used + file.size > limits.data.quota ? NO_SPACE : 0;
    if (code) return { ok: false, code, limits: limits.data, size: file.size, image };
  }
  const form = new FormData();
  form.append("file", file);
  const result = await (file.size <= PIECE ? send<StoredFile>("POST", "/file", form, options) : sendPieces(image ? named(file) : file, options));
  if (result.ok) return known ? { ok: true, data: { ...result.data, ...known } } : result;
  if (result.code !== TOO_LARGE && result.code !== NO_SPACE) return result;
  // 刚才还够，传的时候上限改小了，或者同时传的把空间用完了
  const limits = await askLimits(signal);
  return limits.ok ? { ...result, limits: limits.data, size: file.size, image } : result;
}

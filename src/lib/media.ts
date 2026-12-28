import type { Compression } from "./uploads";

/** 一个传上来的视频现在是什么样，和后端的 FileStateVO 一样。压小以后名字、大小都会变，网址不变。 */
export type FileState = {
  fileKey: string;
  /** 现在是哪一份。拼在网址后面 ?v=，看到一半就不会换掉 */
  version: string;
  /** 还在压 */
  pending: boolean;
  percent: number;
  /** 哪种浏览器都能放 */
  playable: boolean;
  poster: boolean;
  name: string;
  size: number;
  width: number | null;
  height: number | null;
  seconds: number | null;
};
/** 一次最多问这么多个，和后端一样 */
export const MAX_STATES = 50;

type Saved = { count: number; before: number; after: number };
export type MediaFile = { fileKey: string; name: string; image: boolean; size: number };
/** 后台看的：在压什么、省了多少、哪些没压成。和后端的 MediaStatusVO 一样 */
export type MediaStatus = {
  alive: boolean;
  problem: string | null;
  now: (MediaFile & { percent: number })[];
  waiting: number;
  older: { on: boolean; left: number; total: number };
  pictures: Saved;
  videos: Saved;
  failedCount: number;
  failed: (MediaFile & { note: string | null; time: string | null })[];
};

/**
 * 每一档压到多大，后台给站长看的例子，单位是字节。都是真的压出来的：一张 2844×1600 的手机照片，
 * 和一段 10 秒 1080p 的手机视频（17 Mbps），换算成 1 分钟。改了 media/picture.go 或 video.go 里的清晰度，这里要重新量。
 */
const KB = 1024, MB = 1024 * KB;
export const EXAMPLE = {
  photo: { before: 2757 * KB, SMALL: 251 * KB, BALANCED: 396 * KB, CLEAR: 771 * KB },
  minute: { before: 125 * MB, SMALL: 13 * MB, BALANCED: 24 * MB, CLEAR: 46 * MB },
} satisfies Record<string, Record<Compression["quality"] | "before", number>>;
/** 能选的最长边。最大到 2560，再大压缩的容器内存不够，见 media/video.go。以前存的是别的数，也会列出来 */
export const SIDES = [1280, 1920, 2560];

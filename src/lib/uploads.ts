import type { BadgeArt } from "./badges";

/** 能传多大，三样，单位都是 MB：一张图片、一个视频或文件、一共能存多少。null 是没有写。 */
export type UploadSize = { imageMb: number | null; fileMb: number | null; spaceMb: number | null };
export const SIZE_KEYS = ["imageMb", "fileMb", "spaceMb"] as const satisfies readonly (keyof UploadSize)[];
export type SizeKey = (typeof SIZE_KEYS)[number];

/** 上传以后要不要压缩。maxSide 是压完最长的那条边，像素 */
export const QUALITIES = ["SMALL", "BALANCED", "CLEAR"] as const;
export const SIDE_LIMITS = { min: 640, max: 7680 };
export type Compression = { enabled: boolean; quality: (typeof QUALITIES)[number]; maxSide: number };

export type SizedTitle = { id: number; name: string; description: string | null; conditionType: string; conditionValue: number | null } & BadgeArt & UploadSize;
/** 后台“图片和视频”那一页。start 是还没有等级的人，most 是每一样最大能填多少，两个都是满的。titles 是等级在前，从低到高。 */
export type UploadSettings = { start: UploadSize; most: UploadSize; titles: SizedTitle[]; /** 保存时带回去，别人先改过就对不上 */ version: string; updateTime: string | null; compression: Compression };
/** 这样改会让 people 个人能传的变少，其中 full 个人存的已经超过新的总空间 */
export type UploadEffect = { people: number; full: number };

const larger = (a: number | null, b: number | null) => (a === null ? b : b === null ? a : Math.max(a, b));
/** 每一样都取大的，和后端 UploadSize.orMore 一样：升了级不会变少。 */
export const orMore = (a: UploadSize, b: UploadSize): UploadSize => ({ imageMb: larger(a.imageMb, b.imageMb), fileMb: larger(a.fileMb, b.fileMb), spaceMb: larger(a.spaceMb, b.spaceMb) });

/** 从低到高走一遍。below 是低一级的人能传多大，空着的就跟着它；size 是这一级实际能传多大。 */
export function reach(levels: UploadSize[]): { below: UploadSize; size: UploadSize }[] {
  let below: UploadSize = { imageMb: null, fileMb: null, spaceMb: null };
  return levels.map((level) => {
    const row = { below, size: orMore(below, level) };
    below = row.size;
    return row;
  });
}

/** 填的字 → 多少 MB。空的是 null，看不懂的是 undefined。能写 2G、1.5 GB，也认全角数字。 */
export function readMb(text: string): number | null | undefined {
  const typed = text.normalize("NFKC").replace(/[\s,]/g, "").toLowerCase();
  if (!typed) return null;
  const [, number, unit] = /^(\d{1,9}(?:\.\d{1,3})?)(?:([mgt])b?)?$/.exec(typed) ?? [];
  const mb = Number(number) * ({ g: 1024, t: 1024 * 1024 }[unit] ?? 1);
  return Number.isInteger(mb) ? mb : undefined;
}

/** 填的数字原样写出来，不四舍五入；正好是整 GB、TB 的才换单位。 */
export function writeMb(mb: number): string {
  const [value, unit] = mb % 1024 ? [mb, "MB"] : mb % (1024 * 1024) ? [mb / 1024, "GB"] : [mb / 1024 / 1024, "TB"];
  return `${value.toLocaleString("en-US")}\u00a0${unit}`;
}

/** 手机拍的 1080p 视频，一分钟大约这么多 MB。只用来举例。 */
const PHONE_VIDEO = 65;
export const phoneVideoMinutes = (mb: number) => mb / PHONE_VIDEO;

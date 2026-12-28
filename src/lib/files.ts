import type { Lang } from "./i18n/dictionaries";
import { quotesIn } from "./quotes";
import { hideSpoilers } from "./spoilers";

/** 上传成功后，后端给的信息。 */
export type StoredFile = { fileKey: string; name: string; size: number; image: boolean; width: number | null; height: number | null; downloads: number; createTime: string; /** 自动压小之前多大，没变过是 null */ firstSize?: number | null; /** 还在压 */ pending?: boolean; /** 视频有封面，网址后面加 ?v=poster */ poster?: boolean };
export type FilePage = { totalRows: number; files: StoredFile[]; used: number; quota: number; /** 自动压缩一共省了多少 */ saved: number };

const MB = 1024 * 1024;
/** 后台填的上限最小是 1 MB，所以不到这么大的不用先问。 */
export const NEVER_TOO_LARGE = MB;
/** 比这个大的，这么大一块一块地传，断网了能接着传。和能传多大没有关系。 */
export const PIECE = 8 * MB;
/** 再攒 exp 经验升到 name，就能到 size 字节 */
export type NextLevel = { name: string; size: number; exp: number };
/** 这个人现在能传多大的，单位是字节，每次都问后端。next 是再升到哪一级会变大，三样各看各的，已经最大了是 null */
export type FileLimits = { image: number; file: number; used: number; quota: number; next: { image: NextLevel | null; file: NextLevel | null; space: NextLevel | null } };
export const TOO_LARGE = 70029;
export const NOT_ALLOWED = 70030;
export const NO_SPACE = 70031;
/** 写明格式，苹果手机选照片时才会自动转成 JPEG。 */
export const IMAGE_ACCEPT = "image/png,image/jpeg,image/gif,image/webp";
export const VIDEO_ACCEPT = "video/mp4,video/quicktime,video/webm,video/x-m4v,.mp4,.mov,.webm,.m4v";

const KEY = "[\\w-]{16,40}";
export const FILE_KEY = new RegExp(`^${KEY}$`);
/** 自己上传的文件在站内的地址。# 后面的宽和高只给浏览器看，图片还没加载完就能留好位置。 */
const OWN_FILE = new RegExp(`^/file/${KEY}(?:#(\\d{1,5})x(\\d{1,5}))?$`);
export const isOwnFile = (value: string) => OWN_FILE.test(value);
/** /file/KEY#宽x高 → KEY */
export const fileKeyOf = (href: string) => href.split("#")[0].slice("/file/".length);
const isWebUrl = (value: string) => /^https?:\/\//i.test(value) && URL.canParse(value);
/** 自带的头像和徽章。 */
const BUILT_IN = /^\/(?:avatars|badges)\/[a-z0-9]+\.svg$/;
/** 别的网站上的图、在这里上传的图，或者自带的图。 */
export const isImageSrc = (value: string) => isWebUrl(value) || isOwnFile(value) || BUILT_IN.test(value);

/** 图片有几种弯法，见 scripts/shapes.mjs 里的 PICTURES。同一张图每次都一样。 */
export const PICTURE_SHAPES = 5;
export const pictureShape = (src: string) => Array.from(src).reduce((sum, char) => sum + char.charCodeAt(0), 0) % PICTURE_SHAPES;

export function imageSize(src: string): { width: number; height: number } | null {
  const [, width, height] = OWN_FILE.exec(src)?.map(Number) ?? [];
  return width > 0 && height > 0 ? { width, height } : null;
}

export const fileHref = ({ fileKey, width, height }: Pick<StoredFile, "fileKey" | "width" | "height">) =>
  `/file/${fileKey}${width && height ? `#${width}x${height}` : ""}`;

export function formatSize(bytes: number, lang: Lang = "en"): string {
  const [value, unit] = bytes >= 1024 * MB ? [bytes / 1024 / MB, "GB"] : bytes >= MB ? [bytes / MB, "MB"] : [bytes && Math.max(bytes / 1024, 0.1), "KB"];
  return `${new Intl.NumberFormat(lang === "zh" ? "zh-CN" : "en", { maximumFractionDigits: value < 10 ? 1 : 0 }).format(value)} ${unit}`;
}

export const extensionOf = (name: string) => (/\.([a-z0-9]{1,6})$/i.exec(name)?.[1] ?? "").toLowerCase();
const VIDEO = ["mp4", "webm", "mov", "m4v"];
const AUDIO = ["mp3", "m4a", "wav", "ogg", "flac", "aac"];
export const mediaKind = (name: string) => (VIDEO.includes(extensionOf(name)) ? "video" : AUDIO.includes(extensionOf(name)) ? "audio" : null);

/** 正文里的第一个视频，列表里直接放。代码块和剧透里的不算。 */
export function videoIn(markdown: string | null): { href: string; name: string; /** 正文里的原样 */ markdown: string } | null {
  const text = hideSpoilers(markdown ?? "").replace(/```[\s\S]*?(```|$)/g, " ").replace(/`[^`\n]*`/g, " ");
  const found = attachmentsIn(text).find(({ image, name }) => !image && mediaKind(name) === "video");
  return found ? { href: found.href, name: found.name, markdown: text.slice(found.start, found.end) } : null;
}

/** 正文里的第一张图，分享到别处时当封面。代码和剧透里的不算。 */
export function firstPicture(markdown: string | null): string | null {
  const text = hideSpoilers(markdown ?? "").replace(/```[\s\S]*?(```|$)/g, " ").replace(/`[^`\n]*`/g, " ");
  const src = /!\[[^\]\n]*\]\(([^\s)]+)/.exec(text)?.[1];
  return src && isImageSrc(src) ? src.split("#")[0] : null;
}

/** 写进正文里的样子。文件名里的符号会被当成排版，所以换掉。 */
export const fileMarkdown = (file: StoredFile) => file.image
  ? `![](${fileHref(file)})`
  : `[${file.name.replace(/\[/g, "(").replace(/]/g, ")").replace(/[\\`*<>~|]/g, " ").trim() || "file"}](${fileHref(file)} "${formatSize(file.size)}")`;

export type Attachment = { key: string; start: number; end: number; image: boolean; href: string; name: string };
const ATTACHED = new RegExp(`(!?)\\[([^\\]\\n]*)\\]\\((/file/(${KEY})(?:#\\d{1,5}x\\d{1,5})?)(?: "[^"\\n]*")?\\)`, "g");
/** 正文里放了哪些自己上传的东西。 */
export const attachmentsIn = (text: string): Attachment[] => Array.from(text.matchAll(ATTACHED), (match) => ({
  key: `${match[4]}-${match.index}`, start: match.index, end: match.index + match[0].length, image: match[1] === "!", href: match[3], name: match[2],
}));

/** 输入框里只显示短字样的：自己上传的东西，和引用的帖子。按先后排。 */
const shortened = (text: string) => [...attachmentsIn(text), ...quotesIn(text).map((quote) => ({ ...quote, image: false }))].sort((a, b) => a.start - b.start);

/** 正文里的一长串地址 → 输入框里显示的短字样，比如 [图片1]、[规则书.pdf]、[帖子的标题]。 */
export type FileLabels = Record<string, string>;
/** 给还没有短字样的取一个，已经有的不变，免得正在写的字忽然变了。没有新的就原样返回。 */
export function labelFiles(text: string, labels: FileLabels, picture: (n: number) => string): FileLabels {
  let next = labels;
  for (const { start, end, image, name } of shortened(text)) {
    const markdown = text.slice(start, end);
    if (Object.hasOwn(next, markdown)) continue;
    const taken = new Set(Object.values(next));
    let n = 1;
    const label = () => `[${image ? picture(n) : n > 1 ? `${name} (${n})` : name}]`;
    while (taken.has(label())) n++;
    next = { ...next, [markdown]: label() };
  }
  return next;
}
/** 正文 → 输入框里显示的。 */
export function hideAddresses(text: string, labels: FileLabels): string {
  let shown = "";
  let done = 0;
  for (const { start, end } of shortened(text)) {
    const markdown = text.slice(start, end);
    shown += text.slice(done, start) + (labels[markdown] ?? markdown);
    done = end;
  }
  return shown + text.slice(done);
}
/** 输入框里显示的 → 正文。 */
export function restoreAddresses(shown: string, labels: FileLabels): string {
  const names = Object.values(labels).map((label) => label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!names.length) return shown;
  const addresses = new Map(Object.entries(labels).map(([markdown, label]) => [label, markdown]));
  return shown.replace(new RegExp(`(?:${names.join("|")})(?!\\(/(?:file|post)/)`, "g"), (label) => addresses.get(label) ?? label);
}

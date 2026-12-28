import type { Lang } from "../dictionaries";
import { SIZE_KEYS, writeMb, type UploadSize } from "../../uploads";
import { words } from "./words";

/** 后台“图片和视频”：每一级能传多大，和自动压缩。 */
export const uploadWords = words({
  heading: "图片和视频", intro: "能传多大、传上来怎么自动压小，都在这里改。保存后马上生效，已经传上来的不会被删。",
  tabs: { limits: "能传多大", compress: "自动压缩" },

  levels: "每一级能传多大", levelsHint: "单位是 MB，1024 MB 就是 1 GB，也可以写 2G。空着就跟着低一级的，灰色的数字就是。",
  others: "别的称号", othersHint: "有这些称号的人，和自己的等级比，每一样都按大的算。空着就是不加。", addOther: "给别的称号也加上", noOther: "还没有别的称号能传得更大。",
  cols: { imageMb: "一张图片", fileMb: "一个视频或文件", spaceMb: "一共能存" }, who: "等级", title: "称号", cell: (who: string, what: string) => `${who}，${what}，MB`,
  start: "还没有等级", startHint: "每个人至少有这么多", exp: (n: string) => `${n} 经验`, atStart: "注册就有",
  picture: ["够放截图", "够放手机照片", "够放手机原图和动图", "够放相机原图"],
  seconds: (n: number) => `约 ${n} 秒的手机视频`, minutes: (n: number) => `约 ${n} 分钟的手机视频`, hours: (n: number) => `约 ${n} 小时的手机视频`,
  holds: (n: string) => `够放 ${n} 个最大的`, holdsNone: "连一个最大的都放不下", adds: "不加", less: (size: string) => `比低一级少，还是按 ${size} 算`,
  range: (max: string) => `填 1 到 ${max} 的整数`, needed: "这里要填",
  changes: (n: number) => `改了 ${n} 处`, undo: "不改了", save: "保存", saved: "存好了，马上生效", fix: "有几格填得不对，改好再存",
  fewer: (n: number) => `有 ${n.toLocaleString("en-US")} 个人能传的会变少`, odd: "有几格看着像填反了", sure: "就这样存", back: "再改改",
  keep: "他们传过的都留着，正在传的也会传完，以后再传就按新的来。", full: (n: number) => `其中 ${n.toLocaleString("en-US")} 个人存的已经比新的总空间多，要先删掉一些才能接着传。`,
  oddLess: (who: string, what: string, size: string, reached: string) => `“${who}”的${what}写了 ${size}，比低一级的 ${reached} 还少。升级不会变少，所以还是按 ${reached} 算。`,
  oddSpace: (who: string) => `“${who}”一共能存的，放不下一个最大的文件。`, more: (n: number) => `还有 ${n} 处。`,

  carries: { imageMb: (size: string) => `图片 ${size}`, fileMb: (size: string) => `视频和文件 ${size}`, spaceMb: (size: string) => `一共 ${size}` },
  can: "能传多大", carriesNothing: "没有加", edit: "去改", editAll: "改每一级能传多大",
  /** 自动压缩的三档，和关掉 */
  quality: { SMALL: "最省空间", BALANCED: "刚刚好", CLEAR: "更清楚" }, off: "不压缩",
  log: { start: "还没有等级的人", none: "空", from: (what: string, before: string, after: string) => `${what} ${before} → ${after}`, more: (n: number) => `再看 ${n} 个` },
}, {
  heading: "Photos and videos", intro: "How much people can upload, and how files are made smaller. Changes apply as soon as you save. Nothing already here gets deleted.",
  tabs: { limits: "Upload limits", compress: "Compression" },

  levels: "How much each level can upload", levelsHint: "In MB. 1024 MB is 1 GB, and you can type 2G. An empty box follows the level before it, shown in gray.",
  others: "Other titles", othersHint: "People with one of these get whichever is larger, this or their level. Empty adds nothing.", addOther: "Add another title", noOther: "No other title raises the limits yet.",
  cols: { imageMb: "One photo", fileMb: "One video or file", spaceMb: "Total space" }, who: "Level", title: "Title", cell: (who: string, what: string) => `${who}, ${what}, MB`,
  start: "No level yet", startHint: "Everyone gets at least this", exp: (n: string) => `${n} XP`, atStart: "From the start",
  picture: ["Screenshots", "Phone photos", "Full-size photos, GIFs", "Camera originals"],
  seconds: (n: number) => `About ${n} sec of phone video`, minutes: (n: number) => `About ${n} min of phone video`, hours: (n: number) => `About ${n} hours of phone video`,
  holds: (n: string) => `Fits ${n} of the largest`, holdsNone: "Can’t fit even one of the largest", adds: "Nothing", less: (size: string) => `Less than the level before, so ${size} still applies`,
  range: (max: string) => `Whole number, 1 to ${max}`, needed: "Enter a number",
  changes: (n: number) => (n === 1 ? "1 change" : `${n} changes`), undo: "Undo", save: "Save", saved: "Saved and in effect", fix: "Fix the marked boxes first",
  fewer: (n: number) => (n === 1 ? "1 person will be able to upload less" : `${n.toLocaleString("en-US")} people will be able to upload less`), odd: "Some of these look swapped", sure: "Save anyway", back: "Keep editing",
  keep: "Everything they uploaded stays, and uploads in progress will finish. The new limits apply to what they send next.", full: (n: number) => (n === 1 ? "1 of them already stores more than the new total and has to delete something first." : `${n.toLocaleString("en-US")} of them already store more than the new total and have to delete something first.`),
  oddLess: (who: string, what: string, size: string, reached: string) => `“${who}”: ${what.toLowerCase()} is ${size}, less than the ${reached} of the level before. Moving up never takes anything away, so ${reached} still applies.`,
  oddSpace: (who: string) => `“${who}”: the total space can’t hold even one of the largest files.`, more: (n: number) => `And ${n} more.`,

  carries: { imageMb: (size: string) => `Photos ${size}`, fileMb: (size: string) => `Files ${size}`, spaceMb: (size: string) => `${size} in total` },
  can: "Upload limits", carriesNothing: "Adds nothing", edit: "Change", editAll: "Change what each level can upload",
  quality: { SMALL: "Smallest", BALANCED: "Balanced", CLEAR: "Clearest" }, off: "Off",
  log: { start: "People with no level", none: "empty", from: (what: string, before: string, after: string) => `${what} ${before} → ${after}`, more: (n: number) => `Show ${n} more` },
});

/** “图片 10 MB · 视频和文件 100 MB · 一共 1 GB”，空着的不写。 */
export const sizeWords = (size: UploadSize, lang: Lang): string => {
  const { carries } = uploadWords[lang];
  return SIZE_KEYS.flatMap((key) => (size[key] === null ? [] : [carries[key](writeMb(size[key]))])).join(" · ");
};

import { words } from "./words";

/** 图片和视频传上来以后压小：看的人见到的、“我的文件”里的，和后台“图片和视频”里的“自动压缩”。 */
export const mediaWords = words({
  shrinking: "正在变小", smaller: (percent: number) => `省了 ${percent}%`, savedAll: (size: string) => `自动压缩帮你省了 ${size}`,
  converting: "正在转成能放的格式", convertingHint: "你的浏览器放不了原来的。好了会自己出现，不用刷新",
  admin: {
    isOn: "自动压缩开着", isOff: "自动压缩关着",
    away: "负责压缩的程序没有在运行", awayHint: "大家照常能传、能看，用的是原来的文件。把它开起来，排着的会接着压：",
    problems: { disk: ["服务器的硬盘快满了，先停下了", "腾出一些空间，会自己接着压。原来的文件都没有动。"], folder: ["负责压缩的程序打不开上传的文件夹", "把后端重启一次，它会把文件夹的权限改好。"] } as Record<string, [string, string]>,
    formHeading: "怎么压", enable: "传上来就自动压小", enableHint: "先发出去，再在后台慢慢压，谁都不用等。照片里的拍摄地点不管开不开都会去掉。",
    quality: "压到什么程度", qualities: { SMALL: ["省地方", "看得出一点模糊，适合硬盘小的服务器"], BALANCED: ["刚刚好", "平常看不出区别"], CLEAR: ["更清楚", "放大也清楚，占的地方多一些"] },
    example: (photo: string, video: string) => `一张照片约 ${photo}，1 分钟视频约 ${video}`, examples: (photo: string, video: string) => `例子是真的压出来的：一张 ${photo} 的手机照片，和一段 1 分钟、${video} 的手机视频。截图里的字不会糊。`,
    side: "视频最长的边", sideHint: "比这大的视频会缩小，小的不会放大。竖着拍的一样算。", sides: { 1280: "1280（720p，手机上看够了）", 1920: "1920（1080p，推荐）", 2560: "2560（2K，压得慢一些）" } as Record<number, string>,
    saved: "已保存。从下一个文件开始", turnedOn: "自动压缩已经打开", turnedOff: "自动压缩已经关掉，以后传的都保持原样",
    savings: "省了多少", total: (size: string) => `一共省下 ${size}`, nothing: "还没有压过文件。传一张照片或一段视频，这里就有数字了。", pictures: "图片", videos: "视频", count: (n: string) => `${n} 个`, from: (before: string, after: string) => `${before} → ${after}`,
    queue: "正在压", idle: "没有在排队的，都压好了", idleOff: "关着的时候不会排队", behind: (n: string) => `后面还有 ${n} 个在等`, waitingFor: (n: string) => `有 ${n} 个在等`,
    older: "以前传的文件", olderHint: "打开自动压缩之前传的，也可以压小。排在新传的后面慢慢来，随时能停。", olderLeft: (n: string) => `还有 ${n} 个没压过`, olderStart: "开始压以前的", olderStop: "停下", olderDone: (done: string, total: string) => `压了 ${done} / ${total}`, olderStarted: "开始了，可以离开这一页", olderStopped: "停下了。压好的不会变回去",
    failed: "没压成的", failedHint: "这些还是原来的样子，照常能看、能下载。", failedMore: (n: string) => `只显示最近的一些，一共 ${n} 个`, retry: "再试一次", retryAll: "全部再试", retried: "又排上了",
    notes: { broken: "文件坏了，或者不是真的图片、视频", timeout: "压得太久，放弃了", "too-big": "画面太大", "too-long": "超过 3 小时", crashed: "压到一半出错了，可能是内存不够" } as Record<string, string>, noteOther: "没说原因",
  },
}, {
  shrinking: "making it smaller", smaller: (percent: number) => `${percent}% smaller`, savedAll: (size: string) => `Compression has saved you ${size}`,
  converting: "Converting this video", convertingHint: "Your browser can’t play the original. It’ll show up here by itself",
  admin: {
    isOn: "Compression is on", isOff: "Compression is off",
    away: "The compression service isn’t running", awayHint: "People can still upload and watch as usual, using the original files. Start it and it picks up where it left off:",
    problems: { disk: ["Paused: the server’s disk is almost full", "Free up some space and it carries on by itself. No original has been touched."], folder: ["The compression service can’t open the upload folder", "Restart the backend once. It repairs the folder’s permissions."] },
    formHeading: "How to compress", enable: "Make uploads smaller automatically", enableHint: "Posts go out first and the work happens in the background, so nobody waits. The place a photo was taken is always removed, even when this is off.",
    quality: "How far?", qualities: { SMALL: ["Smaller", "Slightly soft. For servers with little space"], BALANCED: ["Balanced", "You normally can’t tell the difference"], CLEAR: ["Better", "Sharp even when zoomed in, takes more space"] },
    example: (photo: string, video: string) => `A photo is about ${photo}, a minute of video about ${video}`, examples: (photo: string, video: string) => `Measured on real files: a ${photo} phone photo and one minute of phone video at ${video}. Text in screenshots stays sharp.`,
    side: "Longest side of a video", sideHint: "Larger videos are scaled down, smaller ones are never scaled up. Upright videos count the same way.", sides: { 1280: "1280 (720p, fine on phones)", 1920: "1920 (1080p, recommended)", 2560: "2560 (1440p, slower)" },
    saved: "Saved. Applies from the next file", turnedOn: "Compression is on", turnedOff: "Compression is off. New uploads stay as they are",
    savings: "Space saved", total: (size: string) => `${size} saved so far`, nothing: "Nothing has been compressed yet. Upload a photo or a video to see numbers here.", pictures: "Pictures", videos: "Videos", count: (n: string) => (n === "1" ? "1 file" : `${n} files`), from: (before: string, after: string) => `${before} → ${after}`,
    queue: "Working on", idle: "Nothing in line. Everything is done", idleOff: "Nothing lines up while this is off", behind: (n: string) => `${n} more waiting`, waitingFor: (n: string) => `${n} waiting`,
    older: "Older files", olderHint: "Files uploaded before compression was on can be made smaller too. They wait behind new uploads, and you can stop at any time.", olderLeft: (n: string) => (n === "1" ? "1 file not compressed yet" : `${n} files not compressed yet`), olderStart: "Compress older files", olderStop: "Stop", olderDone: (done: string, total: string) => `${done} of ${total} done`, olderStarted: "Started. You can leave this page", olderStopped: "Stopped. Finished files stay small",
    failed: "Didn’t work", failedHint: "These are still the originals and work as before.", failedMore: (n: string) => `Showing the latest ones, ${n} in all`, retry: "Try again", retryAll: "Try all again", retried: "Back in line",
    notes: { broken: "Damaged, or not really a picture or video", timeout: "Took too long", "too-big": "Too many pixels", "too-long": "Longer than 3 hours", crashed: "Stopped halfway, maybe out of memory" }, noteOther: "No reason given",
  },
});

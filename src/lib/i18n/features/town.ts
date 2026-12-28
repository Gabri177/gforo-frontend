import type { Weather } from "@/lib/town/types";
import { words } from "./words";

type Sky = Record<Weather["sky"], string>;
type Why = Record<Weather["why"], (n: number) => string>;

export const townWords = words({
  town: "小镇", intro: "每个板块是一片街区，说的话越多，房子越高",
  sky: { METEOR: "流星雨", RAIN: "下雨", FOG: "起雾", SUNNY: "晴", BREEZE: "微风" } as Sky,
  why: {
    RECORD: (n) => `今天说了 ${n} 句话，一个月来最热闹`, DEBATE: (n) => `有个帖子里来来回回争了 ${n} 句`, PUZZLED: (n) => `刚才有 ${n} 次一头雾水`,
    SILENT: (n) => `${n} 个小时没人说话，静悄悄的`, SLOW: (n) => `人不多，三个小时只说了 ${n} 句`, LAUGH: (n) => `刚才大家笑了 ${n} 次`,
    LIVELY: (n) => `三个小时说了 ${n} 句，比平时热闹`, WARM: (n) => `刚才送出了 ${n} 个赞`, STEADY: (n) => `三个小时说了 ${n} 句，和平时差不多`,
  } as Why,
  busiest: (title: string) => `最热闹的是《${title}》`, speak: "去说第一句",
  map: "小镇的街区，用左右方向键走动", left: "往左走", right: "往右走",
  district: (name: string, talk: string, today: number, look: string) => `${name}，${look}${talk}${today ? `，今天多了 ${today} 句` : ""}`,
  talk: (posts: string, replies: string) => `${posts} 个帖子，${replies} 条回复`,
  looks: { lot: "刚开张", houses: "", tent: "快闪板块", wood: "匿名板块", shut: "已经封存" },
  week: "这一周长出来的", posts: "帖子", replies: "回复", bricks: "砖", quietWeek: "这一周很安静，来说一句就会亮起一扇窗",
  need: (n: number) => `再有 ${n} 句话就长高一层`, partly: (p: number) => `最上面这一层盖好了 ${p}%`, top: "已经是全镇最高的楼了", floors: (n: number) => `${n} 层`,
  wood: "树林里的人都不留名字", shut: "收摊了，还能进去看", tent: (when: string) => `${when}收摊`, enter: "进去看看",
  lot: "这块地还空着", lotHint: "想一个新板块，大家凑够砖就盖起来",

  canvas: "大家的画布", canvasHint: "点一个格子，再点一种颜色。每人每分钟能画一格，画完大家马上看得到。", painted: (n: string) => `已经画了 ${n} 笔`, paintedInAll: (n: string) => `一共画了 ${n} 笔`,
  board: "像素画布，方向键移动格子，回车用上次的颜色画", colours: "颜色", colour: ["纸", "黑", "灰", "浅灰", "红", "橙", "黄", "绿", "青", "蓝绿", "蓝", "紫", "粉", "桃", "棕", "天蓝"], paintIt: (colour: string) => `画成${colour}`,
  aim: "先点一个格子", ready: "可以画了", wait: (s: number) => `${s} 秒后能再画`, login: "登录后画", blank: "还没人画过", by: (name: string, when: string) => `${name} · ${when}`, gone: "已注销的人", finding: "看看是谁画的…",
  zoomIn: "放大", zoomOut: "缩小", whole: "看整张", offline: "断开了，正在重新连上…",
  wipe: "擦掉一块", wipeHint: "拖出一块要擦的地方", wipeTitle: "擦掉这一块？", wipeBody: (w: number, h: number) => `${w}×${h} 格会变回白纸，拿不回来。操作记录里会留下是谁擦的。`, wipeAction: "擦掉", wiped: "擦掉了", cancel: "不擦了",
  finished: "画完的画", finishedHint: "每个月换一张新的，画完的挂在这里", newMonth: "新的一个月，换了一张新画布", picture: (month: string) => `${month}大家一起画的画`,

  memories: "那年今日", yearsAgo: (n: number) => `${n} 年前的今天`, monthsAgo: (n: number) => (n === 1 ? "上个月的今天" : `${n} 个月前的今天`), replied: (n: string) => `${n} 条回复`,
  noMemories: "往年的今天，这里还没有人说过话", keepOne: "今天写一篇，明年的今天它就会回到这里。", write: "写一篇",
}, {
  town: "Town", intro: "Each board is a district. The more people talk, the taller it grows",
  sky: { METEOR: "Meteor shower", RAIN: "Rain", FOG: "Fog", SUNNY: "Sunny", BREEZE: "Breezy" },
  why: {
    RECORD: (n) => `${n} posts and replies today, the most in a month`, DEBATE: (n) => `One thread went back and forth ${n} times`, PUZZLED: (n) => `${n} puzzled faces just now`,
    SILENT: (n) => `Nobody has spoken for ${n} hours`, SLOW: (n) => `Only ${n} posts and replies in three hours`, LAUGH: (n) => `People laughed ${n} times just now`,
    LIVELY: (n) => `${n} posts and replies in three hours, busier than usual`, WARM: (n) => `${n} likes given just now`, STEADY: (n) => `${n} posts and replies in three hours, about usual`,
  },
  busiest: (title) => `Busiest: “${title}”`, speak: "Say something first",
  map: "Districts of the town. Use the left and right arrow keys to walk", left: "Walk left", right: "Walk right",
  district: (name, talk, today, look) => `${name}, ${look ? `${look}, ` : ""}${talk}${today ? `, ${today} new today` : ""}`,
  talk: (posts, replies) => `${posts} posts, ${replies} replies`,
  looks: { lot: "just opened", houses: "", tent: "pop-up board", wood: "anonymous board", shut: "closed" },
  week: "Built this week", posts: "Posts", replies: "Replies", bricks: "Bricks", quietWeek: "A quiet week. Say something and a window lights up",
  need: (n) => `${n} more posts or replies to the next floor`, partly: (p) => `The next floor is ${p}% built`, top: "Already the tallest in town", floors: (n) => (n === 1 ? "1 floor" : `${n} floors`),
  wood: "Nobody leaves a name in these woods", shut: "Closed, but you can still look inside", tent: (when) => `Packs up ${when}`, enter: "Go inside",
  lot: "This lot is empty", lotHint: "Propose a board. It gets built once people chip in enough bricks",

  canvas: "Everyone’s canvas", canvasHint: "Pick a square, then a colour. One square a minute each, and everybody sees it right away.", painted: (n) => `${n} strokes so far`, paintedInAll: (n) => `${n} strokes in all`,
  board: "Pixel canvas. Arrow keys move the square, Enter paints with your last colour", colours: "Colours", colour: ["paper", "black", "grey", "light grey", "red", "orange", "yellow", "green", "teal", "sea blue", "blue", "purple", "pink", "peach", "brown", "sky blue"], paintIt: (colour) => `Paint it ${colour}`,
  aim: "Pick a square first", ready: "Ready to paint", wait: (s) => `Paint again in ${s}s`, login: "Log in to paint", blank: "Nobody has painted here", by: (name, when) => `${name} · ${when}`, gone: "Closed account", finding: "Finding who painted this…",
  zoomIn: "Zoom in", zoomOut: "Zoom out", whole: "Show everything", offline: "Disconnected. Reconnecting…",
  wipe: "Wipe an area", wipeHint: "Drag over the area to wipe", wipeTitle: "Wipe this area?", wipeBody: (w, h) => `${w}×${h} squares go back to blank paper for good. The moderation log will show who did it.`, wipeAction: "Wipe", wiped: "Wiped", cancel: "Never mind",
  finished: "Finished pictures", finishedHint: "Every month starts a new canvas, and the finished one hangs here", newMonth: "A new month, a new canvas", picture: (month) => `What everyone painted in ${month}`,

  memories: "On this day", yearsAgo: (n) => (n === 1 ? "A year ago" : `${n} years ago`), monthsAgo: (n) => (n === 1 ? "A month ago" : `${n} months ago`), replied: (n) => `${n} replies`,
  noMemories: "Nobody has posted on this day before", keepOne: "Write something today and it comes back here next year.", write: "Write something",
});

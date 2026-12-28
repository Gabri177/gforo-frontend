import { words } from "./words";

/** 楼层彩蛋、寻宝砖、弹幕和有谁在看。 */
export const eggsWords = words({
  // 几个人在看
  watching: (n: number) => `${n.toLocaleString("en-US")}${n >= 100 ? "+" : ""} 人在看`, typing: "有人正在写…",
  // 楼层彩蛋
  built: (floor: number) => `第 ${floor} 层`, builtThen: (floor: number) => `当时的第 ${floor} 层`, floors: { 100: "百层封顶", 666: "六六大顺", 1000: "盖进云里了" } as Record<100 | 666 | 1000, string>,
  yours: "这一层是你盖的", seeBadge: "看看纪念徽章",
  // 寻宝砖
  brick: "一块金砖，点一下就归你", dug: (n: number) => `挖到金砖，+${n} 块`, dugNote: "一人一天一块，明天再来找", dugHere: (n: number) => `今天这块金砖是你挖到的，+${n}`,
  takenBy: (name: string) => `今天的金砖已经被 ${name} 挖走了`, tooLate: (name: string) => `慢了一步，已经被 ${name} 挖走了`, someone: "别人",
  leftGuest: (n: number) => `今天还有 ${n} 块金砖藏在帖子里，登录后才看得见`, treasure: "寻宝砖", notThisPost: "这个帖子里今天没有金砖，去别的热闹帖子里找找",
  leftMine: (n: number) => (n ? `今天还有 ${n} 块藏在热闹的帖子里` : "今天的都被挖走了，明天再来"), each: (n: number) => `+${n}`,
  // 弹幕
  danmaku: "弹幕", danmakuOn: "打开弹幕", danmakuOff: "关掉弹幕", band: "短回复弹幕，点一条就去那一层", waiting: "短一点的回复会从这里飘过",
  // 后台
  admin: "寻宝砖", adminHint: "每天把几块金砖藏进热闹的帖子，先看到的人点一下就归自己，一人一天一块。填 0 就不藏", perDay: "每天藏几块", worth: "一块值多少砖", range: (min: number, max: number) => `填 ${min} 到 ${max} 的整数`,
}, {
  watching: (n: number) => `${n.toLocaleString("en-US")}${n >= 100 ? "+" : ""} reading`, typing: "Someone is writing…",
  built: (floor: number) => `Floor ${floor}`, builtThen: (floor: number) => `Floor ${floor} back then`, floors: { 100: "Topped out", 666: "Triple six", 1000: "Up in the clouds" },
  yours: "You built this floor", seeBadge: "See your badge",
  brick: "A golden brick. Tap it to keep it", dug: (n: number) => `You found a golden brick: +${n}`, dugNote: "One per person per day. Come back tomorrow", dugHere: (n: number) => `You found today’s golden brick here: +${n}`,
  takenBy: (name: string) => `${name} already found today’s golden brick`, tooLate: (name: string) => `Just too late. ${name} got it first`, someone: "Someone else",
  leftGuest: (n: number) => (n === 1 ? "One golden brick is still hidden in a post today. Log in to see it" : `${n} golden bricks are still hidden in posts today. Log in to see them`), treasure: "Hidden bricks", notThisPost: "No golden brick in this post today. Try other busy posts",
  leftMine: (n: number) => (n ? `${n} still hidden in busy posts today` : "All found today. Back tomorrow"), each: (n: number) => `+${n}`,
  danmaku: "Drift", danmakuOn: "Let short replies drift by", danmakuOff: "Stop the drifting replies", band: "Short replies drifting by. Pick one to go to it", waiting: "Short replies will drift by here",
  admin: "Hidden bricks", adminHint: "Every day a few golden bricks hide in busy posts. Whoever spots one first keeps it, one per person per day. Enter 0 to hide none", perDay: "How many per day", worth: "Bricks each is worth", range: (min: number, max: number) => `Enter a whole number from ${min} to ${max}`,
});

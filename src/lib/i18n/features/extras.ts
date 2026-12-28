import { words } from "./words";

export const extrasWords = words({
  heading: "让帖子更好玩", hint: "不选就是普通帖子", poll: "投票", capsule: "时间胶囊", capsuleHint: "现在写好封起来，到那天才公开",
  drop: "不要这个了", when: "什么时候打开", custom: "自己选", picks: { tomorrow: "明天早上", week: "一周后", month: "一个月后", halfYear: "半年后", year: "一年后" },
  opens: (when: string) => `${when} 自动公开，在那之前只有你知道`, tooSoon: "至少要等 10 分钟", tooFar: "最久只能封 10 年", bury: "埋起来", notHere: "匿名板块里不能用",
}, {
  heading: "Make it more fun", hint: "Pick nothing for a normal post", poll: "Poll", capsule: "Time capsule", capsuleHint: "Write it now, seal it, and it opens on the day you choose",
  drop: "Remove this", when: "When should it open?", custom: "Pick a time", picks: { tomorrow: "Tomorrow morning", week: "In a week", month: "In a month", halfYear: "In half a year", year: "In a year" },
  opens: (when: string) => `Opens to everyone on ${when}. Until then only you know`, tooSoon: "It must stay sealed for at least 10 minutes", tooFar: "10 years is the longest", bury: "Bury it", notHere: "Not available on anonymous boards",
});

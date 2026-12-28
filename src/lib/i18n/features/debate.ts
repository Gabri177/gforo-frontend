import { words } from "./words";

export const debateWords = words({
  label: "辩论擂台", hint: "写下两边，看大家站哪边",
  // 发帖时
  side: { A: "这一边", B: "那一边" }, sample: { A: "比如：甜豆花", B: "比如：咸豆花" }, versus: "对", count: (n: number) => `${n}/20`,
  until: "什么时候结束", days: (n: number) => (n ? `${n} 天` : "一直开着"),
  missing: "两边都要写", same: "两边不能一样", long: "每边最多 20 个字",
  // 帖子里
  choose: "点一边，站过去", closed: "已经结束", stand: "站这边", standing: "你在这边", move: "改站这边", people: (n: string) => `${n} 人`,
  total: (n: string) => `${n} 人选了边`, nobody: "还没有人选边", switched: (n: string) => `${n} 人改了主意`, ends: (when: string) => `${when}结束`,
  say: "说说为什么", moveTitle: (name: string) => `改站「${name}」？`, moveBody: "只能改这一次，改了就不能再换回来。", moveAction: "改站过去",
  best: "最有力的一句", likes: (n: string) => `${n} 个赞`, waitBest: "说得好的回复，获赞最多的会挂在这里",
  won: (name: string, n: number) => `「${name}」赢了，多 ${n} 票`, tie: "打平了", empty: "结束了，没有人选边",
  on: (name: string) => `站在「${name}」`, dockOn: (name: string) => `你站在「${name}」`, dockAsk: "你站哪边？",
  // 通知
  noticeMine: (name: string, percent: number) => `你站的「${name}」赢了，${percent}% 的人和你一样`, noticeWon: (name: string, n: number) => `辩论结束，「${name}」赢了，多 ${n} 票`, noticeTie: "辩论结束，两边打平了", noticeEmpty: "辩论结束，没有人选边",
}, {
  label: "Debate", hint: "Name two sides and see where people stand",
  side: { A: "One side", B: "The other side" }, sample: { A: "Such as: Tea", B: "Such as: Coffee" }, versus: "vs", count: (n) => `${n}/20`,
  until: "When does it end?", days: (n) => (n ? `${n} ${n === 1 ? "day" : "days"}` : "Never"),
  missing: "Name both sides", same: "The two sides must differ", long: "Up to 20 characters each",
  choose: "Tap a side to join it", closed: "Ended", stand: "Join", standing: "You’re here", move: "Switch here", people: (n) => n,
  total: (n) => `${n} took a side`, nobody: "Nobody has taken a side yet", switched: (n) => `${n} changed their mind`, ends: (when) => `Ends ${when}`,
  say: "Say why", moveTitle: (name) => `Switch to “${name}”?`, moveBody: "You can only switch once. There’s no going back.", moveAction: "Switch",
  best: "Strongest line", likes: (n) => `${n} likes`, waitBest: "The most-liked reply from each side will show up here",
  won: (name, n) => `“${name}” won by ${n} ${n === 1 ? "vote" : "votes"}`, tie: "It’s a tie", empty: "Ended with no votes",
  on: (name) => `On “${name}”`, dockOn: (name) => `You’re on “${name}”`, dockAsk: "Which side are you on?",
  noticeMine: (name, percent) => `Your side “${name}” won with ${percent}%`, noticeWon: (name, n) => `The debate ended. “${name}” won by ${n}`, noticeTie: "The debate ended in a tie", noticeEmpty: "The debate ended with no votes",
});

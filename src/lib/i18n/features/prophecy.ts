import { words } from "./words";

export const prophecyWords = words({
  name: "预言", hint: "写下一件还没发生的事，到那天大家来说中没说中",
  statement: "你的预言", optional: "不写就用标题", example: "比如：明年春天这里会下雪", reveal: "哪天揭晓", custom: "自己选一天",
  picks: { tomorrow: "明天", week: "一周后", month: "一个月后", quarter: "三个月后", year: "一年后" },
  plan: (day: string) => `${day}起大家投票三天，然后盖章`, badDay: "揭晓的日子要在明天到一年之内",
  opens: (day: string, left: string) => `${day}揭晓，${left}`, checking: (left: string) => `正在验证，${left}出结果`, counting: "投完了，正在数票", settled: (day: string) => `${day}揭晓了`,
  yes: "我信", no: "我不信", right: "说中了", wrong: "没说中", believers: "的人信", ask: "这件事说中了吗？", first: "还没人表态，你信吗？",
  change: "揭晓前可以改", changeVote: "出结果前可以改", yours: "这是你的预言，等大家来说", yoursNow: "到日子了，等大家来说中没说中",
  voters: (n: string) => `${n} 人投了`, enough: "满 3 票才算数", hidden: "投了就能看到票数",
  seals: { RIGHT: "说中了", WRONG: "没说中", UNSURE: "没有定论" },
  results: { RIGHT: (right: number, all: number) => `${all} 个人投票，${right} 个觉得说中了`, WRONG: (right: number, all: number) => (right ? `${all} 个人投票，只有 ${right} 个觉得说中了` : `${all} 个人投票，没有人觉得说中了`), UNSURE: (_: number, all: number): string => (all ? "票数不够，或者打平了" : "没有人来投票") },
  stood: (yes: string, no: string) => `当初 ${yes} 人信，${no} 人不信`, called: "你看对了", missed: "你这次没看对",
  tagOpen: (left: string) => `预言 · ${left}揭晓`, tagChecking: "预言 · 来说中没中", tagSettled: { RIGHT: "预言说中了", WRONG: "预言没说中", UNSURE: "预言没有定论" },
  notices: {
    due: "你表过态的预言到日子了，说中了吗？", dueMine: "你的预言到日子了，大家正在投票", believed: "你信对了，这个预言说中了",
    result: { RIGHT: "你的预言说中了", WRONG: "你的预言没说中", UNSURE: "你的预言没有定论" },
  },
}, {
  name: "Prediction", hint: "Call something that hasn't happened yet. On the day, everyone says if you were right",
  statement: "Your prediction", optional: "Defaults to the title", example: "For example: it will snow here next spring", reveal: "When can it be checked?", custom: "Pick a day",
  picks: { tomorrow: "Tomorrow", week: "In a week", month: "In a month", quarter: "In 3 months", year: "In a year" },
  plan: (day: string) => `From ${day}, people vote for three days. Then it gets its stamp`, badDay: "Pick a day between tomorrow and a year from now",
  opens: (day: string, left: string) => `Checked on ${day}, ${left}`, checking: (left: string) => `Being checked, result ${left}`, counting: "Voting is over, counting now", settled: (day: string) => `Checked on ${day}`,
  yes: "I believe it", no: "I doubt it", right: "It came true", wrong: "It didn't", believers: "believe it", ask: "Did it come true?", first: "Nobody has said yet. Do you believe it?",
  change: "You can change this until the day", changeVote: "You can change this until the result", yours: "This one is yours. Others decide if they believe it", yoursNow: "The day has come. Others say if you were right",
  voters: (n: string) => `${n} voted`, enough: "It takes 3 votes to count", hidden: "Vote to see the count",
  seals: { RIGHT: "Came true", WRONG: "Not this time", UNSURE: "No verdict" },
  results: { RIGHT: (right: number, all: number) => `${right} of ${all} people say it came true`, WRONG: (right: number, all: number) => (right ? `Only ${right} of ${all} people say it came true` : `None of ${all} people say it came true`), UNSURE: (_: number, all: number): string => (all ? "Too few votes, or a tie" : "Nobody came to vote") },
  stood: (yes: string, no: string) => `${yes} believed it, ${no} didn't`, called: "You called it", missed: "You missed this one",
  tagOpen: (left: string) => `Prediction · ${left}`, tagChecking: "Prediction · did it come true?", tagSettled: { RIGHT: "Prediction came true", WRONG: "Prediction didn't come true", UNSURE: "Prediction: no verdict" },
  notices: {
    due: "A prediction you weighed in on is due. Did it come true?", dueMine: "Your prediction is due, and people are voting", believed: "You were right to believe it. It came true",
    result: { RIGHT: "Your prediction came true", WRONG: "Your prediction didn't come true", UNSURE: "Your prediction ended without a verdict" },
  },
});

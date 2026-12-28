import { words } from "./words";

/** 省流总结，和后台的 AI 设置。 */
export const summaryWords = words({
  offer: "太长不看？点一下省流", again: "重新总结", grown: (n: string) => `后来又多了 ${n} 条回复`, changed: "主楼改过了",
  steps: ["在读这栋楼…", "在挑重点…", "在写成几句话…"], heading: "省流", more: (n: number) => `看 ${n} 个要点`, less: "收起", floor: (n: number) => `${n} 楼`, goTo: (n: number) => `去看第 ${n} 楼`,
  byAi: "AI 写的，可能有错", readAll: (n: string) => `读了 ${n} 条回复`, readSome: (seen: string, total: string) => `挑最热的读了 ${seen} 条，一共 ${total} 条`,
  done: "写好了",
  admin: {
    nav: "AI", heading: "省流总结", intro: "打开以后，长帖子上面会多一个“省流”按钮，点一下就由 Claude 读完，写成几个要点。写好以后大家看的是同一份，不会重复花钱。",
    isOn: "已经打开", isOff: "没有打开", stepsHeading: "怎么拿到密钥",
    steps: ["打开 Claude 的控制台，登录或注册一个账号。", "在“Billing”里充一点钱。用多少扣多少，没有月费。", "在“API keys”里新建一把密钥，复制到这一页。它只完整显示这一次。"],
    openConsole: "打开控制台", sent: "会发出去的只有帖子的标题、主楼和回复。不带是谁写的，盖住的剧透也不发。",
    formHeading: "密钥和模型", key: "API 密钥", keyHint: "加密保存，以后不会再显示。", model: "用哪个模型",
    models: { "claude-opus-5-6": ["Opus 5.6", "写得最好，也最贵"], "claude-sonnet-5-6": ["Sonnet 5.6", "又快又好，便宜一半"], "claude-haiku-5-5": ["Haiku 5.5", "最快，花得最少"] } as Record<string, [string, string]>,
    dayMax: "全站一天最多总结几次", dayMaxHint: "到了这个数，今天就不再总结。每个人一天最多点 10 次。",
    enable: "打开省流总结", enableHint: "保存时会先问一次密钥能不能用，不能用就不会打开。", checking: "正在试这把密钥…", turnedOn: "省流总结已经打开", turnedOff: "已保存，省流总结没有打开",
    problem: "上一次没有写成", problemHint: "对方给的原因：",
  },
}, {
  offer: "Too long? Get the short version", again: "Summarize again", grown: (n: string) => `${n} new replies since`, changed: "The post was edited",
  steps: ["Reading the thread…", "Picking out what matters…", "Writing it up…"], heading: "In short", more: (n: number) => (n === 1 ? "Show 1 point" : `Show ${n} points`), less: "Show less", floor: (n: number) => `#${n}`, goTo: (n: number) => `Go to floor ${n}`,
  byAi: "Written by AI, so it may be wrong", readAll: (n: string) => `Read ${n} replies`, readSome: (seen: string, total: string) => `Read the ${seen} liveliest of ${total} replies`,
  done: "Ready",
  admin: {
    nav: "AI", heading: "Thread summaries", intro: "Adds an “In short” button to long posts. One press and Claude reads the thread and writes down the main points. Everyone sees the same summary, so it’s only paid for once.",
    isOn: "On", isOff: "Off", stepsHeading: "Getting a key",
    steps: ["Open the Claude Console and log in or sign up.", "Add some credit under Billing. You pay for what you use, with no monthly fee.", "Create a key under API keys and copy it here. It’s shown in full only once."],
    openConsole: "Open the Console", sent: "Only the title, the post and the replies are sent. Never who wrote them, and never hidden spoilers.",
    formHeading: "Key and model", key: "API key", keyHint: "Stored encrypted and never shown again.", model: "Which model?",
    models: { "claude-opus-5-6": ["Opus 5.6", "Writes best, costs most"], "claude-sonnet-5-6": ["Sonnet 5.6", "Fast and good, half the price"], "claude-haiku-5-5": ["Haiku 5.5", "Fastest and cheapest"] } as Record<string, [string, string]>,
    dayMax: "Most summaries per day, whole site", dayMaxHint: "After that, no more until tomorrow. Each person can ask 10 times a day.",
    enable: "Turn on summaries", enableHint: "The key is tried when you save. If it doesn’t work, nothing is turned on.", checking: "Trying the key…", turnedOn: "Summaries are on", turnedOff: "Saved. Summaries are off",
    problem: "The last one failed", problemHint: "The reason given:",
  },
});

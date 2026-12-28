import { words } from "./words";

export const capsuleWords = words({
  title: "时间胶囊", intro: "写给以后的话。到时间自动变成帖子，在那之前只有你知道它在。", none: "还没有埋过。写新帖时选“时间胶囊”，挑一个日子。", write: "写一个",
  buried: "还埋着", opened: "已经打开", stuck: "没能打开", opensAt: (when: string) => `${when}打开`, openedAt: (when: string) => `${when}打开了`, writtenAt: (when: string) => `写于 ${when}`,
  see: "去看帖子", rewrite: "拿回来重写", discard: "挖出来扔掉", discardTitle: "扔掉这个胶囊？", discardBody: "里面写的东西会一起消失，找不回来。", discarded: "已经扔掉了", stuckWhy: "板块可能已经关闭，或者内容里有现在不能发的词。",
  noticeOpened: "你的时间胶囊打开了", noticeStuck: "你的时间胶囊没能打开，内容还在", tag: (when: string) => `${when}写下的`, sealed: "埋好了",
}, {
  title: "Time capsules", intro: "Words for later. Each one turns into a post on its day. Until then only you know it exists.", none: "Nothing buried yet. Pick “Time capsule” when you write a post, and choose a day.", write: "Write one",
  buried: "Still buried", opened: "Opened", stuck: "Couldn’t open", opensAt: (when: string) => `Opens ${when}`, openedAt: (when: string) => `Opened ${when}`, writtenAt: (when: string) => `Written ${when}`,
  see: "See the post", rewrite: "Take it back and edit", discard: "Dig up and discard", discardTitle: "Discard this capsule?", discardBody: "What you wrote will be gone for good.", discarded: "Discarded", stuckWhy: "The board may have closed, or the text has a word that is no longer allowed.",
  noticeOpened: "Your time capsule has opened", noticeStuck: "Your time capsule couldn’t open. What you wrote is safe", tag: (when: string) => `Written ${when}`, sealed: "Buried",
});

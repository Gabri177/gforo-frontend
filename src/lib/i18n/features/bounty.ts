import { words } from "./words";

export const bountyWords = words({
  label: "悬赏", hint: "押上几块砖，采纳谁的回答，砖就归谁",
  // 发帖时
  howMany: "出多少砖", other: "其他数量", balance: (n: string) => `你有 ${n} 块`, after: (n: string) => `，发出后剩 ${n} 块`, poor: (n: number) => `悬赏最少 5 块，你只有 ${n} 块。每天来看看、发帖回帖都能攒`,
  until: "几天内选出答案", days: (n: number) => `${n} 天`, rule: "到期没选，就给获赞最多的回答；一个人都没答，砖退给你",
  tooFew: "悬赏最少 5 块砖",
  // 帖子里
  brick: (n: number) => `${n} 块砖`, unit: "块砖", win: "采纳谁的回答，砖就归谁", yours: "在回答下面点“采纳”，砖就送过去",
  left: (when: string) => `${when}到期，没选就给获赞最多的回答`, settling: "到期了，正在看哪条回答赞最多",
  answer: "我来回答", choose: (n: string) => `去挑回答（${n}）`, waiting: "还没有人回答，再等等",
  accept: "采纳", acceptTitle: (name: string, n: number) => `把 ${n} 块砖给 ${name}？`, acceptBody: "采纳以后不能改，也不能收回。", acceptAction: "采纳", accepted: (name: string, n: number) => `${n} 块砖送到 ${name} 那里了`,
  mark: "被采纳", markLiked: "赞最多", won: (n: number) => `拿到了 ${n} 块砖`,
  paid: (n: number) => `${n} 块砖归`, picked: "楼主采纳了这条回答", liked: "到期了，这条回答赞最多", gone: "那条回答后来删掉了", see: "去看这条回答", someone: "已注销的用户",
  returned: (n: number) => `${n} 块砖退回给楼主了`, returnedWhy: "到期也没有给出去",
  dock: (n: number) => `回答被采纳，就能拿到 ${n} 块砖`,
  // 列表
  tag: (n: string) => `悬赏 ${n}`, tagPaid: "已采纳", tagReturned: "悬赏结束",
  // 删帖前
  deleteNote: (n: number) => `已经有人回答过，删掉以后，${n} 块砖会给获赞最多的回答，不退给你。`, deleteBack: (n: number) => `押着的 ${n} 块砖会退给你。`,
  // 通知
  noticeWon: (n: number) => `你的回答被采纳，拿到 ${n} 块砖`, noticeWonLiked: (n: number) => `悬赏到期，你的回答赞最多，拿到 ${n} 块砖`,
  noticeSettled: (n: number) => `悬赏到期，${n} 块砖给了获赞最多的回答`, noticeSettledGone: (n: number) => `悬赏帖删了，但有人回答过，${n} 块砖给了获赞最多的回答`,
  noticeBack: (n: number) => `悬赏到期没人回答，退回 ${n} 块砖`, noticeBackGone: (n: number) => `悬赏帖不在了，退回 ${n} 块砖`,
}, {
  label: "Bounty", hint: "Put up some bricks. Whoever you pick gets them",
  howMany: "How many bricks?", other: "Another amount", balance: (n) => `You have ${n}`, after: (n) => `, ${n} left after posting`, poor: (n) => `A bounty takes at least 5 bricks and you have ${n}. Visit daily, post and reply to earn more`,
  until: "Pick an answer within", days: (n) => `${n} days`, rule: "If you don’t pick in time, the most-liked answer gets them. If nobody answers, they come back to you",
  tooFew: "A bounty needs at least 5 bricks",
  brick: (n) => `${n} bricks`, unit: "bricks", win: "The answer the author picks gets the bricks", yours: "Press “Pick” under an answer to send them over",
  left: (when) => `Ends ${when}. If nothing is picked, the most-liked answer wins`, settling: "Time’s up. Finding the most-liked answer",
  answer: "Answer this", choose: (n) => `Pick an answer (${n})`, waiting: "No answers yet",
  accept: "Pick", acceptTitle: (name, n) => `Give ${n} bricks to ${name}?`, acceptBody: "You can’t change this or take them back.", acceptAction: "Pick this answer", accepted: (name, n) => `${n} bricks went to ${name}`,
  mark: "Picked", markLiked: "Most liked", won: (n) => `Won ${n} bricks`,
  paid: (n) => `${n} bricks went to`, picked: "The author picked this answer", liked: "Time ran out and this answer had the most likes", gone: "That answer has since been deleted", see: "See this answer", someone: "a closed account",
  returned: (n) => `${n} bricks went back to the author`, returnedWhy: "They were not given away in time",
  dock: (n) => `Get picked and win ${n} bricks`,
  tag: (n) => `Bounty ${n}`, tagPaid: "Answered", tagReturned: "Bounty ended",
  deleteNote: (n) => `Someone has already answered, so the ${n} bricks will go to the most-liked answer, not back to you.`, deleteBack: (n) => `The ${n} bricks you put up will come back to you.`,
  noticeWon: (n) => `Your answer was picked. You got ${n} bricks`, noticeWonLiked: (n) => `The bounty ended and your answer had the most likes. You got ${n} bricks`,
  noticeSettled: (n) => `Your bounty ended. ${n} bricks went to the most-liked answer`, noticeSettledGone: (n) => `The bounty post was deleted after someone answered, so ${n} bricks went to the most-liked answer`,
  noticeBack: (n) => `Nobody answered your bounty. ${n} bricks came back`, noticeBackGone: (n) => `Your bounty post is gone. ${n} bricks came back`,
});

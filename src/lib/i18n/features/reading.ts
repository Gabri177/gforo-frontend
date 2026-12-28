import { words } from "./words";

/** 看帖时用到的：段评、只看楼主、追更、关注板块、匿名和快闪。 */
export const readingWords = words({
  comment: "评这句", quoteOf: "评的是", saidHere: (n: number) => `${n} 条段评`, quoting: "在评这一句", dropQuote: "不引用了", seeAll: "去回复区看", goToSentence: "看原文里的这句",
  onlyAuthor: "只看楼主", everyone: "看全部", authorFloors: (n: number) => `楼主的 ${n} 层`, noAuthorFloors: "楼主还没有盖新的楼。",
  notify: "有更新时提醒我", allReplies: "所有新回复", authorOnly: "只要楼主的更新", stop: "取消收藏", authorOnlyDone: "以后只提醒楼主的更新", allDone: "有新回复都会提醒",
  followBoard: "关注板块", followingBoard: "已关注", unfollowBoard: "取消关注", followedBoard: "关注了，新帖会出现在首页的“关注”里", followers: (n: string) => `${n} 人关注`,
  anonymous: "匿名", anonymousBoard: "这里没人知道你是谁。每个帖子会给你一个代号，管理员要看是谁写的也会留下记录。", anonymousReply: "匿名写一条回复",
  anonymousOn: "匿名板块", anonymousHint: "不显示是谁写的，给每个人一个代号。有了帖子以后就不能再改。", anonymousFixed: "已经有帖子了，不能再改。", ends: "快闪板块", endsHint: "到时间自动封存，只能看。", endsAt: "什么时候封存", endsPast: "要选以后的时间",
  popup: "快闪", endsIn: (when: string) => `${when}封存`, sealed: "已封存", sealedHint: "到时间了，只能看，不能再说话。",
  reveal: "看是谁写的", revealTitle: "看看是谁写的？", revealBody: "只在处理违规时用。每看一次，操作记录里都会写下是你看的。", revealAction: "看", revealed: (name: string) => `是 ${name}`, openProfile: "去主页",
}, {
  comment: "Comment on this", quoteOf: "About", saidHere: (n: number) => (n === 1 ? "1 comment here" : `${n} comments here`), quoting: "Commenting on", dropQuote: "Don’t quote", seeAll: "See in replies", goToSentence: "Show it in the text",
  onlyAuthor: "Author only", everyone: "Show all", authorFloors: (n: number) => (n === 1 ? "1 floor by the author" : `${n} floors by the author`), noAuthorFloors: "The author hasn’t added a floor yet.",
  notify: "Tell me about", allReplies: "Every new reply", authorOnly: "The author’s updates only", stop: "Remove from saved", authorOnlyDone: "You’ll only hear about the author’s updates", allDone: "You’ll hear about every new reply",
  followBoard: "Follow board", followingBoard: "Following", unfollowBoard: "Unfollow", followedBoard: "Following. New posts show up under “Following” on the home page", followers: (n: string) => `${n} following`,
  anonymous: "Anonymous", anonymousBoard: "Nobody here knows who you are. You get a nickname for each post, and if an admin looks up an author, it’s logged.", anonymousReply: "Reply anonymously",
  anonymousOn: "Anonymous board", anonymousHint: "Nobody sees who wrote what. Everyone gets a nickname. It can’t be changed once there are posts.", anonymousFixed: "There are posts already, so this can’t change.", ends: "Pop-up board", endsHint: "It closes by itself, and stays readable.", endsAt: "When does it end?", endsPast: "Pick a time in the future",
  popup: "Pop-up", endsIn: (when: string) => `Ends ${when}`, sealed: "Ended", sealedHint: "Time’s up. You can read, but not post.",
  reveal: "See who wrote this", revealTitle: "See who wrote this?", revealBody: "Only for handling violations. Every look is written in the admin log with your name.", revealAction: "Show", revealed: (name: string) => `It’s ${name}`, openProfile: "Open profile",
});

import { words } from "./words";

const times = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
const comma = (n: number) => n.toLocaleString("en-US");

/** 年度报告，一张一张翻着看。 */
export const yearWords = words({
  report: (year: number) => `${year} 年度报告`, mine: (year: number) => `我的 ${year}`, close: "收起来", closed: "收起来了，想看时去你的个人页",
  invite: (year: number) => `你的 ${year}，都在这里了`, inviteNote: (times: number) => `这一年你说了 ${comma(times)} 次话，翻开看看`,
  // 翻页
  card: (n: number, all: number) => `第 ${n} 张，共 ${all} 张`, back: "上一张", next: "下一张", again: "从头再看", others: "别的年份",
  // 封面
  cover: "这一年，你在 Gforo", days: (n: number) => `有 ${comma(n)} 天，你在这里说过话`, soFar: "这一年还没过完，先算到今天", start: "翻开看看",
  // 写了多少
  wrote: "你一共写下", chars: "个字", from: (posts: number, replies: number) => `来自 ${comma(posts)} 个帖子和 ${comma(replies)} 条回复`,
  like: (n: number) => (n < 140 ? "话不多，每一句都算数" : n < 800 ? "差不多写满一张明信片" : n < 100_000 ? `差不多是 ${comma(Math.round(n / 800))} 篇高考作文` : `够印 ${comma(Math.round(n / 100_000))} 本书了`),
  // 几点
  hourTitle: "你最爱在这个时候说话", hour: (h: number) => `${h} 点`, hourTimes: (h: number, n: number) => `${h} 点，${comma(n)} 次`,
  hourNote: (h: number): string => (h < 5 || h === 23 ? "夜深了，你还醒着" : h < 9 ? "天刚亮，你就来了" : h < 12 ? "上午最有话说" : h < 14 ? "吃完午饭，来聊两句" : h < 18 ? "下午总要歇一会儿" : "忙完一天，就到这里来"),
  // 板块
  boardTitle: "你最常去的板块", boardTimes: (n: number) => `在这里说了 ${comma(n)} 次话`,
  // 帖子
  bestTitle: "最热闹的一个帖子", likes: (n: number) => `${comma(n)} 个赞`, replies: (n: number) => `${comma(n)} 条回复`, allLikes: (n: number) => `这一年，你一共收到 ${comma(n)} 个赞`,
  firstTitle: "这一年的第一个帖子", firstOn: (date: string) => `${date}，你是这样开头的`,
  // 坚持
  streakTitle: "最长连着签到", streakDays: "天", badgesTitle: "这一年拿到的徽章", badges: (n: number) => `${comma(n)} 个`,
  // 人
  personTitle: "和你聊得最多的人", personTimes: (n: number) => `你们来回说了 ${comma(n)} 次话`,
  // 最后
  end: (year: number) => `这就是你的 ${year}`, thanks: "谢谢你一直在这里说话", picture: "做成图片", pictureNote: "图片里不写和谁聊天，匿名板块里说的话也不会出现",
  numbers: { posts: "帖子", replies: "回复", chars: "字", likes: "收到的赞" }, lines: { hour: "最爱说话的时候", board: "最常去的板块", best: "最热闹的帖子", streak: "最长连着签到" }, inDays: (n: number) => `${comma(n)} 天`,
  scan: "扫一扫，来 Gforo 坐坐", alt: (year: number) => `${year} 年度报告做成的图片，带二维码`,
  // 空的
  empty: (year: number) => `${year} 年还是一张白纸`, emptyNote: "这一年你还没在这里说过话。发个帖子，或者去别人的帖子里回一句，这里就会有字了。", write: "去发帖", read: "去首页逛逛",
}, {
  report: (year: number) => `Your ${year} in review`, mine: (year: number) => `My ${year}`, close: "Put away", closed: "Put away. You can still open it from your profile",
  invite: (year: number) => `Your ${year}, all in one place`, inviteNote: (n: number) => `You spoke up ${times(n, "time")} this year. Take a look`,
  card: (n: number, all: number) => `Card ${n} of ${all}`, back: "Previous card", next: "Next card", again: "Start over", others: "Other years",
  cover: "This year on Gforo", days: (n: number) => `You had something to say on ${times(n, "day")}`, soFar: "The year isn’t over yet. This is up to today", start: "Open it",
  wrote: "Altogether you wrote", chars: "characters", from: (posts: number, replies: number) => `in ${times(posts, "post")} and ${times(replies, "reply", "replies")}`,
  like: (n: number) => (n < 280 ? "Few words, and every one counted" : n < 1800 ? "Enough to fill a postcard" : n < 400_000 ? `That’s about ${times(Math.round(n / 1800), "page")} of a book` : `Enough for ${times(Math.round(n / 400_000), "book")}`),
  hourTitle: "When you like to talk", hour: (h: number) => `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`, hourTimes: (h: number, n: number) => `${h % 12 || 12} ${h < 12 ? "am" : "pm"}, ${times(n, "time")}`,
  hourNote: (h: number) => (h < 5 || h === 23 ? "Late at night, and still awake" : h < 9 ? "Up with the sun" : h < 12 ? "Mornings are for talking" : h < 14 ? "A chat over lunch" : h < 18 ? "Everyone needs an afternoon break" : "The day is done, time to talk"),
  boardTitle: "The board you visit most", boardTimes: (n: number) => `You spoke up here ${times(n, "time")}`,
  bestTitle: "Your liveliest post", likes: (n: number) => times(n, "like"), replies: (n: number) => times(n, "reply", "replies"), allLikes: (n: number) => `You got ${times(n, "like")} this year`,
  firstTitle: "Your first post of the year", firstOn: (date: string) => `${date}. This is how it began`,
  streakTitle: "Longest check-in streak", streakDays: "days", badgesTitle: "Badges you earned", badges: (n: number) => comma(n),
  personTitle: "Who you talked with most", personTimes: (n: number) => `${times(n, "reply", "replies")} between the two of you`,
  end: (year: number) => `That was your ${year}`, thanks: "Thanks for being part of it", picture: "Make a picture", pictureNote: "The picture never says whom you talked with, or anything from anonymous boards",
  numbers: { posts: "posts", replies: "replies", chars: "characters", likes: "likes received" }, lines: { hour: "Favourite hour", board: "Favourite board", best: "Liveliest post", streak: "Longest check-in streak" }, inDays: (n: number) => times(n, "day"),
  scan: "Scan to visit Gforo", alt: (year: number) => `${year} in review, as a picture with a QR code`,
  empty: (year: number) => `${year} is still a blank page`, emptyNote: "You didn’t post or reply here that year. Write a post, or answer someone else’s, and this page will fill up.", write: "Write a post", read: "Go to the home page",
});

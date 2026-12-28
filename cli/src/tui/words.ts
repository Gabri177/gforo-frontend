import type { Kind, NoticeType } from "../core/index.ts";
import { CLI, type Lang } from "../text/words.ts";
import type { ThemeName } from "./themes.ts";

export type { Lang };
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const zh = {
  you: "你", someone: "有人", gone: "已注销", anonymous: "匿名", system: "站方",
  // 开始
  connecting: "连上论坛", connected: (ms: number) => `连上了，${ms} 毫秒`, who: "认出你是谁", hello: (name: string) => `你好，${name}`, missed: "看看你不在的时候", nothingMissed: "没有新的，正好赶上",
  missedSome: ({ messages, replies, posts, others }: { messages: number; replies: number; posts: number; others: number }) => [messages && `${messages} 条私信`, replies && `${replies} 条回复`, posts && `${posts} 个新帖`, others && `${others} 条别的`].filter(Boolean).join("，"),
  skip: "按任意键直接进去", startFailed: "还连不上，进去等也行",
  // 左边
  news: "动静", chats: "私信", friends: "好友", boards: "板块", online: (n: number) => `${n} 在线`, onlineNow: "在线", moreOf: (n: number) => `还有 ${n} 个`, noChats: "还没有私信", chatsOff: "没有打开",
  offTitle: (what: string) => `“${what}”没有打开`, offBody: "在网页上把它打开，再回到这里就能用，不用重新连。", noFriends: "互相关注就是好友", muted: "静音",
  // 上面和下面
  on: "连着", starting: "正在连", off: "没连上", retrying: (s: number) => (s > 0 ? `断开了，${s} 秒后再试` : "正在重连"), retryingLong: (s: number) => (s > 0 ? `断开了，${s} 秒后自己再试。可以接着写，连上就发` : "正在重连。可以接着写，连上就发"),
  approval: "要你点一下", stopped: "停下了", quietNow: "免打扰", back: "连上了，中间的都补齐了",
  fresh: (n: number) => `${n} 条新的 ↓`, below: "下面还有 ↓", jump: "Ctrl+N 过去", newHere: "下面是新的", loadingOlder: "正在往前翻", loading: "正在打开", start: "从这里开始",
  // 输入
  writeTo: (name: string) => `写给${name}`, writePost: (board: string) => `在「${board}」发新帖，第一行是标题`, writeReply: "回复这个帖子", writeReplyTo: (name: string) => `回复${name}`, writeNews: "按 / 看能做什么", typeToFind: "直接打字，就能找人找板块", listening: "按 / 看能做什么",
  replyTo: (name: string) => `回复 ${name}`, newPost: "新帖", left: (n: number) => `还能写 ${n} 字`, over: (n: number) => `多了 ${n} 字`,
  files: (n: number) => `带 ${n} 个文件`, notHere: "这里不能写，选一个人或者板块",
  // 底下的提示，[键, 做什么]
  hint: { choose: "选一条", send: "发送", newline: "换行", commands: "命令", list: "列表", find: "找人找板块", quit: "退出", open: "打开", reply: "回复", react: "表情", like: "赞", write: "写字", back: "返回", move: "选", newPost: "发新帖", retry: "重发", drop: "不发了", link: "打开链接", reveal: "看剧透", copy: "复制", pick: "选这个", cancel: "算了", next: "看新的", bottom: "到最新", older: "往前翻", preview: "看图", complete: "补全", publish: "发布", keepWriting: "接着写", sendAnyway: "发出去", help: "帮助", reconnect: "现在就连", website: "打开网页" },
  // 每件事的结果
  sending: "正在发", sent: "发出去了", queued: "连上就发", notSent: "没发出去", unsure: "上次断在半路，说不准发出去没有", leftOver: (n: number) => `上次有 ${n} 条没发完，在那里按 r 接着发`, uploading: (name: string, part: number) => `正在传 ${name}  ${part}%`,
  published: "帖子发出去了", replied: "回复了", liked: "赞了", unliked: "收回了赞", reacted: (name: string) => `回应了“${name}”`, unreacted: "收回了表情", copied: "复制好了", copyFailed: "这个终端不让复制", followed: "关注了，有新的会告诉你", unfollowed: "不再关注",
  mutedNow: (name: string) => `${name} 静音了，有新的只记数`, unmutedNow: (name: string) => `${name} 又会提醒你了`, themeNow: (name: string) => `换成了${name}`, languageNow: "好，以后都说中文", motionOn: "动效开了", motionOff: "动效关了", mouseOn: "鼠标开了。选字复制要按住 Option 或 Shift", mouseOff: "鼠标关了，可以直接选字复制",
  quietOn: "免打扰开了，不响也不弹", quietOff: "免打扰关了", quietHours: (from: string, to: string) => `每天 ${from} 到 ${to} 不打扰你`, quietWrong: "这样写：/quiet 23:00-8:00", openedLink: "在浏览器里打开了", linkFailed: "浏览器没打开，网址在上面", attached: (name: string) => `带上了 ${name}，回车一起发`, detached: "文件拿掉了",
  noFile: (name: string) => `找不到 ${name}`, noCommand: (name: string) => `没有 /${name} 这个命令，按 / 看有哪些`, noMatch: "没有找到", nothingNew: "没有新的了", nothingSelected: "先按 Tab 选一条", pressAgain: "再按一次 Ctrl+C 退出，没写完的会留着", cannotPreview: "这张图在终端里看不了，按 o 用浏览器打开", noPicture: "这里没有图",
  // 命令
  commands: {
    go: ["去", "找人、找板块、找帖子"], post: ["发帖", "在板块里发新帖"], reply: ["回复", "回复选中的"], react: ["表情", "给选中的一个表情"], like: ["赞", "赞选中的"], file: ["文件", "带一个文件，也可以直接拖进来"], find: ["搜索", "搜帖子和回复"], who: ["谁在", "哪些好友在线"], news: ["动静", "回复、提到你的、点赞"],
    theme: ["主题", "换颜色，边选边看"], language: ["语言", "中文、English，马上变"], quiet: ["免打扰", "现在，或者 23:00-8:00"], mute: ["静音", "这里有新的不提醒"], follow: ["关注", "关注这个板块或帖子"], effects: ["动效", "开或关"], mouse: ["鼠标", "开或关"], help: ["帮助", "所有的键"], quit: ["退出", "没写完的会留着"],
  } as Record<CommandName, [name: string, about: string]>,
  argument: { go: "名字", post: "标题", file: "文件", find: "要找的字", quiet: "时间", react: "哪个表情", theme: "哪个主题", language: "中文、English" } as Partial<Record<CommandName, string>>,
  themes: { phosphor: ["磷光", "老显示器的绿"], amber: ["琥珀", "老显示器的橙"], ice: ["冰", "冷的蓝"], water: ["水面", "和网站的深色一样"], paper: ["纸", "浅色"] } as Record<ThemeName, [string, string]>,
  reactions: { LAUGH: "哈哈", WOW: "哇", TOUCHED: "感动", CHEER: "加油", LEARNED: "学到了", PUZZLED: "没看懂" } as Record<string, string>,
  // 卡片
  goWhere: "去哪儿", findWhat: "搜什么", people: "人", posts: "帖子", replies: "回复",
  publishTitle: (board: string) => `发到「${board}」`, publishTitleAnonymous: (board: string) => `发到「${board}」，不显示是你写的`, noTitle: "第一行是标题，再写一点内容会更好",
  bigTitle: (lines: number, chars: number) => `有 ${lines} 行、${chars} 字，一次发出去？`, tooLongTitle: (most: number) => `一条最多 ${most} 字`, tooLongBody: "可以当成文本文件发，对方点开看", asFile: "当文件发",
  linkTitle: "这个网址不是论坛的", linkBody: "要在浏览器里打开吗？",
  approveTitle: "在网页上点一下，就能接着用",
  approveCode: "核对一下，网页上也是这个码", approveUrl: "没有自动打开的话，打开这个网址", approveWaiting: "等你在网页上点“连上”", approved: "好了，接着来", approveFailed: "没连上，按回车再试一次",
  stoppedTitle: "实时消息停下了", stoppedMany: "这台电脑开了太多个窗口，关掉一个再按回车。",
  leaveTitle: "还有没发出去的", leaveBody: (n: number) => `${n} 条还没发完。现在走，下次打开再接着发。`,
  whoTitle: "谁在", whoEmpty: "现在没有好友在线", whoHidden: "只看得到愿意让你看到的好友。你自己隐藏了在线状态时，也看不到别人的。",
  // 内容
  picture: "图片", file: "文件", post: "帖子", replyCount: (n: number) => `${n} 回复`, likeCount: (n: number) => `${n} 赞`, pinned: "顶", featured: "精", locked: "锁", closed: "已封存", via: (name: string) => (name === CLI ? "来自命令行" : name ? `由 ${name} 代发` : "代发"), repliedIn: (title: string) => `在《${title}》里`, noPosts: "还没有帖子，写第一个吧", noReplies: "还没有回复", skipped: "离开太久，中间少了一段", skippedMore: (kinds: Kind[]) => `${kinds.map((kind) => ({ message: "私信", notification: "通知", post: "新帖", reply: "回复" })[kind]).join("、")}没有一条条补上，打开对话和帖子就能看全`, noNews: "这里会出现回复、提到你的和点赞", sayHello: (name: string) => `和${name}说点什么吧`, notYet: (n: number) => `还有 ${n} 条回复没显示`, notFriend: "互相关注以后才能在这里发私信", quoteOf: "评", blank: "什么都没写",
  today: "今天", yesterday: "昨天", justNow: "刚刚",
  notice: { reply: "回复了你", mention: "提到了你", quote: "引用了你的帖子", like: "赞了你", reaction: "回应了你", follow: "关注了你", friend: "和你成为好友了", followed_post_reply: "回复了你关注的帖子", message: "给你发了私信", announcement: "公告", connection: "你的一个连接有变化，去网站上看", moderation: "站方处理了", bricks: "砖头", play: "玩法有新进展" } as Record<NoticeType, string>,
  posted: "发了新帖", repliedTo: "回复了",
  // 系统通知和标题
  titleNew: (n: number) => `(${n}) `, wrote: (name: string) => `${name} 发来消息`, tooSmall: "窗口太小了，拉大一点", 
  // 帮助
  help: [
    ["写和发", [["Enter", "发送"], ["Ctrl+J", "换行"], ["↑ ↓", "找回刚才写过的"], ["Tab", "补全名字，或者去选消息"], ["Ctrl+W  Ctrl+U", "删一个词，删到行首"], ["Ctrl+Y", "拿回刚删的"]]],
    ["去别处", [["Ctrl+K", "找人、找板块、找帖子"], ["Ctrl+N", "去有新消息的地方"], ["Alt+↑ Alt+↓", "上一个，下一个"], ["Esc", "返回"], ["PageUp PageDown", "往前翻，往后翻"], ["Ctrl+E（没写字时）", "回到最新"]]],
    ["选中一条以后", [["Enter", "打开"], ["r", "回复；没发出去的就是重发"], ["l", "赞"], ["e", "表情"], ["o", "打开链接"], ["v", "看图"], ["x", "看剧透"], ["c", "复制"]]],
    ["别的", [["/", "所有命令"], ["Ctrl+R", "断开时马上重连"], ["Ctrl+L", "重画一遍"], ["Ctrl+Z", "放到后台，fg 回来"], ["Ctrl+C 两次", "退出"]]],
  ] as [string, [string, string][]][],
};

export type CommandName = "go" | "post" | "reply" | "react" | "like" | "file" | "find" | "who" | "news" | "theme" | "language" | "quiet" | "mute" | "follow" | "effects" | "mouse" | "help" | "quit";
export type Words = typeof zh;

const en: Words = {
  you: "you", someone: "Someone", gone: "deleted account", anonymous: "Anonymous", system: "Forum",
  connecting: "Reaching the forum", connected: (ms) => `connected in ${ms} ms`, who: "Finding out who you are", hello: (name) => `hello, ${name}`, missed: "Checking what you missed", nothingMissed: "nothing new, you're right on time",
  missedSome: ({ messages, replies, posts, others }) => [messages && plural(messages, "message"), replies && plural(replies, "reply", "replies"), posts && plural(posts, "new post"), others && `${others} more`].filter(Boolean).join(", "),
  skip: "Press any key to go straight in", startFailed: "can't connect yet, you can wait inside",
  news: "Activity", chats: "Messages", friends: "Friends", boards: "Boards", online: (n) => `${n} online`, onlineNow: "online", moreOf: (n) => `${n} more`, noChats: "No messages yet", chatsOff: "Switched off",
  offTitle: (what) => `“${what}” is switched off`, offBody: "Switch it on on the website and come back here. No need to connect again.", noFriends: "Follow each other to be friends", muted: "muted",
  on: "connected", starting: "connecting", off: "not connected", retrying: (s) => (s > 0 ? `offline, next try in ${s}s` : "reconnecting"), retryingLong: (s) => (s > 0 ? `Offline, trying again in ${s}s. Keep writing, it goes out once you're back` : "Reconnecting. Keep writing, it goes out once you're back"),
  approval: "needs your click", stopped: "stopped", quietNow: "quiet", back: "Back online, nothing was missed",
  fresh: (n) => `${n} new ↓`, below: "more below ↓", jump: "Ctrl+N to go there", newHere: "new from here", loadingOlder: "Loading earlier ones", loading: "Opening", start: "This is the beginning",
  writeTo: (name) => `Write to ${name}`, writePost: (board) => `New post in ${board}, first line is the title`, writeReply: "Reply to this post", writeReplyTo: (name) => `Reply to ${name}`, writeNews: "Press / to see what you can do", typeToFind: "Just type to find people and boards", listening: "Press / to see what you can do",
  replyTo: (name) => `reply to ${name}`, newPost: "new post", left: (n) => `${n} left`, over: (n) => `${n} too many`,
  files: (n) => plural(n, "file") + " attached", notHere: "You can't write here. Pick a person or a board",
  hint: { choose: "choose one", send: "send", newline: "new line", commands: "commands", list: "list", find: "find anyone", quit: "quit", open: "open", reply: "reply", react: "react", like: "like", write: "write", back: "back", move: "choose", newPost: "new post", retry: "resend", drop: "drop it", link: "open link", reveal: "spoiler", copy: "copy", pick: "pick", cancel: "cancel", next: "what's new", bottom: "newest", older: "earlier", preview: "view picture", complete: "complete", publish: "publish", keepWriting: "keep writing", sendAnyway: "send", help: "help", reconnect: "connect now", website: "open the website" },
  sending: "sending", sent: "sent", queued: "goes out when you're online", notSent: "Not sent", unsure: "It broke off last time, it may have gone out", leftOver: (n) => `${plural(n, "message")} didn't go out last time. Press r on it to send`, uploading: (name, part) => `Uploading ${name}  ${part}%`,
  published: "Your post is out", replied: "Replied", liked: "Liked", unliked: "Took back your like", reacted: (name) => `Reacted “${name}”`, unreacted: "Took back your reaction", copied: "Copied", copyFailed: "This terminal doesn't allow copying", followed: "Following. We'll tell you what's new", unfollowed: "Not following any more",
  mutedNow: (name) => `${name} is muted, new ones are only counted`, unmutedNow: (name) => `${name} will let you know again`, themeNow: (name) => `Changed to ${name}`, languageNow: "OK, English from now on", motionOn: "Effects are on", motionOff: "Effects are off", mouseOn: "Mouse is on. Hold Option or Shift to select text", mouseOff: "Mouse is off, select text as usual",
  quietOn: "Quiet: no sound, no pop-ups", quietOff: "Quiet is off", quietHours: (from, to) => `Quiet every day from ${from} to ${to}`, quietWrong: "Write it like this: /quiet 23:00-8:00", openedLink: "Opened in your browser", linkFailed: "The browser didn't open. The address is above", attached: (name) => `${name} is attached, press Enter to send`, detached: "File removed",
  noFile: (name) => `Can't find ${name}`, noCommand: (name) => `There's no /${name}. Press / to see them all`, noMatch: "Nothing found", nothingNew: "Nothing new", nothingSelected: "Press Tab to choose one first", pressAgain: "Press Ctrl+C again to quit. Drafts are kept", cannotPreview: "This picture can't be shown here. Press o for the browser", noPicture: "There's no picture here",
  commands: {
    go: ["go", "find people, boards and posts"], post: ["post", "write a new post in a board"], reply: ["reply", "reply to the one you chose"], react: ["react", "react to the one you chose"], like: ["like", "like the one you chose"], file: ["file", "attach a file, or drop it here"], find: ["find", "search posts and replies"], who: ["who", "which friends are online"], news: ["news", "replies, mentions and likes"],
    theme: ["theme", "change colours, see them as you choose"], language: ["language", "English or 中文, changes right away"], quiet: ["quiet", "now, or 23:00-8:00"], mute: ["mute", "don't let me know about this one"], follow: ["follow", "follow this board or post"], effects: ["effects", "on or off"], mouse: ["mouse", "on or off"], help: ["help", "all the keys"], quit: ["quit", "drafts are kept"],
  },
  argument: { go: "name", post: "title", file: "file", find: "words", quiet: "time", react: "which one", theme: "which one", language: "English, 中文" },
  themes: { phosphor: ["Phosphor", "old green screen"], amber: ["Amber", "old orange screen"], ice: ["Ice", "cold blue"], water: ["Water", "like the site at night"], paper: ["Paper", "light"] },
  reactions: { LAUGH: "Haha", WOW: "Wow", TOUCHED: "Touched", CHEER: "Go for it", LEARNED: "Learned something", PUZZLED: "Puzzled" },
  goWhere: "Go to", findWhat: "Search", people: "People", posts: "Posts", replies: "Replies",
  publishTitle: (board) => `Publish in ${board}`, publishTitleAnonymous: (board) => `Publish in ${board}. Nobody sees it was you`, noTitle: "The first line is the title. A little more text helps",
  bigTitle: (lines, chars) => `${plural(lines, "line")}, ${plural(chars, "character")}. Send it all at once?`, tooLongTitle: (most) => `One message has at most ${most} characters`, tooLongBody: "You can send it as a text file instead", asFile: "send as file",
  linkTitle: "This address is not part of the forum", linkBody: "Open it in your browser?",
  approveTitle: "One click on the website and you can go on",
  approveCode: "The website shows the same code", approveUrl: "If it didn't open by itself, open this address", approveWaiting: "Waiting for you to click Connect on the website", approved: "Done, go on", approveFailed: "That didn't work. Press Enter to try again",
  stoppedTitle: "Live messages have stopped", stoppedMany: "Too many windows are open on this computer. Close one, then press Enter.",
  leaveTitle: "Some things haven't gone out", leaveBody: (n) => `${n} still on the way. If you leave now, they wait for next time.`,
  whoTitle: "Who's here", whoEmpty: "No friends are online right now", whoHidden: "Only friends who let you see it. If you hide your own online state, you can't see theirs.",
  picture: "picture", file: "file", post: "post", replyCount: (n) => plural(n, "reply", "replies"), likeCount: (n) => plural(n, "like"), pinned: "pinned", featured: "featured", locked: "locked", closed: "closed", via: (name) => (name === CLI ? "from the command line" : name ? `via ${name}` : "via a program"), repliedIn: (title) => `in “${title}”`, noPosts: "No posts yet. Write the first one", noReplies: "No replies yet", skipped: "You were away for a while", skippedMore: (kinds) => `Some ${kinds.map((kind) => ({ message: "messages", notification: "notices", post: "posts", reply: "replies" })[kind]).join(", ").replace(/, (\w+)$/, " and $1")} are not listed here. Open the chats and posts to see them all`, noNews: "Replies, mentions and likes show up here", sayHello: (name) => `Say hello to ${name}`, notYet: (n) => `${plural(n, "more reply", "more replies")} not shown yet`, notFriend: "You can write to each other once you both follow", quoteOf: "on", blank: "nothing to see",
  today: "Today", yesterday: "Yesterday", justNow: "now",
  notice: { reply: "replied to you", mention: "mentioned you", quote: "quoted your post", like: "liked what you wrote", reaction: "reacted to you", follow: "followed you", friend: "and you are friends now", followed_post_reply: "replied to a post you follow", message: "sent you a message", announcement: "Announcement", connection: "something changed in one of your connections, see it on the website", moderation: "Moderators", bricks: "Bricks", play: "Something happened in a game" },
  posted: "wrote a new post", repliedTo: "replied",
  titleNew: (n) => `(${n}) `, wrote: (name) => `${name} wrote to you`, tooSmall: "This window is too small, make it bigger",
  help: [
    ["Write and send", [["Enter", "send"], ["Ctrl+J", "new line"], ["↑ ↓", "bring back what you wrote"], ["Tab", "complete a name, or go choose a message"], ["Ctrl+W  Ctrl+U", "delete a word, or to the start"], ["Ctrl+Y", "bring back what you deleted"]]],
    ["Go somewhere", [["Ctrl+K", "find people, boards and posts"], ["Ctrl+N", "go to what's new"], ["Alt+↑ Alt+↓", "previous, next"], ["Esc", "back"], ["PageUp PageDown", "earlier, later"], ["Ctrl+E (nothing typed)", "newest"]]],
    ["With one chosen", [["Enter", "open"], ["r", "reply, or resend if it didn't go out"], ["l", "like"], ["e", "react"], ["o", "open link"], ["v", "view picture"], ["x", "show spoiler"], ["c", "copy"]]],
    ["More", [["/", "all commands"], ["Ctrl+R", "reconnect now"], ["Ctrl+L", "draw again"], ["Ctrl+Z", "to the background, fg comes back"], ["Ctrl+C twice", "quit"]]],
  ],
};

export const wordsIn = (lang: Lang): Words => (lang === "zh" ? zh : en);

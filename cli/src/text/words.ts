import type { ApprovalReason, ProblemInfo } from "../core/index.ts";

/**
 * 给人看的每一句话，两种语言。说人话：不出现令牌、密钥、环境变量、授权这些词；每一屏都说接下来做什么。
 * 错误按 Problem 的 code 找。全屏界面自己的字在 tui 里。
 */
export type Lang = "zh" | "en";
/** 从这个工具连上来的都叫这个名字。那是本人打的字，不算代发 */
export const CLI = "gforo 命令行";
type Info = ProblemInfo & { /** 已经写成本地样子的时间 */ when?: string; file?: string };

const zh = {
  name: "GForo", about: "在终端里看帖、发帖、和好友聊天",
  next: "接下来", or: "或者", bye: "再见。", stopped: "停下了。", yes: "是", no: "否", nothingSent: "没有发出去。",
  hello: (name: string) => `你好，${name}`, someone: "已经离开的人", system: "论坛", me: "我", anonymous: "匿名",
  via: (name: string) => (name === CLI ? "来自命令行" : name ? `由 ${name} 代发` : "代发"),
  keys: { enter: "回车", yesNo: "[回车 = 好 / n = 不]", noYes: "[y = 好 / 回车 = 不]" },

  connect: {
    first: (site: string) => `把这台电脑连到 ${site}，只要在网页上点一下“连上”。`,
    browser: "浏览器打开了。没看到的话，自己打开这个网址：", noBrowser: "用手机或任何一台电脑，打开这个网址：", scan: "也可以用手机扫一扫：",
    code: "网页上的码要和这个一样，才点“连上”：", waiting: "在等你点“连上”", cancel: "Ctrl+C 取消", newCode: "放得太久，换了一个新的码。",
    done: (name: string) => `连上了，你好，${name}！`, already: (name: string) => `已经连上了，你好，${name}。`, other: "想换一个帐号：先 logout，再 login。",
    again: { idle: "这台电脑很久没用了，再点一次就好。", age: "连上很久了，为了安全，请你再点一次。", revoked: "这台电脑的连接在网页上断开了。想接着用，再点一次就好。", reused: "这台电脑的登录好像被别人拿去用过，已经自动断开了。再点一次就能接着用。如果不是你自己弄的，最好去网站上改一下密码。", password: "你改过密码，所以要再点一次。", disabled: "这个帐号现在不能用。", unknown: "要在网页上再点一次才能接着用。" } as Record<ApprovalReason, string>,
    resumed: "好了，接着刚才的。", again2: "要重新连一次吗？比如想改它能做的事，或者把到期的日子往后推。", enter: "按回车进去看看", plain: "注意：这个论坛的网址不是 https，在公共网络里可能会被别人看到。",
    soon: (days: number) => (days > 0 ? `这台电脑的连接还有 ${days} 天到期。` : "这台电脑的连接今天到期。"), soonHow: "想现在就续上", failed: "还没有连上。",
  },

  help: {
    usage: "怎么用", options: "可以加上", examples: "比如", everywhere: "每个命令都能加", codes: "结束时的编号（给脚本看）",
    more: "想看某一个怎么用", start: "什么都不写，直接进去", or: "也可以叫",
    groups: { read: "看", write: "说", people: "找人", more: "别的" },
    commands: {
      feed: "看最新的帖子", read: "看一个帖子和它的回复", search: "找帖子、回复或人", boards: "有哪些板块", post: "发帖，能带图片和视频", reply: "回复一个帖子", like: "点赞",
      friends: "好友，谁在线", chat: "和好友实时聊天", watch: "有新消息、新回复马上显示", notifications: "看通知", status: "现在连着哪里、是谁", login: "连上论坛", logout: "断开这台电脑",
      update: "换成最新版", uninstall: "把这个工具从电脑上拿掉", language: "换语言：zh 中文，en 英文", help: "看这一页",
    } as Record<string, string>,
    args: { feed: "", read: "<帖子的编号或网址>", search: "<要找的字>", boards: "", post: "[标题] [正文]", reply: "<帖子的编号> [想说的话]", like: "<帖子的编号>", friends: "[add 名字]", chat: "<好友的名字> [一句话]", watch: "", notifications: "", status: "", login: "", logout: "", update: "", uninstall: "", language: "[zh | en]", help: "[命令]" } as Record<string, string>,
    option: {
      sort: "排法：latest 最新、active 最近有人回、liked 赞最多、following 关注的、friends 好友的", board: "哪个板块，写名字或编号", page: "第几页", size: "一页几条，最多 50", newest: "新的回复在前", author: "只看楼主", spoilers: "剧透也显示",
      type: "找什么：posts 帖子、replies 回复、people 人", text: "正文，写 - 就从管道里读", file: "带上图片、视频或文件，可以写好几次", to: "回复哪一层，写那一层的编号", quote: "评原文里的哪一句", reply: "给这一层回复点赞，写它的编号", undo: "收回", read: "全部标成看过", unread: "只看没看过的", now: "只要现在开始的，不在的时候来的先不给", scope: "只要这几样：read post message react upload notify",
      json: "输出 JSON，给别的程序用", yes: "不用再问，直接发", site: "用哪个论坛", lang: "这一次用哪种语言：zh、en", plain: "不要全屏界面", help: "这个命令怎么用", version: "版本",
    } as Record<string, string>,
    exits: [[0, "好了"], [1, "没想到的错"], [2, "命令写得不对"], [3, "没连上，或者要本人再点一次"], [4, "论坛不让做这件事"], [5, "没有找到"], [6, "太快了，等一会儿再来"], [7, "网络或论坛暂时连不上"], [8, "电脑上的文件有问题"], [130, "自己按了 Ctrl+C"]] as [number, string][],
  },

  home: {
    missed: (n: number) => `你不在的时候有 ${n} 件事`, more: "还有更多，看完这些会接着给。", quiet: "没有新的消息。", what: "想做什么？直接打字：", prompt: "想做什么",
    offer: { feed: "看看大家在聊什么", post: "发一帖", chat: "找好友聊天", help: "看看还能做什么", exit: "离开" }, number: "打一个编号就能看那个帖子。", signOff: "以后在终端里打 gforo 就能进来。", nextPage: "下一页打 more。", newer: "有新版本了。",
    left: (n: number) => `上次有 ${n} 件没发完：`, leftAsk: "接着发出去吗？", leftUnsure: "过了一天多，说不准当时发出去没有，先去网站上看一眼再决定。", dropped: "好，不发了。", later: "下次打开新的终端窗口，打 gforo 就能进来。",
  },

  feed: { empty: "这里还没有帖子。", nobody: "关注的人、板块和话题都还没有新帖。", noFriends: "好友还没有发过帖子。", pinned: "置顶", featured: "精华", locked: "已锁", replies: (n: number) => `${n} 回复`, likes: (n: number) => `${n} 赞`, read: "看全文", next: "下一页", first: "来发第一帖" },
  read: { which: "看哪个帖子？打它前面的数字，或者打几个字来找：", none: "还没有人回复，来说第一句。", page: (page: number, pages: number, total: number) => `第 ${page} / ${pages} 页，一共 ${total} 条回复`, reply: "回复它", like: "点赞", next: "看下一页", to: (name: string) => `回复 ${name}`, spoiler: "剧透盖住了，想看就加上 --spoilers。", play: "这个帖子里有活动，要在网页上玩：", comments: "评某一句的", more: (n: number) => `这一层还有 ${n} 条，在网页上看。` },
  boards: { posts: (n: number) => `${n} 帖`, anonymous: "匿名", closes: (when: string) => `${when}关闭`, look: "看一个板块里的帖子" },
  search: { what: "找什么？", none: (q: string) => `没有找到“${q}”。换个短一点的词试试。`, found: (n: number) => `找到 ${n} 个`, others: "也可以找", people: "人", replies: "回复", posts: "帖子" },
  post: {
    title: "标题：", boards: "发到哪个板块？", which: "打前面的数字，或者板块的名字：", whichMore: "打前面的数字，或者任何一个板块的名字：", content: "写正文。写完在空行上再按一次回车：", files: "要带图片或视频吗？把文件拖进这个窗口，再按回车。不带就直接按回车：", another: "还有吗？没有就直接按回车：",
    preview: "发出去是这样：", publicAs: (board: string) => `会公开发在“${board}”，写着你的名字。`, publicAnon: (board: string) => `会发在“${board}”，别人看不到是你。`, ask: "现在发吗？", done: "发好了", see: "看看它",
    noBoard: (name: string) => `没有叫“${name}”的板块。有这些：`, needTitle: "还没有标题。", needText: "还没有正文。加上 --text \"正文\"，或者用 --text - 从管道里读。", needBoard: "发到哪个板块？加上 --board，名字和编号都行。有这些：",
    titleLong: (n: number, most: number) => `标题 ${n} 个字，最多 ${most} 个，缩短一点。`, textLong: (n: number, most: number) => `正文 ${n} 个字，最多 ${most} 个。`, draft: (title: string) => `上次写到一半的“${title}”还在，接着写吗？`, kept: "写的都留着，下次打 post 可以接着写。", noTitle: "没有标题的",
  },
  reply: { which: "回复哪个帖子？打它前面的数字，或者打几个字来找：", content: "想说什么？写完在空行上再按一次回车：", preview: (title: string) => `回复“${title}”：`, done: "回复好了", needText: "还没有写要回复什么。" },
  like: { done: "赞了", undone: "收回了赞", which: "给哪个帖子点赞？打它前面的数字，或者打几个字来找：", undo: "收回" },
  friends: { title: "好友", none: "还没有好友。两个人互相关注，就是好友。", waiting: (n: number) => `有 ${n} 个人关注了你，关注回去就是好友：`, online: "在线", since: (when: string) => `${when}成为好友`, add: "关注一个人", chat: "聊天", followed: (name: string) => `关注了 ${name}。对方也关注你，就是好友了。`, became: (name: string) => `和 ${name} 是好友了，说句话吧。`, already: (name: string) => `和 ${name} 本来就是好友。`, who: "关注谁？打名字：" },
  person: { which: "和谁聊？打前面的数字或者名字：", none: (name: string) => `没有找到叫“${name}”的人。`, notFriend: (name: string) => `${name} 还不是你的好友。互相关注以后才能发私信。`, many: (name: string) => `叫“${name}”的不止一个，是哪一个？打数字：`, me: "不能和自己聊。", manyUse: (name: string) => `叫“${name}”的不止一个，写用户名：` },
  chat: { unsent: (count: number) => `还有 ${count} 条没发出去，给你留着了。要发的话：`, with: (name: string) => `和 ${name} 聊天`, how: "打字，按回车发出去。发文件：/file 再把文件拖进来。离开：/quit 或 Ctrl+C。", first: "还没有聊过，打个招呼吧。", lost: "网断了，正在重连…", back: "又连上了。", sending: "正在发", failed: "没发出去", retry: "再发一次：/retry", long: (n: number, most: number) => `${n} 个字，一条最多 ${most} 个，分开发吧。`, unknown: (command: string) => `没有 ${command}。有 /file、/retry 和 /quit。`, sent: (name: string) => `发给 ${name} 了`, reply: "接着聊", older: "看更早的", which: "哪个文件？像这样：/file 照片.jpg", drop: (name: string) => `把 ${name} 发过去吗？按回车发，打 n 不发。`, whole: (n: number) => `粘贴了 ${n} 行，按回车当成一条发出去，打 n 不发。` },
  watch: { ready: "在等新消息，来了会马上显示。Ctrl+C 停下。", missed: "你不在的时候：", now: "刚刚：", lost: (seconds: number) => `断线了，${seconds} 秒后重连…`, back: "又连上了，中间的都补上了。", message: "私信", post: "新帖", reply: "新回复", approval: "要你再点一次，才能接着收。", answer: "回他" },
  notice: { reply: "回复了你", mention: "提到了你", quote: "评了你的一句话", like: "赞了你", reaction: "回应了你", follow: "关注了你", friend: "和你成为好友了", followed_post_reply: "回复了你关注的帖子", message: "发来私信", announcement: "公告", moderation: "管理员处理了你的内容", bricks: "砖块", play: "帖子里有新动静", connection: "你的连接有变化：有新的电脑或程序连上了，或者快到期了。去网站的“连接”页看看", other: "有一件新的事" } as Record<string, string>,
  notices: { none: "没有通知。", noneUnread: "都看过了。", unread: (n: number) => `${n} 条没看过`, mark: "全部标成看过", marked: "全部标成看过了。", fresh: "新" },
  status: { forum: "论坛", who: "我是", can: "能做", cannot: "没打开", since: "再确认", by: (when: string) => `${when}以前`, never: "不用", version: "版本", kept: "登录存在", computer: "这台电脑叫", offline: "现在连不上论坛，下面是上次的样子。", none: "这台电脑还没有连上论坛。" },
  scopes: { read: "看帖", post: "发帖回复", message: "私信", react: "点赞关注", upload: "传文件", notify: "通知" } as Record<string, string>,
  reactions: { LAUGH: "哈哈", WOW: "哇", TOUCHED: "感动", CHEER: "加油", LEARNED: "学到了", PUZZLED: "没看懂" } as Record<string, string>,
  logout: { done: "断开了，这台电脑上的登录删掉了。", offline: "这台电脑上的登录删掉了，但是现在连不上论坛，没能告诉它。想更放心，去网站的“连接”页点一下断开。", none: "本来就没有连上。", again: "想再连上", drafts: (n: number) => `还有 ${n} 样写了没发出去的，断开会一起删掉。确定吗？`, need: "还有写了没发出去的，断开会一起删掉。确定的话加上 --yes。" },
  update: { latest: (version: string) => `已经是最新的了（${version}）。`, done: (version: string) => `换好了，现在是 ${version}。`, bad: "下载的文件和论坛公布的不一样，没有换。过一会儿再试一次。", notInstalled: "这个不是用安装命令装的，不能自己更新。" },
  uninstall: { ask: "会拿掉 gforo、它的设置和这台电脑上的登录。论坛上的内容都还在。确定吗？", done: "都拿掉了。想回来，去网站的“连接”页再复制那一行。", profile: (file: string) => `${file} 里加过的那一行也拿掉了。`, need: "确定的话加上 --yes。" },
  language: { now: "现在是中文。换成英文：gforo language en", changed: "好，以后都说中文。", choices: "只有 zh（中文）和 en（英文）。" },
  upload: { sending: (name: string) => `正在传 ${name}`, picture: "图片", video: "视频", sound: "声音", file: "文件" },
  wait: (seconds: number) => `有点快了，等 ${seconds} 秒接着来…`, retrying: "网不太好，正在再试…",

  usage: { command: (name: string) => `没有“${name}”这个命令。`, meant: (name: string) => `你是想打 ${name} 吗？`, option: (name: string) => `没有 ${name} 这个选项。`, value: (name: string) => `${name} 后面要写点什么。`, number: (name: string) => `${name} 要写数字。`, choice: (name: string, choices: string) => `${name} 只能是：${choices}。`, id: (text: string) => `“${text}”不像帖子的编号。编号是标题前面的数字，也可以粘贴帖子的网址。`, missing: (what: string) => `少了${what}。`, badSite: (site: string) => `“${site}”不像网址。`, noSite: "不知道是哪个论坛。加上 --site 和论坛的网址，或者用论坛“连接”页上的那一行重新装一次。", node: (version: string) => `这台电脑上的 Node ${version} 太旧了，要 20.9 以上。重新运行论坛“连接”页上的那一行就能修好。`, pick: "打列表里的数字。", empty: "还没有写。" },
  problems: {
    not_connected: () => "这台电脑还没有连上论坛。", missing_token: () => "这台电脑还没有连上论坛。", approval_needed: ({ reason }: Info): string => zh.connect.again[reason ?? "unknown"], invalid_token: () => "论坛不认这台电脑的登录了，重新连一次就好。", access_denied: () => "在网页上点了“不是我”，所以没有连上。", other_person: ({ what }: Info) => `现在连着的是 ${what ?? "另一个人"}，不是刚才那个帐号，所以刚才的事没有做。`,
    missing_scope: ({ what }: Info) => `这一项没有打开。去网页上打开就能用，不用重新连${what ? `：${what}` : "。"}`, forbidden: () => "你没有权限做这件事。", wrong_place: () => "这里不能这样用。", not_found: () => "没有找到，可能已经删了。", invalid_request: ({ detail }: Info) => `论坛没看懂${detail ? `：${detail}` : "。"}`,
    rate_limited: ({ retryAfter }: Info) => (retryAfter ? `太快了，${retryAfter < 90 ? `${retryAfter} 秒` : `${Math.ceil(retryAfter / 60)} 分钟`}后再来。` : "太快了，等一会儿再来。"), duplicate_content: () => "刚刚发过一样的内容。", content_not_allowed: () => "里面有论坛不让发的词，改一改再发。", quote_not_found: () => "原文里没有这一句，要一个字不差地抄下来。",
    muted: ({ when }: Info) => (when ? `你被禁言了，到${when}。` : "你被禁言了。"), post_locked: () => "这个帖子锁上了，不能再回复。", board_closed: () => "这个板块关了，不能再发。", blocked: () => "你们之间有一方拉黑了对方，发不了。", not_friends: () => "只能给好友发私信。互相关注就是好友。", waiting_for_reply: () => "对方还没有回，先等一等。",
    file_too_large: ({ file }: Info) => `${file ?? "这个文件"} 太大了，论坛不收。`, storage_full: () => "你在论坛的空间用完了，去网站的“我的文件”里删掉一些。", file_type_not_allowed: ({ file, detail }: Info) => (detail === "HEIC" ? `${file} 是苹果的 HEIC 照片，论坛不收。先存成 JPG 再来。` : `论坛不收${file ? ` ${file} ` : ""}这种文件。`),
    file_missing: ({ file }: Info) => `没有找到 ${file}。把文件拖进这个窗口，路径就不会写错。`, file_is_folder: ({ file }: Info) => `${file} 是文件夹，要选里面的文件。`, file_empty: ({ file }: Info) => `${file} 是空的。`, file_unreadable: ({ file }: Info) => `打不开 ${file}，可能没有权限。`, file_changed: ({ file }: Info) => `${file} 传的时候变了，再来一次。`, storage_unwritable: ({ what }: Info) => `写不进 ${what}，看看硬盘是不是满了，或者没有权限。`,
    still_running: () => "上一次还没有做完，等一下再来。", key_reused: () => "出了点错，再来一次。", server_error: () => "论坛出了点错，等一会儿再试。", busy: () => "论坛现在很忙，等一会儿再试。", unavailable: () => "论坛现在开不了，等一会儿再试。",
    unreachable: ({ what }: Info) => `连不上 ${what ?? "论坛"}，看看网络是不是断了。`, timeout: ({ what }: Info) => `${what ?? "论坛"} 太久没有回答，等一会儿再试。`, not_a_forum: ({ what }: Info) => `${what ?? "这个网址"} 的回答不像 GForo 论坛。网址对吗？如果在酒店或机场，先在浏览器里登录那里的网络。`, moved: ({ what }: Info) => `论坛搬到 ${what} 了。去那边的“连接”页，重新复制那一行。`,
    too_many_live: () => "这台电脑上已经有 3 个窗口在收消息，这个先停下了。关掉一个再来。", usage: ({ detail }: Info) => detail ?? "命令写得不对。", cancelled: () => "停下了。", unknown: ({ detail }: Info) => `出了没想到的错${detail ? `：${detail}` : "。"}`,
  } as Record<string, (info: Info) => string>,
};

type Words = typeof zh;
const s = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const en: Words = {
  name: "GForo", about: "Read, post and chat with friends from your terminal",
  next: "Next", or: "or", bye: "Bye.", stopped: "Stopped.", yes: "yes", no: "no", nothingSent: "Nothing was sent.",
  hello: (name) => `Hi ${name}`, someone: "Someone who left", system: "Forum", me: "you", anonymous: "Anonymous",
  via: (name) => (name === CLI ? "from the command line" : name ? `sent by ${name}` : "sent by a tool"),
  keys: { enter: "Enter", yesNo: "[Enter = yes / n = no]", noYes: "[y = yes / Enter = no]" },

  connect: {
    first: (site) => `Let's connect this computer to ${site}. All it takes is one click on a web page.`,
    browser: "Your browser is open. If you don't see it, open this address:", noBrowser: "On your phone or any computer, open this address:", scan: "Or scan this with your phone:",
    code: "Check that the page shows the same code, then click “Connect”:", waiting: "Waiting for your click", cancel: "Ctrl+C cancels", newCode: "That took a while, so here is a new code.",
    done: (name) => `Connected. Hi ${name}!`, already: (name) => `You're already connected. Hi ${name}.`, other: "To use another account: logout first, then login.",
    again: { idle: "This computer hasn't been used for a long time. One click and you're back.", age: "It's been a long time since you connected. To keep you safe, please click once more.", revoked: "This computer was disconnected on the website. Click once more to keep using it.", reused: "Someone else may have used this computer's login, so it was disconnected. One click brings it back. If that wasn't you, it's best to change your password on the website.", password: "You changed your password, so please click once more.", disabled: "This account can't be used at the moment.", unknown: "Please click once more on the website to keep going." },
    resumed: "Done. Picking up where you were.", again2: "Connect again? It lets you change what it can do and starts the time limit over.", enter: "Press Enter to go in", plain: "Careful: this forum's address isn't https, so others on a public network might be able to look in.",
    soon: (days) => (days > 0 ? `This computer's connection ends in ${s(days, "day")}.` : "This computer's connection ends today."), soonHow: "To renew it now", failed: "Not connected yet.",
  },

  help: {
    usage: "How to use it", options: "You can add", examples: "For example", everywhere: "Every command takes", codes: "Exit codes (for scripts)",
    more: "To see how one of them works", start: "Just go in", or: "Also called",
    groups: { read: "Read", write: "Write", people: "People", more: "More" },
    commands: {
      feed: "see the latest posts", read: "read a post and its replies", search: "find posts, replies or people", boards: "list the boards", post: "publish a post, with pictures and videos", reply: "reply to a post", like: "like a post",
      friends: "your friends and who is online", chat: "chat live with a friend", watch: "see new messages and replies as they come", notifications: "see your notifications", status: "where you're connected, and as whom", login: "connect to the forum", logout: "disconnect this computer",
      update: "get the newest version", uninstall: "remove this tool from the computer", language: "change the language: en or zh", help: "this page",
    },
    args: { feed: "", read: "<number or address of a post>", search: "<words>", boards: "", post: "[title] [text]", reply: "<number of a post> [your words]", like: "<number of a post>", friends: "[add name]", chat: "<name of a friend> [message]", watch: "", notifications: "", status: "", login: "", logout: "", update: "", uninstall: "", language: "[en | zh]", help: "[command]" },
    option: {
      sort: "latest, active (last reply), liked, following or friends", board: "which board, by name or number", page: "which page", size: "how many per page, at most 50", newest: "newest replies first", author: "only what the author wrote", spoilers: "show spoilers",
      type: "posts, replies or people", text: "the text, or - to read it from a pipe", file: "add a picture, video or file, repeat for more", to: "answer this reply, by its number", quote: "the sentence you comment on", reply: "like this reply, by its number", undo: "take it back", read: "mark everything as read", unread: "only unread ones", now: "only from now on, leave what you missed for later", scope: "only these: read post message react upload notify",
      json: "print JSON for other programs", yes: "send without asking", site: "which forum", lang: "language for this run: en or zh", plain: "no full-screen view", help: "how this command works", version: "version",
    },
    exits: [[0, "fine"], [1, "something unexpected"], [2, "the command isn't right"], [3, "not connected, or needs another click on the website"], [4, "the forum doesn't allow it"], [5, "not found"], [6, "too fast, try later"], [7, "the network or the forum can't be reached"], [8, "a problem with a file on this computer"], [130, "stopped with Ctrl+C"]],
  },

  home: {
    missed: (n) => `${s(n, "thing")} happened while you were away`, more: "There's more. You'll get it after these.", quiet: "Nothing new.", what: "What would you like to do? Just type:", prompt: "What next",
    offer: { feed: "see what people are talking about", post: "write a post", chat: "chat with a friend", help: "see what else you can do", exit: "leave" }, number: "Type a number to read that post.", signOff: "Type gforo in a terminal to come back.", nextPage: "Type more for the next page.", newer: "There's a new version.",
    left: (n) => `${s(n, "thing")} didn't get sent last time:`, leftAsk: "Send now?", leftUnsure: "It's been more than a day, so it may have gone through. Have a look on the website first.", dropped: "OK, dropped.", later: "Next time, open a new terminal window and type gforo.",
  },

  feed: { empty: "No posts here yet.", nobody: "Nothing new from the people, boards and topics you follow.", noFriends: "Your friends haven't posted yet.", pinned: "pinned", featured: "featured", locked: "locked", replies: (n) => s(n, "reply", "replies"), likes: (n) => s(n, "like"), read: "Read one", next: "Next page", first: "Write the first one" },
  read: { which: "Which post? Type the number in front of it, or a few words to search for: ", none: "No replies yet. Be the first.", page: (page, pages, total) => `Page ${page} of ${pages}, ${s(total, "reply", "replies")}`, reply: "Reply", like: "Like it", next: "Next page", to: (name) => `to ${name}`, spoiler: "Spoilers are hidden. Add --spoilers to see them.", play: "This post has an activity. Join in on the website:", comments: "About one sentence", more: (n) => `${n} more here, see them on the website.` },
  boards: { posts: (n) => s(n, "post"), anonymous: "anonymous", closes: (when) => `closes ${when}`, look: "See the posts of one board" },
  search: { what: "What are you looking for? ", none: (q) => `Nothing found for “${q}”. Try a shorter word.`, found: (n) => `${n} found`, others: "You can also search", people: "people", replies: "replies", posts: "posts" },
  post: {
    title: "Title: ", boards: "Which board?", which: "Type the number or the name of a board: ", whichMore: "Type the number, or the name of any board: ", content: "Write your post. Press Enter on an empty line when you're done:", files: "Add a picture or video? Drag the file into this window and press Enter. Or just press Enter: ", another: "Another one? Or just press Enter: ",
    preview: "This is what will be sent:", publicAs: (board) => `Everyone can see it in “${board}”, with your name.`, publicAnon: (board) => `It goes to “${board}”. Nobody can see it was you.`, ask: "Post it now?", done: "Posted", see: "See it",
    noBoard: (name) => `There's no board called “${name}”. There are:`, needTitle: "The title is missing.", needText: "The text is missing. Add --text \"your text\", or --text - to read it from a pipe.", needBoard: "Which board? Add --board with a name or number. There are:",
    titleLong: (n, most) => `The title has ${n} characters, ${most} is the most. Make it a bit shorter.`, textLong: (n, most) => `The text has ${n} characters, ${most} is the most.`, draft: (title) => `“${title}” from last time is still here. Go on with it?`, kept: "Your text is safe. Type post next time to go on.", noTitle: "Untitled",
  },
  reply: { which: "Which post? Type the number in front of it, or a few words to search for: ", content: "What would you like to say? Press Enter on an empty line when you're done:", preview: (title) => `Your reply to “${title}”:`, done: "Replied", needText: "There's no text yet." },
  like: { done: "Liked", undone: "Like taken back", which: "Which post do you like? Type the number in front of it, or a few words to search for: ", undo: "Take it back" },
  friends: { title: "Friends", none: "No friends yet. When two people follow each other, they're friends.", waiting: (n) => `${n === 1 ? "1 person follows" : `${n} people follow`} you. Follow back and you're friends:`, online: "online", since: (when) => `friends since ${when}`, add: "Follow someone", chat: "Chat", followed: (name) => `You follow ${name}. Once they follow you too, you're friends.`, became: (name) => `You and ${name} are friends now. Say hi.`, already: (name) => `You and ${name} are already friends.`, who: "Who? Type a name: " },
  person: { which: "Who would you like to chat with? Type the number or a name: ", none: (name) => `Nobody found called “${name}”.`, notFriend: (name) => `${name} isn't your friend yet. You can write once you follow each other.`, many: (name) => `There's more than one “${name}”. Which one? Type the number: `, me: "That's you.", manyUse: (name) => `There's more than one “${name}”. Use the username:` },
  chat: { unsent: (count) => `${count === 1 ? "One message has" : `${count} messages have`} not been sent yet and ${count === 1 ? "is" : "are"} kept. To send ${count === 1 ? "it" : "them"}:`, with: (name) => `Chat with ${name}`, how: "Type and press Enter to send. A file: /file, then drag it in. Leave: /quit or Ctrl+C.", first: "You haven't talked yet. Say hi.", lost: "Connection lost, trying again…", back: "Connected again.", sending: "sending", failed: "not sent", retry: "Send it again: /retry", long: (n, most) => `${n} characters, a message can have ${most}. Send it in parts.`, unknown: (command) => `There's no ${command}. There are /file, /retry and /quit.`, sent: (name) => `Sent to ${name}`, reply: "Keep chatting", older: "See older ones", which: "Which file? Like this: /file photo.jpg", drop: (name) => `Send ${name}? Enter sends it, n doesn't.`, whole: (n) => `You pasted ${n} lines. Enter sends them as one message, n doesn't.` },
  watch: { ready: "Waiting for news. It shows up here at once. Ctrl+C stops.", missed: "While you were away:", now: "Just now:", lost: (seconds) => `Connection lost, trying again in ${seconds} s…`, back: "Connected again, nothing was missed.", message: "Message", post: "New post", reply: "New reply", approval: "One click from you is needed to go on.", answer: "Answer" },
  notice: { reply: "replied to you", mention: "mentioned you", quote: "commented on your words", like: "liked your post", reaction: "reacted to you", follow: "followed you", friend: "is your friend now", followed_post_reply: "replied to a post you follow", message: "sent you a message", announcement: "Announcement", moderation: "A moderator changed something of yours", bricks: "Bricks", play: "Something happened in a post", connection: "One of your connections changed: something new was connected, or one is about to end. See the Connect page on the website", other: "Something new" },
  notices: { none: "No notifications.", noneUnread: "Nothing unread.", unread: (n) => `${n} unread`, mark: "Mark all as read", marked: "All marked as read.", fresh: "new" },
  status: { forum: "Forum", who: "You are", can: "Can", cannot: "Switched off", since: "Click again", by: (when) => `before ${when}`, never: "never", version: "Version", kept: "Login kept in", computer: "This computer", offline: "The forum can't be reached right now. This is how it was last time.", none: "This computer isn't connected to a forum yet." },
  scopes: { read: "read", post: "post and reply", message: "messages", react: "like and follow", upload: "upload files", notify: "notifications" },
  reactions: { LAUGH: "Haha", WOW: "Wow", TOUCHED: "Touched", CHEER: "Go for it", LEARNED: "Learned something", PUZZLED: "Puzzled" },
  logout: { done: "Disconnected. The login is gone from this computer.", offline: "The login is gone from this computer, but the forum couldn't be told. To be safe, click Disconnect on the website's Connect page.", none: "You weren't connected.", again: "To connect again", drafts: (n) => `${n === 1 ? "1 thing you wrote hasn't" : `${n} things you wrote haven't`} been sent and will be deleted too. Are you sure?`, need: "Some things you wrote haven't been sent and would be deleted too. Add --yes if you're sure." },
  update: { latest: (version) => `You already have the newest version (${version}).`, done: (version) => `Updated to ${version}.`, bad: "The download doesn't match what the forum published, so nothing was changed. Try again in a while.", notInstalled: "This copy wasn't set up with the install command, so it can't update itself." },
  uninstall: { ask: "This removes gforo, its settings and the login on this computer. Everything on the forum stays. Are you sure?", done: "All gone. To come back, copy the line from the website's Connect page again.", profile: (file) => `The line added to ${file} is gone too.`, need: "Add --yes if you're sure." },
  language: { now: "It's English now. For Chinese: gforo language zh", changed: "OK, English from now on.", choices: "There are en (English) and zh (Chinese)." },
  upload: { sending: (name) => `Uploading ${name}`, picture: "picture", video: "video", sound: "sound", file: "file" },
  wait: (seconds) => `A bit fast. Going on in ${seconds} s…`, retrying: "The network is shaky, trying again…",

  usage: { command: (name) => `There's no command “${name}”.`, meant: (name) => `Did you mean ${name}?`, option: (name) => `There's no option ${name}.`, value: (name) => `${name} needs something after it.`, number: (name) => `${name} needs a number.`, choice: (name, choices) => `${name} is one of: ${choices}.`, id: (text) => `“${text}” doesn't look like the number of a post. It's the number in front of the title. The address of a post works too.`, missing: (what) => `${what} is missing.`, badSite: (site) => `“${site}” doesn't look like a web address.`, noSite: "Which forum? Add --site and its address, or run the line from the forum's Connect page again.", node: (version) => `Node ${version} on this computer is too old, 20.9 or newer is needed. Run the line from the forum's Connect page again to fix it.`, pick: "Type a number from the list.", empty: "There's nothing there yet." },
  problems: {
    not_connected: () => "This computer isn't connected to the forum yet.", missing_token: () => "This computer isn't connected to the forum yet.", approval_needed: ({ reason }) => en.connect.again[reason ?? "unknown"], invalid_token: () => "The forum doesn't know this computer's login any more. Connect again and it's fine.", access_denied: () => "Someone clicked “Not me” on the page, so nothing was connected.", other_person: ({ what }) => `You're connected as ${what ?? "someone else"} now, not as before, so the last thing wasn't done.`,
    missing_scope: ({ what }) => `This isn't switched on. Switch it on on the website, no need to connect again${what ? `: ${what}` : "."}`, forbidden: () => "You're not allowed to do that.", wrong_place: () => "That doesn't work here.", not_found: () => "Not found. Maybe it was deleted.", invalid_request: ({ detail }) => `The forum didn't understand that${detail ? `: ${detail}` : "."}`,
    rate_limited: ({ retryAfter }) => (retryAfter ? `Too fast. Try again in ${retryAfter < 90 ? s(retryAfter, "second") : s(Math.ceil(retryAfter / 60), "minute")}.` : "Too fast. Try again in a while."), duplicate_content: () => "You just posted the same thing.", content_not_allowed: () => "It has a word this forum doesn't allow. Change it and try again.", quote_not_found: () => "That sentence isn't in the text. It has to be copied exactly.",
    muted: ({ when }) => (when ? `You're muted until ${when}.` : "You're muted."), post_locked: () => "This post is locked, so it can't take replies.", board_closed: () => "This board is closed.", blocked: () => "One of you has blocked the other.", not_friends: () => "You can only write to friends. Follow each other and you're friends.", waiting_for_reply: () => "They haven't answered yet. Give them some time.",
    file_too_large: ({ file }) => `${file ?? "This file"} is too large for the forum.`, storage_full: () => "Your space on the forum is full. Delete something under My files on the website.", file_type_not_allowed: ({ file, detail }) => (detail === "HEIC" ? `${file} is an Apple HEIC photo, which the forum doesn't take. Save it as JPG first.` : `The forum doesn't take this kind of file${file ? ` (${file})` : ""}.`),
    file_missing: ({ file }) => `Can't find ${file}. Drag the file into this window and the path is always right.`, file_is_folder: ({ file }) => `${file} is a folder. Choose a file inside it.`, file_empty: ({ file }) => `${file} is empty.`, file_unreadable: ({ file }) => `Can't open ${file}. You may not have permission.`, file_changed: ({ file }) => `${file} changed while it was being sent. Try again.`, storage_unwritable: ({ what }) => `Can't write to ${what}. Is the disk full, or is permission missing?`,
    still_running: () => "The last try is still running. Wait a moment.", key_reused: () => "Something went wrong. Try again.", server_error: () => "The forum had a problem. Try again in a while.", busy: () => "The forum is very busy. Try again in a while.", unavailable: () => "The forum isn't available right now. Try again in a while.",
    unreachable: ({ what }) => `Can't reach ${what ?? "the forum"}. Is your network working?`, timeout: ({ what }) => `${what ?? "The forum"} took too long to answer. Try again in a while.`, not_a_forum: ({ what }) => `The answer from ${what ?? "this address"} doesn't look like a GForo forum. Is the address right? In a hotel or airport, log in to their network in your browser first.`, moved: ({ what }) => `The forum moved to ${what}. Copy the line from its Connect page again.`,
    too_many_live: () => "3 windows on this computer are already receiving messages, so this one stopped. Close one and try again.", usage: ({ detail }) => detail ?? "The command isn't right.", cancelled: () => "Stopped.", unknown: ({ detail }) => `Something unexpected went wrong${detail ? `: ${detail}` : "."}`,
  },
};

/** 跟着系统的语言。C、POSIX 不是语言，跳过 */
export function systemLang(env: NodeJS.ProcessEnv = process.env): Lang {
  const said = [env.LC_ALL, env.LC_MESSAGES, env.LANG].find((value) => value && !/^(c|posix)\b/i.test(value));
  return /^zh/i.test(said ?? Intl.DateTimeFormat().resolvedOptions().locale) ? "zh" : "en";
}
export let lang: Lang = systemLang();
export let w: Words = lang === "zh" ? zh : en;
export function setLang(wanted: Lang): void {
  lang = wanted;
  w = wanted === "zh" ? zh : en;
}
/** 人打的语言名字：zh、中文、English…… */
export const langNamed = (name: string): Lang | undefined => (/^(zh|cn|中|chinese)/i.test(name) ? "zh" : /^(en|英)/i.test(name) ? "en" : undefined);
export const locale = (): string => (lang === "zh" ? "zh-CN" : "en");

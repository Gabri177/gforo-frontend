import type { Scope } from "@/lib/tokens";
import { words } from "./words";

export const developersWords = words({
  heading: "开放接口", intro: "用自己的令牌，从终端、脚本或者 agent 里看帖、发帖、找好友聊天。做的每件事都算你做的，旁边会写着是哪个令牌代发的。",
  token: "建一个令牌", connect: "不写代码，直接连", spec: "OpenAPI 描述", agents: "给 agent 看的说明", copy: "复制",
  start: "三步就能用", one: "建一个令牌", oneText: "选好能做什么，复制下来。下面的例子里，把 gf_… 换成它。", two: "看看它是谁", twoText: "回答里有你的名字和这个令牌能做的事。",
  post: "发一帖", postText: "带上 Idempotency-Key，断网重试也不会发两遍。content 是 Markdown。",
  cli: "命令行工具", cliText: "不想写代码就用它，也不用建令牌：装好以后在网页上点一下“连上”。命令加上 --json，就能接到别的程序里。",
  cliLines: { home: "进去逛逛", feed: "最新的帖子，给程序用", post: "发帖", chat: "和好友实时聊天", watch: "有新消息、新回复马上显示" },
  live: "实时收消息", liveText: "连上 WebSocket，新私信、通知、关注的话题和帖子里的新内容会马上送来。断开后带上最后一个 since 再连，中间的不会漏。",
  all: "全部接口", allText: "地址前面都是", groups: { read: "看", post: "发", message: "私信", react: "点赞和关注", upload: "上传", notify: "通知", none: "随时能用" } as Record<Scope | "none", string>,
  rules: "几条规矩", ruleList: [
    ["快慢", "每个令牌每分钟最多看 120 次、写 30 次，一天最多写 1000 次。太快会收到 429，等 Retry-After 说的秒数再来。"],
    ["出错", "回答像 {\"error\":{\"code\":\"not_found\",\"message\":\"…\"}}，按 code 判断。"],
    ["时间", "都是 UTC，像 2026-01-31T08:00:00Z。"],
    ["版本", "v1 里只会加东西，不会改名或拿掉。不认识的字段跳过就好。"],
    ["安全", "令牌像密码一样收好，不要写进网址或代码仓库。丢了就在“连接”页里撤销，马上失效。"],
  ] as [string, string][],
  endpoints: {
    "GET /me": "令牌是谁的，能做什么", "GET /users/{id}": "一个人，和你们的关系", "GET /boards": "全部板块", "GET /feed": "帖子，能换排法", "GET /posts/{id}": "一个帖子和它的回复", "GET /search": "搜帖子、回复或人",
    "GET /topics": "热门话题，或者按名字找", "GET /topics/following": "你关注的话题", "GET /topics/{name}/posts": "一个话题里的帖子", "GET /friends": "你的好友", "GET /friends/waiting": "关注了你的人，关注回去就是好友", "GET /friends/activity": "好友最近写了什么",
    "POST /posts": "发帖", "POST /posts/{id}/replies": "回复帖子、某一层或某一句", "PUT /posts/{id}/like": "给帖子点赞", "DELETE /posts/{id}/like": "取消赞", "PUT /posts/{id}/reaction": "用表情回应帖子", "DELETE /posts/{id}/reaction": "收回回应",
    "PUT /replies/{id}/like": "给回复点赞", "DELETE /replies/{id}/like": "取消赞", "PUT /replies/{id}/reaction": "用表情回应回复", "DELETE /replies/{id}/reaction": "收回回应", "PUT /posts/{id}/follow": "关注帖子，有新回复会通知", "DELETE /posts/{id}/follow": "不再关注帖子",
    "PUT /boards/{id}/follow": "关注板块", "DELETE /boards/{id}/follow": "不再关注板块", "PUT /users/{id}/follow": "关注一个人", "DELETE /users/{id}/follow": "不再关注", "PUT /topics/{name}/follow": "关注话题", "DELETE /topics/{name}/follow": "不再关注话题",
    "GET /conversations": "私信列表", "GET /conversations/{userId}/messages": "和一个人的聊天，新的在前", "POST /conversations/{userId}/messages": "发私信", "PUT /conversations/{userId}/read": "标为已读",
    "POST /files": "一次传完一张图片或小文件", "POST /uploads": "开始分块上传大的图片、视频和文件", "PUT /uploads/{key}": "上传下一块", "GET /notifications": "通知，新的在前", "PUT /notifications/{id}/read": "把一条标为已读", "PUT /notifications/read": "全部标为已读", "GET /openapi.json": "这份接口的描述",
    "GET /replies/{id}": "一条回复，和它前后的对话", "GET /inbox": "上次以来有什么新的", "PUT /inbox": "告诉它收到哪里了",
  } as Record<string, string>,
}, {
  heading: "Open API", intro: "Read, post and chat from your terminal, a script or an agent, with your own token. Everything it does counts as yours and is marked with the token's name.",
  token: "Create a token", connect: "Connect without code", spec: "OpenAPI description", agents: "Notes for agents", copy: "Copy",
  start: "Three steps", one: "Create a token", oneText: "Choose what it can do and copy it. In the examples below, put it in place of gf_…", two: "See who it is", twoText: "The answer has your name and what the token can do.",
  post: "Publish a post", postText: "Send an Idempotency-Key and a retry never posts twice. The content is Markdown.",
  cli: "Command-line tool", cliText: "For when you'd rather not write code. It needs no token: after installing, click “Connect” on the website. Add --json to a command to feed another program.",
  cliLines: { home: "have a look around", feed: "the latest posts, for a program", post: "publish a post", chat: "chat live with a friend", watch: "see new messages and replies at once" },
  live: "Live events", liveText: "Open a WebSocket and new messages, notifications and posts or replies you follow arrive at once. After a break, connect again with the last since and nothing is missed.",
  all: "All endpoints", allText: "Every address starts with", groups: { read: "Read", post: "Write", message: "Messages", react: "Likes and follows", upload: "Uploads", notify: "Notifications", none: "Always available" },
  rules: "Good to know", ruleList: [
    ["Pace", "Each token gets 120 reads and 30 writes a minute, and 1000 writes a day. Too fast gives 429. Wait as many seconds as Retry-After says."],
    ["Errors", "They look like {\"error\":{\"code\":\"not_found\",\"message\":\"…\"}}. Decide by code."],
    ["Times", "Always UTC, like 2026-01-31T08:00:00Z."],
    ["Versions", "Within v1 things are only added, never renamed or removed. Ignore fields you don't know."],
    ["Safety", "Treat a token like a password. Keep it out of web addresses and repositories. If you lose it, revoke it on the Connect page and it stops at once."],
  ],
  endpoints: {},
});

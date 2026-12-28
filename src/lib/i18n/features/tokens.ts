import { words } from "./words";

export const tokensWords = words({
  heading: "访问令牌", short: "给自己写的程序用的钥匙", manage: "管理",
  intro: "令牌是给命令行工具和自动程序用的钥匙。它只能做你打开的那几件事，不能改密码、邮箱和设置，也进不了后台。",
  docs: "怎么用", create: "新建令牌", created: "令牌建好了", empty: "还没有令牌。想让自己写的程序替你做事，就建一个。",
  name: "名字", nameHint: "代发的内容旁边会写着它，别人看得到。", namePlaceholder: "比如：我的终端",
  presets: { read: "只看不动", tool: "全部打开" },
  can: "能做什么", scopes: {
    read: ["看帖子、板块和你的资料", "每个令牌都有"], post: ["发帖和回复", "用你的名字，旁边写着“代发”"], message: ["看私信、给人发私信", "平时的规矩一样算数"],
    upload: ["上传图片、视频和文件", "占用你的空间"], react: ["点赞、回应和关注", "人、话题都算"], notify: ["看通知、标为已读", ""],
  } as Record<string, [string, string]>,
  expiry: "用到什么时候", days: (n: number) => `${n} 天`, forever: "一直有效", foreverHint: "一直有效的令牌，不用了记得撤销。",
  submit: "建好令牌", cancel: "取消", nameNeeded: "起个名字，之后才认得出来",
  onceTitle: "现在就复制，它只显示这一次", onceBody: "我们只存了它的指纹，关掉以后谁也看不到原文。丢了就撤销，再建一个。", copy: "复制令牌", copied: "复制好了", copyFailed: "没复制上，请自己选中再复制", done: "我存好了",
  tryIt: "在终端里试一下，回答里会有你的名字", ends: (tail: string) => `结尾是 ${tail}`, until: (time: string) => `${time}到期`, always: "一直有效", expired: "已过期",
  never: "还没用过", used: (time: string, from: string | null) => (from ? `${time}用过，来自 ${from}` : `${time}用过`), madeAt: (time: string) => `${time}建的`,
  recent: "最近做了什么", quiet: "还没有代你做过什么。", actions: { POST: "发了帖子", REPLY: "回复了", MESSAGE: "发私信给", UPLOAD: "上传了", LIKE: "回应了", FOLLOW: "关注了" } as Record<string, string>,
  revoke: "撤销", revokeTitle: (name: string) => `撤销“${name}”？`, revokeBody: "马上就不能用了，正连着的也会断开。它发过的内容会留着。", revoked: (name: string) => `“${name}”已经撤销`,
  full: "已经有 10 个了，撤销不用的才能再建。", password: "改密码时，所有令牌都会一起失效。",
}, {
  heading: "Access tokens", short: "Keys for programs you write", manage: "Manage",
  intro: "A token is a key for command-line tools and bots. It can only do what you switch on. It can't change your password, email or settings, and it never reaches the admin pages.",
  docs: "How to use one", create: "New token", created: "Token created", empty: "No tokens yet. Create one to let a program you wrote do things for you.",
  name: "Name", nameHint: "Shown next to anything it sends, so others can see it.", namePlaceholder: "For example: my terminal",
  presets: { read: "Read only", tool: "Everything" },
  can: "What it can do", scopes: {
    read: ["Read posts, boards and your profile", "Every token can"], post: ["Post and reply", "In your name, marked as sent by the token"], message: ["Read and send messages", "The usual limits apply"],
    upload: ["Upload photos, videos and files", "Uses your storage"], react: ["Like, react and follow", "People and topics"], notify: ["Read notifications and mark them read", ""],
  } as Record<string, [string, string]>,
  expiry: "Works until", days: (n: number) => `${n} days`, forever: "No end date", foreverHint: "Remember to revoke a token without an end date when you stop using it.",
  submit: "Create token", cancel: "Cancel", nameNeeded: "Give it a name so you can recognise it",
  onceTitle: "Copy it now. It is shown only once", onceBody: "We only keep its fingerprint, so nobody can show it again. If you lose it, revoke it and create another.", copy: "Copy token", copied: "Copied", copyFailed: "Couldn't copy. Please select it and copy it yourself", done: "I saved it",
  tryIt: "Try it in your terminal. The answer has your name", ends: (tail: string) => `ends in ${tail}`, until: (time: string) => `works until ${time}`, always: "no end date", expired: "Expired",
  never: "Never used", used: (time: string, from: string | null) => (from ? `Used ${time} from ${from}` : `Used ${time}`), madeAt: (time: string) => `Created ${time}`,
  recent: "What it did lately", quiet: "It hasn't done anything for you yet.", actions: { POST: "Posted", REPLY: "Replied in", MESSAGE: "Messaged", UPLOAD: "Uploaded", LIKE: "Reacted to", FOLLOW: "Followed" } as Record<string, string>,
  revoke: "Revoke", revokeTitle: (name: string) => `Revoke “${name}”?`, revokeBody: "It stops working at once, and open connections are closed. What it posted stays.", revoked: (name: string) => `“${name}” was revoked`,
  full: "You have 10 tokens. Revoke one you don't need to create another.", password: "Changing your password ends all tokens.",
});

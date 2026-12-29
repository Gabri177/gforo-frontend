import type { SiteTime } from "../../site-address";
import { words } from "./words";

/** 后台的“网站”页，和操作记录里改了哪几样。 */
export const siteWords = words({
  heading: "网站", intro: "网站网址，还有验证码、密码和改名的规矩。",
  fixed: "网址已经填好", loose: "还没填网址，按每个人打开的网址算",
  addressHeading: "网站网址", address: "大家打开论坛用的网址",
  addressHint: "激活邮件里的按钮、谷歌登录、终端和 AI 连接都用它。空着就按每个人打开的网址算。",
  useThis: "用现在打开的这个", wrong: "请写完整的网址，比如 https://forum.example.com",
  local: "这个网址别人打不开，所以激活邮件里只写验证码，没有按钮。",
  plain: "这个网址不是 https，收不到手机通知，也不能用谷歌登录。",
  other: (here: string) => `你现在是从 ${here} 打开的，和这里不一样。先确认大家打得开，再保存。`,
  timesHeading: "验证码、密码和改名",
  time: { codeMinutes: "验证码几分钟内有效", mailMinutes: "隔几分钟能再发一封", loginTries: "密码连着输错几次要等", usernameDays: "几天能改一次用户名", emailDays: "几天能换一次邮箱" } as Record<SiteTime, string>,
  hint: { codeMinutes: "没收到激活邮件的人，也要等这么久才能重新注册", mailMinutes: "发给同一个邮箱时才算", loginTries: "等 15 分钟，防止有人猜密码。本人用过的设备单独算", usernameDays: "填 0 就随时能改", emailDays: "填 0 就随时能换" } as Record<SiteTime, string>,
  unit: { codeMinutes: "分钟", mailMinutes: "分钟", loginTries: "次", usernameDays: "天", emailDays: "天" } as Record<SiteTime, string>,
  range: (min: number, max: number) => `填 ${min} 到 ${max}`, saved: "改好了",
  moreHeading: "别的设置",
  more: {
    mail: { name: "发件邮箱", on: "能发信", off: "还没设置，大家收不到验证码" },
    google: { name: "谷歌登录", on: "打开了，终端和 AI 连接也能用", off: "没打开" },
    ai: { name: "AI 省流", on: "打开了", off: "没打开" },
    connect: { name: "终端和 AI 连接", on: "隔多久要本人再点一次", off: "" },
  },
  none: "没有",
}, {
  heading: "Site", intro: "The site address, and the rules for codes, passwords and name changes.",
  fixed: "The address is set", loose: "No address yet. Each visitor's own address is used",
  addressHeading: "Site address", address: "The address people open the forum with",
  addressHint: "Used by the button in activation emails, Google sign-in, terminals and AI connections. Leave it empty to follow each visitor's address.",
  useThis: "Use the one I'm on", wrong: "Enter a full address, such as https://forum.example.com",
  local: "Other people can't open this address, so activation emails carry only the code, without a button.",
  plain: "This address isn't https, so phone notifications and Google sign-in won't work.",
  other: (here) => `You opened the forum at ${here}, which is different. Make sure people can reach the new one before you save.`,
  timesHeading: "Codes, passwords and changes",
  time: { codeMinutes: "Codes stay valid for", mailMinutes: "Wait before another email", loginTries: "Wrong passwords allowed", usernameDays: "Change username every", emailDays: "Change email every" },
  hint: { codeMinutes: "People who missed the activation email wait this long to sign up again", mailMinutes: "Counted per email address", loginTries: "Then a 15 minute wait, to stop guessing. Devices the owner has used count separately", usernameDays: "0 means any time", emailDays: "0 means any time" },
  unit: { codeMinutes: "min", mailMinutes: "min", loginTries: "tries", usernameDays: "days", emailDays: "days" },
  range: (min, max) => `Enter ${min} to ${max}`, saved: "Saved",
  moreHeading: "Other settings",
  more: {
    mail: { name: "Sending email", on: "Ready to send", off: "Not set up, so nobody gets codes" },
    google: { name: "Google sign-in", on: "On, also for terminals and AI", off: "Off" },
    ai: { name: "AI summaries", on: "On", off: "Off" },
    connect: { name: "Terminals and AI", on: "How often to confirm again", off: "" },
  },
  none: "none",
});

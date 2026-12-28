import type { Lang } from "./i18n/dictionaries";

export type Notice = "rules" | "privacy";

/** 网站自带的社区规则和隐私说明。站长在后台写了自己的，就显示站长写的。改了网站怎么用数据，这里也要跟着改。 */
export const COMMUNITY_LIMITS = { rate: 1000, day: 10_000, words: 10_000, page: 10_000, /** 每天藏几块金砖，一块值多少 */ treasures: 20, treasureBricks: 1000 };
export const BUILT_IN: Record<Notice, Record<Lang, string>> = {
  rules: {
    zh: `这里是大家一起盖的楼。守住下面几条，聊起来会舒服很多。

## 可以放心做的

- 聊自己感兴趣的，也欢迎不一样的看法。
- 引用别人的话、图片和文章时，写上从哪里来。
- 发现问题就点“举报”，不用自己上去吵。

## 不要做的

- 骂人、人身攻击，或者拿别人的出身、性别、长相、疾病取笑。
- 公开别人的电话、住址、照片、聊天记录这些私事。
- 发广告、重复刷同样的内容、骗人点链接或者骗钱。
- 发色情、血腥、违法的内容，或者教人去伤害自己和别人。
- 冒充别人，或者开好几个账号自己给自己投票、添砖。

## 违反了会怎样

管理员会删掉那条内容。次数多了，或者情节严重，账号会被停用。觉得处理得不对，可以给管理员发私信说明。`,
    en: `We build these floors together. A few rules keep it pleasant.

## Please do

- Talk about what interests you, and welcome different views.
- Say where it came from when you quote words, pictures or articles.
- Use Report when something is wrong instead of arguing with it.

## Please don't

- Insult or attack people, or mock their origin, gender, looks or health.
- Share other people's phone numbers, addresses, photos or chats.
- Advertise, post the same thing again and again, or trick people out of money.
- Post sexual, gory or illegal content, or encourage anyone to harm themselves or others.
- Pretend to be someone else, or use several accounts to vote for yourself.

## What happens if you do

Admins delete the content. Repeated or serious cases lead to a suspended account. If you think we got it wrong, send an admin a message.`,
  },
  privacy: {
    zh: `这里说清楚网站会记下什么、用来做什么。

## 会保存的

- **账号**：用户名、邮箱、密码、昵称、头像和简介。密码是加密后存的，谁也看不到原来的样子。
- **谷歌登录**：用谷歌账号进来的，会记下谷歌给的编号和邮箱，用来认出是你。看不到你的谷歌密码，也看不到你在谷歌里的其他东西。
- **你写的和传的**：帖子、回复、投票、私信、图片、视频和文件。
- **你做过的**：赞、收藏、关注、拉黑、砖的明细、举报和收到的通知。
- **登录状态**：为了让你不用每次都输密码，会记下在哪几台设备上登录了。

## 用来做什么

- 邮箱只用来激活账号、找回密码和确认换邮箱，不会发广告。
- **省流总结**：有人在长帖子上点“省流”时，这个帖子的标题、主楼和回复会发给 Anthropic 的 Claude，由它写成几句话。不带是谁写的，盖住的剧透也不发。站长没有打开这个功能时，什么都不会发出去。
- 其他内容只用来让论坛能用。网站里没有广告，也没有跟踪你的统计工具。

## 谁能看到

- 帖子、回复和投票结果是公开的，不登录也能看到。投票时选了哪个，别人看不到。
- 邮箱只有你自己和管理员能看全，别人最多看到打了码的样子。
- 私信只有你和对方能看到。有人举报某一条时，管理员会看到那一条。
- 你传的文件，拿到链接的人都能打开，所以别传不想公开的东西。

## 存在你设备上的

- 登录状态、语言、深浅色、最近去过的板块、没写完的草稿和看到第几层。退出登录时，草稿、看到第几层和去过的板块会一起清掉。

## 别的网站

- 帖子里可以放别的网站的图片，打开帖子时，那个网站能知道有人看了。B 站和 YouTube 的视频，点了播放才会连过去。
- 打开推送提醒后，提醒会经过浏览器厂商的服务器送到你的设备，内容是加密的。随时可以在“账号设置”里关掉。

## 删除

- 自己的帖子、回复和文件随时可以删。删掉的帖子和回复不再显示，但会在数据库里留着，处理举报时要用。
- 想注销账号，或者想要一份自己的数据，请联系管理员。`,
    en: `What this site keeps, and why.

## What we store

- **Your account**: username, email, password, nickname, avatar and bio. The password is hashed, so nobody can read it.
- **Google sign-in**: if you use it, the ID and email Google gives us, so we can recognise you. We never see your Google password or anything else in your Google account.
- **What you write and upload**: posts, replies, votes, messages, pictures, videos and files.
- **What you do**: likes, favorites, follows, blocks, brick history, reports and notifications.
- **Sign-ins**: which devices you're logged in on, so you don't type your password every time.

## What it's for

- Your email is only used to activate the account, reset the password and confirm a new email. No advertising.
- **Thread summaries**: when someone asks for the short version of a long post, its title, text and replies are sent to Claude by Anthropic, which writes them up. Who wrote them and hidden spoilers are left out. If the site owner hasn’t turned this on, nothing is sent.
- Everything else is only used to run the forum. There are no ads and no tracking tools.

## Who can see it

- Posts, replies and poll results are public, even without logging in. Nobody sees which option you picked.
- Only you and admins see your full email. Others see a masked version at most.
- Only you and the other person see your messages. If someone reports a message, admins see that one message.
- Anyone with the link can open files you upload, so don't upload anything private.

## Kept on your device

- Your login, language, light or dark mode, recent boards, unfinished drafts and the floor you reached. Logging out clears drafts, reading positions and recent boards.

## Other sites

- Posts can include pictures from other sites, and those sites can tell that someone opened the post. Bilibili and YouTube videos only connect after you press play.
- With push notifications on, they travel through your browser maker's servers, encrypted. Turn them off in Settings at any time.

## Deleting

- You can delete your own posts, replies and files at any time. Deleted posts and replies are no longer shown, but stay in the database so reports can be handled.
- To close your account or get a copy of your data, contact an admin.`,
  },
};

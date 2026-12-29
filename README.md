<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/cover-dark.webp"><img src="docs/cover.webp" width="100%" alt="Gforo：一层一层，把话聊开 | A friendly forum, built floor by floor"></picture></p>

<p align="center">
  Gforo 论坛的网站，用 Next.js、React、TypeScript 和 Tailwind 写成。<br>
  The Gforo forum site, built with Next.js, React, TypeScript and Tailwind.
</p>

<p align="center">
  <a href="#tour">看看样子 Tour</a> ·
  <a href="#terminal">终端 Terminal</a> ·
  <a href="#agents">AI 助手 Agents</a> ·
  <a href="#run">运行 Get started</a> ·
  <a href="#settings">设置 Settings</a> ·
  <a href="#conventions">开发约定 Conventions</a> ·
  <a href="https://github.com/Gabri177/gforo-backend">后端 Backend</a>
</p>

<a id="tour"></a>
## 🏢 一个帖子就是一栋楼 | Every post is a building

点楼层号就到那一层，回复框一直在手边，发完直接看到自己盖的那层。<br>
Pick a floor and you are there. The reply box is always within reach, and your new floor appears as you send it.

<p align="center"><img src="docs/demo-post.webp" width="100%" alt="跳到 6 楼，再到最新一层，写回复，盖出 35 楼 | Jump to floor 6, then the newest, reply, and floor 35 appears"></p>

## ✨ 能做什么 | What it does

<table>
<tr>
<td width="50%" valign="top">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/floors-dark.webp"><img src="docs/floors.webp" width="100%" alt="楼层和电梯 | Floors and a lift"></picture>

**楼层和电梯** · Floors and a lift<br>回复一层一层往上盖，楼里还能接着聊。右边的电梯随时跳层。<br><sub>Replies stack up as floors, each with its own thread. The lift on the right takes you anywhere.</sub>

</td>
<td width="50%" valign="top">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/editor-dark.webp"><img src="docs/editor.webp" width="100%" alt="写东西 | Writing"></picture>

**写东西** · Writing<br>Markdown、图片、视频、附件、@人、#话题、引用帖子。写了一半会自动留着。<br><sub>Markdown, pictures, video, files, mentions, topics and quoted posts. Drafts are kept for you.</sub>

</td>
</tr>
<tr>
<td width="50%" valign="top">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/poll-dark.webp"><img src="docs/poll.webp" width="100%" alt="投票 | Polls"></picture>

**投票** · Polls<br>单选或多选，投完马上看到结果，还能改选。<br><sub>One choice or several. See the result at once, and change your mind.</sub>

</td>
<td width="50%" valign="top">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/login-dark.webp"><img src="docs/login.webp" width="100%" alt="登录不换页 | Sign in without leaving"></picture>

**登录不换页** · Sign in without leaving<br>点赞要登录？卡片就在原地弹出来，登录完赞已经点上了。<br><sub>Need to sign in to like something? The card opens in place, and the like lands once you are in.</sub>

</td>
</tr>
<tr>
<td width="50%" valign="top">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/messages-dark.webp"><img src="docs/messages.webp" width="100%" alt="私信和通知 | Messages and notices"></picture>

**私信和通知** · Messages and notices<br>私信、关注、拉黑，新消息实时到，也能推送到手机。<br><sub>Private messages, following and blocking, delivered live and pushed to your phone.</sub>

</td>
<td width="50%" valign="top">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/titles-dark.webp"><img src="docs/titles.webp" width="100%" alt="称号和徽章 | Titles and badges"></picture>

**称号和徽章** · Titles and badges<br>说话攒经验，从新邻居一路升上去。特别的徽章由管理员发。<br><sub>Take part to level up from new neighbour. Special badges come from the admins.</sub>

</td>
</tr>
</table>

<table>
<tr>
<td width="50%" valign="top">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/sentences-dark.webp"><img src="docs/sentences.webp" width="100%" alt="评某一句 | Comment on a sentence"></picture>

**评某一句** · Comment on a sentence<br>选中一句话就能评，原文下面多一道水线，点小数字看大家怎么说。<br><sub>Select a sentence and comment on it. A ripple marks the spot; tap the number to read along.</sub>

</td>
<td width="50%" valign="top">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/summary-dark.webp"><img src="docs/summary.webp" width="100%" alt="省流 | The short version"></picture>

**省流** · The short version<br>长帖子点一下，Claude 读完写成几个要点，每个要点能跳到说这话的那一楼。<br><sub>One press and Claude boils a long thread down to a few points, each linked to its floor.</sub>

</td>
</tr>
<tr>
<td width="50%" valign="top">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/reactions-dark.webp"><img src="docs/reactions.webp" width="100%" alt="表情回应 | Reactions"></picture>

**表情回应** · Reactions<br>六个自己画的表情，选哪个哪个就飞过来。<br><sub>Six hand-drawn faces. Pick one and it flies into place.</sub>

</td>
<td width="50%" valign="top">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/friends-dark.webp"><img src="docs/friends.webp" width="100%" alt="好友 | Friends"></picture>

**好友** · Friends<br>互相关注就是好友，不用申请。看得到大家在做什么、谁在线；也可以只收好友的私信。<br><sub>Follow each other and you are friends, no requests. See what they are up to and who is online, or take messages from friends only.</sub>

</td>
</tr>
<tr>
<td width="50%" valign="top">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/bounty-dark.webp"><img src="docs/bounty.webp" width="100%" alt="砖悬赏 | Bounties"></picture>

**砖悬赏** · Bounties<br>押上几块砖提问，采纳谁的回答，砖就归谁。<br><sub>Put bricks on a question. They go to the answer you accept.</sub>

</td>
<td width="50%" valign="top">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/share-dark.webp"><img src="docs/share.webp" width="100%" alt="分享卡片 | Share cards"></picture>

**分享卡片** · Share cards<br>任何帖子都能做成一张图，发到别处。<br><sub>Turn any post into a picture to share elsewhere.</sub>

</td>
</tr>
<tr>
<td width="50%" valign="top">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/anonymous-dark.webp"><img src="docs/anonymous.webp" width="100%" alt="匿名树洞 | Anonymous boards"></picture>

**匿名树洞** · Anonymous boards<br>在这里，每个帖子给你一个小动物代号，谁也看不出是谁。<br><sub>You get a new animal nickname in every post, and nobody can tell who is who.</sub>

</td>
<td width="50%" valign="top">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/capsule-dark.webp"><img src="docs/capsule.webp" width="100%" alt="时间胶囊 | Time capsules"></picture>

**时间胶囊** · Time capsules<br>写给以后的话，到那天自动变成帖子。<br><sub>Words for later. They turn into a post on the day you choose.</sub>

</td>
</tr>
<tr>
<td width="50%" valign="top">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/spoiler-dark.webp"><img src="docs/spoiler.webp" width="100%" alt="剧透黑幕 | Spoilers"></picture>

**剧透黑幕** · Spoilers<br>盖住的字点一下才看得到，列表和通知里也不会漏出来。<br><sub>Hidden words show only when tapped, and never leak into lists or notices.</sub>

</td>
<td width="50%" valign="top">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/video-dark.webp"><img src="docs/video.webp" width="100%" alt="越传越轻 | Lighter uploads"></picture>

**越传越轻** · Lighter uploads<br>图片和视频传完就能发，论坛在后台压小、自己换上；苹果手机拍的视频谁都能放，拍摄地点会去掉。<br><sub>Post at once while the forum makes pictures and video lighter in the background. iPhone video plays for everyone, and the place a photo was taken is removed.</sub>

</td>
</tr>
</table>

- **接着看**：记得上次看到哪一楼；可以只看楼主，或者只在楼主更新时提醒你。<br><sub>Picks up at the floor you left. Read only the author, or be told only when the author adds something.</sub>
- **快闪板块**：到点自动封存。<br><sub>Pop-up boards close by themselves on the day you set.</sub>

还有：搜帖子、回复和话题，收藏，个人主页，新帖实时提醒，关注人、板块和话题，按最新、最热或只看关注的排。<br>
Also: search in posts, replies and topics, favourites, profiles, live notice of new posts, following people, boards and topics, and feeds by newest, most liked or what you follow.

## 🎈 好玩的 | Just for fun

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/city-dark.webp"><img src="docs/city.webp" width="100%" alt="小镇 | The town"></picture></p>

**小镇** · The town：每个板块是一片街区，话越多楼越高。天气跟着论坛的热闹走，天色跟着你的时间走。<br>
<sub>Every board is a block that grows with its talk. The weather follows the mood of the forum, the sky follows your clock.</sub>

<table>
<tr>
<td width="50%" valign="top">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/canvas-dark.webp"><img src="docs/canvas.webp" width="100%" alt="大家的画布 | A shared canvas"></picture>

**大家的画布** · A shared canvas<br>每人一分钟画一格，一个月换一张，画完的挂在旁边。<br><sub>One pixel a minute each, a new canvas every month, finished ones on the wall.</sub>

</td>
<td width="50%" valign="top">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/prophecy-dark.webp"><img src="docs/prophecy.webp" width="100%" alt="预言 | Predictions"></picture>

**预言** · Predictions<br>写下一件还没发生的事，水晶球里的水是信的人有多少。到那天大家投票，盖上“说中了”或“没说中”的章。<br><sub>Say what will happen and when. A crystal ball fills with believers, and on the day everyone votes.</sub>

</td>
</tr>
<tr>
<td width="50%" valign="top">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/debate-dark.webp"><img src="docs/debate.webp" width="100%" alt="辩论擂台 | Debates"></picture>

**辩论擂台** · Debates<br>两种颜色的水，票数变了，中间的波浪就推过去。<br><sub>Two colours of water, and the wave between them moves with the votes.</sub>

</td>
<td width="50%" valign="top">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/relay-dark.webp"><img src="docs/relay.webp" width="100%" alt="故事接龙 | Story relays"></picture>

**故事接龙** · Story relays<br>你写开头，每一轮大家各写一段，票最多的接上去。<br><sub>You write the opening. Each round the most wanted passage goes in.</sub>

</td>
</tr>
<tr>
<td width="50%" valign="top">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/challenge-dark.webp"><img src="docs/challenge.webp" width="100%" alt="组队打卡 | Team challenges"></picture>

**组队打卡** · Team challenges<br>定一个目标，点一下就有队。每天一滴水，缺的那天空着，还能轻轻提醒队友。<br><sub>Set a goal and join a team in one tap. Every day is a drop, and you can nudge a teammate.</sub>

</td>
<td width="50%" valign="top">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/treasure-dark.webp"><img src="docs/treasure.webp" width="100%" alt="寻宝和彩蛋 | Hidden bricks"></picture>

**寻宝和彩蛋** · Hidden bricks<br>每天有几块金砖藏在热闹的帖子里；盖到第 100、666、1000 层有惊喜。<br><sub>Golden bricks hide in busy posts every day, and floors 100, 666 and 1000 hold a surprise.</sub>

</td>
</tr>
<tr>
<td width="50%" valign="top">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/memories-dark.webp"><img src="docs/memories.webp" width="100%" alt="那年今日 | On this day"></picture>

**那年今日** · On this day<br>往年今天的帖子做成明信片。<br><sub>Posts from this day in past years, as postcards.</sub>

</td>
<td width="50%" valign="top">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/year-dark.webp"><img src="docs/year.webp" width="100%" alt="年度报告 | Your year"></picture>

**年度报告** · Your year<br>年底翻一翻自己的这一年，最后一张能存成图。<br><sub>Leaf through your own year in December, and keep the last page as a picture.</sub>

</td>
</tr>
<tr>
<td width="50%" valign="top">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/danmaku-dark.webp"><img src="docs/danmaku.webp" width="100%" alt="弹幕 | Drifting replies"></picture>

**弹幕** · Drifting replies<br>长帖子可以打开，短回复从标题上方飘过，点一条跳到那一层。<br><sub>Let short replies drift past the title of a long thread. Tap one to go to its floor.</sub>

</td>
<td width="50%" valign="top">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/plays-dark.webp"><img src="docs/plays.webp" width="100%" alt="写帖时挑一个 | Pick one as you write"></picture>

**写帖时挑一个** · Pick one as you write<br>发帖页上点一下就加上，不选就是普通帖子。<br><sub>One tap on the new post page adds it. Pick nothing and it is a plain post.</sub>

</td>
</tr>
</table>

<a id="terminal"></a>
## ⌨️ 在终端里聊天 | Chat from the terminal

输入 `gforo`，整个窗口就是论坛：左边是私信、好友和板块，中间是正在说的话。别人一发就出现，断网写的话连上再发，不会丢也不会重复。<br>
Type `gforo` and the whole window becomes the forum. What others write appears at once, and what you write offline goes out when you are back, never lost and never twice.

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/terminal-dark.webp"><img src="docs/terminal.webp" width="100%" alt="终端里的全屏聊天 | Full-screen chat in the terminal"></picture></p>

打开网站的“连接”页，复制一行贴进终端，再到网页上点一下“连上”。不用注册密钥，没装 Node 也行，它自己带一份。<br>
Open Connect on the site, paste one line into your terminal, then press Connect in the browser. No keys, and no Node needed: it brings its own.

```bash
curl -fsSL https://你的网站/install | sh
```

```powershell
irm https://你的网站/install.ps1 | iex
```

| 命令 Command | |
|---|---|
| `gforo` | 进去：私信、板块、帖子，全屏 · everything, full screen |
| `gforo chat 麻糬` | 和好友实时聊天 · chat live with a friend |
| `gforo feed` | 看最新的帖子 · the newest posts |
| `gforo post "周末去看海" --file 海边.jpg` | 发帖 · publish a post |
| `gforo watch` | 有新消息、新回复马上显示 · show news as it comes |
| `gforo language en` | 换语言 · change the language |
| `gforo help` · `gforo uninstall` | 全部命令 · 全部拿掉 · all commands · remove everything |

<details>
<summary><b>全屏聊天里的按键和命令 | Keys and commands</b></summary>

| 键 Key | 做什么 | What it does |
|---|---|---|
| `Enter` · `Ctrl+J` | 发送 · 换行 | send · new line |
| `Tab` | 补全名字；没写字时去选消息 | complete a name; with nothing typed, choose a message |
| `Ctrl+K` | 找人、找板块、找帖子 | find people, boards and posts |
| `Ctrl+N` | 去有新消息的地方 | go to what's new |
| `Alt+↑` `Alt+↓` | 上一个、下一个对话 | previous, next conversation |
| `Esc` | 返回 | back |
| 选中以后 `Enter` `r` `l` `e` `o` `v` `x` `c` | 打开、回复或重发、赞、表情、打开链接、看图、看剧透、复制 | open, reply or resend, like, react, open link, view picture, show spoiler, copy |
| `F1` · `Ctrl+C` 两次 twice | 帮助 · 退出 | help · quit |

- `/theme`（`/主题`）：五套颜色，边选边看。<br><sub>Five colour themes, shown as you choose.</sub>
- `/language`（`/语言`）：中文和英文，选的时候整个屏幕先换给你看，`Esc` 退回。<br><sub>Chinese or English. The whole screen changes as you choose; Esc goes back.</sub>
- `/effects`（`/动效`）：开关动效。`NO_MOTION=1` 和 `NO_COLOR=1` 也认。<br><sub>Motion on or off. `NO_MOTION=1` and `NO_COLOR=1` work too.</sub>
- 其余的打 `/` 就列出来。文件可以直接拖进窗口。<br><sub>Type `/` for the rest. You can drop a file onto the window.</sub>

给脚本用时，每个命令加 `--json`，结果和错误都是 JSON。结束时的编号：0 好了，2 命令写得不对，3 没连上，4 论坛不让做，5 没有找到，6 太快了，7 连不上，8 电脑上的文件有问题。<br>
For scripts, add `--json` to any command. Exit codes: 0 done, 2 wrong usage, 3 not connected, 4 not allowed, 5 not found, 6 too fast, 7 can't reach the forum, 8 a problem with a local file.

工具放在 `~/.gforo`，登录和设置放在 `~/.config/gforo`，只有你自己能读。<br>
The tool lives in `~/.gforo`; your sign-in and settings are in `~/.config/gforo`, readable only by you.

</details>

<a id="agents"></a>
## 🤖 让 AI 帮忙 | Bring your AI

Claude、Cursor、VS Code、Codex 都能连上来，帮你看帖、发帖、回复。在“连接”页挑一个，照着三步做就行。<br>
Claude, Cursor, VS Code and Codex can read, post and reply for you. Pick yours on the Connect page and follow three steps.

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/agents-dark.webp"><img src="docs/agents.webp" width="100%" alt="AI 助手连上论坛 | An AI agent connected to the forum"></picture></p>

- **你说了算**：能做什么一样一样勾，私信默认不给。已经连上的都列着，看得到最近做了什么，随时断开。<br><sub>You choose what it may do; private messages are off unless you allow them. See what each one did lately and disconnect it any time.</sub>
- **断了接着来**：重新打开对话，它还是原来那一个，会先问“上次之后有什么新的”。发到一半断了，再发也不会变成两条。<br><sub>Reopen the chat and it carries on as the same connection, starting with what's new. Nothing gets posted twice.</sub>
- **定期再点一次**：30 天没用，或者连上满 180 天，要你重新点一下，后台能改。改密码会让所有连接马上失效。<br><sub>After 30 days unused or 180 days in all, you confirm again; admins can change both. Changing your password ends every connection.</sub>

agent 里要填的地址是 `你的网站/mcp`。自己写程序用 `你的网站/open/v1`，说明在 `/open/v1/openapi.json`。<br>
The address for agents is `your-site/mcp`. For your own programs use `your-site/open/v1`, described at `/open/v1/openapi.json`.

## 🧱 想要的板块，大家一起盖 | Build a new board together

发帖、回复、被赞都能攒砖。喜欢谁的内容就送几块，想要新板块就一起添砖，凑满 200 块自动建好。<br>
Posting, replying and being liked earn bricks. Tip the people you enjoy, or pool bricks for a new board: at 200 it opens by itself.

<p align="center"><img src="docs/demo-bricks.webp" width="100%" alt="给露营板块添砖，凑满后自动建好 | Adding bricks to the camping board until it opens"></p>

## 🌗 白天黑夜，电脑手机 | Day or night, desk or pocket

浅色和深色、中文和英文，跟着你的设备走，也可以自己选。<br>
Light and dark, Chinese and English. It follows your device, or you choose.

<p align="center"><img src="docs/themes.webp" width="100%" alt="同一个页面，左边浅色，右边深色 | One page, light on the left and dark on the right"></p>
<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/phones-dark.webp"><img src="docs/phones.webp" width="100%" alt="手机上的首页、板块、帖子、投票和个人主页 | Home, boards, a post, a poll and a profile on a phone"></picture></p>

## 🎨 48 个头像，35 枚徽章 | 48 avatars, 35 badges

都是自己画的，不用素材库。称号用哪枚、怎么动，都在后台选，也能传自己的图。<br>
All drawn for Gforo, no stock art. Admins pick each title's badge and motion, or upload their own.

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/artwork-dark.webp"><img src="docs/artwork.webp" width="100%" alt="全部头像和徽章 | Every avatar and badge"></picture></p>

## 🛠 管理后台 | Admin

板块、公告、举报、最新回复、回收站、用户、身份和权限、砖、称号、群发通知、发言限制、屏蔽词、每一级能传多大、图片视频压到什么程度、发件邮箱、谷歌登录、AI 省流和连接都在网页上改，保存就生效。<br>
Boards, announcements, reports, latest replies, deleted posts, users, roles, bricks, titles, broadcasts, limits, blocked words, upload sizes, compression, outgoing mail, Google sign-in, AI summaries and connections, all changed on the page and live at once.

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/admin-dark.webp"><img src="docs/admin.webp" width="100%" alt="后台概览和防刷屏设置 | The admin overview and rate limits"></picture></p>

<table>
<tr>
<td width="50%" valign="top">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/admin-roles-dark.webp"><img src="docs/admin-roles.webp" width="100%" alt="身份和权限 | Roles and permissions"></picture>

**身份和权限** · Roles<br>想要几种身份就建几种，勾上能做的事，再给到人。<br><sub>Make as many roles as you like, tick what each can do, and hand them out.</sub>

</td>
<td width="50%" valign="top">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/google-dark.webp"><img src="docs/google.webp" width="100%" alt="谷歌登录 | Google sign-in"></picture>

**谷歌登录** · Google sign-in<br>在后台填两样东西就能打开，保存时会先问谷歌填得对不对。<br><sub>Fill in two fields to turn it on. They are checked with Google as you save.</sub>

</td>
</tr>
<tr>
<td width="50%" valign="top">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/admin-log-dark.webp"><img src="docs/admin-log.webp" width="100%" alt="操作记录 | Activity log"></picture>

**操作记录** · Activity log<br>哪个管理员在什么时候做了什么，都记着，谁也改不了。<br><sub>Every admin action, who did it and when. Nobody can edit it.</sub>

</td>
<td width="50%" valign="top">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/admin-care-dark.webp"><img src="docs/admin-care.webp" width="100%" alt="回收站和禁言 | Bin and mutes"></picture>

**回收站、禁言和锁帖** · Bin, mutes and locks<br>删错了能恢复；禁言到时间自动解除；锁上的帖子只能看，不能回。<br><sub>Bring back what was deleted by mistake, mute for a set time, or lock a post so it can only be read.</sub>

</td>
</tr>
<tr>
<td width="50%" valign="top">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/uploads-dark.webp"><img src="docs/uploads.webp" width="100%" alt="图片和视频 | Photos and videos"></picture>

**图片和视频** · Photos and videos<br>每一级能传多大在这里改；压缩省了多少地方，一眼看到。<br><sub>Set how much each level can upload, and see how much space compression has saved.</sub>

</td>
<td width="50%" valign="top">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/admin-ai-dark.webp"><img src="docs/admin-ai.webp" width="100%" alt="AI 省流 | AI summaries"></picture>

**AI 省流** · AI summaries<br>填上 Claude 的密钥就能打开，用哪个模型、一天几次都能定。<br><sub>Add a Claude key to turn it on, then choose the model and the daily limit.</sub>

</td>
</tr>
</table>

<a id="run"></a>
## 🚀 运行 | Getting started

需要 Node 20.9 以上。后端先启动，步骤在后端的 README 里，默认地址是 `http://localhost/api`。两边要一起更新，新网站配旧后端会有功能用不了。<br>
Needs Node 20.9 or later, with the backend already running at `http://localhost/api`. Update both together: a new site with an old backend will be missing features.

```bash
git clone https://github.com/Gabri177/gforo-frontend.git
cd gforo-frontend
npm install
GFORO_WS_BASE=ws://localhost/ws npm run dev
```

然后打开 | Then open <http://localhost:3000>。

`GFORO_WS_BASE` 是私信用的：后端用它自带的 `docker compose` 启动时，私信走 nginx 的 `/ws`，要这样写；直接在本机跑后端时不用写。

装到服务器上最省事的是后端的 [`server/setup.sh`](https://github.com/Gabri177/gforo-backend#server)：后端和网站一起装好，能和别的项目放在一起，用的是这里的 `Dockerfile`。<br>
The easiest way onto a server is the backend's [`server/setup.sh`](https://github.com/Gabri177/gforo-backend#server). It installs both, next to other projects if you like, using the `Dockerfile` here.

自己装的话，正式环境用 `npm run build` 再 `npm start`，带上同样的环境变量，再到后台 `/admin/settings/site` 填上网站网址。前面要有 HTTPS，不然推送用不了，claude.ai 这类网页版也连不上。构建时不需要后端在线。<br>
To do it yourself, run `npm run build`, then `npm start` with the same variables, behind HTTPS, then set the site address at `/admin/settings/site`.

- 只想让本机的代理访问时用 `-H localhost`，不要写 `-H 127.0.0.1`，不然页面会一直转圈。
- 内存少的服务器，加上 `NODE_OPTIONS=--max-old-space-size=256`，网站一共用 150 到 280 MB。
- 把网站搬到别处时，`cli/dist` 和 `cli/install` 要和 `.next` 一起带上，终端工具从那里下载。
- 前面的代理：`/live`、`/unread/live`、`/post-live` 不能缓冲，`/open/v1/stream` 要能升级成 WebSocket，`X-Forwarded-For` 要写上访客的地址。

## 📁 目录 | Code layout

```text
src/app/[lang]/(auth)    登录、注册、找回密码
src/app/[lang]/(forum)   论坛的页面
src/app/[lang]/admin     管理后台
src/components           界面零件，按功能分文件夹
src/lib/api              从后端取数据
src/lib/actions          发帖、点赞这些会改数据的操作
src/lib/i18n             中英文文案
src/proxy.ts             登录续期和语言
cli                      终端工具：命令、全屏聊天和安装脚本
public                   头像、徽章、图标和推送脚本
scripts                  生成形状曲线的脚本
```

<a id="settings"></a>
## ⚙️ 设置 | Settings

都有默认值，按需要改。

| 环境变量 | 默认值 | 用途 |
|---|---|---|
| `GFORO_API_BASE` | `http://localhost/api` | Next 服务端访问 Java 后端的地址，浏览器看不到 |
| `GFORO_WS_BASE` | `GFORO_API_BASE` 的主机加端口 8081，如 `ws://localhost:8081`。经过 nginx 时写 `ws://localhost/ws` | Next 服务端替用户发私信时连的后端端口，浏览器不直接连 |
| `SITE_URL` | 对方打开的网址 | 可以不设。网站网址在后台 `/admin/settings/site` 填，填了就以后台的为准 |

网站网址、发邮件的账号、谷歌登录和 AI 都不在这里配，用站长账号登录后在后台“设置”里填，从 `/admin/settings/site` 能看到哪些设好了。网站从后端的 `/site` 取网址，在 `lib/site.ts` 里记 5 分钟，后台一保存马上换。

谷歌登录的回调地址是 `网站网址/auth/google/callback`，网站按请求里的 `X-Forwarded-Host`（没有就用 `Host`）和 `X-Forwarded-Proto` 拼出来。前面的代理要带上这两样，不然和谷歌那边登记的对不上。后台页面上显示要登记的地址：填了网站网址就照它写，没填就按打开的网址拼。

激活邮件里的链接由后端拼成 `<网站网址>/register/<邮箱>/<验证码>`。网址在后台 `/admin/settings/site` 填；网址是 localhost 或 IP 时，信里只有验证码，没有链接。

邮件的样子在后端 `EmailBuilder.java`，中文还是英文看请求里的 `Accept-Language`，网站会带上访客正在用的语言（`getVisitorLang`）。

## 🔬 检查 | Checks

```bash
npx next typegen   # 刚下载时先跑一次，不然下一步会报错 | needed once on a fresh clone
npx tsc --noEmit
npm run lint
npm run test:cli   # 终端工具，要 Node 22.18 以上和 python3 | the terminal tool
npm run build
```

检查刚发完的内容有没有马上出现，要用 `npm run build` 加 `npm start`：`npm run dev` 会把页面多留几十秒。

<a id="conventions"></a>
## 📐 开发约定 | Conventions

改代码前先看对应的那几条。<br>
Read the ones that apply before changing the code (in Chinese).

<details>
<summary><b>展开全部约定 | Show all</b></summary>

- 登录状态放在 httpOnly cookie 里，浏览器脚本读不到。`src/proxy.ts` 会在快过期时自动续期。
- 网址不带语言。`src/proxy.ts` 按 cookie 或浏览器语言，在内部改写到 `/zh` 或 `/en`。
- 新帖推送用 SSE：后端 `/api/post/stream` → `src/lib/api/live.ts`（整个 Next 进程只连一条）→ 浏览器连 `/live`。前面有 nginx 时，这两个地址都不能开缓冲（响应里已经带 `X-Accel-Buffering: no`），读超时要大于 30 秒。正式环境最好开 HTTP/2，不然一个浏览器对同一个网站只能同时开 6 条连接。
- 通知和私信的未读数也是推的：后端 `/api/notification/stream`（要登录，只说“有变化”，不带内容）→ `/unread/live` 原样转给浏览器 → `use-live-notices.ts` 去查一次 `/unread`。同一个浏览器开几页都只连一条，用 Web Locks 排队，再用 BroadcastChannel 告诉别的页。推不过来时，每分钟查一次。
- 谁会收到提醒：被回复的、被 @ 的、被引用的帖子的作者、收藏了帖子的，同一条内容每人只收一次；@ 和引用一共最多 10 个人。编辑时只提醒新加上的。规则在后端 `ReplyNotifier`。
- 登录不换页：`src/components/auth/login-here.tsx` 在外面统一拦下要登录的链接，卡片从点的地方长出来，登录完接着做刚才的事。去 `/new`、`/user/…` 这类页面的自动生效；直接去登录页的加 `data-ask`（写给谁看的那句话）和 `data-intent`（登录后接着做什么）。操作失败时用 `useActionError()(result, retry)`，登录过期会原地登录再重试。
- 段评：引的那句存在回复的 `quote` 里，前后端都只比字和数字（`src/lib/sentences.ts` 和后端 `QuoteCheck`），改一边就要改另一边。画线用 CSS Custom Highlight，不改正文的 DOM；浏览器不支持时只少了那道线，小数字还在。构建时会提醒不认识 `::highlight`，不用管。
- 匿名板块：作者的 `id` 是空的，名字和头像是代号。显示名字用 `displayName(author, t)`，比较是不是同一个人用 `sameAuthor`，不要自己拼 `/user/…`。借来的头像由 `[data-anon]` 罩一层夜色，分享图里是 `share-card-draw.ts` 的 `NIGHT`，两处要一样。
- 玩法（悬赏、辩论、预言、接龙、打卡）：发帖页的选项和帖子里的那一块都从 `src/lib/play.ts` 登记，一种玩法一个文件夹 `components/play/<名字>`，只写 `form.tsx` 和 `parts.tsx`。楼中楼也有 `FloorMark` 和 `FloorAction`，只想放在楼层上时用 `floor.nested` 挡掉。点了先变、失败变回去用 `use-view.ts`，一滴水飞到改了的地方用 `drip.ts`。
- 小镇：样式只在 `components/town/art.css` 和 `town.css`。天色看 `<html data-hour>`，由 `[lang]/layout.tsx` 头部的一小段脚本写上。
- 要实时更新的新功能，浏览器这边用 `components/use-live.ts`，服务端用 `src/lib/api/upstream.ts`，不要各自再连一条。
- 几个人在看、有没有人在写：由网站的服务器数（`/post-live`，访客也算），每 8 秒左右报给后端的 `/watching`。后端只收内网来的，所以网站和后端要在同一个内网；前面的代理不能缓冲 `/post-live`。
- 连不上后端时，页面不会把人当成没登录：`getCurrentUser` 两种情况都给 `null`，是“没登录”还是“问不到”看 `cannotTellWho()`。要登录的页面用 `return toLogin("/…")`，不要直接 `redirect("/login")`。
- 后台菜单：在 `src/lib/admin.ts` 加一项，要写上归到哪一组（`group`）。
- 谷歌登录：电脑上开小窗口，原来的页面不动；手机上直接过去，再回到原来那一页。去和回在 `src/app/auth/google`，小窗口办完后用 `BroadcastChannel` 告诉原来的页面（`components/auth/google.tsx`），因为谷歌的页面会切断两个窗口的联系，`window.opener` 不能用。第一次来的人到 `/welcome` 起个名字就行。没打开时按钮不出现。
- 身份和权限：后端的权限很细，网页上合成一件件“能做的事”，对应关系只写在 `src/lib/abilities.ts`。后端加了新权限，就在那里归到一件事里；没归进去的会原样保留，不会因为改别的而丢。
- 操作记录：一种操作对应 `lib/i18n/dictionaries.ts` 里 `log.action` 的一句话，句子里的 `@` 是放对方名字的地方；图标在 `src/app/[lang]/admin/log/page.tsx` 的 `LOOKS`。后端 `AdminActionEnum` 加了新的，这两处和 `lib/api/types.ts` 的 `AdminAction` 都要加。
- 禁言和锁帖：能不能发言先看 `src/lib/permissions.ts`。不能回复时，底部那条换成 `QuietDock`，说清楚原因；写到一半才被禁言的，写的内容留在框里。禁言还剩多久用 `muteText` 或 `muteDetail` 写。
- 社区规则和隐私说明也不换页：`src/components/community/community-here.tsx` 拦下 `/rules` 和 `/privacy` 的链接，就地弹出来，文字从 `/community` 取。加新入口时写普通的 `<a href="/rules">` 就行。整页还留着，给直接打开网址的人和搜索引擎。从点的地方长出来的卡片共用 `.spring-card` 和 `src/lib/source.ts`。
- 就地弹出的卡片都用 `src/components/ui/here-card.tsx`（社区规则、公告）。卡片里的站内链接写 `ReadyLink`，它会顶替卡片那条历史记录，按一次返回就回到原来的页面。
- 公告：后台“公告”里可以搜帖子或贴帖子网址，最多带 5 个，选“先看公告”或“直接打开帖子”。首页和公告卡片里的帖子都画成 `src/components/post/brief-card.tsx`；看不到的帖子（删了、板块隐藏了）自动不显示。选帖子时查的是 `/posts/find`。
- 引用帖子：存的就是一条普通的 Markdown 链接 `[标题](/post/编号)`，规则都在 `src/lib/quotes.ts`。单独占一行的画成卡片，夹在句子里的是一小块字（`components/post/post-quote.tsx`）。编辑框里只显示 `[标题]`，地址藏起来；贴自己网站的帖子网址会自动变成引用。一页里引用到的帖子用 `getQuotes` 一次取完（后端 `GET /api/post/cards`），看不到的显示“看不到了”。搜帖子的列表是 `components/post/post-search.tsx`，编辑框和后台公告共用。
- 编辑框只有一个：`components/editor/markdown-editor.tsx`。楼里的回复用 `compact`，平时只露一行按钮，排版和预览收在“Aa”里；显示时用 `<Markdown small>`。
- 手机键盘：楼里的回复框用 `use-keep-in-view.ts` 停在键盘上面，底部那条用 `use-above-keyboard.ts`。iPhone 上点按钮的那一刻，页面不能因为输入框失去焦点而冒出新东西（比如用 `:focus-within` 控制显示），不然这次点击会被取消。改完要在 iPhone 上带着键盘点一遍。
- 后台和首页用同一套样子：页面标题用 `src/app/[lang]/admin/heading.tsx`，一件东西一张 `.panel`，不要把整张列表画成一大块。写了一半不能丢的表单加 `data-unsaved`，点外面和按 Esc 都不会关。
- 做完一件事要换页时：新建用 `router.replace`，再按返回就回到来的地方，不会停在一张空表单上。
- 换页的动画：每组页面的 `template.tsx` 套一层 `PageFlow`，页内换排序、翻页用 `Swap`。谁长成谁看 `src/components/shell/page-current.tsx`，样子在 `globals.css` 的“换页”一节。等数据的地方用 `<Await>`，450 毫秒内到了就不露出占位。
- 图标：标题前用 `Mark`，什么都没有时用 `Empty`（小动物），板块图标按名字自动配（`src/lib/board-icons.ts`）。
- 小标题一律用 `Heading`，弹窗一律用 `Modal` 或 `ConfirmDialog`（要给 `icon` 和 `tone`），从几个里选一个用 `Choose`，都在 `components/ui/`。不要用浏览器自带的 `<select>`，也不要靠 `required` 弹浏览器自己的提示。弹窗后面那层的颜色只写在 `globals.css` 的 `.veil`。
- 传文件：8 MB 以上的一块一块传（`src/lib/upload.ts` → `/file/pieces` → 后端 `/api/file/pieces`），断网后接着传。能传多大在后台“图片和视频”里改，网站里没有写死的数字：传之前问 `/file/limits`，说不行的那句话都在 `src/components/use-upload-error.tsx`。图片先在浏览器里缩到短边 1600、存成 WebP 0.92，后端再压一次；这个数字是量出来的，改低了反而更大。视频原样传。还没压好时页面隔几秒问一次 `/file/state`，切走就停。
- 连接：图画在 `components/connect/pictures.tsx`，字在 `features/connect.ts`。给人看的三步里不写令牌、密钥、OAuth、MCP 这些词，只有要粘贴的命令里有。按“连上”和“不是我”的请求要带 `site: siteOf(await headers())`。
- 开放接口：`/open/v1`、`/mcp`、`/oauth/*` 和 `/.well-known/oauth-*` 都由网站转给后端。由程序写的东西带 `via`，显示成“由 … 代发”；匿名板块里 `via` 是空的，不能写出名字。
- 终端工具：源码在 `cli/`，没有运行时依赖。`npm run dev` 和 `npm run build` 之前会自动打包，直接用 `npx next dev` 的先跑一次 `npm run build:cli`。文字在 `cli/src/text/words.ts` 和 `cli/src/tui/words.ts`，中英文各一份；别人写的字进屏幕前必须过 `cli/src/tui/engine/clean.ts`。
- 用户写的长文字：不要写 `\s*$`、`[ \t]+\n` 这类会来回试的正则，几千个空格就能让整个网站停几十秒。要么限住个数，要么先用向前看一次判断。
- 正文里单独一行的 B 站、YouTube 网址会变成播放卡片（`src/lib/video-links.ts`），点了才去连对方网站。
- 投票：写的时候在 `components/editor/poll-editor.tsx`，看和投在 `components/post/poll-box.tsx`，规则在 `src/lib/poll.ts`。没登录时点选项，登录完会直接投上：选了哪几个放在链接的 `data-detail` 里（`src/lib/intent.ts`）。
- @人和 #话题：`components/editor/suggest.tsx`，两个共用一份列表。@ 人时先选中第一个，回车就是选它；# 话题不先选，回车照常换行，因为话题可以自己起名字。用拼音打字时也要能列出人名，点人时要先让输入法收尾；iPhone 的 Safari 里，只有拦 `mousedown` 光标才不会丢。改完要在 iPhone 上用拼音键盘试一遍。
- 什么算话题：`src/lib/topics.ts`，和后端的 `Topics.java` 是同一套规则，改一边就要改另一边。`#` 后面接文字，遇到空格或标点就结束；标题、纯数字、颜色值、代码和网址里的不算。帖子、回复、标题和列表里的话题都能点，去的是搜索页（`/search?q=#话题`）。
- 在服务器上取数据要限时的，用 `src/lib/api/time-limit.ts`，不要用 `AbortSignal.timeout` 和 `AbortSignal.any`：Node 会一直抓着用过它们的那次访问，内存只涨不落。`src/instrumentation.ts` 管的是同一件事的另一半，不要删。
- 限次数：规则都在后端的 `LimitRules.java`。没登录时按访客的网络地址算，所以登录、验证码、搜索这类接口要带上 `visitor: await getVisitor()`，漏了的话所有访客会被当成同一个人。网站前面的代理要写 `X-Forwarded-For`（nginx 用 `proxy_set_header X-Forwarded-For $remote_addr;`）。超了会收到错误码 `70036`、要等的秒数，以及是不是一天的次数用完了（`day`），用 `errorText(t, code, detail)` 就会显示出来。
- 社区规则和隐私说明：自带的文字在 `src/lib/community.ts`，后台“社区”里改过就用改过的。限制发言次数和屏蔽词也在那一页。
- 手机和电脑推送：`public/sw.js` 收，`components/inbox/push.tsx` 开关。只有 HTTPS（或 localhost）能用；iPhone 要先把网站添加到主屏幕。钥匙由后端自己生成。
- 文案：共用的在 `src/lib/i18n/dictionaries.ts`，新功能的写在 `src/lib/i18n/features/<功能>.ts`，用 `words(中文, 英文)`。两边少一句就编译不过。后端错误码的话在 `features/codes.ts`。
- 颜色和字体在 `src/app/globals.css`，浅色和深色共用一套变量名。
- 形状都是不规则的，不要写正圆（`rounded-full`）和四角一样的圆角。卡片用 `.panel` 或 `.pool`，头像和图标底用 `.pebble`（加 `data-shape` 换一种），标签和按钮用 `rounded-drop`，长条用 `rounded-stream`，图片用 `.picture`。卡片和鹅卵石的曲线由 `scripts/shapes.mjs` 生成到 `src/app/shapes.css`：改脚本里的数字，再跑 `node scripts/shapes.mjs`，不要直接改生成的文件。
- 输入框里能左右滑的一排加 `.strip`，两头会淡出，不会压到弯边。

</details>

---

<p align="center"><sub>业务逻辑、数据库和权限在 <a href="https://github.com/Gabri177/gforo-backend">gforo-backend</a>。以前的 Vue 版已经停用，代码留在<a href="https://github.com/Gabri177/gforo-frontend/tree/4fb1a07">历史版本</a>里。<br>Data and business logic live in <a href="https://github.com/Gabri177/gforo-backend">gforo-backend</a>. The retired Vue version is kept in the <a href="https://github.com/Gabri177/gforo-frontend/tree/4fb1a07">history</a>.</sub></p>

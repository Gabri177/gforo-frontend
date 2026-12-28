<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/cover-dark.webp"><img src="docs/cover.webp" width="100%" alt="Gforo：一层一层，把话聊开 | A friendly forum, built floor by floor"></picture></p>

<p align="center">
  Gforo 论坛的网站，用 Next.js、React、TypeScript 和 Tailwind 写成。<br>
  The Gforo forum site, built with Next.js, React, TypeScript and Tailwind.
</p>

<p align="center">
  <a href="#tour">看看样子 Tour</a> ·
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

还有：搜帖子、回复和话题，收藏，分享，个人主页，新帖实时提醒，按最新、最热或只看关注的人。<br>
Also: search in posts, replies and topics, favourites, sharing, profiles, live notice of new posts, and feeds by newest, most liked or people you follow.

## 🧱 想要的板块，大家一起盖 | Build a new board together

发帖、回复、被赞都能攒砖。喜欢谁的内容就送几块，想要新板块就一起添砖，凑满 200 块自动建好。<br>
Posting, replying and being liked earn bricks. Tip the people you enjoy, or pool bricks for a new board: at 200 it opens by itself.

<p align="center"><img src="docs/demo-bricks.webp" width="100%" alt="给露营板块添砖，凑满后自动建好 | Adding bricks to the camping board until it opens"></p>

## 🌗 白天黑夜，电脑手机 | Day or night, desk or pocket

浅色和深色、中文和英文，跟着你的设备走，也可以自己选。<br>
Light and dark, Chinese and English. It follows your device, or you choose.

<p align="center"><img src="docs/themes.webp" width="100%" alt="同一个页面，左边浅色，右边深色 | One page, light on the left and dark on the right"></p>
<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/phones-dark.webp"><img src="docs/phones.webp" width="100%" alt="手机上的首页、板块、帖子、投票和个人主页 | Home, boards, a post, a poll and a profile on a phone"></picture></p>

## 🎨 48 个头像，28 枚徽章 | 48 avatars, 28 badges

都是自己画的，不用素材库。称号用哪枚、怎么动，都在后台选，也能传自己的图。<br>
All drawn for Gforo, no stock art. Admins pick each title's badge and motion, or upload their own.

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/artwork-dark.webp"><img src="docs/artwork.webp" width="100%" alt="全部头像和徽章 | Every avatar and badge"></picture></p>

## 🛠 管理后台 | Admin

板块、公告、举报、最新回复、用户、身份和权限、砖、称号、群发通知、发言限制、屏蔽词、发件邮箱和谷歌登录都在网页上改，保存就生效。<br>
Boards, announcements, reports, latest replies, users, roles, bricks, titles, broadcasts, limits, blocked words, outgoing mail and Google sign-in, all changed on the page and live at once.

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

正式环境用 `npm run build` 再 `npm start`，带上同样的环境变量，前面要有 HTTPS，不然推送用不了。构建时不需要后端在线。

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
| `SITE_URL` | `http://localhost:3000` | 网站正式网址，用在分享卡片和 canonical 链接里 |

发邮件的账号和谷歌登录都不在这里配，用站长账号登录后到 `/admin/settings/mail` 和 `/admin/settings/google` 设置。

谷歌登录的回调地址是 `网站网址/auth/google/callback`，网站按请求里的 `X-Forwarded-Host`（没有就用 `Host`）和 `X-Forwarded-Proto` 拼出来。前面的代理要带上这两样，不然和谷歌那边登记的对不上；后台页面上显示的就是拼好的地址，可以直接核对。

激活邮件里的链接由后端拼成 `<frontend.url>/register/<邮箱>/<验证码>`，默认指向旧前端的 `http://localhost:5173`。换成这个前端时，给后端设置环境变量 `FRONTEND_URL`，值和 `SITE_URL` 相同。

邮件的样子在后端 `EmailBuilder.java`，中文还是英文看请求里的 `Accept-Language`，网站会带上访客正在用的语言（`getVisitorLang`）。

## 🔬 检查 | Checks

```bash
npx next typegen   # 刚下载时先跑一次，不然下一步会报错 | needed once on a fresh clone
npx tsc --noEmit
npm run lint
npm run build
```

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
- 谷歌登录：电脑上开小窗口，原来的页面不动；手机上直接过去，再回到原来那一页。去和回在 `src/app/auth/google`，小窗口办完后用 `BroadcastChannel` 告诉原来的页面（`components/auth/google.tsx`），因为谷歌的页面会切断两个窗口的联系，`window.opener` 不能用。第一次来的人到 `/welcome` 起个名字就行。没打开时按钮不出现。
- 身份和权限：后端的权限很细，网页上合成一件件“能做的事”，对应关系只写在 `src/lib/abilities.ts`。后端加了新权限，就在那里归到一件事里；没归进去的会原样保留，不会因为改别的而丢。
- 社区规则和隐私说明也不换页：`src/components/community/community-here.tsx` 拦下 `/rules` 和 `/privacy` 的链接，就地弹出来，文字从 `/community` 取。加新入口时写普通的 `<a href="/rules">` 就行。整页还留着，给直接打开网址的人和搜索引擎。从点的地方长出来的卡片共用 `.spring-card` 和 `src/lib/source.ts`。
- 就地弹出的卡片都用 `src/components/ui/here-card.tsx`（社区规则、公告）。卡片里的站内链接写 `ReadyLink`，它会顶替卡片那条历史记录，按一次返回就回到原来的页面。
- 公告：后台“公告”里可以搜帖子或贴帖子网址，最多带 5 个，选“先看公告”或“直接打开帖子”。首页和公告卡片里的帖子都画成 `src/components/post/brief-card.tsx`；看不到的帖子（删了、板块隐藏了）自动不显示。选帖子时查的是 `/posts/find`。
- 引用帖子：存的就是一条普通的 Markdown 链接 `[标题](/post/编号)`，规则都在 `src/lib/quotes.ts`。单独占一行的画成卡片，夹在句子里的是一小块字（`components/post/post-quote.tsx`）。编辑框里只显示 `[标题]`，地址藏起来；贴自己网站的帖子网址会自动变成引用。一页里引用到的帖子用 `getQuotes` 一次取完（后端 `GET /api/post/cards`），看不到的显示“看不到了”。搜帖子的列表是 `components/post/post-search.tsx`，编辑框和后台公告共用。
- 编辑框只有一个：`components/editor/markdown-editor.tsx`。楼里的回复用 `compact`，平时只露一行按钮，排版和预览收在“Aa”里；显示时用 `<Markdown small>`。
- 手机键盘：楼里的回复框用 `use-keep-in-view.ts` 停在键盘上面，底部那条用 `use-above-keyboard.ts`。iPhone 上点按钮的那一刻，页面不能因为输入框失去焦点而冒出新东西（比如用 `:focus-within` 控制显示），不然这次点击会被取消。改完要在 iPhone 上带着键盘点一遍。
- 后台和首页用同一套样子：页面标题用 `src/app/[lang]/admin/heading.tsx`，一件东西一张 `.panel`，不要把整张列表画成一大块。写了一半不能丢的表单加 `data-unsaved`，点外面和按 Esc 都不会关。
- 换页的动画：每组页面的 `template.tsx` 套一层 `PageFlow`，页内换排序、翻页用 `Swap`。谁长成谁看 `src/components/shell/page-current.tsx`，样子在 `globals.css` 的“换页”一节。等数据的地方用 `<Await>`，450 毫秒内到了就不露出占位。
- 图标：标题前用 `Mark`，什么都没有时用 `Empty`（小动物），板块图标按名字自动配（`src/lib/board-icons.ts`）。
- 小标题一律用 `Heading`，弹窗一律用 `Modal` 或 `ConfirmDialog`（要给 `icon` 和 `tone`），从几个里选一个用 `Choose`，都在 `components/ui/`。不要用浏览器自带的 `<select>`，也不要靠 `required` 弹浏览器自己的提示。弹窗后面那层的颜色只写在 `globals.css` 的 `.veil`。
- 传文件：8 MB 以上的一块一块传（`src/lib/upload.ts` → `/file/pieces` → 后端 `/api/file/pieces`），断网后接着传。单个文件能传多大看称号的 `file_mb`（后台“称号”里改），后端 `gforo.files` 里的 `start-file-mb` 是起步，`max-file-mb` 是封顶，总空间是它的 `quota-times` 倍。改封顶时，`src/lib/titles.ts` 里的 `MAX.fileMb` 也要改。
- 正文里单独一行的 B 站、YouTube 网址会变成播放卡片（`src/lib/video-links.ts`），点了才去连对方网站。
- 投票：写的时候在 `components/editor/poll-editor.tsx`，看和投在 `components/post/poll-box.tsx`，规则在 `src/lib/poll.ts`。没登录时点选项，登录完会直接投上：选了哪几个放在链接的 `data-detail` 里（`src/lib/intent.ts`）。
- @人和 #话题：`components/editor/suggest.tsx`，两个共用一份列表。@ 人时先选中第一个，回车就是选它；# 话题不先选，回车照常换行，因为话题可以自己起名字。用拼音打字时也要能列出人名，点人时要先让输入法收尾；iPhone 的 Safari 里，只有拦 `mousedown` 光标才不会丢。改完要在 iPhone 上用拼音键盘试一遍。
- 什么算话题：`src/lib/topics.ts`，和后端的 `Topics.java` 是同一套规则，改一边就要改另一边。`#` 后面接文字，遇到空格或标点就结束；标题、纯数字、颜色值、代码和网址里的不算。帖子、回复、标题和列表里的话题都能点，去的是搜索页（`/search?q=#话题`）。
- 限次数：规则都在后端的 `LimitRules.java`。没登录时按访客的网络地址算，所以登录、验证码、搜索这类接口要带上 `visitor: await getVisitor()`，漏了的话所有访客会被当成同一个人。网站前面的代理要写 `X-Forwarded-For`（nginx 用 `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`）。超了会收到错误码 `70036`、要等的秒数，以及是不是一天的次数用完了（`day`），用 `errorText(t, code, detail)` 就会显示出来。
- 社区规则和隐私说明：自带的文字在 `src/lib/community.ts`，后台“社区”里改过就用改过的。限制发言次数和屏蔽词也在那一页。
- 手机和电脑推送：`public/sw.js` 收，`components/inbox/push.tsx` 开关。只有 HTTPS（或 localhost）能用；iPhone 要先把网站添加到主屏幕。钥匙由后端自己生成。
- 文案都在 `src/lib/i18n/dictionaries.ts`，中英文键名一致，漏写会报类型错误。
- 颜色和字体在 `src/app/globals.css`，浅色和深色共用一套变量名。
- 形状都是不规则的，不要写正圆（`rounded-full`）和四角一样的圆角。卡片用 `.panel` 或 `.pool`，头像和图标底用 `.pebble`（加 `data-shape` 换一种），标签和按钮用 `rounded-drop`，长条用 `rounded-stream`，图片用 `.picture`。卡片和鹅卵石的曲线由 `scripts/shapes.mjs` 生成到 `src/app/shapes.css`：改脚本里的数字，再跑 `node scripts/shapes.mjs`，不要直接改生成的文件。
- 输入框里能左右滑的一排加 `.strip`，两头会淡出，不会压到弯边。

</details>

---

<p align="center"><sub>业务逻辑、数据库和权限在 <a href="https://github.com/Gabri177/gforo-backend">gforo-backend</a>。以前的 Vue 版已经停用，代码留在<a href="https://github.com/Gabri177/gforo-frontend/tree/4fb1a07">历史版本</a>里。<br>Data and business logic live in <a href="https://github.com/Gabri177/gforo-backend">gforo-backend</a>. The retired Vue version is kept in the <a href="https://github.com/Gabri177/gforo-frontend/tree/4fb1a07">history</a>.</sub></p>

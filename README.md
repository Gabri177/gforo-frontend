# Gforo 网站 | Gforo site

Gforo 论坛的新前端，在 `gforo-next` 分支，用来替代 [`main` 分支](https://github.com/Gabri177/gforo-frontend/tree/main)上旧的 Vue 版。用 Next.js、React、TypeScript 和 Tailwind 写成。业务逻辑、数据库和权限都在 [gforo-backend](https://github.com/Gabri177/gforo-backend/tree/gforo-next)，这里只负责取数据、渲染页面和转发登录后的请求。

The Gforo forum site, built with Next.js, React, TypeScript and Tailwind. This is the `gforo-next` branch; it replaces the old Vue site on [`main`](https://github.com/Gabri177/gforo-frontend/tree/main). It fetches data, renders pages and forwards signed-in requests; everything else is in [gforo-backend](https://github.com/Gabri177/gforo-backend/tree/gforo-next).

![帖子和投票](docs/desktop-post.jpg)

<details>
<summary>更多截图 | More screenshots</summary>

![板块](docs/desktop-boards.jpg)
![手机](docs/phone.jpg)

</details>

## 功能 | Features

| 中文 | English |
|---|---|
| **看帖**：首页、板块、最新和最热、搜索、#话题，新帖实时提醒 | **Reading**: home, boards, latest and popular, search, topics, live notice of new posts |
| **发帖和回复**：Markdown、图片、视频、附件、投票、@人、引用帖子，写了一半会留着 | **Writing**: Markdown, pictures, video, files, polls, mentions, quoted posts, saved drafts |
| **账号**：注册、登录、找回密码、个人主页、收藏、设置；登录不用离开当前页面 | **Account**: sign-up, sign-in without leaving the page, password reset, profile, favourites, settings |
| **来往**：私信、关注、拉黑、通知、网页推送、砖和称号 | **People**: messages, following, blocking, notifications, web push, bricks and titles |
| **后台**：板块、公告、举报、用户、砖、称号、群发通知、社区设置、发件邮箱 | **Admin**: boards, announcements, reports, users, bricks, titles, broadcasts, community settings, outgoing mail |
| **外观**：中英文、浅色和深色、手机和电脑 | **Look**: Chinese and English, light and dark, phone and desktop |

## 运行 | Getting started

需要 Node 20.9 以上。后端先启动，步骤在后端的 README 里，默认地址是 `http://localhost/api`。
Needs Node 20.9 or later, with the backend already running at `http://localhost/api`.

```bash
git clone -b gforo-next https://github.com/Gabri177/gforo-frontend.git
cd gforo-frontend
npm install
GFORO_WS_BASE=ws://localhost/ws npm run dev
```

然后打开 | Then open <http://localhost:3000>。

`GFORO_WS_BASE` 是私信用的：后端用它自带的 `docker compose` 启动时，私信走 nginx 的 `/ws`，要这样写；直接在本机跑后端时不用写。

正式环境用 `npm run build` 再 `npm start`，带上同样的环境变量，前面要有 HTTPS，不然推送用不了。构建时不需要后端在线。

## 目录 | Code layout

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

## 设置 | Settings

都有默认值，按需要改。

| 环境变量 | 默认值 | 用途 |
|---|---|---|
| `GFORO_API_BASE` | `http://localhost/api` | Next 服务端访问 Java 后端的地址，浏览器看不到 |
| `GFORO_WS_BASE` | `GFORO_API_BASE` 的主机加端口 8081，如 `ws://localhost:8081`。经过 nginx 时写 `ws://localhost/ws` | Next 服务端替用户发私信时连的后端端口，浏览器不直接连 |
| `SITE_URL` | `http://localhost:3000` | 网站正式网址，用在分享卡片和 canonical 链接里 |

发邮件的账号不在这里配，用超级管理员登录后到 `/admin/settings/mail` 设置。

激活邮件里的链接由后端拼成 `<frontend.url>/register/<邮箱>/<验证码>`，默认指向旧前端的 `http://localhost:5173`。换成这个前端时，给后端设置环境变量 `FRONTEND_URL`，值和 `SITE_URL` 相同。

邮件的样子在后端 `EmailBuilder.java`，中文还是英文看请求里的 `Accept-Language`，网站会带上访客正在用的语言（`getVisitorLang`）。

## 检查 | Checks

```bash
npx next typegen   # 刚下载时先跑一次，不然下一步会报错 | needed once on a fresh clone
npx tsc --noEmit
npm run lint
npm run build
```

## 几个约定

- 登录状态放在 httpOnly cookie 里，浏览器脚本读不到。`src/proxy.ts` 会在快过期时自动续期。
- 网址不带语言。`src/proxy.ts` 按 cookie 或浏览器语言，在内部改写到 `/zh` 或 `/en`。
- 新帖推送用 SSE：后端 `/api/post/stream` → `src/lib/api/live.ts`（整个 Next 进程只连一条）→ 浏览器连 `/live`。前面有 nginx 时，这两个地址都不能开缓冲（响应里已经带 `X-Accel-Buffering: no`），读超时要大于 30 秒。正式环境最好开 HTTP/2，不然一个浏览器对同一个网站只能同时开 6 条连接。
- 通知和私信的未读数也是推的：后端 `/api/notification/stream`（要登录，只说“有变化”，不带内容）→ `/unread/live` 原样转给浏览器 → `use-live-notices.ts` 去查一次 `/unread`。同一个浏览器开几页都只连一条，用 Web Locks 排队，再用 BroadcastChannel 告诉别的页。推不过来时，每分钟查一次。
- 谁会收到提醒：被回复的、被 @ 的、被引用的帖子的作者、收藏了帖子的，同一条内容每人只收一次；@ 和引用一共最多 10 个人。编辑时只提醒新加上的。规则在后端 `ReplyNotifier`。
- 登录不换页：`src/components/auth/login-here.tsx` 在外面统一拦下要登录的链接，卡片从点的地方长出来，登录完接着做刚才的事。去 `/new`、`/user/…` 这类页面的自动生效；直接去登录页的加 `data-ask`（写给谁看的那句话）和 `data-intent`（登录后接着做什么）。操作失败时用 `useActionError()(result, retry)`，登录过期会原地登录再重试。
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

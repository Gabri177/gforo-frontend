import { Heart, MessageCircle, PencilLine } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BoardChip } from "@/components/board/board-chip";
import { AuthorLink } from "@/components/ui/author-link";
import { Avatar } from "@/components/ui/avatar";
import { buttonStyles } from "@/components/ui/button";
import { Flow } from "@/components/ui/flow";
import { Swap } from "@/components/ui/page-flow";
import { ReadyLink } from "@/components/ui/ready-link";
import { getBoards, PAGE_SIZE, requestTime } from "@/lib/api/queries";
import { videoIn } from "@/lib/files";
import { displayName, isFeatured, isPinned, type PostPage, type PostSummary } from "@/lib/api/types";
import { dictionaries, type Dictionary, type Lang } from "@/lib/i18n/dictionaries";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { cn, floorCount, imagesIn, timeAgo, toPlainText } from "@/lib/utils";
import { LiveList, type Live } from "./live-list";
import { Empty } from "@/components/ui/empty";
import type { Icon } from "@/components/ui/mark";
import { Pagination } from "./pagination";
import { VideoPlayer } from "./video-player";
import { Thumbnails } from "./thumbnails";

export function PostBadges({ type, t }: { type: number | null; t: Dictionary }) {
  const badge = "shrink-0 rounded-drop px-2 py-0.5 text-xs font-semibold";
  return (
    <>
      {isPinned(type) && <span className={cn(badge, "bg-ink/8 text-ink")}>{t.feed.pinned}</span>}
      {isFeatured(type) && <span className={cn(badge, "tint-signal")}>{t.feed.featured}</span>}
    </>
  );
}

type CardOptions = { showBoard?: boolean; heading?: "h2" | "h3" };

/** 每个帖子一张卡片。首页的“再看一些”也从这里取：带上 id 方便去重，语言要传进来，因为 Server Action 里读不到。 */
export async function postCards(posts: PostSummary[], lang: Lang, { showBoard = false, heading = "h2" }: CardOptions = {}) {
  const [now, boards] = await Promise.all([requestTime(), showBoard ? getBoards() : []]);
  const t = dictionaries[lang];
  const names = new Map(boards.map((board) => [board.id, board.name]));
  return posts.map((entry) => {
    const { id, boardId } = entry.discussPosts;
    return { id, card: <PostCard key={id} entry={entry} boardName={names.get(boardId)} heading={heading} t={t} lang={lang} now={now} /> };
  });
}

export const feedStyles = "space-y-3";

/** live：按时间排的第一页填上，有人发新帖时会提示。 */
export async function PostList({ posts, empty, live, ...options }: { posts: PostSummary[]; empty: { text?: string; href: string | null }; live?: Live } & CardOptions) {
  const t = await getDictionary();
  const items = await postCards(posts, await getLang(), options);
  if (posts.length && !live) return <ol className={feedStyles}>{items.map(({ card }) => card)}</ol>;
  const nothing = (
    <Empty pet="asleep" icon={PencilLine} action={empty.href && <Link href={empty.href} className={buttonStyles({ variant: "signal" })}>{t.feed.emptyAction}</Link>}>{empty.text ?? t.feed.empty}</Empty>
  );
  return live ? <LiveList live={live} items={items} className={feedStyles} empty={nothing} /> : nothing;
}

type FeedProps = { data: PostPage; page: number; href: (page: number) => string; empty: { text?: string; href: string | null }; live?: Live } & CardOptions;

/** 一页帖子加分页。页码超出范围（帖子删少了、旧链接）时跳到最后一页。 */
export async function Feed({ data, page, href, live, ...list }: FeedProps) {
  const t = await getDictionary();
  const last = Math.ceil(data.totalRows / PAGE_SIZE);
  if (last > 0 && page > last) redirect(href(last));
  return (
    <>
      <Swap key={href(page)}><PostList posts={data.discussPosts ?? []} live={live && (page > 1 ? { ...live, firstPage: href(1) } : live)} {...list} /></Swap>
      <Pagination page={page} last={last} href={href} t={t} />
    </>
  );
}

type CardProps = { entry: PostSummary; boardName?: string; heading: "h2" | "h3"; t: Dictionary; lang: Lang; now: number };

function PostCard({ entry, boardName, heading: Heading, t, lang, now }: CardProps) {
  const { discussPosts: post, user, likeCount, commentCount } = entry;
  const video = videoIn(post.content);
  // 视频已经放出来了，文字里就不用再写一遍文件名
  const excerpt = toPlainText(video ? post.content.replace(video.markdown, "") : post.content, 220);
  const name = displayName(user, t.thread.deletedUser);
  const images = imagesIn(post.content);
  return (
    <li className="panel relative p-4 transition-shadow hover:shadow-lift sm:p-5">
      <div className="flex items-center gap-3">
        <Avatar src={user?.headerUrl} name={name} className="size-10" />
        <div className="min-w-0 flex-1 leading-tight">
          <p className="flex"><AuthorLink user={user} name={name} className="font-semibold" /></p>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1"><time dateTime={post.createTime} className="text-[13px] text-muted">{timeAgo(post.createTime, lang, now)}</time><PostBadges type={post.type} t={t} /></div>
        </div>
        {boardName && <BoardChip id={post.boardId} name={boardName} className="max-w-[45%] shrink-0" />}
      </div>
      <Heading className="mt-3 text-lg leading-snug font-bold wrap-anywhere">
        <ReadyLink likely href={`/post/${post.id}`} className="cover after:absolute after:inset-0 after:rounded-panel">{post.title}</ReadyLink>
      </Heading>
      {excerpt && <p className="mt-1 line-clamp-3 leading-relaxed text-ink/75 wrap-anywhere">{excerpt}</p>}
      {video ? <VideoPlayer compact href={video.href} name={video.name} /> : images.length > 0 && <Thumbnails images={images} />}
      <p className="mt-3 flex items-center gap-5 text-sm font-medium text-muted tabular-nums">
        <span className="flex items-center gap-1.5"><MessageCircle className="size-[18px]" aria-hidden />{floorCount(commentCount, lang)}<span className="sr-only"> {t.feed.replies}</span></span>
        <span className="flex items-center gap-1.5"><Heart className="size-[18px]" aria-hidden />{floorCount(likeCount, lang)}<span className="sr-only"> {t.feed.likes}</span></span>
      </p>
    </li>
  );
}

export function FeedSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className={feedStyles} aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="panel loading space-y-3 p-5">
          <div className="flex items-center gap-3"><div className="size-10 pebble bg-raised" /><div className="h-4 w-32 rounded-drop bg-raised" /></div>
          <div className="h-5 w-3/5 rounded-drop bg-raised" /><div className="h-4 w-full rounded-drop bg-raised" />
        </div>
      ))}
    </div>
  );
}

export function SortTabs({ items }: { items: { href: string; label: string; active: boolean; icon?: Icon }[] }) {
  return (
    <Flow id="sort" className="flex gap-1">
      {items.map(({ icon: Icon, ...item }) => (
        <ReadyLink key={item.href} href={item.href} scroll={false} aria-current={item.active ? "true" : undefined}
          className="group flex h-10 items-center gap-1.5 rounded-drop px-3.5 font-semibold text-muted transition-colors hover:bg-surface/70 hover:text-ink aria-[current=true]:bg-surface aria-[current=true]:text-ink">
          {Icon && <Icon className="size-[18px] shrink-0 group-aria-[current=true]:text-award" aria-hidden />}{item.label}
        </ReadyLink>
      ))}
    </Flow>
  );
}

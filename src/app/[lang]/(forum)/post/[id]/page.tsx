import { ArrowDownUp, MessagesSquare, UserRoundPen } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Heading } from "@/components/ui/heading";
import { BoardTags } from "@/components/board/board-tags";
import { BoardChip } from "@/components/board/board-chip";
import { PeopleProvider } from "@/components/editor/suggest";
import { playParts } from "@/components/play/parts";
import { Danmaku, DanmakuSwitch } from "@/components/post/extras/danmaku";
import { Presence } from "@/components/post/extras/presence";
import { Summary } from "@/components/post/extras/summary";
import { Treasure } from "@/components/post/extras/treasure";
import { Elevator } from "@/components/post/elevator";
import { FavoriteButton } from "@/components/post/favorite-button";
import { FeedSkeleton, PostBadges } from "@/components/post/feed";
import { Floor, type FloorContextProps } from "@/components/post/floor";
import { LikeButton } from "@/components/post/like-button";
import { Pagination } from "@/components/post/pagination";
import { GuestDock, QuietDock, ReplyDock } from "@/components/post/reply-dock";
import { SeenPost } from "@/components/post/seen-post";
import { ResumeReading } from "@/components/post/resume-reading";
import { ShareButton } from "@/components/post/share-button";
import { CardThreadProvider } from "@/components/post/share-card";
import { TopicText } from "@/components/post/topic-text";
import { BackButton } from "@/components/shell/back-button";
import { Columns } from "@/components/shell/columns";
import { Await } from "@/components/ui/await";
import { Swap } from "@/components/ui/page-flow";
import { getQuotes } from "@/lib/api/briefs";
import { getTips } from "@/lib/api/bricks";
import { getBlockedIds, getBoards, getCurrentUser, getReactions, getSummary, getThread, locateReply, requestTime } from "@/lib/api/queries";
import { displayName, knownId, ownerId, type Author } from "@/lib/api/types";
import { isClosed } from "@/lib/boards";
import { firstPicture } from "@/lib/files";
import { FLOORS_PER_PAGE, floorHref, threadHref, type Building } from "@/lib/floors";
import { muteText } from "@/lib/i18n/dictionaries";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { can, ownership } from "@/lib/permissions";
import { cardContent } from "@/lib/share-card";
import { siteOrigin } from "@/lib/site";
import { cn, timeUntil, pageNumber, toPlainText, withNext, timeAgo } from "@/lib/utils";
import { readingWords } from "@/lib/i18n/features/reading";
import { Empty } from "@/components/ui/empty";

type Props = PageProps<"/[lang]/post/[id]">;

async function loadThread({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!/^[1-9]\d{0,17}$/.test(id)) return null;
  const page = pageNumber(query.page);
  const ascending = query.order !== "desc";
  const onlyAuthor = query.author === "1";
  const thread = await getThread(Number(id), page, ascending, onlyAuthor);
  return thread && { thread, page, ascending, onlyAuthor };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const loaded = await loadThread(props);
  if (!loaded) return {};
  const { originalPost: post } = loaded.thread;
  const title = post.title ?? "";
  const description = toPlainText(post.content);
  const canonical = `/post/${post.id}${loaded.page > 1 ? `?page=${loaded.page}` : ""}`;
  return { title, description, alternates: { canonical }, openGraph: { title, description, type: "article", url: canonical, publishedTime: post.createTime, images: [firstPicture(post.content) ?? "/og.png"] } };
}

export default function PostPage(props: Props) {
  return (
    <Await fallback={<Columns><ThreadSkeleton /></Columns>}>
      <ThreadView {...props} />
    </Await>
  );
}

async function ThreadView(props: Props) {
  const [loaded, user, t, lang, now] = await Promise.all([loadThread(props), getCurrentUser(), getDictionary(), getLang(), requestTime()]);
  if (!loaded) notFound();
  const { thread, page, ascending, onlyAuthor } = loaded;
  const { originalPost: post, totalRows: total } = thread;
  const last = Math.max(1, Math.ceil(total / FLOORS_PER_PAGE));
  const building: Building = { postId: post.id, total, ascending, onlyAuthor };
  const whole: Building = { postId: post.id, total, ascending };
  const w = readingWords[lang];
  const query = await props.searchParams;
  // 分享出去的某一条回复。前面的楼可能删过、又盖了新的，所以每次现找它在哪一层
  const [reply] = [query.reply].flat();
  if (reply) redirect(/^[1-9]\d{0,15}$/.test(reply) ? await locateReply(Number(reply), post.id) : `/post/${post.id}`);
  // 脚本还没加载完时，“去第几层”会变成普通的表单提交
  const wanted = Number.parseInt([query.floor].flat()[0] ?? "", 10);
  if (wanted >= 0) redirect(floorHref(building, Math.min(wanted, total)));
  // 最后一页的回复删光了，或者链接太旧，就去现在的最后一页
  if (page > last) redirect(threadHref(building, last));

  const written = [...(page === 1 ? [post] : []), ...(thread.replies ?? [])].flatMap((floor) => [floor.content, ...(floor.replies ?? []).map(({ content }) => content)]);
  const [boards, tips, reactions, blocked, quotes, summary, origin] = await Promise.all([getBoards(), getTips(post.id), getReactions(post.id), getBlockedIds(), getQuotes(written, t), page === 1 && !onlyAuthor ? getSummary(post.id) : null, siteOrigin()]);
  const board = boards.find((item) => item.id === post.boardId);
  const href = (n: number) => threadHref(building, n);
  const offset = (page - 1) * FLOORS_PER_PAGE;
  const floors = (thread.replies ?? []).map((floor, index) => ({ floor, number: floor.number ?? (ascending ? offset + index + 1 : total - offset - index) }));
  const stops = [...(page === 1 ? [0] : []), ...floors.map(({ number }) => number)];
  const step = ascending ? 1 : -1;
  const before = page > 1 && floors.length ? floors[0].number - step : null;
  const after = page < last && floors.length ? floors[floors.length - 1].number + step : null;
  // 翻页按钮上写楼层范围，比页码更好找
  const range = (n: number) => {
    if (onlyAuthor) return String(n);
    const from = (n - 1) * FLOORS_PER_PAGE + 1;
    const to = Math.min(n * FLOORS_PER_PAGE, total);
    const [a, b] = ascending ? [from, to] : [total - from + 1, total - to + 1];
    return a === b ? `${a}F` : `${a}–${b}F`;
  };
  // 能锁这个帖子的人自己还可以回复，方便说明为什么锁
  const locked = post.locked === true && !ownership(user, "post", ownerId(post.author, user), post.boardId).canLock;
  const over = isClosed(board, now);
  const closed = over ? t.boards.sealed : locked ? t.thread.locked : user?.mute ? muteText(t, user.mute, now) : null;
  const context: FloorContextProps = {
    t, lang, now, user, guestPage: user ? null : href(page),
    postId: post.id, postAuthor: post.author, boardId: post.boardId, play: post.play ?? null, closed: closed !== null, tips, reactions, blocked, quotes, origin,
  };
  /** 一共说了多少句，楼里的回复只数得到这一页的 */
  const said = total + (thread.replies ?? []).reduce((sum, { replies }) => sum + (replies?.length ?? 0), 0);
  // 打 @ 时先列出这一页里说过话的人，回得多的在前
  const speakers = new Map<number, Pick<Author, "id" | "username" | "nickname" | "headerUrl">>();
  for (const { author, replies } of [post, ...(thread.replies ?? [])]) for (const person of [author, ...(replies ?? []).map((item) => item.author)]) {
    const id = knownId(person);
    if (person && id !== null && id !== user?.id && !blocked.has(id)) speakers.set(id, { id, username: person.username, nickname: person.nickname, headerUrl: person.headerUrl });
  }

  const { DockHint } = playParts(post.play);
  const elevator = (place: "aside" | "dock") => !onlyAuthor && total > 1 && stops.length > 0 && <Elevator place={place} building={building} stops={stops} before={before} after={after} />;
  const tools = (
    <>
      <LikeButton kind="post" id={post.id} liked={post.isLike} count={post.likeCount} loginHref={context.guestPage && withNext("/login", context.guestPage)} allowed={can(user, "like:post")} />
      <FavoriteButton id={post.id} favorite={!!post.favorite} onlyAuthor={!!post.onlyAuthor} own={user !== null && ownerId(post.author, user) === user.id} loginHref={context.guestPage && withNext("/login", context.guestPage)} />
      {elevator("dock")}
    </>
  );

  return (
    <><SeenPost id={post.id} />
    <PeopleProvider people={[...speakers.values()].slice(0, 12)}>
    <CardThreadProvider title={post.title ?? ""} board={board ? { id: board.id, name: board.name } : null}>
    <Columns aside={elevator("aside")}>
      <article className="hero panel">
        {page === 1 && <Danmaku postId={post.id} total={said} blocked={[...blocked]} me={user?.id ?? null} />}
        <header className="px-4 pt-4 sm:px-6 sm:pt-5">
          <div className="flex min-h-9 flex-wrap items-center gap-2">
            <BackButton className="-ml-2 max-md:hidden" />
            {board && <BoardChip id={board.id} name={board.name} />}
            {board && <BoardTags anonymous={board.anonymous === true} ends={!over && board.closeTime ? timeUntil(board.closeTime, lang, now) : null} closed={over} />}
            <PostBadges type={post.type} locked={post.locked} t={t} />
            <div className="-mr-2 ml-auto flex flex-wrap items-center justify-end gap-1">
              {page === 1 && ascending && !onlyAuthor && <ResumeReading building={building} />}
              {page === 1 && <DanmakuSwitch total={said} />}
              <ShareButton path={`/post/${post.id}`} title={post.title ?? ""} card={cardContent(post, `/post/${post.id}`, t)} />
            </div>
          </div>
          <h1 className="mt-3 text-[1.6rem] leading-snug font-bold tracking-tight wrap-anywhere text-balance sm:text-[1.9rem]"><TopicText>{post.title ?? ""}</TopicText></h1>
        </header>
        {page === 1 && !onlyAuthor && summary && <Summary building={whole} first={summary} loginHref={context.guestPage && withNext("/login", context.guestPage)} written={summary.summary && timeAgo(summary.summary.createTime, lang, now)} />}
        {/* 后面几页也留着标题，但不重复主楼 */}
        {page === 1 ? <Floor floor={post} number={0} {...context} /> : <Link href={href(1)} className="block px-4 pt-2 pb-5 text-[15px] font-semibold text-link hover:underline sm:px-6">{t.thread.backToTop}</Link>}
      </article>

      <div className="mt-6 mb-2 flex flex-wrap items-center justify-between gap-3 px-1">
        <Heading icon={MessagesSquare} tone={3}>{onlyAuthor ? w.authorFloors(total) : t.thread.floors(total, closed !== null)}</Heading>
        <Presence postId={post.id} signedIn={user !== null} />
        {(total > 1 || onlyAuthor) && (
          <div className="ml-auto flex items-center gap-1.5">
          <Link href={threadHref({ ...whole, onlyAuthor: !onlyAuthor })} scroll={false} aria-pressed={onlyAuthor} role="button" className={cn("flex h-9 items-center gap-1.5 rounded-drop px-3 text-sm font-semibold transition-colors", onlyAuthor ? "tint-signal" : "text-muted hover:bg-surface/70 hover:text-ink")}><UserRoundPen className="size-4" aria-hidden />{onlyAuthor ? w.everyone : w.onlyAuthor}</Link>
          <Link href={threadHref({ ...building, ascending: !ascending })} className="-my-2 flex items-center gap-1.5 py-2 text-sm font-semibold text-muted hover:text-ink"><ArrowDownUp className="size-4" aria-hidden />{ascending ? t.thread.newest : t.thread.oldest}</Link>
          </div>
        )}
      </div>
      {onlyAuthor && !floors.length && <Empty pet="asleep" icon={UserRoundPen}>{w.noAuthorFloors}</Empty>}
      {floors.length > 0 && (
        <Swap key={`${page}-${ascending}-${onlyAuthor}`}><div className="floors">
          {floors.map(({ floor, number }) => <Floor key={floor.id} floor={floor} number={number} {...context} />)}
        </div></Swap>
      )}
      <Pagination page={page} last={last} href={href} label={range} t={t} />
      <Treasure key={`treasure-${page}-${ascending}`} postId={post.id} signedIn={user !== null} loginHref={context.guestPage && withNext("/login", context.guestPage)} />

      {closed ? <QuietDock why={closed}>{tools}</QuietDock>
        : !user ? <GuestDock postId={post.id} page={href(page)}>{tools}</GuestDock>
        : can(user, "comment:publish:topost") ? <ReplyDock building={whole} anonymous={board?.anonymous === true} total={onlyAuthor ? null : total} hint={DockHint && <DockHint postId={post.id} view={post.play?.data} userId={user.id} isAuthor={ownerId(post.author, user) === user.id} loginHref={null} closed={false} t={t} lang={lang} now={now} />} me={{ id: user.id, name: displayName(user, ""), avatar: user.headerUrl }}>{tools}</ReplyDock>
          : <QuietDock why={t.thread.noPermission}>{tools}</QuietDock>}
    </Columns>
    </CardThreadProvider>
    </PeopleProvider></>
  );
}

function ThreadSkeleton() {
  return (
    <div className="space-y-5" aria-hidden>
      <div className="hero panel loading min-h-96 space-y-4 p-4 sm:p-6">
        <div className="h-7 w-20 rounded-drop bg-raised" /><div className="h-8 w-3/5 rounded-drop bg-raised" />
        <div className="flex items-center gap-3"><div className="pebble size-11 bg-raised" /><div className="h-4 w-28 rounded-drop bg-raised" /></div>
        <div className="h-4 w-full rounded-drop bg-raised" /><div className="h-4 w-11/12 rounded-drop bg-raised" /><div className="h-4 w-2/3 rounded-drop bg-raised" />
      </div>
      <FeedSkeleton rows={2} />
    </div>
  );
}

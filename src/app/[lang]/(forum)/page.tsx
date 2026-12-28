import { UserRoundCheck } from "lucide-react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { BoardStrip } from "@/components/board/board-strip";
import { toBoardItems } from "@/components/board/items";
import { TownStrip } from "@/components/town/strip";
import { ProposalTeaser } from "@/components/brick/proposal-teaser";
import { Announcements } from "@/components/home/announcements";
import { Opener } from "@/components/home/opener";
import { FeedSkeleton, feedStyles, FeedTabs, FollowingChoice, postCards, PostList } from "@/components/post/feed";
import { Empty } from "@/components/ui/empty";
import { LoadMore } from "@/components/post/load-more";
import { Columns } from "@/components/shell/columns";
import { Swap } from "@/components/ui/page-flow";
import { Await } from "@/components/ui/await";
import { YearInvite } from "@/components/year/invite";
import { ApiError } from "@/lib/api/backend";
import { toAnnouncementItems } from "@/lib/api/briefs";
import { getAnnouncements, getBlockedIds, getBoards, getCurrentUser, getFeed, PAGE_SIZE } from "@/lib/api/queries";
import { knownId } from "@/lib/api/types";
import { parseVisited, VISITED_COOKIE } from "@/lib/boards";
import { feedHref, feedOrder, isFollowing } from "@/lib/feed";
import { friendsWords } from "@/lib/i18n/features/friends";
import { getDictionary, getLang } from "@/lib/i18n/server";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/** 电脑上最多排这么多格，再多也显示不下。 */
const BOARDS_SHOWN = 14;

export default async function HomePage({ searchParams }: PageProps<"/[lang]">) {
  const t = await getDictionary();
  return (
    <Columns aside={<><Await><TownStrip place="aside" /></Await><Await><HomeAnnouncements place="aside" /></Await><Await><ProposalTeaser place="aside" /></Await></>}>
      <h1 className="sr-only">{t.nav.home}</h1>
      <div className="space-y-5">
        {/* 手机上发帖在底部正中间，这里不再放一个 */}
        <div className="max-md:hidden"><Await fallback={<div className="panel h-19 loading" />}><Opener /></Await></div>
        <Await><YearInvite place="wide" /></Await>
        <Await fallback={<div className="h-20" />}><HomeBoards /></Await>
        {/* 窄屏上这几样排成一排，左右滑着看，不把帖子挤到下面 */}
        <Await><div className="no-scrollbar flex snap-x scroll-px-3 gap-2.5 overflow-x-auto empty:hidden max-md:-mx-3 max-md:px-3 lg:hidden"><YearInvite place="strip" /><TownStrip place="strip" /><HomeAnnouncements place="strip" /></div></Await>
        <Await fallback={<FeedSkeleton />}><HomeFeed searchParams={searchParams} /></Await>
      </div>
    </Columns>
  );
}

async function HomeAnnouncements({ place }: { place: "aside" | "strip" }) {
  const [items, blocked] = await Promise.all([getAnnouncements().catch((error) => {
    // 公告取不到时，首页其他内容照常显示。
    if (error instanceof ApiError) return [];
    throw error;
  }), getBlockedIds()]);
  if (!items.length) return null;
  // 拉黑了的人发的帖子，公告里也不带出来
  const seen = items.map((item) => ({ ...item, posts: item.posts.filter(({ user }) => !blocked.has(knownId(user) ?? 0)) }));
  return <Announcements items={await toAnnouncementItems(seen, await getDictionary())} place={place} />;
}

/** 常去的排最前面，后面是最近热闹的。 */
async function HomeBoards() {
  const [t, boards, store] = await Promise.all([getDictionary(), getBoards(), cookies()]);
  if (!boards.length) return null;
  const visited = parseVisited(store.get(VISITED_COOKIE)?.value);
  const items = await toBoardItems(boards);
  const recent = visited.flatMap((id) => items.find((board) => board.id === id) ?? []);
  return <BoardStrip label={t.nav.boards} all={t.nav.allBoards} boards={[...recent, ...items.filter((board) => !recent.includes(board))].slice(0, BOARDS_SHOWN)} />;
}

async function HomeFeed({ searchParams }: Pick<PageProps<"/[lang]">, "searchParams">) {
  const [{ sort }, t, lang, user] = await Promise.all([searchParams, getDictionary(), getLang(), getCurrentUser()]);
  const order = feedOrder(sort, !!user);
  const data = await getFeed(1, order);
  const live = order === "latest" ? { board: null, me: user?.id ?? null, hidden: [...(await getBlockedIds())] } : undefined;
  const posts = data.discussPosts ?? [];
  return (
    <section aria-label={t.feed.posts(data.totalRows)} className="space-y-3">
      <FeedTabs base="/" order={order} signedIn={!!user} t={t} />
      {isFollowing(order) && <FollowingChoice base="/" order={order} lang={lang} />}
      {posts.length
        ? <Swap key={order}><LoadMore order={order} first={await postCards(posts, lang, { showBoard: true })} hasMore={data.totalRows > PAGE_SIZE} nextHref={feedHref("/posts", order === "latest" ? null : order, 2)} className={feedStyles} live={live} /></Swap>
        : isFollowing(order) ? <Empty pet="waiting" icon={UserRoundCheck} tone={3}>{order === "friends" ? friendsWords[lang].friendsEmpty : t.feed.followingEmpty}</Empty>
        : <PostList posts={[]} empty={{ href: "/new" }} live={live} />}
    </section>
  );
}

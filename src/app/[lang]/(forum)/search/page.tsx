import { FileText, Hash, LayoutGrid, MessageCircle, Search, SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BoardTile } from "@/components/board/board-tile";
import { toBoardItems } from "@/components/board/items";
import { Feed, FeedSkeleton, feedStyles, SortTabs } from "@/components/post/feed";
import { Pagination } from "@/components/post/pagination";
import { ReplyHitCard } from "@/components/post/reply-hit";
import { HotTopics, TopicChips, TopicHead, topicsOrNone } from "@/components/post/topics";
import { Columns } from "@/components/shell/columns";
import { SearchBox } from "@/components/shell/search-box";
import { Await } from "@/components/ui/await";
import { buttonStyles } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";
import { PageTitle } from "@/components/ui/page-title";
import { followsTopic } from "@/lib/api/friends";
import { getBlockedIds, getBoards, getCurrentUser, getTopic, PAGE_SIZE, requestTime, searchPosts, searchReplies } from "@/lib/api/queries";
import { knownId } from "@/lib/api/types";
import { findBoards } from "@/lib/boards";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { onlyTopic, topicKey } from "@/lib/topics";
import { pageNumber, SEARCH_MAX, withNext } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).nav.search, robots: { index: false } };
}

export default async function SearchPage({ searchParams }: PageProps<"/[lang]/search">) {
  const t = await getDictionary();
  return (
    <Columns topics={false}>
      <PageTitle icon={Search} tone={7}>{t.nav.search}</PageTitle>
      <Await fallback={<FeedSkeleton />}><Results searchParams={searchParams} /></Await>
    </Columns>
  );
}

/** 搜索结果上方最多列几个板块。 */
const MAX_BOARDS = 6;

async function Results({ searchParams }: Pick<PageProps<"/[lang]/search">, "searchParams">) {
  const [query, t] = await Promise.all([searchParams, getDictionary()]);
  const keyword = [query.q].flat()[0]?.trim().slice(0, SEARCH_MAX) ?? "";
  const page = pageNumber(query.page);
  const name = onlyTopic(keyword);
  const [lang, topic, related, user] = await Promise.all([getLang(), name && getTopic(name), page === 1 && keyword ? topicsOrNone(keyword) : [], getCurrentUser()]);
  const following = !!topic && !!user && (await followsTopic(topic.name));
  // 只有回复用过的话题，直接列回复
  const replies = query.type === "replies" || (!!topic && !query.type && !topic.posts && topic.replies > 0);
  const [data, allBoards] = keyword && !replies ? await Promise.all([searchPosts(keyword, page), name ? [] : getBoards()]) : [null, []];
  const boards = page === 1 ? findBoards(await toBoardItems(allBoards), keyword).slice(0, MAX_BOARDS) : [];
  const others = topic ? related.filter((item) => topicKey(item.name) !== topicKey(topic.name)) : related;
  const to = (type: "posts" | "replies", n = 1) => `/search?${new URLSearchParams({ q: keyword, ...((topic || type === "replies") && { type }), ...(n > 1 && { page: String(n) }) })}`;
  const href = (n: number) => to(replies ? "replies" : "posts", n);
  return (
    <div className="space-y-4">
      {/* 宽屏的搜索框在顶部导航里。key：换了关键词后，框里的字要跟着换 */}
      <SearchBox key={keyword} defaultValue={keyword} autoFocus={!keyword} className="md:hidden" />
      {topic && <TopicHead topic={topic} following={following} loginHref={user ? null : withNext("/login", `/search?${new URLSearchParams({ q: keyword })}`)} t={t} />}
      {others.length > 0 && <section aria-label={t.topic.related}><TopicChips topics={others} lang={lang} /></section>}
      {keyword && (
        <SortTabs items={[
          { href: to("posts"), label: t.search.posts, active: !replies, icon: FileText },
          { href: to("replies"), label: t.search.replies, active: replies, icon: MessageCircle },
        ]} />
      )}
      {boards.length > 0 && (
        <section aria-label={t.nav.boards}>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">{boards.map((board) => <BoardTile key={board.id} board={board} />)}</ul>
        </section>
      )}
      {replies && keyword ? <Replies keyword={keyword} topic={topic ? topic.name : null} page={page} href={href} />
        : !data ? <><HotTopics /><Empty pet="looking" icon={Search} tone={7}>{t.search.prompt}</Empty></>
        : data.discussPosts.length || (page > 1 && data.totalRows) ? (
          <>
            {!topic && <p role="status" className="px-1 text-sm font-medium break-words text-muted">{t.search.results(keyword, data.totalRows)}</p>}
            <Feed data={data} page={page} href={href} showBoard empty={{ href: "/new" }} />
          </>
        ) : topic ? <Empty pet="looking" icon={Hash} tone={6}>{t.topic.noPosts(topic.name)}</Empty> : (
          <Empty pet="looking" icon={SearchX} tone={7} title={t.search.none(keyword)} action={<Link href="/boards" className={buttonStyles()}><LayoutGrid className="size-[18px]" aria-hidden />{t.nav.allBoards}</Link>}>{t.search.noneHint}</Empty>
        )}
    </div>
  );
}

async function Replies({ keyword, topic, page, href }: { keyword: string; topic: string | null; page: number; href: (page: number) => string }) {
  const [t, lang, now, blocked, { totalRows, hits }] = await Promise.all([getDictionary(), getLang(), requestTime(), getBlockedIds(), searchReplies(keyword, page)]);
  const last = Math.ceil(totalRows / PAGE_SIZE);
  if (last > 0 && page > last) redirect(href(last));
  if (!totalRows && topic) return <Empty pet="looking" icon={Hash} tone={6}>{t.topic.noReplies(topic)}</Empty>;
  if (!totalRows) return <Empty pet="looking" icon={SearchX} tone={7} title={t.search.noReplies(keyword)}>{t.search.noneHint}</Empty>;
  return (
    <>
      {!topic && <p role="status" className="px-1 text-sm font-medium break-words text-muted">{t.search.inReplies(keyword, totalRows)}</p>}
      <ol className={feedStyles}>{hits.filter(({ author }) => !blocked.has(knownId(author) ?? 0)).map((hit) => <ReplyHitCard key={hit.id} hit={hit} keyword={keyword} t={t} lang={lang} now={now} />)}</ol>
      <Pagination page={page} last={last} href={href} t={t} />
    </>
  );
}

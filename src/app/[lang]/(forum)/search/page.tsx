import { FileText, LayoutGrid, MessageCircle, Search, SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BoardTile } from "@/components/board/board-tile";
import { toBoardItems } from "@/components/board/items";
import { Feed, FeedSkeleton, feedStyles, SortTabs } from "@/components/post/feed";
import { Pagination } from "@/components/post/pagination";
import { ReplyHitCard } from "@/components/post/reply-hit";
import { Columns } from "@/components/shell/columns";
import { SearchBox } from "@/components/shell/search-box";
import { Await } from "@/components/ui/await";
import { buttonStyles } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";
import { PageTitle } from "@/components/ui/page-title";
import { getBlockedIds, getBoards, PAGE_SIZE, requestTime, searchPosts, searchReplies } from "@/lib/api/queries";
import { knownId } from "@/lib/api/types";
import { findBoards } from "@/lib/boards";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { pageNumber, SEARCH_MAX } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).nav.search, robots: { index: false } };
}

export default async function SearchPage({ searchParams }: PageProps<"/[lang]/search">) {
  const t = await getDictionary();
  return (
    <Columns>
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
  const replies = query.type === "replies";
  const [data, allBoards] = keyword && !replies ? await Promise.all([searchPosts(keyword, page), getBoards()]) : [null, []];
  const boards = page === 1 ? findBoards(await toBoardItems(allBoards), keyword).slice(0, MAX_BOARDS) : [];
  const href = (n: number) => `/search?${new URLSearchParams({ q: keyword, ...(replies && { type: "replies" }), ...(n > 1 && { page: String(n) }) })}`;
  return (
    <div className="space-y-4">
      {/* 宽屏的搜索框在顶部导航里。key：换了关键词后，框里的字要跟着换 */}
      <SearchBox key={keyword} defaultValue={keyword} autoFocus={!keyword} className="md:hidden" />
      {keyword && (
        <SortTabs items={[
          { href: `/search?${new URLSearchParams({ q: keyword })}`, label: t.search.posts, active: !replies, icon: FileText },
          { href: `/search?${new URLSearchParams({ q: keyword, type: "replies" })}`, label: t.search.replies, active: replies, icon: MessageCircle },
        ]} />
      )}
      {boards.length > 0 && (
        <section aria-label={t.nav.boards}>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">{boards.map((board) => <BoardTile key={board.id} board={board} />)}</ul>
        </section>
      )}
      {replies && keyword ? <Replies keyword={keyword} page={page} href={href} /> : !data ? <Empty pet="looking" icon={Search} tone={7}>{t.search.prompt}</Empty>
        : data.discussPosts.length || (page > 1 && data.totalRows) ? (
          <>
            <p role="status" className="px-1 text-sm font-medium break-words text-muted">{t.search.results(keyword, data.totalRows)}</p>
            <Feed data={data} page={page} href={href} showBoard empty={{ href: "/new" }} />
          </>
        ) : (
          <Empty pet="looking" icon={SearchX} tone={7} title={t.search.none(keyword)} action={<Link href="/boards" className={buttonStyles()}><LayoutGrid className="size-[18px]" aria-hidden />{t.nav.allBoards}</Link>}>{t.search.noneHint}</Empty>
        )}
    </div>
  );
}

async function Replies({ keyword, page, href }: { keyword: string; page: number; href: (page: number) => string }) {
  const [t, lang, now, blocked, { totalRows, hits }] = await Promise.all([getDictionary(), getLang(), requestTime(), getBlockedIds(), searchReplies(keyword, page)]);
  const last = Math.ceil(totalRows / PAGE_SIZE);
  if (last > 0 && page > last) redirect(href(last));
  if (!totalRows) return <Empty pet="looking" icon={SearchX} tone={7} title={t.search.noReplies(keyword)}>{t.search.noneHint}</Empty>;
  return (
    <>
      <p role="status" className="px-1 text-sm font-medium break-words text-muted">{t.search.inReplies(keyword, totalRows)}</p>
      <ol className={feedStyles}>{hits.filter(({ author }) => !blocked.has(knownId(author) ?? 0)).map((hit) => <ReplyHitCard key={hit.id} hit={hit} keyword={keyword} t={t} lang={lang} now={now} />)}</ol>
      <Pagination page={page} last={last} href={href} t={t} />
    </>
  );
}

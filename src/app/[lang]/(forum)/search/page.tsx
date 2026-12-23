import { LayoutGrid, Search, SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { BoardTile } from "@/components/board/board-tile";
import { toBoardItems } from "@/components/board/items";
import { Feed, FeedSkeleton } from "@/components/post/feed";
import { Columns } from "@/components/shell/columns";
import { SearchBox } from "@/components/shell/search-box";
import { Await } from "@/components/ui/await";
import { buttonStyles } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";
import { PageTitle } from "@/components/ui/page-title";
import { getBoards, searchPosts } from "@/lib/api/queries";
import { findBoards } from "@/lib/boards";
import { getDictionary } from "@/lib/i18n/server";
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
  const [data, allBoards] = keyword ? await Promise.all([searchPosts(keyword, page), getBoards()]) : [null, []];
  const boards = page === 1 ? findBoards(await toBoardItems(allBoards), keyword).slice(0, MAX_BOARDS) : [];
  const href = (n: number) => `/search?${new URLSearchParams({ q: keyword, ...(n > 1 && { page: String(n) }) })}`;
  return (
    <div className="space-y-4">
      {/* 宽屏的搜索框在顶部导航里。key：换了关键词后，框里的字要跟着换 */}
      <SearchBox key={keyword} defaultValue={keyword} autoFocus={!keyword} className="md:hidden" />
      {boards.length > 0 && (
        <section aria-label={t.nav.boards}>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">{boards.map((board) => <BoardTile key={board.id} board={board} />)}</ul>
        </section>
      )}
      {!data ? <Empty pet="looking" icon={Search} tone={7}>{t.search.prompt}</Empty>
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

import { Clock, MessagesSquare, Star } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BoardCounts, BoardIcon } from "@/components/board/board-card";
import { toBoardItems } from "@/components/board/items";
import { RememberBoard } from "@/components/board/remember-board";
import { Feed, FeedSkeleton, SortTabs } from "@/components/post/feed";
import { Columns } from "@/components/shell/columns";
import { Await } from "@/components/ui/await";
import { buttonStyles } from "@/components/ui/button";
import { getBlockedIds, getBoardPosts, getBoards, getCurrentUser } from "@/lib/api/queries";
import { feedHref } from "@/lib/feed";
import { getDictionary } from "@/lib/i18n/server";
import { pageNumber } from "@/lib/utils";

type Props = PageProps<"/[lang]/board/[id]">;

const findBoard = async (params: Props["params"]) => {
  const { id } = await params;
  return (await getBoards()).find((board) => String(board.id) === id);
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const board = await findBoard(params);
  if (!board) return {};
  return { title: board.name, description: board.description ?? undefined, alternates: { canonical: `/board/${board.id}` } };
}

export default function BoardPage({ params, searchParams }: Props) {
  return (
    <Columns>
      <Await fallback={<div className="space-y-5"><div className="panel h-28 loading" /><FeedSkeleton /></div>}>
        <BoardFeed params={params} searchParams={searchParams} />
      </Await>
    </Columns>
  );
}

async function BoardFeed({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const [board, query, t] = await Promise.all([findBoard(params), searchParams, getDictionary()]);
  if (!board) notFound();
  const order = query.sort === "featured" ? "heat" : query.sort === "active" ? "active" : "time";
  const sort = { heat: "featured", active: "active", time: null }[order];
  const page = pageNumber(query.page);
  const [data, user] = await Promise.all([getBoardPosts(board.id, page, order), getCurrentUser()]);
  const item = (await toBoardItems(await getBoards())).find(({ id }) => id === board.id) ?? board;
  const base = `/board/${board.id}`;
  const href = (n: number) => feedHref(base, sort, n);
  return (
    <div className="space-y-4">
      <RememberBoard id={board.id} />
      <header className="panel flex items-start gap-4 p-4 sm:p-6">
        <BoardIcon board={item} className="emblem size-14 sm:size-16 sm:text-[1.7rem]" />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[1.6rem] leading-tight font-extrabold tracking-tight wrap-anywhere">{board.name}</h1>
          {board.description && <p className="mt-1 max-w-prose wrap-anywhere">{board.description}</p>}
          <BoardCounts board={board} className="mt-2 text-sm" />
        </div>
        {/* 登录后顶部就有发帖按钮，会自动选好这个板块。没登录时放在这里，点了先去登录 */}
        {!user && <Link href={`/new?board=${board.id}`} className={buttonStyles({ className: "max-md:hidden" })}>{t.nav.newPost}</Link>}
      </header>
      <SortTabs items={[
        { href: base, label: t.feed.byTime, active: order === "time", icon: Clock },
        { href: `${base}?sort=active`, label: t.feed.active, active: order === "active", icon: MessagesSquare },
        { href: `${base}?sort=featured`, label: t.feed.byHeat, active: order === "heat", icon: Star },
      ]} />
      <Feed data={data} page={page} href={href} empty={{ href: `/new?board=${board.id}` }} live={order === "time" ? { board: board.id, me: user?.id ?? null, hidden: [...(await getBlockedIds())] } : undefined} />
    </div>
  );
}

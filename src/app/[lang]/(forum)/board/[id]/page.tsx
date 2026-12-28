import { Clock, MessagesSquare, Star } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BoardCounts, BoardIcon } from "@/components/board/board-card";
import { BoardTags } from "@/components/board/board-tags";
import { FollowBoard } from "@/components/board/follow-board";
import { toBoardItems } from "@/components/board/items";
import { RememberBoard } from "@/components/board/remember-board";
import { Feed, FeedSkeleton, SortTabs } from "@/components/post/feed";
import { Columns } from "@/components/shell/columns";
import { Await } from "@/components/ui/await";
import { buttonStyles } from "@/components/ui/button";
import { getBlockedIds, getBoardFollow, getBoardPosts, getBoards, getCurrentUser } from "@/lib/api/queries";
import { feedHref } from "@/lib/feed";
import { readingWords } from "@/lib/i18n/features/reading";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { pageNumber, withNext } from "@/lib/utils";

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
  const [data, user, lang, follow] = await Promise.all([getBoardPosts(board.id, page, order), getCurrentUser(), getLang(), getBoardFollow(board.id)]);
  const w = readingWords[lang];
  const item = (await toBoardItems(await getBoards())).find(({ id }) => id === board.id) ?? null;
  const base = `/board/${board.id}`;
  const href = (n: number) => feedHref(base, sort, n);
  return (
    <div className="space-y-4">
      <RememberBoard id={board.id} />
      <header className="panel flex items-start gap-4 p-4 sm:p-6">
        <BoardIcon board={item ?? board} className="emblem size-14 sm:size-16 sm:text-[1.7rem]" />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[1.6rem] leading-tight font-extrabold tracking-tight wrap-anywhere">{board.name}</h1>
          {board.description && <p className="mt-1 max-w-prose wrap-anywhere">{board.description}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-x-3.5 gap-y-1.5"><BoardCounts board={board} className="text-sm" />{item && <BoardTags anonymous={item.anonymous} ends={item.ends} closed={item.closed} />}</div>
          {(item?.closed || item?.anonymous) && <p className="mt-2 max-w-prose text-sm text-muted">{item.closed ? w.sealedHint : w.anonymousBoard}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-2 empty:hidden">
            {follow && !item?.closed && <FollowBoard id={board.id} {...follow} loginHref={user ? null : withNext("/login", base)} />}
            {/* 登录后顶部就有发帖按钮，会自动选好这个板块。没登录时放在这里，点了先去登录 */}
        {!user && !item?.closed && <Link href={`/new?board=${board.id}`} className={buttonStyles({ variant: "ghost", className: "max-md:hidden" })}>{t.nav.newPost}</Link>}
          </div>
        </div>
      </header>
      <SortTabs items={[
        { href: base, label: t.feed.byTime, active: order === "time", icon: Clock },
        { href: `${base}?sort=active`, label: t.feed.active, active: order === "active", icon: MessagesSquare },
        { href: `${base}?sort=featured`, label: t.feed.byHeat, active: order === "heat", icon: Star },
      ]} />
      <Feed data={data} page={page} href={href} empty={{ href: item?.closed ? null : `/new?board=${board.id}` }} live={order === "time" && !item?.closed ? { board: board.id, me: user?.id ?? null, hidden: [...(await getBlockedIds())] } : undefined} />
    </div>
  );
}

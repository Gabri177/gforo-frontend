import { MessagesSquare } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Pagination } from "@/components/post/pagination";
import { Await } from "@/components/ui/await";
import { Empty } from "@/components/ui/empty";
import { PageTitle } from "@/components/ui/page-title";
import { getLatestReplies } from "@/lib/api/admin";
import { getBoards, PAGE_SIZE, requestTime } from "@/lib/api/queries";
import { displayName } from "@/lib/api/types";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { can, ownership } from "@/lib/permissions";
import { imagesIn, pageNumber, timeAgo, toPlainText } from "@/lib/utils";
import { BoardFilter } from "../board-filter";
import { allowed } from "../guard";
import { ReplyRow } from "./reply-rows";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).moderate.heading, robots: { index: false } };
}

export default async function RepliesPage({ searchParams }: PageProps<"/[lang]/admin/replies">) {
  const t = await getDictionary();
  return (
    <>
      <PageTitle icon={MessagesSquare} tone={3} intro={t.moderate.intro}>{t.moderate.heading}</PageTitle>
      <Await fallback={<div className="panel h-96 loading" />}><Replies searchParams={searchParams} /></Await>
    </>
  );
}

async function Replies({ searchParams }: Pick<PageProps<"/[lang]/admin/replies">, "searchParams">) {
  const [query, t, lang, now, user] = await Promise.all([searchParams, getDictionary(), getLang(), requestTime(), allowed(["comment:info:any", "comment:info:board"], "/admin/replies")]);
  if (!user) return <p className="panel p-6 font-medium">{t.admin.forbidden}</p>;
  const all = await getBoards();
  // 版主只看自己管的板块
  const boards = can(user, "comment:info:any") ? all : all.filter(({ id }) => user.boardIds.includes(id));
  const board = boards.find(({ id }) => String(id) === query.board);
  const page = pageNumber(query.page);
  const { hits, totalRows } = await getLatestReplies(board?.id ?? 0, page);
  const last = Math.max(1, Math.ceil(totalRows / PAGE_SIZE));
  const href = (n: number) => {
    const next = new URLSearchParams({ ...(board && { board: String(board.id) }), ...(n > 1 && { page: String(n) }) });
    return next.size ? `/admin/replies?${next}` : "/admin/replies";
  };
  if (page > last) redirect(href(last));
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        {boards.length > 1 && <BoardFilter value={board ? String(board.id) : ""} boards={boards.map(({ id, name }) => ({ id, name }))} path="/admin/replies" />}
        <p role="status" className="px-1 text-sm text-muted">{t.feed.comments(totalRows)}</p>
      </div>
      {hits.length ? (
        <ul className="space-y-3">
          {hits.map(({ id, author, content, createTime, postId, postTitle, boardId }) => (
            <ReplyRow key={id} reply={{
              id, author, name: displayName(author, t), text: toPlainText(content, 400, true), pictures: imagesIn(content, 3, true).length, time: timeAgo(createTime, lang, now), postId, postTitle,
              board: board ? null : all.find((item) => item.id === boardId)?.name ?? null,
            }} canDelete={ownership(user, "comment", author?.id ?? null, boardId).canDelete} own={author?.id === user.id} />
          ))}
        </ul>
      ) : <Empty pet="asleep" icon={MessagesSquare} tone={3}>{t.moderate.none}</Empty>}
      <Pagination page={page} last={last} href={href} t={t} />
    </>
  );
}

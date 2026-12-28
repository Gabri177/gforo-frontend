import { FileText, MessagesSquare, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SortTabs } from "@/components/post/feed";
import { Pagination } from "@/components/post/pagination";
import { Await } from "@/components/ui/await";
import { Empty } from "@/components/ui/empty";
import { PageTitle } from "@/components/ui/page-title";
import { getDeleted } from "@/lib/api/admin";
import { getBoards, PAGE_SIZE, requestTime } from "@/lib/api/queries";
import { displayName } from "@/lib/api/types";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { can } from "@/lib/permissions";
import { imagesIn, pageNumber, timeAgo, toPlainText } from "@/lib/utils";
import { BoardFilter } from "../board-filter";
import { allowed } from "../guard";
import { DeletedRow } from "./deleted-row";

const RIGHTS = { posts: ["post:delete:any", "post:delete:board"], replies: ["comment:delete:any", "comment:delete:board"] } as const;
const TABS = ["posts", "replies"] as const;
const ICONS = { posts: FileText, replies: MessagesSquare };

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).admin.deleted, robots: { index: false } };
}

export default async function DeletedPage({ searchParams }: PageProps<"/[lang]/admin/deleted">) {
  const t = await getDictionary();
  return (
    <>
      <PageTitle icon={Trash2} tone={8} intro={t.bin.intro}>{t.admin.deleted}</PageTitle>
      <Await fallback={<div className="panel h-96 loading" />}><Deleted searchParams={searchParams} /></Await>
    </>
  );
}

async function Deleted({ searchParams }: Pick<PageProps<"/[lang]/admin/deleted">, "searchParams">) {
  const [query, t, lang, now, user] = await Promise.all([searchParams, getDictionary(), getLang(), requestTime(), allowed([...RIGHTS.posts, ...RIGHTS.replies], "/admin/deleted")]);
  if (!user) return <p className="panel p-6 font-medium">{t.admin.forbidden}</p>;
  const tabs = TABS.filter((name) => can(user, RIGHTS[name]));
  const tab = tabs.find((name) => name === query.tab) ?? tabs[0];
  const all = await getBoards();
  // 版主只看自己管的板块
  const boards = can(user, RIGHTS[tab][0]) ? all : all.filter(({ id }) => user.boardIds.includes(id));
  const board = boards.find(({ id }) => String(id) === query.board);
  const page = pageNumber(query.page);
  const { items, totalRows } = await getDeleted(tab === "posts" ? "posts" : "comments", board?.id ?? 0, page);
  const last = Math.max(1, Math.ceil(totalRows / PAGE_SIZE));
  const href = (n: number, name: string = tab) => {
    const next = new URLSearchParams({ ...(name !== tabs[0] && { tab: name }), ...(board && { board: String(board.id) }), ...(n > 1 && { page: String(n) }) });
    return next.size ? `/admin/deleted?${next}` : "/admin/deleted";
  };
  if (page > last) redirect(href(last));
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        {tabs.length > 1 && <SortTabs items={tabs.map((name) => ({ href: href(1, name), label: t.bin[name], icon: ICONS[name], active: name === tab }))} />}
        {boards.length > 1 && <BoardFilter value={board ? String(board.id) : ""} boards={boards.map(({ id, name }) => ({ id, name }))} path="/admin/deleted" keep={tab === tabs[0] ? undefined : { tab }} />}
      </div>
      {items.length ? (
        <ul className="space-y-3">
          {items.map(({ id, title, content, postId, boardId, createTime, deleteTime, author, deletedBy, blockedBy }) => (
            <DeletedRow key={`${tab}-${id}`} item={{
              id, postId, author, title: title ?? "", kind: tab === "posts" ? "post" : "comment", name: displayName(author, t), text: toPlainText(content, 400, true), pictures: imagesIn(content, 3, true).length, time: timeAgo(createTime, lang, now),
              board: board ? null : all.find((one) => one.id === boardId)?.name ?? null, deleted: t.bin.deletedBy(displayName(deletedBy, t), timeAgo(deleteTime, lang, now)), blocked: blockedBy && t.bin.blocked[blockedBy],
            }} />
          ))}
        </ul>
      ) : <Empty pet="happy" icon={Trash2} tone={5}>{t.bin.none}</Empty>}
      <Pagination page={page} last={last} href={href} t={t} />
    </>
  );
}

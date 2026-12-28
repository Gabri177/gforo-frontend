import { LayoutGrid } from "lucide-react";
import type { Metadata } from "next";
import { Await } from "@/components/ui/await";
import { PageTitle } from "@/components/ui/page-title";
import { getAllBoards, getBoards, getCategories, getCurrentUser, requestTime, toLogin } from "@/lib/api/queries";
import { isClosed } from "@/lib/boards";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { timeUntil } from "@/lib/utils";
import { can } from "@/lib/permissions";
import { BoardManager } from "./board-manager";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).boardAdmin.heading, robots: { index: false } };
}

export default async function BoardAdminPage() {
  const t = await getDictionary();
  return (
    <>
      <PageTitle icon={LayoutGrid} tone={6} intro={t.boardAdmin.intro}>{t.boardAdmin.heading}</PageTitle>
      <Await fallback={<div className="panel h-96 loading" />}>
        <BoardPanel />
      </Await>
    </>
  );
}

async function BoardPanel() {
  const [t, user] = await Promise.all([getDictionary(), getCurrentUser()]);
  if (!user) return toLogin("/admin/boards");
  if (!can(user, "board:detail:any")) return <p className="panel p-6 font-semibold">{t.boardAdmin.forbidden}</p>;
  const [all, shown, categories, lang, now] = await Promise.all([getAllBoards(), getBoards(), getCategories(), getLang(), requestTime()]);
  const boards = all.map((board) => {
    const closed = isClosed(board, now);
    return { ...board, posts: shown.find(({ id }) => id === board.id)?.postCount ?? null, closed, ends: board.closeTime && !closed ? timeUntil(board.closeTime, lang, now) : null };
  });
  return <BoardManager boards={boards} categories={categories} canAdd={can(user, "board:add:any")} canEdit={can(user, "board:update:any")} />;
}

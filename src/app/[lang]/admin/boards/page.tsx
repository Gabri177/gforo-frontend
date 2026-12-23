import { LayoutGrid } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Await } from "@/components/ui/await";
import { PageTitle } from "@/components/ui/page-title";
import { getAllBoards, getCategories, getCurrentUser } from "@/lib/api/queries";
import { getDictionary } from "@/lib/i18n/server";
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
  if (!user) redirect("/login?next=/admin/boards");
  if (!can(user, "board:detail:any")) return <p className="panel p-6 font-semibold">{t.boardAdmin.forbidden}</p>;
  const [boards, categories] = await Promise.all([getAllBoards(), getCategories()]);
  return <BoardManager boards={boards} categories={categories} canAdd={can(user, "board:add:any")} canEdit={can(user, "board:update:any")} />;
}

import { LayoutGrid } from "lucide-react";
import type { Metadata } from "next";
import { BoardDirectory } from "@/components/board/board-directory";
import { toBoardItems } from "@/components/board/items";
import { ProposalTeaser } from "@/components/brick/proposal-teaser";
import { TownStrip } from "@/components/town/strip";
import { Await } from "@/components/ui/await";
import { Empty } from "@/components/ui/empty";
import { PageTitle } from "@/components/ui/page-title";
import { getBoards, getCategories } from "@/lib/api/queries";
import { getDictionary } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).nav.allBoards, alternates: { canonical: "/boards" } };
}

export default async function BoardsPage() {
  const t = await getDictionary();
  return (
    <main id="main" className="min-w-0">
      <PageTitle icon={LayoutGrid} tone={6}>{t.nav.allBoards}</PageTitle>
      <Await><TownStrip place="boards" /></Await>
      <Await><ProposalTeaser place="strip" /></Await>
      <Await fallback={<div className="panel h-96 loading [--glow:color-mix(in_srgb,var(--rule)_50%,transparent)]" />}><AllBoards /></Await>
    </main>
  );
}

async function AllBoards() {
  const [t, boards, categories] = await Promise.all([getDictionary(), getBoards(), getCategories()]);
  if (!boards.length) return <Empty pet="builder" icon={LayoutGrid} tone={6}>{t.boards.empty}</Empty>;
  return <BoardDirectory boards={await toBoardItems(boards)} categories={categories} />;
}

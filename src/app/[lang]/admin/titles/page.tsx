import { Award, TrendingUp } from "lucide-react";
import type { Metadata } from "next";
import { SortTabs } from "@/components/post/feed";
import { Await } from "@/components/ui/await";
import { PageTitle } from "@/components/ui/page-title";
import { getAllTitles } from "@/lib/api/titles";
import { getDictionary } from "@/lib/i18n/server";
import { can } from "@/lib/permissions";
import { isLevel } from "@/lib/titles";
import { allowed } from "../guard";
import { AddTitle, TitleList } from "./title-forms";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).titleAdmin.heading, robots: { index: false } };
}

export default async function TitleAdminPage({ searchParams }: PageProps<"/[lang]/admin/titles">) {
  const t = await getDictionary();
  return (
    <>
      <PageTitle icon={Award} tone={2}>{t.titleAdmin.heading}</PageTitle>
      <Await fallback={<div className="panel h-96 loading" />}><Titles searchParams={searchParams} /></Await>
    </>
  );
}

async function Titles({ searchParams }: Pick<PageProps<"/[lang]/admin/titles">, "searchParams">) {
  const [{ tab }, t, user] = await Promise.all([searchParams, getDictionary(), allowed("title:list:any", "/admin/titles")]);
  if (!user) return <p className="panel p-6 font-medium">{t.admin.forbidden}</p>;
  const level = tab === "levels";
  const all = await getAllTitles();
  const titles = all.filter((title) => isLevel(title) === level);
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <SortTabs items={[{ href: "/admin/titles", label: t.titleAdmin.awards, icon: Award, active: !level }, { href: "/admin/titles?tab=levels", label: t.titleAdmin.levels, icon: TrendingUp, active: level }]} />
        {can(user, "title:add:any") && <AddTitle level={level} used={all.map(({ iconUrl }) => iconUrl)} />}
      </div>
      <TitleList key={tab?.toString()} titles={titles} />
      <p className="mt-3 px-1 text-sm text-muted">{level ? t.titleAdmin.levelsHint : t.titleAdmin.awardsHint}</p>
    </>
  );
}

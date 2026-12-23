import { Award } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Columns } from "@/components/shell/columns";
import { Await } from "@/components/ui/await";
import { PageTitle } from "@/components/ui/page-title";
import { getCurrentUser, getProfile } from "@/lib/api/queries";
import { getLevels, getMyTitles } from "@/lib/api/titles";
import { displayName, hasTitle } from "@/lib/api/types";
import { getDictionary } from "@/lib/i18n/server";
import { isLevel, WEAR_NOTHING } from "@/lib/titles";
import { TitlePicker } from "./title-picker";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).titles.heading, robots: { index: false } };
}

export default async function TitlesPage({ searchParams }: PageProps<"/[lang]/titles">) {
  const t = await getDictionary();
  return (
    <Columns>
      <PageTitle icon={Award} tone={2}>{t.titles.heading}</PageTitle>
      <Await fallback={<div className="panel h-[34rem] loading" />}><Titles searchParams={searchParams} /></Await>
    </Columns>
  );
}

async function Titles({ searchParams }: Pick<PageProps<"/[lang]/titles">, "searchParams">) {
  const [query, user] = await Promise.all([searchParams, getCurrentUser()]);
  if (!user) redirect("/login?next=/titles");
  const [profile, mine, levels] = await Promise.all([getProfile(user.id), getMyTitles(), getLevels()]);
  if (!profile) redirect("/login?next=/titles");
  return (
    <TitlePicker name={displayName(profile, "")} avatar={profile.headerUrl} exp={Math.max(0, profile.expPoints ?? 0)} worn={hasTitle(profile.title) ? profile.title.id : WEAR_NOTHING}
      fresh={mine.find(({ id }) => String(id) === query.new)?.id} awards={mine.filter((title) => !isLevel(title)).reverse()} levels={levels.map((level) => ({ ...level, owned: mine.some(({ id }) => id === level.id) }))} />
  );
}

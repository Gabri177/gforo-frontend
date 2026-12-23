import { Bookmark } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Feed, FeedSkeleton } from "@/components/post/feed";
import { Columns } from "@/components/shell/columns";
import { Await } from "@/components/ui/await";
import { PageTitle } from "@/components/ui/page-title";
import { getCurrentUser, getFavorites } from "@/lib/api/queries";
import { feedHref } from "@/lib/feed";
import { getDictionary } from "@/lib/i18n/server";
import { pageNumber } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).nav.favorites, robots: { index: false } };
}

export default async function FavoritesPage({ searchParams }: PageProps<"/[lang]/favorites">) {
  const t = await getDictionary();
  return (
    <Columns>
      <PageTitle icon={Bookmark} tone={2}>{t.nav.favorites}</PageTitle>
      <Await fallback={<FeedSkeleton />}><Favorites searchParams={searchParams} /></Await>
    </Columns>
  );
}

async function Favorites({ searchParams }: Pick<PageProps<"/[lang]/favorites">, "searchParams">) {
  const [query, user, t] = await Promise.all([searchParams, getCurrentUser(), getDictionary()]);
  if (!user) redirect("/login?next=/favorites");
  const page = pageNumber(query.page);
  return <Feed data={await getFavorites(page)} page={page} href={(n) => feedHref("/favorites", null, n)} showBoard showHidden empty={{ text: t.feed.favoritesEmpty, href: null }} />;
}

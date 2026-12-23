import { Clock, Flame, Newspaper } from "lucide-react";
import type { Metadata } from "next";
import { Feed, FeedSkeleton, SortTabs } from "@/components/post/feed";
import { Columns } from "@/components/shell/columns";
import { Await } from "@/components/ui/await";
import { PageTitle } from "@/components/ui/page-title";
import { getCurrentUser, getFeed } from "@/lib/api/queries";
import { getDictionary } from "@/lib/i18n/server";
import { pageNumber } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).nav.allPosts, alternates: { canonical: "/posts" } };
}

export default async function PostsPage({ searchParams }: PageProps<"/[lang]/posts">) {
  const t = await getDictionary();
  return (
    <Columns>
      <PageTitle icon={Newspaper} tone={3}>{t.nav.allPosts}</PageTitle>
      <Await fallback={<div className="space-y-4"><div className="h-9" /><FeedSkeleton /></div>}>
        <AllPosts searchParams={searchParams} />
      </Await>
    </Columns>
  );
}

async function AllPosts({ searchParams }: Pick<PageProps<"/[lang]/posts">, "searchParams">) {
  const query = await searchParams;
  const order = query.sort === "liked" ? "liked" : "latest";
  const page = pageNumber(query.page);
  const [t, data, user] = await Promise.all([getDictionary(), getFeed(page, order), getCurrentUser()]);
  const href = (n: number) => {
    const params = new URLSearchParams();
    if (order === "liked") params.set("sort", "liked");
    if (n > 1) params.set("page", String(n));
    return params.size ? `/posts?${params}` : "/posts";
  };
  return (
    <div className="space-y-4">
      <SortTabs items={[
        { href: "/posts", label: t.feed.latest, active: order === "latest", icon: Clock },
        { href: "/posts?sort=liked", label: t.feed.liked, active: order === "liked", icon: Flame },
      ]} />
      <Feed data={data} page={page} href={href} showBoard empty={{ href: "/new" }} live={order === "latest" ? { board: null, me: user?.id ?? null } : undefined} />
    </div>
  );
}

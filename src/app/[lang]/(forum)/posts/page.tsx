import { Newspaper } from "lucide-react";
import type { Metadata } from "next";
import { Feed, FeedSkeleton, FeedTabs, FollowingChoice } from "@/components/post/feed";
import { Columns } from "@/components/shell/columns";
import { Await } from "@/components/ui/await";
import { PageTitle } from "@/components/ui/page-title";
import { getBlockedIds, getCurrentUser, getFeed } from "@/lib/api/queries";
import { feedHref, feedOrder, isFollowing } from "@/lib/feed";
import { friendsWords } from "@/lib/i18n/features/friends";
import { getDictionary, getLang } from "@/lib/i18n/server";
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
  const [query, t, lang, user] = await Promise.all([searchParams, getDictionary(), getLang(), getCurrentUser()]);
  const order = feedOrder(query.sort, !!user);
  const page = pageNumber(query.page);
  const data = await getFeed(page, order);
  const href = (n: number) => feedHref("/posts", order === "latest" ? null : order, n);
  return (
    <div className="space-y-4">
      <FeedTabs base="/posts" order={order} signedIn={!!user} t={t} />
      {isFollowing(order) && <FollowingChoice base="/posts" order={order} lang={lang} />}
      <Feed data={data} page={page} href={href} showBoard empty={order === "friends" ? { text: friendsWords[lang].friendsEmpty, href: null } : order === "following" ? { text: t.feed.followingEmpty, href: null } : { href: "/new" }} live={order === "latest" ? { board: null, me: user?.id ?? null, hidden: [...(await getBlockedIds())] } : undefined} />
    </div>
  );
}

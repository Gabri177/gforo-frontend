import { Flame, Heart, UsersRound } from "lucide-react";
import { Heading } from "@/components/ui/heading";
import { Await } from "@/components/ui/await";
import { ReadyLink } from "@/components/ui/ready-link";
import { ApiError } from "@/lib/api/backend";
import { getBlockedIds, getHotPosts, getStatistics } from "@/lib/api/queries";
import { knownId } from "@/lib/api/types";
import { connectWords } from "@/lib/i18n/features/connect";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { compactNumber } from "@/lib/utils";

const orNothing = <T,>(fallback: T) => (error: unknown) => {
  if (error instanceof ApiError) return fallback;
  throw error;
};

/** 右侧栏：点赞最多的帖子，下面一行小字写论坛有多少人。 */
export function HotPosts() {
  return (
    <>
      <Await fallback={<div className="panel h-72 loading" />}><HotList /></Await>
      <Await><Members /></Await>
      <SmallPrint />
    </>
  );
}

async function HotList() {
  const [t, items, blocked] = await Promise.all([getDictionary(), getHotPosts().catch(orNothing([])), getBlockedIds()]);
  const liked = items.filter((entry) => entry.likeCount > 0 && !blocked.has(knownId(entry.user) ?? 0));
  if (!liked.length) return null;
  return (
    <section aria-labelledby="hot-heading" className="panel p-2 pt-4">
      <Heading id="hot-heading" icon={Flame} tone={2} className="mb-1.5 px-3">{t.nav.hot}</Heading>
      <ol>
        {liked.map(({ discussPosts: post, likeCount }) => (
          <li key={post.id}>
            <ReadyLink href={`/post/${post.id}`} className="wash block px-3 py-2.5">
              <span className="line-clamp-2 leading-snug font-medium wrap-anywhere">{post.title}</span>
              <span className="mt-1 flex items-center gap-1 text-[13px] text-muted tabular-nums"><Heart className="size-3.5" aria-hidden />{likeCount}<span className="sr-only"> {t.feed.likes}</span></span>
            </ReadyLink>
          </li>
        ))}
      </ol>
    </section>
  );
}

async function SmallPrint() {
  const t = await getDictionary();
  return (
    <p className="!mt-1 flex gap-x-1 px-2.5 text-[13px] text-muted">
      {([["/rules", t.nav.rules], ["/privacy", t.nav.privacy], ["/connect", connectWords[t.lang].menu]] as const).map(([href, label]) => <a key={href} href={href} className="rounded-drop px-1.5 py-1 hover:text-ink hover:underline">{label}</a>)}
    </p>
  );
}

async function Members() {
  const [t, lang, statistics] = await Promise.all([getDictionary(), getLang(), getStatistics().catch(orNothing(null))]);
  if (!statistics) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-2 px-4 text-[13px] text-muted tabular-nums">
      <span className="flex items-center gap-1.5"><UsersRound className="size-3.5" aria-hidden />{t.home.members(compactNumber(statistics.totalUsers, lang))}</span>
      {statistics.activeUsers > 0 && <span className="flex items-center gap-1.5"><span aria-hidden className="size-1.5 pebble bg-ok" />{t.home.online(statistics.activeUsers)}</span>}
    </p>
  );
}

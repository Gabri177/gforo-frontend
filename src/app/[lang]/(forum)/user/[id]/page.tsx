import { Award, Ban, CalendarDays, ChevronRight, FileText, Heart, MessageCircle, MessagesSquare } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Heading } from "@/components/ui/heading";
import { Feed, FeedSkeleton, feedStyles, SortTabs } from "@/components/post/feed";
import { BadgeShelf } from "@/components/ui/badge-shelf";
import { Empty } from "@/components/ui/empty";
import { Pagination } from "@/components/post/pagination";
import { Columns } from "@/components/shell/columns";
import { OnlineDot } from "@/components/friends/online-dot";
import { Avatar } from "@/components/ui/avatar";
import { Await } from "@/components/ui/await";
import { buttonStyles } from "@/components/ui/button";
import { TitleTag } from "@/components/ui/title-tag";
import { UnblockButton } from "@/components/user/block";
import { FollowButton, FollowCounts, PersonMenu } from "@/components/user/follow";
import { YearLink } from "@/components/year/invite";
import { getCurrentUser, getFollowState, getMyReplies, getProfile, getUserPosts, PAGE_SIZE, requestTime, toLogin } from "@/lib/api/queries";
import { displayName, hasTitle, type Profile } from "@/lib/api/types";
import { getTitlesOf } from "@/lib/api/titles";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { friendsWords } from "@/lib/i18n/features/friends";
import { isLevel, type OwnTitle } from "@/lib/titles";
import { compactNumber, pageNumber, timeAgo, toPlainText } from "@/lib/utils";

type Props = PageProps<"/[lang]/user/[id]">;

async function loadProfile(params: Props["params"]) {
  const { id } = await params;
  if (!/^[1-9]\d{0,15}$/.test(id)) notFound();
  if (!(await getCurrentUser())) return toLogin(`/user/${id}`);
  return (await getProfile(Number(id))) ?? notFound();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const profile = /^[1-9]\d{0,15}$/.test(id) && (await getCurrentUser()) ? await getProfile(Number(id)) : null;
  return { title: profile ? displayName(profile, "") : undefined, robots: { index: false } };
}

export default function UserPage(props: Props) {
  return (
    <Columns>
      <Await fallback={<div className="space-y-4"><div className="panel h-56 loading" /><FeedSkeleton rows={3} /></div>}><UserView {...props} /></Await>
    </Columns>
  );
}

async function UserView({ params, searchParams }: Props) {
  const [profile, query, me, t] = await Promise.all([loadProfile(params), searchParams, getCurrentUser(), getDictionary()]);
  const own = me?.id === profile.id;
  const replies = own && query.tab === "replies";
  const page = pageNumber(query.page);
  const base = `/user/${profile.id}`;
  const href = (n: number) => {
    const next = new URLSearchParams({ ...(replies && { tab: "replies" }), ...(n > 1 && { page: String(n) }) });
    return next.size ? `${base}?${next}` : base;
  };
  return (
    <div className="space-y-4">
      <ProfileCard profile={profile} own={own} me={me && { name: displayName(me, ""), avatar: me.headerUrl }} />
      {own
        ? <SortTabs items={[{ href: base, label: t.user.posts, active: !replies, icon: FileText }, { href: `${base}?tab=replies`, label: t.user.replies, active: replies, icon: MessageCircle }]} />
        : <Heading icon={FileText} tone={3} className="px-1 pt-1">{t.user.posts}</Heading>}
      {replies
        ? <MyReplies page={page} href={href} />
        : <Feed data={await getUserPosts(profile.id, page)} page={page} href={href} showBoard showHidden empty={{ text: t.user.noPosts, href: own ? "/new" : null }} />}
    </div>
  );
}

async function ProfileCard({ profile, own, me }: { profile: Profile; own: boolean; me: { name: string; avatar: string | null } | null }) {
  const [t, lang, titles, social] = await Promise.all([getDictionary(), getLang(), getTitlesOf(profile.id), getFollowState(profile.id)]);
  const name = displayName(profile, "");
  const person = { id: profile.id, name, avatar: profile.headerUrl };
  // 奖励放前面；等级一级一级涨上来的，只摆最高的那个
  const highest = titles.filter(isLevel).reduce<OwnTitle | undefined>((top, level) => ((level.conditionValue ?? 0) >= (top?.conditionValue ?? 0) ? level : top), undefined);
  const badges = [...(highest ? [highest] : []), ...titles.filter((title) => !isLevel(title)).reverse()];
  const joined = profile.createdAt && !Number.isNaN(Date.parse(profile.createdAt))
    ? new Intl.DateTimeFormat(lang === "zh" ? "zh-CN" : "en", { year: "numeric", month: "long", day: "numeric" }).format(new Date(profile.createdAt)) : null;
  const numbers = [[profile.postCount, t.user.posts, FileText], [profile.commentCount, t.user.comments, MessageCircle], [profile.getLikeCount, t.user.likes, Heart]] as const;
  return (
    <section aria-labelledby="profile-name" className="panel p-5 sm:p-6">
      <div className="flex items-start justify-between gap-2.5 sm:gap-4">
        <span className="relative shrink-0"><Avatar src={profile.headerUrl} name={name} className="face size-20 text-3xl sm:size-24" />{social.online && <OnlineDot label={friendsWords[lang].online} className="right-1 bottom-1 size-4.5" />}</span>
        {own
          ? <Link href="/settings" className={buttonStyles()}>{t.user.edit}</Link>
          : social.blocked ? <UnblockButton person={person} />
          : (
            <div className="-mr-1.5 flex min-w-0 flex-wrap items-center justify-end gap-1 sm:gap-2">
              <FollowButton person={person} following={social.following} followsMe={social.followsMe} me={me ?? undefined} />
              <Link href={`/messages/${profile.id}`} prefetch={false} aria-label={t.user.message} title={t.user.message} className={buttonStyles({ className: "max-sm:w-11 max-sm:px-0" })}><MessagesSquare className="size-[18px]" aria-hidden /><span className="max-sm:sr-only">{t.user.message}</span></Link>
              <PersonMenu person={person} />
            </div>
          )}
      </div>
      <h1 id="profile-name" className="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-2xl font-bold">
        <bdi className="wrap-anywhere">{name}</bdi>
        {own ? (
          <Link href="/titles" title={t.titles.pick} className="inline-flex max-w-full min-w-0 items-center gap-1 rounded-drop bg-raised px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-rule">
            {hasTitle(profile.title) ? <TitleTag title={profile.title} /> : t.titles.pick}<ChevronRight className="size-3.5 shrink-0" aria-hidden />
          </Link>
        ) : <TitleTag title={profile.title} className="rounded-drop bg-raised px-2.5 py-1 font-medium" />}
      </h1>
      <p className="text-muted wrap-anywhere">@{profile.username}</p>
      {social.blocked && <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-danger"><Ban className="size-4 shrink-0" aria-hidden />{t.social.isBlocked}</p>}
      {profile.bio?.trim() ? <p className="mt-3 max-w-prose wrap-anywhere whitespace-pre-line">{profile.bio.trim()}</p> : own && <p className="mt-3 text-muted">{t.user.noBio}</p>}
      <dl className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[15px]">
        {numbers.map(([value, label, Icon]) => <div key={label} className="flex flex-row-reverse items-center gap-1.5"><dt className="text-muted">{label}</dt><dd className="flex items-center gap-1.5 font-bold tabular-nums"><Icon className="size-4 text-muted" aria-hidden />{compactNumber(value ?? 0, lang)}</dd></div>)}
        <div className="flex items-center gap-5"><FollowCounts id={profile.id} following={social.following} counts={{ following: social.followingCount, followers: social.followerCount }} /></div>
        {joined && <div className="flex items-center gap-1.5 text-muted"><CalendarDays className="size-4" aria-hidden />{t.user.joined(joined)}</div>}
      </dl>
      {own && <Await><YearLink /></Await>}
      {badges.length > 0 && (
        <div className="mt-5">
          <hr className="ripple-line mb-3" />
          <Heading icon={Award} tone={2} className="mb-2">{t.user.badges}</Heading>
          <BadgeShelf titles={badges} worn={hasTitle(profile.title) ? profile.title.id : null} />
        </div>
      )}
    </section>
  );
}

async function MyReplies({ page, href }: { page: number; href: (page: number) => string }) {
  const [t, lang, now, data] = await Promise.all([getDictionary(), getLang(), requestTime(), getMyReplies(page)]);
  const last = Math.ceil(data.totalRows / PAGE_SIZE);
  if (last > 0 && page > last) redirect(href(last));
  if (!data.commentsList.length) return <Empty pet="asleep" icon={MessageCircle} tone={7}>{t.user.noReplies}</Empty>;
  return (
    <>
      <ol className={feedStyles}>
        {data.commentsList.map(({ postInfo, commentInfo: reply }) => (
          <li key={reply.id} className="panel relative p-4 transition-shadow hover:shadow-lift sm:p-5">
            <p className="flex items-center gap-1.5 text-sm text-muted">
              <MessageCircle className="size-4 shrink-0" aria-hidden />
              {postInfo ? <span className="truncate">{t.user.repliedIn} <span className="font-medium text-ink">{postInfo.title}</span></span> : t.user.postGone}
            </p>
            <p className="mt-2 line-clamp-4 leading-relaxed wrap-anywhere">
              {postInfo
                ? <a href={`/notifications/open?${new URLSearchParams({ comment: String(reply.id), post: String(postInfo.id) })}`} className="cover after:absolute after:inset-0 after:rounded-panel">{toPlainText(reply.content, 300) || "…"}</a>
                : toPlainText(reply.content, 300)}
            </p>
            <p className="mt-2 flex items-center gap-4 text-[13px] text-muted tabular-nums">
              <time dateTime={reply.createTime}>{timeAgo(reply.createTime, lang, now)}</time>
              <span className="flex items-center gap-1"><Heart className="size-3.5" aria-hidden />{reply.likeCount}<span className="sr-only"> {t.feed.likes}</span></span>
            </p>
          </li>
        ))}
      </ol>
      <Pagination page={page} last={last} href={href} t={t} />
    </>
  );
}

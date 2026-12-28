import { Bell, BellDot, CheckCheck, Inbox } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { InboxTabs } from "@/components/inbox/inbox-tabs";
import { NoticeRow, TITLE_GRANTED } from "@/components/inbox/notice-row";
import { PushHint } from "@/components/inbox/push";
import { ReadAll } from "@/components/inbox/read-buttons";
import { FeedSkeleton, SortTabs } from "@/components/post/feed";
import { Empty } from "@/components/ui/empty";
import { Pagination } from "@/components/post/pagination";
import { Columns } from "@/components/shell/columns";
import { Await } from "@/components/ui/await";
import { getCurrentUser, getNotices, PAGE_SIZE, requestTime, toLogin } from "@/lib/api/queries";
import { getMyTitles } from "@/lib/api/titles";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { pageNumber } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).nav.notifications, robots: { index: false } };
}

export default function NotificationsPage({ searchParams }: PageProps<"/[lang]/notifications">) {
  return (
    <Columns>
      <InboxTabs active="notifications" />
      <PushHint />
      <Await fallback={<FeedSkeleton />}><Notices searchParams={searchParams} /></Await>
    </Columns>
  );
}

async function Notices({ searchParams }: Pick<PageProps<"/[lang]/notifications">, "searchParams">) {
  const [query, user, t, lang, now] = await Promise.all([searchParams, getCurrentUser(), getDictionary(), getLang(), requestTime()]);
  if (!user) return toLogin("/notifications");
  const unreadOnly = query.tab === "unread";
  const page = pageNumber(query.page);
  const { notificationList: notices, totalRows } = await getNotices(page, unreadOnly);
  const last = Math.max(1, Math.ceil(totalRows / PAGE_SIZE));
  const href = (n: number) => {
    const params = new URLSearchParams({ ...(unreadOnly && { tab: "unread" }), ...(n > 1 && { page: String(n) }) });
    return params.size ? `/notifications?${params}` : "/notifications";
  };
  if (page > last) redirect(href(last));
  const titles = notices.some(({ title }) => title === TITLE_GRANTED) ? await getMyTitles() : [];
  return (
    <>
      <div className="mb-3 flex items-center justify-between gap-3">
        <SortTabs items={[
          { href: "/notifications", label: t.notifications.all, active: !unreadOnly, icon: Inbox },
          { href: "/notifications?tab=unread", label: t.notifications.unread, active: unreadOnly, icon: BellDot },
        ]} />
        <ReadAll />
      </div>
      {notices.length ? (
        <ul className="space-y-2.5">{notices.map((notice) => <NoticeRow key={notice.id} notice={notice} t={t} lang={lang} now={now} titles={titles} />)}</ul>
      ) : (
        <Empty pet={unreadOnly ? "happy" : "waiting"} icon={unreadOnly ? CheckCheck : Bell}>{unreadOnly ? t.notifications.emptyUnread : t.notifications.empty}</Empty>
      )}
      <Pagination page={page} last={last} href={href} t={t} />
    </>
  );
}

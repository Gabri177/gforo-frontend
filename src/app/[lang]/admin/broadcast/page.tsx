import { Radio } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Pagination } from "@/components/post/pagination";
import { Await } from "@/components/ui/await";
import { Empty } from "@/components/ui/empty";
import { PageTitle } from "@/components/ui/page-title";
import { getBroadcasts } from "@/lib/api/admin";
import { PAGE_SIZE, requestTime } from "@/lib/api/queries";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { can } from "@/lib/permissions";
import { pageNumber, timeAgo } from "@/lib/utils";
import { allowed } from "../guard";
import { BroadcastForm, BroadcastList } from "./broadcast-forms";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).admin.broadcast, robots: { index: false } };
}

export default async function BroadcastPage({ searchParams }: PageProps<"/[lang]/admin/broadcast">) {
  const t = await getDictionary();
  return (
    <>
      <PageTitle icon={Radio} tone={6} intro={t.admin.broadcastIntro}>{t.admin.broadcast}</PageTitle>
      <Await fallback={<div className="panel h-96 loading" />}><Broadcasts searchParams={searchParams} /></Await>
    </>
  );
}

async function Broadcasts({ searchParams }: Pick<PageProps<"/[lang]/admin/broadcast">, "searchParams">) {
  const [query, t, lang, now, user] = await Promise.all([searchParams, getDictionary(), getLang(), requestTime(), allowed("sys-notification:publish:any", "/admin/broadcast")]);
  if (!user) return <p className="panel p-6 font-medium">{t.admin.forbidden}</p>;
  const page = pageNumber(query.page);
  const { notificationList: items, totalRows } = await getBroadcasts(page);
  const last = Math.max(1, Math.ceil(totalRows / PAGE_SIZE));
  const href = (n: number) => (n > 1 ? `/admin/broadcast?page=${n}` : "/admin/broadcast");
  if (page > last) redirect(href(last));
  return (
    <div className={page === 1 ? "grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[repeat(2,minmax(0,1fr))]" : undefined}>
      {page === 1 && <BroadcastForm />}
      <div className="min-w-0">
      {items.length
        ? <BroadcastList items={items.map(({ createTime, ...item }) => ({ ...item, time: timeAgo(createTime, lang, now) }))} canDelete={can(user, "sys-notification:delete:any")} canEdit={can(user, "sys-notification:modify:any")} />
        : <Empty pet="asleep" icon={Radio} tone={6}>{t.admin.noBroadcasts}</Empty>}
      <Pagination page={page} last={last} href={href} t={t} />
      </div>
    </div>
  );
}

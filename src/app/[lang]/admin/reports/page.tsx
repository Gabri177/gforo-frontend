import { CircleCheck, Flag, Inbox, MessagesSquare, ThumbsUp } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SortTabs } from "@/components/post/feed";
import { Pagination } from "@/components/post/pagination";
import { AuthorLink } from "@/components/ui/author-link";
import { Await } from "@/components/ui/await";
import { Empty } from "@/components/ui/empty";
import { PageTitle } from "@/components/ui/page-title";
import { getReports, REPORT_STATUS } from "@/lib/api/admin";
import { PAGE_SIZE, requestTime } from "@/lib/api/queries";
import { displayName, type ReportItem } from "@/lib/api/types";
import type { Dictionary, Lang } from "@/lib/i18n/dictionaries";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { cn, imagesIn, pageNumber, timeAgo, toPlainText } from "@/lib/utils";
import { allowed } from "../guard";
import { ReportActions } from "./report-actions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).admin.reports, robots: { index: false } };
}

export default async function ReportsPage({ searchParams }: PageProps<"/[lang]/admin/reports">) {
  const t = await getDictionary();
  return (
    <>
      <PageTitle icon={Flag} tone={8}>{t.admin.reports}</PageTitle>
      <Await fallback={<div className="panel h-96 loading" />}><Reports searchParams={searchParams} /></Await>
    </>
  );
}

const TABS = ["pending", "approved", "rejected"] as const;

async function Reports({ searchParams }: Pick<PageProps<"/[lang]/admin/reports">, "searchParams">) {
  const [query, t, lang, now, user] = await Promise.all([searchParams, getDictionary(), getLang(), requestTime(), allowed("report:info:any", "/admin/reports")]);
  if (!user) return <p className="panel p-6 font-medium">{t.admin.forbidden}</p>;
  const tab = TABS.find((name) => name === query.tab) ?? "pending";
  const page = pageNumber(query.page);
  const { reports, totalRows } = await getReports(page, REPORT_STATUS[tab]);
  const last = Math.max(1, Math.ceil(totalRows / PAGE_SIZE));
  const href = (n: number, name: string = tab) => {
    const next = new URLSearchParams({ ...(name !== "pending" && { tab: name }), ...(n > 1 && { page: String(n) }) });
    return next.size ? `/admin/reports?${next}` : "/admin/reports";
  };
  if (page > last) redirect(href(last));
  const labels = { pending: t.admin.pending, approved: t.admin.handled, rejected: t.admin.dismissed };
  const icons = { pending: Inbox, approved: CircleCheck, rejected: ThumbsUp };
  return (
    <>
      <div className="mb-3"><SortTabs items={TABS.map((name) => ({ href: href(1, name), label: labels[name], icon: icons[name], active: name === tab }))} /></div>
      {reports.length
        ? <ul className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 lg:grid-cols-[repeat(2,minmax(0,1fr))] lg:gap-4">{reports.map((report) => <ReportCard key={report.id} report={report} pending={tab === "pending"} t={t} lang={lang} now={now} />)}</ul>
        : <Empty pet={tab === "pending" ? "happy" : "asleep"} icon={tab === "pending" ? CircleCheck : Flag} tone={tab === "pending" ? 5 : 7}>{tab === "pending" ? t.admin.noReports : t.admin.noHandled}</Empty>}
      <Pagination page={page} last={last} href={href} t={t} />
    </>
  );
}

function ReportCard({ report, pending, t, lang, now }: { report: ReportItem; pending: boolean; t: Dictionary; lang: Lang; now: number }) {
  const { id, post, comment, author, reporterInfo, reason, handleNote, createTime, entityType } = report;
  const isComment = entityType === 2;
  const isMessage = entityType === 4;
  // 第一行是选的原因，后面是自己补充的
  const [first, ...details] = (reason ?? "").split("\n");
  const target = isComment ? comment : post;
  const link = comment ? `/notifications/open?${new URLSearchParams({ comment: String(comment.id), post: String(comment.postId) })}` : `/post/${post?.id}`;
  const text = toPlainText(target?.content ?? "", 400);
  const images = imagesIn(target?.content ?? "").length;
  return (
    <li className="panel p-5 sm:p-6">
      <p className="font-semibold wrap-anywhere">{first}</p>
      {details.length > 0 && <p className="wrap-anywhere whitespace-pre-line">{details.join("\n")}</p>}
      <p className="mt-0.5 flex min-w-0 flex-wrap gap-x-1.5 text-sm text-muted">
        <AuthorLink user={reporterInfo} name={t.admin.reportedBy(displayName(reporterInfo, t.thread.deletedUser))} /><span aria-hidden>·</span><time dateTime={createTime}>{timeAgo(createTime, lang, now)}</time>
      </p>
      <div className="mt-4 rounded-pond bg-raised px-5 py-3.5">
        {isMessage && report.message ? (
          <>
            <p className="flex min-w-0 items-center gap-2 text-sm text-muted"><MessagesSquare className="size-4 shrink-0" aria-hidden />{t.admin.messageOf}<AuthorLink user={author} name={t.admin.writtenBy(displayName(author, t.thread.deletedUser))} /></p>
            <p className="mt-1 max-h-60 overflow-y-auto wrap-anywhere whitespace-pre-line">{report.message}</p>
          </>
        ) : target ? (
          <>
            <p className="flex min-w-0 items-baseline gap-3 text-sm text-muted"><AuthorLink user={author} name={t.admin.writtenBy(displayName(author, t.thread.deletedUser))} className="min-w-0 flex-1" /><a href={link} target="_blank" className="shrink-0 font-semibold text-link hover:underline">{t.admin.view}</a></p>
            {!isComment && post && <p className="mt-1 font-bold wrap-anywhere">{post.title}</p>}
            <p className={cn("mt-1 line-clamp-6 wrap-anywhere", !isComment && "text-ink/80")}>{text}{images > 0 && <span className="text-muted"> [{t.editor.picture} ×{images}]</span>}</p>
          </>
        ) : <p className="text-muted">{t.admin.removed}</p>}
      </div>
      {handleNote && <p className="mt-3 text-sm text-muted wrap-anywhere">{handleNote}</p>}
      {pending && <ReportActions id={id} message={isMessage && !!report.message} target={target && { kind: isComment ? "comment" : "post", id: target.id }} author={author && <Link href={`/admin/users?q=${encodeURIComponent(author.username)}`} className="rounded-drop px-3 py-2 text-sm font-semibold text-muted hover:text-ink">{t.admin.manageAuthor}</Link>} />}
    </li>
  );
}

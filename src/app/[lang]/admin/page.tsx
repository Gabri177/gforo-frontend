import { ChevronRight, CircleCheck, FileText, Flag, MessageCircle, MessageCirclePlus, PencilLine, ShieldCheck, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Await } from "@/components/ui/await";
import { Mark } from "@/components/ui/mark";
import { PageTitle } from "@/components/ui/page-title";
import { getFullStatistics, getReports, getWeek, getYear, REPORT_STATUS } from "@/lib/api/admin";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { can } from "@/lib/permissions";
import { cn, compactNumber } from "@/lib/utils";
import { ColumnChart } from "./column-chart";
import { allowed } from "./guard";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).admin.heading, robots: { index: false } };
}

export default async function AdminPage() {
  const t = await getDictionary();
  return (
    <>
      <PageTitle icon={ShieldCheck} tone={5}>{t.admin.heading}</PageTitle>
      <Await fallback={<div className="panel h-96 loading" />}><Overview /></Await>
    </>
  );
}

async function Overview() {
  const [t, lang, user] = await Promise.all([getDictionary(), getLang(), allowed("statistics:weekly-activity", "/admin")]);
  if (!user) return <p className="panel p-6 font-medium">{t.admin.forbidden}</p>;
  const [stats, week, year, waiting] = await Promise.all([
    getFullStatistics(), getWeek(), getYear(),
    can(user, "report:info:any") ? getReports(1, REPORT_STATUS.pending, 1).then((page) => page.totalRows) : 0,
  ]);
  const numbers = [[t.admin.members, stats.totalUsers, UsersRound, 3], [t.admin.posts, stats.totalPosts, FileText, 1], [t.admin.replies, stats.totalComments, MessageCircle, 7], [t.admin.todayPosts, stats.newPostsToday, PencilLine, 2], [t.admin.todayReplies, stats.newCommentsToday, MessageCirclePlus, 6]] as const;
  const locale = lang === "zh" ? "zh-CN" : "en";
  // 日期只有年月日，按 UTC 读写，才不会因为时区差一天
  const day = (date: string) => new Intl.DateTimeFormat(locale, { month: "numeric", day: "numeric", timeZone: "UTC" }).format(new Date(date));
  const month = (value: string) => new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" }).format(new Date(`${value}-01`));
  return (
    <div className="space-y-4">
      <Link href="/admin/reports" className="panel flex items-center gap-3.5 p-4 transition-shadow hover:shadow-lift sm:px-5">
        <span aria-hidden className={cn("grid size-11 shrink-0 place-items-center pebble", waiting ? "bg-danger/10 text-danger" : "bg-raised text-ok")}>{waiting ? <Flag className="size-5" /> : <CircleCheck className="size-5" />}</span>
        <span className="min-w-0 flex-1 font-semibold">{waiting ? t.admin.waiting(waiting) : t.admin.allClear}</span>
        <ChevronRight className="size-5 text-muted" aria-hidden />
      </Link>
      <dl className="panel grid grid-cols-[repeat(auto-fit,minmax(7.25rem,1fr))] gap-x-4 gap-y-5 p-5 sm:p-6">
        {numbers.map(([label, value, icon, tone]) => <div key={label} className="flex items-center gap-3"><Mark icon={icon} tone={tone} /><div className="flex min-w-0 flex-col-reverse"><dt className="text-sm text-muted">{label}</dt><dd className="font-display text-[1.6rem] leading-tight font-bold">{compactNumber(value ?? 0, lang)}</dd></div></div>)}
      </dl>
      <div className="grid gap-4 sm:grid-cols-2">
        <ColumnChart icon={FileText} tone={1} title={t.admin.posts} note={t.admin.week} table={t.admin.table} empty={t.admin.noData} data={week.map(({ date, postCount }) => ({ label: day(date), value: postCount }))} />
        <ColumnChart icon={MessageCircle} tone={7} title={t.admin.replies} note={t.admin.week} table={t.admin.table} empty={t.admin.noData} data={week.map(({ date, commentCount }) => ({ label: day(date), value: commentCount }))} />
      </div>
      <ColumnChart icon={UsersRound} tone={3} title={t.admin.newMembers} note={t.admin.year} table={t.admin.table} empty={t.admin.noData} data={year.map((item) => ({ label: month(item.month), value: item.registeredUsers }))} />
    </div>
  );
}

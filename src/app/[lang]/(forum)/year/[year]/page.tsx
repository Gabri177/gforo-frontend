import { CalendarHeart } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BoardIcon } from "@/components/board/board-card";
import { toBoardItems } from "@/components/board/items";
import { Columns } from "@/components/shell/columns";
import { Await } from "@/components/ui/await";
import { buttonStyles } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";
import { YearStory } from "@/components/year/story";
import { getYearReport, getYears } from "@/lib/api/extras";
import { getBlockedIds, getBoards, getCurrentUser, requestTime, toLogin } from "@/lib/api/queries";
import { displayName } from "@/lib/api/types";
import { yearWords } from "@/lib/i18n/features/year";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { can } from "@/lib/permissions";
import { ENOUGH, thisYear } from "@/lib/year";

type Props = PageProps<"/[lang]/year/[year]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { year } = await params;
  return { title: /^\d{4}$/.test(year) ? yearWords[await getLang()].report(Number(year)) : undefined, robots: { index: false } };
}

/** 年度报告，只能看自己的。 */
export default function YearPage({ params }: Props) {
  return <Columns><Await fallback={<div className="year-stage panel loading" />}><Year params={params} /></Await></Columns>;
}

async function Year({ params }: Pick<Props, "params">) {
  const { year: text } = await params;
  if (!/^\d{4}$/.test(text)) notFound();
  const year = Number(text);
  const user = await getCurrentUser();
  if (!user) return toLogin(`/year/${year}`);
  const [report, years, blocked, boards, t, lang, now] = await Promise.all([getYearReport(year), getYears(), getBlockedIds(), getBoards(), getDictionary(), getLang(), requestTime()]);
  if (!report) notFound();
  const w = yearWords[lang];
  const others = years.filter((item) => item.year !== year && item.times >= ENOUGH);
  const { person, ...rest } = report;
  const board = report.board && (await toBoardItems(boards)).find(({ id }) => id === report.board?.id);
  return (
    <>
      {report.posts + report.replies === 0
        ? <Empty page pet="asleep" icon={CalendarHeart} tone={6} title={w.empty(year)} action={can(user, "post:publish") ? <Link href="/new" className={buttonStyles({ variant: "signal" })}>{w.write}</Link> : <Link href="/" className={buttonStyles()}>{w.read}</Link>}>{w.emptyNote}</Empty>
        : (
          <YearStory key={year} report={rest} name={displayName(user, "")} avatar={user.headerUrl} running={year === thisYear(now)} icon={board ? <BoardIcon board={board} className="size-28 sm:size-36" /> : null}
            person={person && !blocked.has(person.user.id) ? { id: person.user.id, name: displayName(person.user, t), avatar: person.user.headerUrl, times: person.times } : null}
            firstDay={report.first ? new Intl.DateTimeFormat(lang === "zh" ? "zh-CN" : "en", { month: "long", day: "numeric", timeZone: "Asia/Shanghai" }).format(new Date(report.first.createTime)) : ""} />
        )}
      {others.length > 0 && (
        <nav aria-label={w.others} className="mt-5 flex flex-wrap items-center justify-center gap-2 text-sm">
          <span className="text-muted">{w.others}</span>
          {others.map((item) => <Link key={item.year} href={`/year/${item.year}`} className="rounded-drop bg-surface px-3 py-2 font-semibold tabular-nums transition-colors hover:bg-raised">{item.year}</Link>)}
        </nav>
      )}
    </>
  );
}

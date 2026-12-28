import { Hourglass, PencilLine } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Columns } from "@/components/shell/columns";
import { Await } from "@/components/ui/await";
import { buttonStyles } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";
import { PageTitle } from "@/components/ui/page-title";
import { getCapsules, getCurrentUser, requestTime, toLogin } from "@/lib/api/queries";
import { getLang } from "@/lib/i18n/server";
import { capsuleWords } from "@/lib/i18n/features/capsules";
import { timeAgo, timeUntil } from "@/lib/utils";
import { CapsuleList, type CapsuleRow } from "./capsule-list";

export async function generateMetadata(): Promise<Metadata> {
  return { title: capsuleWords[await getLang()].title, robots: { index: false } };
}

export default async function CapsulesPage() {
  const w = capsuleWords[await getLang()];
  return (
    <Columns>
      <PageTitle icon={Hourglass} tone={6}>{w.title}</PageTitle>
      <Await fallback={<div className="panel h-64 loading" />}><Capsules /></Await>
    </Columns>
  );
}

const ORDER = { STUCK: 0, BURIED: 1, OPENED: 2 };

async function Capsules() {
  const user = await getCurrentUser();
  if (!user) return toLogin("/capsules");
  const [all, lang, now] = await Promise.all([getCapsules(), getLang(), requestTime()]);
  const w = capsuleWords[lang];
  const write = <Link href="/new?capsule=1" className={buttonStyles({ variant: "signal" })}><PencilLine className="size-4.5" aria-hidden />{w.write}</Link>;
  if (!all.length) return <Empty pet="asleep" icon={Hourglass} tone={6} action={write}>{w.none}</Empty>;
  const date = new Intl.DateTimeFormat(lang === "zh" ? "zh-CN" : "en", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Shanghai" });
  // 没打开的要人处理，放最前面；埋着的按先打开的在前，打开过的按后打开的在前
  const rows: CapsuleRow[] = all.toSorted((a, b) => ORDER[a.status] - ORDER[b.status] || (Date.parse(a.openTime) - Date.parse(b.openTime)) * (a.status === "OPENED" ? -1 : 1)).map((capsule) => {
    const [from, to] = [Date.parse(capsule.createTime), Date.parse(capsule.openTime)];
    return {
      id: capsule.id, title: capsule.title, board: capsule.boardName, status: capsule.status, postId: capsule.postId, boardId: capsule.boardId,
      when: capsule.status === "BURIED" ? w.opensAt(timeUntil(capsule.openTime, lang, now)) : capsule.status === "OPENED" ? w.openedAt(timeAgo(capsule.openTime, lang, now)) : w.stuck,
      exact: date.format(to), written: w.writtenAt(timeAgo(capsule.createTime, lang, now)),
      passed: capsule.status === "BURIED" ? Math.min(1, Math.max(0, (now - from) / Math.max(1, to - from))) : 1,
    };
  });
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 px-1"><p className="max-w-prose min-w-0 flex-1 basis-64 text-muted">{w.intro}</p>{write}</div>
      <CapsuleList userId={user.id} capsules={rows} />
    </>
  );
}

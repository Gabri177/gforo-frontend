import { Archive, Hammer, LayoutGrid, RotateCcw, X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BalanceChip } from "@/components/brick/balance-chip";
import { ProposalCard } from "@/components/brick/proposal-card";
import { ProposeButton } from "@/components/brick/propose-button";
import { FeedSkeleton, SortTabs } from "@/components/post/feed";
import { Pagination } from "@/components/post/pagination";
import { Columns } from "@/components/shell/columns";
import { Await } from "@/components/ui/await";
import { buttonStyles } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";
import { Mark } from "@/components/ui/mark";
import { BrickIcon } from "@/components/brick/brick-icon";
import { boardIcon } from "@/lib/board-icons";
import { PageTitle } from "@/components/ui/page-title";
import { getProposals } from "@/lib/api/bricks";
import { getCurrentUser, PAGE_SIZE, requestTime } from "@/lib/api/queries";
import type { Proposal } from "@/lib/bricks";
import type { Dictionary, Lang } from "@/lib/i18n/dictionaries";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { can } from "@/lib/permissions";
import { cn, pageNumber, timeAgo, withNext } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).proposals.heading, alternates: { canonical: "/proposals" } };
}

export default function ProposalsPage({ searchParams }: PageProps<"/[lang]/proposals">) {
  return <Columns><Await fallback={<FeedSkeleton rows={3} />}><Proposals searchParams={searchParams} /></Await></Columns>;
}

const DAY = 24 * 60 * 60 * 1000;

async function Proposals({ searchParams }: Pick<PageProps<"/[lang]/proposals">, "searchParams">) {
  const [query, user, t, lang, now] = await Promise.all([searchParams, getCurrentUser(), getDictionary(), getLang(), requestTime()]);
  const open = query.tab !== "closed";
  const page = pageNumber(query.page);
  const { proposals, totalRows, goal, stake, days, hasOpen } = await getProposals(open, page);
  const last = Math.max(1, Math.ceil(totalRows / PAGE_SIZE));
  const href = (n: number) => {
    const next = new URLSearchParams({ ...(!open && { tab: "closed" }), ...(n > 1 && { page: String(n) }) });
    return next.size ? `/proposals?${next}` : "/proposals";
  };
  if (page > last) redirect(href(last));
  const name = [query.name].flat()[0]?.trim() ?? "";
  return (
    <>
      <PageTitle icon={Hammer} tone={2} intro={t.proposals.intro(goal, stake, days)}>{t.proposals.heading}</PageTitle>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <SortTabs items={[{ href: "/proposals", label: t.proposals.open, active: open, icon: Hammer }, { href: "/proposals?tab=closed", label: t.proposals.closed, active: !open, icon: Archive }]} />
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
        {user && <BalanceChip />}
        {hasOpen ? <p className="text-right text-sm text-muted">{t.proposals.hasOpen}</p> : user ? <ProposeButton key={name} stake={stake} name={name} /> : <Link data-ask="propose" data-intent="propose" href={withNext("/login", name ? `/proposals?name=${encodeURIComponent(name)}` : "/proposals")} className={buttonStyles({ variant: "signal" })}>{t.proposals.add}</Link>}
        </div>
      </div>
      {!proposals.length ? <Empty pet="builder" icon={BrickIcon}>{open ? t.proposals.empty : t.proposals.emptyClosed}</Empty>
        : open
          ? <ul className="space-y-3">{proposals.map((proposal) => <ProposalCard key={proposal.id} proposal={proposal} daysLeft={Math.ceil((Date.parse(proposal.deadline) - now) / DAY)} userId={user?.id ?? null} canReject={can(user, "board:proposal:any")} />)}</ul>
          : <ul className="panel p-2">{proposals.map((proposal) => <ClosedRow key={proposal.id} proposal={proposal} t={t} lang={lang} now={now} />)}</ul>}
      <Pagination page={page} last={last} href={href} t={t} />
    </>
  );
}

function ClosedRow({ proposal, t, lang, now }: { proposal: Proposal; t: Dictionary; lang: Lang; now: number }) {
  const { name, status, boardId, closeNote, raised, goal, finishTime } = proposal;
  const built = status === "BUILT" && boardId;
  return (
    <li className={cn("relative flex items-start gap-3 px-3 py-3", built && "wash")}>
      <Mark icon={built ? boardIcon(name) ?? LayoutGrid : status === "REJECTED" ? X : RotateCcw} tone={built ? (boardId % 8) + 1 : status === "REJECTED" ? 8 : 7} />
      <div className="min-w-0 flex-1">
        <h3 className="font-semibold wrap-anywhere">{built ? <Link href={`/board/${boardId}`} className="after:absolute after:inset-0">{name}</Link> : name}</h3>
        <p className="text-sm text-muted tabular-nums">{t.proposals.progress(raised, goal)}{finishTime && <> · {timeAgo(finishTime, lang, now)}</>}</p>
        {status === "REJECTED" && closeNote && <p className="mt-1 text-sm text-muted wrap-anywhere">{closeNote}</p>}
      </div>
      <span className={cn("shrink-0 rounded-drop bg-raised px-2.5 py-1 text-[13px] font-medium", built ? "text-ok" : "text-muted")}>{t.proposals.status[status]}</span>
    </li>
  );
}

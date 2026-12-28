import { Award, Check, Gem, Gift, Hammer, HandCoins, Heart, History, LayoutGrid, MessageCircle, PencilLine, RotateCcw, Sparkles, Sprout, Sun, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Heading } from "@/components/ui/heading";
import { BrickIcon } from "@/components/brick/brick-icon";
import { FeedSkeleton } from "@/components/post/feed";
import { Pagination } from "@/components/post/pagination";
import { Columns } from "@/components/shell/columns";
import { Await } from "@/components/ui/await";
import { buttonStyles } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";
import { Mark } from "@/components/ui/mark";
import { PageTitle } from "@/components/ui/page-title";
import { UserName } from "@/components/ui/user-name";
import { getBrickLogs, getMyBricks } from "@/lib/api/bricks";
import { getTreasuresToday } from "@/lib/api/extras";
import { getCurrentUser, PAGE_SIZE, requestTime, toLogin } from "@/lib/api/queries";
import { displayName } from "@/lib/api/types";
import type { BrickLog, BrickReason } from "@/lib/bricks";
import type { Dictionary, Lang } from "@/lib/i18n/dictionaries";
import { eggsWords } from "@/lib/i18n/features/eggs";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { cn, pageNumber, timeAgo } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).nav.bricks, robots: { index: false } };
}

export default async function BricksPage({ searchParams }: PageProps<"/[lang]/bricks">) {
  const t = await getDictionary();
  return (
    <Columns>
      <PageTitle icon={BrickIcon} intro={t.bricks.intro}>{t.nav.bricks}</PageTitle>
      <Await fallback={<FeedSkeleton rows={2} />}><Bricks searchParams={searchParams} /></Await>
    </Columns>
  );
}

const ICONS: Record<BrickReason, LucideIcon> = {
  WELCOME: Sparkles, CHECK_IN: Sun, POST: PencilLine, REPLY: MessageCircle, LIKED: Heart, UNDO: RotateCcw, RESTORED: RotateCcw, GRANT: Award, TIP_OUT: Gift, TIP_IN: Gift, BACK: LayoutGrid, REFUND: RotateCcw, BOUNTY: HandCoins, BOUNTY_WON: HandCoins, BOUNTY_BACK: RotateCcw, TREASURE: Gem,
};

/** 同一类的事用同一种颜色，扫一眼就能分出来 */
const TONES: Record<BrickReason, number | undefined> = { WELCOME: undefined, CHECK_IN: undefined, POST: 3, REPLY: 7, LIKED: 4, UNDO: 8, RESTORED: 5, GRANT: 2, TIP_OUT: 6, TIP_IN: 6, BACK: 1, REFUND: 1, BOUNTY: 2, BOUNTY_WON: 2, BOUNTY_BACK: 2, TREASURE: 2 };

async function Bricks({ searchParams }: Pick<PageProps<"/[lang]/bricks">, "searchParams">) {
  const [query, user, t, lang, now] = await Promise.all([searchParams, getCurrentUser(), getDictionary(), getLang(), requestTime()]);
  if (!user) return toLogin("/bricks");
  const page = pageNumber(query.page);
  const [mine, { logs, totalRows }, gold] = await Promise.all([getMyBricks(), getBrickLogs(page), getTreasuresToday()]);
  const last = Math.max(1, Math.ceil(totalRows / PAGE_SIZE));
  const href = (n: number) => (n > 1 ? `/bricks?page=${n}` : "/bricks");
  if (page > last) redirect(href(last));
  return (
    <div className="space-y-4">
      {page === 1 && (
        <>
          <section className="panel flex flex-wrap items-center gap-x-4 gap-y-4 p-5 sm:p-6">
            <span aria-hidden className="tint-signal pebble grid size-16 shrink-0 place-items-center"><BrickIcon className="size-9" /></span>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-baseline gap-x-2"><span className="sr-only">{t.bricks.balance} </span><strong className={cn("font-display leading-none font-extrabold tabular-nums", mine.balance > 999_999 ? "text-3xl" : "text-[2.75rem]")}>{mine.balance.toLocaleString("en-US")}</strong><span className="font-semibold text-muted">{t.bricks.unit}</span></p>
              <p className="mt-1.5 text-[15px] text-muted">{[mine.streak > 1 && t.bricks.streak(mine.streak), t.bricks.tomorrow(mine.nextCheckIn)].filter(Boolean).join(lang === "zh" ? "，" : ". ")}</p>
            </div>
            <Link href="/proposals" className={buttonStyles({ variant: "signal", className: "max-sm:w-full" })}><Hammer className="size-[18px]" aria-hidden />{t.bricks.use}</Link>
          </section>
          <section aria-labelledby="earn" className="panel p-5 sm:p-6">
            <Heading id="earn" icon={Sprout} tone={5}>{t.bricks.earn}</Heading>
            <ul className="mt-3 grid gap-x-8 gap-y-3 sm:grid-cols-2">
              {mine.rules.map(({ reason, amount, dailyLimit, doneToday }) => {
                const Icon = ICONS[reason];
                const full = doneToday >= dailyLimit;
                return (
                  <li key={reason} className="flex items-center gap-3">
                    <Mark icon={full ? Check : Icon} tone={full ? 5 : TONES[reason]} className="size-9" />
                    <span className="min-w-0 flex-1 font-medium">{t.bricks.reasons[reason]} <span className="font-normal text-muted">{t.bricks.each(amount)}</span></span>
                    <span className="shrink-0 text-sm text-muted tabular-nums">{full ? t.bricks.full : t.bricks.today(doneToday, dailyLimit)}</span>
                  </li>
                );
              })}
              {gold.hidden > 0 && (
                <li className="flex items-center gap-3">
                  <Mark icon={Gem} tone={2} className="size-9" />
                  <span className="min-w-0 flex-1 font-medium">{eggsWords[lang].treasure} <span className="font-normal text-muted">{eggsWords[lang].leftMine(gold.left)}</span></span>
                </li>
              )}
            </ul>
          </section>
        </>
      )}
      <section aria-labelledby="log">
        <Heading id="log" icon={History} tone={2} className="mb-3 px-1">{t.bricks.log}</Heading>
        {logs.length ? <ul className="panel p-2">{logs.map((log) => <LogRow key={log.id} log={log} t={t} lang={lang} now={now} />)}</ul> : <Empty pet="builder" icon={BrickIcon}>{t.bricks.emptyLog}</Empty>}
        <Pagination page={page} last={last} href={href} t={t} />
      </section>
    </div>
  );
}

function LogRow({ log, t, lang, now }: { log: BrickLog; t: Dictionary; lang: Lang; now: number }) {
  const { reason, refId, note, other, amount, createTime, balanceAfter } = log;
  const Icon = ICONS[reason];
  const about = reason === "BACK" || reason === "REFUND" ? "/proposals" : ["POST", "REPLY", "LIKED", "TIP_IN", "TIP_OUT", "BOUNTY", "BOUNTY_WON", "BOUNTY_BACK", "TREASURE"].includes(reason) && refId ? `/post/${refId}` : null;
  return (
    <li className="flex items-center gap-3.5 px-3 py-2.5">
      <Mark icon={Icon} tone={TONES[reason]} />
      <div className="min-w-0 flex-1 leading-snug">
        <p className="flex min-w-0 gap-1.5 font-medium"><span className="shrink-0">{t.bricks.reasons[reason]}</span>{other && <UserName className="font-normal text-muted">{displayName(other, t)}</UserName>}</p>
        <p className="flex min-w-0 gap-2 text-[13px] text-muted">
          <time dateTime={createTime} className="shrink-0">{timeAgo(createTime, lang, now)}</time>
          {note && (about ? <Link href={about} className="truncate hover:text-ink hover:underline">{note}</Link> : <span className="line-clamp-2 wrap-anywhere">{note}</span>)}
        </p>
      </div>
      <p className="shrink-0 text-right leading-snug tabular-nums"><span className={cn("block font-bold", amount > 0 && "text-ok")}>{amount > 0 ? `+${amount}` : `−${-amount}`}</span><span className="text-[13px] text-muted">{t.bricks.left(balanceAfter)}</span></p>
    </li>
  );
}

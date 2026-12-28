import { ChevronRight, Sparkles } from "lucide-react";
import { cookies } from "next/headers";
import Link from "next/link";
import { ReadyLink } from "@/components/ui/ready-link";
import { getYears } from "@/lib/api/extras";
import { getCurrentUser, requestTime } from "@/lib/api/queries";
import { yearWords } from "@/lib/i18n/features/year";
import { getLang } from "@/lib/i18n/server";
import { stripCard } from "@/components/home/strip-card";
import { cn } from "@/lib/utils";
import { ENOUGH, YEAR_CLOSED_COOKIE, yearInSeason } from "@/lib/year";
import { CloseInvite } from "./close-invite";

/** 首页上的一条：十二月和一月，话说得够多的人看得到自己的年度报告。收起来以后这一年不再出现。 */
export async function YearInvite({ place }: { /** wide 是电脑上的一整条，strip 是窄屏那一排里的一张 */ place: "wide" | "strip" }) {
  const year = yearInSeason(await requestTime());
  if (!year || !(await getCurrentUser()) || (await cookies()).get(YEAR_CLOSED_COOKIE)?.value === String(year)) return null;
  const [years, lang] = await Promise.all([getYears(), getLang()]);
  const times = years.find((item) => item.year === year)?.times ?? 0;
  if (times < ENOUGH) return null;
  const w = yearWords[lang];
  return (
    <section data-invite className={cn("panel relative flex items-center", place === "wide" ? "gap-4 py-3.5 pr-2 pl-4 transition-shadow hover:shadow-lift max-lg:hidden" : cn(stripCard, "gap-3 py-2 pl-3"))}>
      <span aria-hidden data-shape="1" className={cn("year-coin pebble grid shrink-0 place-items-center font-display text-xl font-extrabold", place === "wide" ? "size-13" : "size-12 text-lg")}>{`’${String(year).slice(2)}`}</span>
      <div className="min-w-0 flex-1">
        <h2 className={cn("leading-snug font-bold", place === "strip" && "line-clamp-2 text-[15px] text-balance")}><ReadyLink href={`/year/${year}`} className="cover after:absolute after:inset-0 after:rounded-panel">{w.invite(year)}</ReadyLink></h2>
        <p className={cn("text-sm text-muted", place === "strip" && "truncate")}>{w.inviteNote(times)}</p>
      </div>
      <CloseInvite year={year} aside={place === "strip"} />
    </section>
  );
}

/** 自己的个人页上一直都有，去看话说得够多的最近一年。 */
export async function YearLink() {
  const [years, lang] = await Promise.all([getYears(), getLang()]);
  const latest = years.find(({ times }) => times >= ENOUGH);
  if (!latest) return null;
  return (
    <Link href={`/year/${latest.year}`} className="mt-4 inline-flex min-h-9 items-center gap-1.5 rounded-drop bg-raised px-3 py-1.5 text-sm font-semibold transition-colors hover:bg-rule">
      <Sparkles className="size-4 text-muted" aria-hidden />{yearWords[lang].report(latest.year)}<ChevronRight className="size-3.5 text-muted" aria-hidden />
    </Link>
  );
}

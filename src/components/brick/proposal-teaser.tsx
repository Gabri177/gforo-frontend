import { ChevronRight } from "lucide-react";
import { ReadyLink } from "@/components/ui/ready-link";
import { ApiError } from "@/lib/api/backend";
import { getOpenProposals } from "@/lib/api/queries";
import { getDictionary } from "@/lib/i18n/server";
import { boardColor, cn } from "@/lib/utils";
import { BrickIcon } from "./brick-icon";
import { BrickWall } from "./brick-wall";

/** 引到“提议新板块”。aside 是首页右边的小卡片，顺便给出最接近建成的两个；strip 是板块页上面的一条。 */
export async function ProposalTeaser({ place }: { place: "aside" | "strip" }) {
  const t = await getDictionary();
  const data = await getOpenProposals().catch((error) => {
    if (error instanceof ApiError) return null;
    throw error;
  });
  if (!data) return null;
  const { proposals, totalRows } = data;
  return (
    <ReadyLink href="/proposals" className={cn("panel group block transition-shadow hover:shadow-lift", place === "aside" ? "p-4" : "mb-4 p-3 sm:px-4")}>
      <span className="flex items-center gap-3">
        <span aria-hidden className="tint-signal pebble grid size-11 shrink-0 place-items-center"><BrickIcon className="size-6" /></span>
        <span className="min-w-0 flex-1 leading-snug"><span className="block font-bold">{t.proposals.teaser}</span><span className="block text-sm text-muted">{t.proposals.teaserHint}</span></span>
        {place === "strip" && totalRows > 0 && <span className="shrink-0 text-sm text-muted tabular-nums max-sm:hidden">{t.proposals.ongoing(totalRows)}</span>}
        <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
      </span>
      {place === "aside" && proposals.map(({ id, name, raised, goal }) => (
        <span key={id} className="mt-4 block">
          <span className="mb-1.5 flex items-baseline justify-between gap-3 text-sm"><span className="truncate font-semibold">{name}</span><span className="shrink-0 text-muted tabular-nums">{raised} / {goal}</span></span>
          <BrickWall ratio={raised / goal} color={boardColor(id)} />
        </span>
      ))}
    </ReadyLink>
  );
}

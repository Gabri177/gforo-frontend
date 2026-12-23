import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { buttonStyles } from "@/components/ui/button";
import { ReadyLink } from "@/components/ui/ready-link";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { cn } from "@/lib/utils";

function pagesToShow(page: number, last: number): (number | "gap")[] {
  const wanted = [1, page - 1, page, page + 1, last].filter((n) => n >= 1 && n <= last);
  const pages = [...new Set(wanted)].sort((a, b) => a - b);
  return pages.flatMap((n, i) => (i > 0 && n - pages[i - 1] > 1 ? ["gap" as const, n] : [n]));
}

type Props = { page: number; last: number; href: (page: number) => string; label?: (page: number) => ReactNode; t: Dictionary };

export function Pagination({ page, last, href, label, t }: Props) {
  if (last <= 1) return null;
  // 楼层范围比较宽，手机上只留第一页、这一页和最后一页，保证排得下一行
  const narrow = (n: number | "gap") => label && (n === "gap" || (n !== page && n !== 1 && n !== last)) && "max-sm:hidden";
  const link = buttonStyles({ size: "sm", className: "h-10 min-w-10 px-3 tabular-nums aria-[current=page]:[--fill:color-mix(in_srgb,var(--ink)_8%,transparent)] aria-[current=page]:[--rim:transparent]" });
  return (
    <nav aria-label={t.feed.pagination} className="mt-5 flex flex-wrap items-center justify-center gap-1.5">
      {page > 1 && <ReadyLink href={href(page - 1)} rel="prev" aria-label={t.feed.prev} className={link}><ChevronLeft className="size-4" aria-hidden /></ReadyLink>}
      {pagesToShow(page, last).map((n, i) =>
        n === "gap" ? <span key={`gap-${i}`} aria-hidden className={cn("px-1 text-muted", narrow(n))}>…</span>
          : <ReadyLink key={n} href={href(n)} aria-current={n === page ? "page" : undefined} className={cn(link, narrow(n))}>{label ? label(n) : n}</ReadyLink>,
      )}
      {page < last && <ReadyLink likely href={href(page + 1)} rel="next" aria-label={t.feed.next} className={link}><ChevronRight className="size-4" aria-hidden /></ReadyLink>}
    </nav>
  );
}

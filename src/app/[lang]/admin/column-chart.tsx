import type { CSSProperties } from "react";
import type { Icon } from "@/components/ui/mark";
import { cn } from "@/lib/utils";
import { Heading } from "./heading";

type Props = { icon: Icon; tone: number; title: string; note: string; table: string; empty: string; data: { label: string; value: number }[] };

/** 只有一组数的柱状图。最高的和最后一根标出数字，其余的鼠标移上去或者按 Tab 键能看到，也能展开成表格。 */
export function ColumnChart({ icon, tone, title, note, table, empty, data }: Props) {
  const top = Math.max(0, ...data.map(({ value }) => value));
  const highest = data.findLastIndex(({ value }) => value === top);
  return (
    <section aria-label={title} style={{ "--bar": `var(--line-${tone})` } as CSSProperties} className="panel min-w-0 p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3"><Heading icon={icon} tone={tone}>{title}</Heading><span className="shrink-0 text-[13px] text-muted">{note}</span></div>
      {top === 0 ? <p className="grid h-40 place-items-center text-muted">{empty}</p> : (
        <>
          <ul className="mt-4 flex h-36 items-stretch border-b border-rule">
            {data.map(({ label, value }, index) => (
              <li key={`${label}-${index}`} tabIndex={0} aria-label={`${label}: ${value}`} className="group relative flex min-w-0 flex-1 flex-col items-center justify-end rounded-t-lg focus-visible:-outline-offset-2">
                <span aria-hidden className={cn("mb-1 text-xs font-semibold tabular-nums", index !== highest && index !== data.length - 1 && "invisible")}>{value.toLocaleString("en-US")}</span>
                <span aria-hidden className="block w-[min(24px,62%)] shrink-0 [border-radius:58%_42%_0_0/9px_12px_0_0] bg-(--bar) transition-opacity group-hover:opacity-80" style={{ height: `${value ? Math.max(1.5, (value / top) * 78) : 0}%` }} />
                <span aria-hidden className="pointer-events-none absolute -top-2 z-10 hidden rounded-drop bg-ink px-3 py-1 text-xs whitespace-nowrap text-bg group-hover:block group-focus-visible:block"><strong className="tabular-nums">{value.toLocaleString("en-US")}</strong> {label}</span>
              </li>
            ))}
          </ul>
          <ol aria-hidden className="mt-1.5 flex text-center text-[11px] text-muted tabular-nums">{data.map(({ label }, index) => <li key={`${label}-${index}`} className="min-w-0 flex-1"><span className={cn("block whitespace-nowrap", data.length > 8 && index % 2 === 0 && "max-sm:invisible")}>{label}</span></li>)}</ol>
          <details className="mt-3 text-sm text-muted">
            <summary className="inline-block cursor-pointer py-1 font-medium hover:text-ink">{table}</summary>
            <table className="mt-1 w-full tabular-nums"><tbody>{data.map(({ label, value }, index) => <tr key={`${label}-${index}`} className="border-t border-rule"><th scope="row" className="py-1.5 text-left font-normal">{label}</th><td className="py-1.5 text-right text-ink">{value.toLocaleString("en-US")}</td></tr>)}</tbody></table>
          </details>
        </>
      )}
    </section>
  );
}

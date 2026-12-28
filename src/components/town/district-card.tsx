"use client";

import { ArrowRight, MessageCircle, PenLine } from "lucide-react";
import { BoardGlyph } from "@/components/board/board-glyph";
import { BrickIcon } from "@/components/brick/brick-icon";
import { buttonStyles } from "@/components/ui/button";
import { ReadyLink } from "@/components/ui/ready-link";
import { townWords } from "@/lib/i18n/features/town";
import { useLang } from "@/lib/i18n/client";
import { growth, type Plot } from "@/lib/town/city";
import { boardColor, boardTint, firstLetter, timeUntil } from "@/lib/utils";

/** 还差这么多句时，说差几句只会让人泄气，改说盖了几成 */
const MANY = 300;

export const DistrictTitle = ({ plot: { district } }: { plot: Plot }) => (
  <p className="flex min-w-0 items-center gap-3 pl-2 text-xl font-extrabold md:pl-3">
    <span aria-hidden className="pebble grid size-11 shrink-0 place-items-center" style={{ background: boardTint(district.id), color: boardColor(district.id) }}><BoardGlyph name={district.name} fallback={firstLetter(district.name)} className="size-5.5" /></span>
    <span className="min-w-0 wrap-anywhere">{district.name}</span>
  </p>
);

/** 一片街区：这一周靠什么长起来的，离下一层还差多少，然后走进去。 */
export function DistrictCard({ plot: { district, look }, now }: { plot: Plot; now: number }) {
  const lang = useLang();
  const w = townWords[lang];
  const { level, need, ratio } = growth(district);
  const color = boardColor(district.id);
  const lately = [[PenLine, w.posts, district.latelyPosts], [MessageCircle, w.replies, district.latelyReplies], [BrickIcon, w.bricks, district.latelyBricks]] as const;
  const note = look === "wood" ? w.wood : look === "shut" ? w.shut : look === "tent" ? w.tent(timeUntil(district.closeTime!, lang, now)) : null;
  return (
    <>
      {note && <p className="mb-4 text-muted">{note}</p>}
      <div className="flex items-center gap-5">
        <Floors level={level} color={color} building={look !== "shut" && need > 0 ? ratio : 0} />
        <div className="min-w-0 flex-1">
          {look !== "shut" && <p className="leading-snug font-semibold">{need > MANY ? w.partly(Math.floor(ratio * 100)) : need > 0 ? w.need(need) : w.top}</p>}
          <p className="mt-0.5 text-sm text-muted tabular-nums">{level > 0 && `${w.floors(level)} · `}{w.talk(String(district.posts), String(district.replies))}</p>
          {lately.some(([, , count]) => count > 0) ? (
            <>
              <p className="mt-4 text-sm font-semibold text-muted">{w.week}</p>
              <ul className="mt-1.5 flex flex-wrap gap-2">
                {lately.filter(([, , count]) => count > 0).map(([Icon, label, count], i) => (
                  <li key={label} className="settle-in flex items-center gap-1.5 rounded-drop px-3 py-1.5 text-sm tabular-nums" style={{ background: boardTint(district.id), animationDelay: `${160 + i * 90}ms` }}><Icon className="size-4" aria-hidden /><b>+{count}</b>{label}</li>
                ))}
              </ul>
            </>
          ) : look !== "shut" && <p className="mt-3 text-sm text-muted">{w.quietWeek}</p>}
        </div>
      </div>
      <ReadyLink href={`/board/${district.id}`} className={buttonStyles({ variant: "signal", size: "lg", className: "mt-6 w-full" })}>{w.enter}<ArrowRight className="size-5" aria-hidden /></ReadyLink>
    </>
  );
}

/** 楼有几层就码几块石头，最上面那一层正在往上涨 */
function Floors({ level, color, building }: { level: number; color: string; building: number }) {
  return (
    <span aria-hidden className="town-floors" style={{ "--c": color } as React.CSSProperties}>
      {building > 0 && <i data-next style={{ "--level": building } as React.CSSProperties} />}
      {Array.from({ length: level }, (_, i) => <i key={i} style={{ width: `${70 + ((i * 37) % 30)}%`, animationDelay: `${(level - i) * 45}ms` }} />)}
    </span>
  );
}

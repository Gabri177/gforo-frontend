"use client";

import { useCallback, useRef, useState, type MouseEvent } from "react";
import { HereCard } from "@/components/ui/here-card";
import { useLang } from "@/lib/i18n/client";
import { townWords } from "@/lib/i18n/features/town";
import { middle, type Source } from "@/lib/source";
import { SIDE } from "@/lib/town/pixels";
import type { Season } from "@/lib/town/types";
import { floorCount, monthName } from "@/lib/utils";

/** 画完的画，一个月一张，挂成一排。点一下走近看。 */
export function Gallery({ finished }: { finished: Season[] }) {
  const lang = useLang();
  const w = townWords[lang];
  const from = useRef<Source>({ x: 0, y: 0, element: null });
  const [shown, setShown] = useState(finished[0]);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const look = (one: Season, event: MouseEvent<HTMLElement>) => {
    from.current = { ...middle(event.currentTarget), element: event.currentTarget };
    setShown(one);
    setOpen(true);
  };
  const picture = ({ season }: Season) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/town/picture/${season}`} alt={w.picture(monthName(season, lang))} width={SIDE * 8} height={SIDE * 8} loading="lazy" decoding="async" />
  );
  return (
    <section aria-labelledby="gallery-title" className="gallery-wall">
      <h3 id="gallery-title" className="font-bold">{w.finished}</h3>
      <ul className="gallery no-scrollbar">
        {finished.map((one, i) => (
          <li key={one.season}>
            <button type="button" onClick={(event) => look(one, event)} className="gallery-frame" data-shape={i % 3}>{picture(one)}</button>
            <p className="mt-2 text-center text-sm font-semibold tabular-nums">{monthName(one.season, lang)}</p>
          </li>
        ))}
      </ul>
      <HereCard open={open} onClose={close} from={from} title={w.picture(monthName(shown.season, lang))} header={<p className="pl-2 text-xl font-extrabold md:pl-3">{monthName(shown.season, lang)}</p>}>
        <div className="gallery-frame large">{picture(shown)}</div>
        <p className="mt-4 text-center text-muted tabular-nums">{w.paintedInAll(floorCount(shown.painted, lang))}</p>
      </HereCard>
    </section>
  );
}

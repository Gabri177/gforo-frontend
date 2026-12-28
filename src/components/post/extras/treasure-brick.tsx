"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { flyBricks } from "@/components/brick/fly";
import { useUnread } from "@/components/shell/unread";
import { useActionError } from "@/components/use-action-error";
import { useIntent } from "@/components/use-intent";
import { claimTreasure, lookForTreasure } from "@/lib/actions/bricks";
import type { TreasurePeek as Peek } from "@/lib/api/extras";
import { attempt } from "@/lib/attempt";
import { useLang } from "@/lib/i18n/client";
import { eggsWords } from "@/lib/i18n/features/eggs";
import { cn } from "@/lib/utils";
import { GoldenBrick } from "./golden-brick";
import { usePostLive } from "./post-live";

const GONE = 70170;

const shown = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)].filter((element) => element.offsetParent !== null);

/**
 * 从哪一层的上边探出头来：同一天、同一页总在同一个地方。左边有一段连着上一层，避开。
 * 第一层上面紧挨着“几层回复”，也避开；一共就一层，或者还没人回复，就从主楼的下边探出来。
 */
function placeOf(spot: number) {
  const floors = shown(".floors > .floor").slice(1);
  const host = floors.length ? floors[spot % floors.length] : shown("article.hero")[0];
  return host && { host, down: !floors.length, left: 46 + (Math.floor(spot / 7) % 34) };
}

export function TreasureBrick({ postId, peek: first }: { postId: number; peek: Peek | null }) {
  const w = eggsWords[useLang()];
  const showError = useActionError();
  const { reload } = useUnread();
  const [peek, setPeek] = useState(first);
  const [place, setPlace] = useState<ReturnType<typeof placeOf>>();
  const [near, setNear] = useState(false);
  const [busy, setBusy] = useState(false);
  const spot = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const open = peek !== null && !peek.mine && peek.finder === null;
  const { found } = usePostLive(postId, { on: open });

  // 从“登录后才看得见”过来的：这里正好没有，也说一声，不让人白等
  useIntent("treasure", first === null, () => toast(w.notThisPost));

  useEffect(() => {
    if (!peek) return;
    const frame = requestAnimationFrame(() => setPlace(placeOf(peek.spot)));
    return () => cancelAnimationFrame(frame);
  }, [peek]);

  useEffect(() => {
    if (!spot.current) return;
    // 滑到屏幕中间那一段才探头，滑走了又缩回去
    const watcher = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), { rootMargin: "-14% 0px -24% 0px" });
    watcher.observe(spot.current);
    return () => watcher.disconnect();
  }, [place]);

  // 别人刚刚挖走了
  const look = useEffectEvent((now: Peek | null) => { if (now && !busy) setPeek(now); });
  useEffect(() => { if (found) lookForTreasure(postId).then((now) => look(now), () => { /* 点了才知道已经没了 */ }); }, [found, postId]);

  const claim = async () => {
    if (busy || !peek) return;
    setBusy(true);
    const result = await attempt(claimTreasure(postId));
    if (result.ok) {
      const picture = button.current?.querySelector("svg");
      const landed = () => { reload(); toast.success(w.dug(result.data.amount), { description: w.dugNote }); };
      if (picture) flyBricks(picture.getBoundingClientRect(), picture, landed); else landed();
      setPeek({ ...peek, mine: true });
    } else if (result.code === GONE) {
      const now = await lookForTreasure(postId).catch(() => null);
      toast(w.tooLate(now?.finder ?? w.someone));
      if (now) setPeek(now);
    } else showError(result, () => void claim());
    setBusy(false);
  };

  if (!peek || !place) return null;
  const said = peek.mine ? w.dugHere(peek.amount) : peek.finder !== null ? w.takenBy(peek.finder || w.someone) : null;
  return createPortal(
    <>
      <span ref={spot} aria-hidden className={cn("pointer-events-none absolute left-1/2 size-px", place.down ? "bottom-0" : "top-0")} />
      {said === null
        ? <button ref={button} type="button" onClick={() => void claim()} aria-label={w.brick} title={w.brick} aria-busy={busy || undefined} data-near={near || undefined} data-down={place.down || undefined} style={{ left: `${place.left}%` }} className="gold px-2 py-2"><GoldenBrick glint className="h-8 w-auto drop-shadow-sm" /></button>
        : <p data-near={near || undefined} data-down={place.down || undefined} style={{ right: "8%" }} className={cn("gold max-w-[70%] truncate rounded-drop bg-raised px-3 text-xs text-muted", place.down ? "pt-2.5 pb-1" : "pt-1 pb-2.5")}>{said}</p>}
    </>,
    place.host,
  );
}

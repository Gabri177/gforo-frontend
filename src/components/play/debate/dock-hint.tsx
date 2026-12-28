"use client";

import type { CSSProperties } from "react";
import { SIDE_COLOR, sideName, SIDES, type DebateView } from "@/lib/debate";
import { useLang } from "@/lib/i18n/client";
import { debateWords } from "@/lib/i18n/features/debate";
import { useSide } from "./use-side";

/** 回复框上面的一行：你站在哪边，还没选就在这里选。选了，自己说的话旁边会标上。不选也能回复。选完光标回到输入框，接着写。 */
export function DebateHint({ postId, view: fromServer }: { postId: number; view: DebateView }) {
  const w = debateWords[useLang()];
  const { view, take, pending, picking } = useSide(postId, fromServer);
  const { mine } = view;
  if (view.score.over) return null;
  if (mine) return <p className="arena-line pop mb-2 flex w-fit max-w-full items-center gap-2 rounded-stream px-4 py-2 text-[15px] font-medium" style={{ "--side": SIDE_COLOR[mine] } as CSSProperties}><span aria-hidden className="pebble size-3 shrink-0" style={{ background: SIDE_COLOR[mine] }} /><span className="truncate">{w.dockOn(sideName(view, mine))}</span></p>;
  return (
    <div role="group" aria-label={w.dockAsk} className="mb-2 flex flex-wrap items-center gap-2 pl-2 text-[15px]">
      <span className="font-medium">{w.dockAsk}</span>
      {SIDES.map((side) => <button key={side} type="button" disabled={pending} aria-busy={picking === side || undefined} onClick={(event) => { const form = event.currentTarget.form; take(side, () => form?.querySelector("textarea")?.focus({ preventScroll: true })); }} className="arena-chip max-w-[70vw] sm:max-w-60" data-quiet style={{ "--side": SIDE_COLOR[side] } as CSSProperties}><span className="truncate">{sideName(view, side)}</span></button>)}
    </div>
  );
}

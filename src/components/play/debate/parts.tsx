import { Swords } from "lucide-react";
import type { CSSProperties } from "react";
import { percents, shareOf, SIDE_COLOR, sideName, speakerKey, type DebateCard, type DebateView } from "@/lib/debate";
import { debateWords } from "@/lib/i18n/features/debate";
import type { PlayParts } from "@/lib/play";
import { timeUntil } from "@/lib/utils";
import { DebateBox } from "./box";
import { DebateHint } from "./dock-hint";

export const parts: PlayParts<DebateView, DebateCard> = {
  Box: ({ postId, view, loginHref, closed, lang, now }) => (
    <DebateBox postId={postId} view={view} loginHref={loginHref} closed={closed} ends={view.deadline && debateWords[lang].ends(timeUntil(view.deadline, lang, now))} />
  ),
  // 两边的名字，中间一小条看得出谁多
  Tag: ({ card: { a, b, votesA, votesB, over }, lang }) => {
    const share = shareOf({ a: votesA, b: votesB });
    return (
      <span title={`${debateWords[lang].label}: ${a} ${debateWords[lang].versus} ${b}`} className="flex max-w-full min-w-0 items-center gap-1.5 rounded-drop bg-(--line-6)/12 px-2 py-0.5 text-xs font-semibold">
        <Swords className="size-3.5 shrink-0 text-(--line-6)" strokeWidth={2.6} aria-hidden /><span className="max-w-24 truncate">{a}</span>
        <span aria-hidden className="tube flex h-1.5 w-9 shrink-0" style={{ background: SIDE_COLOR.B, opacity: over ? 0.55 : 1 }}><span style={{ width: `${share * 100}%`, background: SIDE_COLOR.A }} /></span>
        <span className="max-w-24 truncate">{b}</span>
      </span>
    );
  },
  FloorMark: ({ view, floor, lang }) => {
    const side = view.sides[speakerKey(floor.author)];
    if (!side) return null;
    const name = sideName(view, side);
    return <span data-said={floor.id} title={debateWords[lang].on(name)} className="arena-line max-w-36 truncate rounded-drop px-2 py-0.5 text-xs font-semibold" style={{ "--side": SIDE_COLOR[side], color: `color-mix(in srgb, ${SIDE_COLOR[side]} 78%, var(--ink))` } as CSSProperties}>{name}</span>;
  },
  DockHint: ({ postId, view }) => <DebateHint postId={postId} view={view} />,
  notice: (title, content, lang) => {
    if (title !== "DEBATE_OVER") return null;
    const w = debateWords[lang];
    const [a, b] = [Number(content.votesA) || 0, Number(content.votesB) || 0];
    const side = a >= b ? "A" : "B";
    const name = String((a >= b ? content.a : content.b) ?? "");
    const text = !(a + b) ? w.noticeEmpty : a === b ? w.noticeTie : content.side === side ? w.noticeMine(name, percents({ a, b })[side]) : w.noticeWon(name, Math.abs(a - b));
    return { text, quote: String(content.title ?? "") || undefined, icon: Swords, tone: 6 };
  },
};

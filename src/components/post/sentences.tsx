"use client";

import { MessageSquareQuote, X } from "lucide-react";
import { Popover } from "radix-ui";
import { useEffect, useEffectEvent, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Avatar } from "@/components/ui/avatar";
import { UserName } from "@/components/ui/user-name";
import { useLang } from "@/lib/i18n/client";
import { readingWords } from "@/lib/i18n/features/reading";
import { glow, play } from "@/lib/motion";
import { findSentences, lettersOf, QUOTE_MAX } from "@/lib/sentences";
import { cn } from "@/lib/utils";
import { useFloor } from "./floor-client";

/** 一条段评。text 是压成一行的内容。 */
export type SentenceNote = { id: number; quote: string; name: string; avatar: string | null; text: string };
type Spot = { quote: string; notes: SentenceNote[]; x: number; y: number };

const canHighlight = () => typeof CSS !== "undefined" && "highlights" in CSS && typeof Highlight !== "undefined";

/** 所有楼的划线合在一起画，每层各管各的那几段。 */
const lines = new Map<string, Range[]>();
function draw(name: string, key: string, ranges: Range[]) {
  if (!canHighlight()) return;
  const id = `${name}:${key}`;
  if (ranges.length) lines.set(id, ranges); else lines.delete(id);
  const all = [...lines].filter(([other]) => other.startsWith(`${name}:`)).flatMap(([, part]) => part);
  if (all.length) CSS.highlights.set(name, new Highlight(...all)); else CSS.highlights.delete(name);
}

/** 选的那句话流到回复框上面。回复框是刚打开的，等它出来 */
function flowTo(selector: string, start: DOMRect) {
  const until = performance.now() + 1500;
  const follow = () => {
    const target = document.querySelector<HTMLElement>(selector);
    if (!target) return performance.now() < until ? void requestAnimationFrame(follow) : undefined;
    const end = target.getBoundingClientRect();
    play(target, [{ translate: `${start.left - end.left}px ${Math.max(-innerHeight, start.top - end.top)}px`, scale: "0.8", opacity: 0.5 }, { translate: "0px 0px", scale: "1", opacity: 1 }], { duration: 640, spring: true });
  };
  requestAnimationFrame(follow);
}

/** 正文外面包一层：选中一句话，旁边冒出“评这句”；被评过的句子下面有一道水线，末尾的小数字点开就能看。 */
export function Sentences({ notes, loginHref, canComment, children }: { notes: SentenceNote[]; loginHref: string | null; canComment: boolean; children: ReactNode }) {
  const w = readingWords[useLang()];
  const uid = useId();
  const root = useRef<HTMLDivElement>(null);
  const { mode, setMode, floorId } = useFloor();
  const [spots, setSpots] = useState<Spot[]>([]);
  const [picked, setPicked] = useState<{ text: string; x: number; y: number; below: boolean } | null>(null);
  const asking = mode.kind === "reply" ? mode.quote ?? null : null;

  const locate = useEffectEvent(() => {
    const element = root.current;
    if (!element) return;
    const groups = new Map<string, SentenceNote[]>();
    for (const note of notes) groups.set(lettersOf(note.quote), [...(groups.get(lettersOf(note.quote)) ?? []), note]);
    const found = [...groups.values()];
    const ranges = findSentences(element, found.map(([first]) => first.quote));
    const frame = element.getBoundingClientRect();
    draw("sentence", uid, ranges.filter((range) => range !== null));
    setSpots(found.flatMap((group, index) => {
      const boxes = ranges[index]?.getClientRects();
      const end = boxes?.[boxes.length - 1];
      return end ? [{ quote: group[0].quote, notes: group, x: end.right - frame.left, y: end.top - frame.top + end.height / 2 }] : [];
    }));
  });
  const ids = notes.map(({ id }) => id).join();
  useEffect(() => {
    if (!ids || !root.current) return;
    // 图片加载、窗口变宽、剧透点开，句子的位置都会变
    const watcher = new ResizeObserver(() => locate());
    watcher.observe(root.current);
    return () => { watcher.disconnect(); draw("sentence", uid, []); };
  }, [ids, uid]);

  // 正在评的那一句一直亮着，写的时候知道说的是哪里
  useEffect(() => {
    const element = root.current;
    if (!asking || !element) return;
    draw("asking", uid, findSentences(element, [asking]).filter((range) => range !== null));
    return () => draw("asking", uid, []);
  }, [asking, uid]);

  const look = useEffectEvent(() => {
    const selection = getSelection();
    const element = root.current;
    if (!element || !selection || selection.isCollapsed || !selection.rangeCount) return setPicked(null);
    const range = selection.getRangeAt(0);
    const text = selection.toString().replace(/\s+/g, " ").trim();
    if (!element.contains(range.commonAncestorContainer) || text.length > QUOTE_MAX || lettersOf(text).length < 2 || !findSentences(element, [text])[0]) return setPicked(null);
    const boxes = [...range.getClientRects()].filter(({ width }) => width > 0);
    if (!boxes.length) return setPicked(null);
    // 手机选字时，系统自己的菜单在上面，所以放到下面
    const below = matchMedia("(pointer: coarse)").matches;
    const at = below ? boxes[boxes.length - 1] : boxes[0];
    setPicked({ text, below, x: Math.min(innerWidth - 70, Math.max(70, (at.left + at.right) / 2)), y: below ? at.bottom + 14 : at.top - 8 });
  });
  useEffect(() => {
    if (!canComment || loginHref) return;
    let timer = 0;
    const later = () => { clearTimeout(timer); timer = window.setTimeout(() => look(), 180); };
    const hide = () => setPicked(null);
    document.addEventListener("selectionchange", later);
    addEventListener("scroll", hide, { passive: true, capture: true });
    return () => { clearTimeout(timer); document.removeEventListener("selectionchange", later); removeEventListener("scroll", hide, { capture: true }); };
  }, [canComment, loginHref]);

  const ask = (quote: string, from: Element) => {
    const start = from.getBoundingClientRect();
    getSelection()?.removeAllRanges();
    setPicked(null);
    setMode({ kind: "reply", replyTo: null, name: null, quote });
    flowTo(`[data-quoting="${floorId ?? "op"}"]`, start);
  };

  return (
    <div ref={root} className="relative">
      {children}
      {spots.map((spot) => <SpotButton key={spot.quote} spot={spot} onAsk={canComment && !loginHref ? (from) => ask(spot.quote, from) : undefined} />)}
      {picked && createPortal(
        <button type="button" onPointerDown={(event) => event.preventDefault()} onClick={(event) => ask(picked.text, event.currentTarget)} style={{ left: picked.x, top: picked.y } as CSSProperties}
          className={cn("fixed z-40 -translate-x-1/2", !picked.below && "-translate-y-full")}>
          <span className="pop flex h-10 items-center gap-1.5 rounded-drop bg-ink px-4 text-[15px] font-semibold text-bg shadow-lift"><MessageSquareQuote className="size-4.5" aria-hidden />{w.comment}</span>
        </button>, document.body)}
    </div>
  );
}

function SpotButton({ spot, onAsk }: { spot: Spot; onAsk?: (from: Element) => void }) {
  const w = readingWords[useLang()];
  const [open, setOpen] = useState(false);
  const show = (id: number) => {
    setOpen(false);
    history.replaceState(history.state, "", `#r-${id}`);
    dispatchEvent(new HashChangeEvent("hashchange"));
    requestAnimationFrame(() => { const row = document.getElementById(`r-${id}`); row?.scrollIntoView({ block: "center", behavior: "smooth" }); glow(row, 1800); });
  };
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger data-no-quote aria-label={w.saidHere(spot.notes.length)} title={w.saidHere(spot.notes.length)} style={{ left: spot.x, top: spot.y }}
        className="pebble pop absolute z-1 -mt-5 -ml-1 grid h-5.5 min-w-5.5 place-items-center bg-signal px-1 text-[11px] leading-none font-bold text-on-signal tabular-nums transition-[scale] after:absolute after:-inset-2.5 hover:scale-115 aria-expanded:bg-ink aria-expanded:text-bg">{spot.notes.length}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content side="bottom" align="center" sideOffset={8} collisionPadding={12} aria-label={w.saidHere(spot.notes.length)} className="panel sheet z-40 w-88 max-w-[calc(100vw-24px)] p-3 shadow-lift outline-none">
          <p className="line-clamp-2 border-0 px-2 pt-1 text-sm text-muted wrap-anywhere">“{spot.quote}”</p>
          <ul className="no-scrollbar mt-1.5 max-h-64 overflow-y-auto overscroll-contain">
            {spot.notes.map((note) => (
              <li key={note.id}><button type="button" onClick={() => show(note.id)} className="wash flex w-full items-start gap-2.5 p-2 text-left">
                <Avatar src={note.avatar} name={note.name} className="size-8 text-xs" />
                <span className="min-w-0 flex-1 text-[15px] leading-snug"><UserName className="text-sm font-semibold">{note.name}</UserName><span className="line-clamp-3 wrap-anywhere">{note.text}</span></span>
              </button></li>
            ))}
          </ul>
          {onAsk && <button type="button" onClick={(event) => { setOpen(false); onAsk(event.currentTarget); }} className="mt-1 flex h-10 w-full items-center justify-center gap-1.5 rounded-drop bg-raised text-[15px] font-semibold hover:bg-signal/40"><MessageSquareQuote className="size-4.5" aria-hidden />{w.comment}</button>}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** 回复框上面：正在评哪一句。 */
export function Quoting({ quote, floorId, onDrop }: { quote: string; floorId: number | null; onDrop: () => void }) {
  const w = readingWords[useLang()];
  return (
    <p data-quoting={floorId ?? "op"} className="mb-2 flex items-start gap-2 rounded-stream bg-signal/18 py-2 pr-1.5 pl-3 text-[15px]">
      <MessageSquareQuote className="mt-0.5 size-4.5 shrink-0 text-award" aria-hidden />
      <span className="min-w-0 flex-1"><span className="sr-only">{w.quoting} </span><span className="line-clamp-2 wrap-anywhere">{quote}</span></span>
      <button type="button" onClick={onDrop} aria-label={w.dropQuote} title={w.dropQuote} className="pebble -my-1 grid size-8 shrink-0 place-items-center text-muted hover:bg-surface hover:text-ink"><X className="size-4" aria-hidden /></button>
    </p>
  );
}

/** 一条段评上面写着评的是哪一句，点了回到原文里的那句。 */
export function QuotedSentence({ quote, floorDomId }: { quote: string; floorDomId: string }) {
  const w = readingWords[useLang()];
  const show = () => {
    const text = document.querySelector(`#${floorDomId} [data-sentences]`);
    const range = text && findSentences(text, [quote])[0];
    if (!range) return document.getElementById(floorDomId)?.scrollIntoView({ behavior: "smooth", block: "start" });
    scrollTo({ top: scrollY + range.getBoundingClientRect().top - innerHeight / 3, behavior: "smooth" });
    draw("asking", "show", [range]);
    setTimeout(() => draw("asking", "show", []), 2600);
  };
  return <button type="button" onClick={show} title={w.goToSentence} className="mb-1 flex max-w-full items-center gap-1.5 text-left text-[13px] text-muted hover:text-ink"><MessageSquareQuote className="size-3.5 shrink-0 text-award" aria-hidden /><span className="sr-only">{w.quoteOf} </span><span className="truncate">{quote}</span></button>;
}

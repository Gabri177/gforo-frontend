"use client";

import { Check, Clock, Flag, PenLine, Undo2, X } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { AuthorLink } from "@/components/ui/author-link";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Area } from "@/components/ui/field";
import { Flow } from "@/components/ui/flow";
import { ResultDrop, Splash } from "@/components/ui/liquid";
import { Rolling } from "@/components/ui/rolling";
import { useActionError } from "@/components/use-action-error";
import { useIntent } from "@/components/use-intent";
import { finishStory, moreCandidates, removePassage, votePassage, writePassage } from "@/lib/actions/rounds";
import { displayName } from "@/lib/api/types";
import { attempt } from "@/lib/attempt";
import { draftKey, useDraft } from "@/lib/drafts";
import { useDictionary, useLang } from "@/lib/i18n/client";
import { relayWords } from "@/lib/i18n/features/relay";
import { keepDetail, rememberIntent, takeDetail } from "@/lib/intent";
import { drain, play, welcome } from "@/lib/motion";
import type { Passage, RelayView } from "@/lib/play-views";
import { cn, compactNumber, hasText, timeUntil } from "@/lib/utils";
import { RelayIcon } from "../play-icons";
import { useRefreshAt, useView } from "../use-view";
import { keepOrder, moveVote } from "./passages";

type Props = { postId: number; view: RelayView; userId: number | null; isAuthor: boolean; loginHref: string | null; closed: boolean; now: number };
type Doomed = { passage: Passage; chosen: boolean };

const LIMIT = 300;

export function RelayBox({ postId, view: fromServer, userId, isAuthor, loginHref, closed, now }: Props) {
  const t = useDictionary();
  const lang = useLang();
  const w = relayWords[lang];
  const { view, pending, act } = useView(fromServer);
  const { round, chapters, phase, story, mine, voted, candidates } = view;
  const done = phase === "DONE";
  // 帖子锁了、被禁言了只是不能写，还能投，和投票一样
  const voting = phase === "OPEN" || phase === "WAITING";
  const running = voting && !closed;
  useRefreshAt(phase === "OPEN" ? view.roundEnd : null, phase === "COUNTING");
  const root = useRef<HTMLElement>(null);

  // 一开始就有的几段不动，看着页面时新接上去的才像刚写出来
  const [told] = useState(story.length);
  const [doomed, setDoomed] = useState<Doomed | null>(null);
  const [asking, setAsking] = useState(false);
  const ask = (passage: Passage, chosen: boolean) => { setDoomed({ passage, chosen }); setAsking(true); };
  const [ending, setEnding] = useState(false);

  const [all, setAll] = useState<{ round: number; newest: boolean; list: Passage[]; total: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const showError = useActionError();
  const full = all?.round === round ? all : null;
  const load = async (newest: boolean, more: boolean) => {
    if (loading) return;
    setLoading(true);
    const before = more ? full?.list ?? [] : [];
    const result = await attempt(moreCandidates(postId, newest, before.length));
    setLoading(false);
    if (!result.ok) return showError(result);
    const seen = new Set(before.map(({ id }) => id));
    setAll({ round, newest, total: result.data.total, list: [...before, ...result.data.list.filter(({ id }) => !seen.has(id))] });
  };

  // 顺序按第一次看到的来，投票时不会跳走；换了一轮就重新排
  const [order, setOrder] = useState({ round, ids: candidates.list.map(({ id }) => id) });
  const fresh = candidates.list.filter(({ id }) => !order.ids.includes(id)).map(({ id }) => id);
  if (order.round !== round) setOrder({ round, ids: candidates.list.map(({ id }) => id) });
  else if (fresh.length) setOrder({ round, ids: [...order.ids, ...fresh] });
  const others = (full ? full.list : keepOrder(candidates.list, order.ids)).filter((passage) => !passage.mine);
  const total = Math.max(full?.total ?? 0, candidates.total);
  const most = Math.max(0, ...candidates.list.map(({ votes }) => votes));

  const vote = (id: number) => {
    const next = voted === id ? null : id;
    const move = (from: number | null, to: number | null) => setAll((shown) => shown && { ...shown, list: moveVote(shown.list, from, to) });
    move(voted, next);
    act(() => votePassage(postId, round, next), { guess: { ...view, voted: next, candidates: { ...candidates, list: moveVote(candidates.list, voted, next) } }, failed: () => move(next, voted) });
  };
  const voteIntent = `relay-vote-${postId}`;
  useIntent(voteIntent, !loginHref && voting, () => {
    const id = takeDetail(voteIntent);
    const wanted = candidates.list.find((passage) => passage.id === id);
    if (typeof id === "number" && voted === null && !wanted?.mine) vote(id);
  });

  const remove = () => {
    if (!doomed) return;
    const { passage } = doomed;
    setAsking(false);
    // 先在原地收拢，不用等服务器；没撤成就回来
    const back = drain(root.current?.querySelector<HTMLElement>(`[data-passage="${passage.id}"]`) ?? null);
    act(() => removePassage(passage.id), { failed: back, then: () => setAll((shown) => shown && { ...shown, total: shown.total - 1, list: shown.list.filter(({ id }) => id !== passage.id) }) });
  };

  const people = new Set(story.map(({ author }) => (author ? author.id ?? `a${author.alias}` : "?"))).size;
  const n = (value: number) => compactNumber(value, lang);
  const more = full ? full.list.length < full.total : total > candidates.list.length;
  const canRemove = isAuthor || view.moderate;
  return (
    <section ref={root} aria-label={w.name} className="mt-5 rounded-pond bg-raised/70 p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <p className="flex min-w-0 items-center gap-2 text-sm font-semibold"><RelayIcon className="size-4.5 shrink-0 text-(--line-7)" aria-hidden />{done ? (story.length ? w.finished(people) : w.nobody) : w.progress(round, chapters)}</p>
        <Beads written={done ? story.length : round - 1} chapters={done ? story.length : chapters} />
      </div>

      {story.length > 0 && (
        <ol aria-label={w.story} className="thread mt-4">
          {story.map((passage, index) => {
            const name = displayName(passage.author, t);
            return (
              <li key={passage.id} data-passage={passage.id} className={cn("group/passage relative grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-3 pb-4 sm:grid-cols-[6.5rem_minmax(0,1fr)] sm:gap-x-4", index >= told && "inked")}>
                <span className="relative z-1 flex h-fit min-w-0 items-center gap-2 text-[13px] text-muted sm:flex-row-reverse sm:pt-0.5" title={w.chapter(passage.round)}>
                  <Avatar src={passage.author?.headerUrl} name={name} className="size-7 text-xs" />
                  <AuthorLink user={passage.author} name={name} className="max-sm:hidden" />
                </span>
                <div className="min-w-0">
                  <p className="text-[17px] leading-relaxed whitespace-pre-line wrap-anywhere">{passage.content}</p>
                  <p className="mt-0.5 flex text-[13px] text-muted sm:hidden"><AuthorLink user={passage.author} name={name} /></p>
                </div>
                {view.moderate && <button type="button" onClick={() => ask(passage, true)} aria-label={`${w.remove}: ${w.chapter(passage.round)}`} title={w.remove} className="pebble absolute -top-1 -right-1 grid size-8 place-items-center text-muted hover:bg-surface hover:text-danger focus-visible:opacity-100 sm:opacity-0 sm:group-hover/passage:opacity-100"><X className="size-4" aria-hidden /></button>}
              </li>
            );
          })}
        </ol>
      )}
      {done && story.length > 0 && <TheEnd text={w.end} />}

      {!done && <>
        <div className={cn("flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5", story.length ? "mt-1" : "mt-3")}>
          <p className="text-[17px] font-bold">{running ? w.ask(round) : w.chapter(round)}</p>
          <p className="flex items-start gap-1.5 text-[13px] text-muted"><Clock className="mt-0.5 size-3.5 shrink-0" aria-hidden />{phase === "OPEN" && view.roundEnd ? w.left(timeUntil(view.roundEnd, lang, now)) : phase === "WAITING" ? (closed ? w.noneQuiet : w.waiting(w.paceLong[view.hours])) : w.counting}</p>
        </div>

        {mine?.removed
          ? <p className="mt-3 rounded-stream bg-surface px-4 py-3 text-sm text-muted">{w.removed}</p>
          : mine
            ? <Mine passage={mine} pending={pending} locked={!running} onRewrite={(back) => act(() => removePassage(mine.id), { then: back })} userId={userId ?? 0} postId={postId} />
            : running && <Writer key={round} postId={postId} userId={userId} loginHref={loginHref} pending={pending} onSend={(content, sent) => act(() => writePassage(postId, round, content), { then: (after) => { sent(); if (after.mine) welcome(`[data-passage="${after.mine.id}"]`); } })} />}

        {(others.length > 0 || full) && <>
          <div className="mt-4 mb-2 flex min-h-9 flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <p className="text-sm font-semibold">{w.candidates(n(total))}<span className="ml-2 font-normal text-muted">{voting && w.hint2}</span></p>
            {full && <Flow id={`relay-order-${postId}`} role="group" aria-label={w.candidates(n(total))} className="flex text-sm font-semibold">
              {[false, true].map((newest) => <button key={String(newest)} type="button" aria-pressed={full.newest === newest} onClick={() => full.newest !== newest && load(newest, false)} className={cn("h-9 rounded-drop px-3", full.newest !== newest && "text-muted")}>{newest ? w.newest : w.top}</button>)}
            </Flow>}
          </div>
          <ul className="space-y-2">
            {others.map((passage) => {
              const name = displayName(passage.author, t);
              const on = voted === passage.id;
              const leading = most > 0 && passage.votes === most;
              return (
                <li key={passage.id} data-passage={passage.id} className="relative">
                  <div className={cn("rounded-pond px-4 pt-3 pb-2 transition-colors sm:px-5", on ? "bg-[color-mix(in_srgb,var(--line-7)_14%,var(--surface))]" : "bg-surface")}>
                    <p className="leading-relaxed whitespace-pre-line wrap-anywhere">{passage.content}</p>
                    <div className="mt-1.5 flex min-h-10 items-center gap-2 text-[13px] text-muted">
                      <Avatar src={passage.author?.headerUrl} name={name} className="size-6 text-[11px]" />
                      <AuthorLink user={passage.author} name={name} />
                      {leading && <span className="tint-signal shrink-0 rounded-drop px-2 py-0.5 text-xs font-semibold">{w.leading}</span>}
                      <span className="ml-auto flex shrink-0 items-center">
                        {canRemove && <button type="button" onClick={() => ask(passage, false)} aria-label={w.remove} title={w.remove} className="pebble grid size-9 place-items-center hover:bg-raised hover:text-danger"><X className="size-4" aria-hidden /></button>}
                        <Vote on={on} votes={passage.votes} disabled={!voting} loginHref={loginHref} intent={voteIntent} id={passage.id} onVote={() => vote(passage.id)} />
                      </span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          {more && <div className="mt-3 text-center"><Button pending={loading} onClick={() => load(full?.newest ?? false, full !== null)} className="[--rim:transparent]">{full ? w.more : w.all(n(total))}</Button></div>}
        </>}
        {total === 0 && !mine && !(closed && phase === "WAITING") && <p className="mt-3 text-sm text-muted">{running ? w.none : w.noneQuiet}</p>}
        {isAuthor && (story.length > 0 || total > 0) && <div className="mt-3 -ml-3"><Button variant="ghost" size="sm" onClick={() => setEnding(true)}><Flag className="size-4" aria-hidden />{w.finish}</Button></div>}
      </>}

      <ConfirmDialog open={asking} onOpenChange={setAsking} title={w.removeTitle} body={doomed?.chosen ? w.removeChapter : w.removeBody} action={w.removeAction} pending={pending} onConfirm={remove} />
      <ConfirmDialog open={ending} onOpenChange={setEnding} title={w.finishTitle} body={total > 0 || mine ? w.finishBody : w.finishBodyEmpty} action={w.finishAction} icon={Flag} tone="signal" pending={pending} onConfirm={() => act(() => finishStory(postId), { then: () => setEnding(false), failed: () => setEnding(false) })} />
    </section>
  );
}

/** 一串珠子：接上的是满的，正在接的空着一半。 */
function Beads({ written, chapters }: { written: number; chapters: number }) {
  if (!chapters) return null;
  return <span aria-hidden className="flex flex-wrap items-center gap-1">{Array.from({ length: chapters }, (_, index) => <span key={index} className={cn("bead", index < written && "full", index === written && "next")} />)}</span>;
}

/** 写完了：一笔收尾的花边。 */
const TheEnd = ({ text }: { text: string }) => (
  <p className="flex items-center justify-center gap-3 text-(--line-7)">
    <svg aria-hidden viewBox="0 0 80 14" className="w-16" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round"><path pathLength={1} className="draw" d="M2 9C14 2 22 13 33 7C41 2.500 46 10 53 8C61 5.500 68 3 78 7" /></svg>
    <span className="font-display text-lg font-extrabold">{text}</span>
    <svg aria-hidden viewBox="0 0 80 14" className="w-16 -scale-x-100" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round"><path pathLength={1} className="draw" d="M2 9C14 2 22 13 33 7C41 2.500 46 10 53 8C61 5.500 68 3 78 7" /></svg>
  </p>
);

function Vote({ on, votes, disabled, loginHref, intent, id, onVote }: { on: boolean; votes: number; disabled: boolean; loginHref: string | null; intent: string; id: number; onVote: () => void }) {
  const lang = useLang();
  const w = relayWords[lang];
  const [splashes, setSplashes] = useState(0);
  const look = "inline-flex h-10 items-center gap-1.5 rounded-drop px-3.5 text-sm font-semibold transition-colors";
  const count = votes > 0 && <Rolling value={votes} className="text-[13px] font-medium opacity-75">{compactNumber(votes, lang)}</Rolling>;
  if (loginHref) return <Link href={loginHref} data-ask="vote" data-intent={intent} data-detail={JSON.stringify(id)} onClick={() => { keepDetail(intent, id); rememberIntent(intent); }} className={cn(look, "bg-raised text-ink hover:bg-signal/30")}>{w.vote}{count}</Link>;
  return (
    <button type="button" aria-pressed={on} disabled={disabled} onClick={() => { if (!on) setSplashes((times) => times + 1); onVote(); }}
      className={cn(look, on ? "bg-(--line-7) text-white" : "bg-raised text-ink enabled:hover:bg-signal/30", disabled && !on && "opacity-60")}>
      {on && <span key={splashes} aria-hidden className={cn("relative grid size-4 place-items-center", splashes > 0 && "plump")}><Check className="size-4" strokeWidth={3} />{splashes > 0 && <Splash />}</span>}
      {on ? w.voted : w.vote}{count}
    </button>
  );
}

/** 我这一轮写的。撤回时，字回到输入框里接着改。 */
function Mine({ passage, pending, locked, postId, userId, onRewrite }: { passage: Passage; pending: boolean; locked: boolean; postId: number; userId: number; onRewrite: (back: () => void) => void }) {
  const lang = useLang();
  const w = relayWords[lang];
  const [, setDraft] = useDraft(draftKey(userId, `relay-${postId}`));
  return (
    <div data-passage={passage.id} className="mt-3 rounded-pond bg-[color-mix(in_srgb,var(--signal)_16%,var(--surface))] px-4 pt-3 pb-2 sm:px-5">
      <p className="mb-1.5 flex items-center gap-2 text-sm font-semibold"><ResultDrop className="size-5" />{w.written}</p>
      <p className="leading-relaxed whitespace-pre-line wrap-anywhere">{passage.content}</p>
      <div className="mt-1.5 flex min-h-10 flex-wrap items-center justify-between gap-2 text-[13px] text-muted">
        <span className="tabular-nums">{w.mine}{passage.votes > 0 && ` · ${w.vote} ${compactNumber(passage.votes, lang)}`}</span>
        {!locked && <Button size="sm" variant="ghost" pending={pending} onClick={() => onRewrite(() => setDraft(passage.content))} className="-mr-2"><Undo2 className="size-4" aria-hidden />{w.rewrite}</Button>}
      </div>
    </div>
  );
}

function Writer({ postId, userId, loginHref, pending, onSend }: { postId: number; userId: number | null; loginHref: string | null; pending: boolean; onSend: (content: string, sent: () => void) => void }) {
  const lang = useLang();
  const w = relayWords[lang];
  const intent = `relay-write-${postId}`;
  const box = useRef<HTMLDivElement>(null);
  const [text, setText] = useDraft(draftKey(userId ?? 0, `relay-${postId}`));
  const [open, setOpen] = useState(false);
  useIntent(intent, !loginHref, () => {
    setOpen(true);
    const field = box.current?.querySelector("textarea");
    field?.focus();
    play(field?.parentElement, [{ scale: "0.98 0.94" }, { scale: "1.01 1.03" }, { scale: "1" }], { duration: 420, easing: "ease-out" });
  });
  if (loginHref) return <Link href={loginHref} data-ask="reply" data-intent={intent} onClick={() => rememberIntent(intent)} className="rim mt-3 flex min-h-12 items-center gap-2.5 rounded-stream px-4.5 text-muted hover:[--rim:var(--muted)]"><PenLine className="size-4.5 text-(--line-7)" aria-hidden />{w.placeholder}</Link>;
  const left = LIMIT - text.length;
  const send = () => { if (hasText(text) && left >= 0) onSend(text, () => { setText(""); setOpen(false); }); };
  const wide = open || text !== "";
  return (
    <div ref={box} className="mt-3">
      <Area value={text} rows={wide ? 3 : 1} aria-label={w.placeholder} placeholder={w.placeholder} onFocus={() => setOpen(true)} onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => { if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && !event.nativeEvent.isComposing) { event.preventDefault(); send(); } }} className={wide ? "min-h-24" : "min-h-12"} />
      {wide && (
        <div className="unfold"><div className="flex min-h-0 items-center justify-end gap-3 pt-2">
          <span className={cn("text-[13px] tabular-nums", left < 0 ? "font-semibold text-danger" : left < 60 ? "text-ink" : "text-muted")}>{text.length}/{LIMIT}</span>
          <Button variant="signal" pending={pending} disabled={!hasText(text) || left < 0} onClick={send}>{w.send}</Button>
        </div></div>
      )}
    </div>
  );
}


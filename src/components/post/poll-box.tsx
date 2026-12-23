"use client";

import { ChartNoAxesColumn, Check, Clock, UsersRound } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useActionError } from "@/components/use-action-error";
import { useIntent } from "@/components/use-intent";
import { useSubmit } from "@/components/use-submit";
import { votePoll } from "@/lib/actions/social";
import type { Poll } from "@/lib/api/types";
import { attempt } from "@/lib/attempt";
import { useDictionary, useLang } from "@/lib/i18n/client";
import { keepDetail, rememberIntent, takeDetail } from "@/lib/intent";
import { cn, compactNumber } from "@/lib/utils";

type Props = { postId: number; poll: Poll; /** 什么时候结束，服务端写好的 */ ends: string | null; loginHref: string | null };

/** 帖子里的投票。只能选一个时，点了就投上；投完，票数像水一样涨到该在的地方。 */
export function PollBox({ postId, poll: fromServer, ends, loginHref }: Props) {
  const t = useDictionary();
  const lang = useLang();
  const showError = useActionError();
  const [pending, run] = useSubmit();
  // 刚投完用返回的票数，等页面刷新过来再换成新的
  const [fresh, setFresh] = useState<{ after: Poll; poll: Poll } | null>(null);
  const poll = fresh?.after === fromServer ? fresh.poll : fromServer;
  const [choice, setChoice] = useState<number[]>([]);
  const [changing, setChanging] = useState(false);
  const intent = `vote-${postId}`;
  const results = poll.closed || (poll.voted && !changing);
  const most = Math.max(...poll.options.map(({ votes }) => votes ?? 0));

  const vote = (optionIds: number[]) => optionIds.length > 0 && run(async () => {
    const result = await attempt(votePoll(postId, optionIds));
    if (!result.ok) return showError(result, () => vote(optionIds));
    setFresh({ after: fromServer, poll: result.data });
    setChanging(false);
  });
  const pick = (id: number) => {
    const next = poll.multiple ? (choice.includes(id) ? choice.filter((other) => other !== id) : [...choice, id]) : [id];
    setChoice(next);
    if (loginHref) keepDetail(intent, next);
    else if (!poll.multiple) vote(next);
  };
  // 没登录时选好的，登录后自动投上；以前投过的就不动
  useIntent(intent, !loginHref, () => {
    const kept = takeDetail(intent);
    const ids = poll.options.map(({ id }) => id).filter((id) => Array.isArray(kept) && kept.includes(id));
    if (!ids.length || fromServer.voted || fromServer.closed) return;
    setChoice(ids);
    vote(ids);
  });

  return (
    <section aria-label={t.poll.heading} aria-busy={pending || undefined} className="mt-5 rounded-pond bg-raised/70 p-4 sm:p-5">
      <p className="mb-3 flex items-center gap-2 text-sm font-semibold"><ChartNoAxesColumn className="size-4.5 text-link" strokeWidth={2.5} aria-hidden />{t.poll.heading}<span className="font-normal text-muted">{results ? (poll.closed ? t.poll.closed : poll.voted && t.poll.voted) : poll.multiple ? t.poll.many : t.poll.one}</span></p>
      <ul role={results ? undefined : poll.multiple ? "group" : "radiogroup"} aria-label={t.poll.heading} className="space-y-2">
        {poll.options.map((option) => {
          if (results) {
            const share = poll.voters ? (option.votes ?? 0) / poll.voters : 0;
            const best = most > 0 && option.votes === most;
            return (
              <li key={option.id} className="relative min-h-11 overflow-hidden rounded-stream bg-surface">
                <span aria-hidden className="poll-water absolute inset-y-0 left-0" style={{ width: `${share * 100}%`, "--water": best ? "color-mix(in srgb, var(--signal) 55%, transparent)" : "color-mix(in srgb, var(--ink) 9%, transparent)" } as React.CSSProperties} />
                <span className="relative flex min-h-11 items-center gap-2 px-4 py-2">
                  <span className={cn("min-w-0 wrap-anywhere", best && "font-semibold")}>{option.text}</span>
                  {option.mine && <span className="pebble pop grid size-5 shrink-0 place-items-center bg-ink text-bg" title={t.poll.yours}><Check className="size-3" strokeWidth={3.5} aria-hidden /><span className="sr-only">{t.poll.yours}</span></span>}
                  <span className="ml-auto shrink-0 pl-2 text-sm text-muted tabular-nums"><b className="text-ink">{Math.round(share * 100)}%</b> · {compactNumber(option.votes ?? 0, lang)}</span>
                </span>
              </li>
            );
          }
          const on = choice.includes(option.id) || (changing && !choice.length && option.mine);
          const look = cn("flex min-h-11 w-full items-center gap-3 rounded-stream bg-surface px-4 py-2 text-left font-medium transition-colors hover:bg-signal/25 disabled:cursor-progress", on && "bg-signal/42 hover:bg-signal/42");
          const inside = <><span aria-hidden data-on={on || undefined} className="tick" /><span className="min-w-0 wrap-anywhere">{option.text}</span></>;
          return (
            <li key={option.id}>
              {loginHref && !poll.multiple
                ? <Link href={loginHref} data-ask="vote" data-intent={intent} data-detail={JSON.stringify([option.id])} onClick={() => { pick(option.id); rememberIntent(intent); }} className={look}>{inside}</Link>
                : <button type="button" role={poll.multiple ? "checkbox" : "radio"} aria-checked={on} disabled={pending} onClick={() => pick(option.id)} className={look}>{inside}</button>}
            </li>
          );
        })}
      </ul>
      {!results && poll.multiple && (
        <div className="mt-3">
          {loginHref
            ? <Link href={loginHref} data-ask="vote" data-intent={intent} aria-disabled={!choice.length} onClick={() => rememberIntent(intent)} className="inline-flex h-10 items-center rounded-drop bg-signal px-5 text-[15px] font-semibold text-on-signal hover:bg-signal-press aria-disabled:pointer-events-none aria-disabled:opacity-55">{t.poll.submit}</Link>
            : <Button variant="signal" pending={pending} disabled={!choice.length} onClick={() => vote(choice)}>{t.poll.submit}</Button>}
        </div>
      )}
      <p className="mt-3 flex min-h-8 flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted tabular-nums">
        <span className="flex items-center gap-1.5"><UsersRound className="size-3.5" aria-hidden />{t.poll.voters(compactNumber(poll.voters, lang))}</span>
        {ends && !poll.closed && <span className="flex items-center gap-1.5"><Clock className="size-3.5" aria-hidden />{ends}</span>}
        {!results && !changing && <span>{t.poll.hint}</span>}
        {poll.voted && !poll.closed && <button type="button" onClick={() => { setChoice(poll.options.filter(({ mine }) => mine).map(({ id }) => id)); setChanging(!changing); }} className="ml-auto rounded-drop px-2 py-1.5 font-semibold text-link hover:underline">{changing ? t.editor.cancel : t.poll.change}</button>}
      </p>
    </section>
  );
}

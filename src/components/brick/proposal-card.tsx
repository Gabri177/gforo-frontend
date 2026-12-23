"use client";

import { CircleX, Hourglass, Undo2, UsersRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { useUnread } from "@/components/shell/unread";
import { AuthorLink } from "@/components/ui/author-link";
import { Button, buttonStyles } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Area } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Rolling } from "@/components/ui/rolling";
import { useActionError } from "@/components/use-action-error";
import { useSubmit } from "@/components/use-submit";
import { backProposal, cancelProposal, rejectProposal, withdrawBricks } from "@/lib/actions/bricks";
import type { ActionResult } from "@/lib/actions/run";
import { displayName, knownId } from "@/lib/api/types";
import { attempt } from "@/lib/attempt";
import { PROPOSAL_LIMITS, type Proposal } from "@/lib/bricks";
import { useDictionary } from "@/lib/i18n/client";
import { boardColor, hasText } from "@/lib/utils";
import { BrickWall } from "./brick-wall";
import { BoardIcon } from "@/components/board/board-card";

type Props = { proposal: Proposal; daysLeft: number; userId: number | null; canReject: boolean; compact?: boolean };

/** 一个正在凑砖的提议。点一下数字就添进去，不用再确认，随时能收回。 */
export function ProposalCard({ proposal, daysLeft, userId, canReject, compact }: Props) {
  const t = useDictionary();
  const router = useRouter();
  const showError = useActionError();
  const { bricks, reload } = useUnread();
  const [pending, run] = useSubmit();
  /** 正在添的是哪个按钮 */
  const [adding, setAdding] = useState(0);
  const [asking, setAsking] = useState<"cancel" | "reject" | null>(null);
  const [note, setNote] = useState("");
  const { id, name, description, goal, raised, backers, mine, perPerson, author } = proposal;
  const own = userId !== null && knownId(author) === userId;
  const room = Math.min(perPerson - mine, goal - raised);
  const balance = bricks?.balance ?? Infinity;
  const choices = [...new Set([5, 10, room].filter((n) => n > 0 && n <= room))].sort((a, b) => a - b);

  const add = (amount: number) => run(async () => {
    const result = await attempt(backProposal({ id, amount, requestId: crypto.randomUUID() }));
    setAdding(0);
    reload();
    if (!result.ok) return showError(result);
    const { status, boardId, raised: now } = result.data;
    if (status === "BUILT") toast.success(t.proposals.built(name), { duration: 8000, action: { label: t.proposals.visit, onClick: () => router.push(`/board/${boardId}`) } });
    else if (status === "OPEN") toast.success(t.proposals.backed(amount, goal - now));
    else toast(t.proposals.status[status]);
  }, () => setAdding(amount));
  const act = (call: () => Promise<ActionResult>, done: string) => run(async () => {
    const result = await attempt(call());
    setAsking(null);
    reload();
    if (!result.ok) return showError(result);
    toast.success(done);
  });

  return (
    <li className="panel p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <BoardIcon board={{ id, name, iconUrl: null }} className="size-11" />
        <div className="min-w-0 flex-1">
          <h3 className="text-lg leading-snug font-bold wrap-anywhere">{name}</h3>
          <p className="mt-0.5 text-[15px] text-muted wrap-anywhere">{description}</p>
        </div>
        <p className="flex shrink-0 items-center gap-1 rounded-drop bg-raised px-2.5 py-1 text-[13px] font-medium text-muted"><Hourglass className="size-3.5" aria-hidden />{t.proposals.left(daysLeft)}</p>
      </div>
      <div className="mt-4"><BrickWall ratio={raised / goal} color={boardColor(id)} /></div>
      <p className="mt-2.5 flex flex-wrap items-baseline gap-x-3 text-[15px] tabular-nums">
        <strong><Rolling value={raised}>{t.proposals.progress(raised, goal)}</Rolling></strong><span className="flex items-center gap-1 self-center text-muted"><UsersRound className="size-4" aria-hidden />{t.proposals.people(backers)}</span>
        {author && <AuthorLink user={author} name={t.proposals.by(displayName(author, t.thread.deletedUser))} className="ml-auto max-w-[60%] text-sm text-muted" />}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {userId === null
          ? <Link href="/login?next=/proposals" className={buttonStyles({ size: "sm" })}>{t.proposals.login}</Link>
          : choices.length > 0
            ? choices.map((amount) => <Button key={amount} size="sm" pending={adding === amount} disabled={pending || amount > balance} title={amount > balance ? t.codes[70021] : undefined} onClick={() => add(amount)} className="h-10 min-w-20 tabular-nums">{t.proposals.back(amount)}</Button>)
            : mine >= perPerson && <p className="text-sm text-muted">{t.proposals.capped(perPerson)}</p>}
        {mine > 0 && choices.length > 0 && <p className="text-sm text-muted">{t.proposals.mine(mine)}</p>}
        <span className="ml-auto flex">
          {mine > 0 && !own && <Button size="sm" variant="ghost" className="px-3" pending={pending && !adding} disabled={pending} onClick={() => act(() => withdrawBricks(id), t.proposals.withdrawn(mine))}>{t.proposals.withdraw}</Button>}
          {own && !compact && <Button size="sm" variant="ghost" className="px-3" onClick={() => setAsking("cancel")}>{t.proposals.cancel}</Button>}
          {canReject && !own && !compact && <Button size="sm" variant="ghost" className="px-3" onClick={() => setAsking("reject")}>{t.proposals.reject}</Button>}
        </span>
      </div>
      <ConfirmDialog open={asking === "cancel"} onOpenChange={(open) => !open && setAsking(null)} pending={pending} onConfirm={() => act(() => cancelProposal(id), t.proposals.cancelled)}
        icon={Undo2} title={t.proposals.cancelTitle} body={t.proposals.cancelBody} action={t.proposals.cancel} dismiss={t.proposals.keep} />
      <Modal open={asking === "reject"} onOpenChange={(open) => !open && setAsking(null)} title={t.proposals.rejectTitle(name)} icon={CircleX} tone={8} className="max-w-md">
        <form onSubmit={(event) => { event.preventDefault(); act(() => rejectProposal(id, note), t.proposals.rejected); }} className="space-y-4">
          <Area value={note} onChange={(event) => setNote(event.target.value)} maxLength={PROPOSAL_LIMITS.note} rows={3} autoFocus aria-label={t.proposals.rejectHint} placeholder={t.proposals.rejectHint} />
          <div className="flex justify-end"><Button type="submit" variant="danger" pending={pending} disabled={!hasText(note)}>{t.proposals.reject}</Button></div>
        </form>
      </Modal>
    </li>
  );
}

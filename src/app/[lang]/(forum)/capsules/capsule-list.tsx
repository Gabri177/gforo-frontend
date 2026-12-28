"use client";

import { ArrowRight, PencilLine, Trash2, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button, buttonStyles } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useActionError } from "@/components/use-action-error";
import { useSubmit } from "@/components/use-submit";
import { discardCapsule, readCapsule } from "@/lib/actions/capsules";
import { attempt } from "@/lib/attempt";
import type { Capsule } from "@/lib/capsule";
import { draftKey, writeDraft } from "@/lib/drafts";
import { useDictionary, useLang } from "@/lib/i18n/client";
import { capsuleWords } from "@/lib/i18n/features/capsules";
import { drain, welcome } from "@/lib/motion";
import { cn } from "@/lib/utils";

/** 时间都在服务端算好。passed 是从埋下到打开，过了多少，0 到 1。 */
export type CapsuleRow = Pick<Capsule, "id" | "title" | "status" | "postId" | "boardId"> & { board: string | null; when: string; exact: string; written: string; passed: number };

/** 瓶子里的沙：过了多久，就漏下去多少。 */
function Glass({ passed, open }: { passed: number; open: boolean }) {
  const left = 1 - passed;
  return (
    <svg viewBox="0 0 48 60" aria-hidden className={cn("h-15 w-12 shrink-0", !open && "sand")}>
      <path d="M9 6.500c10-1.700 20.300-1.500 30.200 0 .8 10.800-3 17.300-11.800 23.300 8.700 5.900 12.600 12.600 11.900 23.600-10 1.700-20.400 1.700-30.400 0-.7-11 3.200-17.700 11.900-23.600C12 23.700 8.200 17.200 9 6.500Z" fill="var(--raised)" stroke="var(--ink)" strokeWidth="2.200" strokeLinejoin="round" />
      <clipPath id="glass-top"><path d="M11.500 9c8.300-1.200 17-1.200 25.200 0 .1 8.300-3.200 13.300-12.600 19.300C14.700 22.300 11.500 17.300 11.500 9Z" /></clipPath>
      <clipPath id="glass-bottom"><path d="M24.100 31.500c9.400 6 12.700 11 12.800 19.500-8.300 1.200-17.200 1.200-25.500 0 0-8.500 3.300-13.500 12.700-19.500Z" /></clipPath>
      <rect clipPath="url(#glass-top)" x="8" y={28.500 - 18 * left} width="32" height={18 * left} fill="var(--signal)" />
      <path clipPath="url(#glass-bottom)" d={`M8 60V${52 - 15 * passed}Q24 ${47 - 19 * passed} 40 ${52 - 15 * passed}V60Z`} fill="var(--signal)" />
      {!open && passed < 1 && <path data-part="stream" d="M24.100 28v20" stroke="var(--signal)" strokeWidth="1.900" strokeLinecap="round" strokeDasharray="2.500 3" />}
      <path d="M6.500 5.300c11.700-1.700 23.500-1.700 35.200 0M6.500 55c11.700 1.700 23.500 1.700 35.200 0" stroke="var(--ink)" strokeWidth="3.600" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function CapsuleList({ userId, capsules }: { userId: number; capsules: CapsuleRow[] }) {
  const w = capsuleWords[useLang()];
  const list = useRef<HTMLUListElement>(null);
  // 刚埋好的那一个亮出来
  useEffect(() => {
    const id = /^#c-(\d+)$/.exec(location.hash)?.[1];
    if (!id || !list.current?.querySelector(`#c-${id}`)) return;
    history.replaceState(history.state, "", location.pathname);
    welcome(`#c-${id}`);
    toast.success(w.sealed);
  }, [w]);
  return <ul ref={list} className="space-y-3">{capsules.map((capsule) => <Row key={capsule.id} capsule={capsule} userId={userId} />)}</ul>;
}

function Row({ capsule, userId }: { capsule: CapsuleRow; userId: number }) {
  const t = useDictionary();
  const w = capsuleWords[useLang()];
  const router = useRouter();
  const showError = useActionError();
  const row = useRef<HTMLLIElement>(null);
  const [asking, setAsking] = useState(false);
  const [pending, run] = useSubmit();
  const { id, title, status, postId } = capsule;

  const discard = () => run(async () => {
    setAsking(false);
    const restore = drain(row.current);
    const result = await attempt(discardCapsule(id));
    if (!result.ok) { restore(); return showError(result); }
    toast.success(w.discarded);
  });
  /** 内容放进新帖的草稿里，胶囊还留着，等真的发出去了再自己扔 */
  const rewrite = () => run(async () => {
    const result = await attempt(readCapsule(id));
    if (!result.ok) return showError(result);
    writeDraft(draftKey(userId, "new-post"), JSON.stringify({ boardId: String(capsule.boardId), title, content: result.data, extras: { poll: null, play: null, openTime: "" } }));
    router.push("/new");
  });

  return (
    <li ref={row} id={`c-${id}`} className={cn("panel relative flex items-center gap-4 p-4 sm:p-5", status === "OPENED" && "transition-shadow hover:shadow-lift")}>
      <Glass passed={capsule.passed} open={status !== "BURIED"} />
      <div className="min-w-0 flex-1 leading-snug">
        <h2 className="font-semibold wrap-anywhere">{status === "OPENED" && postId ? <Link href={`/post/${postId}`} className="cover after:absolute after:inset-0">{title}</Link> : title}</h2>
        <p className={cn("mt-0.5 flex items-center gap-1.5 text-[15px]", status === "STUCK" && "font-medium text-danger")} title={capsule.exact}>{status === "STUCK" && <TriangleAlert className="size-4 shrink-0" aria-hidden />}{capsule.when}</p>
        <p className="text-sm text-muted wrap-anywhere">{status === "STUCK" ? w.stuckWhy : [capsule.board, capsule.written].filter(Boolean).join(" · ")}</p>
        {status === "STUCK" && <Button size="sm" className="mt-2" pending={pending} onClick={rewrite}><PencilLine className="size-4" aria-hidden />{w.rewrite}</Button>}
      </div>
      {status === "OPENED" ? postId && <ArrowRight className="size-5 shrink-0 text-muted" aria-label={w.see} />
        : <button type="button" onClick={() => setAsking(true)} disabled={pending} aria-label={`${w.discard}: ${title}`} title={w.discard} className={cn(buttonStyles({ variant: "ghost" }), "w-11 shrink-0 px-0 hover:text-danger")}><Trash2 className="size-4.5" aria-hidden /></button>}
      <ConfirmDialog open={asking} onOpenChange={setAsking} pending={pending} onConfirm={discard} title={w.discardTitle} body={w.discardBody} action={t.thread.delete} />
    </li>
  );
}

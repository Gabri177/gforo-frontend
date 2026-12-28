"use client";

import { CornerDownRight, LayoutGrid, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { iconButtonStyles } from "@/components/shell/styles";
import { AuthorLink } from "@/components/ui/author-link";
import { Avatar } from "@/components/ui/avatar";
import { Choose } from "@/components/ui/choose";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useActionError } from "@/components/use-action-error";
import { useSubmit } from "@/components/use-submit";
import { deleteComment } from "@/lib/actions/forum";
import type { Author } from "@/lib/api/types";
import { attempt } from "@/lib/attempt";
import { useGoing } from "@/lib/going";
import { useDictionary } from "@/lib/i18n/client";
import { drain } from "@/lib/motion";

export function BoardFilter({ value, boards }: { value: string; boards: { id: number; name: string }[] }) {
  const t = useDictionary();
  const router = useRouter();
  const [going, go] = useTransition();
  useGoing(going);
  return (
    <Choose value={value} label={t.moderate.board} className="w-full sm:w-64" options={[{ value: "", label: t.moderate.everyBoard }, ...boards.map(({ id, name }) => ({ value: String(id), label: name }))]}
      onChange={(next) => go(() => router.push(next ? `/admin/replies?board=${next}` : "/admin/replies"))} />
  );
}

type Reply = { id: number; author: Author | null; name: string; text: string; pictures: number; time: string; postId: number; postTitle: string; /** 看所有板块时才写 */ board: string | null };

export function ReplyRow({ reply, canDelete, own }: { reply: Reply; canDelete: boolean; own: boolean }) {
  const t = useDictionary();
  const showError = useActionError();
  const row = useRef<HTMLLIElement>(null);
  const [confirming, setConfirming] = useState(false);
  const [pending, run] = useSubmit();
  // 点了删除就马上收起来，没删成再放回去
  const remove = () => run(async () => {
    const restore = drain(row.current);
    const result = await attempt(deleteComment(reply.id, !own));
    if (!result.ok) { restore(); return showError(result); }
    toast.success(t.thread.deleted);
  }, () => setConfirming(false));
  return (
    <li ref={row} className="panel flex items-start gap-3.5 p-4 sm:p-5">
      <Avatar src={reply.author?.headerUrl} name={reply.name} className="size-10" />
      <div className="min-w-0 flex-1">
        <p className="flex min-w-0 flex-wrap items-center gap-x-2 text-sm">
          <AuthorLink user={reply.author} name={reply.name} className="font-semibold" /><span className="text-[13px] text-muted">{reply.time}</span>
          {reply.board && <span className="flex min-w-0 items-center gap-1 text-[13px] text-muted"><LayoutGrid className="size-3.5 shrink-0" aria-hidden /><span className="truncate">{reply.board}</span></span>}
        </p>
        <p className="mt-1 line-clamp-4 wrap-anywhere">{reply.text}{reply.pictures > 0 && <span className="text-muted"> [{t.editor.picture} ×{reply.pictures}]</span>}</p>
        <Link href={`/post/${reply.postId}?reply=${reply.id}`} className="mt-1.5 inline-flex max-w-full items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink"><CornerDownRight className="size-3.5 shrink-0" aria-hidden /><span className="truncate">{reply.postTitle}</span></Link>
      </div>
      {canDelete && <button type="button" onClick={() => setConfirming(true)} disabled={pending} aria-label={`${t.thread.delete}: ${reply.name}`} className={iconButtonStyles}><Trash2 className="size-4.5" aria-hidden /></button>}
      <ConfirmDialog open={confirming} onOpenChange={setConfirming} pending={pending} onConfirm={remove} title={t.thread.deleteCommentTitle} body={t.thread.deleteCommentBody} action={t.thread.delete} />
    </li>
  );
}

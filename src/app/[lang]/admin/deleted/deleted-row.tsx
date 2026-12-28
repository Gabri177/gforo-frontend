"use client";

import { CornerDownRight, LayoutGrid, RotateCcw, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { toast } from "sonner";
import { AuthorLink } from "@/components/ui/author-link";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useActionError } from "@/components/use-action-error";
import { useSubmit } from "@/components/use-submit";
import { restoreDeleted } from "@/lib/actions/admin";
import type { Author } from "@/lib/api/types";
import { attempt } from "@/lib/attempt";
import { useDictionary } from "@/lib/i18n/client";
import { drain } from "@/lib/motion";

type Item = {
  kind: "post" | "comment"; id: number; postId: number; author: Author | null; name: string; title: string; text: string; pictures: number; time: string;
  /** 看所有板块时才写 */
  board: string | null;
  /** 谁、什么时候删的 */
  deleted: string;
  /** 现在为什么恢复不了 */
  blocked: string | null;
};

export function DeletedRow({ item }: { item: Item }) {
  const t = useDictionary();
  const router = useRouter();
  const showError = useActionError();
  const row = useRef<HTMLLIElement>(null);
  const [pending, run] = useSubmit();
  const { kind, id, postId } = item;
  // 点了就收起来，没恢复成再放回去
  const restore = () => run(async () => {
    const putBack = drain(row.current);
    const result = await attempt(restoreDeleted(kind, id));
    if (!result.ok) { putBack(); return showError(result); }
    toast.success(t.bin.restored, { duration: 6000, action: { label: t.bin.see, onClick: () => router.push(kind === "post" ? `/post/${id}` : `/post/${postId}?reply=${id}`) } });
  });
  const board = item.board && <span className="flex min-w-0 items-center gap-1 text-[13px] text-muted"><LayoutGrid className="size-3.5 shrink-0" aria-hidden /><span className="truncate">{item.board}</span></span>;
  return (
    <li ref={row} className="panel flex items-start gap-3.5 p-4 sm:p-5">
      <Avatar src={item.author?.headerUrl} name={item.name} className="size-10" />
      <div className="min-w-0 flex-1">
        <p className="flex min-w-0 flex-wrap items-center gap-x-2 text-sm"><AuthorLink user={item.author} name={item.name} className="font-semibold" /><span className="text-[13px] text-muted">{item.time}</span>{board}</p>
        {kind === "post" && <p className="mt-1 text-lg leading-snug font-bold wrap-anywhere">{item.title}</p>}
        <p className="mt-1 line-clamp-4 wrap-anywhere">{item.text}{item.pictures > 0 && <span className="text-muted"> [{t.editor.picture} ×{item.pictures}]</span>}</p>
        {kind === "comment" && <p className="mt-1.5 flex min-w-0 items-center gap-1.5 text-[13px] font-medium text-muted"><CornerDownRight className="size-3.5 shrink-0" aria-hidden /><span className="truncate">{item.title}</span></p>}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-pond bg-raised py-2 pr-2 pl-4">
          <div className="min-w-0 text-sm leading-snug">
            <p className="flex items-center gap-1.5 font-medium"><Trash2 className="size-4 shrink-0 text-danger" aria-hidden /><span className="wrap-anywhere">{item.deleted}</span></p>
            {item.blocked && <p className="mt-0.5 text-muted">{item.blocked}</p>}
          </div>
          {!item.blocked && <Button size="sm" variant="signal" pending={pending} onClick={restore} aria-label={`${t.bin.restore}: ${item.title || item.name}`}><RotateCcw className="size-4" aria-hidden />{t.bin.restore}</Button>}
        </div>
      </div>
    </li>
  );
}

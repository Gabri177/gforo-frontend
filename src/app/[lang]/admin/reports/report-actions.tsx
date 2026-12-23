"use client";

import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useActionError } from "@/components/use-action-error";
import { useSubmit } from "@/components/use-submit";
import { handleReport } from "@/lib/actions/admin";
import { attempt } from "@/lib/attempt";
import { useDictionary } from "@/lib/i18n/client";

type Props = { id: number; /** 已经删掉时是 null */ target: { kind: "post" | "comment"; id: number } | null; /** 举报的是私信，没有东西可以删 */ message?: boolean; author: ReactNode };

/** 两个按钮处理一条举报，举报的人会收到结果。 */
export function ReportActions({ id, target, message = false, author }: Props) {
  const t = useDictionary();
  const showError = useActionError();
  const [pending, run] = useSubmit();
  /** 正在处理的是哪个按钮：删掉，还是没问题 */
  const [choice, setChoice] = useState<boolean | null>(null);
  const handle = (approved: boolean, done: string) => run(async () => {
    const result = await attempt(handleReport({ id, approved, note: approved ? (message ? t.admin.noteHandled : t.admin.noteRemoved) : t.admin.noteFine, remove: approved && target ? target : undefined }));
    if (!result.ok) return showError(result);
    toast.success(done);
  }, () => setChoice(approved));
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      <Button size="sm" className={target ? "text-danger hover:[--rim:var(--danger)]" : undefined} pending={pending && choice === true} disabled={pending} onClick={() => handle(true, target ? t.admin.removedToast : t.admin.noted)}>{target ? t.admin.removeIt : message ? t.admin.breaksRules : t.notifications.read}</Button>
      {(target || message) && <Button size="sm" pending={pending && choice === false} disabled={pending} onClick={() => handle(false, t.admin.notedFine)}>{t.admin.itsFine}</Button>}
      <span className="ml-auto">{author}</span>
    </div>
  );
}

"use client";

import { Share2 } from "lucide-react";
import { toast } from "sonner";
import { ResultDrop } from "@/components/ui/liquid";
import { useDone } from "@/components/use-done";
import { useDictionary } from "@/lib/i18n/client";
import { shareLink } from "@/lib/share";
import { cn } from "@/lib/utils";
import { actionStyles } from "./like-button";

/** 分享帖子。电脑上点一下就复制好了，按钮自己变成“链接已复制”。 */
export function ShareButton({ path, title, className }: { path: string; title: string; className?: string }) {
  const t = useDictionary();
  const [done, flash] = useDone();
  const share = async () => {
    const result = await shareLink(path, title);
    if (result === "copied") flash();
    if (result === "failed") toast.error(t.thread.copyFailed);
  };
  return (
    <button type="button" onClick={() => void share()} className={cn(actionStyles, "shrink-0", className)}>
      {done ? <ResultDrop className="-ml-0.5 size-5" /> : <Share2 className="size-4.5" aria-hidden />}
      <span role="status">{done ? t.thread.copied : t.thread.share}</span>
    </button>
  );
}

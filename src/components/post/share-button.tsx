"use client";

import { ImageDown, Share2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ResultDrop } from "@/components/ui/liquid";
import { useDone } from "@/components/use-done";
import { useDictionary } from "@/lib/i18n/client";
import { shareLink } from "@/lib/share";
import type { CardContent } from "@/lib/share-card";
import { cn } from "@/lib/utils";
import { actionStyles } from "./like-button";
import { loadCardMaker, ShareCardDialog } from "./share-card";

/** 分享帖子。电脑上点一下就复制好了，按钮自己变成“链接已复制”。旁边的小图标把帖子做成一张图片。 */
export function ShareButton({ path, title, card, className }: { path: string; title: string; card?: CardContent; className?: string }) {
  const t = useDictionary();
  const [done, flash] = useDone();
  const [making, setMaking] = useState(false);
  const share = async () => {
    const result = await shareLink(path, title);
    if (result === "copied") flash();
    if (result === "failed") toast.error(t.thread.copyFailed);
  };
  return (
    <>
      <button type="button" onClick={() => void share()} className={cn(actionStyles, "shrink-0", className)}>
        {done ? <ResultDrop className="-ml-0.5 size-5" /> : <Share2 className="size-4.5" aria-hidden />}
        <span role="status">{done ? t.thread.copied : t.thread.share}</span>
      </button>
      {card && (
        <button type="button" title={t.card.make} aria-label={t.card.make} onPointerEnter={() => void loadCardMaker()} onClick={() => setMaking(true)} className={cn(actionStyles, "w-9 shrink-0 justify-center px-0")}>
          <ImageDown className="size-4.5" aria-hidden />
        </button>
      )}
      {card && <ShareCardDialog content={card} open={making} onOpenChange={setMaking} />}
    </>
  );
}

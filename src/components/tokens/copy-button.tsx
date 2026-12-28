"use client";

import { Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useLang } from "@/lib/i18n/client";
import { tokensWords } from "@/lib/i18n/features/tokens";
import { copyText } from "@/lib/share";

const SHOWN_MS = 2200;

/** 复制一段字。复制好了按钮上出现一个勾，过一会儿变回来。 */
export function CopyButton({ text, label, quiet, onCopied, className }: { text: string; label: string; /** 摆在代码旁边的小号 */ quiet?: boolean; onCopied?: () => void; className?: string }) {
  const w = tokensWords[useLang()];
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    if (!(await copyText(text))) return void toast.error(w.copyFailed);
    setDone(true);
    onCopied?.();
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setDone(false), SHOWN_MS);
  };
  return (
    <Button size={quiet ? "sm" : "md"} variant={quiet ? "ghost" : "signal"} done={done} onClick={() => void copy()} aria-label={done ? w.copied : label} className={className}>
      {!done && <Copy className="size-4" aria-hidden />}{(!quiet || done) && <span role="status">{done ? w.copied : label}</span>}
    </Button>
  );
}

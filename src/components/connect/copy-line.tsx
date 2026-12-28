"use client";

import { CopyButton } from "@/components/tokens/copy-button";
import { useLang } from "@/lib/i18n/client";
import { connectWords } from "@/lib/i18n/features/connect";

/** 要粘到别处去的一行字，全都看得见，旁边一个大的“复制”。 */
export function CopyLine({ children, onCopied }: { children: string; onCopied?: () => void }) {
  const w = connectWords[useLang()];
  return (
    <div className="pool flex flex-col gap-x-3 gap-y-2.5 p-3 pl-4.5 sm:flex-row sm:items-center">
      <code translate="no" className="min-w-0 flex-1 py-1 font-mono text-[14px] leading-relaxed wrap-anywhere select-all">{children}</code>
      <CopyButton text={children} label={w.copy} onCopied={onCopied} className="sm:min-w-28" />
    </div>
  );
}

"use client";

import { Rolling } from "@/components/ui/rolling";
import { formatSize } from "@/lib/files";
import { useLang } from "@/lib/i18n/client";
import { mediaWords } from "@/lib/i18n/features/media";
import type { FileState } from "@/lib/media";

/** 视频现在多大。还在压的说一声，压好了数字自己变。 */
export function VideoSize({ state }: { state: FileState }) {
  const lang = useLang();
  return <span className="block text-[13px] text-muted tabular-nums"><Rolling value={state.size}>{formatSize(state.size, lang)}</Rolling>{state.pending && ` · ${mediaWords[lang].shrinking}`}</span>;
}

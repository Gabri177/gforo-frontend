"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { formatSize, NO_SPACE, NOT_ALLOWED, TOO_LARGE, type NextLevel } from "@/lib/files";
import { useDictionary, useLang } from "@/lib/i18n/client";
import type { UploadResult } from "@/lib/upload";

const DURATION = 9000;

/** 说清楚为什么传不了、怎么办。能说清楚的返回 true，断网和登录过期这些不归这里管。 */
export function useUploadError() {
  const t = useDictionary();
  const lang = useLang();
  const router = useRouter();
  const size = (bytes: number) => formatSize(bytes, lang);
  const grow = (next: NextLevel | null, words: typeof t.files.grow) => next && words(next.exp.toLocaleString("en-US"), next.name, size(next.size));
  return (file: File, { code, limits, size: sent = file.size, image }: Extract<UploadResult, { ok: false }>): boolean => {
    if (code === NOT_ALLOWED) toast.error(t.files.notAllowed(file.name));
    else if (code === TOO_LARGE && limits) {
      const max = image ? limits.image : limits.file;
      // 大小没超过还是不行，就是边长太长了
      if (sent <= max) toast.error(t.files.tooWide(file.name), { duration: DURATION });
      else toast.error(size(sent) === size(max) ? t.files.justOver(file.name, size(max)) : t.files.overLimit(file.name, size(sent), size(max)), { duration: DURATION, description: grow(image ? limits.next.image : limits.next.file, t.files.grow) });
    } else if (code === NO_SPACE && limits) {
      toast.error(t.files.noSpace(size(Math.max(0, limits.quota - limits.used))), { duration: DURATION, description: [t.files.makeRoom, grow(limits.next.space, t.files.growSpace)].filter(Boolean).join(lang === "zh" ? "。" : ". "), action: { label: t.files.openFiles, onClick: () => router.push("/files") } });
    } else return false;
    return true;
  };
}

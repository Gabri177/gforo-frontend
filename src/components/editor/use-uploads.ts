"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { useActionError } from "@/components/use-action-error";
import { formatSize, mediaKind, NO_SPACE, NOT_ALLOWED, TOO_LARGE, type StoredFile } from "@/lib/files";
import { useDictionary, useLang } from "@/lib/i18n/client";
import { uploadFile, type UploadResult } from "@/lib/upload";

export type Upload = { id: number; name: string; preview: string | null; ratio: number; /** 断网了，在等着接上 */ waiting?: boolean; abort: AbortController };

/**
 * 一个一个传，这样放进正文的顺序和选的顺序一样。
 * 传的时候可以接着写；传完放在光标那一行的后面，不会打断正在写的字。
 */
export function useUploads(insert: (file: StoredFile) => void, onBusy?: (busy: boolean) => void) {
  const t = useDictionary();
  const lang = useLang();
  const router = useRouter();
  const showError = useActionError();
  const [uploads, setUploads] = useState<Upload[]>([]);
  const queue = useRef<{ upload: Upload; file: File }[]>([]);
  const running = useRef(false);
  const lastId = useRef(0);

  const forget = (upload: Upload) => {
    if (upload.preview) URL.revokeObjectURL(upload.preview);
    setUploads((current) => current.filter(({ id }) => id !== upload.id));
  };

  /** 说清楚为什么传不了、怎么办。能说清楚的返回 true */
  const explain = (file: File, { code, limits, size = file.size }: Extract<UploadResult, { ok: false }> & Pick<UploadResult, "limits" | "size">) => {
    if (code === NOT_ALLOWED) return !!toast.error(t.files.notAllowed(file.name));
    if (code === TOO_LARGE && limits) {
      const { file: max, next } = limits;
      return !!toast.error(t.files.overLimit(file.name, formatSize(size, lang), formatSize(max, lang)), { duration: 9000, description: next && t.files.grow(next.exp.toLocaleString("en-US"), next.name, formatSize(next.fileMb * 1024 * 1024, lang)) });
    }
    if (code === TOO_LARGE) return !!toast.error(t.files.tooLarge(file.name));
    if (code === NO_SPACE && limits) return !!toast.error(t.files.noSpace(formatSize(Math.max(0, limits.quota - limits.used), lang)), { duration: 9000, description: t.files.makeRoom, action: { label: t.files.openFiles, onClick: () => router.push("/files") } });
    return false;
  };

  const run = async () => {
    if (running.current) return;
    running.current = true;
    onBusy?.(true);
    for (let next = queue.current.shift(); next; next = queue.current.shift()) {
      const { upload, file } = next;
      const { id, abort } = upload;
      const update = (change: Partial<Upload>) => setUploads((current) => current.map((item) => (item.id === id ? { ...item, ...change } : item)));
      const result = await uploadFile(file, { signal: abort.signal, onProgress: (ratio) => update({ ratio }), onWaiting: (waiting) => update({ waiting }) });
      if (result.ok && !abort.signal.aborted) insert(result.data);
      else if (!result.ok && !abort.signal.aborted) {
        if (!explain(file, result)) {
          const rest = [file, ...queue.current.map((item) => item.file)];
          showError(result, () => add(rest));
          // 断网或登录过期时，后面的也传不了
          queue.current.forEach((item) => forget(item.upload));
          queue.current = [];
        }
      }
      forget(upload);
    }
    running.current = false;
    onBusy?.(false);
  };

  const add = (files: Iterable<File>) => {
    const added = Array.from(files, (file) => ({
      file,
      upload: { id: ++lastId.current, name: file.name, preview: file.type.startsWith("image/") || mediaKind(file.name) === "video" ? URL.createObjectURL(file) : null, ratio: 0, abort: new AbortController() },
    }));
    if (!added.length) return;
    queue.current.push(...added);
    setUploads((current) => [...current, ...added.map(({ upload }) => upload)]);
    void run();
  };

  const cancel = (upload: Upload) => {
    queue.current = queue.current.filter((item) => item.upload !== upload && item.upload.id !== upload.id);
    upload.abort.abort();
    forget(upload);
  };

  // 编辑框关掉时，没传完的停下来
  const live = useRef<Upload[]>([]);
  useEffect(() => { live.current = uploads; }, [uploads]);
  useEffect(() => () => {
    queue.current = [];
    live.current.forEach(({ abort }) => abort.abort());
  }, []);

  return { uploads, add, cancel };
}

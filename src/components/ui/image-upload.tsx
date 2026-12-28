"use client";

import { ImageUp } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { useActionError } from "@/components/use-action-error";
import { useUploadError } from "@/components/use-upload-error";
import { fileHref, IMAGE_ACCEPT, NOT_ALLOWED } from "@/lib/files";
import { useDictionary } from "@/lib/i18n/client";
import { uploadFile } from "@/lib/upload";
import { Button } from "./button";

type Props = { label: string; onUploaded: (src: string) => void; /** 裁成这么大的正方形 */ square?: number; onBusy?: (busy: boolean) => void };

/** 选一张图，传好后把地址交出去。头像、板块图标和公告的图片都用它。 */
export function ImageUpload({ label, onUploaded, square, onBusy }: Props) {
  const t = useDictionary();
  const showError = useActionError();
  const explain = useUploadError();
  const input = useRef<HTMLInputElement>(null);
  const [ratio, setRatio] = useState<number | null>(null);
  const pick = async (file?: File) => {
    if (!file) return;
    setRatio(0);
    onBusy?.(true);
    const result = await uploadFile(file, { square, onProgress: setRatio });
    setRatio(null);
    onBusy?.(false);
    // 这里只收图片，别的文件虽然也能传上来，但是用不了
    if (result.ok && result.data.image) onUploaded(fileHref({ ...result.data, width: null, height: null }));
    else if (result.ok || result.code === NOT_ALLOWED) toast.error(t.files.notImage);
    else if (!explain(file, result)) showError(result);
  };
  return (
    <>
      <input ref={input} type="file" hidden tabIndex={-1} accept={IMAGE_ACCEPT} onChange={(event) => { void pick(event.target.files?.[0]); event.target.value = ""; }} />
      <Button size="sm" pending={ratio !== null} progress={ratio ?? undefined} onClick={() => input.current?.click()}>{ratio === null ? <><ImageUp className="size-4" aria-hidden />{label}</> : `${Math.round(ratio * 100)}%`}</Button>
    </>
  );
}

"use client";

import { Check, ChevronRight, FolderOpen, HardDrive, Link2, Rocket, Trash2, Upload } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useUploads } from "@/components/editor/use-uploads";
import { FileBadge } from "@/components/post/file-card";
import { useFileState } from "@/components/post/use-file-state";
import { iconButtonStyles } from "@/components/shell/styles";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { RemoteImage } from "@/components/ui/remote-image";
import { useActionError } from "@/components/use-action-error";
import { useLeaveWarning } from "@/components/use-leave-warning";
import { useSubmit } from "@/components/use-submit";
import { deleteFile } from "@/lib/actions/bricks";
import { attempt } from "@/lib/attempt";
import { fileHref, formatSize, type FileLimits, type StoredFile } from "@/lib/files";
import { useDictionary, useLang } from "@/lib/i18n/client";
import { mediaWords } from "@/lib/i18n/features/media";
import { drain } from "@/lib/motion";
import { copyText } from "@/lib/share";
import { cn } from "@/lib/utils";
import { Empty } from "@/components/ui/empty";
import { Mark } from "@/components/ui/mark";

type Item = StoredFile & { /** 大小和时间，服务端写好的 */ about: string };

export function FileManager({ files, used, saved, quota, limits: { image, file: max, next } }: { files: Item[]; used: number; saved: number; quota: number; limits: FileLimits }) {
  const t = useDictionary();
  const lang = useLang();
  const router = useRouter();
  const showError = useActionError();
  /** 再升到哪一级能传更大的：先说视频和文件，那是最常不够的 */
  const larger = next.file ?? next.image;
  const input = useRef<HTMLInputElement>(null);
  const finished = useRef(0);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<Item | null>(null);
  const [pending, run] = useSubmit();
  /** 刚复制过哪一个，图标变成勾 */
  const [copied, setCopied] = useState("");
  const { uploads, add, cancel } = useUploads(() => { finished.current++; }, (uploading) => {
    setBusy(uploading);
    if (uploading || !finished.current) return;
    toast.success(t.files.uploaded(finished.current));
    finished.current = 0;
    router.refresh();
  });
  useLeaveWarning(busy);
  // 有文件变小了：大小、已用的空间都跟着变。几个一起好的，只更新一次
  const later = useRef<ReturnType<typeof setTimeout>>(undefined);
  const onShrunk = useCallback(() => { clearTimeout(later.current); later.current = setTimeout(() => router.refresh(), 400); }, [router]);

  const copy = async (file: Item) => {
    try {
      if (!(await copyText(new URL(fileHref({ ...file, width: null, height: null }), location.origin).href))) throw new Error("copy");
      toast.success(t.files.copied);
      setCopied(file.fileKey);
      setTimeout(() => setCopied((key) => (key === file.fileKey ? "" : key)), 2000);
    } catch {
      toast.error(t.files.copyFailed);
    }
  };
  const remove = () => removing && run(async () => {
    const restore = drain(document.getElementById(`file-${removing.fileKey}`));
    const result = await attempt(deleteFile(removing.fileKey));
    if (!result.ok) {
      restore();
      return showError(result);
    }
    toast.success(t.files.deleted);
  }, () => setRemoving(null));

  return (
    <div onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); add(event.dataTransfer.files); }}>
      <div className="mb-3 flex items-center gap-4 px-1">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-sm text-muted tabular-nums"><HardDrive className="size-4 shrink-0" aria-hidden />{t.files.used(formatSize(used, lang), formatSize(quota, lang))}</p>
          <div aria-hidden className={cn("tube mt-1.5 h-2.5 max-w-64 bg-ink/8", used / quota > 0.9 ? "[--water:var(--danger)]" : "[--water:var(--muted)]")}><div className={cn(used >= quota && "full")} style={{ width: `${Math.min(100, (used / quota) * 100)}%` }} /></div>
          {saved > 0 && <p className="mt-1 text-[13px] text-muted tabular-nums">{mediaWords[lang].savedAll(formatSize(saved, lang))}</p>}
        </div>
        <input ref={input} type="file" multiple hidden tabIndex={-1} onChange={(event) => { add([...(event.target.files ?? [])]); event.target.value = ""; }} />
        <Button variant="signal" onClick={() => input.current?.click()}><Upload className="size-[18px]" aria-hidden />{t.files.upload}</Button>
      </div>
      <Link href="/titles" className="panel group mb-3 flex items-center gap-3.5 p-4 transition-shadow hover:shadow-lift sm:px-5">
        <Mark icon={Rocket} tone={2} className="size-11" />
        <span className="min-w-0 flex-1 leading-snug"><span className="block font-bold tabular-nums">{t.files.limit(formatSize(image, lang), formatSize(max, lang))}</span><span className="block text-sm text-muted wrap-anywhere">{larger ? t.files.grow(larger.exp.toLocaleString("en-US"), larger.name, formatSize(larger.size, lang)) : next.space ? t.files.growSpace(next.space.exp.toLocaleString("en-US"), next.space.name, formatSize(next.space.size, lang)) : t.files.limitTop}</span></span>
        <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
      </Link>
      {uploads.length > 0 && (
        <ul className="panel mb-3 p-2">
          {uploads.map((upload) => (
            <li key={upload.id} className="flex items-center gap-3 px-3 py-2">
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{upload.waiting ? t.files.waiting : upload.name}</span><span role="progressbar" aria-label={upload.name} aria-valuenow={Math.round(upload.ratio * 100)} className="tube mt-1.5 block h-2.5"><span className={cn(upload.ratio >= 1 && "full")} style={{ width: `${upload.ratio * 100}%` }} /></span></span>
              <Button size="sm" variant="ghost" aria-label={t.files.stop(upload.name)} onClick={() => cancel(upload)}>{t.editor.cancel}</Button>
            </li>
          ))}
        </ul>
      )}
      {files.length ? (
        <ul className="panel p-2">
          {files.map((file) => (
            <li key={file.fileKey} id={`file-${file.fileKey}`} className="flex items-center gap-3 wash p-2.5">
              <a href={fileHref({ ...file, width: null, height: null })} target="_blank" rel="noopener" className="flex min-w-0 flex-1 items-center gap-3.5">
                {file.image
                  ? <RemoteImage src={fileHref(file)} className="size-12 shrink-0 blob rounded-drop bg-raised object-cover" fallback={<FileBadge name={file.name} className="size-12 bg-raised" />} />
                  // eslint-disable-next-line @next/next/no-img-element
                  : file.poster ? <img src={`/file/${file.fileKey}?v=poster`} alt="" loading="lazy" className="size-12 shrink-0 blob rounded-drop bg-raised object-cover" />
                  : <FileBadge name={file.name} className="size-12 bg-raised" />}
                <span className="min-w-0 flex-1 leading-snug">
                  <span className="block truncate font-medium" title={file.name}>{file.name}</span>
                  <span className="block truncate text-[13px] text-muted tabular-nums">{file.pending && <Shrinking key={file.fileKey} fileKey={file.fileKey} onDone={onShrunk} />}{file.about}{!file.image && ` · ${t.files.downloads(file.downloads)}`}</span>
                </span>
              </a>
              <button type="button" onClick={() => copy(file)} aria-label={`${t.files.copy}: ${file.name}`} title={t.files.copy} className={iconButtonStyles}>{copied === file.fileKey ? <Check className="pop size-[18px] text-ok" strokeWidth={3} aria-hidden /> : <Link2 className="size-[18px]" aria-hidden />}</button>
              <button type="button" onClick={() => setRemoving(file)} aria-label={`${t.files.delete}: ${file.name}`} title={t.files.delete} className={cn(iconButtonStyles, "-ml-2 hover:text-danger")}><Trash2 className="size-[18px]" aria-hidden /></button>
            </li>
          ))}
        </ul>
      ) : !uploads.length && <Empty pet="storing" icon={FolderOpen} tone={1}>{t.files.empty}</Empty>}
      <ConfirmDialog open={removing !== null} onOpenChange={(open) => !open && setRemoving(null)} pending={pending} onConfirm={remove} action={t.files.delete} title={t.files.deleteTitle} body={`${removing?.name ?? ""}\n${t.files.deleteBody}`} />
    </div>
  );
}

/** 还在压：写上做到哪儿了，好了告诉外面。 */
function Shrinking({ fileKey, onDone }: { fileKey: string; onDone: () => void }) {
  const w = mediaWords[useLang()];
  const state = useFileState(fileKey);
  const done = !!state && !state.pending;
  useEffect(() => { if (done) onDone(); }, [done, onDone]);
  return <span className="font-semibold text-ink">{w.shrinking}{state && state.percent > 0 && state.percent < 100 && ` ${state.percent}%`} · </span>;
}

"use client";

import { FileX2, History, Hourglass, PiggyBank, RotateCcw } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { FileBadge } from "@/components/post/file-card";
import { Button } from "@/components/ui/button";
import { Heading } from "@/components/ui/heading";
import { RemoteImage } from "@/components/ui/remote-image";
import { Rolling } from "@/components/ui/rolling";
import { useActionError } from "@/components/use-action-error";
import { useSubmit } from "@/components/use-submit";
import { compressOlder, readMedia, retryMedia } from "@/lib/actions/media";
import type { ActionResult } from "@/lib/actions/run";
import { attempt } from "@/lib/attempt";
import { formatSize } from "@/lib/files";
import { useLang } from "@/lib/i18n/client";
import { mediaWords } from "@/lib/i18n/features/media";
import type { MediaFile, MediaStatus } from "@/lib/media";
import { cn } from "@/lib/utils";

const LOOK_AGAIN_MS = 4000;

/** 省了多少、正在压什么、以前传的、没压成的。有事在做时，隔几秒自己更新。 */
export function MediaPanel({ first, enabled }: { first: MediaStatus; enabled: boolean }) {
  const lang = useLang();
  const w = mediaWords[lang].admin;
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const [doing, setDoing] = useState("");
  const [seen, setSeen] = useState(first);
  const [status, setStatus] = useState(first);
  // 保存设置以后，整页会重新拿一份
  if (seen !== first) { setSeen(first); setStatus(first); }
  const { now, waiting, older, pictures, videos, failed, failedCount } = status;
  const active = now.length > 0 || waiting > 0 || older.on;
  useEffect(() => {
    if (!active) return;
    let left = false;
    const timer = setInterval(async () => {
      if (document.hidden) return;
      const result = await attempt(readMedia());
      if (!left && result.ok) setStatus(result.data);
    }, LOOK_AGAIN_MS);
    return () => { left = true; clearInterval(timer); };
  }, [active]);

  const act = (name: string, task: () => Promise<ActionResult<MediaStatus>>, done: string) => run(async () => {
    const result = await attempt(task());
    if (!result.ok) return showError(result, () => act(name, task, done));
    setStatus(result.data);
    toast.success(done);
  }, () => setDoing(name));
  const busy = (name: string) => pending && doing === name;
  const number = (n: number) => n.toLocaleString("en-US");
  const size = (bytes: number) => formatSize(bytes, lang);
  const saved = pictures.before - pictures.after + videos.before - videos.after;
  const most = Math.max(pictures.before, videos.before, 1);
  const done = Math.max(0, older.total - older.left);

  return (
    <div className="space-y-4">
      <section className="panel space-y-4 p-5 sm:p-6">
        <Heading icon={PiggyBank} tone={5}>{w.savings}</Heading>
        {pictures.count + videos.count === 0 ? <p className="text-muted">{w.nothing}</p> : (
          <>
            <p className="font-display text-2xl leading-tight font-extrabold"><Rolling value={saved}>{w.total(size(Math.max(0, saved)))}</Rolling></p>
            {([[w.pictures, pictures], [w.videos, videos]] as const).map(([name, kind]) => kind.count > 0 && (
              <div key={name}>
                <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm"><span className="font-semibold">{name} <span className="font-normal text-muted tabular-nums">{w.count(number(kind.count))}</span></span><span className="text-muted tabular-nums">{w.from(size(kind.before), size(kind.after))}</span></p>
                {/* 浅的是原来，深的是现在 */}
                <div aria-hidden className="relative mt-1.5 h-3">
                  <div className="tube absolute inset-0 bg-ink/6 [--water:color-mix(in_srgb,var(--ink)_16%,transparent)]"><span className={cn(kind.before === most && "full")} style={{ width: `${(kind.before / most) * 100}%` }} /></div>
                  <div className="tube absolute inset-0 bg-transparent [--water:var(--ok)]"><span style={{ width: `${(kind.after / most) * 100}%` }} /></div>
                </div>
              </div>
            ))}
          </>
        )}
      </section>

      <section className="panel space-y-3 p-5 sm:p-6">
        <Heading icon={Hourglass} tone={2}>{w.queue}</Heading>
        {now.map((file) => (
          <Row key={file.fileKey} file={file}>
            <span className="tube mt-1.5 block h-2.5" role="progressbar" aria-label={file.name} aria-valuenow={file.percent}><span style={{ width: `${file.percent}%` }} /></span>
          </Row>
        ))}
        <p role="status" className="text-muted tabular-nums">{waiting > now.length ? (now.length ? w.behind : w.waitingFor)(number(waiting - now.length)) : now.length ? "" : enabled ? w.idle : w.idleOff}</p>
      </section>

      {enabled && (older.on || older.left > 0) && (
        <section className="panel space-y-3 p-5 sm:p-6">
          <Heading icon={History} tone={6}>{w.older}</Heading>
          <p className="text-[15px] text-muted">{w.olderHint}</p>
          {older.on && <div role="progressbar" aria-label={w.older} aria-valuenow={Math.round((done / older.total) * 100)} className="tube h-2.5"><span style={{ width: `${(done / older.total) * 100}%` }} /></div>}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-semibold tabular-nums">{older.on ? w.olderDone(number(done), number(older.total)) : w.olderLeft(number(older.left))}</p>
            <Button variant={older.on ? "outline" : "signal"} pending={busy("older")} onClick={() => act("older", () => compressOlder(!older.on), older.on ? w.olderStopped : w.olderStarted)}>{older.on ? w.olderStop : w.olderStart}</Button>
          </div>
        </section>
      )}

      {failedCount > 0 && (
        <section className="panel space-y-3 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Heading icon={FileX2} tone={8}>{w.failed}</Heading>
            {enabled && failedCount > 1 && <Button size="sm" pending={busy("all")} onClick={() => act("all", () => retryMedia(), w.retried)}><RotateCcw className="size-4" aria-hidden />{w.retryAll}</Button>}
          </div>
          <p className="text-[15px] text-muted">{w.failedHint}{failedCount > failed.length && ` ${w.failedMore(number(failedCount))}`}</p>
          <ul className={cn("-mx-2 max-h-96 overflow-y-auto", failed.length > 5 && "fade-end pb-6")}>
            {failed.map((file) => (
              <li key={file.fileKey} className="wash px-2 py-2">
                <Row file={file} action={enabled && <Button size="sm" variant="ghost" aria-label={`${w.retry}: ${file.name}`} pending={busy(file.fileKey)} onClick={() => act(file.fileKey, () => retryMedia(file.fileKey), w.retried)}>{w.retry}</Button>}>
                  <span className="block text-[13px] text-muted">{size(file.size)} · {w.notes[file.note ?? ""] ?? w.noteOther}</span>
                </Row>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** 一个文件：小图、名字，和下面的一行。点一下打开看。 */
function Row({ file, action, children }: { file: MediaFile; action?: ReactNode; children: ReactNode }) {
  const href = `/file/${file.fileKey}`;
  return (
    <div className="flex items-center gap-3">
      <a href={href} target="_blank" rel="noopener" className="flex min-w-0 flex-1 items-center gap-3">
        {file.image ? <RemoteImage src={href} className="size-11 shrink-0 blob rounded-drop bg-raised object-cover" fallback={<FileBadge name={file.name} className="size-11 bg-raised" />} /> : <FileBadge name={file.name} className="size-11 bg-raised" />}
        <span className="min-w-0 flex-1 leading-snug"><span className="block truncate font-medium" title={file.name}>{file.name}</span>{children}</span>
      </a>
      {action}
    </div>
  );
}

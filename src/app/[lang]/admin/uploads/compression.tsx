import { TriangleAlert } from "lucide-react";
import { getMediaStatus } from "@/lib/api/admin";
import { mediaWords } from "@/lib/i18n/features/media";
import { getLang } from "@/lib/i18n/server";
import type { UploadSettings } from "@/lib/uploads";
import { CompressionForm } from "./compression-form";
import { MediaPanel } from "./media-panel";

/** 自动压缩：怎么压、省了多少、正在压什么、哪些没压成。设置存在 UploadSettings 里，和“能传多大”是同一处。 */
export async function Compression({ settings: { compression } }: { settings: UploadSettings }) {
  const w = mediaWords[await getLang()].admin;
  const status = await getMediaStatus();
  const [title, hint] = !status.alive ? [w.away, w.awayHint] : (w.problems[status.problem ?? ""] ?? []);
  return (
    <div className="space-y-4">
      <p className="flex items-center gap-2.5 px-1 font-bold"><span aria-hidden className={`size-3 pebble ${compression.enabled ? "bg-ok" : "bg-muted"}`} />{compression.enabled ? w.isOn : w.isOff}</p>
      {compression.enabled && title && (
        <div role="alert" className="panel flex items-start gap-3 p-4 sm:p-5">
          <TriangleAlert className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden />
          <div className="min-w-0 leading-relaxed"><p className="font-bold">{title}</p><p className="text-[15px] text-muted">{hint}{!status.alive && <> <code className="font-mono text-[13px] text-ink wrap-anywhere">docker compose up -d media</code></>}</p></div>
        </div>
      )}
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
        <CompressionForm key={JSON.stringify(compression)} compression={compression} />
        <MediaPanel first={status} enabled={compression.enabled} />
      </div>
    </div>
  );
}

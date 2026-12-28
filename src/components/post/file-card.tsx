import { Download } from "lucide-react";
import { cn } from "@/lib/utils";
import { extensionOf, mediaKind } from "@/lib/files";
import type { FileState } from "@/lib/media";
import { VideoSize } from "./video-size";

type Props = { href: string; name: string; size?: string; /** 视频压小以后，大小会变 */ state?: FileState | null };

/** 文件后缀做成的小图标，一眼能看出是什么。 */
export function FileBadge({ name, className = "size-11" }: { name: string; className?: string }) {
  return <span aria-hidden className={cn("grid shrink-0 place-items-center blob rounded-drop bg-surface font-display text-[11px] leading-none font-bold text-muted uppercase", className)}>{extensionOf(name).slice(0, 4) || "···"}</span>;
}

/** 正文里分享的文件。音频直接能放，其他的点一下就下载。视频见 VideoPlayer。 */
export function FileCard({ href, name, size, state }: Props) {
  const kind = mediaKind(name) === "audio";
  const card = (
    <a href={href} download={name} className="file-card">
      <FileBadge name={name} />
      <span className="min-w-0 flex-1 leading-snug">
        <span className="block truncate font-semibold" title={name}>{name || href}</span>
        {state ? <VideoSize state={state} /> : size && <span className="block text-[13px] text-muted">{size}</span>}
      </span>
      <Download className="mr-1 size-[18px] shrink-0 text-muted" aria-hidden />
    </a>
  );
  if (!kind) return card;
  return (
    <span className="my-1 block max-w-full space-y-2">
      <audio src={href} controls preload="metadata" className="w-full max-w-md" />
      {card}
    </span>
  );
}

"use client";

import { ExternalLink } from "lucide-react";
import { useState } from "react";
import { pictureShape } from "@/lib/files";
import { useDictionary } from "@/lib/i18n/client";
import type { VideoLink } from "@/lib/video-links";
import { PlayDrop } from "./video-player";

/** 别的网站的视频。点了播放才去连那个网站，没点之前对方不知道有人在看。 */
export function OutsideVideo({ video, href }: { video: VideoLink; href: string }) {
  const t = useDictionary();
  const [playing, setPlaying] = useState(false);
  const site = t.files.sites[video.site];
  return (
    <span className="my-1 block w-[min(100%,36rem)] space-y-1.5">
      <span data-shape={pictureShape(href)} className={`picture relative block bg-black/90 [--dip:min(10px,3.5%)] ${video.tall ? "mx-0 aspect-9/16 max-w-72" : "aspect-video"}`}>
        {playing
          ? <iframe src={video.player} title={site} allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" className="absolute inset-0 size-full border-0" />
          : (
            <button type="button" onClick={() => setPlaying(true)} aria-label={t.files.play(site)} style={{ background: `radial-gradient(120% 90% at 30% 15%, color-mix(in srgb, ${video.color} 55%, #14140f), #14140f)` }}
              className="group absolute inset-0 flex size-full cursor-pointer flex-col items-center justify-center gap-3 text-white">
              <PlayDrop className="size-16 transition-transform duration-300 group-hover:scale-110 group-active:scale-95" />
              <span className="text-sm font-semibold">{site}</span>
            </button>
          )}
      </span>
      <a href={href} target="_blank" rel="nofollow ugc noopener noreferrer" className="inline-flex max-w-full items-center gap-1.5 text-sm text-muted! no-underline! hover:text-ink!"><ExternalLink className="size-3.5 shrink-0" aria-hidden />{t.files.openOn(site)}</a>
    </span>
  );
}

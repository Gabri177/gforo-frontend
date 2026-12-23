"use client";

import { ExternalLink, ImageOff, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { useState } from "react";
import { RemoteImage } from "@/components/ui/remote-image";
import { imageSize, pictureShape } from "@/lib/files";
import { useDictionary } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

type Props = { src?: string; alt?: string; title?: string; /** 图片本身就是一个链接，点它要去那个网页 */ linked?: boolean };

/** 和 globals.css 里 .prose-post img 的最大高度一致。 */
const MAX_HEIGHT_REM = 32;

const control = "grid size-11 place-items-center pebble bg-black/70 text-white hover:bg-black";

/** 帖子里的图片，点一下看大图。打不开时写明是图片坏了，免得看起来像一层空楼。 */
export function PostImage({ src, alt, title, linked = false }: Props) {
  const t = useDictionary();
  // 细长的图，边上的起伏要浅一点，不然像长了疙瘩
  const [narrow, setNarrow] = useState(false);
  // 在这里上传的图知道宽和高，先把位置留好，图片出来时下面的字不会跳
  const size = src ? imageSize(src) : null;
  const room = size && { width: `min(100%, ${size.width}px, ${(MAX_HEIGHT_REM * size.width) / size.height}rem)` };
  // minWidth：有的网站在图片失效后，会给一张 1 个像素的空白图
  const image = (
    <RemoteImage src={src} alt={alt} title={title} minWidth={2} onSettled={(image) => setNarrow(!!image && image.naturalHeight > image.naturalWidth * 2)}
      style={size ? { aspectRatio: `${size.width} / ${size.height}`, width: linked ? room?.width : "100%" } : undefined} className={cn("picture", size && "bg-raised", narrow && "[--bend:0.7] [--dip:5px]")} data-shape={src && pictureShape(src)}
      fallback={<span className="inline-flex max-w-full items-center gap-2 rounded-drop bg-raised px-4 py-1.5 text-sm text-muted"><ImageOff className="size-4 shrink-0" aria-hidden />{alt || t.thread.imageFailed}</span>} />
  );
  if (linked) return image;
  return (
    <Dialog.Root>
      {/* 图片坏了就没有大图可看，按钮跟着失效 */}
      <Dialog.Trigger aria-label={alt ? `${t.thread.zoomImage}: ${alt}` : t.thread.zoomImage} style={room ?? undefined}
        className="my-1 mr-2 inline-block max-w-full cursor-zoom-in align-bottom not-has-[img]:pointer-events-none not-has-[img]:w-auto!">{image}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="veil fixed inset-0 z-50 bg-black/85" />
        <Dialog.Content aria-describedby={undefined} className="fixed inset-0 z-50 grid place-items-center p-2 outline-none sm:p-6">
          <Dialog.Title className="sr-only">{alt || t.thread.zoomImage}</Dialog.Title>
          <Dialog.Close aria-label={t.nav.close} className="absolute inset-0 cursor-zoom-out" tabIndex={-1} />
          <RemoteImage src={src} alt={alt} loading="eager" className="pointer-events-none relative max-h-[calc(100dvh-1rem)] max-w-full picture [--bend:0.8] [--dip:min(11px,2.5%)] bg-white object-contain sm:max-h-[calc(100dvh-3rem)]" fallback={null} />
          <div className="absolute top-3 right-3 flex gap-2">
            <a href={src} target="_blank" rel="nofollow ugc noopener noreferrer" aria-label={t.thread.openImage} title={t.thread.openImage} className={control}><ExternalLink className="size-5" aria-hidden /></a>
            <Dialog.Close aria-label={t.nav.close} className={control}><X className="size-5" strokeWidth={2.5} aria-hidden /></Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

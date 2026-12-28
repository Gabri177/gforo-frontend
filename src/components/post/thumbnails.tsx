"use client";

import { useState } from "react";
import { RemoteImage } from "@/components/ui/remote-image";
import { isImageSrc, PICTURE_SHAPES, pictureShape } from "@/lib/files";
import { cn } from "@/lib/utils";

/** wide 铺满一整行；tall 一样高，靠左放；small 是原尺寸；broken 打不开 */
type Shape = "wide" | "tall" | "small" | "broken";
type Settled = { shape: Shape; ratio: number };

function measure(image: HTMLImageElement | null): Settled {
  if (!image) return { shape: "broken", ratio: 0 };
  const { naturalWidth: width, naturalHeight: height } = image;
  const ratio = width / (height || 1);
  if (ratio >= 1.2) return { shape: width >= 480 ? "wide" : "small", ratio };
  return { shape: height >= 240 ? "tall" : "small", ratio };
}

/**
 * 卡片里的图片，每张都是一摊不规则的水。几张并排时一样高，中间的缝也是弯的；只有一张时，横图铺满，竖图靠左，旁边不垫颜色。
 * 打不开的直接不占位置，点进帖子才写明是图片坏了。
 */
export function Thumbnails({ images }: { images: string[] }) {
  const [settled, setSettled] = useState<Record<string, Settled>>({});
  const shown = images.filter((src) => isImageSrc(src) && settled[src]?.shape !== "broken");
  if (shown.length === 0) return null;
  const only = shown.length === 1 ? settled[shown[0]] : undefined;
  const settle = (src: string, image: HTMLImageElement | null) => {
    const next = measure(image);
    setSettled((current) => (current[src]?.shape === next.shape ? current : { ...current, [src]: next }));
  };
  const small = only?.shape === "small";
  const tall = only?.shape === "tall";
  return (
    <div className={cn("mt-3 flex gap-1.5 sm:gap-2", !small && (shown.length === 1 ? "aspect-video sm:aspect-2/1" : shown.length === 2 ? "aspect-8/3" : "aspect-3/1"))}>
      {shown.map((src, i) => (
        <span key={src} data-shape={shown.length > 1 ? (pictureShape(shown[0]) + i) % PICTURE_SHAPES : pictureShape(src)} style={tall ? { aspectRatio: Math.max(only.ratio, 0.75) } : undefined}
          className={cn("picture", small ? "max-w-full" : tall ? "h-full [--dip:min(9px,4%)]" : "h-full min-w-0 flex-1 basis-0", !settled[src] && "bg-raised")}>
          {/* 很长的截图只露出最上面一段，不然会缩成一条细缝 */}
          <RemoteImage src={src} minWidth={2} fallback={null} onSettled={(image) => settle(src, image)}
            className={cn("transition-opacity duration-300", small ? "max-h-72 max-w-full" : "size-full object-cover", tall && "object-top", !settled[src] && "opacity-0")} />
        </span>
      ))}
    </div>
  );
}

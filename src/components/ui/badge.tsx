import type { CSSProperties } from "react";
import { badgeName, effectOf, spareBadge, type BadgeArt } from "@/lib/badges";
import { cn } from "@/lib/utils";
import { RemoteImage } from "./remote-image";

type Props = { art: BadgeArt; level: boolean; className?: string; /** 一出现就动一次。不填的话，鼠标移到外层的 badge-host 上才动 */ lively?: boolean };

/** 称号的徽章。换了图案或动效想再动一次，就换一个 key。 */
export function Badge({ art, level, className, lively = false }: Props) {
  const spare = spareBadge(level);
  const src = art.iconUrl || spare;
  // 光只照在图案上，不照到旁边的空白；引号和反斜杠要转成网址里的写法
  const mask = { "--badge": `url("${src.replace(/["\\\n]/g, encodeURIComponent)}")` } as CSSProperties;
  const image = cn("size-full object-contain", !badgeName(src) && "blob rounded-drop");
  return (
    <span aria-hidden data-effect={effectOf({ ...art, iconUrl: src })} style={mask} className={cn("badge size-5", lively && "badge-lively", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <RemoteImage src={src} className={image} fallback={<img src={spare} alt="" className={image} />} />
    </span>
  );
}

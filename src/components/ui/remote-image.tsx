"use client";

import { useState, type ComponentProps, type ReactNode } from "react";
import { isImageSrc } from "@/lib/files";

type Props = Omit<ComponentProps<"img">, "src" | "onError" | "onLoad"> & {
  src: string | null | undefined;
  fallback: ReactNode;
  /** 比这还窄的图当作打不开 */
  minWidth?: number;
  /** 图片加载好了给图片，打不开给 null */
  onSettled?: (image: HTMLImageElement | null) => void;
};

/**
 * 用户或管理员填的图片，可能来自任意网站，所以不走 next/image。
 * 地址为空、不认识或加载失败时显示 fallback。
 */
export function RemoteImage({ src, alt = "", fallback, minWidth = 0, onSettled, ...props }: Props) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (!src || !isImageSrc(src) || failedSrc === src) return fallback;
  const fail = () => {
    setFailedSrc(src);
    onSettled?.(null);
  };
  // 图片可能在页面脚本就绪前就加载完或失败了，那时收不到事件，所以挂上时也查一次。
  const check = (image: HTMLImageElement | null) => {
    if (!image?.complete) return;
    // 有的浏览器把没写尺寸的 SVG 也报成 0，解不开才算真的坏了
    if (image.naturalWidth === 0) image.decode().then(() => onSettled?.(image), fail);
    else if (image.naturalWidth < minWidth) fail();
    else onSettled?.(image);
  };
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img ref={check} src={src} alt={alt} loading="lazy" referrerPolicy="no-referrer" onError={fail} onLoad={(event) => check(event.currentTarget)} {...props} />
  );
}

"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState, type MouseEvent, type ReactNode } from "react";
import { useDictionary } from "@/lib/i18n/client";

/**
 * 一团墨水盖住的剧透。点墨水、或者选中小眼睛按回车和空格，墨水沉下去；再点小眼睛又盖上。
 * 盖着时里面的字读屏软件不念、选不中也复制不走，链接点不到。media 是里面有图片、视频或文件，整块盖住。
 */
export function Spoiler({ media = false, children }: { media?: boolean; children: ReactNode }) {
  const t = useDictionary().spoiler;
  const [open, setOpen] = useState(false);
  const toggle = (event: MouseEvent) => {
    // 套在链接里时，这一下只是看剧透，不要跟着跳走
    event.preventDefault();
    event.stopPropagation();
    setOpen(!open);
  };
  const label = open ? t.cover : t.show;
  return (
    // data-nosnippet：搜索引擎的摘要里也不要露出来
    <span className={media ? "spoiler picture" : "spoiler"} data-open={open || undefined} data-media={media || undefined} data-nosnippet="" onClick={open ? undefined : toggle}>
      <button type="button" className="spoiler-eye" aria-expanded={open} aria-label={label} title={label} onClick={toggle}>
        {open ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
        {media && <span>{open ? t.cover : t.word}</span>}
      </button>
      {/* 看不见的连接符，不让小眼睛单独留在上一行 */}
      {!media && "\u2060"}
      <span className="spoiler-inside" inert={!open} aria-hidden={!open || undefined}>{children}</span>
    </span>
  );
}

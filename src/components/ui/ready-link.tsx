"use client";

import Link, { useLinkStatus } from "next/link";
import { useRouter } from "next/navigation";
import { use, useEffect, useEffectEvent, useRef, type ComponentProps } from "react";
import { useGoing } from "@/lib/going";
import { InCard } from "./in-card";

type Props = Omit<ComponentProps<typeof Link>, "href" | "prefetch" | "onPointerEnter" | "onFocus" | "ref"> & {
  href: string;
  /** 多半会点的，比如列表里的帖子：手机上没有“悬停”，停在屏幕里就先准备 */
  likely?: boolean;
};

/** 在屏幕里停了这么久才算在看，快速滑过去的不取。 */
const DWELL_MS = 400;

const saving = () => (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;

/**
 * 鼠标、手指或键盘焦点一碰到，就把那一页的内容取好，点下去马上显示，不闪骨架屏。
 * 能提前取的内容见 lib/api/queries.ts 里的 "use cache: private"。只在正式构建里生效。
 * 不用 prefetch 属性：改属性后要等浏览器重新判断链接是否在屏幕里，常常点下去了还没开始取。
 */
export function ReadyLink({ href, likely = false, children, ...props }: Props) {
  const router = useRouter();
  const link = useRef<HTMLAnchorElement>(null);
  const inCard = use(InCard);
  const prepare = () => router.prefetch(href, { kind: "full" });
  const prepareSeen = useEffectEvent(prepare);
  useEffect(() => {
    if (!likely || !link.current || !matchMedia("(hover: none)").matches || saving()) return;
    let timer = 0;
    const observer = new IntersectionObserver(([entry]) => {
      clearTimeout(timer);
      if (entry.isIntersecting) timer = window.setTimeout(prepareSeen, DWELL_MS);
    });
    observer.observe(link.current);
    return () => { clearTimeout(timer); observer.disconnect(); };
  }, [likely, href]);
  return <Link ref={link} href={href} replace={inCard} onPointerEnter={prepare} onFocus={prepare} {...props}>{children}<LinkGoing /></Link>;
}

/** 放在 Link 里面：点了以后下一页迟迟不来，顶部就有水流过去，知道点到了。 */
export function LinkGoing() {
  useGoing(useLinkStatus().pending);
  return null;
}

"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useState, useTransition, type MouseEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { useUnread } from "@/components/shell/unread";
import { useGoing } from "@/lib/going";
import { useDictionary } from "@/lib/i18n/client";

/** 想在新标签页里打开的，交给浏览器。 */
export const wantsNewTab = (event: MouseEvent) => event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

type Props = { href: string; className?: string; children: ReactNode; /** 在小窗里才有：去到以后把小窗收起来 */ onOpened?: () => void };

/** 点开一条通知：先问清楚它在哪一层，顺便标为已读，再像平常那样流到那一页，不整页重新加载。 */
export function NoticeLink({ href, onOpened, ...props }: Props) {
  const router = useRouter();
  const t = useDictionary();
  const { reload } = useUnread();
  const [pending, startTransition] = useTransition();
  useGoing(pending);
  // 到了才收小窗：收起时会退掉多记的那步历史，早了会把跳转也取消
  const [arrived, setArrived] = useState(false);
  const tell = useEffectEvent(() => onOpened?.());
  useEffect(() => { if (arrived) tell(); }, [arrived]);
  const open = (event: MouseEvent) => {
    if (wantsNewTab(event)) return;
    event.preventDefault();
    if (pending) return;
    startTransition(async () => {
      const response = await fetch(href, { headers: { accept: "application/json" }, cache: "no-store" }).catch(() => null);
      if (!response) return void toast.error(t.notifications.offline);
      const to = response.ok ? ((await response.json().catch(() => null)) as string | null) : null;
      if (!to) return location.assign(href);
      startTransition(() => {
        // 刚看过的帖子浏览器里还留着旧的，先作废，不然看不到新回复
        router.refresh();
        // 小窗打开时多记了一步历史，用掉它，返回时才不会多按一次
        if (onOpened) router.replace(to);
        else router.push(to);
        setArrived(true);
      });
      reload();
    });
  };
  return <a href={href} onClick={open} {...props} />;
}

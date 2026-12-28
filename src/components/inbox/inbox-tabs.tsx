"use client";

import { Bell, MessagesSquare } from "lucide-react";
import { ReadyLink } from "@/components/ui/ready-link";
import { useUnread } from "@/components/shell/unread";
import { Flow } from "@/components/ui/flow";
import { Mark } from "@/components/ui/mark";
import { useDictionary } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/** 消息页最上面的两个标题：通知和私信，各有自己的图标和颜色。没读的那边写着有几条。 */
export function InboxTabs({ active }: { active: "notifications" | "messages" }) {
  const t = useDictionary();
  const { notices, chats } = useUnread();
  const tabs = [
    { key: "notifications", href: "/notifications", label: t.nav.notifications, unread: notices, icon: Bell, tone: undefined },
    { key: "messages", href: "/messages", label: t.nav.messages, unread: chats, icon: MessagesSquare, tone: 3 },
  ] as const;
  // 看的是这一栏有多宽，不是屏幕：电脑上聊天列表那一栏和手机一样窄。英文的两个词长，更早就要收小
  return (
    <div className="@container mb-4">
    <Flow id="inbox" className="flex gap-1">
      {tabs.map(({ key, href, label, unread, icon, tone }) => {
        const current = key === active;
        const styles = "group flex h-14 items-center gap-2.5 whitespace-nowrap @max-[340px]:gap-1.5 @max-[340px]:pr-3 rounded-drop pr-5 pl-3 font-display text-[1.4rem] leading-none font-extrabold tracking-tight transition-colors @max-[440px]:[&:lang(en)]:gap-1.5 @max-[440px]:[&:lang(en)]:pr-3 @max-[440px]:[&:lang(en)]:pl-1.5 @max-[440px]:[&:lang(en)]:text-[1.1rem]";
        const body = (
          <>
            <Mark icon={icon} tone={tone} className={cn("size-9 transition-[filter,opacity]", !current && "@max-[440px]:[&:lang(en)]:hidden opacity-60 grayscale group-hover:opacity-100 group-hover:grayscale-0")} />
            {current ? <h1>{label}</h1> : label}
            {unread > 0 && <span className="pop count-drop relative font-sans tracking-normal"><span className="relative">{unread > 99 ? "99+" : unread}</span><span className="sr-only">{t.nav.unread(unread)}</span></span>}
          </>
        );
        return current
          ? <div key={key} aria-current="page" className={cn(styles, "bg-surface")}>{body}</div>
          : <ReadyLink key={key} href={href} className={cn(styles, "text-muted hover:bg-surface/70 hover:text-ink")}>{body}</ReadyLink>;
      })}
    </Flow>
    </div>
  );
}

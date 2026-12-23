"use client";

import { Bell } from "lucide-react";
import { InboxLink } from "@/components/inbox/inbox-link";
import { useDictionary } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { useCurrentPath } from "./nav-link";
import { iconButtonStyles } from "./styles";
import { hasTabBar } from "./tab-bar-frame";
import { UnreadBadge } from "./unread";

/** 顶上的铃铛。手机上，有标签栏的页面用标签栏里的那个。 */
export function HeaderInbox() {
  const t = useDictionary();
  const inTabBar = hasTabBar(useCurrentPath());
  return (
    <InboxLink title={t.nav.inbox} className={cn(iconButtonStyles, "relative text-ink aria-expanded:bg-ink/6 aria-[current=page]:bg-ink/6", inTabBar && "max-md:hidden")}>
      <Bell className="size-[22px]" aria-hidden /><span className="sr-only">{t.nav.inbox}</span>
      {/* 手机上右边紧挨着头像，数字往左长 */}
      <UnreadBadge className="-top-0.5 max-md:-right-0.5 md:left-1/2" />
    </InboxLink>
  );
}

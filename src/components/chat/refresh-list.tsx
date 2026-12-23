"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useUnread } from "@/components/shell/unread";

/** 有新私信，或者读过了哪一段时，更新聊天列表。 */
export function RefreshList() {
  const router = useRouter();
  const { chats, latest } = useUnread();
  const shown = useRef<string | null>(null);
  useEffect(() => {
    if (latest === null) return;
    const state = `${chats} ${latest}`;
    if (shown.current !== null && shown.current !== state) router.refresh();
    shown.current = state;
  }, [router, chats, latest]);
  return null;
}

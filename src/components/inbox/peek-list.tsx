"use client";

import { Bell, MessagesSquare } from "lucide-react";
import { ChatRow } from "@/components/chat/chat-row";
import { Empty } from "@/components/ui/empty";
import { displayName, type Chat, type Notice } from "@/lib/api/types";
import { useDictionary, useLang } from "@/lib/i18n/client";
import type { OwnTitle } from "@/lib/titles";
import { timeAgo } from "@/lib/utils";
import { NoticeRow } from "./notice-row";

export type InboxPeek = { notices: Notice[]; titles: OwnTitle[]; chats: Chat[] };
export type InboxTab = "notifications" | "messages";

type Props = { data: InboxPeek; tab: InboxTab; now: number; /** 标了哪一条，数字和红点跟着变 */ onRead: (id: number) => void; onOpened: () => void };

/** 小窗里的列表。和整页用的是同一种行，只是紧凑一点。 */
export default function PeekList({ data, tab, now, onRead, onOpened }: Props) {
  const t = useDictionary();
  const lang = useLang();
  if (tab === "messages") {
    if (!data.chats.length) return <Empty bare pet="shy" icon={MessagesSquare} tone={1}>{t.chat.empty}</Empty>;
    return (
      <ul>
        {data.chats.map((chat) => (
          <ChatRow key={chat.sessionId} id={chat.otherUserId} current={false} avatar={chat.otherAvatar} text={chat.lastMessage} time={timeAgo(chat.lastActiveTime, lang, now)} unread={chat.hasUnread} unreadLabel={t.notifications.isNew} replace
            name={displayName(chat.otherUsername === null ? null : { id: chat.otherUserId, username: chat.otherUsername, nickname: chat.otherNickname }, t.thread.deletedUser)} />
        ))}
      </ul>
    );
  }
  if (!data.notices.length) return <Empty bare pet="waiting" icon={Bell}>{t.notifications.empty}</Empty>;
  return <ul>{data.notices.map((notice) => <NoticeRow key={notice.id} notice={notice} t={t} lang={lang} now={now} titles={data.titles} peek={{ onOpened, onRead: () => onRead(notice.id) }} />)}</ul>;
}

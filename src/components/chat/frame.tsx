import { MessagesSquare, Search, SearchX } from "lucide-react";
import Form from "next/form";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { Input } from "@/components/ui/field";
import { getChats, searchChats, searchPeople } from "@/lib/api/chat";
import { getCurrentUser, requestTime } from "@/lib/api/queries";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { displayName } from "@/lib/api/types";
import { cn, SEARCH_MAX, timeAgo } from "@/lib/utils";
import { FormGoing } from "@/components/shell/going-stream";
import { ChatRow } from "./chat-row";
import { InboxTabs } from "@/components/inbox/inbox-tabs";
import { RefreshList } from "./refresh-list";
import { Empty } from "@/components/ui/empty";

type Props = { /** 正在和谁聊 */ person?: number; keyword?: string; children: ReactNode };

/** 宽屏左边是聊天列表，右边是对话；窄屏一次只显示一边。高度正好一屏，各自滚动。 */
export function ChatFrame({ person, keyword = "", children }: Props) {
  const open = person !== undefined;
  return (
    <main id="main" className="grid gap-5 lg:h-[calc(100dvh-6.5rem)] lg:-mb-6 lg:grid-cols-[320px_minmax(0,1fr)]">
      <div className={cn("flex min-h-0 min-w-0 flex-col", open && "max-lg:hidden")}>
        <ChatList person={person} keyword={keyword} />
      </div>
      <div className={cn("min-h-0 min-w-0", !open && "max-lg:hidden")}>{children}</div>
    </main>
  );
}

async function ChatList({ person, keyword }: { person?: number; keyword: string }) {
  if (!(await getCurrentUser())) redirect(`/login?next=${encodeURIComponent(person ? `/messages/${person}` : "/messages")}`);
  const [t, lang, now, chats] = await Promise.all([getDictionary(), getLang(), requestTime(), getChats()]);
  const [people, found] = keyword ? await Promise.all([searchPeople(keyword), searchChats(keyword)]) : [[], []];
  const row = (chat: (typeof chats)[number], text: string | null) => {
    const user = { id: chat.otherUserId, username: chat.otherUsername ?? "", nickname: chat.otherNickname };
    return (
      <ChatRow key={chat.sessionId} id={chat.otherUserId} current={chat.otherUserId === person} name={displayName(chat.otherUsername === null ? null : user, t.thread.deletedUser)}
        avatar={chat.otherAvatar} text={text} time={timeAgo(chat.lastActiveTime, lang, now)} unread={chat.hasUnread && chat.otherUserId !== person} unreadLabel={t.notifications.isNew} />
    );
  };
  const heading = "px-3 pt-3 pb-1 text-sm font-medium text-muted";
  // relative：里面给读屏软件的隐藏文字是绝对定位的，不加的话会把整页撑长
  const list = "panel relative min-h-0 p-1.5 [scrollbar-width:thin] lg:flex-1 lg:overflow-y-auto";
  return (
    <>
      <RefreshList />
      <InboxTabs active="messages" />
      <Form action="/messages" role="search" className="relative mb-3">
        <Search className="pointer-events-none absolute top-1/2 z-1 left-4 size-[18px] -translate-y-1/2 text-muted" aria-hidden />
        {/* key：换了关键词，或者点开别的聊天后，框里的字要跟着变 */}
        <Input plain key={keyword} name="q" type="search" defaultValue={keyword} maxLength={SEARCH_MAX} aria-label={t.chat.search} placeholder={t.chat.search} autoComplete="off" enterKeyHint="search"
          className="h-11" inputClassName="pr-4 pl-11" />
        <FormGoing />
      </Form>
      {keyword ? (
        people.length || found.length ? (
          <div className={list}>
            {people.length > 0 && <><h2 className={heading}>{t.chat.people}</h2><ul>{people.map((user) => <ChatRow key={user.id} id={user.id} current={user.id === person} name={displayName(user, "")} avatar={user.headerUrl} text={`@${user.username}`} />)}</ul></>}
            {found.length > 0 && <><h2 className={heading}>{t.chat.history}</h2><ul>{found.map((chat) => row(chat, chat.matchedMessage))}</ul></>}
          </div>
        ) : <Empty pet="looking" icon={SearchX} tone={7}>{t.chat.noMatch(keyword)}</Empty>
      ) : chats.length ? <ul className={list}>{chats.map((chat) => row(chat, chat.lastMessage))}</ul>
        : <Empty pet="shy" icon={MessagesSquare} tone={1}>{t.chat.empty}</Empty>}
    </>
  );
}

import { MessagesSquare, Search, SearchX } from "lucide-react";
import Form from "next/form";
import type { ReactNode } from "react";
import { buttonStyles } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { getChats, searchChats, searchPeople } from "@/lib/api/chat";
import { getCurrentUser, requestTime, toLogin } from "@/lib/api/queries";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { displayName } from "@/lib/api/types";
import { cn, SEARCH_MAX, timeAgo } from "@/lib/utils";
import { FormGoing } from "@/components/shell/going-stream";
import { ChatRow } from "./chat-row";
import { InboxTabs } from "@/components/inbox/inbox-tabs";
import { RefreshList } from "./refresh-list";
import { Empty } from "@/components/ui/empty";
import { ReadyLink } from "@/components/ui/ready-link";

type Props = { /** 正在和谁聊 */ person?: number; keyword?: string; /** 很久以前聊过的也列出来 */ all?: boolean; children: ReactNode };

/** 先列最近的这么多，聊过几百个人的也马上打开 */
const SHOWN = 60;

/** 宽屏左边是聊天列表，右边是对话；窄屏一次只显示一边。高度正好一屏，各自滚动。 */
export function ChatFrame({ person, keyword = "", all = false, children }: Props) {
  const open = person !== undefined;
  return (
    <main id="main" className="grid gap-5 lg:h-[calc(100dvh-6.5rem)] lg:-mb-6 lg:grid-cols-[320px_minmax(0,1fr)]">
      <div className={cn("flex min-h-0 min-w-0 flex-col", open && "max-lg:hidden")}>
        <ChatList person={person} keyword={keyword} all={all} />
      </div>
      <div className={cn("min-h-0 min-w-0", !open && "max-lg:hidden")}>{children}</div>
    </main>
  );
}

async function ChatList({ person, keyword, all }: { person?: number; keyword: string; all: boolean }) {
  if (!(await getCurrentUser())) return toLogin(person ? `/messages/${person}` : "/messages");
  const [t, lang, now, chats] = await Promise.all([getDictionary(), getLang(), requestTime(), getChats()]);
  const [people, found] = keyword ? await Promise.all([searchPeople(keyword), searchChats(keyword)]) : [[], []];
  const row = (chat: (typeof chats)[number], text: string | null) => {
    const user = { id: chat.otherUserId, username: chat.otherUsername ?? "", nickname: chat.otherNickname };
    return (
      <ChatRow key={chat.sessionId} id={chat.otherUserId} current={chat.otherUserId === person} name={displayName(chat.otherUsername === null ? null : user, t)}
        avatar={chat.otherAvatar} text={text} time={timeAgo(chat.lastActiveTime, lang, now)} unread={chat.hasUnread && chat.otherUserId !== person} unreadLabel={t.notifications.isNew} />
    );
  };
  // 正在聊的那个一直在列表里
  const shown = all ? chats : chats.filter((chat, index) => index < SHOWN || chat.otherUserId === person);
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
      ) : chats.length ? <ul className={list}>{shown.map((chat) => row(chat, chat.lastMessage))}
        {shown.length < chats.length && <li className="py-2 text-center"><ReadyLink href={`/messages${person ? `/${person}` : ""}?all=1`} replace scroll={false} className={buttonStyles({ variant: "ghost", size: "sm" })}>{t.chat.older(chats.length - shown.length)}</ReadyLink></li>}</ul>
        : <Empty pet="shy" icon={MessagesSquare} tone={1}>{t.chat.empty}</Empty>}
    </>
  );
}

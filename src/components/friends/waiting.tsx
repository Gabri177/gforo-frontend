"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button, buttonStyles } from "@/components/ui/button";
import { Heading } from "@/components/ui/heading";
import { AuthorLink } from "@/components/ui/author-link";
import { useActionError } from "@/components/use-action-error";
import { useSubmit } from "@/components/use-submit";
import { FollowButton } from "@/components/user/follow";
import { moreWaiting } from "@/lib/actions/friends";
import { displayName } from "@/lib/api/types";
import { attempt } from "@/lib/attempt";
import { FRIENDS_PER_PAGE, type Friend, type FriendPage } from "@/lib/friends";
import { useDictionary, useLang } from "@/lib/i18n/client";
import { friendsWords } from "@/lib/i18n/features/friends";
import { compactNumber } from "@/lib/utils";
import { FriendsIcon } from "./icon";
import { Merge, type Face } from "./merge";

/** 关注了我、我还没关注的人。点一下就成为好友：两个头像流到一起，按钮变成“打个招呼”。 */
export function Waiting({ first, me }: { first: FriendPage; me: Face }) {
  const lang = useLang();
  const w = friendsWords[lang];
  const showError = useActionError();
  const [pending, run] = useSubmit();
  // 加上以后，服务器给的名单里就没有这个人了。留在原地，别让刚点的那张突然不见
  const [kept, setKept] = useState<Friend[]>(first.friends);
  const [page, setPage] = useState(1);
  const [joined, setJoined] = useState<ReadonlySet<number>>(new Set());
  const people = [...new Map([...kept, ...first.friends].map((friend) => [friend.user.id, friend])).values()];
  if (!people.length) return null;
  const left = first.totalRows;
  const more = () => run(async () => {
    const result = await attempt(moreWaiting(page + 1));
    if (!result.ok) return showError(result, more);
    setKept([...people, ...result.data.friends]);
    setPage(page + 1);
  });
  return (
    <section aria-labelledby="waiting-heading" className="panel overflow-hidden py-4 sm:py-5">
      <div className="px-4 sm:px-5">
        <Heading id="waiting-heading" icon={FriendsIcon} tone={5}>{w.waiting}{left > 0 && <span className="ml-2 text-base font-semibold text-muted tabular-nums">{compactNumber(left, lang)}</span>}</Heading>
        <p className="mt-1 text-[15px] text-muted">{w.waitingHint}</p>
      </div>
      <ul className="no-scrollbar strip mt-3 flex gap-2 overflow-x-auto pb-1">
        {people.map(({ user }) => <WaitingCard key={user.id} user={user} me={me} joined={joined.has(user.id)} onJoined={() => { setKept(people); setJoined((current) => new Set([...current, user.id])); }} />)}
        {left > page * FRIENDS_PER_PAGE && <li className="grid shrink-0 place-items-center px-4"><Button variant="ghost" size="sm" pending={pending} onClick={more}>{w.more}</Button></li>}
      </ul>
    </section>
  );
}

function WaitingCard({ user, me, joined, onJoined }: { user: Friend["user"]; me: Face; joined: boolean; onJoined: () => void }) {
  const t = useDictionary();
  const w = friendsWords[useLang()];
  const name = displayName(user, t);
  return (
    <li className="pool flex w-38 shrink-0 flex-col items-center gap-2 px-3 py-4 text-center">
      <span className="grid h-16 place-items-center">
        {joined ? <Merge one={{ name, avatar: user.headerUrl }} other={me} size={58} /> : <Avatar src={user.headerUrl} name={name} className="size-16 text-xl" />}
      </span>
      <span className="w-full min-w-0 leading-tight">
        <span className="flex justify-center"><AuthorLink user={user} name={name} className="font-semibold" /></span>
        <span role="status" className="mt-0.5 flex h-5 items-center justify-center gap-1 text-[13px] text-muted">{joined ? <><Check className="pop size-3.5 text-ok" strokeWidth={3} aria-hidden />{w.nowFriends}</> : <bdi className="truncate">@{user.username}</bdi>}</span>
      </span>
      {joined
        ? <Link href={`/messages/${user.id}`} prefetch={false} aria-label={w.chatWith(name)} className={buttonStyles({ size: "sm", className: "bubble-in" })}>{w.hello}</Link>
        : <FollowButton person={{ id: user.id, name, avatar: user.headerUrl }} following={false} followsMe size="sm" onFriends={onJoined} />}
    </li>
  );
}

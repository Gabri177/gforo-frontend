"use client";

import { MessagesSquare, Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AuthorLink } from "@/components/ui/author-link";
import { Avatar } from "@/components/ui/avatar";
import { Button, buttonStyles } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { useActionError } from "@/components/use-action-error";
import { findFriends } from "@/lib/actions/friends";
import { displayName } from "@/lib/api/types";
import { attempt } from "@/lib/attempt";
import type { FriendPage } from "@/lib/friends";
import { useDictionary, useLang } from "@/lib/i18n/client";
import { friendsWords } from "@/lib/i18n/features/friends";
import { timeAgo } from "@/lib/utils";
import { OnlineDot } from "./online-dot";

/** 好友多到这个数才有搜索框。 */
const MANY = 8;
const TYPING_MS = 250;

/** 全部好友：找人、发私信。 */
export function FriendList({ first, now }: { first: FriendPage; now: number }) {
  const t = useDictionary();
  const lang = useLang();
  const w = friendsWords[lang];
  const showError = useActionError();
  const [query, setQuery] = useState("");
  /** 搜到的，或者往下加载的。null 是还没动过，直接用服务器给的 */
  const [found, setFound] = useState<(FriendPage & { query: string; page: number }) | null>(null);
  const [pending, setPending] = useState(false);
  const latest = useRef(0);
  const shown = found ?? { ...first, query: "", page: 1 };

  const load = async (name: string, page: number) => {
    const turn = (latest.current += 1);
    setPending(true);
    const result = await attempt(findFriends(name, page));
    // 又打了别的字，这份就不要了
    if (turn !== latest.current) return;
    setPending(false);
    if (!result.ok) return showError(result, () => void load(name, page));
    const before = page > 1 ? shown.friends : [];
    setFound({ query: name, page, totalRows: result.data.totalRows, friends: [...new Map([...before, ...result.data.friends].map((friend) => [friend.user.id, friend])).values()] });
  };
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const type = (value: string) => {
    setQuery(value);
    clearTimeout(timer.current);
    const name = value.trim();
    if (!name) { latest.current += 1; setPending(false); return setFound(null); }
    timer.current = setTimeout(() => void load(name, 1), TYPING_MS);
  };

  return (
    <section aria-label={w.all} className="panel p-2 sm:p-3">
      {first.totalRows > MANY && (
        <div className="relative p-2 pb-3">
          <Search className="pointer-events-none absolute top-1/2 left-6 z-1 size-4.5 -translate-y-[calc(50%+2px)] text-muted" aria-hidden />
          <Input type="search" value={query} onChange={(event) => type(event.target.value)} maxLength={50} aria-label={w.find} placeholder={w.find} autoComplete="off" inputClassName="pl-11" />
        </div>
      )}
      <ul aria-busy={pending || undefined} className="ripple-list">
        {shown.friends.map(({ user, since, online }) => {
          const name = displayName(user, t);
          return (
            <li key={user.id} className="flex items-center gap-3.5 px-2.5 py-3 sm:px-3">
              <Link href={`/user/${user.id}`} tabIndex={-1} aria-hidden className="relative shrink-0"><Avatar src={user.headerUrl} name={name} className="size-12" />{online && <OnlineDot label={w.online} />}</Link>
              <div className="min-w-0 flex-1 leading-tight">
                <p className="flex"><AuthorLink user={user} name={name} className="font-semibold" />{online && <span className="sr-only">{w.online}</span>}</p>
                <p className="mt-0.5 truncate text-[13px] text-muted">{w.since(timeAgo(since, lang, now))}</p>
              </div>
              <Link href={`/messages/${user.id}`} prefetch={false} aria-label={w.chatWith(name)} title={w.chat} className={buttonStyles({ size: "sm", className: "max-sm:size-10 max-sm:px-0" })}><MessagesSquare className="size-4.5" aria-hidden /><span className="max-sm:sr-only">{w.chat}</span></Link>
            </li>
          );
        })}
      </ul>
      {!shown.friends.length && shown.query && <p role="status" className="px-4 py-8 text-center text-muted wrap-anywhere">{w.noMatch(shown.query)}</p>}
      {shown.friends.length < shown.totalRows && <div className="pt-2 pb-3 text-center"><Button variant="ghost" size="sm" pending={pending} onClick={() => void load(shown.query, shown.page + 1)}>{w.more}</Button></div>}
    </section>
  );
}

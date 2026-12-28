"use client";

import { Ban, Check, Ellipsis, Plus, UserPlus, UserRoundCheck, UsersRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DropdownMenu } from "radix-ui";
import { useState } from "react";
import { toast } from "sonner";
import { FriendsIcon } from "@/components/friends/icon";
import { Merge, type Face } from "@/components/friends/merge";
import { menuItemStyles, menuStyles } from "@/components/shell/styles";
import { Avatar } from "@/components/ui/avatar";
import { Button, buttonStyles } from "@/components/ui/button";
import { Splash } from "@/components/ui/liquid";
import { Modal } from "@/components/ui/modal";
import { UserName } from "@/components/ui/user-name";
import { useActionError } from "@/components/use-action-error";
import { listPeople, setFollow } from "@/lib/actions/social";
import { displayName, type Author } from "@/lib/api/types";
import { attempt } from "@/lib/attempt";
import { useDictionary, useLang } from "@/lib/i18n/client";
import { friendsWords } from "@/lib/i18n/features/friends";
import { switchLike, useLiked } from "@/lib/likes";
import { cn, compactNumber } from "@/lib/utils";
import { BlockDialog, type Person } from "./block";

const keyOf = (id: number) => `follow-${id}`;

type FollowProps = {
  person: Person & { avatar?: string | null }; following: boolean;
  /** 对方也关注了我：点一下就成为好友 */
  followsMe?: boolean;
  /** 我自己的头像，成为好友时两个头像流到一起 */
  me?: Face; size?: "sm" | "md";
  /** 刚成为好友时另外要做的事。给了就不弹提示 */
  onFriends?: () => void;
};

/** 关注和取消关注是同一个按钮，点了马上变。互相关注就是好友。 */
export function FollowButton({ person, following, followsMe = false, me, size = "md", onFriends }: FollowProps) {
  const t = useDictionary();
  const w = friendsWords[useLang()];
  const router = useRouter();
  const showError = useActionError();
  const key = keyOf(person.id);
  const shown = useLiked(key, following);
  const [splashes, setSplashes] = useState(0);
  const turn = (from: boolean) => {
    if (!from) setSplashes((times) => times + 1);
    void switchLike(key, from, async (next) => {
      const result = await attempt(setFollow(person.id, next));
      if (!result.ok) showError(result, () => turn(from));
      else if (!followsMe) toast.success(next ? t.social.followed(person.name) : t.social.unfollowed(person.name), { id: key });
      else if (!next) toast.success(w.ended(person.name), { id: key, duration: 6000, action: { label: w.undo, onClick: () => turn(false) } });
      else if (onFriends) onFriends();
      else toast.success(w.became(person.name), { id: key, duration: 7000, className: "is-merge", icon: <Merge one={{ name: person.name, avatar: person.avatar ?? null }} other={me ?? { name: "?", avatar: null }} size={30} />, action: { label: w.hello, onClick: () => router.push(`/messages/${person.id}`) } });
      return result.ok;
    });
  };
  const friends = shown && followsMe;
  const Icon = friends ? FriendsIcon : shown ? Check : followsMe ? UserPlus : Plus;
  return (
    <button type="button" onClick={() => turn(shown)} aria-pressed={shown} title={friends ? w.unfollow : shown ? t.social.unfollow : undefined} className={buttonStyles({ variant: shown ? "outline" : "signal", size })}>
      <span key={splashes} aria-hidden className={cn("relative grid size-4.5 place-items-center", shown && splashes > 0 && "plump")}>
        <Icon className={friends ? "size-5" : "size-4.5"} strokeWidth={friends ? 2.2 : 2.75} />
        {shown && splashes > 0 && <Splash />}
      </span>
      {friends ? w.friend : shown ? t.social.following : followsMe ? w.add : t.social.follow}
    </button>
  );
}

export function PersonMenu({ person }: { person: Person }) {
  const t = useDictionary();
  const [blocking, setBlocking] = useState(false);
  return (
    <>
      <DropdownMenu.Root modal={false}>
        <DropdownMenu.Trigger aria-label={t.thread.more} title={t.thread.more} className="pebble grid size-11 shrink-0 place-items-center text-muted transition-colors hover:bg-raised hover:text-ink"><Ellipsis className="size-5" aria-hidden /></DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content align="end" sideOffset={4} className={cn(menuStyles, "min-w-36")}>
            <DropdownMenu.Item className={menuItemStyles} onSelect={() => setBlocking(true)}><Ban className="size-4 text-muted" aria-hidden />{t.social.block}</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      <BlockDialog person={person} open={blocking} onOpenChange={setBlocking} />
    </>
  );
}

type Side = "following" | "followers";
/** 关注了几个人、有几个人关注。点开看是谁。 */
export function FollowCounts({ id, following, counts }: { id: number; /** 我现在有没有关注 */ following: boolean; counts: Record<Side, number> }) {
  const t = useDictionary();
  const lang = useLang();
  const [side, setSide] = useState<Side | null>(null);
  // 刚点了关注，粉丝数跟着变，不用等刷新
  const shown = useLiked(keyOf(id), following);
  const totals = { following: counts.following, followers: Math.max(0, counts.followers + (shown === following ? 0 : shown ? 1 : -1)) };
  const labels = { following: t.social.followings, followers: t.social.followers };
  return (
    <>
      {(["following", "followers"] as const).map((key) => (
        <button key={key} type="button" onClick={() => setSide(key)} className="-mx-2 -my-1 flex items-center gap-1.5 rounded-drop px-2 py-1 transition-colors hover:bg-raised">
          {key === "following" && <UsersRound className="size-4 text-muted" aria-hidden />}<b className="tabular-nums">{compactNumber(totals[key], lang)}</b><span className="text-muted">{labels[key]}</span>
        </button>
      ))}
      <Modal open={side !== null} onOpenChange={(open) => !open && setSide(null)} title={side ? labels[side] : ""} icon={side === "followers" ? UsersRound : UserRoundCheck} tone={3} className="max-w-sm">
        {side && <PeopleList key={side} id={id} side={side} empty={side === "following" ? t.social.noFollowings : t.social.noFollowers} onLeave={() => setSide(null)} />}
      </Modal>
    </>
  );
}

function PeopleList({ id, side, empty, onLeave }: { id: number; side: Side; empty: string; onLeave: () => void }) {
  const t = useDictionary();
  const showError = useActionError();
  const [people, setPeople] = useState<Author[]>([]);
  const [page, setPage] = useState(0);
  const [more, setMore] = useState(true);
  const [pending, setPending] = useState(false);
  const load = async () => {
    if (pending) return;
    setPending(true);
    const result = await attempt(listPeople({ userId: id, side, page: page + 1 }));
    setPending(false);
    if (!result.ok) return showError(result, () => void load());
    setPeople((current) => [...new Map([...current, ...result.data.users].map((person) => [person.id, person])).values()]);
    setPage(page + 1);
    setMore(result.data.more);
  };
  return (
    <div ref={(element) => { if (element && !page && !pending) void load(); }}>
      {!page && <div aria-hidden className="loading h-24 rounded-pond bg-raised" />}
      {page > 0 && !people.length && <p className="py-6 text-center text-muted">{empty}</p>}
      <ul className="-mx-2">
        {people.map((person) => {
          const name = displayName(person, t);
          return (
            <li key={person.id}><Link href={`/user/${person.id}`} onClick={onLeave} className="wash flex items-center gap-3 px-2 py-2">
              <Avatar src={person.headerUrl} name={name} className="size-10" />
              <span className="min-w-0 leading-tight"><UserName className="block font-semibold">{name}</UserName><span className="block truncate text-sm text-muted">@{person.username}</span></span>
            </Link></li>
          );
        })}
      </ul>
      {page > 0 && more && <div className="mt-2 text-center"><Button variant="ghost" size="sm" pending={pending} onClick={() => void load()}>{t.social.more}</Button></div>}
    </div>
  );
}

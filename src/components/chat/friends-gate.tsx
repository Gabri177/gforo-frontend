"use client";

import { FriendsIcon } from "@/components/friends/icon";
import type { Face } from "@/components/friends/merge";
import { FollowButton } from "@/components/user/follow";
import { useLang } from "@/lib/i18n/client";
import { friendsWords } from "@/lib/i18n/features/friends";
import { useLiked } from "@/lib/likes";

/** 对方只收好友的私信：在写字的地方说清楚差哪一步，这一步就在旁边。成为好友后输入框自己出现。 */
export function FriendsGate({ person, state, me }: { person: { id: number; name: string; avatar: string | null }; state: { following: boolean; followsMe: boolean }; me: Face }) {
  const w = friendsWords[useLang()];
  const following = useLiked(`follow-${person.id}`, state.following);
  return (
    <div className="ripple-over flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-4 max-md:pb-[calc(1rem+env(safe-area-inset-bottom))] md:px-5">
      <div className="flex min-w-0 flex-1 basis-56 items-start gap-3">
        <FriendsIcon className="mt-0.5 size-6 shrink-0 text-muted" />
        <div className="min-w-0 leading-snug"><p className="font-semibold wrap-anywhere">{w.closed(person.name)}</p><p role="status" className="mt-0.5 text-[15px] text-muted">{state.followsMe ? w.oneTap : following ? w.waitForThem : w.followFirst}</p></div>
      </div>
      <FollowButton person={person} following={state.following} followsMe={state.followsMe} me={me} />
    </div>
  );
}

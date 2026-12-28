import { Newspaper, PencilLine, SlidersHorizontal, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ActivityList } from "@/components/friends/activity-list";
import { FriendList } from "@/components/friends/friend-list";
import { FriendsIcon } from "@/components/friends/icon";
import { OnlineDot } from "@/components/friends/online-dot";
import { PrivacySwitches } from "@/components/friends/privacy";
import { Waiting } from "@/components/friends/waiting";
import { FeedSkeleton, SortTabs } from "@/components/post/feed";
import { Columns } from "@/components/shell/columns";
import { Avatar } from "@/components/ui/avatar";
import { Await } from "@/components/ui/await";
import { buttonStyles } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";
import { Heading } from "@/components/ui/heading";
import { Swap } from "@/components/ui/page-flow";
import { PageTitle } from "@/components/ui/page-title";
import { UserName } from "@/components/ui/user-name";
import { getActivity, getFriends, getOnlineFriends, getPrivacy, getWaiting } from "@/lib/api/friends";
import { getCurrentUser, requestTime, toLogin } from "@/lib/api/queries";
import { displayName, type Author } from "@/lib/api/types";
import { friendsWords } from "@/lib/i18n/features/friends";
import { getDictionary, getLang } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: friendsWords[await getLang()].heading, robots: { index: false } };
}

export default async function FriendsPage({ searchParams }: PageProps<"/[lang]/friends">) {
  const w = friendsWords[await getLang()];
  return (
    <Columns aside={<Await fallback={<div className="panel h-72 loading" />}><Choices /></Await>} topics={false}>
      <PageTitle icon={FriendsIcon} tone={5} intro={w.intro}>{w.heading}</PageTitle>
      <Await fallback={<div className="space-y-4"><div className="panel h-28 loading" /><FeedSkeleton rows={3} /></div>}><Friends searchParams={searchParams} /></Await>
    </Columns>
  );
}

async function Choices() {
  const [w, user] = [friendsWords[await getLang()], await getCurrentUser()];
  if (!user) return null;
  return (
    <section aria-labelledby="privacy-heading" className="panel p-4 sm:p-5">
      <Heading id="privacy-heading" icon={SlidersHorizontal} tone={7} className="mb-2">{w.privacy}</Heading>
      <PrivacySwitches saved={await getPrivacy()} />
    </section>
  );
}

async function Friends({ searchParams }: Pick<PageProps<"/[lang]/friends">, "searchParams">) {
  const [{ tab }, t, lang, user] = await Promise.all([searchParams, getDictionary(), getLang(), getCurrentUser()]);
  if (!user) return toLogin("/friends");
  const w = friendsWords[lang];
  const all = tab === "all";
  const [friends, waiting, online, activity, now] = await Promise.all([getFriends(), getWaiting(), getOnlineFriends(), all ? [] : getActivity(), requestTime()]);
  const me = { name: displayName(user, ""), avatar: user.headerUrl };
  if (!friends.totalRows) {
    return (
      <div className="space-y-4">
        <Waiting key="waiting" first={waiting} me={me} />
        {!waiting.totalRows && <Empty pet="waiting" icon={FriendsIcon} tone={5} title={w.noneTitle} action={<Link href="/posts" className={buttonStyles({ variant: "signal" })}><Newspaper className="size-[18px]" aria-hidden />{w.explore}</Link>}>{w.none}</Empty>}
      </div>
    );
  }
  // 在线的排前面，后面是最近成为好友的
  const here = new Set(online.map(({ id }) => id));
  const faces = [...online, ...friends.friends.map((friend) => friend.user).filter(({ id }) => !here.has(id))];
  return (
    <div className="space-y-4">
      <Waiting key="waiting" first={waiting} me={me} />
      <SortTabs items={[
        { href: "/friends", label: w.stream, active: !all, icon: PencilLine },
        { href: "/friends?tab=all", label: `${w.all} ${friends.totalRows}`, active: all, icon: UsersRound },
      ]} />
      <Swap key={all ? "all" : "stream"}>
        {all ? <FriendList first={friends} now={now} /> : (
          <div className="space-y-3">
            <nav aria-label={w.chat} className="panel overflow-hidden py-3">
              <ul className="no-scrollbar strip flex gap-1 overflow-x-auto">
                {faces.map((person) => <FaceLink key={person.id} person={person} name={displayName(person, t)} online={here.has(person.id) ? w.online : null} label={w.chatWith(displayName(person, t))} />)}
              </ul>
            </nav>
            {activity.length ? <ActivityList first={activity} now={now} /> : <Empty pet="asleep" icon={PencilLine} tone={3}>{w.empty}</Empty>}
          </div>
        )}
      </Swap>
    </div>
  );
}

/** 一排头像，点了直接去聊天。 */
function FaceLink({ person, name, online, label }: { person: Author; name: string; online: string | null; label: string }) {
  return (
    <li className="shrink-0">
      <Link href={`/messages/${person.id}`} prefetch={false} title={label} aria-label={online ? `${label}, ${online}` : label} className="flex w-18 flex-col items-center gap-1.5 rounded-pond px-1 py-2 text-center transition-colors hover:bg-raised">
        <span className="relative"><Avatar src={person.headerUrl} name={name} className="size-12" />{online && <OnlineDot label={online} />}</span>
        <UserName className="text-[13px] font-medium">{name}</UserName>
      </Link>
    </li>
  );
}

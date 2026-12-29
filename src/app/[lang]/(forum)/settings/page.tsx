import { Award, Ban, Settings2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ConnectIcon } from "@/components/connect/pictures";
import { FriendsIcon } from "@/components/friends/icon";
import { PrivacySwitches } from "@/components/friends/privacy";
import { PushSettings } from "@/components/inbox/push";
import { Columns } from "@/components/shell/columns";
import { Avatar } from "@/components/ui/avatar";
import { AuthorLink } from "@/components/ui/author-link";
import { UnblockButton } from "@/components/user/block";
import { Await } from "@/components/ui/await";
import { buttonStyles } from "@/components/ui/button";
import { Mark } from "@/components/ui/mark";
import { PageTitle } from "@/components/ui/page-title";
import { getPrivacy } from "@/lib/api/friends";
import { canUseGoogle, getBlockedPeople, getCurrentUser, getProfile, toLogin } from "@/lib/api/queries";
import { displayName, hasTitle } from "@/lib/api/types";
import { connectWords } from "@/lib/i18n/features/connect";
import { friendsWords } from "@/lib/i18n/features/friends";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";
import { siteInfo } from "@/lib/site";
import { LoginDetails, ProfileForm } from "./forms";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).settings.heading, robots: { index: false } };
}

export default async function SettingsPage() {
  const t = await getDictionary();
  return (
    <Columns>
      <PageTitle icon={Settings2} tone={7}>{t.settings.heading}</PageTitle>
      <Await fallback={<div className="panel h-[34rem] loading" />}><Settings /></Await>
    </Columns>
  );
}

async function Settings() {
  const [t, lang, user] = await Promise.all([getDictionary(), getLang(), getCurrentUser()]);
  if (!user) return toLogin("/settings");
  const [profile, blocked, google, privacy, { usernameDays, emailDays }] = await Promise.all([getProfile(user.id), getBlockedPeople(), canUseGoogle(), getPrivacy(), siteInfo()]);
  if (!profile) return toLogin("/settings");
  return (
    <div className="space-y-4">
      <ProfileForm nickname={profile.nickname ?? ""} headerUrl={profile.headerUrl ?? ""} bio={profile.bio ?? ""} />
      <div className="panel flex items-center gap-3.5 p-5 sm:px-6">
        <Mark icon={Award} tone={2} />
        <div className="min-w-0 flex-1"><p className="text-sm text-muted">{t.titles.label}</p><p className="truncate font-medium">{hasTitle(profile.title) ? profile.title.titleName : t.titles.none}</p></div>
        <Link href="/titles" aria-label={t.titles.pick} className={buttonStyles({ size: "sm" })}>{t.settings.change}</Link>
      </div>
      <LoginDetails usernameDays={usernameDays} emailDays={emailDays} username={profile.username} email={profile.email ?? ""} hasPassword={profile.hasPassword !== false} googleEmail={profile.googleEmail} google={google} />
      <PushSettings />
      <section aria-labelledby="friends-heading" className="panel flex items-start gap-3.5 p-5 sm:px-6">
        <Mark icon={FriendsIcon} tone={5} />
        <div className="min-w-0 flex-1"><h2 id="friends-heading" className="mt-2 mb-1 font-semibold">{friendsWords[lang].heading}</h2><PrivacySwitches saved={privacy} /></div>
      </section>
      <div className="panel flex items-center gap-3.5 p-5 sm:px-6">
        <Mark icon={ConnectIcon} tone={1} />
        <div className="min-w-0 flex-1"><p className="font-semibold">{connectWords[lang].heading}</p><p className="text-[15px] text-muted">{connectWords[lang].short}</p></div>
        <Link href="/connect" aria-label={`${connectWords[lang].manage}: ${connectWords[lang].heading}`} className={buttonStyles({ size: "sm" })}>{connectWords[lang].manage}</Link>
      </div>
      <section aria-labelledby="blocked-heading" className="panel p-5 sm:px-6">
        <div className="flex items-center gap-3.5"><Mark icon={Ban} tone={8} /><div className="min-w-0"><h2 id="blocked-heading" className="font-semibold">{t.settings.blocked}</h2>{!blocked.length && <p className="text-[15px] text-muted">{t.settings.noBlocked}</p>}</div></div>
        {blocked.length > 0 && (
          <ul className={cn("mt-3 max-h-96 space-y-1 overflow-y-auto", blocked.length > 5 && "fade-end pb-6")}>
            {blocked.map((person) => {
              const name = displayName(person, t);
              return <li key={person.id} className="flex items-center gap-3 py-1.5"><Avatar src={person.headerUrl} name={name} className="size-10" /><AuthorLink user={person} name={name} className="min-w-0 font-semibold" /><UnblockButton person={{ id: person.id, name }} className="ml-auto" /></li>;
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

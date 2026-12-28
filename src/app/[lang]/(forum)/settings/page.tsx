import { Award, Ban, Settings2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PushSettings } from "@/components/inbox/push";
import { Columns } from "@/components/shell/columns";
import { Avatar } from "@/components/ui/avatar";
import { AuthorLink } from "@/components/ui/author-link";
import { UnblockButton } from "@/components/user/block";
import { Await } from "@/components/ui/await";
import { buttonStyles } from "@/components/ui/button";
import { Mark } from "@/components/ui/mark";
import { PageTitle } from "@/components/ui/page-title";
import { canUseGoogle, getBlockedPeople, getCurrentUser, getProfile } from "@/lib/api/queries";
import { displayName, hasTitle } from "@/lib/api/types";
import { getDictionary } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";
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
  const [t, user] = await Promise.all([getDictionary(), getCurrentUser()]);
  if (!user) redirect("/login?next=/settings");
  const [profile, blocked, google] = await Promise.all([getProfile(user.id), getBlockedPeople(), canUseGoogle()]);
  if (!profile) redirect("/login?next=/settings");
  return (
    <div className="space-y-4">
      <ProfileForm nickname={profile.nickname ?? ""} headerUrl={profile.headerUrl ?? ""} bio={profile.bio ?? ""} />
      <div className="panel flex items-center gap-3.5 p-5 sm:px-6">
        <Mark icon={Award} tone={2} />
        <div className="min-w-0 flex-1"><p className="text-sm text-muted">{t.titles.label}</p><p className="truncate font-medium">{hasTitle(profile.title) ? profile.title.titleName : t.titles.none}</p></div>
        <Link href="/titles" aria-label={t.titles.pick} className={buttonStyles({ size: "sm" })}>{t.settings.change}</Link>
      </div>
      <LoginDetails username={profile.username} email={profile.email ?? ""} hasPassword={profile.hasPassword !== false} googleEmail={profile.googleEmail} google={google} />
      <PushSettings />
      <section aria-labelledby="blocked-heading" className="panel p-5 sm:px-6">
        <div className="flex items-center gap-3.5"><Mark icon={Ban} tone={8} /><div className="min-w-0"><h2 id="blocked-heading" className="font-semibold">{t.settings.blocked}</h2>{!blocked.length && <p className="text-[15px] text-muted">{t.settings.noBlocked}</p>}</div></div>
        {blocked.length > 0 && (
          <ul className={cn("mt-3 max-h-96 space-y-1 overflow-y-auto", blocked.length > 5 && "fade-end pb-6")}>
            {blocked.map((person) => {
              const name = displayName(person, t.thread.deletedUser);
              return <li key={person.id} className="flex items-center gap-3 py-1.5"><Avatar src={person.headerUrl} name={name} className="size-10" /><AuthorLink user={person} name={name} className="min-w-0 font-semibold" /><UnblockButton person={{ id: person.id, name }} className="ml-auto" /></li>;
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

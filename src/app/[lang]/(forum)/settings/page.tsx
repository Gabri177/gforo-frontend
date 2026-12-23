import { Award, Settings2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Columns } from "@/components/shell/columns";
import { Await } from "@/components/ui/await";
import { buttonStyles } from "@/components/ui/button";
import { Mark } from "@/components/ui/mark";
import { PageTitle } from "@/components/ui/page-title";
import { getCurrentUser, getProfile } from "@/lib/api/queries";
import { hasTitle } from "@/lib/api/types";
import { getDictionary } from "@/lib/i18n/server";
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
  const profile = await getProfile(user.id);
  if (!profile) redirect("/login?next=/settings");
  return (
    <div className="space-y-4">
      <ProfileForm nickname={profile.nickname ?? ""} headerUrl={profile.headerUrl ?? ""} bio={profile.bio ?? ""} />
      <div className="panel flex items-center gap-3.5 p-5 sm:px-6">
        <Mark icon={Award} tone={2} />
        <div className="min-w-0 flex-1"><p className="text-sm text-muted">{t.titles.label}</p><p className="truncate font-medium">{hasTitle(profile.title) ? profile.title.titleName : t.titles.none}</p></div>
        <Link href="/titles" aria-label={t.titles.pick} className={buttonStyles({ size: "sm" })}>{t.settings.change}</Link>
      </div>
      <LoginDetails username={profile.username} email={profile.email ?? ""} />
    </div>
  );
}

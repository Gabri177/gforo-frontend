import { Megaphone } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Await } from "@/components/ui/await";
import { PageTitle } from "@/components/ui/page-title";
import { toAnnouncementItems } from "@/lib/api/briefs";
import { getAnnouncements, getCurrentUser } from "@/lib/api/queries";
import { getDictionary } from "@/lib/i18n/server";
import { can } from "@/lib/permissions";
import { AnnouncementManager } from "./announcement-manager";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).announcementAdmin.heading, robots: { index: false } };
}

export default async function AnnouncementAdminPage() {
  const t = await getDictionary();
  return (
    <>
      <PageTitle icon={Megaphone} tone={4} intro={t.announcementAdmin.intro}>{t.announcementAdmin.heading}</PageTitle>
      <Await fallback={<div className="panel h-96 loading" />}><AnnouncementPanel /></Await>
    </>
  );
}

async function AnnouncementPanel() {
  const [t, user] = await Promise.all([getDictionary(), getCurrentUser()]);
  if (!user) redirect("/login?next=/admin/announcements");
  if (!can(user, "carousel:update:any")) return <p className="panel p-6 font-medium">{t.announcementAdmin.forbidden}</p>;
  return <AnnouncementManager items={await toAnnouncementItems(await getAnnouncements(), t)} />;
}

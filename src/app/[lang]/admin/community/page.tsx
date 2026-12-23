import { ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { Await } from "@/components/ui/await";
import { PageTitle } from "@/components/ui/page-title";
import { getCommunitySettings } from "@/lib/api/queries";
import { getDictionary } from "@/lib/i18n/server";
import { allowed } from "../guard";
import { CommunityForm } from "./community-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).admin.community, robots: { index: false } };
}

export default async function CommunityAdminPage() {
  const t = await getDictionary();
  return (
    <>
      <PageTitle icon={ShieldCheck} tone={5} intro={t.admin.communityIntro}>{t.admin.community}</PageTitle>
      <Await fallback={<div className="panel h-96 loading" />}><Settings /></Await>
    </>
  );
}

async function Settings() {
  const [t, user] = await Promise.all([getDictionary(), allowed("community:manage:any", "/admin/community")]);
  if (!user) return <p className="panel p-6 font-medium">{t.admin.forbidden}</p>;
  return <CommunityForm settings={await getCommunitySettings()} />;
}

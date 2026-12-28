import type { Metadata } from "next";
import { ConnectIcon } from "@/components/connect/pictures";
import { Await } from "@/components/ui/await";
import { PageTitle } from "@/components/ui/page-title";
import { getConnectSettings } from "@/lib/api/connect";
import { requestTime } from "@/lib/api/queries";
import { connectWords } from "@/lib/i18n/features/connect";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { timeAgo } from "@/lib/utils";
import { allowed } from "../../guard";
import { ConnectSettingsForm } from "./connect-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: connectWords[await getLang()].admin.heading, robots: { index: false } };
}

export default async function ConnectSettingsPage() {
  const w = connectWords[await getLang()].admin;
  return (
    <>
      <PageTitle icon={ConnectIcon} tone={1} intro={w.intro}>{w.heading}</PageTitle>
      <Await fallback={<div className="panel h-96 max-w-xl loading" />}><Settings /></Await>
    </>
  );
}

async function Settings() {
  const [t, lang, user] = await Promise.all([getDictionary(), getLang(), allowed("system:connect:any", "/admin/settings/connect")]);
  if (!user) return <p className="panel p-6 font-semibold">{t.admin.forbidden}</p>;
  const [settings, now] = await Promise.all([getConnectSettings(), requestTime()]);
  return (
    <div className="max-w-xl space-y-4">
      {settings.updateTime && <p className="px-1 text-muted">{t.mail.updated} {timeAgo(settings.updateTime, lang, now)}</p>}
      <ConnectSettingsForm key={settings.updateTime ?? ""} settings={settings} />
    </div>
  );
}

import { MailCheck } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Await } from "@/components/ui/await";
import { getCurrentUser, getMailSettings, requestTime } from "@/lib/api/queries";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { PageTitle } from "@/components/ui/page-title";
import { can } from "@/lib/permissions";
import { timeAgo } from "@/lib/utils";
import { MailSettingsForm, TestMailForm } from "./mail-forms";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).mail.heading, robots: { index: false } };
}

export default async function MailSettingsPage() {
  const t = await getDictionary();
  return (
    <>
      <PageTitle icon={MailCheck} tone={7} intro={t.mail.intro}>{t.mail.heading}</PageTitle>
      <Await fallback={<div className="panel h-[36rem] loading" />}>
        <MailSettingsPanel />
      </Await>
    </>
  );
}

async function MailSettingsPanel() {
  const [t, lang, user] = await Promise.all([getDictionary(), getLang(), getCurrentUser()]);
  if (!user) redirect("/login?next=/admin/settings/mail");
  if (!can(user, "system:mail:any")) return <p className="panel p-6 font-semibold">{t.mail.forbidden}</p>;
  const [settings, now] = await Promise.all([getMailSettings(), requestTime()]);
  const source = { database: t.mail.sourceDatabase, file: t.mail.sourceFile, none: t.mail.sourceNone }[settings.source];
  return (
    <div className="space-y-4">
      <p className="flex flex-wrap items-center gap-x-2.5 font-bold">
        <span aria-hidden className={`size-3 pebble ${settings.source === "none" ? "bg-danger" : "bg-ok"}`} />{source}
        {settings.updateTime && <span className="font-normal text-muted">{t.mail.updated} {timeAgo(settings.updateTime, lang, now)}</span>}
      </p>
      {/* 保存后 key 变化，表单按最新设置重新开始，密码框随之清空 */}
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <MailSettingsForm key={settings.updateTime ?? settings.source} settings={settings} />
        <TestMailForm disabled={settings.source === "none"} />
      </div>
    </div>
  );
}

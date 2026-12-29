import { KeyRound } from "lucide-react";
import type { Metadata } from "next";
import { Await } from "@/components/ui/await";
import { PageTitle } from "@/components/ui/page-title";
import { registeredCallback } from "@/lib/api/google";
import { getGoogleSettings, requestTime } from "@/lib/api/queries";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { timeAgo } from "@/lib/utils";
import { allowed } from "../../guard";
import { GoogleSettingsForm, GoogleSteps } from "./google-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).google.heading, robots: { index: false } };
}

export default async function GoogleSettingsPage() {
  const t = await getDictionary();
  return (
    <>
      <PageTitle icon={KeyRound} tone={3} intro={t.google.intro}>{t.google.heading}</PageTitle>
      <Await fallback={<div className="panel h-[36rem] loading" />}><GoogleSettingsPanel /></Await>
    </>
  );
}

async function GoogleSettingsPanel() {
  const [t, lang, user] = await Promise.all([getDictionary(), getLang(), allowed("system:login:any", "/admin/settings/google")]);
  if (!user) return <p className="panel p-6 font-semibold">{t.admin.forbidden}</p>;
  const [settings, callback, now] = await Promise.all([getGoogleSettings(), registeredCallback(), requestTime()]);
  return (
    <div className="space-y-4">
      <p className="flex flex-wrap items-center gap-x-2.5 font-bold">
        <span aria-hidden className={`size-3 pebble ${settings.enabled ? "bg-ok" : "bg-muted"}`} />{settings.enabled ? t.google.isOn : t.google.isOff}
        {settings.updateTime && <span className="font-normal text-muted">{t.mail.updated} {timeAgo(settings.updateTime, lang, now)}</span>}
      </p>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
        {/* 保存后 key 变化，表单按最新设置重新开始，密钥框随之清空。填过以后，手机上先看到表单 */}
        <GoogleSettingsForm key={settings.updateTime ?? ""} settings={settings} className={settings.secretSet ? undefined : "order-1"} />
        <GoogleSteps callback={callback} />
      </div>
    </div>
  );
}

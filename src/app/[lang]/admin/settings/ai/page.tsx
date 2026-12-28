import { Sparkles } from "lucide-react";
import type { Metadata } from "next";
import { Await } from "@/components/ui/await";
import { PageTitle } from "@/components/ui/page-title";
import { getAiSettings, requestTime } from "@/lib/api/queries";
import { summaryWords } from "@/lib/i18n/features/summary";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { timeAgo } from "@/lib/utils";
import { allowed } from "../../guard";
import { AiSettingsForm, AiSteps } from "./ai-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: summaryWords[await getLang()].admin.heading, robots: { index: false } };
}

export default async function AiSettingsPage() {
  const w = summaryWords[await getLang()].admin;
  return (
    <>
      <PageTitle icon={Sparkles} tone={4} intro={w.intro}>{w.heading}</PageTitle>
      <Await fallback={<div className="panel h-[36rem] loading" />}><AiSettingsPanel /></Await>
    </>
  );
}

async function AiSettingsPanel() {
  const [t, lang, user] = await Promise.all([getDictionary(), getLang(), allowed("system:ai:any", "/admin/settings/ai")]);
  if (!user) return <p className="panel p-6 font-semibold">{t.admin.forbidden}</p>;
  const w = summaryWords[lang].admin;
  const [settings, now] = await Promise.all([getAiSettings(), requestTime()]);
  return (
    <div className="space-y-4">
      <p className="flex flex-wrap items-center gap-x-2.5 font-bold">
        <span aria-hidden className={`size-3 pebble ${settings.enabled ? "bg-ok" : "bg-muted"}`} />{settings.enabled ? w.isOn : w.isOff}
        {settings.updateTime && <span className="font-normal text-muted">{t.mail.updated} {timeAgo(settings.updateTime, lang, now)}</span>}
      </p>
      {settings.problem && (
        <div role="alert" className="panel p-4 sm:p-5">
          <p className="font-bold text-danger">{w.problem}{settings.problemTime && <span className="font-normal text-muted"> · {timeAgo(settings.problemTime, lang, now)}</span>}</p>
          <p className="mt-1 text-[15px] wrap-anywhere">{w.problemHint} <code className="font-mono text-[13px]">{settings.problem}</code></p>
        </div>
      )}
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
        <AiSettingsForm key={settings.updateTime ?? ""} settings={settings} className={settings.keySet ? undefined : "order-1"} />
        <AiSteps />
      </div>
    </div>
  );
}

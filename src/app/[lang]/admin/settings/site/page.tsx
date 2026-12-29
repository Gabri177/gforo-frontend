import { ChevronRight, Globe, KeyRound, MailCheck, Settings2, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { ConnectIcon } from "@/components/connect/pictures";
import { Await } from "@/components/ui/await";
import { Heading } from "@/components/ui/heading";
import { Mark, type Icon } from "@/components/ui/mark";
import { PageTitle } from "@/components/ui/page-title";
import { getAiSettings, getGoogleSettings, getMailSettings, getSiteSettings, requestTime } from "@/lib/api/queries";
import type { CurrentUser } from "@/lib/api/types";
import { siteWords } from "@/lib/i18n/features/site";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { can } from "@/lib/permissions";
import { visiting } from "@/lib/site";
import { timeAgo } from "@/lib/utils";
import { allowed } from "../../guard";
import { SiteSettingsForm } from "./site-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: siteWords[await getLang()].heading, robots: { index: false } };
}

export default async function SiteSettingsPage() {
  const w = siteWords[await getLang()];
  return (
    <>
      <PageTitle icon={Globe} tone={3} intro={w.intro}>{w.heading}</PageTitle>
      <Await fallback={<div className="panel h-[40rem] loading" />}><Panel /></Await>
    </>
  );
}

async function Panel() {
  const [t, lang, user] = await Promise.all([getDictionary(), getLang(), allowed("system:site:any", "/admin/settings/site")]);
  if (!user) return <p className="panel p-6 font-semibold">{t.admin.forbidden}</p>;
  const w = siteWords[lang];
  const [settings, now, sent] = await Promise.all([getSiteSettings(), requestTime(), headers()]);
  return (
    <div className="space-y-4">
      <p className="flex flex-wrap items-center gap-x-2.5 font-bold">
        <span aria-hidden className={`size-3 pebble ${settings.address ? "bg-ok" : "bg-muted"}`} />{settings.address ? w.fixed : w.loose}
        {settings.updateTime && <span className="font-normal text-muted">{t.mail.updated} {timeAgo(settings.updateTime, lang, now)}</span>}
      </p>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <SiteSettingsForm key={settings.updateTime ?? ""} settings={settings} here={visiting(sent)} />
        <Others user={user} />
      </div>
    </div>
  );
}

/** 邮箱和各个应用设好了没有，点过去就能改。 */
async function Others({ user }: { user: CurrentUser }) {
  const w = siteWords[await getLang()];
  const [mail, google, ai] = await Promise.all([
    can(user, "system:mail:any") ? getMailSettings().then(({ source }) => source !== "none") : null,
    can(user, "system:login:any") ? getGoogleSettings().then(({ enabled }) => enabled) : null,
    can(user, "system:ai:any") ? getAiSettings().then(({ enabled }) => enabled) : null,
  ]);
  const rows: { key: keyof typeof w.more; href: string; icon: Icon; tone: number; on: boolean | null }[] = [
    { key: "mail", href: "/admin/settings/mail", icon: MailCheck, tone: 7, on: mail },
    { key: "google", href: "/admin/settings/google", icon: KeyRound, tone: 3, on: google },
    { key: "ai", href: "/admin/settings/ai", icon: Sparkles, tone: 6, on: ai },
    { key: "connect", href: "/admin/settings/connect", icon: ConnectIcon, tone: 1, on: can(user, "system:connect:any") || null },
  ];
  const shown = rows.filter(({ on }) => on !== null);
  if (!shown.length) return null;
  return (
    <section className="panel p-5 sm:p-6">
      <Heading icon={Settings2} tone={5}>{w.moreHeading}</Heading>
      <ul className="mt-3 -mx-2">
        {shown.map(({ key, href, icon: RowIcon, tone, on }) => (
          <li key={key}>
            <Link href={href} className="group flex items-center gap-3.5 rounded-drop px-2 py-2.5 transition-colors hover:bg-raised">
              <Mark icon={RowIcon} tone={tone} />
              <span className="min-w-0 flex-1 leading-snug">
                <span className="block font-semibold">{w.more[key].name}</span>
                <span className="flex items-center gap-1.5 text-sm text-muted">{key !== "connect" && <span aria-hidden className={`size-2 shrink-0 pebble ${on ? "bg-ok" : key === "mail" ? "bg-danger" : "bg-muted"}`} />}{on ? w.more[key].on : w.more[key].off}</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

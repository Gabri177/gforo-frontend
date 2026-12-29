import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { ConnectHome } from "@/components/connect/home";
import { ConnectIcon, ProgramScene } from "@/components/connect/pictures";
import { TokenManager } from "@/components/tokens/token-manager";
import { Await } from "@/components/ui/await";
import { buttonStyles } from "@/components/ui/button";
import { PageTitle } from "@/components/ui/page-title";
import { getConnections } from "@/lib/api/connect";
import { getTokens } from "@/lib/api/friends";
import { getCurrentUser, requestTime } from "@/lib/api/queries";
import { displayName } from "@/lib/api/types";
import { isApp, isWay, systemOf } from "@/lib/connect";
import { connectWords } from "@/lib/i18n/features/connect";
import { tokensWords } from "@/lib/i18n/features/tokens";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { siteOf } from "@/lib/site";

type Search = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata(): Promise<Metadata> {
  const w = connectWords[await getLang()];
  return { title: w.heading, description: w.intro };
}

export default async function ConnectPage({ searchParams }: { searchParams: Search }) {
  const w = connectWords[await getLang()];
  return (
    <main id="main" className="min-w-0">
      <PageTitle icon={ConnectIcon} tone={1} intro={w.intro}>{w.heading}</PageTitle>
      <Await fallback={<div className="panel h-[34rem] loading" />}><Home searchParams={searchParams} /></Await>
    </main>
  );
}

async function Home({ searchParams }: { searchParams: Search }) {
  const [t, user, now, asked, sent] = await Promise.all([getDictionary(), getCurrentUser(), requestTime(), searchParams, headers()]);
  const [connections, tokens] = user ? await Promise.all([getConnections(), getTokens()]) : [[], null];
  const system = systemOf(sent.get("user-agent"));
  const shown = Number(asked.show);
  const site = await siteOf(sent);
  return (
    <ConnectHome connections={connections} now={now} site={site} system={system} me={user && displayName(user, t)}
      way={isWay(asked.way) ? asked.way : system ? "terminal" : "agent"} app={isApp(asked.app) ? asked.app : system && !site.startsWith("https:") ? "claudeCode" : "claude"} shown={connections.some(({ id }) => id === shown) ? shown : null}
      program={<Program>{tokens ? <TokenManager first={tokens} now={now} /> : <GuestTokens />}</Program>} />
  );
}

async function Program({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  const w = connectWords[lang];
  return (
    <div className="space-y-6">
      <div className="grid items-center gap-6 sm:grid-cols-[minmax(0,1fr)_17rem]">
        <div><h2 className="text-xl font-extrabold">{tokensWords[lang].heading}</h2><p className="mt-1.5 leading-relaxed text-muted">{w.program.intro}</p></div>
        <div className="max-sm:hidden"><ProgramScene label={w.scene.program} /></div>
      </div>
      {children}
    </div>
  );
}

async function GuestTokens() {
  const w = connectWords[await getLang()];
  return (
    <div className="flex flex-wrap gap-2">
      <Link href="/login?next=/connect%3Fway%3Dprogram" data-ask="page" className={buttonStyles({ variant: "signal" })}>{w.program.login}</Link>
      <Link href="/developers" className={buttonStyles()}>{w.program.docs}</Link>
    </div>
  );
}

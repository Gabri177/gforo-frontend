import { Bot, FileJson, KeyRound, ListTree, Radio, Scale, Sparkles, SquareTerminal, Zap } from "lucide-react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import type { ReactNode } from "react";
import { ConnectIcon } from "@/components/connect/pictures";
import { Columns } from "@/components/shell/columns";
import { Code } from "@/components/tokens/code";
import { Await } from "@/components/ui/await";
import { buttonStyles } from "@/components/ui/button";
import { Heading } from "@/components/ui/heading";
import type { Icon } from "@/components/ui/mark";
import { PageTitle } from "@/components/ui/page-title";
import { getEndpoints, type Endpoint } from "@/lib/api/spec";
import { developersWords } from "@/lib/i18n/features/developers";
import { getLang } from "@/lib/i18n/server";
import { siteOf } from "@/lib/site";
import { installLine, systemOf } from "@/lib/connect";
import { SCOPES } from "@/lib/tokens";

export async function generateMetadata(): Promise<Metadata> {
  const w = developersWords[await getLang()];
  return { title: w.heading, description: w.intro, alternates: { canonical: "/developers" } };
}

export default async function DevelopersPage() {
  const w = developersWords[await getLang()];
  return (
    <Columns topics={false}>
      <PageTitle icon={Sparkles} tone={6} intro={w.intro}>{w.heading}</PageTitle>
      <div className="mb-6 flex flex-wrap gap-2 px-1">
        <Link href="/connect" className={buttonStyles()}><ConnectIcon className="size-[18px]" aria-hidden />{w.connect}</Link>
        <a href="/open/v1/openapi.json" className={buttonStyles()}><FileJson className="size-[18px]" aria-hidden />{w.spec}</a>
        <a href="/llms.txt" className={buttonStyles()}><Bot className="size-[18px]" aria-hidden />{w.agents}</a>
      </div>
      <Await fallback={<div className="space-y-4">{[0, 1, 2].map((key) => <div key={key} className="panel h-60 loading" />)}</div>}><Guide /></Await>
    </Columns>
  );
}

function Part({ id, icon, tone, title, text, children }: { id: string; icon: Icon; tone: number; title: string; text?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="panel p-4 sm:p-6">
      <Heading id={id} icon={icon} tone={tone}>{title}</Heading>
      {text && <p className="mt-2 max-w-prose text-muted">{text}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

async function Guide() {
  const [lang, sent, endpoints] = await Promise.all([getLang(), headers(), getEndpoints()]);
  const w = developersWords[lang];
  // 例子里写这个网站自己的地址，复制了就能用
  const site = await siteOf(sent);
  const step = (n: number, title: string, text: string, code: ReactNode) => (
    <li className="flex gap-3.5">
      <span aria-hidden className="tint-signal pebble grid size-9 shrink-0 place-items-center font-display text-lg font-extrabold">{n}</span>
      <div className="min-w-0 flex-1 pt-1"><h3 className="font-semibold">{title}</h3><p className="mt-0.5 mb-2.5 text-[15px] text-muted">{text}</p>{code}</div>
    </li>
  );
  const line = (code: string) => <Code label={w.copy}>{code}</Code>;
  const cli = [["gforo", w.cliLines.home], ["gforo feed --json", w.cliLines.feed], [`gforo post "Hello" "From my terminal"`, w.cliLines.post], ["gforo chat mochi", w.cliLines.chat], ["gforo watch --json", w.cliLines.watch]] as const;
  return (
    <div className="space-y-4">
      <Part id="start" icon={Zap} tone={2} title={w.start}>
        <ol className="space-y-6">
          {step(1, w.one, w.oneText, <Link href="/connect?way=program" className={buttonStyles({ variant: "signal" })}><KeyRound className="size-[18px]" aria-hidden />{w.token}</Link>)}
          {step(2, w.two, w.twoText, line(`curl ${site}/open/v1/me \\\n  -H "Authorization: Bearer gf_…"`))}
          {step(3, w.post, w.postText, line(`curl ${site}/open/v1/posts \\\n  -H "Authorization: Bearer gf_…" \\\n  -H "Content-Type: application/json" \\\n  -H "Idempotency-Key: $(uuidgen)" \\\n  -d '{"boardId": 1, "title": "Hello", "content": "From my script"}'`))}
        </ol>
      </Part>
      <Part id="cli" icon={SquareTerminal} tone={7} title={w.cli} text={w.cliText}>
        <Code label={w.copy}>{installLine(site, systemOf(sent.get("user-agent")) ?? "mac")}</Code>
        <dl className="mt-4 space-y-2.5">
          {cli.map(([command, what]) => <div key={command} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5"><dt className="max-w-full font-mono text-[13.5px] font-semibold wrap-anywhere">{command}</dt><dd className="text-[15px] text-muted">{what}</dd></div>)}
        </dl>
      </Part>
      <Part id="live" icon={Radio} tone={4} title={w.live} text={w.liveText}>
        <Code label={w.copy}>{`import WebSocket from "ws";

const socket = new WebSocket("${site.replace(/^http/, "ws")}/open/v1/stream", {
  headers: { Authorization: "Bearer gf_…" },
});
socket.on("message", (raw) => {
  const { id, type, data } = JSON.parse(raw);
  console.log(id, type, data);
});`}</Code>
      </Part>
      {endpoints.length > 0 && <Part id="all" icon={ListTree} tone={1} title={w.all} text={<>{w.allText} <code className="font-mono text-[0.92em] text-ink wrap-anywhere">{site}/open/v1</code></>}><Endpoints endpoints={endpoints} lang={lang} /></Part>}
      <Part id="rules" icon={Scale} tone={5} title={w.rules}>
        <dl className="space-y-3">{w.ruleList.map(([name, text]) => <div key={name} className="gap-4 sm:flex"><dt className="w-20 shrink-0 font-semibold">{name}</dt><dd className="min-w-0 text-muted wrap-anywhere">{text}</dd></div>)}</dl>
      </Part>
    </div>
  );
}

const METHOD_TONE: Record<string, number> = { GET: 7, POST: 3, PUT: 2, DELETE: 8 };

function Endpoints({ endpoints, lang }: { endpoints: Endpoint[]; lang: "zh" | "en" }) {
  const w = developersWords[lang];
  return (
    <div className="space-y-6">
      {([...SCOPES, "none"] as const).map((scope) => {
        const list = endpoints.filter((item) => (item.scope ?? "none") === scope);
        return list.length > 0 && (
          <section key={scope} aria-label={w.groups[scope]}>
            <h3 className="font-semibold">{w.groups[scope]}</h3>
            <ul className="mt-1.5 space-y-0.5">
              {list.map(({ method, path, summary }) => (
                <li key={method + path} className="flex flex-wrap items-baseline gap-x-3 py-1">
                  <span className="flex min-w-0 items-baseline gap-2.5 font-mono text-[13.5px]"><b className="w-14 shrink-0 text-[12px]" style={{ color: `color-mix(in srgb, var(--line-${METHOD_TONE[method]}) 82%, var(--ink))` }}>{method}</b><span className="wrap-anywhere">{path}</span></span>
                  <span className="text-[15px] text-muted max-sm:pl-16.5">{w.endpoints[`${method} ${path}`] ?? summary}</span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

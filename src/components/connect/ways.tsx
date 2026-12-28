"use client";

import { ChevronDown, CodeXml, Info, MessageCircle, MousePointer2, Plug, RotateCcw, type LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { CopyButton } from "@/components/tokens/copy-button";
import { Button, buttonStyles } from "@/components/ui/button";
import { Flow } from "@/components/ui/flow";
import { ResultDrop, Splash } from "@/components/ui/liquid";
import { Mark, type Icon } from "@/components/ui/mark";
import { agentAddress, appLine, appLink, APPS, installLine, SYSTEMS, WAYS, type App, type Arrival, type System, type Way } from "@/lib/connect";
import { useLang } from "@/lib/i18n/client";
import { connectWords } from "@/lib/i18n/features/connect";
import { glow, welcome } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { CopyLine } from "./copy-line";
import { AgentScene, TerminalIcon, TerminalScene, WAY_ICONS } from "./pictures";

const APP_ICONS: Record<App, LucideIcon | Icon> = { claude: MessageCircle, claudeCode: TerminalIcon, cursor: MousePointer2, vscode: CodeXml, codex: TerminalIcon, other: Plug };
const pick = "rounded-drop flex h-10 items-center gap-1.5 px-3.5 text-[15px] font-semibold text-muted transition-colors hover:text-ink aria-pressed:bg-signal aria-pressed:text-on-signal";

type Props = {
  way: Way; onWay: (way: Way) => void; app: App; onApp: (app: App) => void;
  site: string; /** 手机上没有终端，是 null */ system: System | null; /** 名字，没登录是空的 */ me: string | null; arrived: Arrival | null; onAgain: () => void; /** 自己写程序那一格的内容 */ program: ReactNode;
};

/** 三条路，选一条，下面是照着做的几步。连上以后，那几步变成“连上了”和第一件可以试的事。 */
export function Ways({ way, onWay, app, onApp, site, system, me, arrived, onAgain, program }: Props) {
  const w = connectWords[useLang()];
  const line = installLine(site, system ?? "mac");
  return (
    <div className="space-y-4">
      <Flow id="connect-way" color="color-mix(in srgb, var(--signal) 38%, var(--surface))" role="group" aria-label={w.pick} className="grid grid-cols-3 gap-2">
        {WAYS.map((key) => {
          const [Icon, tone] = WAY_ICONS[key];
          return (
            <button key={key} type="button" aria-pressed={way === key} onClick={() => onWay(key)}
              className="rounded-pond flex flex-col items-center gap-2 bg-surface px-2 py-3.5 text-center aria-pressed:bg-[color-mix(in_srgb,var(--signal)_38%,var(--surface))] md:flex-row md:items-center md:gap-4 md:p-5 md:text-left">
              <Mark icon={Icon} tone={tone} className="size-11 md:size-13" iconClassName="size-6 md:size-7" />
              <span className="min-w-0"><span className="block text-[15px] leading-snug font-extrabold md:text-lg">{w.ways[key][0]}</span><span className="mt-0.5 block text-[15px] leading-snug text-muted max-md:sr-only">{w.ways[key][1]}</span></span>
            </button>
          );
        })}
      </Flow>
      <div id="steps" className="panel scroll-mt-20 p-5 sm:p-7">
        {way === "program" ? program : arrived ? <Connected arrived={arrived} onAgain={onAgain} /> : (
          <div key={way} className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-9">
            {way === "terminal" ? <TerminalSteps site={site} system={system} /> : <AgentSteps site={site} system={system} app={app} onApp={onApp} />}
            <div className="max-lg:hidden">
              {way === "terminal" ? <TerminalScene label={w.scene.terminal} line={line} installed={w.scene.installed} press={w.scene.press} yes={w.ask.yes} hello={w.scene.hello(me ?? w.scene.you)} /> : <AgentScene label={w.scene.agent} ask={w.scene.ask} answer={w.scene.answer} />}
            </div>
            <Waiting guest={!me} className="lg:col-span-2" />
          </div>
        )}
      </div>
    </div>
  );
}

function Step({ n, active, title, how, children }: { n: number; /** 现在该做这一步 */ active: boolean; title: ReactNode; how?: ReactNode; children?: ReactNode }) {
  return (
    <li className="flex gap-3.5" aria-current={active ? "step" : undefined}>
      <span aria-hidden data-shape={n % 4} className={cn("pebble grid size-9 shrink-0 place-items-center font-display text-lg font-extrabold transition-colors duration-500", active ? "bg-signal text-on-signal" : "bg-raised text-muted")}>{n}</span>
      <div className="min-w-0 flex-1 space-y-2.5 pt-1"><div><h3 className="text-[17px] leading-snug font-bold">{title}</h3>{how && <p className="mt-1 text-[15px] leading-relaxed text-muted">{how}</p>}</div>{children}</div>
    </li>
  );
}

const Keys = ({ system }: { system: System }) => {
  const w = connectWords[useLang()];
  const [before, keys, after] = w.terminal.openHow[system];
  return <>{before} {keys.map((key, index) => <span key={key}>{index > 0 && " + "}<kbd className="keycap text-ink">{key}</kbd></span>)}{after}</>;
};

function Systems({ value, onChange }: { value: System; onChange: (system: System) => void }) {
  const w = connectWords[useLang()];
  return (
    <Flow id="connect-system" color="var(--signal)" role="group" aria-label={w.system} className="-ml-1 flex flex-wrap gap-1">
      {SYSTEMS.map((key) => <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)} className={cn(pick, "h-9 px-3.5 text-sm")}>{w.systems[key]}</button>)}
    </Flow>
  );
}

/** 手机上装不了，把这一页的网址带到电脑上去。 */
function OnComputer({ site, way }: { site: string; way: Way }) {
  const w = connectWords[useLang()];
  return <div className="space-y-3"><p className="text-[17px] leading-snug font-bold">{w.terminal.phone}</p><CopyLine>{`${site}/connect${way === "terminal" ? "" : `?way=${way}`}`}</CopyLine></div>;
}

function TerminalSteps({ site, system: found }: { site: string; system: System | null }) {
  const w = connectWords[useLang()];
  const [system, setSystem] = useState(found ?? "mac");
  const [copied, setCopied] = useState(false);
  if (!found) return <OnComputer site={site} way="terminal" />;
  return (
    <div className="space-y-5">
      <Systems value={system} onChange={(next) => { setSystem(next); setCopied(false); }} />
      <ol className="space-y-6">
        <Step n={1} active={!copied} title={w.terminal.open} how={<Keys system={system} />} />
        <Step n={2} active={copied} title={w.terminal.paste} how={w.terminal.pasteHow}><CopyLine key={system} onCopied={() => setCopied(true)}>{installLine(site, system)}</CopyLine></Step>
        <Step n={3} active={false} title={w.terminal.confirm} how={w.terminal.confirmHow} />
      </ol>
    </div>
  );
}

function AgentSteps({ site, system, app, onApp }: { site: string; system: System | null; app: App; onApp: (app: App) => void }) {
  const w = connectWords[useLang()];
  const [link, line] = [appLink(app, site), appLine(app, site)];
  return (
    <div className="min-w-0 space-y-6">
      <Flow id="connect-app" color="var(--signal)" role="group" aria-label={w.app} className="-ml-1 flex flex-wrap gap-1">
        {APPS.map((key) => { const Icon = APP_ICONS[key]; return <button key={key} type="button" aria-pressed={app === key} onClick={() => onApp(key)} className={pick}><Icon className="size-4" aria-hidden />{w.apps[key]}</button>; })}
      </Flow>
      <AppSteps key={app} app={app} link={link} line={line} site={site} system={system} />
    </div>
  );
}

function AppSteps({ app, link, line, site, system }: { app: App; link: string | null; line: string | null; site: string; system: System | null }) {
  const w = connectWords[useLang()];
  const [done, setDone] = useState(false);
  const address = agentAddress(site);
  // Claude 在手机上也能加，别的都要在电脑上
  if (!system && app !== "claude" && app !== "other") return <OnComputer site={site} way="agent" />;
  return (
    <>
      {app === "claude" && !site.startsWith("https:") && <p className="rounded-pond flex items-start gap-2.5 bg-raised px-4.5 py-3 text-[15px] leading-relaxed"><Info className="mt-0.5 size-5 shrink-0 text-award" aria-hidden />{w.agent.far}</p>}
      <ol className="space-y-6">
        {link && (app === "claude" || app === "cursor" || app === "vscode") ? (
          <>
            <Step n={1} active={!done} title={w.agent.press}>
              <a href={link} onClick={() => setDone(true)} {...(app === "claude" && { target: "_blank", rel: "noreferrer" })} className={buttonStyles({ variant: "signal", size: "lg" })}>{w.agent[app].act}</a>
            </Step>
            <Step n={2} active={done} title={w.agent[app].next} how={w.agent[app].nextHow} />
          </>
        ) : line ? (
          <>
            <Step n={1} active={!done} title={w.terminal.open} how={<Keys system={system ?? "mac"} />} />
            <Step n={2} active={done} title={w.agent.line} how={w.agent.lineHow}><CopyLine onCopied={() => setDone(true)}>{line}</CopyLine></Step>
          </>
        ) : (
          <>
            <Step n={1} active={!done} title={w.agent.other.copy}><CopyLine onCopied={() => setDone(true)}>{address}</CopyLine></Step>
            <Step n={2} active={done} title={w.agent.other.paste} how={w.agent.other.pasteHow} />
          </>
        )}
        <Step n={3} active={false} title={w.agent.confirm} how={w.agent.confirmHow} />
      </ol>
      {app !== "other" && <Manual app={app} address={address} />}
    </>
  );
}

/** 按钮点了没反应的时候，还有一条笨办法。平时收着。 */
function Manual({ app, address }: { app: App; address: string }) {
  const w = connectWords[useLang()];
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="rounded-drop -ml-2 flex h-10 items-center gap-1.5 px-3 text-[15px] font-semibold text-muted transition-colors hover:bg-raised hover:text-ink"><ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden />{w.agent.manual}</button>
      {open && <div className="unfold"><div className="min-h-0 space-y-2.5 overflow-hidden px-1 pt-2 pb-1"><p className="text-[15px] leading-relaxed text-muted">{w.agent.manualHow[app]}</p><CopyLine>{address}</CopyLine></div></div>}
    </div>
  );
}

/** 在等：几滴水轻轻动着，说明这一页会自己变。 */
function Waiting({ guest, className }: { guest: boolean; className?: string }) {
  const w = connectWords[useLang()];
  return <p className={cn("ripple-over flex items-center gap-3 pt-5 text-[15px] text-muted", className)}><span aria-hidden className="connect-wait"><i /><i /><i /></span>{guest ? w.waitingGuest : w.waiting}</p>;
}

/** 连上了。只说一件接下来可以做的事。 */
function Connected({ arrived, onAgain }: { arrived: Arrival; onAgain: () => void }) {
  const w = connectWords[useLang()];
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center py-3 text-center">
      <span className="relative mb-4 text-ok"><ResultDrop className="size-16" /><Splash /></span>
      <h2 role="status" className="text-2xl font-extrabold">{w.connected}</h2>
      <p className="mt-1 text-muted wrap-anywhere">{w.connectedTo(arrived.name)}</p>
      <div className="pool mt-6 w-full p-4 text-left sm:p-5">
        <p className="font-bold">{w.tryFirst}</p>
        <p className="mt-0.5 mb-3 text-[15px] text-muted">{arrived.cli ? w.tryTerminal : w.tryAgent}</p>
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
          <p className={cn("min-w-0 flex-1 text-[17px] leading-relaxed font-semibold wrap-anywhere", arrived.cli && "font-mono")}>{arrived.cli ? "gforo" : w.prompt}</p>
          <CopyButton text={arrived.cli ? "gforo" : w.prompt} label={w.copy} className="max-sm:w-full" />
        </div>
      </div>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Button onClick={() => { const card = `#connection-${arrived.id}`; welcome(card); glow(document.querySelector(card)); }}>{w.see}</Button>
        <Button variant="ghost" onClick={onAgain}><RotateCcw className="size-4" aria-hidden />{w.another}</Button>
      </div>
    </div>
  );
}

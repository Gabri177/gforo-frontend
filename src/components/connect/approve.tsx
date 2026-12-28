"use client";

import { ArrowRight, Clock, Globe, Hand, TriangleAlert, Wifi } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useId, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { useLogin } from "@/components/auth/login-here";
import { Button, buttonStyles } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { ResultDrop } from "@/components/ui/liquid";
import { useActionError } from "@/components/use-action-error";
import { useSubmit } from "@/components/use-submit";
import { approveAsk, denyAsk } from "@/lib/actions/connect";
import { attempt } from "@/lib/attempt";
import { CONNECT_CODE, tailOf, type Ask } from "@/lib/connect";
import { useLang } from "@/lib/i18n/client";
import { connectWords } from "@/lib/i18n/features/connect";
import { SCOPES, type Scope } from "@/lib/tokens";
import { cn, timeAgo } from "@/lib/utils";
import { Abilities } from "./abilities";
import { ChatLater, ChatSwitch, withChat } from "./chat-switch";
import { Bridge, type BridgeState } from "./pictures";

const LETTERS = 8;
const lettersIn = (text: string) => text.toUpperCase().replace(/[^A-Z]/g, "");
/** 刚在“打上终端里的码”那一页亲手打的。从链接点进来的没有它，所以不用防着别人写。 */
let typedByHand = "";

type Me = { name: string; avatar: string | null };
type Stage = "ask" | "linked" | "denied" | "gone" | "used";
const STAGE: Record<Ask["status"], Stage> = { waiting: "ask", approved: "used", used: "used", denied: "denied" };

function Frame({ cli, me, state, title, children }: { cli: boolean; me: Me | null; state: BridgeState; title: ReactNode; children: ReactNode }) {
  return (
    <section className="panel flex flex-col items-center p-5 text-center sm:p-8">
      <Bridge cli={cli} avatar={me?.avatar} name={me?.name} state={state} />
      <h1 className="mt-5 text-[1.45rem] leading-snug font-extrabold text-balance wrap-anywhere sm:text-[1.8rem]">{title}</h1>
      {children}
    </section>
  );
}

/** 有人想连上来：是谁、什么时候、从哪来、要做什么，看清楚了再点。 */
export function AskCard({ id, ask, me, now }: { /** 地址里带来的那一串，或者终端里的码 */ id: string; ask: Ask; me: Me | null; now: number }) {
  const lang = useLang();
  const w = connectWords[lang];
  const router = useRouter();
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const [doing, setDoing] = useState<"yes" | "no">("yes");
  const [stage, setStage] = useState<Stage | null>(null);
  const [to, setTo] = useState<string | null>(null);
  const [on, setOn] = useState<Scope[]>();
  const [old, setOld] = useState<number | null>();
  /** 从别的网络来的命令行：别人也能发一个带着码的链接来骗人点，所以要本人把屏幕上的码打出来 */
  const [typed, setTyped] = useState(() => (typedByHand && typedByHand === lettersIn(ask.code ?? "") ? typedByHand : ""));
  const now0 = stage ?? STAGE[ask.status];
  const name = ask.name ?? "";
  const chosen = on ?? ask.scopes ?? ["read"];
  const keep = old === undefined ? ask.continued ?? null : old;
  const mustType = ask.cli && !ask.near;
  /** 同一台电脑的终端和浏览器也常常是两个地址，所以命令行这里不说哪里不对 */
  const calm = ask.near || ask.cli;
  const matched = !mustType || lettersIn(typed) === lettersIn(ask.code ?? "");
  /** 命令行多半是为了和好友聊天才连的。没有替人打开时单独摆出来，一眼看得到 */
  const chatApart = ask.cli && (mustType || !ask.scopes?.includes("message"));
  const kept = ask.old?.find((one) => one.id === keep);

  if (now0 === "gone") return <Gone />;
  if (!me) return <Guest ask={ask} />;
  if (now0 === "used" || now0 === "linked") {
    const fresh = now0 === "linked";
    return (
      <Frame cli={ask.cli} me={me} state="linked" title={fresh ? w.connected : w.ask.already}>
        <p role="status" className="mt-2 text-lg font-semibold">{!fresh ? w.ask.alreadyText : ask.cli ? w.ask.doneCli : w.ask.doneAgent(name)}</p>
        {fresh && <p className="mt-1 text-muted">{ask.cli ? w.ask.doneCliText : w.ask.doneAgentText}{to && <> <a href={to} className="font-semibold text-ink underline decoration-2 underline-offset-4">{w.ask.goBack}</a></>}</p>}
        {fresh && ask.cli && !chosen.includes("message") && ask.createTime && <ChatLater since={Date.parse(ask.createTime)} mine={(one, its) => one === ask.continued || its === name} scopes={chosen} />}
        <Link href="/connect" className={buttonStyles({ variant: "ghost", className: "mt-6" })}>{w.ask.mine}</Link>
      </Frame>
    );
  }
  if (now0 === "denied") {
    return (
      <Frame cli={ask.cli} me={me} state="denied" title={w.ask.denied}>
        <p role="status" className="mt-2 max-w-md leading-relaxed text-muted">{w.ask.deniedText}</p>
        <Link href="/" className={buttonStyles({ className: "mt-6" })}>{w.ask.home}</Link>
      </Frame>
    );
  }

  const failed = (result: Parameters<typeof showError>[0], retry: () => void) => {
    if (result.code === CONNECT_CODE.gone) return setStage("gone");
    // 在别的窗口点过了，重新看一眼现在是什么样
    if (result.code === CONNECT_CODE.done) return router.refresh();
    showError(result, retry);
  };
  const yes = () => matched && run(async () => {
    const result = await attempt(approveAsk({ ask: id, scopes: chosen, connection: ask.cli ? null : keep }));
    if (!result.ok) return failed(result, yes);
    setTo(result.data.to);
    setStage("linked");
    // 让人看见真的连上了，再带走
    if (result.data.to) setTimeout(() => location.assign(result.data.to!), 900);
  }, () => setDoing("yes"));
  const no = () => run(async () => {
    const result = await attempt(denyAsk(id));
    if (!result.ok) return failed(result, no);
    setStage("denied");
  }, () => setDoing("no"));
  const choose = (next: number | null) => {
    setOld(next);
    const one = ask.old?.find((item) => item.id === next);
    // 接着用哪一条，能做的事就跟着那一条；新要的私信不替人打开，要本人自己点
    if (one) setOn(SCOPES.filter((scope) => one.scopes.includes(scope) || (scope !== "message" && ask.extra?.includes(scope))));
  };

  return (
    <Frame cli={ask.cli} me={me} state={pending && doing === "yes" ? "linking" : "waiting"} title={ask.cli ? w.ask.cli : w.ask.agent}>
      <Claims ask={ask} name={name} />
      <ul className="mt-2.5 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[15px] text-muted">
        {ask.createTime && <li className="flex items-center gap-1.5"><Clock className="size-4 shrink-0" aria-hidden />{w.ask.when(timeAgo(ask.createTime, lang, now))}</li>}
        <li className={cn("flex items-center gap-1.5", !ask.near && !ask.cli && "font-semibold text-award")}>{ask.near ? <Wifi className="size-4 shrink-0" aria-hidden /> : <Globe className="size-4 shrink-0" aria-hidden />}{ask.near ? w.ask.near : (ask.cli ? w.ask.from : w.ask.far)(ask.ip ?? "?")}</li>
      </ul>

      {mustType ? <TypeCode value={typed} onChange={setTyped} matched={matched} onEnter={yes} /> : ask.code && (
        <div className="mt-6 w-full">
          <p className="mb-3 text-[17px] font-bold">{w.ask.code}</p>
          <Code>{ask.code}</Code>
        </div>
      )}

      {chatApart && <ChatSwitch on={chosen.includes("message")} onChange={(next) => setOn(withChat(chosen, next))} className="mt-4" />}

      <div className="mt-6 w-full text-left">
        {kept && ask.cli && <p className="mb-4 text-center font-semibold wrap-anywhere">{w.ask.continues(kept.name)}</p>}
        {!ask.cli && !!ask.old?.length && <OldOnes ask={ask} value={keep} onChange={choose} now={now} />}
        {!ask.cli && !!ask.extra?.length && <p className="mb-3 text-[17px] font-bold text-danger">{w.ask.wants(ask.extra.map((scope) => w.can[scope]))}</p>}
        <h2 className="mb-2.5 flex flex-wrap items-baseline gap-x-2.5 text-[17px] font-bold">{w.ask.can}<span className="text-sm font-normal text-muted">{w.ask.canHint}</span></h2>
        <Abilities on={chosen} fresh={ask.extra} onChange={setOn} apart={chatApart ? "message" : undefined} />
        {!chatApart && !chosen.includes("message") && <p className="mt-2.5 text-sm text-muted">{w.ask.privateNote}</p>}
      </div>

      <p className={cn("rounded-pond mt-6 flex w-full items-start gap-3 px-4.5 py-3.5 text-left text-[15px] leading-relaxed", calm ? "bg-raised" : "bg-danger/10 font-semibold text-danger")}>
        <TriangleAlert className={cn("mt-0.5 size-5 shrink-0", calm && "text-award")} aria-hidden />
        <span>{calm ? w.ask.warn : w.ask.farWarn}</span>
      </p>
      <div className="mt-5 flex w-full gap-2.5">
        <Button size="lg" onClick={no} pending={pending && doing === "no"} className="flex-1"><Hand className="size-[18px]" aria-hidden />{w.ask.no}</Button>
        <Button variant="signal" size="lg" disabled={!matched} onClick={yes} pending={pending && doing === "yes"} className="flex-[2] text-lg">{w.ask.yes}</Button>
      </div>
      <p className="mt-4 text-sm text-muted">{w.ask.you(me.name)}</p>
    </Frame>
  );
}

/** 名字是它自己报的，回到哪里是真的：两样一样大，挨着放。 */
function Claims({ ask, name }: { ask: Ask; name: string }) {
  const w = connectWords[useLang()];
  const place = ask.local ? w.ask.here : ask.place ? (ask.place.includes(".") ? tailOf(ask.place) : w.ask.app(ask.place)) : w.ask.nowhere;
  const rows = [[w.ask.claims, name], ...(ask.cli ? [] : [[w.ask.back, place, ask.local ? undefined : ask.place], ...(ask.site && ask.site !== ask.place ? [[w.ask.site, tailOf(ask.site), ask.site]] : [])])] as [string, string, string?][];
  return (
    <dl className="pool mt-4 grid w-full grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1.5 px-5 py-3.5 text-left text-[17px] leading-snug">
      {rows.map(([label, value, whole]) => <div key={label} className="contents"><dt className="text-muted">{label}</dt><dd title={whole} className="font-bold wrap-anywhere"><bdi>{value}</bdi></dd></div>)}
    </dl>
  );
}

/** 要本人看着那块屏幕，把码打出来。对上了才能点“连上”。 */
function TypeCode({ value, onChange, matched, onEnter }: { value: string; onChange: (value: string) => void; matched: boolean; onEnter: () => void }) {
  const w = connectWords[useLang()];
  const wrong = !matched && lettersIn(value).length >= LETTERS;
  return (
    <form onSubmit={(event) => { event.preventDefault(); onEnter(); }} className="mt-6 w-full">
      <label htmlFor="screen-code" className="mb-3 block text-[17px] leading-snug font-bold">{w.ask.type}</label>
      <span className="relative mx-auto block max-w-sm">
        <CodeInput id="screen-code" value={value} onChange={onChange} wrong={wrong} readOnly={matched} describedBy={wrong ? "screen-code-wrong" : undefined} focus />
        {matched && <ResultDrop className="absolute top-1/2 right-3 size-8 -translate-y-1/2" />}
      </span>
      {matched && <p role="status" className="sr-only">{w.ask.same}</p>}
      {wrong && <p id="screen-code-wrong" role="alert" className="wobble mt-2.5 text-[15px] font-semibold text-danger">{w.ask.different}</p>}
    </form>
  );
}

const withDash = (letters: string) => (letters.length > 4 ? `${letters.slice(0, 4)}-${letters.slice(4)}` : letters);
/** 打码的格子：大小写、横线、空格都不用管。 */
function CodeInput({ id, value, onChange, wrong, readOnly, describedBy, focus }: { id?: string; value: string; onChange: (value: string) => void; wrong?: boolean; readOnly?: boolean; describedBy?: string; focus?: boolean }) {
  const w = connectWords[useLang()];
  return (
    <Input id={id} aria-label={id ? undefined : w.ask.enterLabel} aria-invalid={wrong || undefined} aria-describedby={describedBy} readOnly={readOnly} value={withDash(lettersIn(value).slice(0, LETTERS))} onChange={(event) => onChange(event.target.value)}
      autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} autoFocus={focus} className="h-14" inputClassName="text-center font-mono text-2xl font-bold tracking-widest uppercase" />
  );
}

const Code = ({ children }: { children: string }) => (
  <p className="code-drops" translate="no"><span className="sr-only">{children}</span>{[...children].map((letter, index) => (letter === "-" ? <i key={index} aria-hidden /> : <span key={index} aria-hidden style={{ "--n": index } as CSSProperties}>{letter}</span>))}</p>
);

/** 以前连过同一个程序：接着用原来的那一条，还是算新的一个。 */
function OldOnes({ ask, value, onChange, now }: { ask: Ask; value: number | null; onChange: (id: number | null) => void; now: number }) {
  const lang = useLang();
  const w = connectWords[lang];
  const group = useId();
  const row = "rounded-stream rim flex cursor-pointer items-center gap-3 px-4 py-2.5 transition-colors has-focus-visible:outline-2";
  const option = (id: number | null, title: string, hint?: string) => (
    <label key={id ?? "new"} className={cn(row, value === id && "tint-signal")}>
      <input type="radio" name={group} checked={value === id} onChange={() => onChange(id)} className="peer sr-only" />
      <span aria-hidden className="pebble grid size-5 shrink-0 place-items-center bg-raised peer-checked:bg-ink peer-not-checked:shadow-[0_0_0_1.5px_var(--field)]"><span className={cn("pebble size-2 bg-surface transition-transform", value !== id && "scale-0")} /></span>
      <span className="min-w-0"><span className="block font-semibold wrap-anywhere">{title}</span>{hint && <span className="block text-sm text-muted">{hint}</span>}</span>
    </label>
  );
  return (
    <fieldset className="mb-6 space-y-2">
      <legend className="mb-2.5 text-[17px] font-bold">{w.ask.which}</legend>
      {ask.old!.slice(0, 5).map((one) => option(one.id, one.lastUsedTime ? w.ask.keep(one.name, timeAgo(one.lastUsedTime, lang, now)) : w.ask.keepNever(one.name)))}
      {option(null, w.ask.fresh, w.ask.freshHint)}
    </fieldset>
  );
}

/** 还没登录：先不细说是谁，在原地登录，登录完这一页自己接着往下。 */
function Guest({ ask }: { ask: Ask }) {
  const w = connectWords[useLang()];
  const login = useLogin();
  const start = useEffectEvent(() => login?.({ kind: "connect" }));
  useEffect(() => {
    // 来这一页就是为了登录，省得再点一下；等卡片要用的东西准备好
    const timer = setTimeout(start, 500);
    return () => clearTimeout(timer);
  }, []);
  return (
    <Frame cli={ask.cli} me={null} state="waiting" title={ask.cli ? w.ask.guestCli : w.ask.guestAgent(ask.name ?? "?")}>
      <p className="mt-2 text-muted">{w.ask.guestText}</p>
      <Link href="/login" data-ask="connect" className={buttonStyles({ variant: "signal", size: "lg", className: "mt-6" })}>{w.ask.login}</Link>
      <p className="mt-6 flex items-start gap-2 text-left text-sm text-muted"><TriangleAlert className="mt-0.5 size-4 shrink-0 text-award" aria-hidden />{w.ask.warn}</p>
    </Frame>
  );
}

/** 码放太久了，或者打错了。 */
export function Gone({ typed }: { typed?: boolean }) {
  const w = connectWords[useLang()];
  return (
    <Frame cli me={null} state="denied" title={w.ask.goneTitle}>
      <p role="status" className="mt-2 max-w-md text-muted">{w.ask.goneText}</p>
      {typed && <EnterCode className="mt-6" />}
      <Link href="/connect" className={buttonStyles({ variant: typed ? "ghost" : "signal", className: "mt-5" })}>{w.ask.toConnect}</Link>
    </Frame>
  );
}

export function Problem({ kind }: { kind: string }) {
  const w = connectWords[useLang()];
  const [title, text] = w.ask.problems[kind];
  return (
    <Frame cli={false} me={null} state="denied" title={title}>
      <p role="status" className="mt-2 max-w-md text-muted">{text}</p>
      <Link href="/connect" className={buttonStyles({ variant: "signal", className: "mt-6" })}>{w.ask.toConnect}</Link>
    </Frame>
  );
}

/** 在别的电脑上开的终端，网页没有自己跳出来：打上那八个字母。 */
export function EnterPage() {
  const w = connectWords[useLang()];
  return (
    <Frame cli me={null} state="waiting" title={w.ask.enterTitle}>
      <p className="mt-2 mb-6 text-muted">{w.ask.enterText}</p>
      <EnterCode />
    </Frame>
  );
}

function EnterCode({ className }: { className?: string }) {
  const w = connectWords[useLang()];
  const router = useRouter();
  const [pending, run] = useSubmit();
  const [value, setValue] = useState("");
  const [wrong, setWrong] = useState(false);
  const go = (letters: string) => run(async () => { typedByHand = letters; router.push(`/connect/ok?code=${letters.slice(0, 4)}-${letters.slice(4)}`); });
  const type = (text: string) => {
    const letters = lettersIn(text).slice(0, LETTERS);
    setWrong(false);
    setValue(letters);
    // 打完八个就走，不用再点
    if (letters.length === LETTERS && letters !== value) go(letters);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (value.length === LETTERS) go(value);
    else setWrong(true);
  };
  return (
    <form onSubmit={submit} className={cn("flex w-full max-w-sm flex-col items-center gap-3", className)}>
      <CodeInput value={value} onChange={type} wrong={wrong} focus />
      {wrong && <p role="alert" className="wobble text-sm font-semibold text-danger">{w.ask.enterWrong}</p>}
      <Button type="submit" variant="signal" size="lg" pending={pending} className="w-full">{w.ask.enterGo}<ArrowRight className="size-[18px]" aria-hidden /></Button>
    </form>
  );
}

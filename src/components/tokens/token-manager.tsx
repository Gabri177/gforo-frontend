"use client";

import { ChevronDown, KeyRound, Plus } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button, buttonStyles } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Empty } from "@/components/ui/empty";
import { Mark } from "@/components/ui/mark";
import { Modal } from "@/components/ui/modal";
import { useActionError } from "@/components/use-action-error";
import { useSubmit } from "@/components/use-submit";
import { revokeToken } from "@/lib/actions/friends";
import { attempt } from "@/lib/attempt";
import { useLang } from "@/lib/i18n/client";
import { tokensWords } from "@/lib/i18n/features/tokens";
import { drain, welcome } from "@/lib/motion";
import { MAX_TOKENS, type Token, whereFrom } from "@/lib/tokens";
import { cn, timeAgo } from "@/lib/utils";
import { NewToken } from "./new-token";
import { SCOPE_ICONS } from "./scope-icons";
import { Uses } from "./uses";

const DAY_MS = 24 * 60 * 60_000;
const SOON_MS = 7 * DAY_MS;

/** 我的令牌：新建、看它最近做了什么、撤销。 */
export function TokenManager({ first, now }: { first: Token[]; now: number }) {
  const lang = useLang();
  const w = tokensWords[lang];
  const [tokens, setTokens] = useState(first);
  const [creating, setCreating] = useState(false);
  /** 每打开一次都是新的一张表 */
  const [turn, setTurn] = useState(0);
  const full = tokens.length >= MAX_TOKENS;
  const open = () => { setTurn(turn + 1); setCreating(true); };
  const add = (token: Token) => { setTokens((current) => [token, ...current]); };
  const button = <Button variant="signal" disabled={full} onClick={open}><Plus className="size-[18px]" strokeWidth={2.8} aria-hidden />{w.create}</Button>;
  return (
    <div className="space-y-4">
      {tokens.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-1">
          {button}
          <Link href="/developers" className={buttonStyles({ variant: "ghost" })}>{w.docs}</Link>
          <p className="text-sm text-muted sm:ml-auto">{full ? w.full : w.password}</p>
        </div>
      )}
      {tokens.length
        ? <ul className="space-y-3">{tokens.map((token) => <TokenCard key={token.id} token={token} now={now} onGone={() => setTokens((current) => current.filter(({ id }) => id !== token.id))} />)}</ul>
        : <Empty pet="shy" icon={KeyRound} tone={2} action={<>{button}<Link href="/developers" className={buttonStyles()}>{w.docs}</Link></>}>{w.empty}</Empty>}
      <Modal open={creating} onOpenChange={setCreating} title={w.create} icon={KeyRound} tone={2} className="max-w-lg">
        <NewToken key={turn} onCreated={add} onDone={(id) => { setCreating(false); welcome(`#token-${id}`); }} onCancel={() => setCreating(false)} />
      </Modal>
    </div>
  );
}

function TokenCard({ token, now, onGone }: { token: Token; now: number; onGone: () => void }) {
  const lang = useLang();
  const w = tokensWords[lang];
  const showError = useActionError();
  const [asking, setAsking] = useState(false);
  const [open, setOpen] = useState(false);
  const [pending, run] = useSubmit();
  const card = useRef<HTMLLIElement>(null);
  const end = token.expireTime ? Date.parse(token.expireTime) : null;
  const day = (time: number) => new Intl.DateTimeFormat(lang === "zh" ? "zh-CN" : "en", { year: "numeric", month: "short", day: "numeric" }).format(time);
  const revoke = () => run(async () => {
    const result = await attempt(revokeToken(token.id));
    // 别处已经撤销了，也从这里去掉
    if (!result.ok && result.code !== 70193) return showError(result, revoke);
    setAsking(false);
    drain(card.current);
    setTimeout(onGone, 420);
    toast.success(w.revoked(token.name));
  });
  return (
    <li ref={card} id={`token-${token.id}`} className={cn("panel p-4 sm:p-5", token.expired && "text-muted")}>
      <div className="flex items-start gap-3.5">
        <Mark icon={KeyRound} tone={token.expired ? 7 : 2} />
        <div className="min-w-0 flex-1">
          <h2 className="flex flex-wrap items-baseline gap-x-2 leading-snug"><bdi className="font-bold wrap-anywhere">{token.name}</bdi><span className="font-mono text-[13px] text-muted">{w.ends(token.hint)}</span></h2>
          <p className="mt-0.5 text-[15px] text-muted">{token.lastUsedTime ? w.used(timeAgo(token.lastUsedTime, lang, now), whereFrom(token.lastUsedIp)) : w.never}</p>
          <p className={cn("text-[15px]", token.expired ? "font-semibold text-danger" : end !== null && end - now < SOON_MS ? "font-semibold text-award" : "text-muted")}>{token.expired ? w.expired : end === null ? w.always : w.until(day(end))}</p>
        </div>
        <Button size="sm" onClick={() => setAsking(true)} aria-label={`${w.revoke}: ${token.name}`}>{w.revoke}</Button>
      </div>
      <ul aria-label={w.can} className="mt-3 flex flex-wrap gap-1.5">
        {token.scopes.map((scope) => { const [Icon, tone] = SCOPE_ICONS[scope]; return <li key={scope} className="flex items-center gap-1.5 rounded-drop bg-raised py-1 pr-3 pl-2.5 text-[13px] font-medium text-ink"><Icon className="size-3.5" style={{ color: `var(--line-${tone})` }} strokeWidth={2.5} aria-hidden />{w.scopes[scope][0]}</li>; })}
      </ul>
      {token.recent.length > 0 && (
        <>
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="mt-3 -ml-2 flex h-9 items-center gap-1.5 rounded-drop px-3 text-sm font-semibold text-muted transition-colors hover:bg-raised hover:text-ink"><ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden />{w.recent}</button>
          {open && <div className="unfold"><Uses uses={token.recent} now={now} /></div>}
        </>
      )}
      <ConfirmDialog open={asking} onOpenChange={setAsking} pending={pending} onConfirm={revoke} title={w.revokeTitle(token.name)} body={w.revokeBody} action={w.revoke} />
    </li>
  );
}

"use client";

import { AppWindow, ChevronDown, Plug, RotateCw, Unplug } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { SCOPE_ICONS } from "@/components/tokens/scope-icons";
import { Uses } from "@/components/tokens/uses";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Mark } from "@/components/ui/mark";
import { useActionError } from "@/components/use-action-error";
import { useSubmit } from "@/components/use-submit";
import { allowScopes, disconnect, renewConnection } from "@/lib/actions/connect";
import { attempt } from "@/lib/attempt";
import { CONNECT_CODE, SOON_MS, tailOf, type Connection } from "@/lib/connect";
import { useLang } from "@/lib/i18n/client";
import { connectWords } from "@/lib/i18n/features/connect";
import { friendsWords } from "@/lib/i18n/features/friends";
import { glow } from "@/lib/motion";
import { type Scope, whereFrom } from "@/lib/tokens";
import { cn, timeAgo } from "@/lib/utils";
import { Abilities } from "./abilities";
import { ChatSwitch, withChat } from "./chat-switch";
import { HelperIcon, TerminalIcon } from "./pictures";

const DAY_MS = 24 * 60 * 60_000;
/** 连得多的，先只列这么几个，下面“用什么连”才不会被挤到看不见 */
const SHOWN = 3;

type Props = { all: Connection[]; now: number; /** 从通知里点进来的那一条，展开并亮一下 */ shown: number | null; onChange: (next: Connection, why: "renewed" | "changed" | "ended") => void; /** 重新连：带去它那条路 */ onAgain: (connection: Connection) => void };

/** 已经连上的，和断开了的。 */
export function ConnectionList({ all, now, shown, onChange, onAgain }: Props) {
  const w = connectWords[useLang()];
  const over = all.filter(({ endTime, renewable }) => endTime && !renewable);
  // 点一下就能续上的最要紧，摆在最前面；续上以后留在原处，不要一点就跑掉
  const [urgent] = useState(() => all.filter(({ endTime, renewable }) => endTime && renewable).map(({ id }) => id));
  const waiting = all.filter(({ id, endTime, renewable }) => (endTime ? renewable : urgent.includes(id)));
  // 命令行里还不能聊天的，终端会叫人来这里打开，所以也排在前面
  const [chatless] = useState(() => all.filter(({ cli, endTime, scopes }) => cli && !endTime && !scopes.includes("message")).map(({ id }) => id));
  const running = all.filter(({ id, endTime }) => !endTime && !urgent.includes(id));
  const live = [...running.filter(({ id }) => chatless.includes(id)), ...running.filter(({ id }) => !chatless.includes(id))];
  const pointed = (some: Connection[]) => some.findIndex(({ id }) => id === shown);
  const [more, setMore] = useState(pointed(live) >= SHOWN);
  const [old, setOld] = useState(pointed(over) >= 0);
  const card = (connection: Connection) => <Card key={connection.id} connection={connection} now={now} pointed={connection.id === shown} onChange={onChange} onAgain={onAgain} />;
  if (!all.length) return null;
  return (
    <section aria-labelledby="mine-heading" className="mb-7">
      {(live.length > 0 || waiting.length > 0) && <h2 id="mine-heading" className="mb-3 px-1 text-xl font-extrabold">{w.mine}</h2>}
      <ul className="space-y-3">
        {[...waiting, ...(more ? live : live.slice(0, SHOWN))].map(card)}
        {!more && live.length > SHOWN && <li><Button variant="ghost" onClick={() => setMore(true)}><ChevronDown className="size-4" aria-hidden />{w.more(live.length - SHOWN)}</Button></li>}
      </ul>
      {over.length > 0 && (
        <div className={cn((live.length > 0 || waiting.length > 0) && "mt-2")}>
          <Button variant="ghost" aria-expanded={old} onClick={() => setOld(!old)}><ChevronDown className={cn("size-4 transition-transform", old && "rotate-180")} aria-hidden />{w.past}<span className="text-sm font-normal">{over.length}</span></Button>
          {old && <ul className="mt-2 space-y-3">{over.map(card)}</ul>}
        </div>
      )}
    </section>
  );
}

function Card({ connection, now, pointed, onChange, onAgain }: { connection: Connection; now: number; pointed: boolean } & Pick<Props, "onChange" | "onAgain">) {
  const lang = useLang();
  const w = connectWords[lang];
  const showError = useActionError();
  const [asking, setAsking] = useState(false);
  const [open, setOpen] = useState(pointed && !connection.endTime);
  const [pending, run] = useSubmit();
  const [doing, setDoing] = useState<"renew" | "end" | null>(null);
  const [busy, setBusy] = useState<Scope | null>(null);
  /** 在这里打开过聊天的，开关留在原处，还能关回去 */
  const [chatted, setChatted] = useState(false);
  const card = useRef<HTMLLIElement>(null);
  const { id, name, cli, endTime, endReason, renewable, scopes } = connection;
  const day = (time: string) => new Intl.DateTimeFormat(lang === "zh" ? "zh-CN" : "en", { year: "numeric", month: "long", day: "numeric" }).format(new Date(time));
  const due = connection.approveBy ? Date.parse(connection.approveBy) : null;
  const soon = !endTime && due !== null && due - now < SOON_MS;

  const renew = () => run(async () => {
    const result = await attempt(renewConnection(id));
    if (!result.ok) return showError(result, renew);
    onChange(result.data, "renewed");
    glow(card.current);
    toast.success(w.renewed(name));
  }, () => setDoing("renew"));
  const end = () => run(async () => {
    const result = await attempt(disconnect(id));
    // 别处已经断开了，也算断开
    if (!result.ok && result.code !== CONNECT_CODE.notFound && result.code !== CONNECT_CODE.ended) return showError(result, end);
    setAsking(false);
    setOpen(false);
    onChange({ ...connection, endTime: new Date().toISOString(), endReason: "revoked", renewable: false }, "ended");
    toast.success(w.ended(name));
  }, () => setDoing("end"));
  const allow = (next: Scope[], changed: Scope) => run(async () => {
    const result = await attempt(allowScopes(id, next));
    setBusy(null);
    if (!result.ok) return showError(result, () => allow(next, changed));
    onChange(result.data, "changed");
  }, () => { setDoing(null); setBusy(changed); });

  return (
    <li ref={card} id={`connection-${id}`} className={cn("panel scroll-mt-20 p-4 sm:p-5", endTime && !renewable && "text-muted")}>
      <div className="flex flex-wrap items-start gap-3.5">
        <Mark icon={cli ? TerminalIcon : HelperIcon} tone={cli ? 7 : 3} className={cn("size-11", endTime && !renewable && "opacity-50 grayscale")} iconClassName="size-6" />
        <div className="min-w-0 flex-1">
          <h3 className="leading-snug font-bold wrap-anywhere"><bdi>{name}</bdi></h3>
          {endTime ? (
            <>
              <p className="mt-0.5 text-[15px] text-muted">{(endReason === "idle" || endReason === "age" ? w.lapsedAt : w.endedAt)(timeAgo(endTime, lang, now))}</p>
              <p className={cn("mt-1 text-[15px] leading-relaxed", endReason === "reused" && "font-semibold text-danger")}>{w.why[endReason ?? "revoked"]}</p>
              {cli && !renewable && <p className="mt-1 text-[15px]">{w.againCli}</p>}
            </>
          ) : (
            <>
              <p className="mt-0.5 text-[15px] text-muted">{connection.lastUsedTime ? w.used(timeAgo(connection.lastUsedTime, lang, now), whereFrom(connection.lastUsedIp)) : w.never}</p>
              {connection.windowTime && <p className="mt-0.5 flex items-start gap-1.5 text-[15px] text-muted"><AppWindow className="mt-1 size-4 shrink-0" aria-hidden />{w.window(timeAgo(connection.windowTime, lang, now))}</p>}
              {connection.approveBy && <p className={cn("text-[15px]", soon ? "font-semibold text-award" : "text-muted")} title={soon ? day(connection.approveBy) : w.longer}>{soon ? w.soon(Math.max(0, Math.floor((due! - now) / DAY_MS))) : w.until(day(connection.approveBy))}</p>}
            </>
          )}
        </div>
        <div className="flex shrink-0 gap-2 max-sm:basis-full max-sm:flex-row-reverse max-sm:justify-end max-sm:pl-14">
          {endTime
            ? renewable ? <Button variant="signal" pending={pending && doing === "renew"} onClick={renew}><RotateCw className="size-4" aria-hidden />{w.renew}</Button> : <Button onClick={() => onAgain(connection)}><Plug className="size-4" aria-hidden />{w.again}</Button>
            : <>
                <Button size={soon ? "md" : "sm"} variant={soon ? "ghost" : "outline"} onClick={() => setAsking(true)}><Unplug className="size-4" aria-hidden />{w.end}</Button>
                {soon && <Button variant="signal" pending={pending && doing === "renew"} onClick={renew}><RotateCw className="size-4" aria-hidden />{w.renew}</Button>}
              </>}
        </div>
      </div>
      {cli && !endTime && (chatted || !scopes.includes("message")) && <ChatSwitch on={busy === "message" ? !scopes.includes("message") : scopes.includes("message")} busy={busy !== null} onChange={(next) => { setChatted(true); allow(withChat(scopes, next), "message"); }} className="mt-3.5" />}
      {!endTime && (
        <>
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="rounded-drop mt-2.5 -ml-2 flex min-h-10 max-w-full items-center gap-2 px-3 text-[15px] font-semibold text-muted transition-colors hover:bg-raised hover:text-ink">
            <span aria-hidden className="flex -space-x-1">{scopes.map((scope) => { const [Icon, tone] = SCOPE_ICONS[scope]; return <Mark key={scope} icon={Icon} tone={tone} className="size-6 ring-2 ring-surface" />; })}</span>
            <span className="truncate">{w.details}</span><ChevronDown className={cn("size-4 shrink-0 transition-transform", open && "rotate-180")} aria-hidden />
          </button>
          {open && (
            <div className="unfold">
              <div className="min-h-0 space-y-4 overflow-hidden px-1 pt-3 pb-1">
                <div>
                  <h4 className="mb-2 flex flex-wrap items-baseline gap-x-2 font-bold">{w.canDo}<span className="text-sm font-normal text-muted">{w.canHint}</span></h4>
                  <Abilities on={scopes} busy={busy} onChange={allow} />
                </div>
                <div><h4 className="font-bold">{w.recent}</h4>{connection.recent.length ? <Uses uses={connection.recent} now={now} /> : <p className="mt-0.5 text-[15px] text-muted">{w.quiet}</p>}</div>
                <p className="text-sm text-muted">{[w.since(day(connection.createTime)), connection.place && tailOf(connection.place), w.shownAs(friendsWords[lang].via(connection.program))].filter(Boolean).join(" · ")}</p>
              </div>
            </div>
          )}
        </>
      )}
      <ConfirmDialog open={asking} onOpenChange={setAsking} title={w.endTitle(name)} body={w.endBody} action={w.end} icon={Unplug} pending={pending && doing === "end"} onConfirm={end} />
    </li>
  );
}

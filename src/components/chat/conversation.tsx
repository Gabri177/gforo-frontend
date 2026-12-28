"use client";

import { ArrowDown, Ban, Check, Copy, Ellipsis, Flag, LoaderCircle, SendHorizontal, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ContextMenu, DropdownMenu } from "radix-ui";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { toast } from "sonner";
import { ReportDialog } from "@/components/post/report-dialog";
import { iconButtonStyles, menuItemStyles, menuStyles } from "@/components/shell/styles";
import { useUnread } from "@/components/shell/unread";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { OnlineDot } from "@/components/friends/online-dot";
import type { Face } from "@/components/friends/merge";
import { UserName } from "@/components/ui/user-name";
import { ViaTag } from "@/components/ui/via-tag";
import { BlockDialog, UnblockButton } from "@/components/user/block";
import { useAboveKeyboard } from "@/components/use-above-keyboard";
import { useActionError } from "@/components/use-action-error";
import { useLeaveWarning } from "@/components/use-leave-warning";
import { useSubmit } from "@/components/use-submit";
import { deleteChat, sendMessage } from "@/lib/actions/chat";
import { attempt } from "@/lib/attempt";
import { BLOCKED_BY_ME, BLOCKED_BY_THEM, CHAT_LIMITED, FRIENDS_ONLY, MESSAGE_MAX, MUTED, TOO_MANY, type ChatUpdate, type Message } from "@/lib/chat";
import { canSaveDrafts, draftKey, useDraft } from "@/lib/drafts";
import { useDictionary, useLang } from "@/lib/i18n/client";
import { errorText } from "@/lib/i18n/dictionaries";
import { friendsWords } from "@/lib/i18n/features/friends";
import { play } from "@/lib/motion";
import { copyText } from "@/lib/share";
import { cn, hasText } from "@/lib/utils";
import { ChatTime } from "./chat-time";
import { FriendsGate } from "./friends-gate";
import { MessageText } from "./message-text";

const POLL_MS = 4000;
/** 刚说过话时查得勤一些，一来一回不用等。 */
const LIVELY_POLL_MS = 1500;
const LIVELY_MS = 60_000;
/** 隔了这么久没说话，中间写上时间。一直在聊的话，每个整点也写一次。 */
const PAUSE_MS = 10 * 60_000;
const HOUR_MS = 60 * 60_000;

type Person = { id: number; name: string; avatar: string | null; gone: boolean };
/** 还没确认发出去的消息。 */
type Outgoing = { key: number; text: string; state: "sending" | "refused"; /** 为什么没发出去 */ reason?: string };

export function Conversation({ me, myFace, friend, gate, online, person, blocked, muted, initial }: { /** 自己的编号 */ me: number; myFace: Face; /** 互相关注，不用等对方先回话 */ friend: boolean; /** 对方只收好友的私信，我还不是：差哪一步 */ gate: { following: boolean; followsMe: boolean } | null; /** 好友在线 */ online: boolean; person: Person; /** 我拉黑了对方 */ blocked: boolean; /** 自己被禁言了，写着还要多久 */ muted: string | null; initial: ChatUpdate }) {
  const t = useDictionary();
  const w = friendsWords[useLang()];
  const router = useRouter();
  const showError = useActionError();
  const { reload } = useUnread();
  const [chat, setChat] = useState(initial.chat);
  const [messages, setMessages] = useState(initial.messages);
  const [more, setMore] = useState(initial.more);
  const [outbox, setOutbox] = useState<Outgoing[]>([]);
  /** 打开时已经有的最后一条，在它后面的是刚来的 */
  const [opened] = useState(() => initial.messages.at(-1)?.id ?? 0);
  const [fresh, setFresh] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [blocking, setBlocking] = useState(false);
  /** 要举报的那条消息 */
  const [reporting, setReporting] = useState<number | null>(null);
  const [deleting, submitDelete] = useSubmit();
  const [loadingEarlier, loadEarlier] = useSubmit();
  const scroller = useRef<HTMLDivElement>(null);
  // 发送和定时查询都是异步的，要拿到当时最新的值，而不是开始时的
  const live = useRef({ chat: initial.chat, last: initial.messages.at(-1)?.id ?? 0, sending: 0, talkedAt: 0, stuck: false });
  const queue = useRef(Promise.resolve());

  const forget = useCallback(() => {
    live.current.chat = null;
    live.current.last = 0;
    setChat(null);
    setMessages([]);
    setMore(false);
  }, []);

  /** 收下新消息。之前显示没发出去、其实已经到了的，不再重复显示。 */
  const absorb = useCallback((update: ChatUpdate) => {
    if (live.current.chat !== null && update.chat !== live.current.chat) forget();
    if (update.chat === null) return;
    live.current.chat = update.chat;
    setChat(update.chat);
    const added = update.messages.filter((message) => message.id > live.current.last);
    if (!added.length) return;
    live.current.last = added[added.length - 1].id;
    live.current.talkedAt = Date.now();
    setMessages((current) => [...current, ...added]);
    setOutbox((current) => {
      const arrived = added.filter((message) => message.mine).map((message) => message.text);
      return current.filter((item) => {
        const index = item.state === "sending" ? -1 : arrived.indexOf(item.text);
        if (index >= 0) arrived.splice(index, 1);
        return index < 0;
      });
    });
    if (added.some((message) => !message.mine) && (scroller.current?.scrollTop ?? 0) < -120) setFresh(true);
  }, [forget]);

  useEffect(() => {
    const abort = new AbortController();
    let busy = false;
    const check = async () => {
      if (document.hidden || busy || live.current.sending) return;
      busy = true;
      const { chat: known, last } = live.current;
      try {
        const response = await fetch(`/messages/${person.id}/updates?${new URLSearchParams({ after: String(last), ...(known !== null && { chat: String(known) }) })}`, { signal: abort.signal, cache: "no-store" });
        if (!response.ok) return;
        const update = (await response.json()) as ChatUpdate;
        // 等结果时又发了消息，这份就过时了，下一次再查
        if (live.current.sending || live.current.last !== last) return;
        if (known !== null && update.chat === null) toast(t.chat.removed);
        absorb(update);
        if (update.messages.length || update.chat !== known) reload();
      } catch { /* 断网时等下一次 */ } finally {
        busy = false;
      }
    };
    let timer: ReturnType<typeof setTimeout>;
    const next = () => {
      timer = setTimeout(() => { void check().finally(() => { if (!abort.signal.aborted) next(); }); }, Date.now() - live.current.talkedAt < LIVELY_MS ? LIVELY_POLL_MS : POLL_MS);
    };
    void check();
    next();
    document.addEventListener("visibilitychange", check);
    // 打开这一页时后端已经标为已读，更新红点
    reload();
    return () => {
      abort.abort();
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [person.id, absorb, reload, t]);

  const toBottom = () => {
    if (scroller.current) scroller.current.scrollTop = 0;
    setFresh(false);
  };

  /** 排队一条条发，保证先后顺序。 */
  const send = (text: string, key: number) => {
    live.current.sending += 1;
    setOutbox((current) => [...current.filter((item) => item.key !== key), { key, text, state: "sending" }]);
    requestAnimationFrame(toBottom);
    queue.current = queue.current.then(async () => {
      const result = await attempt(sendMessage({ to: person.id, after: live.current.last, content: text }));
      live.current.sending -= 1;
      if (result.ok) {
        absorb(result.data);
        setOutbox((current) => current.filter((item) => item.key !== key));
        reload();
        return;
      }
      // 这几种不是出错，在那条消息下面说清楚就行
      const reasons: Record<number, string> = { [CHAT_LIMITED]: t.chat.limited, [TOO_MANY]: errorText(t, result.code, result.detail), [MUTED]: errorText(t, result.code, result.detail), [BLOCKED_BY_THEM]: t.chat.blockedByThem, [FRIENDS_ONLY]: w.closed(person.name), [BLOCKED_BY_ME]: t.chat.blockedByMe };
      const reason = reasons[result.code];
      setOutbox((current) => current.map((item) => (item.key === key ? { ...item, state: "refused", reason: reason ?? t.chat.failed } : item)));
      if (!reason) showError(result);
      // 对方刚改成只收好友的，写字的地方换成说明
      if (result.code === FRIENDS_ONLY) router.refresh();
    });
  };

  const showEarlier = () => loadEarlier(async () => {
    try {
      const response = await fetch(`/messages/${person.id}/updates?chat=${chat}&before=${messages[0].id}`, { cache: "no-store" });
      if (!response.ok) throw new Error(String(response.status));
      const page = (await response.json()) as ChatUpdate;
      setMessages((current) => [...page.messages.filter((message) => message.id < current[0]?.id), ...current]);
      setMore(page.more);
      live.current.stuck = false;
    } catch {
      // 没拿到就不再自己去拿，等人点按钮，不然每滑一下都弹一次
      live.current.stuck = true;
      toast.error(t.errors.generic);
    }
  });

  const remove = () => submitDelete(async () => {
    if (chat === null) return;
    const result = await attempt(deleteChat(chat));
    if (!result.ok) return showError(result);
    setConfirming(false);
    toast.success(t.chat.deleted);
    forget();
    router.replace("/messages");
    router.refresh();
  });

  const name = <><span className="relative shrink-0"><Avatar src={person.avatar} name={person.name} className="size-9" />{online && <OnlineDot label={w.online} className="-right-0.5 -bottom-0.5 size-3" />}</span><UserName className="text-lg font-bold">{person.name}</UserName></>;
  return (
    <section aria-label={person.name} className="relative isolate flex h-[calc(100dvh-3.75rem)] flex-col max-md:-mx-3 max-md:bg-surface max-md:-mt-3 max-md:-mb-24 max-md:sm:-mx-4 md:max-lg:-mb-6 md:max-lg:h-[calc(100dvh-6.5rem)] lg:h-full">
      <div aria-hidden className="panel absolute inset-0 -z-1 max-md:hidden" />
      <header className="ripple-under flex items-center gap-2 px-3 py-2 md:px-4">
        <h1 className="min-w-0 flex-1">
          {person.gone
            ? <span className="flex min-w-0 items-center gap-2.5">{name}</span>
            : <Link href={`/user/${person.id}`} className="flex w-fit max-w-full min-w-0 items-center gap-2.5 rounded-drop pr-3 transition-colors hover:text-link">{name}</Link>}
        </h1>
        {((!person.gone && !blocked) || (chat !== null && messages.length > 0)) && (
          <DropdownMenu.Root modal={false}>
            <DropdownMenu.Trigger aria-label={t.chat.more} title={t.chat.more} className={iconButtonStyles}><Ellipsis className="size-5" aria-hidden /></DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content align="end" sideOffset={4} className={cn(menuStyles, "min-w-40")}>
                {!person.gone && !blocked && <DropdownMenu.Item className={menuItemStyles} onSelect={() => setBlocking(true)}><Ban className="size-4 text-muted" aria-hidden />{t.social.block}</DropdownMenu.Item>}
                {chat !== null && messages.length > 0 && <DropdownMenu.Item className={cn(menuItemStyles, "text-danger")} onSelect={() => setConfirming(true)}><Trash2 className="size-4" aria-hidden />{t.chat.delete}</DropdownMenu.Item>}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        )}
      </header>

      <div className="relative min-h-0 flex-1">
        {/* 反向排列，这样一打开就停在最新的消息，往上加载更早的也不会跳动 */}
        <div ref={scroller} tabIndex={0} role="log" aria-label={person.name} onScroll={({ currentTarget: box }) => {
          if (fresh && box.scrollTop > -40) setFresh(false);
          // 快翻到头时先把更早的拿来，不用停下来点
          if (more && !loadingEarlier && !live.current.stuck && box.scrollHeight - box.clientHeight + box.scrollTop < 600 && box.scrollTop < -40) showEarlier();
        }}
          className="relative flex h-full flex-col-reverse overflow-y-auto overscroll-contain px-3 [scrollbar-width:thin] focus-visible:outline-offset-[-2px] md:px-5">
          {messages.length || outbox.length ? (
            <ol className="flex flex-col gap-1.5 py-4">
              {/* overflow-anchor：不然浏览器会盯住这个按钮，加载后画面跳到最上面 */}
              {more && <li className="text-center [overflow-anchor:none]"><Button variant="ghost" size="sm" pending={loadingEarlier} onClick={showEarlier}>{t.chat.earlier}</Button></li>}
              {messages.map((message, index) => <Bubble key={message.id} message={message} previous={messages[index - 1]} next={messages[index + 1]} fresh={message.id > opened} onReport={setReporting} />)}
              {!outbox.length && messages.at(-1)?.mine && messages[messages.length - 1].id > opened && <li key="sent" className="flex items-center justify-end gap-1 pr-1 text-[13px] text-muted"><Check className="pop size-3.5" strokeWidth={3} aria-hidden />{t.chat.sent}</li>}
              {outbox.map((item) => (
                <li key={item.key} className="flex flex-col items-end">
                  <p className={cn(bubbleStyles, mineStyles, "bubble-mine", item.state !== "sending" && "opacity-60")}><MessageText>{item.text}</MessageText></p>
                  {item.state === "sending"
                    ? <LoaderCircle className="mt-1 mr-1 size-3.5 animate-spin text-muted" aria-label={t.chat.sending} />
                    : (
                      <p className="wobble mt-0.5 flex items-center pr-1 text-sm text-danger">
                        {item.reason}
                        <button type="button" onClick={() => send(item.text, item.key)} className="ml-1 rounded-drop px-2 py-1.5 font-semibold underline underline-offset-3">{t.chat.retry}</button>
                      </p>
                    )}
                </li>
              ))}
            </ol>
          ) : (
            <div className="m-auto flex flex-col items-center gap-1 px-6 text-center text-muted">
              <Avatar src={person.avatar} name={person.name} className="mb-2 size-16 text-2xl" />
              {!person.gone && !gate && <><p className="font-semibold text-ink wrap-anywhere">{t.chat.hello(person.name)}</p>{!friend && <p className="text-sm">{t.chat.limit}</p>}</>}
            </div>
          )}
        </div>
        {fresh && <button type="button" onClick={toBottom} className="sheet absolute bottom-3 left-1/2 flex h-10 -translate-x-1/2 items-center gap-1.5 rounded-drop rim px-4 text-sm font-semibold [--rim:var(--rule)] [filter:drop-shadow(0_6px_14px_rgb(25_26_23/0.14))]"><ArrowDown className="size-4" aria-hidden />{t.chat.fresh}</button>}
      </div>

      {person.gone
        ? <p className="ripple-over px-4 py-4 text-center text-muted max-md:pb-[calc(1rem+env(safe-area-inset-bottom))]">{t.chat.gone}</p>
        : blocked ? <div className="ripple-over flex flex-wrap items-center justify-center gap-x-3 gap-y-2 px-4 py-3.5 text-muted max-md:pb-[calc(0.875rem+env(safe-area-inset-bottom))]"><p>{t.chat.blockedByMe}</p><UnblockButton person={person} /></div>
        : muted ? <p className="ripple-over px-4 py-4 text-center text-muted wrap-anywhere max-md:pb-[calc(1rem+env(safe-area-inset-bottom))]">{muted}</p>
        : gate ? <FriendsGate person={person} state={gate} me={myFace} />
        : <Composer onSend={(text) => send(text, Date.now() + Math.random())} unsent={outbox.length > 0} draft={draftKey(me, `chat-${person.id}`)} />}
      <ConfirmDialog open={confirming} onOpenChange={setConfirming} title={t.chat.delete} body={t.chat.deleteBody} action={t.chat.delete} pending={deleting} onConfirm={remove} />
      <BlockDialog person={person} open={blocking} onOpenChange={setBlocking} />
      <ReportDialog kind="message" id={reporting ?? 0} open={reporting !== null} onOpenChange={(open) => !open && setReporting(null)} />
    </section>
  );
}

const mineStyles = "[--fill:color-mix(in_srgb,var(--signal)_30%,transparent)]";
const theirStyles = "theirs [--fill:var(--raised)]";
const bubbleStyles = "bubble w-fit max-w-[min(82%,34rem)] px-4 py-2.5 leading-relaxed whitespace-pre-wrap wrap-anywhere";

/** 电脑上点旁边的“…”或者右键，手机上长按，可以复制，对方发的还能举报。 */
function Bubble({ message, previous, next, fresh, onReport }: { message: Message; previous?: Message; next?: Message; fresh: boolean; onReport: (id: number) => void }) {
  const t = useDictionary();
  const copy = async () => { if (await copyText(message.text)) toast.success(t.chat.copied); else toast.error(t.thread.copyFailed); };
  const openMenu = ({ currentTarget }: MouseEvent<HTMLElement>) => {
    const { left, bottom } = currentTarget.getBoundingClientRect();
    currentTarget.dispatchEvent(new window.MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: left, clientY: bottom }));
  };
  const [time, before] = [Date.parse(message.time), previous ? Date.parse(previous.time) : -Infinity];
  const paused = time - before > PAUSE_MS || Math.floor(time / HOUR_MS) > Math.floor(before / HOUR_MS);
  return (
    <li>
      {paused && <ChatTime iso={message.time} />}
      <ContextMenu.Root modal={false}>
        <ContextMenu.Trigger className={cn("group/line flex items-center gap-1", message.mine && "flex-row-reverse", previous && !paused && previous.mine !== message.mine && "mt-2")}>
          <span className={cn(bubbleStyles, "block pointer-coarse:select-none", message.mine ? mineStyles : cn(theirStyles, fresh && "bubble-theirs"))}><MessageText>{message.text}</MessageText></span>
          <button type="button" aria-label={t.chat.more} onClick={openMenu} className="pebble grid size-8 shrink-0 place-items-center text-muted opacity-0 transition-opacity group-hover/line:opacity-100 hover:bg-raised hover:text-ink focus-visible:opacity-100 pointer-coarse:hidden"><Ellipsis className="size-4" aria-hidden /></button>
        </ContextMenu.Trigger>
        {/* 连着说的几句，只在最后一句下面写一次 */}
        {message.via !== null && message.via !== undefined && !(next && next.mine === message.mine && next.via === message.via) && <span className={cn("flex px-1 pt-0.5", message.mine && "justify-end")}><ViaTag via={message.via} /></span>}
        <ContextMenu.Portal>
          <ContextMenu.Content collisionPadding={12} className={cn(menuStyles, "min-w-32")}>
            <ContextMenu.Item className={menuItemStyles} onSelect={() => void copy()}><Copy className="size-4 text-muted" aria-hidden />{t.chat.copy}</ContextMenu.Item>
            {!message.mine && <ContextMenu.Item className={menuItemStyles} onSelect={() => onReport(message.id)}><Flag className="size-4 text-muted" aria-hidden />{t.report.action}</ContextMenu.Item>}
          </ContextMenu.Content>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    </li>
  );
}

/** 电脑上按回车发送，Shift 加回车换行；手机键盘的回车是换行，用按钮发送。 */
function Composer({ onSend, unsent, draft }: { onSend: (text: string) => void; unsent: boolean; draft: string }) {
  const t = useDictionary();
  const [text, setText] = useDraft(draft);
  const form = useAboveKeyboard(true);
  const input = useRef<HTMLTextAreaElement>(null);
  const left = MESSAGE_MAX - text.trim().length;
  const valid = hasText(text) && left >= 0;
  useLeaveWarning(unsent || (hasText(text) && !canSaveDrafts()));

  const submit = () => {
    if (!valid) return;
    onSend(text.trim());
    setText("");
    play(form.current?.querySelector("[type=submit] svg"), [{ translate: "0 0" }, { translate: "16px -10px", opacity: 0, offset: 0.4 }, { translate: "-12px 6px", opacity: 0, offset: 0.41 }, { translate: "0 0", opacity: 1 }], { duration: 520, easing: "ease-out" });
    input.current?.focus();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    // 输入法选字时按回车只是选字
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing || matchMedia("(pointer: coarse)").matches) return;
    event.preventDefault();
    submit();
  };
  return (
    <form ref={form} onSubmit={(event) => { event.preventDefault(); submit(); }} className="ripple-over max-md:pb-[env(safe-area-inset-bottom)]">
      <div className="flex items-end gap-2 p-2.5 md:p-3">
        <span className="pool block min-w-0 flex-1"><textarea ref={input} value={text} onChange={(event) => setText(event.target.value)} onKeyDown={onKeyDown} rows={1} aria-label={t.chat.write} placeholder={t.chat.write} aria-invalid={left < 0 || undefined}
          className="field-sizing-content block max-h-36 min-h-11 w-full resize-none bg-transparent px-4 py-2.5 text-base leading-6 outline-none placeholder:text-muted" /></span>
        {left <= 50 && <span role="status" className={cn("mb-3 text-sm tabular-nums", left < 0 ? "font-bold text-danger" : "text-muted")}>{left}</span>}
        <Button type="submit" variant="signal" size="icon" disabled={!valid} aria-label={t.chat.send} title={t.chat.send} className="size-11"><SendHorizontal className="size-5" aria-hidden /></Button>
      </div>
    </form>
  );
}

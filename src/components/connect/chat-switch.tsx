"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { SwitchRow } from "@/components/ui/switch";
import { useActionError } from "@/components/use-action-error";
import { useSubmit } from "@/components/use-submit";
import { allowScopes } from "@/lib/actions/connect";
import { attempt } from "@/lib/attempt";
import type { Connection } from "@/lib/connect";
import { useLang } from "@/lib/i18n/client";
import { connectWords } from "@/lib/i18n/features/connect";
import { SCOPES, type Scope } from "@/lib/tokens";
import { cn } from "@/lib/utils";
import { useArrival } from "./use-arrival";

export const withChat = (scopes: Scope[], on: boolean) => SCOPES.filter((scope) => (scope === "message" ? on : scopes.includes(scope)));

/** 在命令行里聊天要私信。单独放一行，不和别的能做的事挤在一起。 */
export function ChatSwitch({ on, busy, onChange, className }: { on: boolean; busy?: boolean; onChange: (on: boolean) => void; className?: string }) {
  const w = connectWords[useLang()];
  return <SwitchRow on={on} busy={busy} onChange={(next) => { if (!busy) onChange(next); }} label={w.can.message} hint={!on ? w.chatOff : busy ? w.chatSoon : w.chatOn} className={cn("pool px-5 py-3.5", className)} />;
}

/** 点完“连上”再打开。终端要过几秒才真的连上来，先点了的先记着，等它来了马上办。 */
export function ChatLater({ since, mine, scopes }: { since: number; /** 是不是刚才那一条，别的不能动 */ mine: (id: number, name: string) => boolean; scopes: Scope[] }) {
  const showError = useActionError();
  const arrived = useArrival(since, true);
  const [on, setOn] = useState(false);
  const [want, setWant] = useState<boolean | null>(null);
  const [, run] = useSubmit();
  const id = arrived?.cli && mine(arrived.id, arrived.name) ? arrived.id : null;
  const save = useEffectEvent((connection: number, next: boolean) => run(async () => {
    const result = await attempt<Connection>(allowScopes(connection, withChat(scopes, next)));
    setWant(null);
    if (!result.ok) return showError(result, () => setWant(next));
    setOn(next);
  }));
  useEffect(() => { if (id !== null && want !== null) save(id, want); }, [id, want]);
  // 刚连上来的是别的，这里就不管了，去“连接”页里改
  if (arrived && id === null) return null;
  return <ChatSwitch on={want ?? on} busy={want !== null} onChange={setWant} className="mt-6 max-w-md" />;
}

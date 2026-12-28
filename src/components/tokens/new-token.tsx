"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input } from "@/components/ui/field";
import { Flow } from "@/components/ui/flow";
import { SwitchRow } from "@/components/ui/switch";
import { useActionError } from "@/components/use-action-error";
import { useSubmit } from "@/components/use-submit";
import { createToken } from "@/lib/actions/friends";
import { attempt } from "@/lib/attempt";
import { useDictionary, useLang } from "@/lib/i18n/client";
import { errorText } from "@/lib/i18n/dictionaries";
import { tokensWords } from "@/lib/i18n/features/tokens";
import { EXPIRIES, SCOPES, TOKEN_NAME_MAX, type Scope, type Token } from "@/lib/tokens";
import { hasText } from "@/lib/utils";
import { Code } from "./code";
import { CopyButton } from "./copy-button";

type Props = { onCreated: (token: Token) => void; onDone: (id: number) => void; onCancel: () => void };
const pick = "rounded-drop h-10 px-4 font-semibold text-muted transition-colors hover:text-ink aria-pressed:bg-signal aria-pressed:text-on-signal";

/** 新建令牌：起名字、选能做什么、选用到什么时候。默认只能看。 */
export function NewToken({ onCreated, onDone, onCancel }: Props) {
  const t = useDictionary();
  const w = tokensWords[useLang()];
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const [name, setName] = useState("");
  const [scopes, setScopes] = useState<Scope[]>(["read"]);
  const [days, setDays] = useState<number>(90);
  const [error, setError] = useState<{ name?: string; form?: string }>({});
  const [made, setMade] = useState<{ token: string; id: number } | null>(null);
  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if (!hasText(name)) return setError({ name: w.nameNeeded });
    run(async () => {
      const result = await attempt(createToken({ name: name.trim(), days, scopes }));
      if (!result.ok) return result.session ? showError(result, () => submit()) : setError({ form: errorText(t, result.code, result.detail) });
      setMade({ token: result.data.token, id: result.data.info.id });
      onCreated(result.data.info);
    }, () => setError({}));
  };
  if (made) return <Once token={made.token} onDone={() => onDone(made.id)} />;

  const toggle = (scope: Scope, on: boolean) => setScopes(SCOPES.filter((item) => item === "read" || (item === scope ? on : scopes.includes(item))));
  const preset = scopes.length === 1 ? "read" : scopes.length === SCOPES.length ? "tool" : null;
  return (
    <form onSubmit={submit} noValidate data-unsaved={hasText(name) ? "" : undefined} className="space-y-5">
      <Field id="token-name" label={w.name} hint={w.nameHint} error={error.name}>
        <Input id="token-name" autoFocus value={name} onChange={(event) => { setName(event.target.value); setError({}); }} maxLength={TOKEN_NAME_MAX} placeholder={w.namePlaceholder} autoComplete="off" aria-invalid={!!error.name || undefined} aria-describedby={error.name ? "token-name-error" : "token-name-hint"} />
      </Field>
      <fieldset>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <legend className="contents text-sm font-semibold">{w.can}</legend>
          <Flow id="token-preset" color="var(--signal)" className="flex gap-1">
            {(["read", "tool"] as const).map((key) => <button key={key} type="button" aria-pressed={preset === key} onClick={() => setScopes(key === "read" ? ["read"] : [...SCOPES])} className={`${pick} h-9 px-3.5 text-sm`}>{w.presets[key]}</button>)}
          </Flow>
        </div>
        <div className="mt-1">{SCOPES.map((scope) => <SwitchRow key={scope} on={scopes.includes(scope)} disabled={scope === "read"} onChange={(on) => toggle(scope, on)} label={w.scopes[scope][0]} hint={w.scopes[scope][1] || undefined} />)}</div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">{w.expiry}</legend>
        <Flow id="token-days" color="var(--signal)" className="-ml-1 flex flex-wrap gap-1">
          {EXPIRIES.map((value) => <button key={value} type="button" aria-pressed={days === value} onClick={() => setDays(value)} className={pick}>{value ? w.days(value) : w.forever}</button>)}
        </Flow>
        {days === 0 && <p role="status" className="mt-2 text-sm text-award">{w.foreverHint}</p>}
      </fieldset>
      <FormError message={error.form} />
      <div className="flex justify-end gap-2">
        <Button onClick={onCancel}>{w.cancel}</Button>
        <Button type="submit" variant="signal" pending={pending}>{w.submit}</Button>
      </div>
    </form>
  );
}

/** 原文只显示这一次。没复制之前，不小心点到外面也不会关掉。 */
function Once({ token, onDone }: { token: string; onDone: () => void }) {
  const w = tokensWords[useLang()];
  const [copied, setCopied] = useState(false);
  return (
    <form data-unsaved={copied ? undefined : ""} onSubmit={(event) => { event.preventDefault(); onDone(); }} className="space-y-4">
      <div><p role="status" className="text-lg font-bold">{w.onceTitle}</p><p className="mt-1 text-muted">{w.onceBody}</p></div>
      <p translate="no" className="pool px-4.5 py-4 font-mono text-[15px] leading-relaxed break-all select-all"><span className="unveil block">{token}</span></p>
      <CopyButton text={token} label={w.copy} onCopied={() => setCopied(true)} className="w-full" />
      <div className="space-y-2 pt-1"><p className="text-sm font-semibold">{w.tryIt}</p><Code label={w.copy}>{`curl ${location.origin}/open/v1/me -H "Authorization: Bearer ${token}"`}</Code></div>
      <div className="flex justify-end"><Button type="submit" variant={copied ? "ink" : "outline"}>{w.done}</Button></div>
    </form>
  );
}

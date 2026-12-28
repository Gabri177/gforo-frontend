"use client";

import { Award, Ban, Ellipsis, IdCard, KeyRound, LogOut, Mic, MicOff, RotateCcw, Search, UserRoundX } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { DropdownMenu } from "radix-ui";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { BrickIcon } from "@/components/brick/brick-icon";
import { iconButtonStyles, menuItemStyles, menuStyles } from "@/components/shell/styles";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field, Input } from "@/components/ui/field";
import { ResultDrop } from "@/components/ui/liquid";
import { Modal } from "@/components/ui/modal";
import { MuteDialog } from "@/components/user/mute";
import { useActionError } from "@/components/use-action-error";
import { useDone } from "@/components/use-done";
import { useSubmit } from "@/components/use-submit";
import { closeUser, setUserActive, setUserPassword, setUserRole, signOutUser, unmuteUser } from "@/lib/actions/admin";
import type { ActionResult } from "@/lib/actions/run";
import { getTitlesOf } from "@/lib/actions/titles";
import { MEMBER_ROLE } from "@/lib/admin";
import { attempt } from "@/lib/attempt";
import type { BadgeArt } from "@/lib/badges";
import { useDictionary } from "@/lib/i18n/client";
import { copyText } from "@/lib/share";
import { cn, SEARCH_MAX } from "@/lib/utils";
import { GrantForm } from "../bricks/grant-form";
import { GiveButton } from "../titles/title-forms";

type Person = { id: number; name: string; active: boolean; muted: boolean; roles: string[]; boardIds: number[] };
type Named = { id: number; name: string };
type AwardTitle = Named & BadgeArt;
type RoleChoice = { id: number; name: string; label: string; note: string; needsBoards: boolean };
type Rights = { role: boolean; bricks: boolean; titles: boolean; disable: boolean; restore: boolean; signOut: boolean; mute: boolean; password: boolean; close: boolean };

export function UserSearch({ query }: { query: string }) {
  const t = useDictionary();
  return (
    <Form action="/admin/users" role="search" className="relative">
      <Search className="pointer-events-none absolute top-1/2 z-1 left-4 size-[18px] -translate-y-1/2 text-muted" aria-hidden />
      <Input name="q" type="search" defaultValue={query} maxLength={SEARCH_MAX} aria-label={t.admin.findUser} placeholder={t.admin.findUser} autoComplete="off" enterKeyHint="search" inputClassName="pl-11" />
    </Form>
  );
}

export function UserActions({ person, rights, choices, boards, awards }: { person: Person; rights: Rights; choices: RoleChoice[]; boards: Named[]; /** 能发给人的称号 */ awards: AwardTitle[] }) {
  const t = useDictionary();
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const [open, setOpen] = useState<"role" | "bricks" | "titles" | "password" | "mute" | "disable" | "close" | null>(null);
  const close = () => setOpen(null);
  const act = (call: Promise<ActionResult>, done: string) => run(async () => {
    const result = await attempt(call);
    close();
    if (!result.ok) return showError(result);
    toast.success(done);
  });
  const icon = "size-[18px] text-muted";
  if (!(person.active ? rights.bricks || rights.titles || rights.role || rights.password || rights.signOut || rights.mute || rights.disable || rights.close : rights.restore)) return null;
  return (
    <>
      <DropdownMenu.Root modal={false}>
        <DropdownMenu.Trigger disabled={pending} aria-label={`${t.admin.more}: ${person.name}`} className={iconButtonStyles}><Ellipsis className="size-5" aria-hidden /></DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content align="end" sideOffset={4} collisionPadding={12} className={menuStyles}>
            {rights.bricks && person.active && <DropdownMenu.Item className={menuItemStyles} onSelect={() => setOpen("bricks")}><BrickIcon className={icon} />{t.admin.grant}</DropdownMenu.Item>}
            {rights.titles && person.active && <DropdownMenu.Item className={menuItemStyles} onSelect={() => setOpen("titles")}><Award className={icon} aria-hidden />{t.titleAdmin.giveTo}</DropdownMenu.Item>}
            {rights.role && person.active && <DropdownMenu.Item className={menuItemStyles} onSelect={() => setOpen("role")}><IdCard className={icon} aria-hidden />{t.admin.changeRole}</DropdownMenu.Item>}
            {rights.password && person.active && <DropdownMenu.Item className={menuItemStyles} onSelect={() => setOpen("password")}><KeyRound className={icon} aria-hidden />{t.admin.setPassword}</DropdownMenu.Item>}
            {rights.signOut && person.active && <DropdownMenu.Item className={menuItemStyles} onSelect={() => act(signOutUser(person.id), t.admin.signedOut)}><LogOut className={icon} aria-hidden />{t.admin.signOut}</DropdownMenu.Item>}
            {rights.mute && person.active && person.muted && <DropdownMenu.Item className={menuItemStyles} onSelect={() => act(unmuteUser(person.id), t.admin.unmuted)}><Mic className={icon} aria-hidden />{t.admin.unmute}</DropdownMenu.Item>}
            {rights.mute && person.active && <DropdownMenu.Item className={menuItemStyles} onSelect={() => setOpen("mute")}><MicOff className={icon} aria-hidden />{person.muted ? t.admin.muteAgain : t.admin.mute}</DropdownMenu.Item>}
            {rights.disable && person.active && <DropdownMenu.Item className={cn(menuItemStyles, "text-danger")} onSelect={() => setOpen("disable")}><Ban className="size-[18px]" aria-hidden />{t.admin.disable}</DropdownMenu.Item>}
            {rights.close && person.active && <DropdownMenu.Item className={cn(menuItemStyles, "text-danger")} onSelect={() => setOpen("close")}><UserRoundX className="size-[18px]" aria-hidden />{t.admin.close}</DropdownMenu.Item>}
            {rights.restore && !person.active && <DropdownMenu.Item className={menuItemStyles} onSelect={() => act(setUserActive(person.id, true), t.admin.enabledToast)}><RotateCcw className={icon} aria-hidden />{t.admin.enable}</DropdownMenu.Item>}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      <Modal open={open === "role"} onOpenChange={(next) => !next && close()} title={`${t.admin.changeRole}: ${person.name}`} icon={IdCard} tone={5} className="max-w-md"><RoleForm person={person} boards={boards} choices={choices} onDone={close} /></Modal>
      <Modal open={open === "password"} onOpenChange={(next) => !next && close()} title={t.admin.passwordFor(person.name)} icon={KeyRound} tone={4} className="max-w-md"><PasswordForm person={person} onDone={close} /></Modal>
      <Modal open={open === "bricks"} onOpenChange={(next) => !next && close()} title={t.bricks.tipTo(person.name)} icon={BrickIcon} className="max-w-md"><GrantForm userId={person.id} onDone={close} /></Modal>
      <Modal open={open === "titles"} onOpenChange={(next) => !next && close()} title={t.titleAdmin.titlesOf(person.name)} icon={Award} tone={2} className="max-w-md"><PersonTitles person={person} awards={awards} /></Modal>
      <MuteDialog person={person} open={open === "mute"} onOpenChange={(next) => !next && close()} />
      <ConfirmDialog open={open === "disable"} onOpenChange={(next) => !next && close()} pending={pending} onConfirm={() => act(setUserActive(person.id, false), t.admin.disabledToast)} icon={Ban} title={t.admin.disableTitle(person.name)} body={t.admin.disableBody} action={t.admin.disable} />
      <ConfirmDialog open={open === "close"} onOpenChange={(next) => !next && close()} pending={pending} onConfirm={() => act(closeUser(person.id), t.admin.closedToast)} icon={UserRoundX} title={t.admin.closeTitle(person.name)} body={t.admin.closeBody} action={t.admin.close} />
    </>
  );
}

/** 一个人的称号：没有的点一下就发，有的可以收回。 */
function PersonTitles({ person, awards }: { person: Person; awards: AwardTitle[] }) {
  const t = useDictionary();
  const [result, setResult] = useState<{ owned: number[] } | "failed" | null>(null);
  const [query, setQuery] = useState("");
  const { id } = person;
  useEffect(() => {
    let current = true;
    void attempt(getTitlesOf(id)).then((answer) => { if (current) setResult(answer.ok ? { owned: answer.data.map((title) => title.id) } : "failed"); });
    return () => { current = false; };
  }, [id]);
  if (!awards.length) return <p className="py-4 text-muted">{t.titleAdmin.noAwards} <Link href="/admin/titles" className="font-semibold text-link hover:underline">{t.titleAdmin.add}</Link></p>;
  if (result === "failed") return <p role="alert" className="py-4 text-muted">{t.errors.body}</p>;
  if (!result) return <div className="h-40 loading rounded-pond bg-raised" />;
  const shown = awards.filter(({ name }) => name.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <>
      {awards.length > 10 && <Input type="search" value={query} onChange={(event) => setQuery(event.target.value)} aria-label={t.titleAdmin.findTitle} placeholder={t.titleAdmin.findTitle} className="mb-2 h-11" />}
      <ul className="ripple-list">
        {shown.map((award) => (
          <li key={award.id} className="badge-host flex items-center gap-3 py-2">
            <Badge art={award} level={false} className="size-9" /><span className="min-w-0 flex-1 truncate font-medium" title={award.name}>{award.name}</span>
            <GiveButton userId={id} titleId={award.id} name={person.name} label={award.name} owned={result.owned.includes(award.id)}
              onChange={(owned) => setResult((before) => (before === null || before === "failed" ? before : { owned: owned ? [...before.owned, award.id] : before.owned.filter((other) => other !== award.id) }))} />
          </li>
        ))}
      </ul>
      {!shown.length && <p role="status" className="py-4 text-center text-muted wrap-anywhere">{t.titleAdmin.noMatch(query.trim())}</p>}
    </>
  );
}

/** 只列出级别比自己低的，管理员不能再任命管理员。 */
function RoleForm({ person, boards, choices, onDone }: { person: Person; boards: Named[]; choices: RoleChoice[]; onDone: () => void }) {
  const t = useDictionary();
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const [roleId, setRoleId] = useState(() => (choices.findLast(({ name }) => person.roles.includes(name)) ?? choices.find(({ name }) => name === MEMBER_ROLE))?.id);
  const [picked, setPicked] = useState(person.boardIds);
  const [query, setQuery] = useState("");
  const role = choices.find(({ id }) => id === roleId);
  const shown = boards.filter(({ name }) => name.toLowerCase().includes(query.trim().toLowerCase()));
  const missing = !role || (role.needsBoards && !picked.length);
  const save = () => run(async () => {
    if (!role) return;
    const result = await attempt(setUserRole({ userId: person.id, roleId: role.id, boardIds: role.needsBoards ? picked : [] }));
    if (!result.ok) return showError(result);
    toast.success(t.admin.roleSaved);
    onDone();
  });
  return (
    <form onSubmit={(event) => { event.preventDefault(); if (!missing) save(); }} className="space-y-4">
      <div role="radiogroup" aria-label={t.admin.changeRole} className="space-y-2">
        {choices.map(({ id, label, note }) => (
          <label key={id} className="flex cursor-pointer items-center gap-3 rounded-stream rim px-5 py-3 hover:[--rim:var(--ink)] has-checked:[--rim-w:2.2px] has-checked:[--rim:var(--ink)] has-focus-visible:outline-2">
            <input type="radio" name="role" checked={roleId === id} onChange={() => setRoleId(id)} />
            <span className="min-w-0 leading-snug"><span className="block font-semibold wrap-anywhere">{label}</span>{note && <span className="block text-sm text-muted wrap-anywhere">{note}</span>}</span>
          </label>
        ))}
      </div>
      {role?.needsBoards && (
        <fieldset>
          <legend className="mb-2 flex w-full justify-between text-sm font-semibold">{t.admin.pickBoards}<span className="font-normal text-muted">{picked.length ? t.admin.boardsPicked(picked.length) : t.admin.needBoard}</span></legend>
          {boards.length > 10 && <Input type="search" value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} aria-label={t.admin.findBoard} placeholder={t.admin.findBoard} className="mb-2 h-11" />}
          <ul className="max-h-56 overflow-y-auto rounded-pond bg-raised p-2">
            {shown.map(({ id, name }) => (
              <li key={id}><label className="flex cursor-pointer items-center gap-3 rounded-stream px-3.5 py-2 hover:bg-surface"><input type="checkbox" checked={picked.includes(id)} onChange={(event) => setPicked(event.target.checked ? [...picked, id] : picked.filter((other) => other !== id))} /><span className="truncate">{name}</span></label></li>
            ))}
          </ul>
        </fieldset>
      )}
      <div className="flex justify-end"><Button type="submit" variant="signal" pending={pending} disabled={missing}>{t.settings.save}</Button></div>
    </form>
  );
}

/** 不放容易看错的 0O1lI。 */
const LETTERS = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newPassword = () => Array.from(crypto.getRandomValues(new Uint32Array(12)), (n) => LETTERS[n % LETTERS.length]).join("");

/** 对方收不到找回密码的邮件时用。密码已经想好了，点一下就行。 */
function PasswordForm({ person, onDone }: { person: Person; onDone: () => void }) {
  const t = useDictionary();
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const [password, setPassword] = useState(newPassword);
  const [saved, setSaved] = useState(false);
  const [copied, flash] = useDone();
  const valid = password.length >= 6 && password.length <= 20;
  const copy = async () => { if (await copyText(password)) flash(); else toast.error(t.thread.copyFailed); };
  const save = () => run(async () => {
    const result = await attempt(setUserPassword(person.id, password));
    if (!result.ok) return showError(result);
    setSaved(true);
  });
  if (saved) return (
    <div className="space-y-4">
      <p role="status" className="flex items-center gap-2.5 font-semibold"><ResultDrop className="size-7" />{t.admin.passwordSet(person.name)}</p>
      <p className="rounded-pond bg-raised px-5 py-3 text-center font-mono text-xl tracking-wide wrap-anywhere select-all">{password}</p>
      <p className="text-sm text-muted">{t.admin.passwordOnce}</p>
      <div className="flex justify-end gap-2"><Button onClick={onDone}>{t.nav.close}</Button><Button variant="signal" done={copied} onClick={() => void copy()}>{copied ? t.admin.copied : t.admin.copy}</Button></div>
    </div>
  );
  return (
    <form onSubmit={(event) => { event.preventDefault(); if (valid) save(); }} className="space-y-4">
      <p className="text-muted">{t.admin.passwordIntro}</p>
      <Field id="new-password" label={t.settings.newPassword} error={valid ? undefined : t.validation.length(6, 20)}>
        <div className="flex gap-2"><Input id="new-password" value={password} onChange={(event) => setPassword(event.target.value)} maxLength={20} autoComplete="off" spellCheck={false} aria-invalid={!valid} inputClassName="font-mono" /><Button className="h-12" onClick={() => setPassword(newPassword())}>{t.admin.another}</Button></div>
      </Field>
      <div className="flex justify-end"><Button type="submit" variant="signal" pending={pending} disabled={!valid}>{t.admin.setPassword}</Button></div>
    </form>
  );
}

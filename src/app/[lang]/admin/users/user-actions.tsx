"use client";

import { Award, Ban, Ellipsis, LogOut, RotateCcw, Search, ShieldCheck } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { DropdownMenu } from "radix-ui";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { BrickIcon } from "@/components/brick/brick-icon";
import { menuItemStyles, menuStyles } from "@/components/shell/account-menu";
import { iconButtonStyles } from "@/components/shell/styles";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useActionError } from "@/components/use-action-error";
import { useSubmit } from "@/components/use-submit";
import { setUserActive, setUserRole, signOutUser } from "@/lib/actions/admin";
import type { ActionResult } from "@/lib/actions/run";
import { getTitlesOf } from "@/lib/actions/titles";
import { ROLE_NAMES, type RoleKey } from "@/lib/admin";
import { attempt } from "@/lib/attempt";
import type { BadgeArt } from "@/lib/badges";
import { useDictionary } from "@/lib/i18n/client";
import { cn, SEARCH_MAX } from "@/lib/utils";
import { GrantForm } from "../bricks/grant-form";
import { GiveButton } from "../titles/title-forms";

type Person = { id: number; name: string; active: boolean; roles: string[]; boardIds: number[] };
type Named = { id: number; name: string };
type AwardTitle = Named & BadgeArt;
type Rights = { role: boolean; bricks: boolean; titles: boolean; disable: boolean; signOut: boolean; appointAdmin: boolean };

export function UserSearch({ query }: { query: string }) {
  const t = useDictionary();
  return (
    <Form action="/admin/users" role="search" className="relative">
      <Search className="pointer-events-none absolute top-1/2 z-1 left-4 size-[18px] -translate-y-1/2 text-muted" aria-hidden />
      <Input name="q" type="search" defaultValue={query} maxLength={SEARCH_MAX} aria-label={t.admin.findUser} placeholder={t.admin.findUser} autoComplete="off" enterKeyHint="search" inputClassName="pl-11" />
    </Form>
  );
}

export function UserActions({ person, rights, boards, awards }: { person: Person; rights: Rights; boards: Named[]; /** 能发给人的称号 */ awards: AwardTitle[] }) {
  const t = useDictionary();
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const [open, setOpen] = useState<"role" | "bricks" | "titles" | "disable" | null>(null);
  const close = () => setOpen(null);
  const act = (call: Promise<ActionResult>, done: string) => run(async () => {
    const result = await attempt(call);
    close();
    if (!result.ok) return showError(result);
    toast.success(done);
  });
  const icon = "size-[18px] text-muted";
  return (
    <>
      <DropdownMenu.Root modal={false}>
        <DropdownMenu.Trigger disabled={pending} aria-label={`${t.admin.more}: ${person.name}`} className={iconButtonStyles}><Ellipsis className="size-5" aria-hidden /></DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content align="end" sideOffset={4} collisionPadding={12} className={menuStyles}>
            {rights.bricks && person.active && <DropdownMenu.Item className={menuItemStyles} onSelect={() => setOpen("bricks")}><BrickIcon className={icon} />{t.admin.grant}</DropdownMenu.Item>}
            {rights.titles && person.active && <DropdownMenu.Item className={menuItemStyles} onSelect={() => setOpen("titles")}><Award className={icon} aria-hidden />{t.titleAdmin.giveTo}</DropdownMenu.Item>}
            {rights.role && <DropdownMenu.Item className={menuItemStyles} onSelect={() => setOpen("role")}><ShieldCheck className={icon} aria-hidden />{t.admin.changeRole}</DropdownMenu.Item>}
            {rights.signOut && person.active && <DropdownMenu.Item className={menuItemStyles} onSelect={() => act(signOutUser(person.id), t.admin.signedOut)}><LogOut className={icon} aria-hidden />{t.admin.signOut}</DropdownMenu.Item>}
            {rights.disable && (person.active
              ? <DropdownMenu.Item className={cn(menuItemStyles, "text-danger")} onSelect={() => setOpen("disable")}><Ban className="size-[18px]" aria-hidden />{t.admin.disable}</DropdownMenu.Item>
              : <DropdownMenu.Item className={menuItemStyles} onSelect={() => act(setUserActive(person.id, true), t.admin.enabledToast)}><RotateCcw className={icon} aria-hidden />{t.admin.enable}</DropdownMenu.Item>)}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      <Modal open={open === "role"} onOpenChange={(next) => !next && close()} title={`${t.admin.changeRole}: ${person.name}`} className="max-w-md"><RoleForm person={person} boards={boards} appointAdmin={rights.appointAdmin} onDone={close} /></Modal>
      <Modal open={open === "bricks"} onOpenChange={(next) => !next && close()} title={t.bricks.tipTo(person.name)} className="max-w-md"><GrantForm userId={person.id} onDone={close} /></Modal>
      <Modal open={open === "titles"} onOpenChange={(next) => !next && close()} title={t.titleAdmin.titlesOf(person.name)} className="max-w-md"><PersonTitles person={person} awards={awards} /></Modal>
      <ConfirmDialog open={open === "disable"} onOpenChange={(next) => !next && close()} pending={pending} onConfirm={() => act(setUserActive(person.id, false), t.admin.disabledToast)} title={t.admin.disableTitle(person.name)} body={t.admin.disableBody} action={t.admin.disable} />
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

const LABELS = { user: "ROLE_USER", moderator: "ROLE_BOARD", admin: "ROLE_ADMIN" } as const;

function RoleForm({ person, boards, appointAdmin, onDone }: { person: Person; boards: Named[]; appointAdmin: boolean; onDone: () => void }) {
  const t = useDictionary();
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const [role, setRole] = useState<RoleKey>(() => person.roles.map((name) => ROLE_NAMES[name as keyof typeof ROLE_NAMES]).filter(Boolean).at(-1) ?? "user");
  const [picked, setPicked] = useState(person.boardIds);
  const [query, setQuery] = useState("");
  const choices: RoleKey[] = appointAdmin ? ["user", "moderator", "admin"] : ["user", "moderator"];
  const shown = boards.filter(({ name }) => name.toLowerCase().includes(query.trim().toLowerCase()));
  const missing = role === "moderator" && !picked.length;
  const save = () => run(async () => {
    const result = await attempt(setUserRole({ userId: person.id, role, boardIds: picked }));
    if (!result.ok) return showError(result);
    toast.success(t.admin.roleSaved);
    onDone();
  });
  return (
    <form onSubmit={(event) => { event.preventDefault(); if (!missing) save(); }} className="space-y-4">
      <div role="radiogroup" aria-label={t.admin.changeRole} className="space-y-2">
        {choices.map((key) => (
          <label key={key} className="flex cursor-pointer items-center gap-3 rounded-stream rim px-5 py-3 hover:[--rim:var(--ink)] has-checked:[--rim-w:2.2px] has-checked:[--rim:var(--ink)] has-focus-visible:outline-2">
            <input type="radio" name="role" checked={role === key} onChange={() => setRole(key)} className="size-4.5 shrink-0 accent-(--ink)" />
            <span className="leading-snug"><span className="block font-semibold">{t.admin.role[LABELS[key]]}</span><span className="text-sm text-muted">{t.admin.roleHint[key]}</span></span>
          </label>
        ))}
      </div>
      {role === "moderator" && (
        <fieldset>
          <legend className="mb-2 flex w-full justify-between text-sm font-semibold">{t.admin.pickBoards}<span className="font-normal text-muted">{picked.length ? t.admin.boardsPicked(picked.length) : t.admin.needBoard}</span></legend>
          {boards.length > 10 && <Input type="search" value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} aria-label={t.admin.findBoard} placeholder={t.admin.findBoard} className="mb-2 h-11" />}
          <ul className="max-h-56 overflow-y-auto rounded-pond bg-raised p-2">
            {shown.map(({ id, name }) => (
              <li key={id}><label className="flex cursor-pointer items-center gap-3 rounded-stream px-3.5 py-2 hover:bg-surface"><input type="checkbox" checked={picked.includes(id)} onChange={(event) => setPicked(event.target.checked ? [...picked, id] : picked.filter((other) => other !== id))} className="size-4.5 shrink-0 accent-(--ink)" /><span className="truncate">{name}</span></label></li>
            ))}
          </ul>
        </fieldset>
      )}
      <div className="flex justify-end"><Button type="submit" variant="signal" pending={pending} disabled={missing}>{t.settings.save}</Button></div>
    </form>
  );
}

"use client";

import { LockKeyhole, MessageCircle, Settings2, ShieldAlert, Signpost } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Choose } from "@/components/ui/choose";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field, Input } from "@/components/ui/field";
import { Heading } from "@/components/ui/heading";
import { Mark, type Icon } from "@/components/ui/mark";
import { useActionError } from "@/components/use-action-error";
import { useLeaveWarning } from "@/components/use-leave-warning";
import { useSubmit } from "@/components/use-submit";
import { ABILITIES, abilitiesIn, ABILITY_GROUPS, codesAfter, type Ability, type AbilityGroup } from "@/lib/abilities";
import { deleteRole, saveRole } from "@/lib/actions/admin";
import { ROLE_LIMITS as MAX } from "@/lib/admin";
import { attempt } from "@/lib/attempt";
import { useDictionary } from "@/lib/i18n/client";
import { errorText } from "@/lib/i18n/dictionaries";
import { cn, hasText } from "@/lib/utils";
import { ABILITY_ICONS } from "./ability-icons";

type EditedRole = { id: number; name: string; description: string; builtIn: boolean; people: number; codes: string[] };
type Template = { id: number; label: string; codes: string[]; base: boolean };
type Props = { role: EditedRole | null; /** 自己能分给别人的权限 */ grantable: { id: number; code: string }[]; templates: Template[]; canEdit: boolean; canDelete: boolean };

const NAME_TAKEN = 40051;
const GROUPS: Record<AbilityGroup, { icon: Icon; tone: number }> = { daily: { icon: MessageCircle, tone: 5 }, board: { icon: Signpost, tone: 2 }, site: { icon: Settings2, tone: 8 } };

const same = (a: Set<Ability>, b: Set<Ability>) => a.size === b.size && [...a].every((key) => b.has(key));

/** 新建或修改一种身份：起名字，勾选能做什么。级别由勾了什么决定，不用人去懂。 */
export function RoleEditor({ role, grantable, templates, canEdit, canDelete }: Props) {
  const t = useDictionary();
  const router = useRouter();
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const ids = new Map(grantable.map(({ code, id }) => [code, id]));
  // 自己不能分的权限，不拿出来让人勾
  const offered = ABILITIES.filter(({ codes }) => codes.every((code) => ids.has(code)));
  const pick = (codes: string[]) => { const able = new Set(abilitiesIn(codes)); return new Set<Ability>(offered.filter(({ key }) => able.has(key)).map(({ key }) => key)); };
  const [from, setFrom] = useState(() => templates.find(({ base }) => base) ?? templates[0]);
  const [saved] = useState(() => pick(role?.codes ?? from?.codes ?? []));
  const [chosen, setChosen] = useState(saved);
  const [name, setName] = useState(role?.name ?? "");
  const [description, setDescription] = useState(role?.description ?? "");
  const [nameError, setNameError] = useState("");
  const [removing, setRemoving] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const dirty = !same(saved, chosen) || name !== (role?.name ?? "") || description !== (role?.description ?? "");
  useLeaveWarning(dirty && !pending && !leaving);
  const powerful = offered.some(({ key, group }) => group === "site" && chosen.has(key));

  const toggle = (keys: Ability[], on: boolean) => setChosen((before) => {
    const next = new Set(before);
    for (const key of keys) if (on) next.add(key); else next.delete(key);
    return next;
  });
  const done = (text: string) => { setLeaving(true); toast.success(text); router.replace("/admin/roles"); };
  const save = (event: FormEvent) => {
    event.preventDefault();
    const wanted = name.trim();
    if (!role?.builtIn && (!hasText(wanted) || wanted.length > MAX.name)) {
      setNameError(hasText(wanted) ? t.validation.max(MAX.name) : t.validation.required);
      return document.getElementById("role-name")?.focus();
    }
    run(async () => {
      const permissionIds = codesAfter(role?.codes ?? [], chosen).flatMap((code) => ids.get(code) ?? []);
      const result = await attempt(saveRole({ id: role?.id ?? null, name: wanted, description: description.trim(), permissionIds }));
      if (result.ok) return done(role ? t.roles.saved : t.roles.added(wanted));
      if (result.code !== NAME_TAKEN) return showError(result);
      setNameError(errorText(t, result.code));
      document.getElementById("role-name")?.focus();
    });
  };
  const remove = () => run(async () => {
    if (!role) return;
    const result = await attempt(deleteRole(role.id));
    setRemoving(false);
    if (!result.ok) return showError(result);
    done(t.roles.deleted);
  });

  return (
    <form onSubmit={save} noValidate className="space-y-4">
      {!canEdit && <p className="flex items-center gap-2.5 px-1 text-muted"><LockKeyhole className="size-4.5 shrink-0" aria-hidden />{t.roles.locked}</p>}
      {!role?.builtIn && (
        <section className="panel grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
          <Field id="role-name" label={t.roles.name} error={nameError}>
            <Input id="role-name" value={name} onChange={(event) => { setName(event.target.value); setNameError(""); }} maxLength={MAX.name} placeholder={t.roles.nameExample} autoComplete="off" readOnly={!canEdit} autoFocus={!role} aria-invalid={!!nameError} aria-describedby={nameError ? "role-name-error" : undefined} />
          </Field>
          <Field id="role-description" label={t.roles.description}>
            <Input id="role-description" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={MAX.description} placeholder={t.roles.descriptionExample} autoComplete="off" readOnly={!canEdit} />
          </Field>
          {!role && from && (
            <Field id="role-from" label={t.roles.startFrom} hint={t.roles.startFromHint} className="sm:col-span-2">
              <Choose id="role-from" value={String(from.id)} options={templates.map(({ id, label }) => ({ value: String(id), label }))} className="sm:max-w-xs"
                onChange={(value) => { const next = templates.find(({ id }) => String(id) === value); if (next) { setFrom(next); setChosen(pick(next.codes)); } }} />
            </Field>
          )}
        </section>
      )}
      {ABILITY_GROUPS.map((group) => {
        const items = offered.filter((ability) => ability.group === group);
        if (!items.length) return null;
        const keys = items.map(({ key }) => key);
        const on = keys.filter((key) => chosen.has(key)).length;
        const [title, note] = t.roles.group[group];
        return (
          <fieldset key={group} disabled={!canEdit} className="panel p-5 sm:p-6">
            <legend className="sr-only">{title}</legend>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
              <Heading icon={GROUPS[group].icon} tone={GROUPS[group].tone}>{title}</Heading>
              {canEdit && <Button size="sm" variant="ghost" onClick={() => toggle(keys, on < keys.length)}>{on < keys.length ? t.roles.pickAll : t.roles.pickNone}</Button>}
            </div>
            <p className="mt-1 mb-3 text-sm text-muted">{note}</p>
            <ul className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-[repeat(2,minmax(0,1fr))]">
              {items.map(({ key }) => {
                const [label, detail] = t.roles.ability[key];
                return (
                  <li key={key}>
                    <label className="flex h-full cursor-pointer items-center gap-3 rounded-stream rim px-4 py-3 transition-opacity hover:[--rim:var(--ink)] has-checked:[--rim-w:2.2px] has-checked:[--rim:var(--ink)] has-disabled:cursor-default has-focus-visible:outline-2">
                      <Mark icon={ABILITY_ICONS[key]} tone={GROUPS[group].tone} className={cn("size-9 transition", !chosen.has(key) && "opacity-60 grayscale")} />
                      <span className="min-w-0 flex-1 leading-snug"><span className="block font-semibold">{label}</span>{detail && <span className="block text-sm text-muted">{detail}</span>}</span>
                      <input type="checkbox" checked={chosen.has(key)} onChange={(event) => toggle([key], event.target.checked)} />
                    </label>
                  </li>
                );
              })}
            </ul>
          </fieldset>
        );
      })}
      {powerful && !role?.builtIn && <p className="flex items-start gap-2.5 px-1 text-sm text-muted"><ShieldAlert className="mt-0.5 size-4.5 shrink-0" aria-hidden />{t.roles.powerful}</p>}
      {(canEdit || canDelete) && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {canDelete && <Button variant="ghost" className="mr-auto text-danger hover:text-danger" onClick={() => setRemoving(true)}>{t.roles.delete}</Button>}
          {canEdit && <Button type="submit" variant="signal" size="lg" pending={pending && !removing} disabled={!!role && !dirty}>{role ? t.settings.save : t.roles.add}</Button>}
        </div>
      )}
      {role && <ConfirmDialog open={removing} onOpenChange={setRemoving} pending={pending} onConfirm={remove} title={t.roles.deleteTitle(role.name)} body={role.people ? t.roles.deleteBody(role.people) : t.roles.deleteEmpty} action={t.roles.delete} />}
    </form>
  );
}

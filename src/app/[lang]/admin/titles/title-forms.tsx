"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Award, ChevronRight, Paperclip, Plus, Search, SearchX, Trash2 } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { iconButtonStyles } from "@/components/shell/styles";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field, Input } from "@/components/ui/field";
import { ImageUpload } from "@/components/ui/image-upload";
import { Modal } from "@/components/ui/modal";
import { useActionError } from "@/components/use-action-error";
import { useSubmit } from "@/components/use-submit";
import { deleteTitle, giveTitle, saveTitle } from "@/lib/actions/titles";
import { attempt } from "@/lib/attempt";
import { AWARD_BADGES, EFFECTS, LEVEL_BADGES, naturalEffect, spareBadge } from "@/lib/badges";
import { useDictionary, useLang } from "@/lib/i18n/client";
import { AUTO_KINDS, badgeWords, isAuto } from "@/lib/i18n/features/badges";
import { sizeWords } from "@/lib/i18n/features/uploads";
import { errorText } from "@/lib/i18n/dictionaries";
import { isLevel, TITLE_LIMITS as MAX, type ManagedTitle } from "@/lib/titles";
import { cn, hasText, SEARCH_MAX } from "@/lib/utils";
import { Empty } from "@/components/ui/empty";

const FILTER_FROM = 10;

export function TitleList({ titles }: { titles: ManagedTitle[] }) {
  const t = useDictionary();
  const lang = useLang();
  const w = badgeWords[lang];
  const [query, setQuery] = useState("");
  const wanted = query.trim().toLowerCase();
  const shown = titles.filter(({ name }) => name.toLowerCase().includes(wanted));
  if (!titles.length) return <Empty pet="happy" icon={Award} tone={2}>{t.titleAdmin.noAwards}</Empty>;
  return (
    <>
      {titles.length > FILTER_FROM && (
        <label className="relative mb-3 block">
          <span className="sr-only">{t.titleAdmin.findTitle}</span>
          <Search className="pointer-events-none absolute inset-y-0 left-4 z-1 my-auto size-[18px] text-muted" aria-hidden />
          <Input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.titleAdmin.findTitle} autoComplete="off" inputClassName="pl-11" />
        </label>
      )}
      {shown.length ? (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
          {shown.map((title) => (
            <li key={title.id} className="panel badge-host flex items-center gap-3.5 p-4">
              <Badge art={title} level={isLevel(title)} className="size-12" />
              <div className="min-w-0 flex-1 leading-snug">
                <h2 className="truncate font-semibold"><Link href={`/admin/titles/${title.id}`} title={title.name} className="cover after:absolute after:inset-0">{title.name}</Link></h2>
                <p className="truncate text-sm text-muted">{[isAuto(title.conditionType) && w.kinds[title.conditionType].need(String(title.conditionValue)), isLevel(title) && t.titles.needs((title.conditionValue ?? 0).toLocaleString("en-US")), !isAuto(title.conditionType) && title.description].filter(Boolean).join(" · ")}</p>
                {sizeWords(title, lang) && <p className="mt-0.5 flex items-start gap-1 text-[13px] text-muted tabular-nums"><Paperclip className="mt-0.5 size-3.5 shrink-0" aria-hidden /><span className="min-w-0 wrap-anywhere">{sizeWords(title, lang)}</span></p>}
              </div>
              <span className="shrink-0 text-sm text-muted tabular-nums">{t.titleAdmin.people(title.holders)}</span>
              <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
            </li>
          ))}
        </ul>
      ) : <Empty pet="looking" icon={SearchX} tone={7}>{t.titleAdmin.noMatch(query.trim())}</Empty>}
    </>
  );
}

/** 新建。奖励建好后直接去发给人。 */
export function AddTitle({ level, used }: { level: boolean; /** 别的称号已经在用的图案 */ used: (string | null)[] }) {
  const t = useDictionary();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const done = (id: number | null, isLevel: boolean) => {
    setOpen(false);
    if (isLevel) router.push("/admin/titles?tab=levels");
    else if (id) router.push(`/admin/titles/${id}`);
  };
  return (
    <>
      <Button variant="signal" onClick={() => setOpen(true)}><Plus className="size-4" strokeWidth={3} aria-hidden />{t.titleAdmin.add}</Button>
      <Modal open={open} onOpenChange={setOpen} title={t.titleAdmin.add} icon={Award} tone={2}><TitleForm title={null} asLevel={level} used={used} onCancel={() => setOpen(false)} onDone={done} /></Modal>
    </>
  );
}

export function TitleActions({ title, canEdit, canDelete }: { title: ManagedTitle; canEdit: boolean; canDelete: boolean }) {
  const t = useDictionary();
  const router = useRouter();
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const [open, setOpen] = useState<"edit" | "delete" | null>(null);
  const close = () => setOpen(null);
  const remove = () => run(async () => {
    const result = await attempt(deleteTitle(title.id));
    close();
    if (!result.ok) return showError(result);
    toast.success(t.titleAdmin.removed);
    router.replace(isLevel(title) ? "/admin/titles?tab=levels" : "/admin/titles");
  });
  return (
    <div className="mb-5 flex items-center gap-1">
      {canEdit && <Button onClick={() => setOpen("edit")}>{t.settings.change}</Button>}
      {canDelete && <button type="button" aria-label={t.titleAdmin.remove} title={t.titleAdmin.remove} onClick={() => setOpen("delete")} className={cn(iconButtonStyles, "hover:text-danger")}><Trash2 className="size-[18px]" aria-hidden /></button>}
      <Modal open={open === "edit"} onOpenChange={(next) => !next && close()} title={t.titleAdmin.edit} icon={Award} tone={2}><TitleForm title={title} onCancel={close} onDone={close} /></Modal>
      <ConfirmDialog open={open === "delete"} onOpenChange={(next) => !next && close()} pending={pending} onConfirm={remove} title={t.titleAdmin.removeTitle(title.name)} body={t.titleAdmin.removeBody(title.holders)} action={t.thread.delete} />
    </div>
  );
}

function TitleForm({ title, asLevel = false, used = [], onCancel, onDone }: { title: ManagedTitle | null; /** 新建时先选好哪一种 */ asLevel?: boolean; used?: (string | null)[]; onCancel: () => void; onDone: (id: number | null, level: boolean) => void }) {
  const t = useDictionary();
  const w = badgeWords[useLang()];
  const showError = useActionError();
  const [pending, run] = useSubmit();
  // 最低一级是刚注册的人用的，要求一直是 0
  const lowest = title !== null && isLevel(title) && !title.conditionValue;
  // 已经建好的自动徽章，条件不能换，数目能改
  const fixed = title !== null && isAuto(title.conditionType) ? title.conditionType : null;
  const schema = useMemo(() => {
    const range = t.titleAdmin.expRange(MAX.exp.toLocaleString("en-US"));
    return z.object({
      name: z.string().trim().refine(hasText, t.validation.required).max(MAX.name, t.validation.max(MAX.name)),
      description: z.string().trim().max(MAX.description, t.validation.max(MAX.description)),
      level: z.enum(["no", "yes", ...AUTO_KINDS]),
      exp: z.string().trim(),
      icon: z.string(),
      effect: z.enum(["", ...EFFECTS]),
    }).refine(({ level, exp }) => (level === "no" && !fixed) || lowest || (/^\d{1,7}$/.test(exp) && Number(exp) >= 1 && Number(exp) <= MAX.exp), { path: ["exp"], message: range });
  }, [t, lowest, fixed]);
  const { register, control, handleSubmit, setError, setValue, formState: { errors, isDirty } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: title?.name ?? "", description: title?.description ?? "", level: fixed ?? ((title ? isLevel(title) : asLevel) ? "yes" as const : "no" as const), exp: String(title?.conditionValue || ""), icon: title?.iconUrl ?? "", effect: EFFECTS.find((effect) => effect === title?.effect) ?? "" as const },
  });
  const [kind, icon, effect] = useWatch({ control, name: ["level", "icon", "effect"] });
  const level = kind === "yes";
  const auto = kind === "yes" || kind === "no" ? null : kind;
  // 没挑过图案时，先给一个还没人用的
  const iconUrl = icon || (!title && (level ? LEVEL_BADGES : AWARD_BADGES).find((url) => !used.includes(url))) || spareBadge(level);
  const [busy, setBusy] = useState(false);
  const [plays, setPlays] = useState(0);
  const submit = handleSubmit((values) => run(async () => {
    const result = await attempt(saveTitle({ id: title?.id, name: values.name, description: values.description, iconUrl, effect: values.effect, auto: title ? undefined : auto ?? undefined, exp: (level && !lowest) || auto ? Number(values.exp) : undefined }));
    if (result.ok) {
      toast.success(title ? t.settings.saved : t.titleAdmin.added(values.name));
      return onDone(result.data, level);
    }
    if (result.code === 70034 || result.code === 70035) setError(result.code === 70034 ? "name" : "exp", { message: errorText(t, result.code) }, { shouldFocus: true });
    else showError(result);
  }));
  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <Field id="title-name" label={t.titleAdmin.name} hint={!errors.name && t.titleAdmin.nameHint} error={errors.name?.message}>
        <Input id="title-name" autoFocus={!title} autoComplete="off" aria-invalid={!!errors.name} aria-describedby={errors.name ? "title-name-error" : "title-name-hint"} {...register("name")} />
      </Field>
      <Field id="title-description" label={t.titleAdmin.description} error={errors.description?.message}>
        <Input id="title-description" autoComplete="off" placeholder={t.titleAdmin.descriptionHint} aria-invalid={!!errors.description} aria-describedby={errors.description && "title-description-error"} {...register("description")} />
      </Field>
      {!title && (
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">{t.titleAdmin.how}</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {([["no", t.titleAdmin.byHand, t.titleAdmin.byHandHint], ...AUTO_KINDS.map((value) => [value, w.kinds[value].name, `${w.auto} · ${w.kinds[value].hint}`] as const), ["yes", t.titleAdmin.byExp, t.titleAdmin.byExpHint]] as const).map(([value, label, hint]) => (
              <label key={value} className="flex cursor-pointer items-center gap-3 rounded-stream rim px-5 py-3 hover:[--rim:var(--ink)] has-checked:[--rim-w:2.2px] has-checked:[--rim:var(--ink)] has-focus-visible:outline-2">
                <input type="radio" value={value} {...register("level")} />
                <span className="leading-snug"><span className="block font-semibold">{label}</span><span className="text-sm text-muted">{hint}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {level && !lowest && (
        <Field id="title-exp" label={t.titleAdmin.exp} hint={!errors.exp && t.titleAdmin.expHint} error={errors.exp?.message}>
          <Input id="title-exp" inputMode="numeric" autoComplete="off" aria-invalid={!!errors.exp} aria-describedby={errors.exp ? "title-exp-error" : "title-exp-hint"} className="max-w-40" {...register("exp")} />
        </Field>
      )}
      {auto && (
        <Field id="title-exp" label={w.kinds[auto].count} hint={!errors.exp && w.autoHint} error={errors.exp?.message}>
          <Input id="title-exp" inputMode="numeric" autoComplete="off" aria-invalid={!!errors.exp} aria-describedby={errors.exp ? "title-exp-error" : "title-exp-hint"} className="max-w-40" {...register("exp")} />
        </Field>
      )}
      <div className="flex items-center gap-4">
        <button type="button" aria-label={t.titleAdmin.replay} title={t.titleAdmin.replay} onClick={() => setPlays(plays + 1)} className="shrink-0 pebble bg-raised p-4">
          <Badge key={`${iconUrl} ${effect} ${plays}`} art={{ iconUrl, effect }} level={level} lively className="size-18" />
        </button>
        <div className="min-w-0">
          <p className="mb-1.5 text-sm font-semibold">{t.titleAdmin.image}</p>
          <ImageUpload label={t.files.uploadImage} onBusy={setBusy} onUploaded={(src) => setValue("icon", src, { shouldDirty: true })} />
          <p className="mt-1.5 text-sm text-muted">{t.titleAdmin.imageHint}</p>
        </div>
      </div>
      <ul className="grid grid-cols-7 gap-1 sm:grid-cols-10">
        {(level ? [...LEVEL_BADGES, ...AWARD_BADGES] : [...AWARD_BADGES, ...LEVEL_BADGES]).map((url, index) => (
          <li key={url}>
            <button type="button" aria-label={t.titleAdmin.imageNumber(index + 1)} aria-pressed={iconUrl === url} onClick={() => setValue("icon", url, { shouldDirty: true })} className="badge-host block w-full rounded-drop rim p-1 [--fill:transparent] [--rim-w:2.2px] [--rim:transparent] hover:[--fill:var(--raised)] aria-pressed:[--fill:var(--raised)] aria-pressed:[--rim:var(--ink)]">
              <Badge art={{ iconUrl: url, effect: null }} level={level} className="aspect-square size-full" />
            </button>
          </li>
        ))}
      </ul>
      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold">{t.titleAdmin.motion}</legend>
        <div className="flex flex-wrap gap-1.5">
          {(["", ...EFFECTS] as const).map((value) => (
            <label key={value} className="flex h-9 cursor-pointer items-center rounded-drop rim px-3.5 text-sm font-medium hover:[--rim:var(--ink)] has-checked:[--rim-w:2.2px] has-checked:[--rim:var(--ink)] has-focus-visible:outline-2">
              <input type="radio" value={value} className="sr-only" {...register("effect")} onClick={() => setPlays(plays + 1)} />
              {value ? t.titleAdmin.motions[value] : t.titleAdmin.autoMotion(t.titleAdmin.motions[naturalEffect(iconUrl)])}
            </label>
          ))}
        </div>
      </fieldset>
      {/* 内容比屏幕长，按钮一直留在底部 */}
      <div className="panel-foot sticky -bottom-5 z-1 -mx-5 -mb-5 flex justify-end gap-2 px-5 py-3 sm:-bottom-6 sm:-mx-6 sm:-mb-6 sm:px-6">
        <Button onClick={onCancel}>{t.editor.cancel}</Button>
        <Button type="submit" variant="signal" pending={pending} disabled={!isDirty || busy}>{title ? t.settings.save : t.titleAdmin.create}</Button>
      </div>
    </form>
  );
}

export function PersonSearch({ action, query }: { action: string; query: string }) {
  const t = useDictionary();
  return (
    <Form action={action} role="search" className="relative">
      <Search className="pointer-events-none absolute top-1/2 z-1 left-4 size-[18px] -translate-y-1/2 text-muted" aria-hidden />
      <Input name="q" type="search" defaultValue={query} maxLength={SEARCH_MAX} aria-label={t.titleAdmin.find} placeholder={t.titleAdmin.find} autoComplete="off" enterKeyHint="search" inputClassName="pl-11" />
    </Form>
  );
}

/** 发给一个人，或者收回。onChange 用在不会自己刷新的地方。 */
export function GiveButton({ userId, titleId, name, label, owned, onChange }: { userId: number; titleId: number; name: string; /** 一个人对着好几个称号时，用来区分按钮 */ label?: string; owned: boolean; onChange?: (owned: boolean) => void }) {
  const t = useDictionary();
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const toggle = () => run(async () => {
    const result = await attempt(giveTitle(userId, titleId, !owned));
    if (!result.ok) return showError(result);
    toast.success(owned ? t.titleAdmin.took(name) : t.titleAdmin.gave(name));
    onChange?.(!owned);
  });
  const text = owned ? t.titleAdmin.take : t.titleAdmin.give;
  return <Button size="sm" variant={owned ? "ghost" : "outline"} pending={pending} aria-label={`${text}: ${label ?? name}`} onClick={toggle}>{text}</Button>;
}

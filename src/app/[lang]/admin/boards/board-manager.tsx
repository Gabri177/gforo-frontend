"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { FolderTree, LayoutGrid, Plus, Search } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Choose } from "@/components/ui/choose";
import { BoardIcon } from "@/components/board/board-card";
import { Button } from "@/components/ui/button";
import { Area, Field, FormError, Input } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { ImageUpload } from "@/components/ui/image-upload";
import { useActionError } from "@/components/use-action-error";
import { useSubmit } from "@/components/use-submit";
import { saveBoard } from "@/lib/actions/boards";
import type { Category, ManagedBoard } from "@/lib/api/types";
import { attempt } from "@/lib/attempt";
import { BOARD_LIMITS, findBoards, sameName } from "@/lib/boards";
import { isImageSrc } from "@/lib/files";
import { useDictionary, useLang } from "@/lib/i18n/client";
import { pickedTime, toLocalInput } from "@/lib/capsule";
import { readingWords } from "@/lib/i18n/features/reading";
import { cn, hasText } from "@/lib/utils";
import { BoardTags } from "@/components/board/board-tags";
import { CategoryManager } from "./category-manager";

/** posts 是有几个帖子，隐藏的板块不知道，是 null；ends 是还有多久封存 */
export type BoardRow = ManagedBoard & { posts: number | null; ends: string | null; closed: boolean };
type Props = { boards: BoardRow[]; categories: Category[]; canAdd: boolean; canEdit: boolean };

const isAhead = (time: string) => new Date(time).getTime() > Date.now();

export function BoardManager({ boards, categories, canAdd, canEdit }: Props) {
  const t = useDictionary();
  const [query, setQuery] = useState("");
  const shown = findBoards(boards, useDeferredValue(query));
  /** 正在编辑的板块，null 是新建，undefined 是没有打开 */
  const [editing, setEditing] = useState<BoardRow | null>();
  const [sorting, setSorting] = useState(false);
  const names = new Map(categories.map(({ id, name }) => [id, name]));
  return (
    <>
      <div className="mb-3 flex flex-wrap gap-2">
        <label className="relative min-w-48 flex-1 max-sm:basis-full">
          <span className="sr-only">{t.boards.filter}</span>
          <Search className="pointer-events-none absolute inset-y-0 left-4 z-1 my-auto size-[18px] text-muted" aria-hidden />
          <Input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.boards.filter} inputClassName="pl-11" />
        </label>
        {canEdit && <Button className="h-12 max-sm:flex-1" onClick={() => setSorting(true)}><FolderTree className="size-4" aria-hidden />{t.boardAdmin.categories}</Button>}
        {canAdd && <Button variant="signal" className="h-12 max-sm:flex-1" onClick={() => setEditing(null)}><Plus className="size-4" strokeWidth={3} aria-hidden />{t.boardAdmin.add}</Button>}
      </div>
      <p role="status" className="mb-3 text-sm font-semibold text-muted">{shown.length || !query.trim() ? t.boards.count(shown.length) : t.boards.noMatch(query.trim())}</p>
      {shown.length > 0 && (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
          {shown.map((board) => (
            <li key={board.id} className="panel flex items-center gap-3 p-4">
              <BoardIcon board={board} className="size-11" />
              <div className="min-w-0 flex-1">
                <h2 className="flex items-center gap-2 font-extrabold">
                  <span className="truncate" title={board.name}>{board.name}</span>
                  <BoardTags anonymous={board.anonymous} ends={board.ends} closed={board.closed} className="shrink-0 flex-nowrap" />
                  {!board.visible && <span className="shrink-0 rounded-drop bg-raised px-2 text-xs leading-5 font-semibold text-muted">{t.boardAdmin.hidden}</span>}
                  {names.has(board.categoryId) && <span className="max-w-28 shrink-0 truncate rounded-drop bg-raised px-2 text-xs leading-5 font-semibold text-muted">{names.get(board.categoryId)}</span>}
                </h2>
                {board.description && <p className="truncate text-sm text-muted" title={board.description}>{board.description}</p>}
              </div>
              {canEdit && <Button size="sm" aria-label={`${t.boardAdmin.edit}: ${board.name}`} onClick={() => setEditing(board)}>{t.settings.change}</Button>}
            </li>
          ))}
        </ul>
      )}
      <Modal open={editing !== undefined} onOpenChange={(open) => !open && setEditing(undefined)} title={editing ? t.boardAdmin.edit : t.boardAdmin.add} icon={LayoutGrid} tone={6}>
        <BoardForm board={editing ?? null} boards={boards} categories={categories} onDone={() => setEditing(undefined)} />
      </Modal>
      <Modal open={sorting} onOpenChange={setSorting} title={t.boardAdmin.categories} icon={FolderTree} tone={6}><CategoryManager categories={categories} onDone={() => setSorting(false)} /></Modal>
    </>
  );
}

function BoardForm({ board, boards, categories, onDone }: { board: BoardRow | null; boards: BoardRow[]; categories: Category[]; onDone: () => void }) {
  const t = useDictionary();
  const w = readingWords[useLang()];
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const ends = board?.closeTime ? toLocalInput(new Date(board.closeTime)) : "";
  const schema = useMemo(() => {
    const text = (max: number) => z.string().trim().refine(hasText, t.validation.required).max(max, t.validation.max(max));
    return z.object({
      name: text(BOARD_LIMITS.name).refine((name) => !boards.some((other) => other.id !== board?.id && sameName(other.name, name)), t.boardAdmin.nameTaken),
      description: text(BOARD_LIMITS.description),
      iconUrl: z.string().trim().max(BOARD_LIMITS.iconUrl, t.validation.max(BOARD_LIMITS.iconUrl)).refine((url) => !url || isImageSrc(url), t.files.notImage),
      visible: z.boolean(),
      categoryId: z.string(),
      anonymous: z.boolean(),
      popup: z.boolean(),
      closeAt: z.string(),
    }).refine(({ popup, closeAt }) => !popup || closeAt === ends || isAhead(closeAt), { path: ["closeAt"], message: w.endsPast });
  }, [t, w, ends, board, boards]);
  const { register, control, handleSubmit, setValue, getValues, formState: { errors, isDirty } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: board?.name ?? "", description: board?.description ?? "", iconUrl: board?.iconUrl ?? "", visible: board?.visible ?? true, categoryId: String(categories.some(({ id }) => id === board?.categoryId) ? board?.categoryId : 0), anonymous: board?.anonymous ?? false, popup: ends !== "", closeAt: ends },
  });
  const [name, iconUrl, popup] = useWatch({ control, name: ["name", "iconUrl", "popup"] });
  const fixed = board !== null && (board.posts ?? 0) > 0;
  const preview = { id: board?.id ?? Math.max(0, ...boards.map((item) => item.id)) + 1, name: name.trim() || "?", iconUrl: iconUrl.trim() };

  const setIcon = (url: string) => setValue("iconUrl", url, { shouldDirty: true, shouldValidate: true });
  const submit = handleSubmit((values) => run(async () => {
    const result = await attempt(saveBoard({ name: values.name, description: values.description, iconUrl: values.iconUrl, visible: values.visible, anonymous: values.anonymous, closeTime: values.popup ? new Date(values.closeAt).toISOString() : null, categoryId: Number(values.categoryId), id: board?.id }));
    if (!result.ok) return showError(result);
    toast.success(board ? t.boardAdmin.saved : t.boardAdmin.added(values.name));
    onDone();
  }));

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <Field id="board-name" label={t.boardAdmin.name} error={errors.name?.message}>
        <Input id="board-name" autoComplete="off" aria-invalid={!!errors.name} aria-describedby={errors.name && "board-name-error"} {...register("name")} />
      </Field>
      <Field id="board-description" label={t.boardAdmin.description} error={errors.description?.message}>
        <Area id="board-description" rows={2} placeholder={t.boardAdmin.descriptionHint} aria-invalid={!!errors.description} aria-describedby={errors.description && "board-description-error"} {...register("description")} />
      </Field>
      {categories.length > 0 && (
        <Field id="board-category" label={t.boardAdmin.category}>
          <Controller control={control} name="categoryId" render={({ field }) => <Choose id="board-category" value={String(field.value)} onChange={field.onChange} options={[{ value: "0", label: t.boardAdmin.noCategory }, ...categories.map(({ id, name }) => ({ value: String(id), label: name }))]} />} />
        </Field>
      )}
      <div className="space-y-1.5">
        <p className="text-sm font-semibold">{t.boardAdmin.icon}</p>
        <div className="flex items-center gap-3">
          <BoardIcon board={preview} className="size-14" />
          <ImageUpload label={t.files.uploadImage} square={256} onUploaded={setIcon} />
          {iconUrl && <Button size="sm" variant="ghost" onClick={() => setIcon("")}>{t.files.noImage}</Button>}
        </div>
        {errors.iconUrl ? <p role="alert" className="text-sm font-semibold text-danger">{errors.iconUrl.message}</p> : <p className="text-sm text-muted">{t.boardAdmin.iconHint}</p>}
      </div>
      <label className={cn("flex items-start gap-3", fixed && "opacity-60")}>
        <input type="checkbox" className="mt-1" disabled={fixed} {...register("anonymous")} />
        <span><span className="block font-bold">{w.anonymousOn}</span><span className="text-sm text-muted">{fixed ? w.anonymousFixed : w.anonymousHint}</span></span>
      </label>
      <div>
        <label className="flex items-start gap-3">
          <input type="checkbox" className="mt-1" {...register("popup", { onChange: (event) => { if (event.target.checked && !getValues("closeAt")) setValue("closeAt", toLocalInput(pickedTime("week")), { shouldDirty: true }); } })} />
          <span><span className="block font-bold">{w.ends}</span><span className="text-sm text-muted">{w.endsHint}</span></span>
        </label>
        {popup && <div className="unfold"><div className="min-h-0 pt-3 pl-7"><Field id="board-close" label={w.endsAt} error={errors.closeAt?.message}><Input id="board-close" type="datetime-local" aria-invalid={!!errors.closeAt} className="max-w-72" {...register("closeAt")} /></Field></div></div>}
      </div>
      {board && (
        <label className="flex items-start gap-3">
          <input type="checkbox" className="mt-1" {...register("visible")} />
          <span><span className="block font-bold">{t.boardAdmin.visible}</span><span className="text-sm text-muted">{t.boardAdmin.visibleHint}</span></span>
        </label>
      )}
      <FormError message={errors.root?.message} />
      <div className="flex justify-end gap-2">
        <Button onClick={onDone}>{t.editor.cancel}</Button>
        <Button type="submit" variant="signal" pending={pending} disabled={!isDirty}>{board ? t.mail.save : t.boardAdmin.add}</Button>
      </div>
    </form>
  );
}

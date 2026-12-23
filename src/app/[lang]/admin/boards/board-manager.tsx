"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Search } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { BoardIcon } from "@/components/board/board-card";
import { Button } from "@/components/ui/button";
import { Area, Field, FormError, Input } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { ImageUpload } from "@/components/ui/image-upload";
import { useActionError } from "@/components/use-action-error";
import { useSubmit } from "@/components/use-submit";
import { saveBoard } from "@/lib/actions/boards";
import type { ManagedBoard } from "@/lib/api/types";
import { attempt } from "@/lib/attempt";
import { BOARD_LIMITS, findBoards, sameName } from "@/lib/boards";
import { isImageSrc } from "@/lib/files";
import { useDictionary } from "@/lib/i18n/client";
import { hasText } from "@/lib/utils";

type Props = { boards: ManagedBoard[]; canAdd: boolean; canEdit: boolean };

export function BoardManager({ boards, canAdd, canEdit }: Props) {
  const t = useDictionary();
  const [query, setQuery] = useState("");
  const shown = findBoards(boards, useDeferredValue(query));
  /** 正在编辑的板块，null 是新建，undefined 是没有打开 */
  const [editing, setEditing] = useState<ManagedBoard | null>();
  return (
    <>
      <div className="mb-3 flex gap-2">
        <label className="relative flex-1">
          <span className="sr-only">{t.boards.filter}</span>
          <Search className="pointer-events-none absolute inset-y-0 left-4 z-1 my-auto size-[18px] text-muted" aria-hidden />
          <Input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.boards.filter} inputClassName="pl-11" />
        </label>
        {canAdd && <Button variant="signal" className="h-12" onClick={() => setEditing(null)}><Plus className="size-4" strokeWidth={3} aria-hidden />{t.boardAdmin.add}</Button>}
      </div>
      <p role="status" className="mb-3 text-sm font-semibold text-muted">{shown.length || !query.trim() ? t.boards.count(shown.length) : t.boards.noMatch(query.trim())}</p>
      {shown.length > 0 && (
        <ul className="panel ripple-list">
          {shown.map((board) => (
            <li key={board.id} className="flex items-center gap-3 px-4 py-3">
              <BoardIcon board={board} className="size-11" />
              <div className="min-w-0 flex-1">
                <h2 className="flex items-center gap-2 font-extrabold">
                  <span className="truncate" title={board.name}>{board.name}</span>
                  {!board.visible && <span className="shrink-0 rounded-drop bg-raised px-2 text-xs leading-5 font-semibold text-muted">{t.boardAdmin.hidden}</span>}
                </h2>
                {board.description && <p className="truncate text-sm text-muted" title={board.description}>{board.description}</p>}
              </div>
              {canEdit && <Button aria-label={`${t.boardAdmin.edit}: ${board.name}`} onClick={() => setEditing(board)}>{t.boardAdmin.edit}</Button>}
            </li>
          ))}
        </ul>
      )}
      <Modal open={editing !== undefined} onOpenChange={(open) => !open && setEditing(undefined)} title={editing ? t.boardAdmin.edit : t.boardAdmin.add}>
        <BoardForm board={editing ?? null} boards={boards} onDone={() => setEditing(undefined)} />
      </Modal>
    </>
  );
}

function BoardForm({ board, boards, onDone }: { board: ManagedBoard | null; boards: ManagedBoard[]; onDone: () => void }) {
  const t = useDictionary();
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const schema = useMemo(() => {
    const text = (max: number) => z.string().trim().refine(hasText, t.validation.required).max(max, t.validation.max(max));
    return z.object({
      name: text(BOARD_LIMITS.name).refine((name) => !boards.some((other) => other.id !== board?.id && sameName(other.name, name)), t.boardAdmin.nameTaken),
      description: text(BOARD_LIMITS.description),
      iconUrl: z.string().trim().max(BOARD_LIMITS.iconUrl, t.validation.max(BOARD_LIMITS.iconUrl)).refine((url) => !url || isImageSrc(url), t.files.notImage),
      visible: z.boolean(),
    });
  }, [t, board, boards]);
  const { register, control, handleSubmit, setValue, formState: { errors, isDirty } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: board?.name ?? "", description: board?.description ?? "", iconUrl: board?.iconUrl ?? "", visible: board?.visible ?? true },
  });
  const [name, iconUrl] = useWatch({ control, name: ["name", "iconUrl"] });
  const preview = { id: board?.id ?? Math.max(0, ...boards.map((item) => item.id)) + 1, name: name.trim() || "?", iconUrl: iconUrl.trim() };

  const setIcon = (url: string) => setValue("iconUrl", url, { shouldDirty: true, shouldValidate: true });
  const submit = handleSubmit((values) => run(async () => {
    const result = await attempt(saveBoard({ ...values, id: board?.id }));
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
      <div className="space-y-1.5">
        <p className="text-sm font-semibold">{t.boardAdmin.icon}</p>
        <div className="flex items-center gap-3">
          <BoardIcon board={preview} className="size-14" />
          <ImageUpload label={t.files.uploadImage} square={256} onUploaded={setIcon} />
          {iconUrl && <Button size="sm" variant="ghost" onClick={() => setIcon("")}>{t.files.noImage}</Button>}
        </div>
        {errors.iconUrl ? <p role="alert" className="text-sm font-semibold text-danger">{errors.iconUrl.message}</p> : <p className="text-sm text-muted">{t.boardAdmin.iconHint}</p>}
      </div>
      {board && (
        <label className="flex items-start gap-3">
          <input type="checkbox" className="mt-1 size-5 shrink-0 accent-(--ink)" {...register("visible")} />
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

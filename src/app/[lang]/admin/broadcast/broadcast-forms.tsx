"use client";

import { Megaphone, Pencil, Radio, SendHorizontal, Undo2 } from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Heading } from "@/components/ui/heading";
import { Mark } from "@/components/ui/mark";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Area, Field, Input } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useActionError } from "@/components/use-action-error";
import { useLeaveWarning } from "@/components/use-leave-warning";
import { useSubmit } from "@/components/use-submit";
import { deleteBroadcast, editBroadcast, sendBroadcast } from "@/lib/actions/admin";
import { BROADCAST_LIMITS as MAX } from "@/lib/admin";
import { attempt } from "@/lib/attempt";
import { useDictionary } from "@/lib/i18n/client";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { hasText } from "@/lib/utils";

const noticeSchema = (t: Dictionary) => {
  const text = (max: number) => z.string().trim().refine(hasText, t.validation.required).max(max, t.validation.max(max));
  return z.object({ title: text(MAX.title), content: text(MAX.content) });
};

/** 所有人都会收到，所以发之前再问一次。 */
export function BroadcastForm() {
  const t = useDictionary();
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const [confirming, setConfirming] = useState<{ title: string; content: string } | null>(null);
  const schema = useMemo(() => noticeSchema(t), [t]);
  const { register, handleSubmit, reset, formState: { errors, isDirty } } = useForm({ resolver: zodResolver(schema), defaultValues: { title: "", content: "" } });
  useLeaveWarning(isDirty && !pending);
  const send = () => run(async () => {
    if (!confirming) return;
    const result = await attempt(sendBroadcast(confirming));
    setConfirming(null);
    if (!result.ok) return showError(result);
    reset();
    toast.success(t.admin.sent);
  });
  return (
    <form onSubmit={handleSubmit(setConfirming)} noValidate className="panel space-y-4 p-5 sm:p-6">
      <Heading icon={SendHorizontal} tone={6}>{t.admin.writeOne}</Heading>
      <Field id="broadcast-title" label={t.editor.title} error={errors.title?.message}>
        <Input id="broadcast-title" autoComplete="off" aria-invalid={!!errors.title} aria-describedby={errors.title && "broadcast-title-error"} {...register("title")} />
      </Field>
      <Field id="broadcast-content" label={t.admin.content} error={errors.content?.message}>
        <Area id="broadcast-content" rows={4} aria-invalid={!!errors.content} aria-describedby={errors.content && "broadcast-content-error"} {...register("content")} />
      </Field>
      <div className="flex justify-end"><Button type="submit" variant="signal">{t.admin.send}</Button></div>
      <ConfirmDialog open={confirming !== null} onOpenChange={(open) => !open && setConfirming(null)} pending={pending} onConfirm={send} tone="signal" icon={Radio} title={t.admin.confirmSend} body={confirming ? `${confirming.title}\n${confirming.content}` : ""} action={t.admin.send} />
    </form>
  );
}

type Item = { id: number; title: string; content: string; time: string };

/** 改已经发出去的。改个错字不用再打扰所有人，要不要重新提醒自己勾。 */
function EditForm({ item, onDone }: { item: Item; onDone: () => void }) {
  const t = useDictionary();
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const schema = useMemo(() => noticeSchema(t).extend({ again: z.boolean() }), [t]);
  const { register, handleSubmit, formState: { errors, isDirty } } = useForm({ resolver: zodResolver(schema), defaultValues: { title: item.title, content: item.content, again: false } });
  const save = handleSubmit((values) => run(async () => {
    const result = await attempt(editBroadcast({ id: item.id, ...values }));
    if (!result.ok) return showError(result);
    toast.success(values.again ? t.admin.changedAgain : t.admin.changedQuietly);
    onDone();
  }));
  return (
    <form onSubmit={save} noValidate data-unsaved={isDirty || undefined} className="space-y-4">
      <Field id="edit-title" label={t.editor.title} error={errors.title?.message}><Input id="edit-title" autoComplete="off" aria-invalid={!!errors.title} aria-describedby={errors.title && "edit-title-error"} {...register("title")} /></Field>
      <Field id="edit-content" label={t.admin.content} error={errors.content?.message}><Area id="edit-content" rows={4} aria-invalid={!!errors.content} aria-describedby={errors.content && "edit-content-error"} {...register("content")} /></Field>
      <label className="flex cursor-pointer items-start gap-3"><input type="checkbox" className="mt-0.5" {...register("again")} /><span className="leading-snug"><span className="block font-semibold">{t.admin.showAgain}</span><span className="text-sm text-muted">{t.admin.showAgainHint}</span></span></label>
      <div className="flex justify-end gap-2"><Button onClick={onDone}>{t.editor.cancel}</Button><Button type="submit" variant="signal" pending={pending} disabled={!isDirty}>{t.settings.save}</Button></div>
    </form>
  );
}

export function BroadcastList({ items, canDelete, canEdit }: { items: Item[]; canDelete: boolean; canEdit: boolean }) {
  const t = useDictionary();
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const [removing, setRemoving] = useState<Item | null>(null);
  const [editing, setEditing] = useState<Item | null>(null);
  const remove = () => run(async () => {
    if (!removing) return;
    const result = await attempt(deleteBroadcast(removing.id));
    setRemoving(null);
    if (!result.ok) return showError(result);
    toast.success(t.admin.takenBack);
  });
  return (
    <>
      <ul className="space-y-3">
        {items.map((item) => (
          <li key={item.id} className="panel flex items-start gap-3.5 p-4 sm:p-5">
            <Mark icon={Megaphone} tone={4} />
            <div className="min-w-0 flex-1 leading-snug"><h2 className="font-semibold wrap-anywhere">{item.title}</h2><p className="mt-0.5 line-clamp-3 text-[15px] text-muted wrap-anywhere whitespace-pre-line">{item.content}</p><p className="mt-1 text-[13px] text-muted">{item.time}</p></div>
            <div className="flex shrink-0 max-sm:-mr-2 max-sm:flex-col">
              {canEdit && <Button size="sm" variant="ghost" className="px-3" aria-label={`${t.settings.change}: ${item.title}`} onClick={() => setEditing(item)}>{t.settings.change}</Button>}
              {canDelete && <Button size="sm" variant="ghost" className="px-3" aria-label={`${t.admin.takeBack}: ${item.title}`} onClick={() => setRemoving(item)}>{t.admin.takeBack}</Button>}
            </div>
          </li>
        ))}
      </ul>
      <Modal open={editing !== null} onOpenChange={(open) => !open && setEditing(null)} title={t.admin.editNotice} icon={Pencil} tone={6}>{editing && <EditForm item={editing} onDone={() => setEditing(null)} />}</Modal>
      <ConfirmDialog open={removing !== null} onOpenChange={(open) => !open && setRemoving(null)} pending={pending} onConfirm={remove} icon={Undo2} title={t.admin.takeBackTitle} body={`${removing?.title ?? ""}\n${t.admin.takeBackBody}`} action={t.admin.takeBack} />
    </>
  );
}

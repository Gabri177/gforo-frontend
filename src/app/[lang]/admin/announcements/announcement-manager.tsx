"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ImageOff, Megaphone, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { iconButtonStyles } from "@/components/shell/styles";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Area, Field, Input } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { ImageUpload } from "@/components/ui/image-upload";
import { RemoteImage } from "@/components/ui/remote-image";
import { useActionError } from "@/components/use-action-error";
import { useSubmit } from "@/components/use-submit";
import { deleteAnnouncement, saveAnnouncement } from "@/lib/actions/announcements";
import { ANNOUNCEMENT_LIMITS as MAX, isTarget } from "@/lib/announcements";
import type { Announcement } from "@/lib/api/types";
import { attempt } from "@/lib/attempt";
import { isImageSrc } from "@/lib/files";
import { useDictionary } from "@/lib/i18n/client";
import { hasText } from "@/lib/utils";
import { Empty } from "@/components/ui/empty";

/** 没填图片时是喇叭，图片打不开时标出来，方便换掉。 */
function Picture({ src, className }: { src: string | null; className: string }) {
  const t = useDictionary();
  const Icon = src ? ImageOff : Megaphone;
  return (
    <RemoteImage key={src} src={src} minWidth={2} loading="eager" className={`${className} shrink-0 blob rounded-drop object-cover`}
      fallback={<span title={src ? t.announcementAdmin.imageBroken : undefined} className={`${className} grid shrink-0 place-items-center blob rounded-drop ${src ? "bg-danger/10 text-danger" : "bg-raised text-muted"}`}><Icon className="size-6" aria-hidden />{src && <span className="sr-only">{t.announcementAdmin.imageBroken}</span>}</span>} />
  );
}

export function AnnouncementManager({ items }: { items: Announcement[] }) {
  const t = useDictionary();
  const showError = useActionError();
  const [pending, run] = useSubmit();
  /** 正在编辑的公告，null 是新建，undefined 是没有打开 */
  const [editing, setEditing] = useState<Announcement | null>();
  const [removing, setRemoving] = useState<Announcement | null>(null);
  const remove = () => run(async () => {
    if (!removing) return;
    const result = await attempt(deleteAnnouncement(removing.id));
    setRemoving(null);
    if (!result.ok) return showError(result);
    toast.success(t.announcementAdmin.removed);
  });
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 px-1">
        <p className="text-sm font-medium text-muted">{t.announcementAdmin.count(items.length)}</p>
        <Button variant="signal" onClick={() => setEditing(null)}><Plus className="size-4" strokeWidth={3} aria-hidden />{t.announcementAdmin.add}</Button>
      </div>
      {items.length ? (
        <ul className="panel p-2">
          {items.map((item) => (
            <li key={item.id} className="flex items-center gap-3.5 p-2.5">
              <Picture src={item.imageUrl} className="size-16" />
              <div className="min-w-0 flex-1">
                <h2 className="truncate font-bold" title={item.title ?? undefined}>{item.title}</h2>
                <p className="line-clamp-2 text-sm text-muted wrap-anywhere">{item.description}</p>
              </div>
              <Button size="sm" aria-label={`${t.announcementAdmin.edit}: ${item.title}`} onClick={() => setEditing(item)}>{t.settings.change}</Button>
              <button type="button" aria-label={`${t.announcementAdmin.remove}: ${item.title}`} title={t.announcementAdmin.remove} onClick={() => setRemoving(item)} className={`${iconButtonStyles} -ml-1.5 hover:text-danger`}><Trash2 className="size-[18px]" aria-hidden /></button>
            </li>
          ))}
        </ul>
      ) : <Empty pet="asleep" icon={Megaphone} tone={4}>{t.announcementAdmin.empty}</Empty>}
      <Modal open={editing !== undefined} onOpenChange={(open) => !open && setEditing(undefined)} title={editing ? t.announcementAdmin.edit : t.announcementAdmin.add}>
        <AnnouncementForm item={editing ?? null} onDone={() => setEditing(undefined)} />
      </Modal>
      <ConfirmDialog open={removing !== null} onOpenChange={(open) => !open && setRemoving(null)} pending={pending} onConfirm={remove} action={t.thread.delete} title={t.announcementAdmin.removeTitle} body={`${removing?.title ?? ""}\n${t.announcementAdmin.removeBody}`} />
    </>
  );
}

function AnnouncementForm({ item, onDone }: { item: Announcement | null; onDone: () => void }) {
  const t = useDictionary();
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const schema = useMemo(() => {
    const text = (max: number) => z.string().trim().refine(hasText, t.validation.required).max(max, t.validation.max(max));
    return z.object({
      title: text(MAX.title),
      description: text(MAX.description),
      imageUrl: z.string().trim().max(MAX.imageUrl, t.validation.max(MAX.imageUrl)).refine((url) => !url || isImageSrc(url), t.files.notImage),
      targetUrl: z.string().trim().max(MAX.targetUrl, t.validation.max(MAX.targetUrl)).refine((url) => !url || isTarget(url), t.announcementAdmin.linkInvalid),
    });
  }, [t]);
  const { register, control, handleSubmit, setValue, formState: { errors, isDirty } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { title: item?.title ?? "", description: item?.description ?? "", imageUrl: item?.imageUrl ?? "", targetUrl: item?.targetUrl ?? "" },
  });
  const imageUrl = useWatch({ control, name: "imageUrl" }).trim();
  const setImage = (url: string) => setValue("imageUrl", url, { shouldDirty: true, shouldValidate: true });
  const submit = handleSubmit((values) => run(async () => {
    const result = await attempt(saveAnnouncement({ ...values, id: item?.id }));
    if (!result.ok) return showError(result);
    toast.success(t.announcementAdmin.saved);
    onDone();
  }));
  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <Field id="notice-title" label={t.announcementAdmin.title} error={errors.title?.message}>
        <Input id="notice-title" autoComplete="off" aria-invalid={!!errors.title} aria-describedby={errors.title && "notice-title-error"} {...register("title")} />
      </Field>
      <Field id="notice-text" label={t.announcementAdmin.description} error={errors.description?.message}>
        <Area id="notice-text" rows={4} aria-invalid={!!errors.description} aria-describedby={errors.description && "notice-text-error"} {...register("description")} />
      </Field>
      <div className="space-y-1.5">
        <p className="text-sm font-semibold">{t.announcementAdmin.image}</p>
        <div className="flex items-center gap-3">
          <Picture src={isImageSrc(imageUrl) ? imageUrl : null} className="size-16" />
          <ImageUpload label={t.files.uploadImage} onUploaded={setImage} />
          {imageUrl && <Button size="sm" variant="ghost" onClick={() => setImage("")}>{t.files.noImage}</Button>}
        </div>
        {errors.imageUrl ? <p role="alert" className="text-sm font-semibold text-danger">{errors.imageUrl.message}</p> : <p className="text-sm text-muted">{t.announcementAdmin.imageHint}</p>}
      </div>
      <Field id="notice-link" label={t.announcementAdmin.link} hint={!errors.targetUrl && t.announcementAdmin.linkHint} error={errors.targetUrl?.message}>
        <Input id="notice-link" autoComplete="off" autoCapitalize="none" spellCheck={false} aria-invalid={!!errors.targetUrl} aria-describedby={errors.targetUrl ? "notice-link-error" : "notice-link-hint"} {...register("targetUrl")} />
      </Field>
      <div className="flex justify-end gap-2">
        <Button onClick={onDone}>{t.editor.cancel}</Button>
        <Button type="submit" variant="signal" pending={pending} disabled={!isDirty}>{t.settings.save}</Button>
      </div>
    </form>
  );
}

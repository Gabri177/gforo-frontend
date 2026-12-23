"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowDown, ArrowUp, CornerDownRight, EyeOff, ImageOff, Link2, Megaphone, Plus, Trash2 } from "lucide-react";
import { startTransition, useLayoutEffect, useMemo, useOptimistic, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Announcements } from "@/components/home/announcements";
import { BriefCard } from "@/components/post/brief-card";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Empty } from "@/components/ui/empty";
import { Area, Field, Input } from "@/components/ui/field";
import { ImageUpload } from "@/components/ui/image-upload";
import { Modal } from "@/components/ui/modal";
import { RemoteImage } from "@/components/ui/remote-image";
import { useActionError } from "@/components/use-action-error";
import { useSubmit } from "@/components/use-submit";
import { deleteAnnouncement, saveAnnouncement, sortAnnouncements } from "@/lib/actions/announcements";
import { ANNOUNCEMENT_LIMITS as MAX, isTarget, type AnnouncementItem } from "@/lib/announcements";
import { attempt } from "@/lib/attempt";
import { isImageSrc } from "@/lib/files";
import { useDictionary } from "@/lib/i18n/client";
import { play } from "@/lib/motion";
import type { PostBrief } from "@/lib/post-brief";
import { cn, hasText } from "@/lib/utils";
import { PostPicker } from "./post-picker";

/** 没填图片时是喇叭，图片打不开时标出来，方便换掉。 */
function Picture({ src, className }: { src: string | null; className: string }) {
  const t = useDictionary();
  const Icon = src ? ImageOff : Megaphone;
  return (
    <RemoteImage key={src} src={src} minWidth={2} loading="eager" className={`${className} shrink-0 blob rounded-drop object-cover`}
      fallback={<span title={src ? t.announcementAdmin.imageBroken : undefined} className={`${className} grid shrink-0 place-items-center blob rounded-drop ${src ? "bg-danger/10 text-danger" : "bg-raised text-muted"}`}><Icon className="size-6" aria-hidden />{src && <span className="sr-only">{t.announcementAdmin.imageBroken}</span>}</span>} />
  );
}

/** 换了先后，几张卡片从原来的位置滑过去。 */
function useSliding(order: number[]) {
  const list = useRef<HTMLUListElement>(null);
  const before = useRef(new Map<number, number>());
  const key = order.join();
  useLayoutEffect(() => {
    const now = new Map<number, number>();
    [...(list.current?.children ?? [])].forEach((element, index) => {
      const top = (element as HTMLElement).offsetTop;
      const id = order[index];
      const from = before.current.get(id);
      now.set(id, top);
      if (from !== undefined && from !== top) play(element, [{ translate: `0 ${from - top}px` }, { translate: "0" }], { duration: 520, spring: true });
    });
    before.current = now;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 只在先后变了时算
  }, [key]);
  return list;
}

export function AnnouncementManager({ items }: { items: AnnouncementItem[] }) {
  const t = useDictionary();
  const showError = useActionError();
  const [pending, run] = useSubmit();
  // 挪了先后马上就变，没存成会自己变回去
  const [shown, setShown] = useOptimistic(items, (_, next: AnnouncementItem[]) => next);
  const list = useSliding(shown.map(({ id }) => id));
  /** 正在编辑的公告，null 是新建，undefined 是没有打开 */
  const [editing, setEditing] = useState<AnnouncementItem | null>();
  const [removing, setRemoving] = useState<AnnouncementItem | null>(null);
  const remove = () => run(async () => {
    if (!removing) return;
    const result = await attempt(deleteAnnouncement(removing.id));
    setRemoving(null);
    if (!result.ok) return showError(result);
    toast.success(t.announcementAdmin.removed);
  });
  const move = (index: number, by: number) => startTransition(async () => {
    const next = [...shown];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    setShown(next);
    const result = await attempt(sortAnnouncements(next.map(({ id }) => id)));
    if (!result.ok) showError(result);
  });
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_292px]">
      <div className="min-w-0">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 px-1">
          <p className="text-sm font-medium text-muted">{t.announcementAdmin.count(items.length)}</p>
          <Button variant="signal" onClick={() => setEditing(null)}><Plus className="size-4" strokeWidth={3} aria-hidden />{t.announcementAdmin.add}</Button>
        </div>
        {shown.length ? (
          <ul ref={list} className="space-y-3">
            {shown.map((item, index) => (
              <Item key={item.id} item={item} first={!index} last={index === shown.length - 1} onMove={(by) => move(index, by)} onEdit={() => setEditing(item)} onRemove={() => setRemoving(item)} />
            ))}
          </ul>
        ) : <Empty pet="asleep" icon={Megaphone} tone={4}>{t.announcementAdmin.empty}</Empty>}
      </div>
      {shown.length > 0 && (
        <aside aria-label={t.announcementAdmin.onHome} className="max-lg:hidden">
          <p className="mb-3 flex h-10 items-center px-1 text-sm font-medium text-muted">{t.announcementAdmin.onHome}</p>
          <Announcements items={shown} place="aside" />
        </aside>
      )}
      <Modal open={editing !== undefined} onOpenChange={(open) => !open && setEditing(undefined)} title={editing ? t.announcementAdmin.edit : t.announcementAdmin.add} icon={Megaphone} tone={4} className="max-w-xl">
        <AnnouncementForm item={editing ?? null} onDone={() => setEditing(undefined)} />
      </Modal>
      <ConfirmDialog open={removing !== null} onOpenChange={(open) => !open && setRemoving(null)} pending={pending} onConfirm={remove} action={t.thread.delete} title={t.announcementAdmin.removeTitle} body={`${removing?.title ?? ""}\n${t.announcementAdmin.removeBody}`} />
    </div>
  );
}

const icon = "pebble grid size-9 shrink-0 place-items-center text-muted transition-colors hover:bg-raised hover:text-ink disabled:opacity-30";
const site = (url: string) => (url.startsWith("/") ? url : new URL(url).hostname.replace(/^www\./, ""));

type ItemProps = { item: AnnouncementItem; first: boolean; last: boolean; onMove: (by: number) => void; onEdit: () => void; onRemove: () => void };

function Item({ item, first, last, onMove, onEdit, onRemove }: ItemProps) {
  const t = useDictionary().announcementAdmin;
  const change = useDictionary().settings.change;
  const title = item.title ?? "";
  const straight = item.openPost && item.posts.length > 0;
  return (
    <li className="panel p-4 sm:p-5">
      <div className="flex items-start gap-3.5">
        <Picture src={item.imageUrl} className="size-14" />
        <div className="min-w-0 flex-1 leading-snug">
          <h2 className="line-clamp-2 font-bold wrap-anywhere">{title}</h2>
          <p className="mt-0.5 line-clamp-2 text-sm text-muted wrap-anywhere">{item.description}</p>
        </div>
      </div>
      {item.posts.length > 0 && <ul className="mt-3 space-y-2">{item.posts.map((post) => <li key={post.id} className="rounded-stream bg-raised px-4 py-2.5"><BriefCard post={post} /></li>)}</ul>}
      <div className="mt-3 flex items-center gap-1">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-medium text-muted">
          {straight && <span className="flex items-center gap-1.5"><CornerDownRight className="size-4 shrink-0" aria-hidden />{t.straight}</span>}
          {!straight && item.targetUrl && <span className="flex min-w-0 items-center gap-1.5"><Link2 className="size-4 shrink-0" aria-hidden /><span className="truncate">{site(item.targetUrl)}</span></span>}
          {item.missingPosts > 0 && <span className="flex items-center gap-1.5 text-danger"><EyeOff className="size-4 shrink-0" aria-hidden />{t.gonePosts(item.missingPosts)}</span>}
        </div>
        {!(first && last) && <span className="flex">
          <button type="button" className={icon} disabled={first} aria-label={t.forward(title)} title={t.forward(title)} onClick={() => onMove(-1)}><ArrowUp className="size-4" aria-hidden /></button>
          <button type="button" className={icon} disabled={last} aria-label={t.backward(title)} title={t.backward(title)} onClick={() => onMove(1)}><ArrowDown className="size-4" aria-hidden /></button>
        </span>}
        <button type="button" aria-label={`${t.remove}: ${title}`} title={t.remove} onClick={onRemove} className={cn(icon, "hover:text-danger")}><Trash2 className="size-[18px]" aria-hidden /></button>
        <Button size="sm" className="ml-1" aria-label={`${t.edit}: ${title}`} onClick={onEdit}>{change}</Button>
      </div>
    </li>
  );
}

type Values = { title: string; description: string; imageUrl: string; targetUrl: string; openPost: boolean; posts: PostBrief[] };

function AnnouncementForm({ item, onDone }: { item: AnnouncementItem | null; onDone: () => void }) {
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
      openPost: z.boolean(),
      posts: z.custom<PostBrief[]>(),
    });
  }, [t]);
  const { register, control, handleSubmit, getValues, setValue, formState: { errors, isDirty } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { title: item?.title ?? "", description: item?.description ?? "", imageUrl: item?.imageUrl ?? "", targetUrl: item?.targetUrl ?? "", openPost: item?.openPost ?? false, posts: item?.posts ?? [] },
  });
  const [image, posts, openPost] = useWatch({ control, name: ["imageUrl", "posts", "openPost"] });
  const imageUrl = image.trim();
  const fill = (name: "title" | "description" | "imageUrl", value: string) => setValue(name, value, { shouldDirty: true, shouldValidate: true });
  const setPosts = (next: PostBrief[]) => setValue("posts", next, { shouldDirty: true });
  /** 还空着的先照帖子填好，不用再打一遍。 */
  const addPost = (post: PostBrief) => {
    setPosts([...posts, post]);
    const now = getValues();
    if (!hasText(now.title)) fill("title", post.title.slice(0, MAX.title));
    if (!hasText(now.description)) fill("description", post.excerpt || post.title);
    // 加第二个的时候不再动图片：空着多半是特意不要的
    if (!posts.length && !now.imageUrl.trim() && post.picture && post.picture.length <= MAX.imageUrl) fill("imageUrl", post.picture);
  };
  // 有好几个帖子时，不知道该打开哪一个，就都先看公告
  const canOpen = posts.length === 1;
  const straight = canOpen && openPost;
  const submit = handleSubmit(({ posts: chosen, ...values }) => run(async () => {
    const result = await attempt(saveAnnouncement({ ...values, openPost: straight, postIds: chosen.map(({ id }) => id), id: item?.id }));
    if (!result.ok) return showError(result);
    toast.success(t.announcementAdmin.saved);
    onDone();
  }));
  const ways = [[false, Megaphone, t.announcementAdmin.readFirst, t.announcementAdmin.readFirstHint], [true, CornerDownRight, t.announcementAdmin.straight, t.announcementAdmin.straightHint]] as const;
  return (
    <form onSubmit={submit} noValidate data-unsaved={isDirty || undefined} className="space-y-5">
      <Field id="notice-posts" label={t.announcementAdmin.posts} hint={!posts.length && t.announcementAdmin.postsHint}>
        <PostPicker id="notice-posts" picked={posts} onChange={setPosts} onAdd={addPost} />
      </Field>
      {canOpen && (
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">{t.announcementAdmin.onClick}</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {ways.map(([value, Icon, label, hint]) => (
              <label key={label} className="flex cursor-pointer items-center gap-3 rounded-stream rim px-4.5 py-2.5 hover:[--rim:var(--ink)] has-checked:[--fill:color-mix(in_srgb,var(--signal)_10%,var(--surface))] has-checked:[--rim-w:2.2px] has-checked:[--rim:var(--ink)] has-focus-visible:outline-2">
                <input type="radio" name="notice-way" checked={openPost === value} onChange={() => setValue("openPost", value, { shouldDirty: true })} className="sr-only" />
                <Icon className="size-5 shrink-0" aria-hidden />
                <span className="min-w-0 leading-snug"><span className="block font-semibold">{label}</span><span className="block text-[13px] text-muted">{hint}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <Field id="notice-title" label={t.announcementAdmin.title} error={errors.title?.message}>
        <Input id="notice-title" autoComplete="off" aria-invalid={!!errors.title} aria-describedby={errors.title && "notice-title-error"} {...register("title")} />
      </Field>
      <Field id="notice-text" label={t.announcementAdmin.description} error={errors.description?.message}>
        <Area id="notice-text" rows={3} aria-invalid={!!errors.description} aria-describedby={errors.description && "notice-text-error"} {...register("description")} />
      </Field>
      <div className="space-y-1.5">
        <p className="text-sm font-semibold">{t.announcementAdmin.image}</p>
        <div className="flex items-center gap-3">
          <Picture src={isImageSrc(imageUrl) ? imageUrl : null} className="size-16" />
          <ImageUpload label={t.files.uploadImage} onUploaded={(url) => fill("imageUrl", url)} />
          {imageUrl && <Button size="sm" variant="ghost" onClick={() => fill("imageUrl", "")}>{t.files.noImage}</Button>}
        </div>
        {errors.imageUrl ? <p role="alert" className="text-sm font-semibold text-danger">{errors.imageUrl.message}</p> : <p className="text-sm text-muted">{t.announcementAdmin.imageHint}</p>}
      </div>
      {!straight && (
        <Field id="notice-link" label={t.announcementAdmin.link} hint={!errors.targetUrl && t.announcementAdmin.linkHint} error={errors.targetUrl?.message}>
          <Input id="notice-link" autoComplete="off" autoCapitalize="none" spellCheck={false} aria-invalid={!!errors.targetUrl} aria-describedby={errors.targetUrl ? "notice-link-error" : "notice-link-hint"} {...register("targetUrl")} />
        </Field>
      )}
      <div className="panel-foot sticky -bottom-5 z-1 -mx-5 -mb-5 flex justify-end gap-2 px-5 py-3 sm:-bottom-6 sm:-mx-6 sm:-mb-6 sm:px-6">
        <Button onClick={onDone}>{t.editor.cancel}</Button>
        <Button type="submit" variant="signal" pending={pending} disabled={!isDirty}>{t.settings.save}</Button>
      </div>
    </form>
  );
}

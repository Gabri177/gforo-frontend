"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useId, useMemo, useState, type KeyboardEvent } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { LazyMarkdownEditor } from "@/components/editor/lazy-editor";
import { PollEditor } from "@/components/editor/poll-editor";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { useActionError } from "@/components/use-action-error";
import { useLeaveWarning } from "@/components/use-leave-warning";
import { useSubmit } from "@/components/use-submit";
import { publishPost, updatePost } from "@/lib/actions/forum";
import { attempt } from "@/lib/attempt";
import { canSaveDrafts, draftKey, readDraft, writeDraft } from "@/lib/drafts";
import { useDictionary } from "@/lib/i18n/client";
import type { PollDraft } from "@/lib/poll";
import { splitTopics, topicKey } from "@/lib/topics";
import { hasText } from "@/lib/utils";
import { BoardPicker, type BoardChoice } from "./board-picker";

const TITLE_MAX = 50;
const CONTENT_MAX = 5000;

type Values = { boardId: string; title: string; content: string; poll: PollDraft | null };
const optionsOf = (poll: PollDraft) => poll.options.map((option) => option.trim()).filter(hasText);
type Props = {
  userId: number;
  /** 直接列出来的几个板块，和收在“其他板块”里的 */
  quick?: BoardChoice[];
  others?: BoardChoice[];
  /** 有 post 时是编辑，没有时是发新帖 */
  post?: { id: number; boardId: number | null; title: string; content: string };
  defaultBoardId?: number;
  /** 正文开头先写好的话题 */
  topic?: string;
};

function parseDraft(saved: string): Values | null {
  try {
    const { boardId, title, content, poll } = JSON.parse(saved);
    return {
      boardId: String(boardId ?? ""), title: String(title ?? ""), content: String(content ?? ""),
      poll: Array.isArray(poll?.options) && poll.options.length > 1 ? { options: poll.options.map(String), multiple: !!poll.multiple, days: Number(poll.days) || 0 } : null,
    };
  } catch {
    return null;
  }
}

export function PostForm({ userId, quick = [], others = [], post, defaultBoardId, topic }: Props) {
  const t = useDictionary();
  const router = useRouter();
  const showError = useActionError();
  const [pending, run] = useSubmit();
  const [uploading, setUploading] = useState(false);
  // 发帖页和编辑页可能同时留在 DOM 里，id 不能写死
  const uid = useId();
  const schema = useMemo(() => z.object({
    boardId: z.string().min(1, t.validation.board),
    title: z.string().trim().refine(hasText, t.validation.required).max(TITLE_MAX, t.validation.max(TITLE_MAX)),
    content: z.string().trim().refine(hasText, t.validation.required).max(CONTENT_MAX, t.validation.max(CONTENT_MAX)),
    poll: z.custom<PollDraft | null>().superRefine((poll, context) => {
      if (!poll) return;
      const options = optionsOf(poll);
      if (options.length < 2) context.addIssue({ code: "custom", message: t.poll.needTwo });
      else if (new Set(options).size < options.length) context.addIssue({ code: "custom", message: t.poll.same });
    }),
  }), [t]);
  const lead = topic ? `#${topic} ` : "";
  const { register, control, handleSubmit, reset, subscribe, getValues, formState: { errors, isDirty } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { boardId: String(post?.boardId ?? defaultBoardId ?? ""), title: post?.title ?? "", content: post?.content ?? lead, poll: null },
  });
  const [title, content, poll] = useWatch({ control, name: ["title", "content", "poll"] });

  // 新帖边写边存，离开再回来、刷新、断网都还在。改旧帖不存，离开时提醒。
  const draft = post ? null : draftKey(userId, "new-post");
  const safe = draft !== null && canSaveDrafts();
  const restore = useEffectEvent(() => {
    if (!draft || !canSaveDrafts()) return;
    const saved = parseDraft(readDraft(draft));
    const written = saved?.content ?? "";
    const board = defaultBoardId ? String(defaultBoardId) : saved?.boardId ?? "";
    reset({ boardId: [...quick, ...others].some(({ id }) => String(id) === board) ? board : "", title: saved?.title ?? "", content: lead && !splitTopics(written).some((part) => typeof part !== "string" && topicKey(part.name) === topicKey(topic ?? "")) ? lead + written : written, poll: saved?.poll ?? null });
  });
  useEffect(() => { restore(); }, []);
  useEffect(() => {
    if (!draft) return;
    return subscribe({ formState: { values: true }, callback: ({ values }) => writeDraft(draft, hasText(values.title) || (hasText(values.content) && values.content !== lead) || values.poll ? JSON.stringify(values) : "") });
  }, [draft, lead, subscribe]);
  useLeaveWarning(uploading || (isDirty && !pending && !safe));

  const clear = () => {
    const before = getValues();
    reset({ ...before, title: "", content: "", poll: null });
    toast(t.editor.cleared, { action: { label: t.editor.undo, onClick: () => reset(before) } });
  };
  /** 标题写完按回车，接着写正文。 */
  const toContent = (event: KeyboardEvent) => {
    if (event.key !== "Enter" || event.nativeEvent.isComposing || event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    document.getElementById(`${uid}-content`)?.focus();
  };

  const submit = handleSubmit((values) => !uploading && run(async () => {
    const result = post
      ? await attempt(updatePost({ id: post.id, title: values.title, content: values.content }))
      : await attempt(publishPost({ boardId: Number(values.boardId), title: values.title, content: values.content, ...(values.poll && { poll: { ...values.poll, options: optionsOf(values.poll) } }) }));
    if (!result.ok) return showError(result, () => void submit());
    toast.success(post ? t.thread.saved : t.thread.posted);
    if (!post) reset({ boardId: values.boardId, title: "", content: "", poll: null });
    router.push(`/post/${post ? post.id : result.data}`);
  }));

  return (
    <form onSubmit={submit} noValidate className="panel space-y-5 p-5 pb-0 sm:p-7 sm:pb-0">
      {!post && (
        <div className="space-y-1.5">
          <p id={`${uid}-board-label`} className="text-sm font-semibold">{t.editor.chooseBoard}</p>
          <Controller control={control} name="boardId" render={({ field }) => (
            <BoardPicker ref={field.ref} id={`${uid}-board`} value={field.value} onChange={field.onChange} quick={quick} others={others} invalid={!!errors.boardId} describedBy={errors.boardId && `${uid}-board-error`} />
          )} />
          {errors.boardId && <p id={`${uid}-board-error`} role="alert" className="text-sm font-semibold text-danger">{errors.boardId.message}</p>}
        </div>
      )}
      <Field id={`${uid}-title`} label={t.editor.title} error={errors.title?.message}>
        <div className="relative">
          <Input id={`${uid}-title`} placeholder={t.editor.titleHint} autoFocus={!post} onKeyDown={toContent} enterKeyHint="next" autoComplete="off" aria-invalid={!!errors.title} aria-describedby={errors.title && `${uid}-title-error`} inputClassName="pr-16 text-lg font-bold" {...register("title")} />
          <span aria-hidden className="absolute inset-y-0 right-3 grid place-items-center text-xs text-muted tabular-nums">{title.length} / {TITLE_MAX}</span>
        </div>
      </Field>
      <Controller control={control} name="content" render={({ field }) => (
        <Field id={`${uid}-content`} label={t.editor.content} error={errors.content?.message}>
          <LazyMarkdownEditor id={`${uid}-content`} label={t.editor.content} value={field.value} onChange={field.onChange} onSubmit={submit} maxLength={CONTENT_MAX}
            placeholder={t.editor.contentHint} invalid={!!errors.content} describedBy={errors.content && `${uid}-content-error`} onBusy={setUploading} tall />
        </Field>
      )} />
      {!post && <Controller control={control} name="poll" render={({ field }) => <PollEditor value={field.value} onChange={field.onChange} error={errors.poll?.message as string | undefined} />} />}
      {/* 一直贴在屏幕底部，写多长都不用往下滑就能发 */}
      {/* 往下多伸 10px：贴着屏幕底时，底边的起伏在屏幕外面，不会漏出后面的正文 */}
      <div className="ripple-over panel-foot sticky -bottom-2.5 z-10 -mx-5 flex items-center justify-end gap-2 px-5 pt-3 pb-[calc(1.375rem+env(safe-area-inset-bottom))] sm:-mx-7 sm:px-7">
        {safe && (hasText(title) || hasText(content) || poll) && (
          <p className="mr-auto text-sm text-muted">{t.editor.autosaved}<button type="button" onClick={clear} className="ml-1 rounded-drop px-2 py-1.5 font-semibold underline-offset-4 hover:text-ink hover:underline">{t.editor.clear}</button></p>
        )}
        <Button variant="ghost" className="max-md:hidden" onClick={() => router.back()}>{t.editor.cancel}</Button>
        <Button type="submit" variant="signal" pending={pending} disabled={uploading}>{post ? t.editor.save : t.editor.publish}</Button>
      </div>
    </form>
  );
}

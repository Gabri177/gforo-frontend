"use client";

import { VenetianMask } from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useId, useMemo, useState, type KeyboardEvent } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { LazyMarkdownEditor } from "@/components/editor/lazy-editor";
import { cameFrom } from "@/components/shell/use-back";
import { playForm } from "@/components/play/forms";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { useActionError } from "@/components/use-action-error";
import { useLeaveWarning } from "@/components/use-leave-warning";
import { useSubmit } from "@/components/use-submit";
import { publishPost, updatePost } from "@/lib/actions/forum";
import { attempt } from "@/lib/attempt";
import { canSaveDrafts, draftKey, readDraft, writeDraft } from "@/lib/drafts";
import { useDictionary, useLang } from "@/lib/i18n/client";
import { capsuleProblem, pickedTime, toLocalInput } from "@/lib/capsule";
import { readingWords } from "@/lib/i18n/features/reading";
import { extrasWords } from "@/lib/i18n/features/extras";
import type { PollDraft } from "@/lib/poll";
import { splitTopics, topicKey } from "@/lib/topics";
import { hasText } from "@/lib/utils";
import { BoardPicker, type BoardChoice } from "./board-picker";
import { hasExtras, NO_EXTRAS, PostExtras, type Extras } from "./post-extras";

const TITLE_MAX = 50;
const CONTENT_MAX = 5000;

type Values = { boardId: string; title: string; content: string; extras: Extras };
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
  /** 从时间胶囊那一页来的，直接打开胶囊 */
  capsule?: boolean;
};

function parseDraft(saved: string): Values | null {
  try {
    const { boardId, title, content, extras: kept, poll: older } = JSON.parse(saved);
    // 以前的草稿里投票直接写在外面
    const poll = kept?.poll ?? older;
    const form = playForm(kept?.play?.kind);
    return {
      boardId: String(boardId ?? ""), title: String(title ?? ""), content: String(content ?? ""),
      extras: {
        poll: Array.isArray(poll?.options) && poll.options.length > 1 ? { options: poll.options.map(String), multiple: !!poll.multiple, days: Number(poll.days) || 0 } : null,
        // 每种玩法都以自己的初始样子打底，草稿里少了什么也不会出错
        play: form ? { kind: form.kind, setting: { ...(form.start() as object), ...(typeof kept.play.setting === "object" ? kept.play.setting : null) } } : null,
        openTime: typeof kept?.openTime === "string" && !Number.isNaN(Date.parse(kept.openTime)) ? kept.openTime : "",
      },
    };
  } catch {
    return null;
  }
}

export function PostForm({ userId, quick = [], others = [], post, defaultBoardId, topic, capsule = false }: Props) {
  const t = useDictionary();
  const lang = useLang();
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
    extras: z.custom<Extras>().superRefine(({ poll, play, openTime }, context) => {
      const wrong = (message: string) => context.addIssue({ code: "custom", message });
      if (poll) {
        const options = optionsOf(poll);
        if (options.length < 2) wrong(t.poll.needTwo);
        else if (new Set(options).size < options.length) wrong(t.poll.same);
      }
      const problem = play && playForm(play.kind)?.check(play.setting, lang);
      if (problem) wrong(problem);
      const time = openTime && capsuleProblem(openTime);
      if (time) wrong(extrasWords[lang][time]);
    }),
  }), [t, lang]);
  const lead = topic ? `#${topic} ` : "";
  const { register, control, handleSubmit, reset, subscribe, getValues, formState: { errors, isDirty } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { boardId: String(post?.boardId ?? defaultBoardId ?? ""), title: post?.title ?? "", content: post?.content ?? lead, extras: NO_EXTRAS },
  });
  const [title, content, extras, boardId] = useWatch({ control, name: ["title", "content", "extras", "boardId"] });
  const boards = useMemo(() => [...quick, ...others], [quick, others]);
  const anonymous = boards.find(({ id }) => String(id) === boardId)?.anonymous === true;

  // 新帖边写边存，离开再回来、刷新、断网都还在。只挑了胶囊的日子、一个字没写的不算。改旧帖不存，离开时提醒。
  const draft = post ? null : draftKey(userId, "new-post");
  const safe = draft !== null && canSaveDrafts();
  const restore = useEffectEvent(() => {
    if (!draft) return;
    const saved = canSaveDrafts() ? parseDraft(readDraft(draft)) : null;
    const start = capsule ? { ...NO_EXTRAS, openTime: toLocalInput(pickedTime("month")) } : NO_EXTRAS;
    const written = saved?.content ?? "";
    const board = defaultBoardId ? String(defaultBoardId) : saved?.boardId ?? "";
    reset({ boardId: [...quick, ...others].some(({ id }) => String(id) === board) ? board : "", title: saved?.title ?? "", content: lead && !splitTopics(written).some((part) => typeof part !== "string" && topicKey(part.name) === topicKey(topic ?? "")) ? lead + written : written, extras: saved && hasExtras(saved.extras) ? saved.extras : start });
  });
  useEffect(() => { restore(); }, []);
  useEffect(() => {
    if (!draft) return;
    return subscribe({ formState: { values: true }, callback: ({ values }) => writeDraft(draft, hasText(values.title) || (hasText(values.content) && values.content !== lead) || values.extras.poll || values.extras.play ? JSON.stringify(values) : "") });
  }, [draft, lead, subscribe]);
  useLeaveWarning(uploading || (isDirty && !pending && !safe));

  const clear = () => {
    const before = getValues();
    reset({ ...before, title: "", content: "", extras: NO_EXTRAS });
    toast(t.editor.cleared, { action: { label: t.editor.undo, onClick: () => reset(before) } });
  };
  /** 标题写完按回车，接着写正文。 */
  const toContent = (event: KeyboardEvent) => {
    if (event.key !== "Enter" || event.nativeEvent.isComposing || event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    document.getElementById(`${uid}-content`)?.focus();
  };

  const submit = handleSubmit((values) => !uploading && run(async () => {
    const { poll, play, openTime } = values.extras;
    const result = post
      ? await attempt(updatePost({ id: post.id, title: values.title, content: values.content }))
      : await attempt(publishPost({ boardId: Number(values.boardId), title: values.title, content: values.content,
        ...(poll && { poll: { ...poll, options: optionsOf(poll) } }),
        ...(play && { play: { kind: play.kind, setting: playForm(play.kind)?.send?.(play.setting) ?? play.setting } }),
        ...(openTime && { openTime: new Date(openTime).toISOString() }),
      }));
    if (!result.ok) return showError(result, () => void submit());
    if (!openTime) toast.success(post ? t.thread.saved : t.thread.posted);
    if (!post) reset({ boardId: values.boardId, title: "", content: "", extras: NO_EXTRAS });
    // 从帖子点“编辑”进来的，退回那一页就好，不然按返回会看到同一个帖子两遍
    if (post && cameFrom(`/post/${post.id}`)) return router.back();
    // 替换掉发帖页：再按返回，是回到来的地方，不是一张空的发帖页
    router.replace(openTime ? `/capsules#c-${result.data}` : `/post/${post ? post.id : result.data}`);
  }));

  return (
    <form onSubmit={submit} noValidate className="panel space-y-5 p-5 pb-0 sm:p-7 sm:pb-0">
      {!post && (
        <div className="space-y-1.5">
          <p id={`${uid}-board-label`} className="text-sm font-semibold">{t.editor.chooseBoard}</p>
          <Controller control={control} name="boardId" render={({ field }) => (
            <BoardPicker ref={field.ref} id={`${uid}-board`} value={field.value} onChange={field.onChange} quick={quick} others={others} invalid={!!errors.boardId} describedBy={errors.boardId && `${uid}-board-error`} />
          )} />
          {anonymous && <p key="anonymous" className="unfold"><span className="flex min-h-0 items-start gap-2 pt-1 text-sm text-muted"><VenetianMask className="mt-0.5 size-4 shrink-0 text-(--line-6)" aria-hidden />{readingWords[lang].anonymousBoard}</span></p>}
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
      {!post && <Controller control={control} name="extras" render={({ field }) => <PostExtras value={field.value} onChange={field.onChange} error={errors.extras?.message as string | undefined} anonymous={anonymous} />} />}
      {/* 一直贴在屏幕底部，写多长都不用往下滑就能发 */}
      {/* 往下多伸 10px：贴着屏幕底时，底边的起伏在屏幕外面，不会漏出后面的正文 */}
      <div className="ripple-over panel-foot sticky -bottom-2.5 z-10 -mx-5 flex items-center justify-end gap-2 px-5 pt-3 pb-[calc(1.375rem+env(safe-area-inset-bottom))] sm:-mx-7 sm:px-7">
        {safe && (hasText(title) || hasText(content) || hasExtras(extras)) && (
          <p className="mr-auto text-sm text-muted">{t.editor.autosaved}<button type="button" onClick={clear} className="ml-1 rounded-drop px-2 py-1.5 font-semibold underline-offset-4 hover:text-ink hover:underline">{t.editor.clear}</button></p>
        )}
        <Button variant="ghost" className="max-md:hidden" onClick={() => router.back()}>{t.editor.cancel}</Button>
        <Button type="submit" variant="signal" pending={pending} disabled={uploading}>{post ? t.editor.save : extras.openTime ? extrasWords[lang].bury : t.editor.publish}</Button>
      </div>
    </form>
  );
}

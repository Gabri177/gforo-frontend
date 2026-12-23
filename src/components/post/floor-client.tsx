"use client";

import { Ellipsis, Flag, MessageCircle, Pencil, Pin, Star, Trash2, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DropdownMenu } from "radix-ui";
import { createContext, use, useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { toast } from "sonner";
import { LazyMarkdownEditor } from "@/components/editor/lazy-editor";
import { menuItemStyles, menuStyles } from "@/components/shell/account-menu";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Area } from "@/components/ui/field";
import { useActionError } from "@/components/use-action-error";
import { useIntent } from "@/components/use-intent";
import { useLeaveWarning } from "@/components/use-leave-warning";
import { useSubmit } from "@/components/use-submit";
import { setPostType } from "@/lib/actions/admin";
import { deleteComment, deletePost, replyInFloor, updateComment } from "@/lib/actions/forum";
import type { ActionResult } from "@/lib/actions/run";
import { attempt } from "@/lib/attempt";
import { drain, glow, welcome } from "@/lib/motion";
import { canSaveDrafts, draftKey, useDraft } from "@/lib/drafts";
import { useDictionary } from "@/lib/i18n/client";
import { rememberIntent } from "@/lib/intent";
import { cn, hasText } from "@/lib/utils";
import { isFeatured, isPinned } from "@/lib/api/types";
import { actionStyles } from "./like-button";
import { ReportDialog } from "./report-dialog";

/** 编辑已有内容时光标放在末尾；autoFocus 默认停在开头。 */
const caretToEnd = (element: HTMLTextAreaElement | null) => element?.setSelectionRange(element.value.length, element.value.length);

type Mode =
  | { kind: "idle" }
  | { kind: "edit"; commentId: number }
  | { kind: "reply"; mentionId: number; notifyId: number | null; name: string | null };

const replyIntent = (postId: number, floorId: number | null, mentionId: number) => `reply-${postId}-${floorId ?? "op"}-${mentionId}`;

type FloorContextValue = {
  postId: number; floorId: number | null; userId: number; mode: Mode; setMode: (mode: Mode) => void;
  /** 自己刚在这一层回复了，新的那条出现时要滚过去。别人的新回复不滚，免得正看着的地方跳走 */
  postedRef: RefObject<boolean>;
};
const FloorContext = createContext<FloorContextValue | null>(null);

function useFloor() {
  const value = use(FloorContext);
  if (!value) throw new Error("useFloor must be used inside FloorProvider");
  return value;
}

/** 一层楼里同一时间只打开一个输入框。floorId 为 null 表示主楼。 */
export function FloorProvider({ postId, floorId, userId, children }: { postId: number; floorId: number | null; userId: number; children: ReactNode }) {
  const [mode, setMode] = useState<Mode>({ kind: "idle" });
  const postedRef = useRef(false);
  return <FloorContext value={{ postId, floorId, userId, mode, setMode, postedRef }}>{children}</FloorContext>;
}

type FormProps = {
  id: string; label: string; initial?: string; markdown: boolean; maxLength: number; submitLabel: string; successText: string;
  submit: (content: string) => Promise<ActionResult>; onClose: () => void;
  /** 传了就由外面保管草稿，关掉再打开还在。 */
  onDraft?: (content: string) => void;
};

function CommentForm({ id, label, initial = "", markdown, maxLength, submitLabel, successText, submit, onClose, onDraft }: FormProps) {
  const t = useDictionary();
  const showError = useActionError();
  const [content, setText] = useState(initial);
  const [original] = useState(initial);
  const [pending, run] = useSubmit();
  const [uploading, setUploading] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const valid = hasText(content) && !uploading && content.length <= maxLength;
  const setContent = (text: string) => { setText(text); onDraft?.(text); };
  useLeaveWarning(uploading || (onDraft ? hasText(content) && !canSaveDrafts() : content !== original));

  const send = () => {
    if (!valid) return;
    run(async () => {
      const result = await attempt(submit(content.trim()));
      if (!result.ok) return showError(result, send);
      toast.success(successText);
      // 改完的那一段亮一下。新回复由 ReplyList 负责
      if (!onDraft) glow(form.current?.closest(".floor"));
      onDraft?.("");
      onClose();
    });
  };
  const onSubmit = (event: FormEvent) => { event.preventDefault(); send(); };
  const onKeyDown = (event: KeyboardEvent) => {
    // 输入法选字时按 Esc 只是取消选字；改了一半的内容也不能一按就没
    if (event.key === "Escape" && !event.nativeEvent.isComposing && (onDraft || content === original)) onClose();
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) { event.preventDefault(); send(); }
  };

  return (
    <form ref={form} onSubmit={onSubmit} className="sheet space-y-2.5 [--radix-popper-transform-origin:0_0]">
      {markdown ? (
        <LazyMarkdownEditor id={id} label={label} value={content} onChange={setContent} onSubmit={send} maxLength={maxLength} onBusy={setUploading} autoFocus />
      ) : (
        <div>
          <Area ref={caretToEnd} id={id} aria-label={label} placeholder={label} value={content} onChange={(event) => setContent(event.target.value)} onKeyDown={onKeyDown}
            autoFocus rows={3} aria-invalid={content.length > maxLength || undefined} />
          <p className={cn("mt-1 text-right text-xs text-muted tabular-nums", content.length > maxLength && "font-bold text-danger")}>{content.length} / {maxLength}</p>
        </div>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onClose}>{t.editor.cancel}</Button>
        <Button type="submit" variant="signal" size="sm" disabled={!valid} pending={pending}>{submitLabel}</Button>
      </div>
    </form>
  );
}

/** 平时显示服务端渲染好的内容，编辑时换成输入框。 */
export function EditableContent({ commentId, raw, nested, children }: { commentId: number; raw: string; nested: boolean; children: ReactNode }) {
  const t = useDictionary();
  const { mode, setMode } = useFloor();
  if (mode.kind !== "edit" || mode.commentId !== commentId) return children;
  return (
    <CommentForm id={`edit-${commentId}`} label={t.thread.edit} initial={raw} markdown={!nested} maxLength={nested ? 500 : 2000}
      submitLabel={t.editor.save} successText={t.thread.saved}
      submit={(content) => updateComment(commentId, content, nested)} onClose={() => setMode({ kind: "idle" })} />
  );
}

const FIRST_REPLIES = 5;
const MORE_REPLIES = 20;

function onHashChange(listener: () => void) {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
}

/** 楼内回复。先显示几条，一次再多看一些，看完可以收起。 */
export function ReplyList({ ids, items }: { ids: number[]; items: ReactNode[] }) {
  const t = useDictionary();
  const root = useRef<HTMLDivElement>(null);
  const [chosen, setChosen] = useState(FIRST_REPLIES);
  const [count, setCount] = useState(items.length);
  if (items.length !== count) {
    setCount(items.length);
    // 新回复排在最后，发出后要能看到
    if (items.length > count) setChosen(items.length);
  }
  // 网址里写了 #r-回复编号（从通知点进来）时，直接展开到那一条，再滚过去
  const hash = useSyncExternalStore(onHashChange, () => window.location.hash, () => "");
  const [followed, setFollowed] = useState(true);
  const linked = followed ? ids.findIndex((id) => hash === `#r-${id}`) : -1;
  const shown = Math.max(chosen, linked + 1);
  const linkedId = linked < 0 ? null : ids[linked];
  useEffect(() => {
    if (!linkedId) return;
    const element = root.current?.querySelector<HTMLElement>(`#r-${linkedId}`);
    element?.scrollIntoView({ block: "center", behavior: "instant" });
    glow(element, 1800);
  }, [linkedId]);
  const { postedRef } = useFloor();
  const newest = ids[ids.length - 1];
  useEffect(() => {
    if (postedRef.current) welcome(`#r-${newest}`);
    postedRef.current = false;
  }, [newest, postedRef]);
  const left = items.length - shown;
  const collapse = () => {
    setChosen(FIRST_REPLIES);
    setFollowed(false);
    root.current?.closest("article")?.scrollIntoView();
  };
  const action = "py-2.5 font-semibold text-link hover:underline";
  return (
    <div ref={root} className="panel inner mt-3 px-4 sm:px-4.5">
      <ul className="py-1.5">{items.slice(0, shown)}</ul>
      {items.length > FIRST_REPLIES && (
        <div className="ripple-over flex items-center gap-3 text-sm">
          {left > 0 && <button type="button" onClick={() => setChosen(shown + MORE_REPLIES)} className={action}>{t.thread.showReplies(Math.min(MORE_REPLIES, left))}</button>}
          {left > MORE_REPLIES && <span className="text-muted">{t.thread.repliesLeft(left)}</span>}
          {shown > FIRST_REPLIES && <button type="button" onClick={collapse} className={cn(action, "ml-auto")}>{t.thread.collapse}</button>}
        </div>
      )}
    </div>
  );
}

/** 楼内回复框，出现在这一层的最下面。 */
export function ReplySlot() {
  const t = useDictionary();
  const { postId, floorId, userId, mode, setMode, postedRef } = useFloor();
  // 换一个人回复、关掉再打开，或者离开这个页面，写了一半的内容都还在
  const [draft, setDraft] = useDraft(draftKey(userId, floorId === null ? `post-${postId}-op` : `floor-${floorId}`));
  if (mode.kind !== "reply") return null;
  const label = mode.name ? t.thread.replyTo(mode.name) : t.thread.commentOn;
  const submit = async (content: string) => {
    postedRef.current = true;
    const result = await attempt(replyInFloor({ postId, floorId, mentionId: mode.mentionId, notifyId: mode.notifyId, content }));
    if (!result.ok) postedRef.current = false;
    return result;
  };
  return (
    <div className="mt-3">
      <CommentForm key={`${mode.mentionId}-${mode.notifyId}`} id={`reply-${floorId ?? "g"}`} label={label} initial={draft} onDraft={setDraft} markdown={false} maxLength={500}
        submitLabel={t.thread.postReply} successText={t.thread.replied}
        submit={submit}
        onClose={() => setMode({ kind: "idle" })} />
    </div>
  );
}

type ReplyButtonProps = { label: string; mentionId: number; notifyId: number | null; name: string | null; loginHref: string | null };

export function ReplyButton({ label, mentionId, notifyId, name, loginHref }: ReplyButtonProps) {
  const { postId, floorId, setMode } = useFloor();
  const intent = replyIntent(postId, floorId, mentionId);
  const reply = () => setMode({ kind: "reply", mentionId, notifyId, name });
  // 没登录时点的“回复”，登录回来后直接打开输入框
  useIntent(intent, !loginHref, reply);
  const content = <><MessageCircle className="size-[18px]" aria-hidden />{label}</>;
  if (loginHref) return <Link href={loginHref} data-ask="reply" data-intent={intent} onClick={() => rememberIntent(intent)} className={actionStyles}>{content}</Link>;
  return <button type="button" className={actionStyles} onClick={reply}>{content}</button>;
}

function MenuItem({ label, icon: Icon, onSelect, className }: { label: string; icon: LucideIcon; onSelect: () => void; className?: string }) {
  return <DropdownMenu.Item className={cn(menuItemStyles, className)} onSelect={onSelect}><Icon className={cn("size-4", !className && "text-muted")} aria-hidden />{label}</DropdownMenu.Item>;
}

type MoreMenuProps = {
  kind: "post" | "comment"; id: number; canEdit: boolean; canDelete: boolean; isOwn: boolean; canFeature: boolean; canReport: boolean;
  /** 现在是不是置顶、精华 */
  type?: number | null;
  /** 删除帖子后回到哪里 */
  afterDelete?: string;
};

export function MoreMenu({ kind, id, canEdit, canDelete, isOwn, canFeature, canReport, type = 0, afterDelete = "/" }: MoreMenuProps) {
  const t = useDictionary();
  const router = useRouter();
  const showError = useActionError();
  const { setMode } = useFloor();
  const [confirming, setConfirming] = useState(false);
  const [reporting, setReporting] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const [pending, run] = useSubmit();
  if (!canEdit && !canDelete && !canFeature && !canReport) return null;

  const edit = () => (kind === "post" ? router.push(`/post/${id}/edit`) : setMode({ kind: "edit", commentId: id }));
  const remove = () => run(async () => {
    // 删回复时，那一条马上收起来；没删成再放回去
    const restore = kind === "comment" ? drain(trigger.current?.closest<HTMLElement>(".floor") ?? null) : () => {};
    const result = await attempt(kind === "post" ? deletePost(id, !isOwn) : deleteComment(id, !isOwn));
    setConfirming(false);
    if (!result.ok) {
      restore();
      return showError(result);
    }
    toast.success(t.thread.deleted);
    if (kind === "post") router.replace(afterDelete);
  }, () => { if (kind === "comment") setConfirming(false); });
  const [pinned, featured] = [isPinned(type), isFeatured(type)];
  const mark = (pin: boolean, feature: boolean, done: string) => run(async () => {
    const result = await attempt(setPostType(id, (pin ? 1 : 0) + (feature ? 2 : 0)));
    if (!result.ok) return showError(result);
    toast.success(done);
    glow(trigger.current?.closest(".panel"));
  });

  return (
    <>
      <DropdownMenu.Root modal={false}>
        <DropdownMenu.Trigger ref={trigger} aria-label={t.thread.more} className={cn(actionStyles, "w-9 justify-center px-0")}><Ellipsis className="size-4" aria-hidden /></DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content align="end" sideOffset={4} className={cn(menuStyles, "min-w-36")}>
            {canEdit && <MenuItem label={t.thread.edit} icon={Pencil} onSelect={edit} />}
            {canFeature && <MenuItem label={pinned ? t.admin.unpin : t.admin.pin} icon={Pin} onSelect={() => mark(!pinned, featured, pinned ? t.admin.unpinned : t.admin.pinned)} />}
            {canFeature && <MenuItem label={featured ? t.admin.unfeature : t.admin.feature} icon={Star} onSelect={() => mark(pinned, !featured, featured ? t.admin.unfeatured : t.admin.featured)} />}
            {canReport && <MenuItem label={t.report.action} icon={Flag} onSelect={() => setReporting(true)} />}
            {canDelete && <MenuItem label={t.thread.delete} icon={Trash2} onSelect={() => setConfirming(true)} className="text-danger" />}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      <ConfirmDialog open={confirming} onOpenChange={setConfirming} pending={pending} onConfirm={remove} action={t.thread.delete}
        title={kind === "post" ? t.thread.deletePostTitle : t.thread.deleteCommentTitle}
        body={kind === "post" ? t.thread.deletePostBody : t.thread.deleteCommentBody} />
      {canReport && <ReportDialog kind={kind} id={id} open={reporting} onOpenChange={setReporting} />}
    </>
  );
}

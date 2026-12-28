"use client";

import { ChevronDown, MessageCircle, PencilLine, VenetianMask } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type KeyboardEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { Heading } from "@/components/ui/heading";
import { LazyMarkdownEditor, usePreloadEditor } from "@/components/editor/lazy-editor";
import { iconButtonStyles } from "@/components/shell/styles";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useAboveKeyboard } from "@/components/use-above-keyboard";
import { useActionError } from "@/components/use-action-error";
import { useIntent } from "@/components/use-intent";
import { useLeaveWarning } from "@/components/use-leave-warning";
import { useSubmit } from "@/components/use-submit";
import { replyToPost } from "@/lib/actions/forum";
import { attempt } from "@/lib/attempt";
import { canSaveDrafts, draftKey, useDraft } from "@/lib/drafts";
import { floorHref, type Building } from "@/lib/floors";
import { useDictionary, useLang } from "@/lib/i18n/client";
import { readingWords } from "@/lib/i18n/features/reading";
import { Mark } from "@/components/ui/mark";
import { welcome } from "@/lib/motion";
import { forgetIntent, rememberIntent } from "@/lib/intent";
import { cn, hasText, toPlainText, withNext } from "@/lib/utils";
import { WRITING_IN_FLOOR } from "./floor-client";

const MAX = 2000;

/** 贴在屏幕底部的一条，读到哪一层都能马上回复。children 放点赞和选楼层。 */
function Dock({ expanded = false, children }: { expanded?: boolean; children: ReactNode }) {
  return (
    <div className={cn("dock fixed inset-x-0 bottom-0 z-20 pt-2 md:sticky md:bottom-4 md:mt-5", // 手机上写回复时盖住顶栏，键盘和 @ 的列表都在时，“收起”才不会被挡住
      expanded ? "max-md:z-35" : "pointer-events-none",
      // 下面的文字渐渐淡掉，不会从缝里露出半行
      "md:before:absolute md:before:inset-x-0 md:before:-bottom-4 md:before:h-16 md:before:bg-linear-to-t md:before:from-bg")}>
      <div className={cn("shore-top pointer-events-auto relative max-md:bg-surface max-md:pb-[env(safe-area-inset-bottom)] max-md:[filter:drop-shadow(0_-1px_0_var(--rule))_drop-shadow(0_-8px_16px_rgb(25_26_23/0.06))]",
        expanded ? "sheet isolate" : "isolate")}>
        {expanded
          ? <div aria-hidden className="panel lifted absolute inset-0 -z-1 max-md:hidden" />
          : <div aria-hidden className="afloat absolute inset-0 -z-1 max-md:hidden"><div className="size-full rounded-stream bg-surface" /></div>}
        {children}
      </div>
    </div>
  );
}

type Props = { building: Building; /** 匿名板块：不放自己的头像，提醒这里是匿名的 */ anonymous?: boolean; /** 现在一共几层。只看楼主时不知道，是 null */ total: number | null; /** 玩法想说的一句话，比如“你站在正方” */ hint?: ReactNode; me: { id: number; name: string; avatar: string | null }; children: ReactNode };

/** 平时是一条“写一条回复”，点了就地展开成编辑框。收起时草稿还在。 */
export function ReplyDock({ building, anonymous = false, total: known, hint, me, children }: Props) {
  const t = useDictionary();
  const w = readingWords[useLang()];
  const router = useRouter();
  const showError = useActionError();
  const [open, setOpen] = useState(false);
  const [content, setContent] = useDraft(draftKey(me.id, `post-${building.postId}`));
  const [pending, submit] = useSubmit();
  const [uploading, setUploading] = useState(false);
  const sheet = useAboveKeyboard(open);
  const drafted = hasText(content);
  const valid = drafted && !uploading && content.length <= MAX;
  useLeaveWarning(uploading || (drafted && !canSaveDrafts()));
  usePreloadEditor();
  // 没登录时点的“登录后就能回复”，登录回来后直接打开输入框
  useIntent(`dock-${building.postId}`, true, () => setOpen(true));

  // 草稿还在，点开就能接着写
  useEffect(() => {
    const close = () => setOpen(false);
    addEventListener(WRITING_IN_FLOOR, close);
    return () => removeEventListener(WRITING_IN_FLOOR, close);
  }, []);

  const send = () => {
    if (!valid) return;
    submit(async () => {
      const result = await attempt(replyToPost({ postId: building.postId, content: content.trim() }));
      if (!result.ok) return showError(result, send);
      setContent("");
      setOpen(false);
      const total = result.data ?? (known ?? 0) + 1;
      const href = floorHref({ ...building, total }, total);
      // 新的一层就在这一页时滚过去；不在的话留在原处，看到一半的人不会丢了位置
      if (href.split("#")[0] === location.pathname + location.search) {
        toast.success(t.thread.replied);
        history.replaceState(history.state, "", href);
        welcome(`#f-${total}`);
      } else {
        toast.success(t.thread.repliedAt(total), { duration: 5000, action: { label: t.thread.goSee, onClick: () => router.push(href) } });
      }
    });
  };
  const onKeyDown = (event: KeyboardEvent) => {
    // 输入法选字时按 Esc 只是取消选字
    if (event.key === "Escape" && !event.nativeEvent.isComposing) setOpen(false);
  };

  if (!open) {
    return (
      <Dock>
        <div className="flex items-center gap-1.5 p-2">
          {anonymous ? <Mark icon={VenetianMask} tone={6} className="size-10 max-sm:hidden" /> : <Avatar src={me.avatar} name={me.name} className="size-10 max-sm:hidden" />}
          <button type="button" onClick={() => setOpen(true)} className="flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-stream bg-raised px-4 text-left text-muted transition-colors hover:text-ink">
            <PencilLine className="size-[18px] shrink-0 sm:hidden" aria-hidden />
            <span className="truncate">{drafted ? t.thread.draft(toPlainText(content) || t.files.attached) : anonymous ? w.anonymousReply : t.thread.writeReply}</span>
          </button>
          {children}
        </div>
      </Dock>
    );
  }
  return (
    <Dock expanded>
      <form ref={sheet} onSubmit={(event) => { event.preventDefault(); send(); }} onKeyDown={onKeyDown} className="p-3 sm:p-4">
        <div className="mb-2 flex items-center justify-between pl-2">
          <Heading icon={MessageCircle} tone={3}>{t.thread.replyTitle}</Heading>
          <button type="button" onClick={() => setOpen(false)} aria-label={t.thread.collapse} title={t.thread.collapse} className={iconButtonStyles}><ChevronDown className="size-5" aria-hidden /></button>
        </div>
        {hint}
        <LazyMarkdownEditor id="reply-post" label={t.thread.writeReply} value={content} onChange={setContent} onSubmit={send} maxLength={MAX} placeholder={t.editor.replyHint} autoFocus onBusy={setUploading}
          action={<Button type="submit" variant="signal" disabled={!valid} pending={pending}>{t.thread.postReply}</Button>} />
      </form>
    </Dock>
  );
}

/** 没登录时，同一个位置写着登录后就能回复，点了去登录。 */
export function GuestDock({ postId, page, children }: { postId: number; page: string; children: ReactNode }) {
  const t = useDictionary();
  // 去了登录页又退回来，说明不打算做了
  useEffect(forgetIntent, []);
  return (
    <Dock>
      <div className="flex items-center gap-1.5 p-2">
        <Link href={withNext("/login", page)} data-ask="reply" data-intent={`dock-${postId}`} onClick={() => rememberIntent(`dock-${postId}`)} className="tint-signal flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-stream px-4 font-medium">
          <PencilLine className="size-[18px] shrink-0" aria-hidden /><span className="truncate">{t.thread.loginToReply}</span>
        </Link>
        {children}
      </div>
    </Dock>
  );
}

/** 账号没有回复权限时，只留点赞和选楼层。 */
export function QuietDock({ why, children }: { /** 为什么不能回复 */ why: string; children: ReactNode }) {
  return <Dock><div className="flex items-center gap-1.5 p-2"><p className="min-w-0 flex-1 line-clamp-3 px-3 text-sm leading-snug text-muted wrap-anywhere">{why}</p>{children}</div></Dock>;
}

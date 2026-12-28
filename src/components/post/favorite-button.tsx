"use client";

import { Bell, Bookmark, BookmarkX, Check, UserRoundPen } from "lucide-react";
import Link from "next/link";
import { Popover } from "radix-ui";
import { useState } from "react";
import { toast } from "sonner";
import { menuItemStyles } from "@/components/shell/styles";
import { Splash } from "@/components/ui/liquid";
import { useActionError } from "@/components/use-action-error";
import { useIntent } from "@/components/use-intent";
import { setFavorite } from "@/lib/actions/social";
import { attempt } from "@/lib/attempt";
import { useDictionary, useLang } from "@/lib/i18n/client";
import { readingWords } from "@/lib/i18n/features/reading";
import { rememberIntent } from "@/lib/intent";
import { switchLike, useLiked } from "@/lib/likes";
import { cn } from "@/lib/utils";
import { actionStyles } from "./like-button";

type Props = { id: number; favorite: boolean; /** 现在只提醒楼主的更新 */ onlyAuthor: boolean; /** 自己的帖子：楼主就是自己，不用选提醒哪些 */ own: boolean; loginHref: string | null };

/** 收藏帖子，点一下就存好；同时冒出一小块，可以改成只提醒楼主的更新，不管它也行。已经收藏的再点，在这一小块里取消。窄屏上只留图标。 */
export function FavoriteButton({ id, favorite, onlyAuthor, own, loginHref }: Props) {
  const t = useDictionary();
  const w = readingWords[useLang()];
  const showError = useActionError();
  const key = `favorite-${id}`;
  const shown = useLiked(key, favorite);
  const [author, setAuthor] = useState(onlyAuthor);
  const [open, setOpen] = useState(false);
  const [splashes, setSplashes] = useState(0);
  const styles = cn(actionStyles, "max-sm:w-10 max-sm:justify-center max-sm:px-0");
  const label = <span className="max-sm:sr-only">{t.thread.favorite}</span>;
  const toggle = () => {
    if (!shown) { setSplashes((times) => times + 1); setAuthor(false); }
    return switchLike(key, shown, async (next) => {
      const result = await attempt(setFavorite(id, next));
      if (!result.ok) showError(result, () => void toggle());
      else toast.success(next ? t.thread.favorited : t.thread.unfavorited, { id: key });
      return result.ok;
    });
  };
  useIntent(key, !loginHref, () => { if (!shown) void toggle(); });

  if (loginHref) return <Link href={loginHref} data-ask="favorite" data-intent={key} onClick={() => rememberIntent(key)} className={styles}><Bookmark className="size-4.5" aria-hidden />{label}</Link>;
  const lively = shown && splashes > 0;
  const face = (
    <>
      <span key={splashes} aria-hidden className={cn("relative grid size-4.5 place-items-center", lively && "plump")}>
        <Bookmark className="size-4.5" />
        {shown && <Bookmark className={cn("absolute inset-0 size-4.5 fill-signal", lively && "pour-in")} />}
        {lively && <Splash />}
      </span>
      {label}
    </>
  );
  const look = cn(styles, shown && "text-award hover:text-award");
  if (own) return <button type="button" onClick={() => void toggle()} aria-pressed={shown} title={shown ? t.thread.unfavorite : t.thread.favorite} className={look}>{face}</button>;

  const pick = async (only: boolean) => {
    if (only === author) return setOpen(false);
    setAuthor(only);
    const result = await attempt(setFavorite(id, true, only));
    if (!result.ok) { setAuthor(!only); return showError(result, () => void pick(only)); }
    toast.success(only ? w.authorOnlyDone : w.allDone, { id: key });
    setOpen(false);
  };
  const choice = (only: boolean, text: string, Icon: typeof Bell) => (
    <button type="button" role="radio" aria-checked={author === only} onClick={() => void pick(only)} className={cn(menuItemStyles, "w-full hover:bg-ink/7")}>
      <Icon className="size-4.5 text-muted" aria-hidden />{text}{author === only && <Check className="pop ml-auto size-4.5" strokeWidth={2.75} aria-hidden />}
    </button>
  );
  return (
    <Popover.Root open={open} onOpenChange={(next) => { setOpen(next); if (next && !shown) void toggle(); }}>
      <Popover.Trigger aria-pressed={shown} title={t.thread.favorite} className={look}>{face}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content side="top" align="start" sideOffset={8} collisionPadding={12} aria-label={w.notify} onOpenAutoFocus={(event) => { if (splashes) event.preventDefault(); }} className="panel sheet z-40 min-w-60 p-1.5 shadow-lift outline-none">
          <div role="radiogroup" aria-label={w.notify}>
            <p className="px-3 pt-2 pb-1 text-sm text-muted">{w.notify}</p>
            {choice(false, w.allReplies, Bell)}
            {choice(true, w.authorOnly, UserRoundPen)}
          </div>
          <div aria-hidden className="ripple-line mx-3 my-0.5" />
          <button type="button" onClick={() => { setOpen(false); void toggle(); }} className={cn(menuItemStyles, "w-full hover:bg-ink/7")}><BookmarkX className="size-4.5 text-muted" aria-hidden />{w.stop}</button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

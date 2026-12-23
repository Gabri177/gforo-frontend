"use client";

import { Bookmark } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Splash } from "@/components/ui/liquid";
import { useActionError } from "@/components/use-action-error";
import { useIntent } from "@/components/use-intent";
import { setFavorite } from "@/lib/actions/social";
import { attempt } from "@/lib/attempt";
import { useDictionary } from "@/lib/i18n/client";
import { rememberIntent } from "@/lib/intent";
import { switchLike, useLiked } from "@/lib/likes";
import { cn } from "@/lib/utils";
import { actionStyles } from "./like-button";

/** 收藏帖子。窄屏上只留图标。 */
export function FavoriteButton({ id, favorite, loginHref }: { id: number; favorite: boolean; loginHref: string | null }) {
  const t = useDictionary();
  const showError = useActionError();
  const key = `favorite-${id}`;
  const shown = useLiked(key, favorite);
  const [splashes, setSplashes] = useState(0);
  const styles = cn(actionStyles, "max-sm:w-10 max-sm:justify-center max-sm:px-0");
  const label = <span className="max-sm:sr-only">{t.thread.favorite}</span>;
  const toggle = () => {
    if (!shown) setSplashes((times) => times + 1);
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
  return (
    <button type="button" onClick={() => void toggle()} aria-pressed={shown} title={shown ? t.thread.unfavorite : t.thread.favorite} className={cn(styles, shown && "text-award hover:text-award")}>
      <span key={splashes} aria-hidden className={cn("relative grid size-4.5 place-items-center", lively && "plump")}>
        <Bookmark className="size-4.5" />
        {shown && <Bookmark className={cn("absolute inset-0 size-4.5 fill-signal", lively && "pour-in")} />}
        {lively && <Splash />}
      </span>
      {label}
    </button>
  );
}

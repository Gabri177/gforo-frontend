"use client";

import { useEffect, useEffectEvent, useRef, useState, type MouseEvent } from "react";
import { useSubmit } from "@/components/use-submit";
import { buttonStyles } from "@/components/ui/button";
import { seeSignedIn } from "@/lib/actions/google";
import { attempt } from "@/lib/attempt";
import { GOOGLE_CHANNEL, googleHref, isGoogleNews, type GoogleNews } from "@/lib/google";
import { useDictionary } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { useEntered, usePlace } from "./place";

/** 谷歌的标志，颜色和形状按它的规定，不能改。 */
export function GoogleLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={cn("size-5 shrink-0", className)}>
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    </svg>
  );
}

/** 这个标签页开了小窗口，正等消息。登录和注册各有一个按钮，等的是同一件事，所以放在外面。 */
let asked = false;

/** 去谷歌办一件事。电脑上开一个小窗口，办完告诉这里；手机上，或者小窗口被拦下时，直接过去再回来。 */
export function useGoogle({ link, onNews }: { /** 给现在的账号连上谷歌 */ link?: boolean; onNews: (news: GoogleNews) => void }) {
  const [waiting, setWaiting] = useState(false);
  const popup = useRef<Window | null>(null);
  const hear = useEffectEvent((news: unknown) => {
    if (!asked || !isGoogleNews(news)) return;
    asked = false;
    setWaiting(false);
    onNews(news);
  });
  useEffect(() => {
    if (!("BroadcastChannel" in window)) return;
    const channel = new BroadcastChannel(GOOGLE_CHANNEL);
    channel.onmessage = ({ data }) => hear(data);
    return () => channel.close();
  }, []);
  // 自己把小窗口关了，按钮要变回来。谷歌的页面有时会让这里以为已经关了，所以消息照样等着
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => { if (popup.current?.closed !== false) setWaiting(false); }, 500);
    return () => clearInterval(timer);
  }, [waiting]);

  /** away：要离开这一页时才问，回来后去哪一页。 */
  const start = (away: () => string) => {
    if (matchMedia("(hover: hover)").matches && "BroadcastChannel" in window) {
      const [width, height] = [480, 700];
      const [left, top] = [screenX + (outerWidth - width) / 2, screenY + Math.max(0, (outerHeight - height) / 2)].map(Math.round);
      popup.current = window.open(googleHref({ way: "popup", link }), GOOGLE_CHANNEL, `popup,width=${width},height=${height},left=${left},top=${top}`);
      if (popup.current) {
        asked = true;
        popup.current.focus();
        return setWaiting(true);
      }
    }
    location.assign(googleHref({ next: away(), link }));
  };
  return { waiting, start };
}

/** 登录和注册最上面的“用谷歌账号继续”。没在后台打开时不出现。 */
export function GoogleEntry({ next, google = false, or }: { next: string; /** 在单独的登录页里，由服务端告诉能不能用 */ google?: boolean; or: string }) {
  const t = useDictionary();
  const place = usePlace();
  const entered = useEntered(next);
  const [pending, run] = useSubmit();
  const { waiting, start } = useGoogle({
    onNews: (news) => {
      // 先把这一页换成登录后的样子，再接着做刚才想做的事
      if (news === "in") run(async () => { await attempt(seeSignedIn()); entered(); });
    },
  });
  if (!(place ? place.google : google)) return null;
  const go = (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (!pending) start(() => (place ? place.away() : next));
  };
  return (
    <div className="mb-5">
      <a href={googleHref({ next })} onClick={go} aria-busy={pending || undefined} className={buttonStyles({ size: "lg", className: "w-full gap-3 font-bold" })}>
        <GoogleLogo /><span aria-live="polite">{pending ? t.login.submitting : waiting ? t.google.waiting : t.google.button}</span>
      </a>
      <p className="mt-5 flex items-center gap-3 text-sm text-muted before:h-px before:flex-1 before:bg-rule after:h-px after:flex-1 after:bg-rule">{or}</p>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, buttonStyles } from "@/components/ui/button";
import { ResultDrop } from "@/components/ui/liquid";
import { GOOGLE_CHANNEL, googleHref, type GoogleNews } from "@/lib/google";
import { useDictionary } from "@/lib/i18n/client";
import { errorText } from "@/lib/i18n/dictionaries";
import { withNext } from "@/lib/utils";
import { AuthHeading } from "./heading";

type Props = { news: GoogleNews | null; /** 没办成时是错误码；taken 是邮箱已经有账号 */ error: number | "taken"; popup: boolean; link: boolean; next: string; email: string };

/** 从谷歌回来的最后一站。办好了就告诉原来的页面，自己关掉；没办成就说清楚接下来怎么办。 */
export function GoogleDone({ news, error, popup, link, next, email }: Props) {
  const t = useDictionary();
  // 浏览器不让关的时候才显示，平时一闪就没了
  const [staying, setStaying] = useState(false);
  useEffect(() => {
    if (!news) return;
    const channel = "BroadcastChannel" in window ? new BroadcastChannel(GOOGLE_CHANNEL) : null;
    channel?.postMessage(news);
    const closing = setTimeout(() => window.close(), 80);
    const stuck = setTimeout(() => setStaying(true), 600);
    return () => { clearTimeout(closing); clearTimeout(stuck); channel?.close(); };
  }, [news]);

  const forum = link ? "/settings" : next;
  if (news) {
    if (!staying) return <p role="status" className="grid h-64 place-items-center text-muted">{t.feed.loading}</p>;
    return (
      <>
        <AuthHeading title={{ in: t.login.signedIn, linked: t.google.linkedShort, closed: t.google.cancelled }[news]} intro={t.google.closeThis} mark={news !== "closed" && <ResultDrop className="size-8" />} />
        <Link href={forum} className={buttonStyles({ variant: "signal", size: "lg", className: "w-full" })}>{t.google.toForum}</Link>
      </>
    );
  }
  const taken = error === "taken";
  const retry = googleHref({ ...(popup && { way: "popup" }), next, link });
  return (
    <>
      <AuthHeading title={taken ? t.google.taken : t.google.failed} intro={taken ? t.google.takenBody(email) : errorText(t, error)} mark={<ResultDrop failed className="size-8" />} />
      <div className="flex flex-wrap gap-3">
        {!taken && <a href={retry} className={buttonStyles({ variant: "signal", size: "lg", className: "flex-1" })}>{t.google.again}</a>}
        {popup
          ? <Button size="lg" variant={taken ? "signal" : "outline"} className="flex-1" onClick={() => window.close()}>{taken ? t.google.usePassword : t.nav.close}</Button>
          : <Link href={link ? "/settings" : withNext("/login", next)} className={buttonStyles({ size: "lg", variant: taken ? "signal" : "outline", className: "flex-1" })}>{link ? t.google.toSettings : t.google.usePassword}</Link>}
      </div>
    </>
  );
}

"use client";

import { AtSign, FileUp, Heart, KeyRound, MessageCircle, PencilLine, UserRoundCheck, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useLang } from "@/lib/i18n/client";
import { tokensWords } from "@/lib/i18n/features/tokens";
import type { TokenUse } from "@/lib/tokens";
import { topicHref } from "@/lib/topics";
import { cn, timeAgo } from "@/lib/utils";

const USES: Record<string, LucideIcon> = { POST: PencilLine, REPLY: MessageCircle, MESSAGE: AtSign, UPLOAD: FileUp, LIKE: Heart, FOLLOW: UserRoundCheck };

/** 代我做过的几件事，新的在前。能点开的，点了去那里。 */
export const Uses = ({ uses, now }: { uses: TokenUse[]; now: number }) => <ol className="min-h-0 space-y-0.5 overflow-hidden pt-1">{uses.map((use, index) => <Use key={index} use={use} now={now} />)}</ol>;

function Use({ use: { action, targetId, detail, createTime }, now }: { use: TokenUse; now: number }) {
  const lang = useLang();
  const w = tokensWords[lang];
  const Icon = USES[action] ?? KeyRound;
  const href = targetId && (action === "MESSAGE" ? `/messages/${targetId}` : action !== "FOLLOW" ? `/post/${targetId}` : null) || (action === "FOLLOW" && detail?.startsWith("#") ? topicHref(detail.slice(1)) : null);
  const text = <><Icon className="size-4 shrink-0 text-muted" aria-hidden /><span className="min-w-0 flex-1 truncate"><span className="text-muted">{w.actions[action] ?? action}</span> <bdi className="font-medium text-ink">{detail}</bdi></span><time dateTime={createTime} className="shrink-0 text-[13px] text-muted">{timeAgo(createTime, lang, now)}</time></>;
  const look = "flex items-center gap-2.5 px-2 py-1.5 text-[15px]";
  return <li>{href ? <Link href={href} prefetch={false} className={cn(look, "wash")}>{text}</Link> : <span className={look}>{text}</span>}</li>;
}

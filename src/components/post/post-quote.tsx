"use client";

import { EyeOff, MessageSquareQuote } from "lucide-react";
import { ReadyLink } from "@/components/ui/ready-link";
import { useDictionary } from "@/lib/i18n/client";
import type { PostBrief } from "@/lib/post-brief";
import { BriefCard } from "./brief-card";

type Props = {
  href: string;
  /** 链接上写的字 */
  text: string;
  /** null 是已经看不到了；undefined 是没取到，按普通链接显示 */
  post?: PostBrief | null;
  /** 单独占一行的画成卡片，夹在句子里的只是一小块字 */
  card: boolean;
  /** 只贴了网址，没有另外写字 */
  bare: boolean;
  small: boolean;
  /** 我拉黑了写它的人 */
  hidden: boolean;
};

/** 正文里引用的帖子。 */
export function PostQuote({ href, text, post, card, bare, small, hidden }: Props) {
  const t = useDictionary();
  if (post === null) {
    return card ? <span className="quote-card panel inner is-gone"><EyeOff className="size-4.5 shrink-0" aria-hidden />{t.quote.gone}</span>
      : <span className="quote-word is-gone" title={t.quote.gone}><EyeOff aria-hidden />{bare ? t.quote.gone : text}</span>;
  }
  if (card && post && !hidden) return <ReadyLink href={href} className="quote-card panel inner"><BriefCard post={post} large={!small} className="flex-1" /></ReadyLink>;
  return <ReadyLink href={href} className="quote-word" title={hidden && post ? t.quote.blocked(post.author) : undefined}><MessageSquareQuote aria-hidden />{bare && post ? post.title : text}</ReadyLink>;
}

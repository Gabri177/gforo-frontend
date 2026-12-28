import { Hash, PencilLine } from "lucide-react";
import { Heading } from "@/components/ui/heading";
import { buttonStyles } from "@/components/ui/button";
import { Mark } from "@/components/ui/mark";
import { ReadyLink } from "@/components/ui/ready-link";
import { findTopics } from "@/lib/api/queries";
import { ApiError } from "@/lib/api/backend";
import type { Topic } from "@/lib/api/types";
import type { Dictionary, Lang } from "@/lib/i18n/dictionaries";
import { getDictionary, getLang } from "@/lib/i18n/server";
import { topicHref } from "@/lib/topics";
import { TopicFollow } from "./topic-follow";
import { cn, compactNumber } from "@/lib/utils";

const TONE = 6;

/** 取不到时当作没有，不影响页面上别的内容。 */
export const topicsOrNone = (query: string): Promise<Topic[]> =>
  findTopics(query).catch((error: unknown) => {
    if (error instanceof ApiError) return [];
    throw error;
  });

/** 一排话题，点了就去看用到它的帖子和回复。 */
export function TopicChips({ topics, lang, className = "bg-surface" }: { topics: Topic[]; lang: Lang; className?: string }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {topics.map(({ name, posts, replies }) => (
        <li key={name} className="max-w-full">
          <ReadyLink href={topicHref(name)} className={cn("flex h-9 items-center gap-1 rounded-drop pr-3.5 pl-2.5 text-[15px] font-semibold transition-colors hover:bg-signal/42", className)}>
            <Hash className="size-4 shrink-0 text-[var(--line-6)]" strokeWidth={2.6} aria-hidden />
            <span className="min-w-0 truncate">{name}</span>
            <span className="pl-0.5 text-[13px] font-medium text-muted tabular-nums">{compactNumber(posts + replies, lang)}</span>
          </ReadyLink>
        </li>
      ))}
    </ul>
  );
}

/** 最近用的人最多的话题。还没人用过，或者取不到时，什么都不显示。 */
export async function HotTopics() {
  const [t, lang, topics] = await Promise.all([getDictionary(), getLang(), topicsOrNone("")]);
  if (!topics.length) return null;
  return (
    <section aria-labelledby="topics-heading" className="panel p-4">
      <Heading id="topics-heading" icon={Hash} tone={TONE} className="mb-3 px-1">{t.topic.hot}</Heading>
      <TopicChips topics={topics} lang={lang} className="bg-raised" />
    </section>
  );
}

/** 一个话题的开头：有多少内容，和“我也来说说”。 */
export function TopicHead({ topic, following, loginHref, t }: { topic: Topic; following: boolean; loginHref: string | null; t: Dictionary }) {
  return (
    <section aria-label={`#${topic.name}`} className="panel flex flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:p-5">
      <Mark icon={Hash} tone={TONE} className="size-12" />
      <div className="min-w-0 flex-1 basis-40">
        <h2 className="text-xl leading-snug font-bold wrap-anywhere">{topic.name}</h2>
        <p role="status" className="text-sm text-muted tabular-nums">{t.topic.count(topic.posts, topic.replies)}</p>
      </div>
      <div className="flex flex-wrap gap-2"><TopicFollow name={topic.name} following={following} loginHref={loginHref} /><ReadyLink href={`/new?${new URLSearchParams({ topic: topic.name })}`} className={buttonStyles({ variant: "signal" })}><PencilLine className="size-[18px]" aria-hidden />{t.topic.join}</ReadyLink></div>
    </section>
  );
}

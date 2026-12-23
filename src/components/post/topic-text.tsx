import { ReadyLink } from "@/components/ui/ready-link";
import { splitTopics, topicHref } from "@/lib/topics";

/** 一段纯文字，里面的话题可以点。 */
export function TopicText({ children: text }: { children: string }) {
  const parts = splitTopics(text);
  return parts.map((part, index) => {
    if (typeof part === "string") return part;
    // 摘要刚好在话题中间截断，点了会去错的地方
    if (parts[index + 1] === "…" && index === parts.length - 2) return part.text;
    return <ReadyLink key={index} href={topicHref(part.name)} className="mention relative z-1">{part.text}</ReadyLink>;
  });
}

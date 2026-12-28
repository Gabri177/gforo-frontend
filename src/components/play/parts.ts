import type { Play, PlayKind } from "@/lib/api/types";
import type { Lang } from "@/lib/i18n/dictionaries";
import type { PlayNotice, PlayParts } from "@/lib/play";
import { parts as bounty } from "./bounty/parts";
import { parts as challenge } from "./challenge/parts";
import { parts as debate } from "./debate/parts";
import { parts as prophecy } from "./prophecy/parts";
import { parts as relay } from "./relay/parts";

type Any = PlayParts<unknown, unknown>;
const all: Record<PlayKind, Any> = { BOUNTY: bounty as Any, DEBATE: debate as Any, PROPHECY: prophecy as Any, RELAY: relay as Any, CHALLENGE: challenge as Any };

/** 这个帖子的玩法怎么显示。没有玩法，或者网站还不认识，就是空的，帖子照常看。 */
export const playParts = (play: Play | null | undefined): Any => (play ? all[play.kind] ?? {} : {});

export function playNotice(title: string, content: Record<string, unknown>, lang: Lang): PlayNotice | null {
  for (const parts of Object.values(all)) {
    const notice = parts.notice?.(title, content, lang);
    if (notice) return notice;
  }
  return null;
}

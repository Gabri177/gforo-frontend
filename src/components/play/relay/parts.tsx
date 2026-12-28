import { relayWords } from "@/lib/i18n/features/relay";
import type { PlayParts } from "@/lib/play";
import type { RelayCard, RelayView } from "@/lib/play-views";
import { RelayIcon } from "../play-icons";
import { PlayTag } from "../tag";
import { RelayBox } from "./box";

const TONE = 7;

export const parts: PlayParts<RelayView, RelayCard> = {
  Box: ({ postId, view, userId, isAuthor, loginHref, closed, now }) => <RelayBox {...{ postId, view, userId, isAuthor, loginHref, closed, now }} />,
  Tag: ({ card, lang }) => <PlayTag icon={RelayIcon} tone={TONE}>{card.done ? relayWords[lang].tagDone(card.written) : relayWords[lang].tagOpen(card.round, card.chapters)}</PlayTag>,
  notice: (title, content, lang) => {
    const w = relayWords[lang].notices;
    const text = title === "RELAY_CHOSEN" ? w.chosen(Number(content.chapter)) : title === "RELAY_DONE" ? w.done(Number(content.passages)) : title === "RELAY_DONE_HOST" ? w.host(Number(content.people)) : null;
    return text ? { text, quote: String(content.title ?? ""), icon: RelayIcon, tone: TONE } : null;
  },
};

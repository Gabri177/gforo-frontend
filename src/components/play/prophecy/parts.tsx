import { prophecyWords } from "@/lib/i18n/features/prophecy";
import type { PlayParts } from "@/lib/play";
import { dayText } from "@/lib/play-days";
import type { ProphecyCard, ProphecyView, Verdict } from "@/lib/play-views";
import { OrbIcon } from "../play-icons";
import { PlayTag } from "../tag";
import { ProphecyBox } from "./box";

const TONE = 4;
const isVerdict = (value: unknown): value is Verdict => value === "RIGHT" || value === "WRONG" || value === "UNSURE";

export const parts: PlayParts<ProphecyView, ProphecyCard> = {
  Box: ({ postId, view, isAuthor, loginHref, now }) => <ProphecyBox {...{ postId, view, isAuthor, loginHref, now }} />,
  Tag: ({ card, lang, now }) => {
    const w = prophecyWords[lang];
    return <PlayTag icon={OrbIcon} tone={TONE}>{card.result ? w.tagSettled[card.result] : card.phase === "OPEN" ? w.tagOpen(dayText(card.checkDate, lang, now)) : w.tagChecking}</PlayTag>;
  },
  notice: (title, content, lang) => {
    const w = prophecyWords[lang].notices;
    const text = title === "PROPHECY_DUE" ? w.due : title === "PROPHECY_DUE_MINE" ? w.dueMine : title === "PROPHECY_BELIEVED" ? w.believed : title === "PROPHECY_RESULT" && isVerdict(content.result) ? w.result[content.result] : null;
    return text ? { text, quote: String(content.title ?? ""), icon: OrbIcon, tone: TONE } : null;
  },
};

import { challengeWords } from "@/lib/i18n/features/challenge";
import type { PlayParts } from "@/lib/play";
import type { ChallengeCard, ChallengeView } from "@/lib/play-views";
import { compactNumber } from "@/lib/utils";
import { FlagIcon } from "../play-icons";
import { PlayTag } from "../tag";
import { ChallengeBox } from "./box";

const TONE = 5;

export const parts: PlayParts<ChallengeView, ChallengeCard> = {
  Box: ({ postId, view, loginHref, closed }) => <ChallengeBox {...{ postId, view, loginHref, closed }} />,
  Tag: ({ card, lang }) => <PlayTag icon={FlagIcon} tone={TONE}>{card.people ? challengeWords[lang].tag(card.days, compactNumber(card.people, lang)) : challengeWords[lang].tagNew(card.days)}</PlayTag>,
  notice: (title, content, lang) => {
    const w = challengeWords[lang].notices;
    const text = title === "CHALLENGE_NUDGE" ? w.nudge : title === "CHALLENGE_DONE" ? w.done(Number(content.done), Number(content.days)) : null;
    return text ? { text, quote: String(content.title ?? ""), icon: FlagIcon, tone: TONE } : null;
  },
};

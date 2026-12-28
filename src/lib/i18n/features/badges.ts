import { words } from "./words";

/** 做到了就自动得到的几种徽章。条件和后端的 TitleConditionTypeEnum 一致，别的地方加了新的，在这里登记怎么说。 */
export const AUTO_KINDS = ["check_in", "post_count", "comment_count", "featured", "prophecy", "challenge"] as const;
export type AutoKind = (typeof AUTO_KINDS)[number];
export const isAuto = (kind: string): kind is AutoKind => AUTO_KINDS.includes(kind as AutoKind);

type Kind = { name: string; hint: string; count: string; need: (n: string) => string };
const zh: Record<AutoKind, Kind> = {
  check_in: { name: "连续签到", hint: "每天来，断了从头数", count: "连续多少天", need: (n) => `连续签到 ${n} 天` },
  post_count: { name: "发帖", hint: "发过的帖子数，匿名的不算", count: "多少个帖子", need: (n) => `发 ${n} 个帖子` },
  comment_count: { name: "回复", hint: "回复过的条数，匿名的不算", count: "多少条回复", need: (n) => `回复 ${n} 条` },
  featured: { name: "精华帖", hint: "被设成精华的帖子数", count: "多少个精华帖", need: (n) => `${n} 个精华帖` },
  prophecy: { name: "预言", hint: "说中过的预言数", count: "说中多少个", need: (n) => `说中 ${n} 个预言` },
  challenge: { name: "组队打卡", hint: "坚持到最后的次数", count: "坚持完多少次", need: (n) => `坚持完 ${n} 次组队打卡` },
};
const en: Record<AutoKind, Kind> = {
  check_in: { name: "Check-in streak", hint: "Days in a row. A missed day starts over", count: "Days in a row", need: (n) => `${n}-day check-in streak` },
  post_count: { name: "Posts", hint: "Posts written, not counting anonymous ones", count: "How many posts", need: (n) => `${n} ${n === "1" ? "post" : "posts"}` },
  comment_count: { name: "Replies", hint: "Replies written, not counting anonymous ones", count: "How many replies", need: (n) => `${n} ${n === "1" ? "reply" : "replies"}` },
  featured: { name: "Featured posts", hint: "How many of their posts were featured", count: "Featured posts", need: (n) => `${n} featured ${n === "1" ? "post" : "posts"}` },
  prophecy: { name: "Predictions", hint: "Predictions that came true", count: "How many came true", need: (n) => `${n} ${n === "1" ? "prediction" : "predictions"} come true` },
  challenge: { name: "Team challenges", hint: "Challenges kept up to the last day", count: "How many finished", need: (n) => `${n} ${n === "1" ? "challenge" : "challenges"} finished` },
};

export const badgeWords = words({
  kinds: zh, goals: "快要得到的", auto: "自动得到", autoHint: "够数的人马上得到，以后也会自动给", progress: (now: string, need: string) => `${now} / ${need}`,
}, {
  kinds: en, goals: "Coming up", auto: "Earned automatically", autoHint: "People who already qualify get it right away", progress: (now: string, need: string) => `${now} / ${need}`,
});

/** 和后端一致。 */
export const POLL_LIMITS = { options: 10, text: 40 };
/** 几天后结束，0 是一直开着 */
export const POLL_DAYS = [1, 3, 7, 14, 30, 0];
export type PollDraft = { options: string[]; multiple: boolean; days: number };
export const NEW_POLL: PollDraft = { options: ["", ""], multiple: false, days: 7 };

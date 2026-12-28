/** 和后端的 Capsules 一致。 */
const MINUTE = 60_000;
export const SOONEST_MS = 10 * MINUTE;
export const LATEST_MS = 3650 * 24 * 60 * MINUTE;

const pad = (n: number) => String(n).padStart(2, "0");
/** 浏览器的时间输入框认的写法，按本地时间。 */
export const toLocalInput = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;

export const PICKS = ["tomorrow", "week", "month", "halfYear", "year"] as const;
export type Pick = (typeof PICKS)[number];

/** 都在早上 9 点打开，那时候才有人看。 */
export function pickedTime(pick: Pick, now = new Date()): Date {
  const date = new Date(now);
  if (pick === "tomorrow") date.setDate(date.getDate() + 1);
  if (pick === "week") date.setDate(date.getDate() + 7);
  if (pick === "month") date.setMonth(date.getMonth() + 1);
  if (pick === "halfYear") date.setMonth(date.getMonth() + 6);
  if (pick === "year") date.setFullYear(date.getFullYear() + 1);
  date.setHours(9, 0, 0, 0);
  return date;
}

/** 选的时间哪里不对。 */
export function capsuleProblem(local: string, now = Date.now()): "tooSoon" | "tooFar" | null {
  const wait = new Date(local).getTime() - now;
  return !(wait >= SOONEST_MS) ? "tooSoon" : wait > LATEST_MS ? "tooFar" : null;
}

/** 埋着、已经打开、没能打开。 */
export type Capsule = { id: number; title: string; boardId: number; boardName: string | null; openTime: string; createTime: string; status: "BURIED" | "OPENED" | "STUCK"; postId: number | null };

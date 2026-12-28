import "server-only";
import type { Dictionary } from "../i18n/dictionaries";
import type { YearCount, YearReport } from "../year";
import { ApiError, callBackend } from "./backend";
import { getBlockedIds, getSession } from "./queries";
import { displayName, knownId, type Author } from "./types";

/** 今天藏在这个帖子里的金砖。spot 是 0 到 9999，今天之内不变，决定它从哪里探头；finder 是已经挖走它的人的名字，我拉黑了的人不说名字，是空的。 */
export type TreasurePeek = { amount: number; spot: number; mine: boolean; finder: string | null };

const quietly = async <T,>(ask: Promise<T>, otherwise: T): Promise<T> => {
  try { return await ask; } catch (error) {
    if (error instanceof ApiError) return otherwise;
    throw error;
  }
};

/** 今天藏了几块，还有几块没被挖走。 */
export const getTreasuresToday = (): Promise<{ hidden: number; left: number }> => quietly(callBackend<{ hidden: number; left: number }>("/treasure", { next: { revalidate: 30 } }), { hidden: 0, left: 0 });

/** 只有登录了、打开了这个帖子才知道里面有没有。 */
export async function peekTreasure(postId: number, t: Dictionary): Promise<TreasurePeek | null> {
  const session = await getSession();
  if (!session) return null;
  const peek = await quietly(callBackend<(Omit<TreasurePeek, "finder"> & { finder: Author | null }) | null>(`/treasure/${postId}`, { session }), null);
  if (!peek) return null;
  const { amount, spot, mine, finder } = peek;
  return { amount, spot, mine, finder: finder && ((await getBlockedIds()).has(knownId(finder) ?? 0) ? "" : displayName(finder, t)) };
}

/** 我在哪几年说过话，近的在前。 */
export async function getYears(): Promise<YearCount[]> {
  const session = await getSession();
  return session ? quietly(callBackend<YearCount[]>("/year", { session }), []) : [];
}

const YEAR_NOT_FOUND = 70173;
export async function getYearReport(year: number): Promise<YearReport | null> {
  try {
    return await callBackend<YearReport>(`/year/${year}`, { session: await getSession() });
  } catch (error) {
    if (error instanceof ApiError && error.code === YEAR_NOT_FOUND) return null;
    throw error;
  }
}

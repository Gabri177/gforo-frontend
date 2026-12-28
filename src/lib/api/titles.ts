import "server-only";
import type { Goal, ManagedTitle, OwnTitle, TitlePerson } from "../titles";
import { callBackend } from "./backend";
import { getSession, PAGE_SIZE } from "./queries";

/** 一个人得到的所有称号，展示在主页上。 */
export const getTitlesOf = async (userId: number): Promise<OwnTitle[]> => callBackend(`/title/user/${userId}`, { session: await getSession() });
/** 我得到的所有称号，包括等级。 */
export const getMyTitles = async (): Promise<OwnTitle[]> => callBackend("/title/my", { session: await getSession() });
/** 所有等级，经验从低到高。 */
export const getLevels = async (): Promise<OwnTitle[]> => callBackend("/title/exp-levels", { session: await getSession() });

/** 还差多少就能得到的徽章，快要得到的在前。 */
export const getGoals = async (): Promise<Goal[]> => callBackend("/title/goals", { session: await getSession() });

/** 奖励在前，然后是从低到高的等级。只有管理员能看。 */
export const getAllTitles = async (): Promise<ManagedTitle[]> => callBackend("/title/all", { session: await getSession() });
/** 谁有这个称号；填了 query 就是按名字找人。 */
export const getTitlePeople = async (id: number, page: number, query: string): Promise<{ totalRows: number; people: TitlePerson[] }> =>
  callBackend(`/title/${id}/people?${new URLSearchParams({ currentPage: String(page), pageSize: String(PAGE_SIZE), ...(query && { keyword: query }) })}`, { session: await getSession() });

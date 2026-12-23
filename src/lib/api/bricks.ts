import "server-only";
import type { BrickGrant, BrickLogPage, MyBricks, ProposalPage } from "../bricks";
import type { FileLimits, FilePage } from "../files";
import { ApiError, callBackend } from "./backend";
import { getSession, PAGE_SIZE } from "./queries";

export const getMyBricks = async (): Promise<MyBricks> => callBackend("/brick/me", { session: await getSession() });
export const getBrickLogs = async (page: number): Promise<BrickLogPage> => callBackend(`/brick/log?currentPage=${page}&pageSize=${PAGE_SIZE}`, { session: await getSession() });
export const getBrickGrants = async (): Promise<BrickGrant[]> => callBackend("/admin/brick/grants", { session: await getSession() });

/** 每一层收到多少砖，主楼是 0。查不到时当作都没有，不影响看帖。 */
export async function getTips(postId: number): Promise<Map<number, number>> {
  try {
    const tips = await callBackend<{ commentId: number; total: number }[]>(`/brick/tips/${postId}`);
    return new Map(tips.map(({ commentId, total }) => [commentId, total]));
  } catch (error) {
    if (error instanceof ApiError) return new Map();
    throw error;
  }
}

/** 没登录也能看。登录了才知道自己添过多少。 */
export const getProposals = async (open: boolean, page = 1, size = PAGE_SIZE): Promise<ProposalPage> =>
  callBackend(`/board-proposal/list?open=${open}&currentPage=${page}&pageSize=${size}`, { session: await getSession() });

export const getFileLimits = async (): Promise<FileLimits> => callBackend("/file/limits", { session: await getSession() });
export const getMyFiles = async (page: number): Promise<FilePage> => callBackend(`/file/mine?currentPage=${page}&pageSize=${PAGE_SIZE}`, { session: await getSession() });

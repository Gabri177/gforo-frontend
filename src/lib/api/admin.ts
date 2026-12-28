import "server-only";
import { callBackend } from "./backend";
import { getSession, PAGE_SIZE } from "./queries";
import type { MediaStatus } from "../media";
import type { UploadSettings } from "../uploads";
import type { Author, Broadcast, DayStats, DeletedItem, LogEntry, ManagedUser, MonthStats, Permission, ReplyHits, ReportItem, Role, Statistics } from "./types";

const get = async <T>(path: string): Promise<T> => callBackend<T>(path, { session: await getSession() });

export const REPORT_STATUS = { pending: 3, approved: 4, rejected: 5, all: 6 } as const;

export const getReports = (page: number, status: number, size = PAGE_SIZE) =>
  get<{ totalRows: number; reports: ReportItem[] }>(`/report/all?status=${status}&currentPage=${page}&pageSize=${size}`);

export async function getUsers(page: number, query: string): Promise<{ totalRows: number; userInfoList: ManagedUser[] }> {
  return get(query
    ? `/admin/user/info/username-like?username=${encodeURIComponent(query)}&currentPage=${page}&pageSize=${PAGE_SIZE}`
    : `/admin/user/info?currentPage=${page}&pageSize=${PAGE_SIZE}`);
}

/** 级别比自己低的身份，和自己能分给别人的权限。 */
export const getRoles = async (): Promise<{ roles: Role[]; grantable: Permission[] }> => {
  const { roleDetailsList, permissionsList } = await get<{ roleDetailsList: Role[]; permissionsList: Permission[] }>("/permission/role-detail");
  return { roles: roleDetailsList, grantable: permissionsList };
};

/** boardId 是 0 时，看自己能管的所有板块。 */
export const getLatestReplies = (boardId: number, page: number) => get<ReplyHits>(`/admin/comment/info/${boardId}?currentPage=${page}&pageSize=${PAGE_SIZE}`);

export const getBroadcasts = (page: number) => get<{ totalRows: number; notificationList: Broadcast[] }>(`/admin/notification?currentPage=${page}&pageSize=${PAGE_SIZE}`);
export const getFullStatistics = () => get<Statistics>("/statistics");
export const getWeek = () => get<DayStats[]>("/statistics/weekly-activity");
export const getYear = () => get<MonthStats[]>("/statistics/monthly-registration");

export const getLog = (page: number, kind?: string, person?: number) =>
  get<{ totalRows: number; logs: LogEntry[]; /** 做过事的人，用来筛选 */ people: Author[] }>(`/admin/log?${new URLSearchParams({ currentPage: String(page), pageSize: String(PAGE_SIZE), ...(kind && { kind }), ...(person && { actorId: String(person) }) })}`);

export const getUploadSettings = () => get<UploadSettings>("/admin/settings/uploads");
export const getMediaStatus = () => get<MediaStatus>("/admin/media");

/** boardId 是 0 时，看自己能管的所有板块。 */
export const getDeleted = (kind: "posts" | "comments", boardId: number, page: number) => get<{ totalRows: number; items: DeletedItem[] }>(`/admin/deleted/${kind}?boardId=${boardId}&currentPage=${page}&pageSize=${PAGE_SIZE}`);

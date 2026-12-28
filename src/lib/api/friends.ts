import "server-only";
import { ACTIVITY_PER_PAGE, FRIENDS_PER_PAGE, type Activity, type FriendPage, type Privacy } from "../friends";
import type { Token } from "../tokens";
import { callBackend } from "./backend";
import { getSession } from "./queries";
import type { Author } from "./types";

const mine = async <T>(path: string): Promise<T> => callBackend<T>(path, { session: await getSession() });

export const friendsPath = (name: string, page: number) => `/friend?${new URLSearchParams({ name, currentPage: String(page), pageSize: String(FRIENDS_PER_PAGE) })}`;
export const waitingPath = (page: number) => `/friend/waiting?currentPage=${page}&pageSize=${FRIENDS_PER_PAGE}`;
export const activityPath = (page: number) => `/friend/activity?currentPage=${page}&pageSize=${ACTIVITY_PER_PAGE}`;

export const getFriends = (name = "", page = 1): Promise<FriendPage> => mine(friendsPath(name, page));
export const getWaiting = (): Promise<FriendPage> => mine(waitingPath(1));
export const getActivity = (): Promise<Activity[]> => mine(activityPath(1));
export const getOnlineFriends = (): Promise<Author[]> => mine("/friend/online");
export const getPrivacy = (): Promise<Privacy> => mine("/friend/privacy");
export const getTokens = (): Promise<Token[]> => mine("/token");
export const followsTopic = (name: string): Promise<boolean> => mine(`/topic/follow?${new URLSearchParams({ name })}`);

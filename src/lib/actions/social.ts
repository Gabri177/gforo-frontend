"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { callBackend } from "../api/backend";
import type { People, Poll } from "../api/types";
import { isReaction, type ReactionKind } from "../reactions";
import { runAsUser, type ActionResult } from "./run";

const INVALID: ActionResult<never> = { ok: false, code: 40018 };
const id = z.number().int().positive();

const turn = async (path: string, on: boolean): Promise<ActionResult> => {
  const result = await runAsUser((session) => callBackend<null>(path, { method: on ? "POST" : "DELETE", session }));
  // 浏览器会把看过的页面留一小会儿，不刷新的话，走开再回来又变回去了
  if (result.ok) refresh();
  return result;
};

/** onlyAuthor：只想知道楼主的更新。 */
export async function setFavorite(postId: number, on: boolean, onlyAuthor = false): Promise<ActionResult> {
  return id.safeParse(postId).success ? turn(`/favorite/${postId}${on && onlyAuthor ? "?onlyAuthor=true" : ""}`, on === true) : INVALID;
}

export async function setFollow(userId: number, on: boolean): Promise<ActionResult> {
  return id.safeParse(userId).success ? turn(`/follow/${userId}`, on === true) : INVALID;
}

/** 拉黑会同时取消互相的关注。 */
export async function setBlocked(userId: number, on: boolean): Promise<ActionResult> {
  return id.safeParse(userId).success ? turn(`/block/${userId}`, on === true) : INVALID;
}

const PEOPLE_PER_PAGE = 30;
/** 这个人关注了谁，或者谁关注了这个人。 */
export async function listPeople(input: { userId: number; side: "following" | "followers"; page: number }): Promise<ActionResult<{ users: People["users"]; more: boolean }>> {
  const parsed = z.object({ userId: id, side: z.enum(["following", "followers"]), page: z.number().int().min(1).max(10_000) }).safeParse(input);
  if (!parsed.success) return INVALID;
  const { userId, side, page } = parsed.data;
  const result = await runAsUser((session) => callBackend<People>(`/follow/${userId}/${side}?currentPage=${page}&pageSize=${PEOPLE_PER_PAGE}`, { session }));
  return result.ok ? { ok: true, data: { users: result.data.users, more: page * PEOPLE_PER_PAGE < result.data.totalRows } } : result;
}

/** 换成这个表情，null 是收回。 */
export async function setReaction(kind: "post" | "comment", targetId: number, face: ReactionKind | null): Promise<ActionResult> {
  if (!id.safeParse(targetId).success || !["post", "comment"].includes(kind) || (face !== null && !isReaction(face))) return INVALID;
  return runAsUser((session) => callBackend<null>(`/reaction/${kind}/${targetId}${face ? `/${face}` : ""}`, { method: face ? "PUT" : "DELETE", session }));
}

export async function setBoardFollow(boardId: number, on: boolean): Promise<ActionResult> {
  return id.safeParse(boardId).success ? turn(`/board/follow/${boardId}`, on === true) : INVALID;
}

/** 投票或者改选。返回最新的票数。 */
export async function votePoll(postId: number, optionIds: number[]): Promise<ActionResult<Poll>> {
  const parsed = z.object({ postId: id, optionIds: z.array(id).min(1).max(10) }).safeParse({ postId, optionIds });
  if (!parsed.success) return INVALID;
  const result = await runAsUser((session) => callBackend<Poll>(`/poll/${postId}/vote`, { method: "POST", body: { optionIds }, session }));
  if (result.ok) refresh();
  return result;
}

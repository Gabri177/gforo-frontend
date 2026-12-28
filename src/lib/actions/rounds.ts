"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { ApiError, callBackend } from "../api/backend";
import type { Candidates, ChallengeView, ProphecyView, RelayView, Teams } from "../play-views";
import { hasText } from "../utils";
import { failure, runAsUser, type ActionResult } from "./run";

const INVALID: ActionResult<never> = { ok: false, code: 40018 };
const id = z.number().int().positive();
const from = z.number().int().min(0).max(100_000);

/** 做完一步，后端返回这一块最新的样子。 */
async function step<V>(method: "POST" | "PUT" | "DELETE", path: string, body?: unknown): Promise<ActionResult<V>> {
  const result = await runAsUser((session) => callBackend<V>(`/play/${path}`, { method, body, session }));
  if (result.ok) refresh();
  return result;
}

/** 往下看更多，没登录也能看。 */
async function look<V>(path: string): Promise<ActionResult<V>> {
  const result = await runAsUser((session) => callBackend<V>(`/play/${path}`, { session }));
  if (result.ok || result.session !== "expired") return result;
  try {
    return { ok: true, data: await callBackend<V>(`/play/${path}`) };
  } catch (error) {
    if (error instanceof ApiError) return failure(error);
    throw error;
  }
}

/** 揭晓前说信不信，到日子了说中没说中。 */
export async function answerProphecy(postId: number, about: "stance" | "verdict", yes: boolean): Promise<ActionResult<ProphecyView>> {
  const parsed = z.object({ postId: id, about: z.enum(["stance", "verdict"]), yes: z.boolean() }).safeParse({ postId, about, yes });
  return parsed.success ? step("PUT", `prophecy/${postId}/${parsed.data.about}`, { yes: parsed.data.yes }) : INVALID;
}

export async function writePassage(postId: number, round: number, content: string): Promise<ActionResult<RelayView>> {
  const parsed = z.object({ postId: id, round: id, content: z.string().trim().max(300).refine(hasText) }).safeParse({ postId, round, content });
  return parsed.success ? step("POST", `relay/${postId}/passages`, { round, content: parsed.data.content }) : INVALID;
}

/** passageId 是 null 就是收回这一轮的票。 */
export async function votePassage(postId: number, round: number, passageId: number | null): Promise<ActionResult<RelayView>> {
  return z.object({ postId: id, round: id, passageId: id.nullable() }).safeParse({ postId, round, passageId }).success ? step("PUT", `relay/${postId}/vote`, { round, passageId }) : INVALID;
}

export async function removePassage(passageId: number): Promise<ActionResult<RelayView>> {
  return id.safeParse(passageId).success ? step("DELETE", `relay/passages/${passageId}`) : INVALID;
}

export async function finishStory(postId: number): Promise<ActionResult<RelayView>> {
  return id.safeParse(postId).success ? step("POST", `relay/${postId}/finish`) : INVALID;
}

export async function moreCandidates(postId: number, newest: boolean, start: number): Promise<ActionResult<Candidates>> {
  return id.safeParse(postId).success && from.safeParse(start).success ? look(`relay/${postId}/candidates?newest=${newest === true}&from=${start}`) : INVALID;
}

/** teamId 是要进哪一队，fresh 是自己开一队；都不填就自动分。 */
export async function joinTeam(postId: number, where: { teamId?: number; fresh?: boolean }): Promise<ActionResult<ChallengeView>> {
  const parsed = z.object({ postId: id, where: z.object({ teamId: id.optional(), fresh: z.boolean().optional() }) }).safeParse({ postId, where });
  return parsed.success ? step("POST", `challenge/${postId}/join`, parsed.data.where) : INVALID;
}

export async function leaveTeam(postId: number): Promise<ActionResult<ChallengeView>> {
  return id.safeParse(postId).success ? step("POST", `challenge/${postId}/leave`) : INVALID;
}

/** 今天打过了再调用，只改那句话。 */
export async function checkInToday(postId: number, note?: string): Promise<ActionResult<ChallengeView>> {
  const parsed = z.object({ postId: id, note: z.string().trim().max(60).optional() }).safeParse({ postId, note });
  return parsed.success ? step("POST", `challenge/${postId}/check-in`, { note: parsed.data.note }) : INVALID;
}

export async function nudgeMate(postId: number, userId: number): Promise<ActionResult<ChallengeView>> {
  return z.object({ postId: id, userId: id }).safeParse({ postId, userId }).success ? step("POST", `challenge/${postId}/nudge/${userId}`) : INVALID;
}

export async function moreTeams(postId: number, start: number): Promise<ActionResult<Teams>> {
  return id.safeParse(postId).success && from.safeParse(start).success ? look(`challenge/${postId}/teams?from=${start}`) : INVALID;
}

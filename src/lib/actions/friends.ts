"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { callBackend } from "../api/backend";
import { activityPath, friendsPath, waitingPath } from "../api/friends";
import type { Activity, FriendPage, Privacy } from "../friends";
import { SCOPES, TOKEN_NAME_MAX, type Scope, type Token } from "../tokens";
import { runAsUser, type ActionResult } from "./run";

const INVALID: ActionResult<never> = { ok: false, code: 40018 };
const page = z.number().int().min(1).max(10_000);

export async function findFriends(name: string, number: number): Promise<ActionResult<FriendPage>> {
  const parsed = z.object({ name: z.string().max(50), number: page }).safeParse({ name, number });
  return parsed.success ? runAsUser((session) => callBackend<FriendPage>(friendsPath(parsed.data.name, parsed.data.number), { session })) : INVALID;
}

export async function moreWaiting(number: number): Promise<ActionResult<FriendPage>> {
  return page.safeParse(number).success ? runAsUser((session) => callBackend<FriendPage>(waitingPath(number), { session })) : INVALID;
}

export async function moreActivity(number: number): Promise<ActionResult<Activity[]>> {
  return page.safeParse(number).success ? runAsUser((session) => callBackend<Activity[]>(activityPath(number), { session })) : INVALID;
}

export async function savePrivacy(input: Privacy): Promise<ActionResult> {
  const parsed = z.object({ friendsOnly: z.boolean(), showOnline: z.boolean() }).safeParse(input);
  if (!parsed.success) return INVALID;
  const result = await runAsUser((session) => callBackend<null>("/friend/privacy", { method: "PUT", body: parsed.data, session }));
  if (!result.ok) return result;
  refresh();
  return { ok: true, data: null };
}

export async function setTopicFollow(name: string, on: boolean): Promise<ActionResult> {
  const parsed = z.string().min(1).max(100).safeParse(name);
  if (!parsed.success) return INVALID;
  const result = await runAsUser((session) => callBackend<null>(`/topic/follow?${new URLSearchParams({ name: parsed.data })}`, { method: on === true ? "POST" : "DELETE", session }));
  if (result.ok) refresh();
  return result;
}

/** 原文只在这里出现一次，不刷新页面，等人把它存好再说。 */
export async function createToken(input: { name: string; days: number; scopes: Scope[] }): Promise<ActionResult<{ token: string; info: Token }>> {
  const parsed = z.object({ name: z.string().trim().min(1).max(TOKEN_NAME_MAX), days: z.number().int().min(0).max(3650), scopes: z.array(z.enum(SCOPES)).min(1) }).safeParse(input);
  if (!parsed.success) return INVALID;
  const { name, days, scopes } = parsed.data;
  return runAsUser((session) => callBackend<{ token: string; info: Token }>("/token", { method: "POST", body: { name, days: days || null, scopes }, session }));
}

export async function revokeToken(id: number): Promise<ActionResult> {
  if (!z.number().int().positive().safeParse(id).success) return INVALID;
  return runAsUser((session) => callBackend<null>(`/token/${id}`, { method: "DELETE", session }));
}

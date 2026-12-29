"use server";

import { cookies } from "next/headers";
import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { ApiError, callBackend } from "../api/backend";
import { registeredCallback, readTrip, saveTrip } from "../api/google";
import { GOOGLE_TAG } from "../api/queries";
import type { GoogleSettings } from "../api/types";
import { getVisitor } from "../api/visitor";
import { AVATAR_COUNT, avatarUrl } from "../avatars";
import { PROFILE_LIMITS } from "../profile";
import { COOKIE } from "../session";
import { hasText } from "../utils";
import { failure, keepSession, runAsUser, type ActionResult, type Tokens } from "./run";

const INVALID: ActionResult<never> = { ok: false, code: 40018 };
const EXPIRED: ActionResult<never> = { ok: false, code: 70048 };

const joinInput = z.object({ nickname: z.string().trim().max(PROFILE_LIMITS.nickname).refine(hasText), avatar: z.number().int().min(1).max(AVATAR_COUNT) });

/** 第一次用谷歌来的人，起好名字就有账号了，同时登录。 */
export async function joinWithGoogle(input: z.input<typeof joinInput>): Promise<ActionResult> {
  const parsed = joinInput.safeParse(input);
  if (!parsed.success) return INVALID;
  const trip = await readTrip();
  const device = (await cookies()).get(COOKIE.device)?.value;
  if (!trip?.ticket || !device) return EXPIRED;
  try {
    const tokens = await callBackend<Tokens>("/auth/google/join", { method: "POST", visitor: await getVisitor(), body: { symbol: device, ticket: trip.ticket, nickname: parsed.data.nickname, headerUrl: avatarUrl(parsed.data.avatar) } });
    await keepSession(tokens, device);
    // 邮箱不用再留着；去哪一页还要用
    await saveTrip({ way: trip.way, next: trip.next });
    return { ok: true, data: null };
  } catch (error) {
    if (error instanceof ApiError) return failure(error);
    throw error;
  }
}

/** 在小窗口里登录或连接好以后，让原来那一页跟着变。 */
export async function seeSignedIn(): Promise<ActionResult> {
  refresh();
  return { ok: true, data: null };
}

export async function unlinkGoogle(): Promise<ActionResult> {
  const result = await runAsUser((session) => callBackend<null>("/user/google", { method: "DELETE", session }));
  if (result.ok) refresh();
  return result;
}

const settingsInput = z.object({ enabled: z.boolean(), clientId: z.string().trim().max(200), clientSecret: z.string().trim().max(200) });

/** 打开时后端会先拿去问谷歌，填错了不会保存。 */
export async function saveGoogleSettings(input: z.input<typeof settingsInput>): Promise<ActionResult> {
  const parsed = settingsInput.safeParse(input);
  if (!parsed.success) return INVALID;
  const redirectUri = await registeredCallback();
  const result = await runAsUser((session) => callBackend<GoogleSettings>("/admin/settings/google", { method: "PUT", body: { ...parsed.data, redirectUri }, session, timeoutMs: 16_000 }));
  if (!result.ok) return result;
  updateTag(GOOGLE_TAG);
  refresh();
  return { ok: true, data: null };
}

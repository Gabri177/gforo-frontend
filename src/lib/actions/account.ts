"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { callBackend } from "../api/backend";
import { FEED_TAG } from "../api/queries";
import { getVisitorLang } from "../api/visitor";
import { PROFILE_LIMITS } from "../profile";
import { hasText } from "../utils";
import { imageSrc } from "./inputs";
import { runAsUser, type ActionResult } from "./run";

const INVALID: ActionResult<never> = { ok: false, code: 40018 };
const secret = z.string().min(6).max(20);

const profileInput = z.object({
  nickname: z.string().trim().max(PROFILE_LIMITS.nickname).refine(hasText),
  headerUrl: imageSrc(PROFILE_LIMITS.headerUrl),
  bio: z.string().trim().max(PROFILE_LIMITS.bio),
});

export async function saveProfile(input: z.input<typeof profileInput>): Promise<ActionResult> {
  const parsed = profileInput.safeParse(input);
  if (!parsed.success) return INVALID;
  const result = await runAsUser((session) => callBackend<null>("/user/info", { method: "PUT", body: parsed.data, session }));
  if (!result.ok) return result;
  updateTag(FEED_TAG);
  refresh();
  return { ok: true, data: null };
}

/** 还没有密码的人（用谷歌来的），oldPassword 留空。 */
export async function changePassword(input: { oldPassword: string; newPassword: string }): Promise<ActionResult> {
  const parsed = z.object({ oldPassword: z.union([secret, z.literal("")]), newPassword: secret }).safeParse(input);
  if (!parsed.success) return INVALID;
  const result = await runAsUser((session) => callBackend<null>("/user/change-password", { method: "PUT", body: parsed.data, session }));
  if (result.ok) refresh();
  return result;
}

export async function changeUsername(username: string): Promise<ActionResult> {
  const parsed = z.string().trim().min(6).max(20).refine(hasText).safeParse(username);
  if (!parsed.success) return INVALID;
  const result = await runAsUser((session) => callBackend<null>("/user/change-username", { method: "PUT", body: { username: parsed.data }, session }));
  if (result.ok) refresh();
  return result;
}

export async function sendEmailCode(email: string): Promise<ActionResult> {
  const parsed = z.email().safeParse(email);
  if (!parsed.success) return INVALID;
  // 发信要等邮箱服务器回应，比平常的请求慢
  const lang = await getVisitorLang();
  return runAsUser((session) => callBackend<null>("/user/send-verify-email", { method: "POST", lang, body: { email: parsed.data }, session, timeoutMs: 30_000 }));
}

export async function changeEmail(input: { email: string; code: string }): Promise<ActionResult> {
  const parsed = z.object({ email: z.email(), code: z.string().regex(/^\d{6}$/) }).safeParse(input);
  if (!parsed.success) return INVALID;
  const { email, code } = parsed.data;
  const result = await runAsUser((session) => callBackend<null>("/user/verify-email", { method: "POST", body: { email, sixDigitCaptcha: code }, session }));
  if (result.ok) refresh();
  return result;
}

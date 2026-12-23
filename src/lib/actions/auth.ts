"use server";

import { cookies } from "next/headers";
import { z } from "zod";
import { ApiError, callBackend } from "../api/backend";
import { getVisitor, getVisitorLang } from "../api/visitor";
import { AVATAR_COUNT, avatarUrl } from "../avatars";
import { VISITED_COOKIE } from "../boards";
import { COOKIE, secondsLeft, sessionCookieOptions } from "../session";
import { clearSession, failure, isSecureRequest, type ActionResult } from "./run";

const YEAR = 60 * 60 * 24 * 365;

export type Captcha = { captchaId: string; captchaBase64: string };

const fail = (error: unknown): ActionResult<never> => {
  if (error instanceof ApiError) return failure(error);
  throw error;
};

export async function newCaptcha(previousId?: string): Promise<ActionResult<Captcha>> {
  try {
    const captcha = await callBackend<Captcha>("/captcha", { visitor: await getVisitor() });
    // 拿到新的再扔旧的：换得太快被拦下时，手上那张还能用
    if (previousId && /^[\w-]{1,64}$/.test(previousId)) {
      await callBackend(`/captcha/${previousId}`, { method: "DELETE" }).catch(() => null);
    }
    return { ok: true, data: captcha };
  } catch (error) {
    return fail(error);
  }
}

const username = z.string().trim().min(6).max(20);
const password = z.string().min(6).max(20);
const email = z.string().trim().pipe(z.email().max(100));
const emailCode = z.string().trim().regex(/^\d{6}$/);
const captcha = z.object({ captchaId: z.string().min(1).max(64), verCode: z.string().trim().min(1).max(10) });

const invalidInput: ActionResult<never> = { ok: false, code: 40018 };

const deviceId = async () => (await cookies()).get(COOKIE.device)?.value ?? crypto.randomUUID();

/** 后端按“场景 + 设备”记住验证码已通过，紧接着的那次请求要带同一个设备号。 */
const passCaptcha = async ({ captchaId, verCode }: z.output<typeof captcha>, scene: "login" | "register" | "forget_password", device: string) =>
  callBackend("/captcha", { method: "POST", visitor: await getVisitor(), body: { verCode, captchaId, scene, symbol: device } });

const loginInput = captcha.extend({ username, password });

export async function login(input: z.input<typeof loginInput>): Promise<ActionResult> {
  const parsed = loginInput.safeParse(input);
  if (!parsed.success) return invalidInput;
  const { username, password } = parsed.data;

  const store = await cookies();
  const device = await deviceId();
  try {
    await passCaptcha(parsed.data, "login", device);
    const tokens = await callBackend<{ access_token: string; refresh_token: string }>("/auth/login", {
      method: "POST",
      visitor: await getVisitor(),
      body: { username, password, symbol: device },
    });
    const secure = await isSecureRequest();
    store.set(COOKIE.device, device, sessionCookieOptions(secure, YEAR));
    store.set(COOKIE.access, tokens.access_token, sessionCookieOptions(secure, secondsLeft(tokens.access_token)));
    store.set(COOKIE.refresh, tokens.refresh_token, sessionCookieOptions(secure, secondsLeft(tokens.refresh_token)));
    return { ok: true, data: null };
  } catch (error) {
    return fail(error);
  }
}

export async function logout(): Promise<void> {
  const store = await cookies();
  const access = store.get(COOKIE.access)?.value;
  const device = store.get(COOKIE.device)?.value;
  if (access && device) {
    // 后端连不上也要让本机退出。
    await callBackend("/user/logout", { method: "DELETE", session: { access, device } }).catch(() => null);
  }
  await clearSession();
  // 可能是公用电脑，去过哪些板块也一起清掉
  store.delete(VISITED_COOKIE);
}

const registerInput = captcha.extend({ username, password, email, avatar: z.number().int().min(1).max(AVATAR_COUNT) });

/** 提交注册。账号在激活之后才会真正创建。 */
export async function registerAccount(input: z.input<typeof registerInput>): Promise<ActionResult> {
  const parsed = registerInput.safeParse(input);
  if (!parsed.success) return invalidInput;
  const { username, password, email, avatar } = parsed.data;
  const device = await deviceId();
  try {
    await passCaptcha(parsed.data, "register", device);
    await callBackend("/register", { method: "POST", lang: await getVisitorLang(), visitor: await getVisitor(), body: { username, password, email, headerUrl: avatarUrl(avatar), symbol: device } });
    return { ok: true, data: null };
  } catch (error) {
    return fail(error);
  }
}

const activateInput = z.object({ email, code: emailCode });

export async function activateAccount(input: z.input<typeof activateInput>): Promise<ActionResult> {
  const parsed = activateInput.safeParse(input);
  if (!parsed.success) return invalidInput;
  try {
    await callBackend("/register/activate", { method: "POST", visitor: await getVisitor(), body: { email: parsed.data.email, sixDigitCaptcha: parsed.data.code } });
    return { ok: true, data: null };
  } catch (error) {
    return fail(error);
  }
}

const resetCodeInput = captcha.extend({ email });

export async function sendResetCode(input: z.input<typeof resetCodeInput>): Promise<ActionResult> {
  const parsed = resetCodeInput.safeParse(input);
  if (!parsed.success) return invalidInput;
  const device = await deviceId();
  try {
    await passCaptcha(parsed.data, "forget_password", device);
    await callBackend("/auth/forget-password/send-code", { method: "POST", lang: await getVisitorLang(), visitor: await getVisitor(), body: { email: parsed.data.email, symbol: device } });
    return { ok: true, data: null };
  } catch (error) {
    return fail(error);
  }
}

const resetInput = z.object({ email, code: emailCode, password });

/**
 * 验证码通过后，后端在几分钟内只凭邮箱就允许改密码。
 * 所以把验证和改密码放在同一次提交里，不留出让别人抢先改掉的时间。
 */
export async function resetPassword(input: z.input<typeof resetInput>): Promise<ActionResult> {
  const parsed = resetInput.safeParse(input);
  if (!parsed.success) return invalidInput;
  const { email, code, password } = parsed.data;
  const device = await deviceId();
  try {
    await callBackend(`/auth/forget-password/${code}`, { method: "POST", visitor: await getVisitor(), body: { email, symbol: device } });
    await callBackend("/auth/forget-password/reset", { method: "POST", visitor: await getVisitor(), body: { email, password, symbol: device } });
    return { ok: true, data: null };
  } catch (error) {
    return fail(error);
  }
}

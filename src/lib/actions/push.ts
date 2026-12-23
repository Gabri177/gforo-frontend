"use server";

import { z } from "zod";
import { callBackend } from "../api/backend";
import { runAsUser, type ActionResult } from "./run";

const INVALID: ActionResult<never> = { ok: false, code: 40018 };
const endpointInput = z.url({ protocol: /^https$/ }).max(1000);

export async function getPushKey(): Promise<ActionResult<string>> {
  return runAsUser((session) => callBackend<string>("/push/key", { session }));
}

const subscription = z.object({ endpoint: endpointInput, p256dh: z.string().min(1).max(100), auth: z.string().min(1).max(40), lang: z.enum(["zh", "en"]) });
export async function subscribePush(input: z.input<typeof subscription>): Promise<ActionResult> {
  const parsed = subscription.safeParse(input);
  return parsed.success ? runAsUser((session) => callBackend<null>("/push/subscribe", { method: "POST", body: parsed.data, session })) : INVALID;
}

export async function unsubscribePush(endpoint: string): Promise<ActionResult> {
  return endpointInput.safeParse(endpoint).success ? runAsUser((session) => callBackend<null>("/push/unsubscribe", { method: "POST", body: { endpoint }, session })) : INVALID;
}

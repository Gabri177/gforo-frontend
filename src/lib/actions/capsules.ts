"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { callBackend } from "../api/backend";
import { runAsUser, type ActionResult } from "./run";

const id = z.number().int().positive();
const INVALID: ActionResult<never> = { ok: false, code: 40018 };

export async function discardCapsule(capsuleId: number): Promise<ActionResult> {
  if (!id.safeParse(capsuleId).success) return INVALID;
  const result = await runAsUser((session) => callBackend<null>(`/capsule/${capsuleId}`, { method: "DELETE", session }));
  if (result.ok) refresh();
  return result;
}

/** 没能打开的，把写的东西拿回来。还埋着的后端不给看。 */
export async function readCapsule(capsuleId: number): Promise<ActionResult<string>> {
  return id.safeParse(capsuleId).success ? runAsUser((session) => callBackend<string>(`/capsule/${capsuleId}`, { session })) : INVALID;
}

"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { callBackend } from "../api/backend";
import { QUALITIES, SIDE_LIMITS, type UploadEffect } from "../uploads";
import { runAsUser, type ActionResult } from "./run";

const INVALID: ActionResult<never> = { ok: false, code: 40018 };
/** 最大能填多少由后端定，这里只挡住不是数字的 */
const mb = z.number().int().min(1);
const size = { imageMb: mb.nullable(), fileMb: mb.nullable(), spaceMb: mb.nullable() };
const limitsInput = z.object({
  version: z.string().max(64),
  start: z.object({ imageMb: mb, fileMb: mb, spaceMb: mb }),
  /** 只带改过的 */
  titles: z.array(z.object({ id: z.number().int().positive(), ...size })).max(1000),
});
export type LimitsInput = z.input<typeof limitsInput>;

/**
 * 保存每一级能传多大。ask：先不存，看看会让多少人变少；没有人变少就直接存。
 * 返回 null 是存好了，不然就是要先问一句的。
 */
export async function saveLimits(input: LimitsInput, ask: "always" | "ifFewer" | "never"): Promise<ActionResult<UploadEffect | null>> {
  const parsed = limitsInput.safeParse(input);
  if (!parsed.success) return INVALID;
  const body = parsed.data;
  if (ask !== "never") {
    const effect = await runAsUser((session) => callBackend<UploadEffect>("/admin/settings/uploads/check", { method: "POST", body, session, timeoutMs: 30_000 }));
    if (!effect.ok || ask === "always" || effect.data.people > 0) return effect;
  }
  const result = await runAsUser((session) => callBackend<unknown>("/admin/settings/uploads", { method: "PUT", body, session }));
  if (!result.ok) return result;
  // 称号页上也写着能传多大，见 actions/titles.ts 里的 TITLES_TAG
  updateTag("titles");
  refresh();
  return { ok: true, data: null };
}

const compressionInput = z.object({ enabled: z.boolean(), quality: z.enum(QUALITIES), maxSide: z.number().int().min(SIDE_LIMITS.min).max(SIDE_LIMITS.max) });
export async function saveCompression(input: z.input<typeof compressionInput>): Promise<ActionResult> {
  const parsed = compressionInput.safeParse(input);
  if (!parsed.success) return INVALID;
  const result = await runAsUser((session) => callBackend<unknown>("/admin/settings/uploads/compression", { method: "PUT", body: parsed.data, session }));
  if (!result.ok) return result;
  refresh();
  return { ok: true, data: null };
}

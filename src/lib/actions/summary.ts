"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { callBackend } from "../api/backend";
import { summaryTag } from "../api/queries";
import type { AiSettings, SummaryView } from "../api/types";
import { runAsUser, type ActionResult } from "./run";

const INVALID: ActionResult<never> = { ok: false, code: 40018 };
const postId = z.number().int().positive();

/** 让 AI 写一份。读一个长帖子要十几秒，最慢的时候后端还会再试一次。 */
export async function writeSummary(id: number): Promise<ActionResult<SummaryView>> {
  if (!postId.safeParse(id).success) return INVALID;
  const result = await runAsUser((session) => callBackend<SummaryView>(`/post/summary/${id}`, { method: "POST", session, timeoutMs: 200_000 }));
  if (result.ok) updateTag(summaryTag(id));
  return result;
}

/** 别人正在写的时候，隔一会儿来看写好没有。 */
export async function readSummary(id: number): Promise<ActionResult<SummaryView | null>> {
  return postId.safeParse(id).success ? runAsUser((session) => callBackend<SummaryView | null>(`/post/summary/${id}`, { session })) : INVALID;
}

const settingsInput = z.object({ enabled: z.boolean(), key: z.string().trim().max(300), model: z.string().max(60), dayMax: z.number().int().min(1).max(10_000) });

/** 打开时后端会先试一次密钥，不能用就不保存。 */
export async function saveAiSettings(input: z.input<typeof settingsInput>): Promise<ActionResult> {
  const parsed = settingsInput.safeParse(input);
  if (!parsed.success) return INVALID;
  const result = await runAsUser((session) => callBackend<AiSettings>("/admin/settings/ai", { method: "PUT", body: parsed.data, session, timeoutMs: 16_000 }));
  if (!result.ok) return result;
  refresh();
  return { ok: true, data: null };
}

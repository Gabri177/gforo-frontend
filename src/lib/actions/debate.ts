"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { callBackend } from "../api/backend";
import type { DebateView, Side } from "../debate";
import { runAsUser, type ActionResult } from "./run";

/** 站到一边，或者换到另一边（只能换一次）。 */
export async function takeSide(postId: number, side: Side): Promise<ActionResult<DebateView>> {
  const parsed = z.object({ postId: z.number().int().positive(), side: z.enum(["A", "B"]) }).safeParse({ postId, side });
  if (!parsed.success) return { ok: false, code: 40018 };
  const result = await runAsUser((session) => callBackend<DebateView>(`/play/debate/${parsed.data.postId}/${parsed.data.side}`, { method: "PUT", session }));
  if (result.ok) refresh();
  return result;
}

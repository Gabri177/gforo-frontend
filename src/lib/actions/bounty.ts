"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { callBackend } from "../api/backend";
import { FEED_TAG } from "../api/queries";
import type { BountyView } from "../bounty";
import { runAsUser, type ActionResult } from "./run";

const id = z.number().int().positive();

/** 楼主采纳一条回复，押着的砖马上给对方。 */
export async function acceptAnswer(postId: number, commentId: number): Promise<ActionResult<BountyView>> {
  if (!id.safeParse(postId).success || !id.safeParse(commentId).success) return { ok: false, code: 40018 };
  const result = await runAsUser((session) => callBackend<BountyView>(`/play/bounty/${postId}/accept/${commentId}`, { method: "POST", session }));
  if (result.ok) updateTag(FEED_TAG);
  // 没成也刷新：多半是已经有结果了，页面上的还是旧的
  refresh();
  return result;
}

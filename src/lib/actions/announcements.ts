"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { ANNOUNCEMENT_LIMITS as MAX, isTarget } from "../announcements";
import { callBackend } from "../api/backend";
import { LAYOUT_TAG } from "../api/queries";
import { NO_ICON } from "../boards";
import { hasText } from "../utils";
import { imageSrc } from "./inputs";
import { runAsUser, type ActionResult } from "./run";

const id = z.number().int().positive();
const text = (max: number) => z.string().trim().max(max).refine(hasText);
const announcementInput = z.object({
  id: id.optional(),
  title: text(MAX.title),
  description: text(MAX.description),
  imageUrl: z.union([z.literal(""), imageSrc(MAX.imageUrl)]),
  targetUrl: z.string().trim().max(MAX.targetUrl).refine((value) => !value || isTarget(value)),
});

const done = (result: ActionResult<unknown>): ActionResult => {
  if (!result.ok) return result;
  updateTag(LAYOUT_TAG);
  refresh();
  return { ok: true, data: null };
};

/** 有 id 是修改，没有是新建。 */
export async function saveAnnouncement(input: z.input<typeof announcementInput>): Promise<ActionResult> {
  const parsed = announcementInput.safeParse(input);
  if (!parsed.success) return { ok: false, code: 40018 };
  // 后端不接受空的图片地址，和板块图标一样存一个占位符
  const body = { ...parsed.data, imageUrl: parsed.data.imageUrl || NO_ICON };
  return done(await runAsUser((session) => callBackend<unknown>("/layout/carousel", { method: body.id ? "PUT" : "POST", body, session })));
}

export async function deleteAnnouncement(announcementId: number): Promise<ActionResult> {
  if (!id.safeParse(announcementId).success) return { ok: false, code: 40018 };
  return done(await runAsUser((session) => callBackend<unknown>(`/layout/carousel/${announcementId}`, { method: "DELETE", session })));
}

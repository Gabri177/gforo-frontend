"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { callBackend } from "../api/backend";
import { EFFECTS } from "../badges";
import { TITLE_LIMITS as MAX, WEAR_NOTHING, type OwnTitle } from "../titles";
import { hasText } from "../utils";
import { imageSrc } from "./inputs";
import { AUTO_KINDS } from "../i18n/features/badges";
import { runAsUser, type ActionResult } from "./run";

const INVALID: ActionResult<never> = { ok: false, code: 40018 };
const id = z.number().int().positive();
/** 称号没有放进缓存。更新这个标签，是让浏览器别再用提前加载好的旧页面。 */
const TITLES_TAG = "titles";

const change = async <T = unknown>(path: string, method: "POST" | "PUT" | "DELETE", body?: unknown): Promise<ActionResult<T>> => {
  const result = await runAsUser((session) => callBackend<T>(path, { method, body, session }));
  if (result.ok) {
    updateTag(TITLES_TAG);
    refresh();
  }
  return result;
};

/** 换一个称号戴上，0 是不戴。 */
export async function wearTitle(titleId: number): Promise<ActionResult<unknown>> {
  return titleId === WEAR_NOTHING || id.safeParse(titleId).success ? change(`/title/my/${titleId}`, "PUT") : INVALID;
}

const titleInput = z.object({
  id: id.optional(),
  name: z.string().trim().max(MAX.name).refine(hasText),
  description: z.string().trim().max(MAX.description),
  /** 做到什么就自动得到。只有新建时能选，不填就是等级或者由管理员发 */
  auto: z.enum(AUTO_KINDS).optional(),
  /** 要多少：等级是经验，自动徽章是天数这些。修改时不填就是不变 */
  exp: z.number().int().min(1).max(MAX.exp).optional(),
  iconUrl: imageSrc(MAX.iconUrl),
  /** 空的就是按图案自动配 */
  effect: z.enum(["", ...EFFECTS]),
});
/** 有 id 是修改，没有是新建。新建后返回它的 id。 */
export async function saveTitle(input: z.input<typeof titleInput>): Promise<ActionResult<number | null>> {
  const parsed = titleInput.safeParse(input);
  if (!parsed.success) return INVALID;
  const { id: titleId, exp: conditionValue, auto: conditionType, ...rest } = parsed.data;
  return titleId ? change("/title/update", "PUT", { id: titleId, conditionValue, ...rest }) : change("/title/add", "POST", { conditionValue, conditionType, ...rest });
}

/** 删完要离开这一页，所以不在这里刷新，不然会先闪一下“页面不存在”。 */
export async function deleteTitle(titleId: number): Promise<ActionResult<unknown>> {
  if (!id.safeParse(titleId).success) return INVALID;
  const result = await runAsUser((session) => callBackend<unknown>(`/title/${titleId}`, { method: "DELETE", session }));
  if (result.ok) updateTag(TITLES_TAG);
  return result;
}

export async function giveTitle(userId: number, titleId: number, give: boolean): Promise<ActionResult<unknown>> {
  return id.safeParse(userId).success && id.safeParse(titleId).success ? change(`/title/grant/${userId}/${titleId}`, give ? "PUT" : "DELETE") : INVALID;
}

/** 一个人有哪些称号。 */
export async function getTitlesOf(userId: number): Promise<ActionResult<OwnTitle[]>> {
  return id.safeParse(userId).success ? runAsUser((session) => callBackend(`/title/user/${userId}`, { session })) : INVALID;
}

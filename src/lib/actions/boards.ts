"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { callBackend } from "../api/backend";
import { BOARDS_TAG } from "../api/queries";
import { BOARD_LIMITS, BOARD_STATUS, CATEGORY_LIMITS, NO_ICON } from "../boards";
import { hasText } from "../utils";
import { imageSrc } from "./inputs";
import { runAsUser, type ActionResult } from "./run";

const text = (max: number) => z.string().trim().max(max).refine(hasText);
const boardInput = z.object({
  id: z.number().int().positive().optional(),
  name: text(BOARD_LIMITS.name),
  description: text(BOARD_LIMITS.description),
  iconUrl: z.union([z.literal(""), imageSrc(BOARD_LIMITS.iconUrl)]),
  visible: z.boolean(),
  categoryId: z.number().int().min(0),
  anonymous: z.boolean(),
  /** 什么时候封存，空就是一直开着 */
  closeTime: z.iso.datetime().nullable(),
});

/** 有 id 是修改，没有是新建。 */
export async function saveBoard(input: z.input<typeof boardInput>): Promise<ActionResult> {
  const parsed = boardInput.safeParse(input);
  if (!parsed.success) return { ok: false, code: 40018 };
  const { id, name, description, visible, categoryId, anonymous, closeTime } = parsed.data;
  const board = { name, description, categoryId, anonymous, closeTime, iconUrl: parsed.data.iconUrl || NO_ICON };
  const result = await runAsUser((session) => id
    ? callBackend<null>("/board/update", { method: "PUT", body: { ...board, id, status: visible ? BOARD_STATUS.normal : BOARD_STATUS.disabled }, session })
    : callBackend<null>("/board/add", { method: "POST", body: board, session }));
  if (!result.ok) return result;
  updateTag(BOARDS_TAG);
  refresh();
  return { ok: true, data: null };
}

const categoriesInput = z.array(z.object({ id: z.number().int().positive().optional(), name: text(CATEGORY_LIMITS.name) })).max(CATEGORY_LIMITS.count);
/** 按给的顺序整个存一遍，没列出来的就删掉。 */
export async function saveCategories(input: z.input<typeof categoriesInput>): Promise<ActionResult> {
  const parsed = categoriesInput.safeParse(input);
  if (!parsed.success) return { ok: false, code: 40018 };
  const result = await runAsUser((session) => callBackend<unknown>("/admin/board-category", { method: "PUT", body: { items: parsed.data }, session }));
  if (!result.ok) return result;
  updateTag(BOARDS_TAG);
  refresh();
  return { ok: true, data: null };
}

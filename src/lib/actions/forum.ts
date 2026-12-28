"use server";

import { refresh, revalidateTag, updateTag } from "next/cache";
import { z } from "zod";
import { callBackend } from "../api/backend";
import { BOARDS_TAG, FEED_TAG } from "../api/queries";
import type { PlayKind, Thread } from "../api/types";
import { POLL_LIMITS } from "../poll";
import { hasText } from "../utils";
import { runAsUser, type ActionResult } from "./run";

const INVALID: ActionResult<never> = { ok: false, code: 40018 };
const id = z.number().int().positive();
const text = (max: number) => z.string().trim().max(max).refine(hasText);

const postInput = z.object({ title: text(50), content: text(5000) });

const pollInput = z.object({ options: z.array(text(POLL_LIMITS.text)).min(2).max(POLL_LIMITS.options), multiple: z.boolean(), days: z.number().int().min(0).max(90) });
/** 玩法的设置长什么样由后端各自检查，这里只管大小。 */
const playInput = z.object({ kind: z.enum(["BOUNTY", "DEBATE", "PROPHECY", "RELAY", "CHALLENGE"]), setting: z.unknown().refine((setting) => (JSON.stringify(setting) ?? "").length <= 5000) });
/** 返回新帖子的编号；封成时间胶囊时是胶囊的编号。 */
export async function publishPost(input: { boardId: number; title: string; content: string; poll?: z.input<typeof pollInput>; play?: { kind: PlayKind; setting: unknown }; openTime?: string }): Promise<ActionResult<number>> {
  const parsed = postInput.extend({ boardId: id, poll: pollInput.optional(), play: playInput.optional(), openTime: z.iso.datetime().optional() }).safeParse(input);
  if (!parsed.success) return INVALID;
  const result = await runAsUser((session) => callBackend<number | { id: number }>("/post/publish", { method: "POST", body: parsed.data, session }));
  if (result.ok) {
    updateTag(FEED_TAG);
    updateTag(BOARDS_TAG);
  }
  // 封成时间胶囊时，返回的是胶囊，不是帖子
  return result.ok ? { ok: true, data: typeof result.data === "number" ? result.data : result.data.id } : result;
}

export async function updatePost(input: { id: number; title: string; content: string }): Promise<ActionResult> {
  const parsed = postInput.extend({ id }).safeParse(input);
  if (!parsed.success) return INVALID;
  const result = await runAsUser((session) => callBackend<null>("/post/update", { method: "PUT", body: parsed.data, session }));
  if (result.ok) updateTag(FEED_TAG);
  return result;
}

export async function deletePost(postId: number, asModerator: boolean): Promise<ActionResult> {
  if (!id.safeParse(postId).success) return INVALID;
  const path = asModerator ? `/admin/post/delete/${postId}` : `/post/${postId}`;
  const result = await runAsUser((session) => callBackend<null>(path, { method: "DELETE", session }));
  if (result.ok) {
    updateTag(FEED_TAG);
    updateTag(BOARDS_TAG);
  }
  return result;
}

const FLOOR_REPLY = z.object({ postId: id, content: text(2000) });

/** 盖一层新楼：直接回复帖子。返回现在的总层数，查不到时是 null。 */
export async function replyToPost(input: z.input<typeof FLOOR_REPLY>): Promise<ActionResult<number | null>> {
  const parsed = FLOOR_REPLY.safeParse(input);
  if (!parsed.success) return INVALID;
  const { postId, content } = parsed.data;
  const result = await runAsUser(async (session) => {
    await callBackend<null>("/comment/topost", { method: "POST", body: { entityId: postId, content }, session });
    // 写回复的这段时间别人可能也盖了楼，自己在第几层要以现在为准
    return callBackend<Thread>(`/post/detail/${postId}?currentPage=1&pageSize=1&isAsc=true`, { session }).then((thread) => thread.totalRows, () => null);
  });
  if (result.ok) {
    updateTag(FEED_TAG);
    updateTag(BOARDS_TAG);
    refresh();
  }
  return result;
}

const NESTED_REPLY = z.object({
  postId: id,
  /** 为 null 时点评主楼，否则回复这一层。 */
  floorId: id.nullable(),
  /** 在回楼里的哪一条，直接回这一层时为 null。该通知谁由后端来定。 */
  replyTo: id.nullable(),
  /** 段评：评的是主楼或这一层里的哪一句 */
  quote: text(200).optional(),
  content: text(500),
});

/** 在某一层里回复。 */
export async function replyInFloor(input: z.input<typeof NESTED_REPLY>): Promise<ActionResult> {
  const parsed = NESTED_REPLY.safeParse(input);
  if (!parsed.success) return INVALID;
  const { postId, floorId, replyTo, content, quote } = parsed.data;
  const body = {
    entityType: floorId === null ? 1 : 2,
    entityId: floorId ?? postId,
    ...(replyTo !== null && { replyToId: replyTo }),
    ...(quote && { quote }),
    postId,
    content,
  };
  const result = await runAsUser((session) => callBackend<null>("/comment/tocomment", { method: "POST", body, session }));
  if (result.ok) {
    updateTag(FEED_TAG);
    refresh();
  }
  return result;
}

export async function updateComment(commentId: number, content: string, nested: boolean): Promise<ActionResult> {
  const parsed = z.object({ id, content: text(nested ? 500 : 2000) }).safeParse({ id: commentId, content });
  if (!parsed.success) return INVALID;
  const result = await runAsUser((session) => callBackend<null>("/comment/update", { method: "PUT", body: parsed.data, session }));
  if (result.ok) refresh();
  return result;
}

export async function deleteComment(commentId: number, asModerator: boolean): Promise<ActionResult> {
  if (!id.safeParse(commentId).success) return INVALID;
  const path = asModerator ? `/admin/comment/delete/${commentId}` : `/comment/${commentId}`;
  const result = await runAsUser((session) => callBackend<null>(path, { method: "DELETE", session }));
  if (result.ok) {
    updateTag(FEED_TAG);
    updateTag(BOARDS_TAG);
    refresh();
  }
  return result;
}

export async function toggleLike(kind: "post" | "comment", targetId: number): Promise<ActionResult> {
  if (!id.safeParse(targetId).success || (kind !== "post" && kind !== "comment")) return INVALID;
  const result = await runAsUser((session) => callBackend<null>(`/like/${kind}/${targetId}`, { method: "POST", session }));
  if (result.ok) {
    if (kind === "post") revalidateTag(FEED_TAG, "max");
    // 浏览器会把看过的页面留一小会儿，不刷新的话，走开再回来赞又没了
    refresh();
    return { ok: true, data: null };
  }
  return result;
}

"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { callBackend } from "../api/backend";
import { BOARDS_TAG, FEED_TAG, LAYOUT_TAG } from "../api/queries";
import { BROADCAST_LIMITS, REPORT_LIMITS, ROLE_LIMITS } from "../admin";
import { COMMUNITY_LIMITS } from "../community";
import { hasText } from "../utils";
import { runAsUser, type ActionResult } from "./run";

const INVALID: ActionResult<never> = { ok: false, code: 40018 };
const id = z.number().int().positive();
const text = (max: number) => z.string().trim().max(max).refine(hasText);

const change = async (path: string, method: "POST" | "PUT" | "DELETE", body?: unknown): Promise<ActionResult> => {
  const result = await runAsUser((session) => callBackend<unknown>(path, { method, body, session }));
  if (!result.ok) return result;
  refresh();
  return { ok: true, data: null };
};

const REPORT_TYPES = { post: 1, comment: 2, message: 4 };
const reportInput = z.object({ kind: z.enum(["post", "comment", "message"]), id, reason: text(REPORT_LIMITS.reason) });
/** 任何登录的人都能举报。 */
export async function submitReport(input: z.input<typeof reportInput>): Promise<ActionResult> {
  const parsed = reportInput.safeParse(input);
  if (!parsed.success) return INVALID;
  const { kind, id: targetId, reason } = parsed.data;
  const result = await runAsUser((session) => callBackend<unknown>("/report/submit", { method: "POST", body: { targetType: REPORT_TYPES[kind], targetId, reason }, session }));
  return result.ok ? { ok: true, data: null } : result;
}

const rate = z.number().int().min(1).max(COMMUNITY_LIMITS.rate);
const day = z.number().int().min(1).max(COMMUNITY_LIMITS.day);
const communityInput = z.object({ posts: rate, replies: rate, messages: rate, dayPosts: day, dayReplies: day, dayMessages: day, words: z.string().max(COMMUNITY_LIMITS.words), rules: z.string().max(COMMUNITY_LIMITS.page), privacy: z.string().max(COMMUNITY_LIMITS.page) });
export async function saveCommunity(input: z.input<typeof communityInput>): Promise<ActionResult> {
  const parsed = communityInput.safeParse(input);
  if (!parsed.success) return INVALID;
  const result = await runAsUser((session) => callBackend<unknown>("/admin/community", { method: "PUT", body: parsed.data, session }));
  if (!result.ok) return result;
  updateTag(LAYOUT_TAG);
  refresh();
  return { ok: true, data: null };
}

const handleInput = z.object({
  id, approved: z.boolean(), note: z.string().trim().max(REPORT_LIMITS.note),
  /** 同时删掉被举报的内容 */
  remove: z.object({ kind: z.enum(["post", "comment"]), id }).optional(),
});
export async function handleReport(input: z.input<typeof handleInput>): Promise<ActionResult> {
  const parsed = handleInput.safeParse(input);
  if (!parsed.success) return INVALID;
  const { id: reportId, approved, note, remove } = parsed.data;
  if (remove) {
    const removed = await runAsUser((session) => callBackend<unknown>(`/admin/${remove.kind}/delete/${remove.id}`, { method: "DELETE", session }));
    // 已经被别人删掉的，也算删好了
    if (!removed.ok && ![40024, 40025, 40030].includes(removed.code)) return removed;
    updateTag(FEED_TAG);
    updateTag(BOARDS_TAG);
  }
  return change("/report/handle", "PUT", { id: reportId, isApproved: approved, handleNote: note });
}

export async function setUserActive(userId: number, active: boolean): Promise<ActionResult> {
  return id.safeParse(userId).success ? change(`/admin/user/${active ? "activate" : "disable"}/${userId}`, "PUT") : INVALID;
}

export async function signOutUser(userId: number): Promise<ActionResult> {
  return id.safeParse(userId).success ? change(`/admin/user/logout/${userId}`, "DELETE") : INVALID;
}

/** 改完对方所有设备都会退出。 */
export async function setUserPassword(userId: number, newPassword: string): Promise<ActionResult> {
  return id.safeParse(userId).success && z.string().min(6).max(20).safeParse(newPassword).success ? change(`/admin/user/change-password/${userId}`, "PUT", { newPassword }) : INVALID;
}

export async function closeUser(userId: number): Promise<ActionResult> {
  return id.safeParse(userId).success ? change(`/admin/user/delete/${userId}`, "DELETE") : INVALID;
}

const personRoleInput = z.object({ userId: id, roleId: id, boardIds: z.array(id).max(500) });
export async function setUserRole(input: z.input<typeof personRoleInput>): Promise<ActionResult> {
  const parsed = personRoleInput.safeParse(input);
  if (!parsed.success) return INVALID;
  const { userId, roleId, boardIds } = parsed.data;
  return change("/permission/user-role", "PUT", { userId, roleIds: [roleId], boardIds });
}

const roleInput = z.object({ id: id.nullable(), name: text(ROLE_LIMITS.name), description: z.string().trim().max(ROLE_LIMITS.description), permissionIds: z.array(id).max(300) });
/** id 是 null 就是新建。 */
export async function saveRole(input: z.input<typeof roleInput>): Promise<ActionResult> {
  const parsed = roleInput.safeParse(input);
  if (!parsed.success) return INVALID;
  const { id: roleId, name: roleName, description: roleDescription, permissionIds } = parsed.data;
  return change("/permission/role-permission", roleId ? "PUT" : "POST", { ...(roleId && { roleId }), roleName, roleDescription, permissionIds });
}

export async function deleteRole(roleId: number): Promise<ActionResult> {
  return id.safeParse(roleId).success ? change(`/permission/role/${roleId}`, "DELETE") : INVALID;
}

const broadcastInput = z.object({ title: text(BROADCAST_LIMITS.title), content: text(BROADCAST_LIMITS.content) });
export async function sendBroadcast(input: z.input<typeof broadcastInput>): Promise<ActionResult> {
  const parsed = broadcastInput.safeParse(input);
  return parsed.success ? change("/admin/notification", "POST", parsed.data) : INVALID;
}

const broadcastChange = broadcastInput.extend({ id, again: z.boolean() });
/** again：让所有人重新看到一次。 */
export async function editBroadcast(input: z.input<typeof broadcastChange>): Promise<ActionResult> {
  const parsed = broadcastChange.safeParse(input);
  return parsed.success ? change("/admin/notification", "PUT", parsed.data) : INVALID;
}

export async function deleteBroadcast(broadcastId: number): Promise<ActionResult> {
  return id.safeParse(broadcastId).success ? change(`/admin/notification/${broadcastId}`, "DELETE") : INVALID;
}

/** 0 普通，1 置顶，2 精华，3 置顶加精华 */
export async function setPostType(postId: number, type: number): Promise<ActionResult> {
  if (!id.safeParse(postId).success || ![0, 1, 2, 3].includes(type)) return INVALID;
  const result = await change(`/post/change-type/${postId}/${type}`, "PUT");
  if (result.ok) updateTag(FEED_TAG);
  return result;
}

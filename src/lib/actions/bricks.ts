"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { callBackend } from "../api/backend";
import { peekTreasure } from "../api/extras";
import { BOARDS_TAG, PROPOSALS_TAG } from "../api/queries";
import { getVisitorLang } from "../api/visitor";
import { GRANT_LIMITS, PROPOSAL_LIMITS as MAX, type Proposal } from "../bricks";
import { FILE_KEY } from "../files";
import { dictionaries } from "../i18n/dictionaries";
import { hasText } from "../utils";
import { runAsUser, type ActionResult } from "./run";

const INVALID: ActionResult<never> = { ok: false, code: 40018 };
const id = z.number().int().positive();
const text = (max: number) => z.string().trim().max(max).refine(hasText);
/** 同一次操作用同一个编号，网络不好重发时，后端只算一次。 */
const requestId = z.uuid();

const refreshed = <T>(result: ActionResult<T>): ActionResult<T> => {
  if (result.ok) refresh();
  return result;
};

/** 每天第一次打开论坛时自动调用。今天领过了，earned 就是 0。 */
export async function checkIn(): Promise<ActionResult<{ earned: number; streak: number; balance: number }>> {
  return runAsUser((session) => callBackend("/brick/check-in", { method: "POST", session }));
}

const tipInput = z.object({ postId: id, commentId: id.optional(), amount: z.number().int().min(1).max(100), requestId });
/** 返回自己还剩多少砖。 */
export async function tip(input: z.input<typeof tipInput>): Promise<ActionResult<number>> {
  const parsed = tipInput.safeParse(input);
  if (!parsed.success) return INVALID;
  return refreshed(await runAsUser((session) => callBackend<number>("/brick/tip", { method: "POST", body: parsed.data, session })));
}

const proposalInput = z.object({ name: text(MAX.name), description: text(MAX.description) });
export async function proposeBoard(input: z.input<typeof proposalInput>): Promise<ActionResult<Proposal>> {
  const parsed = proposalInput.safeParse(input);
  if (!parsed.success) return INVALID;
  updateTag(PROPOSALS_TAG);
  return refreshed(await runAsUser((session) => callBackend<Proposal>("/board-proposal", { method: "POST", body: parsed.data, session })));
}

const backInput = z.object({ id, amount: z.number().int().min(1), requestId });
export async function backProposal(input: z.input<typeof backInput>): Promise<ActionResult<Proposal>> {
  const parsed = backInput.safeParse(input);
  if (!parsed.success) return INVALID;
  const { id: proposalId, ...body } = parsed.data;
  const result = await runAsUser((session) => callBackend<Proposal>(`/board-proposal/${proposalId}/back`, { method: "POST", body, session }));
  // 凑满的那一下，新板块就建好了
  if (result.ok && result.data.status === "BUILT") updateTag(BOARDS_TAG);
  updateTag(PROPOSALS_TAG);
  return refreshed(result);
}

const change = async (path: string, method: "PUT" | "DELETE", body?: unknown): Promise<ActionResult> => {
  const result = await runAsUser((session) => callBackend<unknown>(path, { method, body, session }));
  if (path.includes("board-proposal")) updateTag(PROPOSALS_TAG);
  return refreshed(result.ok ? { ok: true, data: null } : result);
};

export async function withdrawBricks(proposalId: number): Promise<ActionResult> {
  return id.safeParse(proposalId).success ? change(`/board-proposal/${proposalId}/back`, "DELETE") : INVALID;
}

export async function cancelProposal(proposalId: number): Promise<ActionResult> {
  return id.safeParse(proposalId).success ? change(`/board-proposal/${proposalId}`, "DELETE") : INVALID;
}

export async function rejectProposal(proposalId: number, note: string): Promise<ActionResult> {
  const parsed = z.object({ id, note: text(MAX.note) }).safeParse({ id: proposalId, note });
  return parsed.success ? change(`/admin/board-proposal/${proposalId}/reject`, "PUT", { note: parsed.data.note }) : INVALID;
}

export async function saveProposalGoal(goal: number): Promise<ActionResult> {
  return z.number().int().min(MAX.goal[0]).max(MAX.goal[1]).safeParse(goal).success ? change("/admin/board-proposal/goal", "PUT", { goal }) : INVALID;
}

const grantInput = z.object({
  /** 不填就是发给所有人 */
  userId: id.optional(),
  amount: z.number().int().min(-GRANT_LIMITS.amount).max(GRANT_LIMITS.amount).refine((amount) => amount !== 0),
  note: text(GRANT_LIMITS.note),
  requestId,
});
/** 发给一个人时返回实际变了多少，发给所有人时返回发了多少人。 */
export async function grantBricks(input: z.input<typeof grantInput>): Promise<ActionResult<number>> {
  const parsed = grantInput.safeParse(input);
  if (!parsed.success) return INVALID;
  return refreshed(await runAsUser((session) => callBackend<number>("/admin/brick/grant", { method: "POST", body: parsed.data, session, timeoutMs: 60_000 })));
}

/** 挖这个帖子里的金砖。先到的人得，一人一天一块。 */
export async function claimTreasure(postId: number): Promise<ActionResult<{ amount: number }>> {
  return id.safeParse(postId).success ? runAsUser((session) => callBackend(`/treasure/${postId}`, { method: "POST", session })) : INVALID;
}

/** 金砖还在不在，被谁挖走了。 */
export async function lookForTreasure(postId: number) {
  return id.safeParse(postId).success ? peekTreasure(postId, dictionaries[await getVisitorLang()]) : null;
}

export async function deleteFile(key: string): Promise<ActionResult> {
  return FILE_KEY.test(key) ? change(`/file/${key}`, "DELETE") : INVALID;
}

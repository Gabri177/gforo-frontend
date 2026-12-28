"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { callBackend } from "../api/backend";
import type { NoticePage } from "../api/types";
import { runAsUser, type ActionResult } from "./run";

export async function readNotice(id: number): Promise<ActionResult> {
  if (!z.number().int().positive().safeParse(id).success) return { ok: false, code: 40018 };
  const result = await runAsUser((session) => callBackend<null>(`/notification/${id}`, { method: "PUT", session }));
  if (result.ok) refresh();
  return result;
}

/** 内容已经删了的通知：看到了就算读过。不刷新页面，正看着的列表不会少一条。 */
export async function seeGoneNotices(ids: number[]): Promise<ActionResult> {
  if (!z.array(z.number().int().positive()).min(1).max(50).safeParse(ids).success) return { ok: false, code: 40018 };
  return runAsUser(async (session) => { await Promise.all(ids.map((id) => callBackend<null>(`/notification/${id}`, { method: "PUT", session }))); return null; });
}

export async function readAllNotices(): Promise<ActionResult> {
  const result = await runAsUser(async (session) => {
    await callBackend<null>("/notification", { method: "PUT", session });
    // 后端的“全部已读”漏掉了发给所有人的系统通知，剩下的一条条标
    const left = await callBackend<NoticePage>("/notification/unread?currentPage=1&pageSize=50", { session });
    await Promise.all(left.notificationList.map(({ id }) => callBackend<null>(`/notification/${id}`, { method: "PUT", session })));
    return null;
  });
  if (result.ok) refresh();
  return result;
}

"use server";

import { z } from "zod";
import { callBackend } from "../api/backend";
import { postMessage } from "../api/chat";
import { CHAT_LIMITED, MESSAGE_MAX, type ChatUpdate } from "../chat";
import { hasText } from "../utils";
import { runAsUser, type ActionResult } from "./run";

const id = z.number().int().positive();
const messageSchema = z.object({ to: id, chat: id.nullable(), after: z.number().int().min(0), content: z.string().trim().max(MESSAGE_MAX).refine(hasText) });

export async function sendMessage(input: z.input<typeof messageSchema>): Promise<ActionResult<ChatUpdate>> {
  const parsed = messageSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: 40018 };
  const result = await runAsUser((session) => postMessage(session, parsed.data));
  if (!result.ok) return result;
  if (result.data === "limited") return { ok: false, code: CHAT_LIMITED };
  return { ok: true, data: result.data };
}

/** 后端会把双方的记录一起删掉。 */
export async function deleteChat(chat: number): Promise<ActionResult> {
  if (!id.safeParse(chat).success) return { ok: false, code: 40018 };
  return runAsUser((session) => callBackend<null>(`/chat/session/${chat}`, { method: "DELETE", session }));
}

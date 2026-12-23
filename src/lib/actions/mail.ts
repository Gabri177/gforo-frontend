"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { callBackend } from "../api/backend";
import type { MailSettings } from "../api/types";
import { getVisitorLang } from "../api/visitor";
import { runAsUser, type ActionResult } from "./run";

const settings = z.object({
  host: z.string().trim().min(1).max(255),
  port: z.number().int().min(1).max(65535),
  encryption: z.enum(["STARTTLS", "SSL", "NONE"]),
  username: z.string().trim().min(1).max(255),
  password: z.string().max(255),
  fromName: z.string().trim().max(100),
});

export async function saveMailSettings(input: z.input<typeof settings>): Promise<ActionResult> {
  const parsed = settings.safeParse(input);
  if (!parsed.success) return { ok: false, code: 40018 };
  const result = await runAsUser((session) =>
    callBackend<MailSettings>("/admin/settings/mail", { method: "PUT", body: parsed.data, session }),
  );
  if (!result.ok) return result;
  refresh();
  return { ok: true, data: null };
}

export async function sendTestMail(to: string): Promise<ActionResult<{ success: boolean; message: string | null }>> {
  const parsed = z.email().max(255).safeParse(to.trim());
  if (!parsed.success) return { ok: false, code: 40018 };
  const lang = await getVisitorLang();
  return runAsUser((session) =>
    callBackend("/admin/settings/mail/test", { method: "POST", lang, body: { to: parsed.data }, session, timeoutMs: 40_000 }),
  );
}

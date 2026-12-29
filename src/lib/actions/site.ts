"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { callBackend } from "../api/backend";
import { SITE_TAG } from "../site";
import { SITE_LIMITS, tidyAddress, type SiteTime } from "../site-address";
import { runAsUser, type ActionResult } from "./run";

const time = (key: SiteTime) => z.number().int().min(SITE_LIMITS[key][0]).max(SITE_LIMITS[key][1]);
const input = z.object({
  address: z.string().trim().max(200).transform((value) => (value ? tidyAddress(value) : "")).pipe(z.string()),
  codeMinutes: time("codeMinutes"), mailMinutes: time("mailMinutes"), loginTries: time("loginTries"), usernameDays: time("usernameDays"), emailDays: time("emailDays"),
});

export async function saveSiteSettings(values: z.input<typeof input>): Promise<ActionResult> {
  const parsed = input.safeParse(values);
  if (!parsed.success) return { ok: false, code: 40018 };
  const result = await runAsUser((session) => callBackend<unknown>("/admin/settings/site", { method: "PUT", body: parsed.data, session }));
  if (!result.ok) return result;
  updateTag(SITE_TAG);
  refresh();
  return { ok: true, data: null };
}

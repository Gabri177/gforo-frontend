"use server";

import { refresh } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { callBackend } from "../api/backend";
import { getVisitor } from "../api/visitor";
import { CONNECT_LIMITS, type Connection } from "../connect";
import { siteOf } from "../site";
import { SCOPES, type Scope } from "../tokens";
import { runAsUser, type ActionResult } from "./run";

const INVALID: ActionResult<never> = { ok: false, code: 40018 };
const id = z.number().int().positive();
const ask = z.string().min(8).max(100);
const here = async () => siteOf(await headers());
const scopes = z.array(z.enum(SCOPES)).min(1).max(SCOPES.length);

/** 点了“连上”。返回浏览器接下来去哪里，命令行的哪里都不用去。只能在本站的页面上点：别的网站发来的，Next 不收。 */
export async function approveAsk(input: { ask: string; scopes: Scope[]; connection: number | null }): Promise<ActionResult<{ to: string | null }>> {
  const parsed = z.object({ ask, scopes, connection: id.nullable() }).safeParse(input);
  if (!parsed.success) return INVALID;
  // 程序会核对答复里写的网址，要和它自己用的一样，不然不肯登录
  const [visitor, site] = await Promise.all([getVisitor(), here()]);
  return runAsUser((session) => callBackend<{ to: string | null }>("/connect/approve", { method: "POST", body: parsed.data, session, visitor, site }));
}

export async function denyAsk(input: string): Promise<ActionResult> {
  const parsed = ask.safeParse(input);
  if (!parsed.success) return INVALID;
  const site = await here();
  return runAsUser((session) => callBackend<null>("/connect/deny", { method: "POST", body: { ask: parsed.data }, session, site }));
}

export async function renewConnection(input: number): Promise<ActionResult<Connection>> {
  const parsed = id.safeParse(input);
  if (!parsed.success) return INVALID;
  const visitor = await getVisitor();
  return runAsUser((session) => callBackend<Connection>(`/connect/${parsed.data}/renew`, { method: "POST", session, visitor }));
}

export async function allowScopes(input: number, wanted: Scope[]): Promise<ActionResult<Connection>> {
  const parsed = z.object({ id, scopes }).safeParse({ id: input, scopes: wanted });
  return parsed.success ? runAsUser((session) => callBackend<Connection>(`/connect/${parsed.data.id}/scopes`, { method: "PUT", body: { scopes: parsed.data.scopes }, session })) : INVALID;
}

export async function disconnect(input: number): Promise<ActionResult> {
  const parsed = id.safeParse(input);
  return parsed.success ? runAsUser((session) => callBackend<null>(`/connect/${parsed.data}`, { method: "DELETE", session })) : INVALID;
}

export async function saveConnectSettings(input: { idleDays: number; ageDays: number }): Promise<ActionResult> {
  const parsed = z.object({ idleDays: z.number().int().min(1).max(CONNECT_LIMITS.idle), ageDays: z.number().int().min(1).max(CONNECT_LIMITS.age) }).refine((value) => value.idleDays <= value.ageDays).safeParse(input);
  if (!parsed.success) return INVALID;
  const result = await runAsUser((session) => callBackend<unknown>("/admin/settings/connect", { method: "PUT", body: parsed.data, session }));
  if (!result.ok) return result;
  refresh();
  return { ok: true, data: null };
}

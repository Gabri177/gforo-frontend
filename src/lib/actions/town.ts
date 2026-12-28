"use server";

import { z } from "zod";
import { callBackend } from "../api/backend";
import { PALETTE, SIDE, type Rect } from "../town/pixels";
import { runAsUser, type ActionResult } from "./run";

const at = z.number().int().min(0).max(SIDE - 1);
const length = z.number().int().min(1).max(SIDE);
const colourIn = z.number().int().min(0).max(PALETTE.length - 1);

/** 画一格。成功时返回还要等几秒才能画下一格。 */
export async function paint(x: number, y: number, colour: number): Promise<ActionResult<number>> {
  const [column, row, shade] = [at.parse(x), at.parse(y), colourIn.parse(colour)];
  return runAsUser((session) => callBackend<number>(`/town/canvas/pixel/${column}/${row}/${shade}`, { method: "PUT", session }));
}

/** 管理员把一块变回白纸。 */
export async function wipeCanvas(rect: Rect): Promise<ActionResult> {
  const query = new URLSearchParams(Object.entries(z.object({ x: at, y: at, width: length, height: length }).parse(rect)).map(([key, value]) => [key, String(value)]));
  return runAsUser(async (session) => { await callBackend(`/admin/town/canvas?${query}`, { method: "DELETE", session }); return null; });
}

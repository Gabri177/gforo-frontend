"use server";

import { callBackend } from "../api/backend";
import { FILE_KEY } from "../files";
import type { MediaStatus } from "../media";
import { runAsUser, type ActionResult } from "./run";

const INVALID: ActionResult<never> = { ok: false, code: 40018 };
const ask = (path = "", method: "GET" | "POST" | "DELETE" = "GET") => runAsUser((session) => callBackend<MediaStatus>(`/admin/media${path}`, { method, session }));

/** 后台“自动压缩”开着时，隔几秒来看一次。 */
export const readMedia = async (): Promise<ActionResult<MediaStatus>> => ask();
/** 不写 key 就是没压成的全部再试一次 */
export const retryMedia = async (key?: string): Promise<ActionResult<MediaStatus>> => (key === undefined ? ask("/retry", "POST") : FILE_KEY.test(key) ? ask(`/retry?key=${key}`, "POST") : INVALID);
/** 以前传的也压一遍，或者停下 */
export const compressOlder = async (start: boolean): Promise<ActionResult<MediaStatus>> => ask("/older", start ? "POST" : "DELETE");

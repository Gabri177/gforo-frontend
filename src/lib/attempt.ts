import type { ActionResult } from "./actions/run";

/** 请求没到网站服务器时的错误码，后端不会用到负数。 */
export const OFFLINE = -1;

/** 断网时调用服务器会直接抛错，不接住的话整页会变成出错页，写了一半的内容就没了。 */
export const attempt = <T>(call: Promise<ActionResult<T>>): Promise<ActionResult<T>> => call.catch(() => ({ ok: false, code: OFFLINE }));

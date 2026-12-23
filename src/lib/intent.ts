/**
 * 没登录时点了“赞”或“回复”，先记下来，登录后接着做，不用再找到那一层重点一次。
 * 只记在这个标签页里。注册要去邮箱拿验证码，所以多留一会儿。
 */
const KEY = "gf_intent";
const KEEP_MS = 60 * 60 * 1000;
const listeners = new Set<() => void>();

export function rememberIntent(action: string) {
  try { sessionStorage.setItem(KEY, JSON.stringify({ action, at: Date.now() })); } catch { /* 存不了就登录后自己点 */ }
  listeners.forEach((listener) => listener());
}

/** 登录后接着做时还要用到的细节，比如投票选了哪几个。 */
export function keepDetail(action: string, detail: unknown) {
  try { sessionStorage.setItem(`${KEY}:${action}`, JSON.stringify(detail)); } catch { /* 存不了就登录后自己选 */ }
}

export function takeDetail(action: string): unknown {
  try {
    const saved = sessionStorage.getItem(`${KEY}:${action}`);
    sessionStorage.removeItem(`${KEY}:${action}`);
    return JSON.parse(saved ?? "null");
  } catch {
    return null;
  }
}

export function forgetIntent() {
  try { sessionStorage.removeItem(KEY); } catch { /* 同上 */ }
}

/** 刚才想做的是不是这件事。是的话只算一次。 */
export function takeIntent(action: string): boolean {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    if (saved?.action !== action) return false;
    forgetIntent();
    return Date.now() - saved.at < KEEP_MS;
  } catch {
    return false;
  }
}

export function onIntent(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

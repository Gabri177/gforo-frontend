"use client";

import { getPushKey, subscribePush, unsubscribePush } from "./actions/push";
import type { ActionResult } from "./actions/run";
import { attempt } from "./attempt";
import type { Lang } from "./i18n/dictionaries";

/** install：iPhone 上要先放到主屏幕；denied：浏览器不让发通知 */
export type PushState = "unsupported" | "install" | "denied" | "off" | "on";

const WORKER = "/sw.js";
const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

const current = async () => (await navigator.serviceWorker.getRegistration(WORKER))?.pushManager.getSubscription() ?? null;

export async function pushState(): Promise<PushState> {
  if (!supported()) return isApple() && !matchMedia("(display-mode: standalone)").matches ? "install" : "unsupported";
  if (Notification.permission === "denied") return "denied";
  return Notification.permission === "granted" && (await current().catch(() => null)) ? "on" : "off";
}

const bytes = (key: string) => Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0));

/** 要在点按钮时调用，浏览器才会弹出“允许通知”。返回 null 是浏览器那边没答应。 */
export async function enablePush(lang: Lang): Promise<ActionResult | null> {
  if ((await Notification.requestPermission()) !== "granted") return null;
  const key = await attempt(getPushKey());
  if (!key.ok) return key;
  await navigator.serviceWorker.register(WORKER);
  const { pushManager } = await navigator.serviceWorker.ready;
  const options = { userVisibleOnly: true, applicationServerKey: bytes(key.data) };
  let subscription: PushSubscription;
  try {
    subscription = await pushManager.subscribe(options);
  } catch {
    // 之前用别的钥匙订阅过，要先退掉
    await (await pushManager.getSubscription())?.unsubscribe();
    subscription = await pushManager.subscribe(options);
  }
  const { endpoint, keys } = subscription.toJSON();
  const result = await attempt(subscribePush({ endpoint: endpoint ?? "", p256dh: keys?.p256dh ?? "", auth: keys?.auth ?? "", lang }));
  if (!result.ok) await subscription.unsubscribe();
  return result;
}

/** 关掉这台设备的推送。退出登录时也要关，不然下一个用这台设备的人会看到。 */
export async function disablePush(): Promise<void> {
  if (!supported()) return;
  const subscription = await current().catch(() => null);
  if (!subscription) return;
  await Promise.allSettled([attempt(unsubscribePush(subscription.endpoint)), subscription.unsubscribe()]);
}

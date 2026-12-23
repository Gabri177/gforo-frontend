// 只管推送提醒：收到就显示，点了就打开对应的那一页。不缓存页面。
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data?.json() ?? {}; } catch { /* 读不懂就只说有新消息 */ }
  event.waitUntil(self.registration.showNotification(data.title || "Gforo", {
    body: data.body || "",
    tag: data.tag,
    renotify: Boolean(data.tag),
    icon: "/icons/icon-192.png",
    badge: "/icons/badge.png",
    data: { url: data.url || "/notifications" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  // 只打开自己网站里的地址
  const target = new URL(event.notification.data?.url ?? "/", self.location.origin);
  const url = target.origin === self.location.origin ? target.href : self.location.origin;
  event.waitUntil((async () => {
    const pages = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    // 有人正在那一页写东西的话，跳走会丢，所以只用已经在看这一页的，不然开新的
    const open = pages.find((page) => page.url === url);
    if (open) return open.focus();
    return self.clients.openWindow(url);
  })());
});

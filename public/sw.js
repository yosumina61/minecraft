/**
 * 通知のためだけの最小限の Service Worker。
 * ページを開いていないあいだの配信（Web Push）は行わないため、
 * ここではキャッシュを持たず、通知の表示とタップ時の遷移だけを担当する。
 */
self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/", self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      // すでに開いているタブがあればそれを使う
      for (const client of clients) {
        if ("focus" in client) return client.focus().then((c) => c.navigate?.(target) ?? c);
      }
      return self.clients.openWindow(target);
    }),
  );
});

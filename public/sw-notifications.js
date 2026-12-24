// يُضاف إلى الوكيل المخزّن (workbox.importScripts في vite.config.ts):
// الضغط على إشعار التذكير يعيد التطبيق المفتوح إلى الواجهة، أو يفتحه إن كان مغلقاً.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((windows) => (windows.length > 0 ? windows[0].focus() : self.clients.openWindow('/'))),
  );
});

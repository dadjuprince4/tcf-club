/* TCF Club — service worker : notifications push (correction reçue, envoi à corriger). */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { title: 'TCF Club', body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'TCF Club', {
    body: d.body || '',
    icon: '/assets/brand/favicon-192.png',
    badge: '/assets/brand/favicon-64.png',
    tag: d.id || undefined,
    renotify: !!d.urgent,
    requireInteraction: !!d.urgent,
    vibrate: d.urgent ? [120, 60, 120, 60, 240] : [80],
    data: { url: d.url || '/' }
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/', self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) { if (c.url.startsWith(self.location.origin)) { c.focus(); return c.navigate(url); } }
    return self.clients.openWindow(url);
  }));
});

// Krzyżak: shows a notification about the other player's move while the game is in the background.
// No caching on purpose: the page always loads fresh from the server.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    for (const w of ws) if (w.url.split('#')[0] === url.split('#')[0] && 'focus' in w) return w.focus();
    return self.clients.openWindow(url);
  }));
});

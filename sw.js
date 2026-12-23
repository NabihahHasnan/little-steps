const CACHE = 'little-steps-shell-v40-milestones-view';
const SHELL = [
  './',
  './index.html',
  './css/style.css',
  './css/v3.css',
  './js/ui.js',
  './js/auth.js',
  './css/auth.css',
  './js/app.js',
  './js/family.js',
  './js/classes.js',
  './css/classes.css',
  './js/dashboard.js',
  './js/household.js',
  './js/household-more.js',
  './js/extras.js',
  './js/wishlist.js',
  './js/milestones-io.js',
  './js/milestones-view.js',
  './assets/templates/milestone-templates.csv',
  './css/extras.css',
  './css/dashboard.css',
  './css/theme.css',
  './manifest.json',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
];
self.addEventListener('install', (e) =>
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(SHELL))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('little-steps-shell-') && k !== CACHE)
            .map((k) => caches.delete(k)),
        ).then(() => self.clients.claim()),
      ),
  ),
);
self.addEventListener('fetch', (e) => {
  if (
    e.request.method !== 'GET' ||
    new URL(e.request.url).origin !== self.location.origin ||
    !SHELL.some((p) => new URL(p, self.registration.scope).href === e.request.url)
  )
    return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});

// Tapping a reminder opens (or focuses) the app.
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) if ('focus' in c) return c.focus();
      return self.clients.openWindow(self.registration.scope);
    }),
  );
});

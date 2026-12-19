// STOKE Service Worker (v1.4.1) - Dynamic 3D Anatomical Body Morph-Target Avatar
const CACHE_NAME = 'stoke-shell-v62';
const CORE_ASSETS = [
  './',
  './index.html',
  './three.min.js',
  './aurora_bg.js?v=5',
  './progression_engine.js?v=1',
  './body3d_engine.js?v=3',
  './athlete_body_avatar.png?v=1',
  './face_avatar_engine.js?v=3',
  './avatar_checkin.js?v=6',
  './social_squad.js?v=1',
  './coach_bestie.js?v=1',
  './weekly_wrapped.js?v=2',
  './react.min.js',
  './react-dom.min.js',
  './babel.min.js',
  './supabase.min.js',
  './supabase_client.js',
  './payment_client.js',
  './payment_ui.js',
  './exercise_database.js',
  './exercise_youtube_database.js',
  './leaflet.css',
  './leaflet.js',
  './athlete_login.jpg',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  './manifest.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(CORE_ASSETS).catch((err) => {
        console.warn('SW asset pre-cache notice:', err);
      });
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  // Only handle GET requests
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  // Network-first for HTML navigation and local app scripts so updates appear immediately
  const isLocalAppScript = url.origin === self.location.origin && (
    url.pathname.endsWith('/aurora_bg.js') ||
    url.pathname.endsWith('/body3d_engine.js') ||
    url.pathname.endsWith('/avatar_checkin.js') ||
    url.pathname.endsWith('/payment_client.js') ||
    url.pathname.endsWith('/payment_ui.js') ||
    url.pathname.endsWith('/supabase_client.js')
  );
  if (event.request.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname === '/' || isLocalAppScript) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => caches.match(event.request).then((res) => res || caches.match('./index.html')))
    );
    return;
  }

  // Cache-first with network fallback for static JS/CSS/Images
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const copy = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return networkResponse;
      }).catch(() => {
        // Fallback gracefully
        return new Response('', { status: 408, statusText: 'Offline' });
      });
    })
  );
});

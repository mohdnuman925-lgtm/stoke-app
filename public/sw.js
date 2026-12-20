// STOKE Service Worker (v1.4.1) - Dynamic 3D Anatomical Body Morph-Target Avatar
const CACHE_NAME = 'stoke-shell-v65';
const CORE_ASSETS = [
  './',
  './index.html',
  './stoke_boot.js?v=1',
  './stoke_vision_core.js?v=1',
  './stoke_goals_core.js?v=1',
  './stoke_theme.js?v=1',
  './stoke_sw_reg.js?v=1',
  './stoke_error_guard.js?v=1',
  './stoke_supabase_core.js?v=1',
  './stoke_exercises_core.js?v=1',
  './stoke_youtube_core.js?v=1',
  './stoke_app_core.js?v=1',
  './download_boot.js?v=1',
  './meal_vision_engine.js',
  './aurora_bg.js?v=5',
  './progression_engine.js?v=1',
  './social_squad.js?v=2',
  './coach_bestie.js?v=2',
  './weekly_wrapped.js?v=3',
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
    url.pathname.endsWith('/progression_engine.js') ||
    url.pathname.endsWith('/social_squad.js') ||
    url.pathname.endsWith('/coach_bestie.js') ||
    url.pathname.endsWith('/weekly_wrapped.js') ||
    url.pathname.endsWith('/payment_client.js') ||
    url.pathname.endsWith('/payment_ui.js') ||
    url.pathname.endsWith('/supabase_client.js') ||
    url.pathname.endsWith('/meal_vision_engine.js') ||
    url.pathname.endsWith('/download_boot.js') ||
    /\/stoke_[a-z0-9_]+\.js$/i.test(url.pathname)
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

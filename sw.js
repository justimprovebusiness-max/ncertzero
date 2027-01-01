const CACHE_NAME = 'ncertzero-private-ai-v13.10-reader-declutter';
const ASSETS = [
  "./",
  "./index.html",
  "./bioscope.html",
  "./bioscope_images.js",
  "./bioscope_line_reader.js",
  "./data/lbl_c11_01_09.js",
  "./data/lbl_c11_10_19.js",
  "./data/lbl_c12_01_13.js",
  "./chemscope.html",
  "./physcope.html",
  "./atlas_license.js",
  "./firebase_config.js",
  "./firebase_auth_sync.js",
  "./ai_explainer_private.js",
  "./manifest.json",
  "./assets/vendor/tailwindcss.js",
  "./icons/icon_atlas.jpg",
  "./icons/icon_192.png",
  "./icons/icon_512.png",
  "./icons/icon_bioscope.jpg",
  "./icons/icon_chemscope.jpg",
  "./icons/icon_physcope.jpg"
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME)
      .then((c) => c.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  const url = new URL(e.request.url);
  const isNavOrCore = e.request.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/') || url.pathname.endsWith('atlas_license.js') || url.pathname.endsWith('firebase_config.js') || url.pathname.endsWith('firebase_auth_sync.js') || url.pathname.endsWith('bioscope_line_reader.js') || url.pathname.endsWith('ai_explainer_private.js');

  if (isNavOrCore) {
    // Network-first so UI & license updates apply immediately when online, with 100% offline cache fallback
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(e.request, copy));
          }
          return res;
        })
        .catch(() => caches.match(e.request).then((r) => r || caches.match('./index.html')))
    );
    return;
  }

  e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
});

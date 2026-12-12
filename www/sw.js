// Page web seulement : garde une copie des fichiers pour démarrer sans internet.
// Réseau d'abord (les mises à jour arrivent tout de suite), copie locale si le réseau manque.
const CACHE = 'compteur-salle';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(
    fetch(e.request)
      .then((reponse) => {
        if (reponse.ok) {
          const copie = reponse.clone();
          caches.open(CACHE).then((cache) => cache.put(e.request, copie));
        }
        return reponse;
      })
      .catch(() => caches.match(e.request)),
  );
});

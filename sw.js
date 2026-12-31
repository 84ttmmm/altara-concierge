/* Działanie bez internetu. Pamięć zapełnia src/lib/offline.ts. */
const CACHE = "altara-v1";
const DEV = self.location.search.includes("dev");
/* Folder, w którym stoi strona: zwykle „/”. */
const HOME = new URL(self.registration.scope).pathname;
const WAIT = 4000; // w górach zasięg bywa bardzo słaby

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("altara-") && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

const saved = (key) => caches.open(CACHE).then((c) => c.match(key));

async function page(request) {
  const copy = await saved(HOME);
  if (!copy) return fetch(request.url, { cache: "no-cache" });
  const net = fetch(request.url, { cache: "no-cache" }).then((r) => (r.ok ? r : copy)).catch(() => copy);
  return Promise.race([net, new Promise((done) => setTimeout(() => done(copy), WAIT))]);
}
async function file(request) {
  if (!DEV) return (await saved(request)) || fetch(request);
  try { return await fetch(request); } catch (e) { const s = await saved(request); if (s) return s; throw e; }
}
self.addEventListener("fetch", (e) => {
  const { request } = e;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate") { if (url.pathname === HOME) e.respondWith(page(request)); return; }
  if (!url.pathname.startsWith(HOME)) return;
  const path = url.pathname.slice(HOME.length);
  if (path.startsWith("_next/static/") || path === "logo.svg" || path === "kamienica.webp") e.respondWith(file(request));
});

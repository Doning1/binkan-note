/* 빈칸 노트 서비스 워커: 한 번 열면 페이지를 저장해 두고, 인터넷이 없을 때 저장본을 보여 줌 */
const CACHE = "binkan-note-v1";
const CORE = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const put = (req, res) => { if (res && (res.ok || res.type === "opaque")) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(req, cp)); } return res; };
const timeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    // 내 사이트: 인터넷이 되면 새 버전, 안 되거나 느리면(4초) 저장본
    e.respondWith(
      timeout(fetch(req), 4000).then(res => put(req, res))
        .catch(() => caches.match(req, { ignoreSearch: true }).then(m => m || caches.match("./index.html")))
    );
  } else if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    // 글꼴: 저장본 먼저
    e.respondWith(caches.match(req).then(m => m || fetch(req).then(res => put(req, res)).catch(() => new Response("", { status: 504 }))));
  }
});

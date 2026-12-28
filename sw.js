// Работа без интернета. При каждом обновлении файлов увеличь номер в VERSION и такой же APP_VERSION в app.js,
// иначе телефон продолжит показывать старую копию.
const VERSION = 'slova-v4';
const SHELL = ['./', './index.html', './themes.css', './styles.css', './core.js', './scene.js', './app.js', './manifest.webmanifest'];
const ICONS = ['./icons/icon-192.png', './icons/icon-512.png', './apple-touch-icon.png', './favicon.png']; // без них тоже работает, поэтому ошибка не мешает установке
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Nunito:wght@500;600;700;800&display=swap'; // тот же адрес, что в index.html

async function cacheFonts(cache) {
  try {
    const res = await fetch(FONT_CSS); if (!res.ok) return;
    const css = await res.clone().text(); await cache.put(FONT_CSS, res);
    const files = [...new Set([...css.matchAll(/url\((https:[^)]+)\)/g)].map((m) => m[1]))];
    await Promise.all(files.map(async (f) => { try { const r = await fetch(f, { mode: 'cors' }); if (r.ok) await cache.put(f, r); } catch (e) { /* догрузится позже */ } }));
  } catch (e) { /* без шрифта всё работает, загрузится в другой раз */ }
}
self.addEventListener('install', (e) => {
  // cache: 'reload' — файлы берутся с сайта: GitHub Pages разрешает браузеру держать старые 10 минут
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' }))).then(() => Promise.all([cacheFonts(c), ...ICONS.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => {}))]))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  // На этом же адресе живут другие приложения, поэтому чистим только своё
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('slova-') && n !== VERSION).map((n) => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url); if (req.method !== 'GET') return;
  const font = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (!font && url.origin !== self.location.origin) return;
  e.respondWith(caches.open(VERSION).then(async (c) => {
    const hit = await c.match(req.mode === 'navigate' ? './index.html' : font ? req.url : req); if (hit) return hit;
    const res = await fetch(req); if (res.ok) c.put(req, res.clone()); return res;
  }));
});

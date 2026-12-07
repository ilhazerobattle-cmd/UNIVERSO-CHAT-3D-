// Service worker simples: guarda o "esqueleto" do app e o 3D para abrir mesmo sem internet.
// Nunca guarda API, eventos em tempo real nem áudios.
const CACHE = 'universo-v73-vip-codigo';
const SHELL = ['/', '/style.css', '/app.js', '/avatar3d.js', '/petmodel3d.js', '/audio3d.js', '/novatoscene.js', '/aurorascene.js', '/offline.js', '/music.js', '/zombie3d.js', '/chest3d.js', '/bowling3d.js', '/cannon3d.js', '/fishing3d.js', '/cave3d.js', '/soccer3d.js', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png'];

// Biblioteca 3D (three.js): guardada num cache próprio que NÃO é apagado nas atualizações,
// para o 3D abrir mesmo sem internet depois da primeira visita online.
const VENDOR = 'universo-vendor';
const VENDOR_FILES = ['/vendor/three/build/three.module.js', '/vendor/three/build/three.core.js', '/vendor/three/examples/jsm/controls/OrbitControls.js', '/vendor/three/examples/jsm/environments/RoomEnvironment.js'];

async function vendorFetch(r) {
  const c = await caches.open(VENDOR);
  const hit = await c.match(r.url);
  if (hit) return hit;
  const res = await fetch(r.url);
  if (!res.ok) return res;
  // Resposta nova (sem url de CDN) para que os imports relativos continuem apontando para /vendor/three/
  const out = new Response(await res.blob(), { status: 200, headers: { 'Content-Type': res.headers.get('content-type') || 'text/javascript' } });
  c.put(r.url, out.clone()).catch(() => {});
  return out;
}

// Guarda um arquivo do 3D; tenta de novo se a rede falhar (ex.: instalação feita no meio de um deploy).
async function cacheVendorFile(path) {
  for (let i = 0; i < 3; i++) {
    try {
      const res = await vendorFetch(new Request(path, { cache: 'reload' }));
      if (res.ok) return true;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 1500 * (i + 1)));
  }
  return false;
}

self.addEventListener('install', (e) => {
  e.waitUntil(Promise.all(VENDOR_FILES.map(cacheVendorFile)));
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== VENDOR).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  if (['/api', '/events', '/health', '/versao.json', '/universo-chat.zip'].includes(u.pathname) || u.pathname.startsWith('/voice/') || u.pathname === '/userphoto') return;
  if (u.pathname.startsWith('/vendor/three/')) { e.respondWith(vendorFetch(r).catch(() => new Response('', { status: 504 }))); return; }
  // rede primeiro (sempre a versão nova); se falhar, usa o que está guardado
  e.respondWith(
    fetch(r).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(r, copy)); }
      return res;
    }).catch(async () => {
      const cached = await caches.match(r);
      if (cached) return cached;
      // Só páginas caem no "esqueleto" (index). Módulos/scripts que faltam devolvem erro
      // limpo, em vez de HTML, que quebraria o 3D com uma mensagem confusa.
      if (r.mode === 'navigate' || r.destination === 'document') return (await caches.match('/')) || Response.error();
      return new Response('', { status: 504, statusText: 'offline: arquivo não guardado' });
    })
  );
});

// ===== Notificações com o app fechado (Web Push) =====
// Notificações com o app fechado (Web Push).

self.addEventListener('push', (event) => {
  event.waitUntil((async () => {
    let data = {};
    try { data = event.data ? event.data.json() : {}; } catch { data = { body: event.data ? event.data.text() : '' }; }
    // Se o jogo já está aberto e visível, o aviso dentro do próprio app basta.
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (wins.some((w) => w.visibilityState === 'visible' && w.focused)) return;
    await self.registration.showNotification(data.title || 'UNIVERSO CHAT', {
      body: data.body || '',
      tag: data.tag,
      renotify: true,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      vibrate: [200, 100, 200],
      data: { url: data.url || '/', from: data.from || null }
    });
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const { url = '/', from = null } = event.notification.data || {};
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (wins.length) {
      const w = wins[0];
      await w.focus();
      if (from) w.postMessage({ type: 'open-pv', name: from });
      return;
    }
    return self.clients.openWindow(url);
  })());
});

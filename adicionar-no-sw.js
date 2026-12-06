// ===== Cole este bloco no final do arquivo sw.js (o que já existe no sw.js continua igual) =====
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

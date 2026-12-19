/* Service worker dos painéis: só serve para mostrar notificações do sistema (Android/Windows/Mac) e levar de volta ao painel ao tocar nelas.
   Não guarda nada em cache: o painel sempre carrega a versão mais nova. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(lista => {
    for (const c of lista) if ('focus' in c) return c.focus();
    return self.clients.openWindow('./');
  }));
});

/* 효자 용인 새 단장 기간 저장 장치 (2026-12-21, 대표 승인 가안)
   예전 저장본(옛 약국 자료·광고 포함)을 모두 지우고, 안내 화면 한 장만 저장한다.
   화면은 항상 인터넷에서 새로 받고, 인터넷이 끊기면 저장한 안내 화면(119·112)을 보여 준다.
   정식 공개판이 나오면 그 판의 sw.js로 바뀐다. */
const V = 'hyoja-maintenance-20261221';
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.add(new Request('index.html', { cache: 'reload' }))).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== V).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
      .then(() => self.clients.matchAll({ type: 'window' }))
      .then(list => Promise.all(list.map(c => c.navigate(c.url).catch(() => {}))))
  );
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== location.origin) return;
  e.respondWith(
    fetch(r, { cache: 'no-store' }).catch(() =>
      r.mode === 'navigate'
        ? caches.match('index.html').then(m => m || Response.error())
        : Response.error())
  );
});

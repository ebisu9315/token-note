// アプリ一式を端末に保存し、通信なしで開けるようにする。https のときだけ app.js から登録される。
// VERSION はファイルの中身から決まる。直したら `node --test` が正しい値を教える。変えないと、端末は古い版を使い続ける
const VERSION = 'cd716c0cce';
const FILES = ['./', 'app.js', 'combo.js', 'core.js', 'effects.js', 'fx.js', 'gl.js', 'kit.js', 'ops.js', 'parts.js', 'scenes.js', 'scenes2.js', 'scenes3.js', 'scenes4.js', 'squad.js', 'vfx.png', 'combo.woff2', 'manifest.json', 'icon-180.png', 'icon-512.png'];

// 全部そろって初めて新しい版になる。途中で通信が切れたら、前の版のまま動く
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
// 使っている間は切り替えず、アプリを閉じて開き直したときに新しい版になる。新旧のファイルが混ざらない
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(all => Promise.all(all.filter(k => k !== VERSION).map(k => caches.delete(k))))));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })).then(r => r ?? fetch(e.request)));
});

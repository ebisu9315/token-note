// アプリ一式を端末に保存し、通信なしで開けるようにする。https のときだけ app.js から登録される。
// VERSION はファイルの中身から決まる。直したら `node --test` が正しい値を教える。変えないと、端末は古い版を使い続ける
const VERSION = '9295b34808';
const FILES = ['./', 'app.js', 'base.js', 'combo.js', 'core.js', 'cutin.js', 'dock.js', 'effects.js', 'fx.js', 'gl.js', 'gear.js', 'growth.js', 'ink.js', 'kit.js', 'lasso.js', 'ops.js', 'pages.js', 'parts.js', 'pdfio.js', 'scenes.js', 'scenes2.js', 'scenes3.js', 'scenes4.js', 'scroll.js', 'squad.js', 'stats.js', 'store.js', 'vfx.png', 'combo.woff2', 'hit.woff2', 'manifest.json', 'icon-180.png', 'icon-512.png'];

// PDFを読む部品は大きい（4MB）ので、初めて使ったときに保存する。フォルダの名前に版が入っている
const PDF = 'pdfjs-5.7.284';

// 全部そろって初めて新しい版になる。途中で通信が切れたら、前の版のまま動く
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
// 使っている間は切り替えず、アプリを閉じて開き直したときに新しい版になる。新旧のファイルが混ざらない
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(all => Promise.all(all.filter(k => k !== VERSION && k !== PDF).map(k => caches.delete(k))))));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (e.request.url.includes(`/${PDF}/`)) {
    e.respondWith(caches.open(PDF).then(async c => await c.match(e.request) ?? fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; })));
    return;
  }
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })).then(r => r ?? fetch(e.request)));
});

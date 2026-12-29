// 端末の中（IndexedDB）への保存。books = ノート、pages = ページの線、images = 写真とPDFの絵（JPEG）
const NAMES = ['books', 'pages', 'images'];
const openDb = () => new Promise((ok, ng) => {
  const r = indexedDB.open('token-note', 2);
  r.onupgradeneeded = () => { for (const n of NAMES) if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n, { keyPath: 'id' }); };
  r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); db = null; }; ok(r.result); };
  r.onerror = () => ng(r.error);
});
let db;
export async function tx(mode, fn) {
  const run = () => new Promise((ok, ng) => {
    const t = db.transaction(NAMES, mode);
    const r = fn(...NAMES.map(n => t.objectStore(n)));
    t.oncomplete = () => ok(r?.result);
    t.onerror = t.onabort = () => ng(t.error);
  });
  try {
    db ??= await openDb();
    return await run();
  } catch { // iPadOSは復帰時にDB接続を切ることがあるので、一度だけ開き直す
    db = await openDb();
    return run();
  }
}

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const imagesOf = strokes => strokes.map(s => s.img).filter(Boolean);
const used = p => [...(p.bg ? [p.bg] : []), ...imagesOf(p.strokes)];

// ページで使う絵を読み、すぐ描ける形にする
export async function pictures(page) {
  const pics = new Map();
  for (const id of new Set(used(page))) {
    const r = await tx('readonly', (b, p, i) => i.get(id));
    if (r) try { pics.set(id, await createImageBitmap(new Blob([r.buf], { type: 'image/jpeg' }))); } catch (e) { console.error('絵を読めませんでした', e); }
  }
  return pics;
}
// どのページからも使われていない絵を消す。keep = 「戻す」やコピーで、まだ使うかもしれないもの
export const sweep = keep => tx('readwrite', (books, pages, images) => {
  const live = new Set(keep);
  pages.openCursor().onsuccess = e => {
    const c = e.target.result;
    if (c) { used(c.value).forEach(id => live.add(id)); c.continue(); return; }
    images.getAllKeys().onsuccess = k => k.target.result.forEach(id => { if (!live.has(id)) images.delete(id); });
  };
});

// 紙に合わせて縮めた絵を JPEG にする
export async function jpeg(canvas, quality = 0.88) {
  const url = canvas.toDataURL('image/jpeg', quality); // toBlob は、画面が動いていると数秒待たされることがある（Edge）
  if (!url.startsWith('data:image/jpeg')) throw new Error('絵を作れませんでした');
  return (await fetch(url)).arrayBuffer();
}

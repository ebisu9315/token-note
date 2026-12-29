// PDF の読み込みと書き出し
import { jpeg } from './store.js';
const LIB = new URL('./pdfjs-5.7.284/', import.meta.url).href; // 読み込むときだけ使う（計4MB）

// 1ページずつ絵にして onPage(JPEG, 何ページ目, 全ページ数) へ渡す
export async function readPdf(file, onPage) {
  const lib = await import(LIB + 'pdf.min.mjs');
  lib.GlobalWorkerOptions.workerSrc = LIB + 'pdf.worker.min.mjs';
  const task = lib.getDocument({ data: await file.arrayBuffer(), cMapUrl: LIB + 'cmaps/', cMapPacked: true, standardFontDataUrl: LIB + 'fonts/', wasmUrl: LIB + 'wasm/' });
  try {
    const doc = await task.promise, canvas = document.createElement('canvas');
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n), v = page.getViewport({ scale: 1 }), viewport = page.getViewport({ scale: Math.min(1800 / v.width, 2545 / v.height) }); // 紙の幅の2.25倍
      canvas.width = Math.round(viewport.width); canvas.height = Math.round(viewport.height);
      await page.render({ canvas, viewport }).promise;
      await onPage(await jpeg(canvas), n, doc.numPages);
      page.cleanup();
    }
    canvas.width = 0; // iPad は使い終わった大きな canvas をなかなか手放さない
  } finally { task.destroy(); }
}

// A4 の PDF を作る。shots = 1ページずつの [JPEG, 幅, 高さ]
export async function writePdf(shots) {
  const parts = [], at = [], enc = new TextEncoder();
  let size = 0;
  const put = x => { const b = typeof x === 'string' ? enc.encode(x) : new Uint8Array(x); parts.push(b); size += b.length; };
  const obj = (n, ...body) => { at[n] = size; put(`${n} 0 obj\n`); body.forEach(put); put('\nendobj\n'); };
  put('%PDF-1.4\n');
  const kids = [], draw = 'q 595.28 0 0 841.89 0 0 cm /I Do Q';
  for await (const [jpg, w, h] of shots) {
    const n = 3 + kids.length * 3;
    kids.push(`${n} 0 R`);
    obj(n, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.28 841.89]/Resources<</XObject<</I ${n + 2} 0 R>>>>/Contents ${n + 1} 0 R>>`);
    obj(n + 1, `<</Length ${draw.length}>>stream\n${draw}\nendstream`);
    obj(n + 2, `<</Type/XObject/Subtype/Image/Width ${w}/Height ${h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.byteLength}>>stream\n`, jpg, '\nendstream');
  }
  obj(1, '<</Type/Catalog/Pages 2 0 R>>');
  obj(2, `<</Type/Pages/Count ${kids.length}/Kids[${kids.join(' ')}]>>`);
  const xref = size;
  put(`xref\n0 ${at.length}\n0000000000 65535 f \n${at.slice(1).map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<</Size ${at.length}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}

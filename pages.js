// ページの一覧。飛ぶ、並べ替える、足す、消す
import { PAGE_W, PAGE_H, PAPERS } from './core.js';
import { drawPage } from './ink.js';
import { tx, pictures } from './store.js';

const $ = id => document.getElementById(id);

// ページ（id）の絵を、見えたものから1枚ずつ描く。まとめて描くと開いたときに固まる
let queue = [], drawing = false;
const seen = new IntersectionObserver(list => {
  for (const e of list) if (e.isIntersecting) { seen.unobserve(e.target); queue.push(e.target); }
  draw();
}, { rootMargin: '300px' });
async function draw() {
  if (drawing) return;
  drawing = true;
  for (let c; (c = queue.shift());) try {
    if (!c.isConnected) continue;
    const p = await tx('readonly', (_, s) => s.get(c.dataset.id));
    if (!p) continue;
    const pics = await pictures(p), g = c.getContext('2d');
    g.setTransform(c.width / PAGE_W, 0, 0, c.height / PAGE_H, 0, 0);
    drawPage(g, p, pics);
    for (const i of pics.values()) i.close();
  } catch (e) { console.error(e); }
  drawing = false;
}
export function thumb(canvas, id) { canvas.width = 400; canvas.height = 566; canvas.dataset.id = id; seen.observe(canvas); }

// a = app.js の道具 { book, page, go, edit, menu, guard, toast, copyPage, blank, setPaper }
export function openPages(a) {
  const dlg = $('pagesDlg');
  function list() {
    const { pages, title } = a.book();
    $('pagesTitle').textContent = title;
    $('pagesList').replaceChildren(...pages.map((id, i) => {
      const li = document.createElement('li'), open = document.createElement('button'), more = document.createElement('button'), c = document.createElement('canvas');
      open.className = 'open'; open.append(c); open.setAttribute('aria-label', `${i + 1}ページを開く`);
      if (id === a.page().id) open.setAttribute('aria-current', 'page');
      open.onclick = () => { dlg.close(); if (id !== a.page().id) a.go(id); };
      more.className = 'more'; more.innerHTML = `<b>${i + 1}</b><svg viewBox="0 0 24 24"><path d="M5 12h.01M12 12h.01M19 12h.01"/></svg>`; more.setAttribute('aria-label', `${i + 1}ページの操作`);
      more.onclick = () => menu(more, id, i);
      li.append(open, more);
      thumb(c, id);
      return li;
    }));
  }
  const act = fn => () => a.guard(async () => { $('pop').close(); await fn(); list(); });
  async function menu(at, id, i) {
    const { pages } = a.book(), kind = (await tx('readonly', (_, s) => s.get(id))).paper ?? 'grid';
    const put = (n, x) => [...pages.slice(0, n), x, ...pages.slice(n)];
    a.menu(at, [
      ['次に白紙を足す', act(async () => { const p = a.blank(kind); await a.edit(put(i + 1, p.id), [p]); })],
      ['複製', act(async () => { const p = await a.copyPage(id); await a.edit(put(i + 1, p.id), [p]); })],
      ['移動…', act(async () => {
        const n = Math.round(Number(prompt(`何ページ目に移しますか（1〜${pages.length}）`, i + 1)?.normalize('NFKC')));
        if (!(n >= 1 && n <= pages.length) || n === i + 1) return;
        const rest = pages.filter(x => x !== id);
        await a.edit([...rest.slice(0, n - 1), id, ...rest.slice(n - 1)]);
      })],
      ['削除', act(async () => {
        if (pages.length === 1) return a.toast('最後の1ページは消せません。ノートごと消すときは一覧から');
        if (!confirm(`${i + 1}ページ目を削除します。元に戻せません。`)) return;
        await a.edit(pages.filter(x => x !== id), [], [id]);
      }), 'danger'],
    ], ['用紙', Object.entries(PAPERS).map(([k, name]) => [name, act(() => a.setPaper(id, k)), k === kind])]);
  }
  list();
  if (!dlg.open) dlg.showModal();
  dlg.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' });
}

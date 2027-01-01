// 投げ縄。線で囲むか、対角を引いた長方形で選んだ線と写真を、動かす・拡大する・コピーする・色を変える・消す
import { PAGE_W, PAGE_H, inside, hits } from './core.js';
import { box, drawStroke, photo } from './ink.js';

const $ = id => document.getElementById(id);

// a = app.js の道具 { page, view, pics, swap, remember, saved, hide, colors, tail }
export function lasso(a) {
  let sel = null, clip = null; // sel = 選んだ線と囲む四角 { set, b }、clip = コピーした線
  const strokes = () => a.page().strokes;
  const bounds = list => { const b = list.map(box); return [Math.min(...b.map(x => x[0])), Math.min(...b.map(x => x[1])), Math.max(...b.map(x => x[2])), Math.max(...b.map(x => x[3]))]; };

  // 画面上の枠とメニューを、今の拡大に合わせて置く
  function place([x0, y0, x1, y1] = sel?.b ?? [], at) {
    const { s, x, y } = a.view, frame = $('sel'), menu = $('selMenu'), stage = $('stage');
    frame.hidden = !sel;
    if (sel) Object.assign(frame.style, { left: `${x0 * s + x}px`, top: `${y0 * s + y}px`, width: `${(x1 - x0) * s}px`, height: `${(y1 - y0) * s}px` });
    if (menu.hidden) return;
    const [l, t, r, b] = at ? [at[0], at[1], at[0], at[1]] : [x0 * s + x, y0 * s + y, x1 * s + x, y1 * s + y], w = menu.offsetWidth, h = menu.offsetHeight, up = t - h - 12;
    menu.style.left = `${stage.offsetLeft + Math.max(8, Math.min(stage.offsetWidth - w - 8, (l + r) / 2 - w / 2))}px`;
    menu.style.top = `${stage.offsetTop + (up > 8 ? up : Math.min(stage.offsetHeight - h - 8, b + 20))}px`;
  }
  function open(items, at) {
    $('selMenu').replaceChildren(...items.map(([label, run, color]) => {
      const b = document.createElement('button');
      if (color) { b.className = 'color'; b.append(document.createElement('i')); b.firstChild.style.background = color; b.setAttribute('aria-label', label); } else b.textContent = label;
      b.onclick = run;
      return b;
    }));
    $('selMenu').hidden = false;
    place(undefined, at);
  }
  function clear() { sel = null; $('sel').hidden = $('selMenu').hidden = true; }
  function select(list) {
    clear();
    if (!list.length) return;
    sel = { set: new Set(list), b: bounds(list) };
    const inks = list.filter(s => s.pen !== 'photo');
    open([['コピー', copy], ['複製', () => add(list, 20, 20)], ...(inks.length ? a.colors(inks[0].pen).map(([name, c], i) => [name, () => paint(i), c]) : []), ['削除', remove]]);
  }
  // 選んだ線を f で作り替える
  function change(f) {
    const next = new Map([...sel.set].map(s => [s, f(s)]));
    a.remember();
    a.swap(strokes().map(s => next.get(s) ?? s));
    a.saved();
    select([...next.values()]);
  }
  const moved = (s, dx, dy, k = 1, ox = 0, oy = 0) => ({ ...s, pts: s.pts.map((v, i) => (i % 3 === 0 ? ox + (v - ox) * k + dx : i % 3 === 1 ? oy + (v - oy) * k + dy : v)), ...(s.pen !== 'photo' && k !== 1 && { w: (s.w ?? 1) * k }) });
  const paint = i => change(s => (s.pen === 'photo' ? s : { ...s, color: a.colors(s.pen)[i][1] }));
  function copy() { clip = [...sel.set]; clear(); a.toast('コピーしました。貼りたい所を投げ縄か長方形で押してください'); }
  function remove() {
    const gone = sel.set;
    clear();
    a.remember();
    a.swap(strokes().filter(s => !gone.has(s)));
    a.saved();
  }
  function add(list, dx, dy) {
    const copies = list.map(s => moved(s, dx, dy));
    a.remember();
    a.swap([...strokes(), ...copies]);
    a.saved();
    select(copies);
  }
  async function paste(x, y) {
    const b = bounds(clip), list = clip;
    clear();
    await a.need(list); // 別のページの写真は、絵を読んでから置く
    add(list, clamp(x - (b[0] + b[2]) / 2, -b[0], PAGE_W - b[2]), clamp(y - (b[1] + b[3]) / 2, -b[1], PAGE_H - b[3]));
  }
  const clamp = (v, lo, hi) => (lo > hi ? lo : Math.max(lo, Math.min(hi, v)));

  // ---------- 指とペン ----------
  const grab = (x, y) => { // どこをつかんだか
    if (!sel) return '';
    const [x0, y0, x1, y1] = sel.b, r = 26 / a.view.s, q = 12 / a.view.s; // q = 細い線でもつかめるゆとり
    return Math.hypot(x - x1, y - y1) < r ? 'size' : x > x0 - q && x < x1 + q && y > y0 - q && y < y1 + q ? 'move' : '';
  };
  function down(x, y, square) { // square = 置いた所を角にして、対角を引く
    const how = grab(x, y);
    if (!how) { clear(); return { kind: 'loop', square, x, y, pts: [x, y] }; }
    $('selMenu').hidden = true;
    a.hide(sel.set); // 元の場所からは消し、手前の層に描いて、層ごと動かす
    a.tail(c => { for (const s of strokes()) if (sel.set.has(s)) s.pen === 'photo' ? photo(c, s, a.pics()) : drawStroke(c, s); });
    return { kind: 'drag', how, x, y, dx: 0, dy: 0, k: 1 };
  }
  function move(c, x, y) {
    if (c.kind === 'loop') {
      if (c.square) c.pts = [c.x, c.y, x, c.y, x, y, c.x, y]; else c.pts.push(x, y);
      a.tail(t => {
        t.beginPath();
        for (let i = 0; i < c.pts.length; i += 2) t.lineTo(c.pts[i], c.pts[i + 1]);
        if (c.square) { t.closePath(); t.fillStyle = '#2f66e014'; t.fill(); }
        t.lineWidth = 2 / a.view.s; t.strokeStyle = '#2f66e0'; t.lineJoin = 'round'; t.setLineDash([7 / a.view.s, 5 / a.view.s]); t.stroke(); t.setLineDash([]);
      });
      return;
    }
    const [x0, y0, x1, y1] = sel.b, { s } = a.view;
    if (c.how === 'size') c.k = clamp(Math.max((x - x0) / (x1 - x0), (y - y0) / (y1 - y0)), 0.1, Math.max(1, Math.min((PAGE_W - x0) / (x1 - x0), (PAGE_H - y0) / (y1 - y0))));
    else { c.dx = clamp(x - c.x, -(x0 + x1) / 2, PAGE_W - (x0 + x1) / 2); c.dy = clamp(y - c.y, -(y0 + y1) / 2, PAGE_H - (y0 + y1) / 2); } // 真ん中は紙の中に残す
    $('tail').style.transformOrigin = `${x0 * s + a.view.x}px ${y0 * s + a.view.y}px`;
    $('tail').style.transform = `translate(${c.dx * s}px,${c.dy * s}px) scale(${c.k})`;
    place([x0 + c.dx, y0 + c.dy, x0 + c.dx + (x1 - x0) * c.k, y0 + c.dy + (y1 - y0) * c.k]);
  }
  function up(c, discard) {
    a.tail(null);
    if (c.kind === 'drag') {
      $('tail').style.transform = '';
      const [ox, oy] = sel.b, go = !discard && (Math.hypot(c.dx, c.dy) * a.view.s > 3 || Math.abs(c.k - 1) > 0.01);
      if (go) { a.hide(null, true); change(s => moved(s, c.dx, c.dy, c.k, ox, oy)); } else { a.hide(null); if (!discard) select([...sel.set]); }
      return;
    }
    if (discard) return;
    const b = [0, 0, 1, 1].map((k, i) => (i % 2 ? Math.max : Math.min)(...c.pts.filter((_, j) => j % 2 === k)));
    if (Math.max(b[1] - b[0], b[3] - b[2]) * a.view.s < 8) { // 押しただけ
      const top = strokes().filter(s => s.pen === 'photo' && c.x > s.pts[0] && c.x < s.pts[3] && c.y > s.pts[1] && c.y < s.pts[4]).at(-1), line = strokes().filter(s => s.pen !== 'photo' && hits(s.pts, c.x, c.y, 8 / a.view.s)).at(-1);
      if (line || top) select([line ?? top]);
      else if (clip) open([['ここに貼り付け', () => paste(c.x, c.y)]], [c.x * a.view.s + a.view.x, c.y * a.view.s + a.view.y]);
      return;
    }
    select(strokes().filter(s => { // 半分以上が囲みの中
      if (s.pen === 'photo') return inside(c.pts, (s.pts[0] + s.pts[3]) / 2, (s.pts[1] + s.pts[4]) / 2);
      let n = 0;
      for (let i = 0; i < s.pts.length; i += 3) if (inside(c.pts, s.pts[i], s.pts[i + 1])) n++;
      return n * 6 >= s.pts.length;
    }));
  }
  return { down, move, up, clear, select, place, holds: (x, y) => !!grab(x, y), images: () => (clip ?? []).map(s => s.img).filter(Boolean) };
}

import { PAGE_W, PAGE_H, PENS, PAPERS, WINDOWS, FEEL, renew, widthOf, slack, steady, push, sharpen, newUsage, dayKey, roll, spend, drain, damage, hits, cut, shape, straighten, scribbled, scribbling, seat, speed, parseBackup, onFrame } from './core.js';
import { drawStroke, drawPage, under, box, isUnder } from './ink.js';
import { tx, newId, pictures, imagesOf, sweep, jpeg } from './store.js';
import { lasso } from './lasso.js';
import { openPages, thumb } from './pages.js';
import { readPdf, writePdf } from './pdfio.js';
import { scroller } from './scroll.js';
import { dock, SIDES } from './dock.js';
import * as fx from './fx.js';
import * as combo from './combo.js';
import { berth } from './cutin.js';
import { MARKS, GAIN, LAYERS, worth, pile as layers, piled, board, reset, act, stroke, grace, life, resume, status, describe, isArts, freeze, thaw } from './effects.js';
import * as grow from './growth.js';
import { openSquad } from './squad.js';
import { openRaids, openStaff, wire, tile, emblem, FOE } from './base.js';

const $ = id => document.getElementById(id);
const fmt = n => Math.round(n).toLocaleString('ja-JP');

let toastTimer;
function toast(msg, stay) { // stay = 次の知らせまで出しておく
  $('toast').textContent = msg;
  $('toast').classList.add('on');
  clearTimeout(toastTimer);
  if (!stay) toastTimer = setTimeout(() => $('toast').classList.remove('on'), 3500);
}

// ---------- 押した反応 ----------
let pressed = null, pressTimer;
const release = () => { pressed?.classList.remove('press'); pressed = null; };
addEventListener('pointerdown', e => {
  clearTimeout(pressTimer);
  release();
  pressed = e.target.closest?.('button') ?? null;
  pressed?.classList.add('press');
});
// 素早いタップでは一瞬で終わって見えないので、離したあとも少し残す
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => { pressTimer = setTimeout(release, 100); });

// ---------- 保存 ----------
let usage = newUsage();
try { usage = { ...usage, ...renew(JSON.parse(localStorage.usage)) }; } catch {}
try { grow.load(JSON.parse(localStorage.depot ?? 'null'), fx.squad().times); } catch { grow.load(null, fx.squad().times); }
const saveUsage = () => { try { localStorage.usage = JSON.stringify(usage); localStorage.depot = JSON.stringify(grow.depot); } catch { toast('使用量を保存できませんでした'); } };
// 書いている間は1画、1発ごとに変わる。そのたびに書き込まず、まとめて保存する。裏に回るときは leave() が必ず書く
let owed = 0;
const saveLater = () => { owed ||= setTimeout(() => { owed = 0; saveUsage(); fx.saveSquad(); }, 2000); };

let book = null, page = null, dirtyAt = 0, saveTimer;
const dirty = new Set(); // まだ保存していないページ。続けてめくりながら書くと、2枚以上になる
function changed() { // 書く合間に保存が割り込むとかくつくので手が止まるのを待つ。ただし5秒は超えない
  if (!dirty.size) dirtyAt = Date.now();
  dirty.add(page);
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, Math.max(0, Math.min(800, dirtyAt + 5000 - Date.now())));
}
async function flush() {
  clearTimeout(saveTimer);
  if (!dirty.size) return true;
  const list = [...dirty];
  dirty.clear();
  book.updated = Date.now();
  try {
    await tx('readwrite', (b, s) => { list.forEach(p => s.put(p)); b.put(book); });
    return true;
  } catch {
    list.forEach(p => dirty.add(p));
    toast('ノートを保存できませんでした。もう一度試します');
    saveTimer = setTimeout(flush, 3000);
    return false;
  }
}
const leave = () => { finish(lassoing()); saveUsage(); try { localStorage.combo = JSON.stringify({ run, board: freeze() }); } catch {} fx.saveSquad(); flush(); };
document.addEventListener('visibilitychange', () => document.hidden && leave());
addEventListener('pagehide', leave);

// ---------- 描画 ----------
// 下から 紙 → 演出（fx.js）→ 書いた線 → 書きかけの線（nib）→ 投げ縄（tail）。演出は必ず線の後ろになる
// 画面いっぱいの層は、1点描くだけでも全体が送り直されて電気を食う。書いている間は、ペンの近くだけの小さな nib に描き、ink へは画の終わりにまとめて移す
const sheet = $('paper'), ink = $('ink'), wet = $('nib'), tail = $('tail'), stage = $('stage');
const pctx = sheet.getContext('2d', { alpha: false });
const ictx = ink.getContext('2d');
const wctx = wet.getContext('2d');
const tctx = tail.getContext('2d');
let W = 0, H = 0, dpr = 1, rect;
const view = { s: 1, x: 0, y: 0 };

const touching = (a, b) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];
let pics = new Map(); // 開いているページの写真とPDFの絵
let hidden = null;    // 投げ縄で動かしている間、紙から外して見せる線

// ---------- 続きのページ ----------
// 読んであるページ。id → { p, pics, base = 動かす間だけ使う線だけの絵, stale = base が古い, cells }。leaf = いま書いているページ（page と pics はその中身）
const leaves = new Map(), pool = [], BASE = 2, GAP = 16, STEP = PAGE_H + GAP, FOOT = 24; // GAP = 紙と紙の間、FOOT = 最後のページの下に残すゆとり
let leaf = null, flow = localStorage.paging !== 'one'; // flow = 上下に続けて並べる。違えば1枚ずつ
const at = () => book.pages.indexOf(page.id);
const offset = i => (i - at()) * STEP; // i ページ目の上端（いまのページから見た位置）
function inView() { // 画面に映っているページの番号
  if (!flow) return [at()];
  const i = at(), first = Math.floor(-view.y / view.s / STEP) + i, last = Math.floor((H - view.y - 1) / view.s / STEP) + i, out = [];
  for (let n = Math.max(0, first); n <= Math.min(book.pages.length - 1, last); n++) if ((offset(n) + PAGE_H) * view.s + view.y > 1) out.push(n);
  return out.length ? out : [i];
}
const middle = () => (flow ? Math.max(0, Math.min(book.pages.length - 1, at() + Math.floor((H / 2 - view.y) / view.s / STEP))) : at()); // 真ん中に映っているページ
async function load(id) {
  if (leaves.has(id)) return leaves.get(id);
  const p = await tx('readonly', (_, s) => s.get(id)) ?? { ...blank(), id }, own = await pictures(p);
  if (leaves.has(id)) { for (const i of own.values()) i.close(); return leaves.get(id); }
  const l = { p, pics: own, base: null, stale: true, done: 0, cells: null }; // done = base に描き終えた線の数
  leaves.set(id, l);
  return l;
}
function drop(l) {
  leaves.delete(l.p.id);
  for (const i of l.pics.values()) i.close();
  if (l.base) pool.push(l.base);
}
let filling = false, warmTimer = 0;
async function fill() { // 映っているページと、その前後を1枚ずつ読む。離れたページは手放す
  if (filling || !page) return;
  filling = true;
  try {
    for (;;) {
      if (!page) break;
      const v = inView(), id = [...v, v.at(-1) + 1, v[0] - 1].map(i => book.pages[i]).find(x => x && !leaves.has(x));
      if (!id) break;
      await load(id);
      if (page && !scroll.moving && !cur && inView().some(i => book.pages[i] === id)) renderSoon(!!gesture);
    }
    for (const [id, l] of leaves) if (page && l !== leaf && !dirty.has(l.p) && !(Math.abs(book.pages.indexOf(id) - middle()) < 3 && book.pages.includes(id))) drop(l);
  } catch (e) { console.error(e); }
  filling = false;
  prepare();
}
function warm(l, ms = Infinity) { // 動かす間に使う絵を作る。線が多ければ、ms ごとに区切って続きを描く
  if (!l.stale) return;
  if (!l.base) { l.base = pool.pop() ?? document.createElement('canvas'); l.done = 0; }
  const g = l.base.getContext('2d'), end = performance.now() + ms, { strokes } = l.p;
  if (!l.done) { l.base.width = PAGE_W * BASE; l.base.height = PAGE_H * BASE; }
  place(g, { s: BASE, x: 0, y: 0 });
  for (; l.done < strokes.length; l.done++) {
    if (!(l.done % 16) && performance.now() > end) return;
    const s = strokes[l.done];
    if (!isUnder(s) && !hidden?.has(s)) drawStroke(g, s);
  }
  l.stale = false;
}
function prepare(ms = 250) { // 動かし始めに引っかからないよう、手が空いている間に1枚ずつ作っておく
  clearTimeout(warmTimer);
  warmTimer = setTimeout(() => {
    if (!page) return;
    if (cur || gesture || scroll.moving) return prepare();
    const l = [leaf, ...leaves.values()].find(l => l.stale);
    if (l) { warm(l, 8); prepare(l.stale ? 30 : 100); }
  }, ms);
}
// 書いているページの隣に、字があるか。連続消費量の数字の置き場所を選ぶときに使う
function beside(x, y, w, h) {
  const i = Math.floor((y + h / 2 - view.y) / view.s / STEP), l = i && flow && leaves.get(book.pages[at() + i]);
  if (!l) return 0;
  if (l.p.bg) return 0.5;
  if (!l.cells) { l.cells = new Set(); for (const { pts } of l.p.strokes) for (let k = 0; k < pts.length; k += 3) l.cells.add(Math.floor(pts[k + 1] / 20) * 40 + Math.floor(pts[k] / 20)); }
  const U = v => Math.floor((v - view.x) / view.s / 20), V = v => Math.floor(((v - view.y) / view.s - i * STEP) / 20);
  for (let v = V(y); v <= V(y + h); v++) for (let u = Math.max(0, U(x)); u <= Math.min(39, U(x + w)); u++) if (l.cells.has(v * 40 + u)) return 0.3;
  return 0;
}

const screen = () => ({ s: dpr * view.s, x: dpr * view.x, y: dpr * view.y });
const place = (c, m) => c.setTransform(m.s, 0, 0, m.s, m.x, m.y);

// areas（ページ座標の四角）の中だけ、線を消して描き直す
function redraw(c, m, areas, strokes = page.strokes) {
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.beginPath();
  const cells = areas.map(b => { // 画素の境目にそろえ、つなぎ目を残さない
    const x = Math.floor(b[0] * m.s + m.x), y = Math.floor(b[1] * m.s + m.y), r = Math.ceil(b[2] * m.s + m.x), d = Math.ceil(b[3] * m.s + m.y);
    c.rect(x, y, r - x, d - y);
    return [(x - m.x) / m.s, (y - m.y) / m.s, (r - m.x) / m.s, (d - m.y) / m.s];
  });
  c.clip();
  c.clearRect(0, 0, c.canvas.width, c.canvas.height);
  place(c, m);
  for (const s of strokes) if (!isUnder(s) && !hidden?.has(s) && cells.some(b => touching(box(s), b))) drawStroke(c, s);
  c.restore();
}
function patch(areas) {
  redraw(ictx, screen(), areas);
  if (leaf.stale) leaf.done = 0; else redraw(leaf.base.getContext('2d'), { s: BASE, x: 0, y: 0 }, areas);
}
function drawSheet(moving) { // 紙と、線の下に敷くもの。隣のページは、線もここに描く
  pctx.setTransform(1, 0, 0, 1, 0, 0);
  pctx.fillStyle = '#dfe3ea';
  pctx.fillRect(0, 0, sheet.width, sheet.height);
  const m = screen();
  for (const i of inView()) {
    const l = leaves.get(book.pages[i]), dy = offset(i);
    if (l === leaf) continue;
    place(pctx, { ...m, y: m.y + dy * m.s });
    if (!l) { pctx.fillStyle = '#fff'; pctx.fillRect(0, 0, PAGE_W, PAGE_H); continue; }
    under(pctx, l.p, l.pics);
    if (moving) { warm(l, 5); pctx.drawImage(l.base, 0, 0, PAGE_W, PAGE_H); continue; }
    const see = [-view.x / view.s, -view.y / view.s - dy, (W - view.x) / view.s, (H - view.y) / view.s - dy];
    for (const s of l.p.strokes) if (!isUnder(s) && touching(box(s), see)) drawStroke(pctx, s);
  }
  place(pctx, m);
  under(pctx, page, pics, hidden);
}
// 演出に、紙の様子を伝える。印刷された字や蛍光ペンがあれば、演出はそれを隠さず重ねる（#stage.print）
const tiny = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
tiny.canvas.width = fx.GW; tiny.canvas.height = fx.GH;
function backdrop() {
  const shots = page.strokes.filter(s => s.pen === 'photo'), any = !!page.bg || page.strokes.some(isUnder);
  let cells = null;
  if (page.bg || shots.length) { // 縮めた絵の、暗いマス = 字のある所
    tiny.setTransform(fx.GW / PAGE_W, 0, 0, fx.GH / PAGE_H, 0, 0);
    under(tiny, { bg: page.bg, paper: 'plain', strokes: shots }, pics);
    const d = tiny.getImageData(0, 0, fx.GW, fx.GH).data;
    cells = new Uint8Array(fx.GW * fx.GH);
    for (let i = 0; i < cells.length; i++) if (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2] < 700) cells[i] = 255;
  }
  leaf.print = any;
  stage.classList.toggle('print', any || inView().length > 1); // 隣のページの字も隠さない
  fx.backdrop(cells, !any && (page.paper ?? 'grid') === 'grid');
}
const marks = () => fx.marks(page.strokes.filter(s => s.pen !== 'photo'));
// 線の一覧を差し替え、増えた線と消えた線の周りだけ描き直す。ページ全体を描き直すと、線の多いページで固まる
function swap(next, extra = []) {
  const a = new Set(page.strokes), b = new Set(next);
  const diff = [...page.strokes.filter(s => !b.has(s)), ...next.filter(s => !a.has(s)), ...extra];
  page.strokes = next;
  if (!diff.length) return;
  patch(diff.map(box));
  if (diff.some(isUnder)) { drawSheet(); backdrop(); }
  marks();
}

function render(moving = false) {
  if (!page || !W) return;
  if (moving) warm(leaf);
  const m = screen();
  fx.look(view);
  drawSheet(moving);
  if (!moving) stage.classList.toggle('print', leaf.print || inView().length > 1);
  place(tctx, m);
  band.place();
  if (moving) {
    ictx.setTransform(1, 0, 0, 1, 0, 0);
    ictx.clearRect(0, 0, ink.width, ink.height);
    place(ictx, m);
    ictx.drawImage(leaf.base, 0, 0, PAGE_W, PAGE_H);
  } else {
    place(ictx, m);
    redraw(ictx, m, [[-m.x / m.s, -m.y / m.s, (ink.width - m.x) / m.s, (ink.height - m.y) / m.s]]); // 見えている所だけ
  }
  text($('pageNo'), `${(moving ? middle() : at()) + 1}/${book.pages.length}`); // 止まっているときは、書く相手のページ
  fill();
}
let queued = 0;
const renderSoon = moving => { cancelAnimationFrame(queued); queued = requestAnimationFrame(() => render(moving)); };

function bounds() { // 動かせる範囲。[下限, 上限]
  const { s } = view, w = PAGE_W * s, top = flow ? at() * STEP * s : 0, h = ((flow ? book.pages.length : 1) * STEP - GAP) * s;
  const mid = v => [v, v];
  return { W, H, x: w <= W + 1 ? mid((W - w) / 2) : [W - w, 0], y: h <= H + 1 ? mid((H - h) / 2 + top) : [H - h + top - FOOT, top] };
}
function clampView() {
  const b = bounds();
  for (const k of ['x', 'y']) view[k] = Math.max(b[k][0], Math.min(b[k][1], view[k]));
}
const wholePage = () => Math.min(W / PAGE_W, H / PAGE_H);
const fitted = () => (flow || W > H ? W / PAGE_W : wholePage()); // 続けて並べるときと横向きは幅いっぱい、1枚ずつの縦向きはページ全体
const minZoom = () => Math.min(wholePage() * 0.9, fitted());
function fit() {
  view.s = fitted();
  view.x = view.y = 0;
  clampView();
}
const scroll = scroller({ view, bounds, draw() { cancelAnimationFrame(queued); render(true); }, rest: rested,
  label: () => (gesture?.zooming ? `${Math.round(view.s / fitted() * 100)}%` : flow && book.pages.length > 1 ? `${middle() + 1} / ${book.pages.length}` : '') });
function rested(id) { // 動きが止まったとき。真ん中に映っているページを、書く相手にする
  if (!page) return;
  focus(id ?? book.pages[middle()]);
  render();
  if (book.last !== page.id) { book.last = page.id; tx('readwrite', b => { b.put(book); }).catch(e => console.error(e)); } // 次に開いたとき、ここから続ける
}
// 書く相手のページを替える。見た目の位置は動かさない
function focus(id) {
  const l = leaves.get(id);
  if (!l || l === leaf) return false;
  finish(lassoing());
  band.clear();
  view.y += offset(book.pages.indexOf(id)) * view.s;
  take(l);
  return true;
}
function take(l) {
  leaf = l; page = l.p; pics = l.pics; l.cells = null;
  if (!past.has(page.id)) past.set(page.id, { undo: [], redo: [] });
  hist = past.get(page.id);
  clearTimeout(idleTimer); // 待っている大技や通知は、次に書いて止まったときに出す
  fx.stop(); // 前のページの技を、めくった先に残さない
  backdrop(); marks(); syncTools();
}
let resizeLater = false;
function resized() {
  if (cur) { resizeLater = true; return; } // 書きかけの線を切らない。書き終わりに finish から呼ぶ
  resizeLater = false;
  rect = stage.getBoundingClientRect();
  if (!rect.width) return;
  const was = W, wide = page && Math.abs(view.s - fitted()) < 0.01, top = -view.y / view.s, left = -view.x / view.s; // wide = 幅いっぱいだった
  scroll.stop();
  W = rect.width; H = rect.height; dpr = devicePixelRatio || 1;
  fx.size(W, H); combo.size(W);
  wet.width = wet.height = 1; // 次に書くとき、いまの細かさで作り直す
  for (const c of [sheet, ink, tail]) {
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
    c.style.width = `${W}px`; c.style.height = `${H}px`; // 待たせている間に絵が伸び縮みしないよう固定
  }
  if (!page) return;
  if (!was) fit();
  else { // 向きを変えても、道具バーを動かしても、見ていた所を保つ
    if (wide) view.s = fitted(); else view.s = Math.max(minZoom(), view.s);
    view.x = -left * view.s; view.y = -top * view.s;
    clampView();
  }
  render();
}
new ResizeObserver(resized).observe(stage);

// ---------- 道具 ----------
const INKS = { 黒: '#15181f', 青: '#1f4fd8', 赤: '#d3302a', 緑: '#13804f', 紫: '#7a35c9', 橙: '#c4590a', 桃: '#d0257f', 灰: '#69728a' };
const PALETTE = { marker: { 黄: '#fff27a', 緑: '#b9f3a4', 桃: '#ffbcd8', 水: '#aee6ff' }, tape: { 橙: '#f2a65a', 緑: '#7cc29a', 桃: '#ee92b0', 青: '#86aee8' } };
const colorsOf = k => Object.entries(PALETTE[k] ?? INKS);
const SIZES = [['細', 0.6], ['中', 1], ['太', 1.6]], RUB = [['小', 5], ['中', 9], ['大', 20]];
let mode = 'pen'; // pen = 書く、eraser = 消しゴム、lasso = 投げ縄、rect = 長方形の投げ縄
const roping = () => mode === 'lasso' || mode === 'rect';
let tools = { pen: 'ball', set: {}, rub: 9, part: false, only: false, auto: false }; // set = 道具ごとの色・太さ・書きごこち
try { const t = JSON.parse(localStorage.tools); if (PENS[t.pen]) tools = { ...tools, ...t }; } catch {}
for (const k in tools.set) tools.set[k] = { ...FEEL, ...tools.set[k] }; // 前の版で覚えた道具には、書きごこちの値がない
const kit = (k = tools.pen) => tools.set[k] ??= { color: colorsOf(k)[0][1], w: 1, ...FEEL };
const keep = () => { try { localStorage.tools = JSON.stringify(tools); } catch {} };
let finger = localStorage.finger === '1';
const past = new Map(); // ページごとの「戻す」。id → { undo, redo }
let hist = { undo: [], redo: [] }, reading = false; // reading = 見るだけ。ペンでも指と同じように動かす

function button(parent, html, label, onclick) {
  const b = document.createElement('button');
  b.innerHTML = html;
  if (label) b.setAttribute('aria-label', label);
  b.onclick = onclick;
  parent.append(b);
  return b;
}
const penButtons = Object.entries(PENS).map(([k, p]) => {
  const b = button($('pens'), `<svg><use href="#i-${k}"/></svg><span><span class="name">${p.name} </span>×${p.mult}</span>`, `${p.name} ${p.mult}倍`, () => {
    if (mode === 'pen' && tools.pen === k) return toolMenu(b); // もう一度押すと、太さと色
    tools.pen = k; use('pen');
  });
  b.className = 'tool pen';
  return [k, b];
});
function use(m) { mode = m; if (!roping()) band.clear(); keep(); syncTools(); }
let colorsFor = '', colorButtons = [];
// すぐ選べる4色。4色の外の色を使っているときは、最後の1つをその色にする
const quick = () => { const all = colorsOf(tools.pen), four = all.slice(0, 4), { color } = kit(); return four.some(c => c[1] === color) ? four : [...four.slice(0, 3), all.find(c => c[1] === color) ?? ['選んだ色', color]]; };
function syncTools() {
  const { color, w } = kit(), rub = mode === 'eraser';
  for (const [k, b] of penButtons) { b.setAttribute('aria-pressed', mode === 'pen' && k === tools.pen); b.style.setProperty('--pen', kit(k).color); }
  if (colorsFor !== quick().join()) {
    colorsFor = quick().join(); $('colors').replaceChildren();
    colorButtons = quick().map(([n, c]) => {
      const b = button($('colors'), `<i style="background:${c}"></i>`, n, () => { kit().color = c; use('pen'); });
      b.className = 'color';
      return [c, b];
    });
  }
  for (const [c, b] of colorButtons) b.setAttribute('aria-pressed', c === color);
  $('eraser').setAttribute('aria-pressed', rub);
  for (const id of ['rect', 'lasso']) $(id).setAttribute('aria-pressed', mode === id);
  $('size').replaceChildren(rub ? dot(tools.rub + 6, '#8b95a8') : bar(tools.pen, w, color));
  $('size').disabled = roping();
  wet.classList.toggle('marker', mode === 'pen' && tools.pen === 'marker');
  $('finger').checked = finger;
  $('undo').disabled = !hist.undo.length;
  $('redo').disabled = !hist.redo.length;
  $('read').setAttribute('aria-pressed', reading);
  if (page) $('mark').setAttribute('aria-pressed', !!book.marks?.includes(page.id));
}
$('eraser').onclick = () => (mode === 'eraser' ? toolMenu($('eraser')) : use('eraser'));
for (const [id, tip] of [['lasso', '囲んで選びます。写真は押すだけで選べます'], ['rect', '角に置いて、対角へ引いて選びます']]) $(id).onclick = () => {
  use(mode === id ? 'pen' : id);
  if (mode === id && !localStorage[`${id}Tip`]) { localStorage[`${id}Tip`] = 1; toast(tip); }
};
$('size').onclick = () => toolMenu($('size'));
$('finger').onchange = e => { finger = e.target.checked; localStorage.finger = finger ? '1' : '0'; };

// ---------- 小さなメニュー ----------
// list = [[名前か印, 押したとき, 'danger' か 選択中か]]、groups = [見出し, 同じ形か、そのまま置く要素の一覧]。外側を押すと閉じる
function menu(at, list, ...groups) {
  const pop = $('pop'), item = parent => ([label, run, state]) => {
    const b = button(parent, '', '', run);
    if (label.nodeType) { b.append(label); b.setAttribute('aria-label', label.title); b.className = 'color'; } else b.textContent = label;
    if (state === 'danger') b.className = 'danger'; else if (state !== undefined) b.setAttribute('aria-pressed', !!state);
  };
  pop.replaceChildren();
  list.forEach(item(pop));
  for (const [title, items] of groups) {
    const h = document.createElement('h3'), row = document.createElement('div');
    h.textContent = title; pop.append(h, row);
    items.forEach(i => (i.nodeType ? row.append(i) : item(row)(i)));
  }
  if (!pop.open) pop.showModal();
  const a = at.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight, by = at.closest('#tools') && { left: a.right + 8, right: a.left - w - 8 }[bay.side()]; // 横に付けた道具バーからは、横に開く
  pop.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, by || (a.left + a.right - w) / 2))}px`;
  pop.style.top = `${Math.max(8, by ? Math.min(innerHeight - h - 8, a.top) : a.bottom + 8 + h < innerHeight ? a.bottom + 8 : a.top - h - 8)}px`;
}
const shut = run => () => { $('pop').close(); run(); }; // 選んだら閉じる
for (const id of ['pop', 'pagesDlg', 'newDlg']) $(id).addEventListener('click', e => { if (e.target === $(id)) $(id).close(); });
const dot = (size, color, name = '', w = size) => { const i = document.createElement('i'); i.style.cssText = `width:${w}px;height:${size}px;background:${color}`; i.title = name; return i; };
const bar = (pen, w, color, name) => dot(Math.max(2, Math.min(24, Math.round((PALETTE[pen] ? 14 : 4) * w))), color, name, 26); // 太さは短い線で見せる。丸だと色と紛れる
function slider(name, [min, max, step], value, say, on) {
  const l = document.createElement('label'), i = document.createElement('input'), o = document.createElement('output');
  Object.assign(i, { type: 'range', min, max, step, value });
  const show = () => { o.textContent = say(+i.value); i.setAttribute('aria-valuetext', o.textContent); };
  i.oninput = () => { show(); on(+i.value); };
  const s = document.createElement('span'); s.textContent = name;
  show(); l.className = 'slide'; l.append(s, i, o);
  return l;
}
// いまの設定で書いた見本。わざと震わせた線に、書くときと同じ計算をかける
function sample(c, pen, { color, w, smooth, press, sharp }) {
  const g = c.getContext('2d'), s = Math.min(view.s, 40 / widthOf(pen, 1, w)), W = c.width / dpr / s, H = c.height / dpr / s, m = 24 / s, pts = [];
  const at = t => [m + (W - m * 2) * t, H / 2 + (Math.sin(t * 12.6) * 11 + Math.sin(t * 97) * 1.6 + Math.sin(t * 151) * 1.1) / s], a = { x: at(0)[0], y: at(0)[1], rx: at(0)[0], ry: at(0)[1] };
  for (let t = 0; t <= 1; t += 1 / 160) { steady(a, ...at(t), slack(smooth) / s); pts.push(a.x, a.y, push(0.45 + Math.sin(t * 12.6 - 1) * 0.35, press)); }
  g.setTransform(dpr * s, 0, 0, dpr * s, 0, 0); g.clearRect(0, 0, W, H);
  drawStroke(g, { pen, color, w, pts: sharpen(pts, pen, w, sharp) });
}
function toolMenu(at) {
  const set = f => () => { f(); use(mode); toolMenu(at); };
  if (mode === 'eraser') return menu(at, [],
    ['大きさ', RUB.map(([n, r]) => [dot(r + 6, '#8b95a8', n), set(() => { tools.rub = r; }), tools.rub === r])],
    ['消し方', [['線ごと', set(() => { tools.part = false; }), !tools.part], ['なぞった所だけ', set(() => { tools.part = true; }), tools.part]]],
    ['消すもの', [['全部', set(() => { tools.only = false; }), !tools.only], ['蛍光ペンだけ', set(() => { tools.only = true; }), tools.only]]],
    ['消したあと', [['そのまま', set(() => { tools.auto = false; }), !tools.auto], ['ペンに戻る', set(() => { tools.auto = true; }), tools.auto]]]);
  const k = tools.pen, now = kit(), tapes = page.strokes.filter(s => s.pen === 'tape');
  const all = open => () => { $('pop').close(); tapes.forEach(s => { s.open = open; }); patch(tapes.map(box)); changed(); };
  const view1 = document.createElement('canvas'); view1.width = 300 * dpr; view1.height = 64 * dpr; view1.setAttribute('aria-hidden', 'true');
  const fresh = () => { keep(); syncTools(); if (k !== 'tape') sample(view1, k, now); };
  const feel = (key, name) => slider(name, [0, 100, 5], now[key], v => v, v => { now[key] = v; fresh(); });
  menu(at, [],
    ['太さ', [...SIZES.map(([n, w]) => [bar(k, w, now.color, n), set(() => { now.w = w; }), now.w === w]),
      slider('細かく', [0.25, 3, 0.125], now.w, w => `${(widthOf(k, 0.5, w) * 210 / PAGE_W).toFixed(1)}mm`, w => { now.w = w; fresh(); [...$('pop').querySelectorAll('.color')].slice(0, 3).forEach((b, i) => b.setAttribute('aria-pressed', SIZES[i][1] === w)); })]],
    ...(k === 'tape' ? [] : [['書きごこち', [view1, feel('smooth', '手ぶれ補正'), ...(PENS[k].tip === undefined ? [] : [feel('press', '筆圧の効き'), feel('sharp', '先のとがり')]), ['はじめの値に戻す', set(() => Object.assign(now, FEEL))]]]]),
    ['色', colorsOf(k).map(([n, c]) => [dot(24, c, n), set(() => { now.color = c; }), now.color === c])], ['', [['ほかの色…', () => { $('pop').close(); $('anyColor').value = now.color; $('anyColor').click(); }]]],
    [k === 'tape' ? '答えの上に引いて隠します。触れるとめくれます' : '書いたまま少し止めると、直線・丸・三角・四角に直ります', []],
    ...(k === 'tape' && tapes.length ? [['このページのテープ', [['全部隠す', all(false)], ['全部めくる', all(true)]]]] : []));
  fresh();
}

// 線は書き換えないので、配列の浅いコピーだけで履歴になる
function remember() { hist.undo.push(page.strokes.slice()); if (hist.undo.length > 100) hist.undo.shift(); hist.redo = []; }
function step(from, to) {
  if (!from.length || cur) return;
  band.clear();
  to.push(page.strokes);
  swap(from.pop());
  changed(); syncTools();
}
const undo = () => step(hist.undo, hist.redo), redo = () => step(hist.redo, hist.undo);
$('undo').onclick = undo;
$('redo').onclick = redo;
$('anyColor').onchange = e => { kit().color = e.target.value; use('pen'); };
const bay = dock();
$('grip').onclick = () => menu($('grip'), [], ['道具バーの場所', Object.entries(SIDES).map(([k, name]) => [name, shut(() => bay.put(k)), bay.side() === k])], ['つまんで、画面の端まで動かしても変えられます', []]);
$('fold').onclick = () => { // 上のバーをたたんで、紙を広くする
  const on = $('bar').classList.toggle('fold');
  localStorage.fold = on ? 1 : ''; $('fold').setAttribute('aria-pressed', on); $('fold').setAttribute('aria-label', on ? '上のバーを出す' : '上のバーをたたむ');
};
if (localStorage.fold) $('fold').click();
addEventListener('keydown', e => {
  if (page && !document.querySelector('dialog[open]') && ['PageUp', 'PageDown'].includes(e.key)) { e.preventDefault(); return turn(e.key === 'PageUp' ? -1 : 1); }
  if (!page || document.querySelector('dialog[open]') || !(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z') return;
  e.preventDefault();
  e.shiftKey ? redo() : undo();
});

// ---------- 書く ----------
// 書いている間は、線の手前に何も出さない。文字の表示はためておき、ペンが止まったら出す
let waiting = [], idleTimer;
const whenIdle = fn => waiting.push(fn);
function penRest() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => { fx.rest(); ready = false; tell(); }, 700);
}
function tell() { // たまった知らせを1つずつ出す。知らせは、次を出すまでの時間（ミリ秒）を返す
  const ms = waiting.shift()?.() || 0;
  drawHud();
  if (waiting.length) idleTimer = setTimeout(tell, ms);
}
const soon = fn => { if (!page) return fn(); whenIdle(fn); if (!cur) penRest(); };
let ready = false; // 大きな演出がたまっている
const showFx = (kind, name, k) => fx.play(kind, { name, total: usage.total, reset: k && new Date(usage[k].start + WINDOWS[k]).toLocaleString('ja-JP', k === 'week' ? { month: 'numeric', day: 'numeric', hour: 'numeric' } : { hour: 'numeric', minute: '2-digit' }) }, bandSpot());
// カットインを出す所。最後に書いた行（ペンの左500px、右150px。左へ書くときは逆）に重ねない
function bandSpot() {
  const nib = fx.nib(), { left, top } = rect, [w, h] = [innerWidth, innerHeight], room = [top, top + H], ink = (x, y, w, h) => fx.cover(x - left, y - top, w, h);
  if (!nib || nib.y < 0 || nib.y > H) return berth(w, h, 1, { room, ink }); // 送って、見えない所にある
  const x0 = Math.max(0, nib.x + left - (nib.flow > 0 ? 500 : 150)), x1 = Math.min(w, nib.x + left + (nib.flow > 0 ? 150 : 500)), wide = Math.max(combo.width(), 180) + 30;
  const num = spot && run.start ? [spot[0] + left - wide, spot[1] + top + combo.above(), wide, combo.height() - combo.above()] : null;
  return { pen: [nib.x + left, nib.y + top], ...berth(w, h, nib.flow, { pen: [x0, nib.y + top - 80, x1 - x0, 140], num, room, ink }) };
}

let cur = null;        // 書いている途中の線（kind: 'ink'）、または消しゴム（'erase'）、投げ縄（'loop' 'drag'）の動き
const writing = () => cur?.kind === 'ink';
const lassoing = () => cur?.kind === 'loop' || cur?.kind === 'drag';
let lastPen = -1e9, penSpot = [0, 0]; // 最後にペンが触れた（近づいた）時刻と場所
const touches = new Map();
let gesture = null;

const local = e => [e.clientX - rect.left, e.clientY - rect.top];
const toPage = e => { const [x, y] = local(e); return [(x - view.x) / view.s, (y - view.y) / view.s]; };
const pressure = e => (e.pointerType === 'pen' ? e.pressure : 0.5);
const samples = e => { const c = e.getCoalescedEvents?.(); return c?.length ? c : [e]; };

const NIB = 384, PILE = 48; // nib のふだんの一辺（CSS px）と、ink へ移さずにためておく点の数
let nibBox = null, nibAt = [0, 0]; // 描いた範囲（ページ座標）と、nib の左上（画面の画素）
function clearTail() {
  if (nibBox) wctx.clearRect(...nibBox);
  nibBox = null;
}
function pile(far = 0) { // ためた区間を ink に移す。最後の点は次の点で形が変わるので残す。far = これより離れた点があるときだけ
  const { pts } = cur, last = pts.length / 3 - 1;
  let i = cur.inked;
  if (far) { while (i < last && Math.max(Math.abs(pts[i * 3] - pts[last * 3]), Math.abs(pts[i * 3 + 1] - pts[last * 3 + 1])) < far) i++; if (i === last) return; }
  drawStroke(ictx, cur, cur.inked, last - 1);
  cur.inked = last;
}
function cover(b) { // b（ページ座標）が収まる所へ nib を動かす。画面の画素にそろえ、移したときに線がずれないようにする
  const m = screen(), lo = [Math.floor(b[0] * m.s + m.x), Math.floor(b[1] * m.s + m.y)].map(v => Math.max(0, v)), hi = [Math.min(ink.width, Math.ceil(b[2] * m.s + m.x)), Math.min(ink.height, Math.ceil(b[3] * m.s + m.y))];
  const size = [wet.width, wet.height], [w, h] = [0, 1].map(i => Math.max(Math.round(NIB * dpr), Math.ceil((hi[i] - lo[i]) * 1.5 / 256) * 256));
  if (w * h < size[0] * size[1] / 2 || [0, 1].some(i => lo[i] < nibAt[i] || hi[i] > nibAt[i] + size[i])) {
    if (w !== wet.width || h !== wet.height) { wet.width = w; wet.height = h; wet.style.width = `${w / dpr}px`; wet.style.height = `${h / dpr}px`; }
    nibAt = [Math.round((lo[0] + hi[0] - w) / 2), Math.round((lo[1] + hi[1] - h) / 2)];
    wet.style.transform = `translate(${nibAt[0] / dpr}px,${nibAt[1] / dpr}px)`;
  }
  place(wctx, { s: m.s, x: m.x - nibAt[0], y: m.y - nibAt[1] });
}
function drawTail(e) { // 確定前の先端と予測点。見かけの遅れを減らす
  clearTail();
  if (!cur.whole) pile(NIB / 2 / view.s); // 長く引いた線は、nib を広げずに移す
  const { pts, whole } = cur, n = pts.length, first = whole ? 0 : Math.max(0, cur.inked - 1), t = Array.from(pts.slice(first * 3)), from = whole ? 0 : cur.inked - first;
  t.push(...lag());
  if (!cur.fixed && !cur.line) for (const q of e.getPredictedEvents?.() ?? []) t.push(...toPage(q), pts[n - 1]);
  const b = box({ ...cur, pts: t }), x = b[0] - 14, y = b[1] - 14;
  cover([x, y, b[2] + 14, b[3] + 14]);
  drawStroke(wctx, { ...cur, pts: t }, from);
  nibBox = [x, y, b[2] + 14 - x, b[3] + 14 - y];
}

const band = lasso({
  page: () => page, view, pics: () => pics, swap, remember, toast,
  colors: k => colorsOf(k).slice(0, 4),
  saved: () => { changed(); syncTools(); },
  hide(set, soon) { // soon = すぐ別の線に差し替えるので、元の場所を描き直さない
    const was = [...(hidden ?? set ?? [])];
    hidden = set;
    if (!soon && was.length) { patch(was.map(box)); if (was.some(isUnder)) drawSheet(); }
  },
  tail(draw) {
    tctx.save(); tctx.setTransform(1, 0, 0, 1, 0, 0); tctx.clearRect(0, 0, tail.width, tail.height); tctx.restore();
    tail.hidden = !draw;
    if (draw) { place(tctx, screen()); draw(tctx); }
  },
  need: async list => { for (const [id, img] of await pictures({ strokes: list.filter(s => !pics.has(s.img)) })) pics.set(id, img); },
});

// 指やペンの先にあるページを、書く相手にする
function aimAt(e) {
  if (roping() && band.holds(...toPage(e))) return;
  const i = flow && page ? at() + Math.floor(toPage(e)[1] / STEP) : -1;
  if (i >= 0 && book.pages[i] && book.pages[i] !== page.id && focus(book.pages[i])) render();
}
function startStroke(e) {
  aimAt(e);
  const [x, y] = toPage(e), base = { id: e.pointerId, touch: e.pointerType === 'touch', tokens: 0, full: 0 };
  if (roping()) { stage.setPointerCapture(e.pointerId); cur = { ...base, ...band.down(x, y, mode === 'rect') }; return; }
  if (x < 0 || y < 0 || x > PAGE_W || y > PAGE_H) return;
  stage.setPointerCapture(e.pointerId);
  if (mode === 'eraser') { cur = { ...base, kind: 'erase' }; return erase(e); }
  const pen = tools.pen, { color, w, smooth, press, sharp } = kit();
  // aim = 手ぶれ補正の状態、raw = 補正する前の点（ぐちゃぐちゃ消しの判定用）、whole = 書き終わるまで先端の層にだけ描く、line = 始点と終点だけの直線、far = 始点からいちばん離れた長さ、inked = ink に移した区間の数、still = 止まっているかを見る点
  cur = { ...base, kind: 'ink', pen, color, ...(w !== 1 && { w }), soft: slack(smooth) / view.s, press, sharp, aim: { x, y, rx: x, ry: y }, raw: [x, y, 0], pts: [x, y, push(pressure(e), press)], whole: pen === 'marker' || pen === 'tape', line: pen === 'tape', inked: 0, far: 0, still: [x, y] };
  run.strokes++;
  fx.down(x, y);
  charge(1); // 点を打つだけでも少し減る
  drawTail(e);
}
// ぐちゃぐちゃ消しは、書いた分の半分しか減らさない。書き終わるまで分からないので、それらしくなったら半分に届くまで待ち、違ったら残りを finish で足す
function charge(units) {
  const c = consume(() => spend(usage, cur.pen, units, cur.pts.at(-1), Date.now(), cur.w, c => { cur.full += c; return Math.max(0, cur.full * (cur.half ? 0.5 : 1) - cur.tokens); }));
  cur.tokens += c;
  run.wrote += c;
  const dpBoost = grow.elixir('dp').scale - 1;
  if (dpBoost > 0 && c > 0) { const was = meter(); usage.dp += c * dpBoost; gauge(was); }
}
// 技が当たった。書いた分とは別に、トークンを減らす
function strike(kind, k) {
  if (!run.start) return;
  const base = damage(kind, run.wrote / usage.rate / (k ? board.pace : 1)) * usage.rate, left = 1 - usage.five.used / usage.max.five; // 早く出た技は、書いた量が少なくても弱くならない
  const { hits, dp } = k ? act(board, k.op, k.skill, base, fx.members(), { left, grand: kind === 'grand', sec: worth((Date.now() - (run.struck ?? run.start)) / 1000, run.wrote / usage.rate) }) : { hits: [base], dp: 0 }, mine = run;
  if (kind !== 'grand') { run.wrote = 0; run.struck = Date.now(); }
  hits.forEach((n, i) => setTimeout(() => { if (run === mine) land(n, kind, i, k); }, i * 70));
  const n = k ? layers(board, k.op, k.skill) : 0;
  if (k) fx.tell(k, [n && `重ね${n === LAYERS ? '最大' : n}（+${Math.round(n * GAIN * 100)}%）`, describe(piled(board, k.op, k.skill), true)].filter(Boolean).join('　'));
  const was = meter();
  usage.dp += dp * grow.elixir('dp').scale / 100 * fx.CHARGE * usage.rate;
  gauge(was);
}
function land(n, kind, i, k) { // 連撃の1発ぶん
  const c = consume(() => drain(usage, 'skill', n, Date.now()), k ? grow.edge(grow.RAIDS[grow.depot.op?.id], isArts(k.op)) : 1);
  for (const b of [...bars, foe]) b.at = 0; // 次の一撃を待たずに体力へ出す
  saveLater();
  combo.hit(c, kind, i > 0);
  if (i) return;
  if (kind === 'grand' && !still.matches) for (const b of [...bars, foe]) b.box.animate({ transform: ['none', 'translateX(-6px)', 'translateX(5px)', 'translateX(-3px)', 'none'] }, 260);
  if (waiting.length && !cur) setTimeout(() => { if (!cur) penRest(); }, 1500); // 技で上限に届いたら、続けて知らせる
}
const still = matchMedia('(prefers-reduced-motion:reduce)');
fx.hits(strike);
function consume(use, edge = 1) { // edge = ボスの弱点を突いた倍率
  const before = pct(), was = meter(), c = use();
  burst(c, was);
  const after = pct();
  grow.earn(c);
  attack(c * edge);
  for (const [k, name] of [['five', '5時間'], ['week', '週']]) {
    const { got, out } = grow.ladder(k, usage[k].used, usage.max[k], usage[k].got ?? 0, fx.members());
    const full = Math.floor(usage[k].used / usage.max[k]), had = usage[k].brew ?? Math.floor(before[k] / 100);
    const pots = full > had ? grow.brew(k, full - had) : [];
    if (pots.length) usage[k].brew = full;
    if (out.length || pots.length) {
      usage[k].got = got;
      const items = [...out.flat(), ...pots];
      const title = pots.length ? `${name}制限達成！${k === 'week' ? '聖薬' : 'ポーション'}を獲得` : `${name}制限 ${Math.round(got / grow.LADDER[k].length * 100)}% の報酬`;
      whenIdle(() => loot(title, items));
    }
    if (before[k] < 100 && after[k] >= 100) waiting.unshift(() => (showFx('limit', name, k) ? 2600 : (toast(`${name}制限に達しました。このまま書き続けられます（${k === 'week' ? '聖薬' : 'ポーション'}を獲得）`), 1500))); // 報酬より先に
    else if (before[k] < 90 && after[k] >= 90) whenIdle(() => { toast(`${name}制限の90%を使いました`); return 1500; });
  }
  return c;
}
function add(x, y, p) {
  const { pts } = cur, n = pts.length;
  pts.push(x, y, p);
  if (!cur.half && !cur.whole && n % 30 === 0) cur.half = scribbling(cur.raw);
  charge(Math.hypot(x - pts[n - 3], y - pts[n - 2]));
  if (!cur.whole && n / 3 - cur.inked >= PILE) pile();
}
// 手ぶれ補正で遅れている、線の先からペンまでの残り
const lag = () => { const { pts, aim } = cur, n = pts.length; return cur.line || cur.fixed || Math.hypot(aim.rx - pts[n - 3], aim.ry - pts[n - 2]) * view.s < 0.7 ? [] : [aim.rx, aim.ry, pts[n - 1]]; };
function extend(e) {
  for (const s of samples(e)) {
    let [x, y] = toPage(s);
    x = Math.max(0, Math.min(PAGE_W, x));
    y = Math.max(0, Math.min(PAGE_H, y));
    const p = cur.pts, n = p.length, len = Math.hypot(x - p[0], y - p[1]);
    cur.far = Math.max(cur.far, len);
    if (cur.line) { // 終点だけを動かす
      cur.pts = [p[0], p[1], p[2], ...straighten(p[0], p[1], x, y), p[2]];
      fx.move(x, y);
      if (cur.pen === 'tape' && len > (cur.paid ?? 0)) { charge(len - (cur.paid ?? 0)); cur.paid = len; } // 伸ばした分だけ減る
      continue;
    }
    if (cur.fixed) continue; // 直した図形は、離すまでそのまま
    const a = cur.aim;
    steady(a, x, y, cur.soft);
    if (Math.hypot(a.x - p[n - 3], a.y - p[n - 2]) * view.s < 0.7) continue; // 静止中の細かい震えは点にも消費にもしない
    fx.move(x, y);
    cur.raw.push(x, y, 0);
    add(a.x, a.y, p[n - 1] * 0.6 + push(pressure(s), cur.press) * 0.4);
    if (Math.hypot(x - cur.still[0], y - cur.still[1]) * view.s > 5) { cur.still = [x, y]; clearTimeout(holdTimer); holdTimer = setTimeout(neat, 550, e); }
  }
  drawTail(e);
}
let holdTimer = 0;
function neat(e) { // 書いたまま止めると、直線や図形に直す
  const p = writing() && !cur.line && shape([...cur.pts, ...lag()]);
  if (!p) return;
  if (!cur.whole) patch([box({ ...cur })]);
  Object.assign(cur, { pts: p, whole: true, fixed: true, line: p.length === 6 });
  drawTail(e);
}
const tapeAt = (x, y) => page.strokes.filter(s => s.pen === 'tape' && hits(s.pts, x, y, widthOf('tape', 0, s.w) / 2)).at(-1);
function flip(s) { // テープをめくる・戻す。思い出している間も勉強なので、コンボを続ける
  s.open = !s.open;
  patch([box(s)]);
  if (run.start) burst(0, meter());
  changed();
}
function erase(e) {
  for (const s of samples(e)) {
    const [x, y] = toPage(s), reach = k => tools.rub / view.s + widthOf(k.pen, 0.5, k.w) / 2;
    const near = page.strokes.filter(k => k.pen !== 'photo' && (!tools.only || k.pen === 'marker') && hits(k.pts, x, y, reach(k))), lid = near.filter(k => k.pen === 'tape' && !k.open);
    const gone = new Set(lid.length ? lid : near); // テープで隠れている字は、テープごしに消さない
    if (!gone.size) continue;
    if (!cur.changed) { remember(); cur.changed = true; }
    swap(page.strokes.flatMap(k => (!gone.has(k) ? k : tools.part && k.pen !== 'tape' ? cut(k.pts, x, y, reach(k)).map(pts => ({ ...k, pts })) : [])));
  }
}
function finish(discard = false) {
  if (!cur) return;
  if (writing() && !discard && lag().length) add(...lag()); // 遅れていた分を書き切る
  const c = cur;
  cur = null;
  clearTimeout(holdTimer);
  penRest();
  if (resizeLater) queueMicrotask(resized); // 線を紙に足したあとで描き直す
  if (c.kind === 'loop' || c.kind === 'drag') { band.up(c, discard); return syncTools(); }
  clearTail();
  if (c.kind === 'erase') { if (c.changed) { changed(); if (tools.auto && !discard) use('pen'); } return syncTools(); }
  const gone = discard || c.whole ? new Set() : scribbled(c.raw, page.strokes.filter(k => k.pen !== 'photo' && k.pen !== 'tape'));
  if (!discard) {
    const due = c.full * (gone.size ? 0.5 : 1) - c.tokens;
    if (due > 0) {
      consume(() => drain(usage, c.pen, due, Date.now()));
      c.tokens += due; run.wrote += due;
      const dpBoost = grow.elixir('dp').scale - 1;
      if (dpBoost > 0) { const was = meter(); usage.dp += due * dpBoost; gauge(was); }
    }
    const more = stroke(board, c.tokens);
    if (more) consume(() => drain(usage, 'skill', more, Date.now()));
    fx.lift(); combo.beat(run.tokens);
  }
  page.tokens += c.tokens; // 消しても戻しても、使ったトークンは返さない
  book.tokens += c.tokens;
  const s = { pen: c.pen, color: c.color, ...(c.w && { w: c.w }), pts: Float32Array.from(c.whole ? c.pts : sharpen(c.pts, c.pen, c.w, c.sharp)) }, tap = !discard && c.far < 3 && tapeAt(c.pts[0], c.pts[1]);
  if (discard || tap || (c.pen === 'tape' && c.far < 3)) { patch([box(s)]); if (tap) flip(tap); }
  else {
    remember();
    if (gone.size) { // 下の線ごと消え、ぐちゃぐちゃ自体も残さない
      swap(page.strokes.filter(k => !gone.has(k)), [s]);
    } else if (c.whole || c.sharp) swap([...page.strokes, s]);
    else {
      page.strokes.push(s);
      drawStroke(ictx, s, c.inked);
      if (!leaf.stale) { const g = leaf.base.getContext('2d'); place(g, { s: BASE, x: 0, y: 0 }); drawStroke(g, s); }
    }
  }
  saveLater(); changed(); syncTools();
}

// ---------- 手のひら ----------
// 紙に手を置いても、紙が動かないようにする。ペンが来る前に動いてしまった分は、ペンが触れたときに元へ戻す
const palms = new Map(); // 手のひらとみなした接触。離れるまで使わない
let before = null; // 最初の指が触れたときの見え方。up = 最後の指が離れた時刻、wild = 拡大や端の印など、手のひらでは大きく動くもの、back = 軽く触れて起きたことを取り消す
const PALM = 100; // これより幅の広い接触（約19mm）は手のひら。実機に合わせて調整する
const close = (p, q, r) => Math.hypot(p[0] - q[0], p[1] - q[1]) < r;
const penAt = e => { lastPen = e.timeStamp; penSpot = local(e); };
const wary = e => e.timeStamp - lastPen < 3000 && close(local(e), penSpot, 400); // 書いた直後の、ペンの近く。手を置き直しやすい
function palm(sure) { // いま触れているものを手のひらとみなす。sure = 大きく動いていても戻す
  const b = before, now = { ...view }, moved = gesture?.moved || scroll.moving || scroll.held;
  for (const [id, p] of touches) palms.set(id, p);
  touches.clear(); gesture = before = null; pulling(false);
  if (scroll.held) scroll.drop();
  scroll.stop();
  if (b?.back) { b.back(); $('toast').classList.remove('on'); }
  const y = b && view.y + offset(book.pages.indexOf(b.id)) * view.s;
  if (b && (flow || b.id === page.id) && book.pages.includes(b.id) && (sure || b.wild || close([view.x, y], [b.x, b.y], 80))) Object.assign(view, { s: b.s, x: b.x, y: b.y - offset(book.pages.indexOf(b.id)) * b.s });
  scroll.settle();
  if (moved || ['x', 'y', 's'].some(k => now[k] !== view[k])) rested();
}
addEventListener('click', e => { if (cur && !cur.touch && e.isTrusted) { e.preventDefault(); e.stopPropagation(); } }, true); // 書いている間に手がボタンに当たっても押さない

stage.addEventListener('pointerdown', e => {
  if (!page || busy || (e.pointerType === 'mouse' && e.button)) return; // busy = ページ切り替え中
  clearTimeout(idleTimer);
  fx.clear();
  $('loot').hidden = true; // 書く間は、紙の手前に何も出さない
  if (e.pointerType !== 'touch') {
    if (reading) { finish(); touches.clear(); } // 見るだけのときは、ペンでも動かす
    else {
      const c = cur;
      finish(!!c?.touch); // 指で書く設定でも、手のひらの線は残さない
      if (c?.touch && c.changed) undo();
      if (before && e.timeStamp - before.up > 300) before = null; // 指で動かし終えている
      palm(before && e.timeStamp - before.t < 1500 && [...touches.values()].some(p => close(p, local(e), 400))); // 滑っていても、すぐ止めて書ける
      penAt(e);
      return startStroke(e);
    }
  }
  if (e.isPrimary) palms.clear();
  const big = e.width > PALM;
  // 書いている間と、書いてから0.6秒の間に触れたもの、手のひらのそばに触れたものは使わない
  if (big || (cur && !cur.touch) || e.timeStamp - lastPen < 600 || [...palms.values()].some(p => close(p, local(e), 250))) {
    palms.set(e.pointerId, local(e));
    if (big && touches.size) { finish(true); palm(true); }
    return;
  }
  if (scroll.held) return;
  if (!touches.size) before = { ...view, id: page.id, t: e.timeStamp, up: Infinity };
  touches.set(e.pointerId, local(e));
  if (touches.size > 1) before.wild = true;
  stage.setPointerCapture(e.pointerId);
  if (touches.size === 1 && scroll.grabs(...local(e))) { gesture = null; before.wild = true; return scroll.hold(local(e)[1]); } // 端の印をつまんだ
  if (reading) return startGesture(e);
  if (touches.size === 1 && (finger || (roping() && band.holds(...toPage(e))))) return startStroke(e); // 選んだものは指でも動かせる
  finish(true);
  startGesture(e);
});
stage.addEventListener('pointermove', e => {
  if (e.pointerType === 'pen' && !reading) penAt(e); // 触れる前の、近づいただけのときも含む
  if (e.width > PALM && touches.has(e.pointerId)) { finish(true); return palm(e.timeStamp - before.t < 1000); } // 置いた手が広がった
  if (cur?.id === e.pointerId) return cur.kind === 'ink' ? extend(e) : cur.kind === 'erase' ? erase(e) : band.move(cur, ...toPage(e));
  if (palms.has(e.pointerId)) palms.set(e.pointerId, local(e));
  if (!touches.has(e.pointerId)) return;
  touches.set(e.pointerId, local(e));
  if (scroll.held) { scroll.slide(local(e)[1]); scroll.flash(); renderSoon(true); } else if (gesture) moveGesture(e);
});
for (const type of ['pointerup', 'pointercancel']) stage.addEventListener(type, e => {
  if (e.pointerType === 'pen' && !reading) penAt(e);
  palms.delete(e.pointerId);
  const lost = type === 'pointercancel' && touches.has(e.pointerId); // iPad が手のひらなどと判断して取り消した
  if (cur?.id === e.pointerId) finish(lost);
  if (lost) return palm();
  if (!touches.delete(e.pointerId)) return;
  if (!touches.size) before.up = e.timeStamp;
  if (scroll.held) return scroll.drop();
  if (!gesture) return;
  if (touches.size) return startGesture(e);
  endGesture(type === 'pointerup', e);
});
for (const type of ['touchstart', 'touchmove']) stage.addEventListener(type, e => e.preventDefault(), { passive: false });

// ---------- 指でめくる・動かす・拡大する ----------
const center = () => {
  const p = [...touches.values()], [a, b = a] = p;
  return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, d: Math.hypot(a[0] - b[0], a[1] - b[1]) };
};
function startGesture(e) { // 指が増えたり減ったりしたら、そこから測り直す
  const old = gesture, c = center(), moving = !old && scroll.moving; // moving = 滑っているのを止めた指。タップとは数えない
  if (moving) { scroll.flash(); }
  // at = 触れ始め、n = いちばん多いときの指の数、v = 指が減る前の速さ、track = 速さを測る跡
  gesture = { wary: old ? old.wary : wary(e), from: c, view: { ...view, ...scroll.start() }, pinched: touches.size > 1 || !!old?.pinched, dx: 0, dy: 0, moved: old?.moved || moving, at: old?.at ?? e.timeStamp, n: Math.max(touches.size, old?.n ?? 0), track: [[e.timeStamp, c.x, c.y]], v: old ? speed(old.track, e.timeStamp) : [0, 0], lift: e.timeStamp };
}
const pulled = () => (flow && page ? bounds().y[0] - view.y : 0); // 最後のページの下を引っぱった量
let pulledAt = 0; // 「離すと足す」を見せ始めた時刻
function pulling(on) {
  const box = $('pull'), p = on ? pulled() : 0;
  box.hidden = p < 12;
  if (box.hidden) { pulledAt = 0; return; }
  const last = leaves.get(book.pages.at(-1))?.p, empty = !last || (!last.strokes.length && !last.bg), go = p > 64 && !empty;
  if (!go) pulledAt = 0; else pulledAt ||= performance.now();
  box.classList.toggle('ready', go);
  $('toast').classList.remove('on');
  text(box, go ? '離すと、ページを足します' : empty ? 'このページに何か書くと、次のページを足せます' : '引っぱって、ページを足す');
}
function moveGesture(e) {
  const g = gesture, c = center();
  g.dx = c.x - g.from.x;
  g.dy = c.y - g.from.y;
  if (!g.moved && Math.hypot(g.dx, g.dy) < 10 && Math.abs(c.d - g.from.d) < 10) return;
  if (g.wary) { // 書いた直後の近くでは、30px動くまで待ってから、そこを起点に動かす
    g.drift = true;
    if (Math.hypot(g.dx, g.dy) > 30 || Math.abs(c.d - g.from.d) > 30) Object.assign(g, { wary: false, from: c, view: { ...view }, track: [[e.timeStamp, c.x, c.y]] });
    return;
  }
  if (!g.lock && !g.pinched) g.lock = Math.abs(g.dy) > Math.abs(g.dx) * 2 ? 'y' : Math.abs(g.dx) > Math.abs(g.dy) * 2 ? 'x' : 'xy'; // まっすぐ動かすときの、指のぶれを消す
  g.moved = true;
  if (touches.size > 2) return; // 3本以上は、軽く触れる操作だけ。手のひらでも起きる
  g.track.push([e.timeStamp, c.x, c.y]); if (g.track.length > 30) g.track.shift();
  let s = g.from.d ? Math.min(6, Math.max(minZoom(), g.view.s * c.d / g.from.d)) : g.view.s;
  if (g.from.d && Math.abs(c.d - g.from.d) > 10) g.zooming = true;
  if (g.zooming && Math.abs(s / fitted() - 1) < 0.04) s = fitted(); // 幅いっぱいに吸い付く
  view.s = s;
  scroll.drag(g.lock === 'y' ? g.view.x : c.x - (g.from.x - g.view.x) * s / g.view.s, g.lock === 'x' ? g.view.y : c.y - (g.from.y - g.view.y) * s / g.view.s);
  pulling(true);
  renderSoon(true);
}
function endGesture(ok, e) {
  const g = gesture, more = ok && pulledAt && performance.now() - pulledAt > 150; // 勢いよく払って端に当たっただけでは足さない
  gesture = null;
  pulling(false);
  const fits = PAGE_W * view.s <= W + 1;
  if (ok && !g.pinched && fits && Math.abs(g.dx) > 80 && Math.abs(g.dx) > 2 * Math.abs(g.dy)) return turn(g.dx < 0 ? 1 : -1);
  if (more) return turn(1, book.pages.length - 1);
  if (g.moved) {
    let v = speed(g.track, e.timeStamp);
    if (!v[0] && !v[1] && e.timeStamp - g.lift < 90) v = g.v; // 2本の指は同時には離れない。先に離れた指までの速さを使う
    if (g.zooming) v = [0, 0];
    if (g.lock === 'x') v[1] = 0; else if (g.lock === 'y') v[0] = 0;
    cancelAnimationFrame(queued);
    return scroll.fling(...v, e.timeStamp - g.at < 250);
  }
  if (ok && !g.drift && e.timeStamp - g.at < 300) { // 軽く触れただけ。2本指 = 戻す、3本指 = 進む、1本指 = テープをめくる
    if (g.n === 1) { aimAt(e); const t = tapeAt(...toPage(e)); if (t) { flip(t); before.back = () => flip(t); } }
    else if (reading) return;
    else if (g.n === 2 && hist.undo.length) { undo(); before.back = redo; toast('戻しました'); }
    else if (g.n === 3 && hist.redo.length) { redo(); before.back = undo; toast('進めました'); }
  }
}
let wheelTimer = 0;
stage.addEventListener('wheel', e => { // PCで確認するとき用
  e.preventDefault();
  if (!page || cur) return;
  scroll.stop();
  const [x, y] = local(e), s = Math.min(6, Math.max(minZoom(), view.s * Math.exp(-e.deltaY / 500)));
  if (e.ctrlKey) { view.x = x - (x - view.x) * s / view.s; view.y = y - (y - view.y) * s / view.s; view.s = s; }
  else { view.x -= e.deltaX; view.y -= e.deltaY; }
  clampView();
  scroll.flash();
  renderSoon(true);
  clearTimeout(wheelTimer); wheelTimer = setTimeout(() => { if (!cur && !scroll.moving) { cancelAnimationFrame(queued); rested(); } }, 140);
}, { passive: false });

// ---------- ページとノート ----------
const blank = (paper = 'grid') => ({ id: newId(), tokens: 0, paper, strokes: [] });
let busy = false;
async function guard(fn) { // 読み書き中の連打で二重に動かさない
  if (busy) return;
  busy = true;
  try { await fn(); } catch (e) { console.error(e); toast('読み書きに失敗しました。もう一度試してください'); }
  busy = false;
}
async function open(id) { // ページを読んで、上端から見せる
  const l = await load(id), first = !page;
  scroll.stop();
  if (!first) { finish(lassoing()); band.clear(); }
  if (l !== leaf) take(l);
  if (first && W) fit(); else { view.y = 0; clampView(); }
  rested(id);
  scroll.flash(1600);
}
// 前や次のページへ。from = 数え始めるページ
const turn = (by, from = middle()) => guard(async () => {
  finish(lassoing());
  const i = from + by, id = book.pages[i];
  if (i < 0) return scroll.fling(0, 0);
  if (id) return go(id);
  const last = (await load(book.pages[from])).p;
  if (!last.strokes.length && !last.bg) { scroll.fling(0, 0); return toast('このページに何か書くと、次のページを足せます'); }
  await insert(from, last);
});
// 続けて並べているときは、そこまで動かす。離れていれば直接開く
async function go(id) {
  const i = book.pages.indexOf(id);
  if (!flow || Math.abs(i - middle()) > 2) {
    await open(id);
    if (!still.matches && !flow) stage.animate([{ opacity: 0.3 }, { opacity: 1 }], 160);
    return;
  }
  await load(id);
  if (cur) return; // 読んでいる間に書き始めた。紙を動かすと線が飛ぶ
  scroll.glide(-offset(i) * view.s).then(done => { if (done && page && page.id !== id) rested(id); }); // 待たない。動いている間も、ペンが触れたら書ける
}
async function insert(after, like = page) { // 同じ用紙のページを after の次に足して、そこへ動く
  const p = blank(like.bg ? 'grid' : like.paper), { pages } = book;
  await edit([...pages.slice(0, after + 1), p.id, ...pages.slice(after + 1)], [p]);
  await go(p.id);
}
// ページの並びを変える。puts = 足すページ、drops = 消すページの id
async function edit(pages, puts = [], drops = []) {
  const at = book.pages.indexOf(page.id), next = { ...book, pages, updated: Date.now() };
  await tx('readwrite', (b, s) => { puts.forEach(p => s.put(p)); drops.forEach(id => s.delete(id)); b.put(next); });
  if (next.marks) next.marks = next.marks.filter(id => pages.includes(id));
  book = next;
  for (const id of drops) { past.delete(id); const l = leaves.get(id); if (l) { dirty.delete(l.p); if (l !== leaf) drop(l); } }
  if (drops.includes(page.id)) { const old = leaf; page = null; await open(pages[Math.min(at, pages.length - 1)]); drop(old); }
  if (drops.length) await clean();
  clampView(); render(); syncTools();
}
const clean = () => sweep([...band.images(), ...[...past.values()].flatMap(h => [...h.undo, ...h.redo]).flatMap(imagesOf), ...[...leaves.values()].flatMap(l => imagesOf(l.p.strokes))]);
$('pagesBtn').onclick = () => guard(async () => {
  finish(lassoing());
  if (!await flush()) return;
  openPages({
    book: () => book, page: () => page, go: id => guard(() => open(id)), edit, menu, guard, toast, blank, mark,
    async copyPage(id) { // 絵は同じものを使う。どのページからも使われなくなったら clean() が消す
      return { ...await tx('readonly', (_, s) => s.get(id)), id: newId(), tokens: 0 };
    },
    setPaper,
  });
});
async function setPaper(id, paper) {
  const p = leaves.get(id)?.p ?? await tx('readonly', (_, s) => s.get(id));
  p.paper = paper;
  await tx('readwrite', (_, s) => { s.put(p); });
  if (p === page) { backdrop(); marks(); }
  render();
}
async function mark(id = page.id) { // しおりを付ける・外す
  const on = !book.marks?.includes(id);
  book.marks = on ? [...book.marks ?? [], id] : book.marks.filter(x => x !== id);
  await tx('readwrite', b => { b.put(book); });
  syncTools();
  return on;
}
$('closePages').onclick = () => $('pagesDlg').close();
$('mark').onclick = () => guard(async () => toast(await mark() ? 'しおりを付けました。ページの一覧で、しおりだけを見られます' : 'しおりを外しました'));
$('addPage').onclick = () => guard(async () => { finish(lassoing()); scroll.settle(); rested(); await insert(at()); });
function read(on) { // 見るだけ。ペンでも指でも動かせて、書けない。テープはめくれる
  finish(lassoing()); band.clear();
  reading = on;
  $('note').classList.toggle('reading', on);
  syncTools();
}
$('read').onclick = () => { read(!reading); toast(reading ? '見るだけにしました。もう一度押すと書けます' : '書けるようにしました'); };
$('more').onclick = () => {
  const flowTo = on => shut(() => { flow = on; localStorage.paging = on ? 'all' : 'one'; if (Math.abs(view.s - W / PAGE_W) < 0.01 || !on) view.s = fitted(); view.y = 0; clampView(); render(); scroll.flash(1600); });
  menu($('more'), [
    ['次にページを足す', shut(() => $('addPage').click())],
    ['PDFを足す', shut(() => $('pdfAdd').click())],
    ['PDFで書き出す', shut(() => $('pdfOut').click())],
    ['このページを全部消す', shut(() => { if (!page.strokes.length) return; finish(lassoing()); band.clear(); remember(); swap([]); changed(); syncTools(); toast('全部消しました。「戻す」で元に戻せます'); }), 'danger'],
  ], ['このページの用紙', Object.entries(PAPERS).map(([k, name]) => [name, shut(() => guard(() => setPaper(page.id, k))), k === (page.paper ?? 'grid')])],
  ['ページの並べ方', [['上下に続ける', flowTo(true), flow], ['1枚ずつ', flowTo(false), !flow]]],
  ['道具バーの場所', Object.entries(SIDES).map(([k, name]) => [name, shut(() => bay.put(k)), bay.side() === k])]);
};

async function openBook(b) {
  closeBook();
  book = b;
  $('library').hidden = true;
  $('note').hidden = false;
  $('bar').classList.add('slim');
  read(false);
  await open(b.pages.includes(b.last) ? b.last : b.pages.at(-1));
  if (!localStorage.dockTip) { localStorage.dockTip = 1; toast('道具バーは、つまんで左右や下へ動かせます'); }
}
$('back').onclick = () => guard(async () => {
  finish(lassoing());
  if (!await flush()) return;
  band.clear();
  closeBook();
  clearTimeout(idleTimer);
  waiting = []; ready = false;
  fx.stop();
  $('note').hidden = true;
  $('bar').classList.remove('slim');
  $('library').hidden = false;
  await listBooks();
});
function closeBook() { scroll.stop(); book = page = leaf = null; W = 0; for (const l of [...leaves.values()]) drop(l); past.clear(); }
const makeBook = (title, pages) => ({ id: newId(), title, updated: Date.now(), tokens: 0, pages });
$('newBook').onclick = () => { $('bookName').value = '無題のノート'; $('newDlg').showModal(); $('bookName').select(); };
$('cancelBook').onclick = () => $('newDlg').close();
$('newDlg').querySelector('form').onsubmit = e => {
  e.preventDefault();
  $('newDlg').close();
  guard(async () => {
    const p = blank(new FormData(e.target).get('paper')), b = makeBook($('bookName').value.trim() || '無題のノート', [p.id]);
    await tx('readwrite', (bs, s) => { s.put(p); bs.put(b); });
    await openBook(b);
  });
};
for (const [k, name] of Object.entries(PAPERS)) {
  const l = document.createElement('label'), c = document.createElement('canvas'), g = c.getContext('2d');
  l.innerHTML = `<input type="radio" name="paper" value="${k}"${k === 'grid' ? ' checked' : ''}>`;
  c.width = 264; c.height = 176; g.scale(1.1, 1.1);
  drawPage(g, { paper: k, strokes: [] }, new Map());
  l.append(c, name); $('papers').append(l);
}

// ---------- 写真と PDF ----------
$('photo').onclick = () => $('photoFile').click();
$('photoFile').onchange = () => guard(async () => {
  const f = $('photoFile').files[0];
  $('photoFile').value = '';
  if (!f || !page) return;
  let img;
  try { img = await createImageBitmap(f, { imageOrientation: 'from-image' }); } catch (e) { console.error(e); return toast('この画像は開けませんでした'); }
  const c = document.createElement('canvas'), k = Math.min(1, 1800 / Math.max(img.width, img.height)), g = c.getContext('2d');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, c.width, c.height);
  img.close();
  const id = newId(), buf = await jpeg(c), { width, height } = c;
  await tx('readwrite', (b, s, i) => { i.put({ id, buf }); });
  pics.set(id, await createImageBitmap(c));
  c.width = 0;
  const z = Math.min(420 / width, 420 / height), w = width * z, h = height * z; // いま見えている所の真ん中へ
  const mid = (from, size, all, own) => (Math.max(0, -from / view.s) + Math.min(all, (size - from) / view.s)) / 2 - own / 2, x = mid(view.x, W, PAGE_W, w), y = mid(view.y, H, PAGE_H, h);
  const s = { pen: 'photo', color: '#000', img: id, pts: Float32Array.from([x, y, 0, x + w, y + h, 0]) };
  remember(); swap([...page.strokes, s]); changed(); use('lasso');
  band.select([s]);
});
let pdfInto = false; // true = 開いているノートに足す
const choosePdf = into => () => { pdfInto = into; $('pdfFile').click(); };
$('pdfNew').onclick = choosePdf(false);
$('pdfAdd').onclick = choosePdf(true);
$('pdfFile').onchange = () => guard(async () => {
  const f = $('pdfFile').files[0], made = [];
  $('pdfFile').value = '';
  if (!f) return;
  toast('PDFを読み込んでいます…', true);
  try {
    await readPdf(f, async (buf, n, all) => {
      const p = { ...blank('plain'), bg: newId() };
      await tx('readwrite', (b, s, i) => { i.put({ id: p.bg, buf }); s.put(p); });
      made.push(p.id);
      toast(`PDFを読み込んでいます… ${n}/${all}ページ`, true);
    });
    if (pdfInto) {
      const at = book.pages.indexOf(page.id) + 1;
      await edit([...book.pages.slice(0, at), ...made, ...book.pages.slice(at)]);
      $('pagesDlg').close();
      await open(made[0]);
    } else {
      const b = { ...makeBook(f.name.replace(/\.pdf$/i, '') || 'PDF', made), last: made[0] };
      await tx('readwrite', bs => { bs.put(b); });
      await openBook(b);
    }
    toast(`${made.length}ページを読み込みました`);
  } catch (e) {
    console.error(e);
    toast(e?.name === 'PasswordException' ? 'パスワード付きのPDFは読み込めません' : 'PDFを読み込めませんでした。空き容量とファイルを確かめてください');
    await tx('readwrite', (b, s) => { made.forEach(id => s.delete(id)); }); // 途中までの分を残さない
    await clean();
  }
});
$('pdfOut').onclick = () => guard(async () => { finish(lassoing()); if (await flush()) await exportPdf(book); });
async function exportPdf({ pages, title }) {
  const c = document.createElement('canvas');
  c.width = 1800; c.height = Math.round(1800 * PAGE_H / PAGE_W);
  const g = c.getContext('2d');
  async function* shots() {
    for (const [i, id] of pages.entries()) {
      toast(`PDFを作っています… ${i + 1}/${pages.length}ページ`, true);
      const p = await tx('readonly', (_, s) => s.get(id)), all = await pictures(p);
      g.setTransform(c.width / PAGE_W, 0, 0, c.height / PAGE_H, 0, 0);
      drawPage(g, p, all);
      for (const x of all.values()) x.close();
      yield [await jpeg(c), c.width, c.height];
    }
  }
  const pdf = await writePdf(shots());
  toast(`${pages.length}ページのPDFを作りました`);
  await give(pdf, `${title.replace(/[\\/:*?"<>|]/g, '_')}.pdf`);
}
// できたファイルを渡す。iPad では共有の画面を開き、開けなければ保存にする
async function give(blob, name) {
  const files = [new File([blob], name, { type: blob.type })];
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files })) {
    try { return await navigator.share({ files }); } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

// 一覧の並べ方。star = お気に入りだけ
const COVERS = { 紺: '#1c2b4a', 青: '#2f66e0', 緑: '#13804f', 黄: '#d9a400', 橙: '#d9661f', 赤: '#c23030', 桃: '#d0257f', 紫: '#7a35c9' };
let shelf = { by: 'date', star: false };
try { shelf = { ...shelf, ...JSON.parse(localStorage.shelf) }; } catch {}
const arrange = more => shut(() => { Object.assign(shelf, more); localStorage.shelf = JSON.stringify(shelf); guard(listBooks); });
$('sort').onclick = () => menu($('sort'), [],
  ['並べ方', [['新しい順', arrange({ by: 'date' }), shelf.by === 'date'], ['名前順', arrange({ by: 'name' }), shelf.by === 'name']]],
  ['見せるもの', [['全部', arrange({ star: false }), !shelf.star], ['お気に入りだけ', arrange({ star: true }), shelf.star]]]);
$('find').oninput = () => sift();
const plain = s => s.normalize('NFKC').toLowerCase();
function sift() { // 名前と、お気に入りでしぼる
  const word = plain($('find').value.trim()), items = [...$('books').children].slice(1);
  for (const li of items) li.hidden = !plain(li.dataset.title).includes(word) || (shelf.star && !li.dataset.star);
  $('newBook').parentElement.hidden = !!word || shelf.star;
  $('empty').hidden = items.some(li => !li.hidden) || !(word || shelf.star);
  $('empty').textContent = word ? `「${$('find').value.trim()}」という名前のノートはありません` : 'お気に入りのノートはまだありません。ノートの右上の … から付けられます';
}
async function listBooks() {
  const books = (await tx('readonly', b => b.getAll())).sort((a, b) => (shelf.by === 'name' ? a.title.localeCompare(b.title, 'ja', { numeric: true }) : b.updated - a.updated));
  const save = (b, more) => tx('readwrite', s => { s.put({ ...b, ...more }); });
  $('sort').textContent = `${shelf.by === 'name' ? '名前順' : '新しい順'}${shelf.star ? '・お気に入り' : ''}`;
  $('books').replaceChildren($('newBook').parentElement, ...books.map(b => {
    const li = document.createElement('li');
    li.dataset.title = b.title; if (b.star) li.dataset.star = 1;
    const card = button(li, '<canvas></canvas><strong></strong><small></small>', '', () => guard(() => openBook(b)));
    card.className = 'open';
    card.firstChild.style.setProperty('--cover', b.color ?? '');
    card.querySelector('strong').textContent = b.title;
    if (b.star) card.querySelector('strong').insertAdjacentHTML('afterbegin', '<span class="star" role="img" aria-label="お気に入り">★ </span>');
    card.querySelector('small').textContent = `${new Date(b.updated).toLocaleDateString('ja-JP', { month: 'numeric', day: 'numeric' })} · ${b.pages.length}ページ · ${fmt(b.tokens)} tokens`;
    thumb(card.querySelector('canvas'), b.pages[0]);
    const act = fn => shut(() => guard(async () => { await fn(); await listBooks(); }));
    const more = button(li, '<svg><use href="#i-more"/></svg>', `${b.title}の操作`, () => menu(more, [
      ['名前を変更', act(async () => { const title = prompt('ノートの名前', b.title)?.trim(); if (title) await save(b, { title }); })],
      [b.star ? 'お気に入りから外す' : 'お気に入りに入れる', act(() => save(b, { star: !b.star }))],
      ['複製', act(async () => { // 絵は同じものを指すだけ
        const pages = [], marks = [];
        for (const id of b.pages) {
          const p = { ...await tx('readonly', (_, s) => s.get(id)), id: newId() };
          await tx('readwrite', (_, s) => { s.put(p); });
          pages.push(p.id); if (b.marks?.includes(id)) marks.push(p.id);
        }
        await save(b, { id: newId(), title: `${b.title} のコピー`, updated: Date.now(), pages, marks, last: pages[0] });
      })],
      ['PDFで書き出す', shut(() => guard(() => exportPdf(b)))],
      ['削除', act(async () => {
        if (!confirm(`「${b.title}」の${b.pages.length}ページをすべて削除します。元に戻せません。`)) return;
        await tx('readwrite', (bs, s) => { bs.delete(b.id); for (const id of b.pages) s.delete(id); });
        await clean();
      }), 'danger'],
    ], ['背表紙の色', Object.entries(COVERS).map(([name, c]) => [dot(24, c, name), act(() => save(b, { color: c })), (b.color ?? COVERS.紺) === c])]));
    more.className = 'ops';
    return li;
  }));
  sift();
}

// ---------- バックアップ ----------
const base64 = buf => { const b = new Uint8Array(buf); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };
$('export').onclick = () => guard(async () => {
  const books = await tx('readonly', b => b.getAll()), round = v => Math.round(v * 1000) / 1000;
  const parts = [JSON.stringify({ app: 'token-note', usage, squad: fx.squad(), depot: grow.depot, books }).slice(0, -1)]; // 絵が多くても1本の長い文字列にしないよう、少しずつ足す
  for (const [name, at, form] of [['pages', 1, p => ({ ...p, strokes: p.strokes.map(s => ({ ...s, pts: Array.from(s.pts, round) })) })], ['images', 2, i => ({ id: i.id, data: base64(i.buf) })]]) {
    parts.push(`,"${name}":[`);
    for (const [n, id] of (await tx('readonly', (...s) => s[at].getAllKeys())).entries()) parts.push(n ? ',' : '', JSON.stringify(form(await tx('readonly', (...s) => s[at].get(id)))));
    parts.push(']');
  }
  parts.push('}');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(parts, { type: 'application/json' }));
  a.download = `token-note-${dayKey(Date.now())}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  toast(`${books.length}冊のバックアップを作りました`);
});
$('import').onclick = () => $('file').click();
$('file').onchange = () => guard(async () => {
  const f = $('file').files[0];
  $('file').value = '';
  if (!f) return;
  let d, team, depot;
  try { const t = await f.text(); d = parseBackup(t); ({ squad: team, depot } = JSON.parse(t)); } catch (e) { console.error(e); return toast('このファイルは復元できません。バックアップのJSONを選んでください'); }
  if (!confirm(`${d.books.length}冊を復元します。同じノートがこの端末にあれば、バックアップの内容で上書きします。`)) return;
  await tx('readwrite', (b, s, i) => { d.images.forEach(x => i.put(x)); d.pages.forEach(p => s.put(p)); d.books.forEach(x => b.put(x)); });
  if (d.usage.total > usage.total) { usage = d.usage; shown = usage.total; if (team) fx.setSquad(team); grow.load(depot, fx.squad().times); saveUsage(); if (grow.depot.op) enter(); }
  await listBooks();
  paint();
  toast('復元しました');
});

// ---------- 使用量の表示 ----------
// ノートを開いている間は、体力の数字を下の段にまとめて出す（#limits）
for (const [k, name] of [['week', '週'], ['five', '5時間']]) $('limits').insertAdjacentHTML('beforeend', `<b>${name}</b><i id="${k}Pct"></i><small id="${k}Left"></small>`);
const pct = () => ({ five: usage.five.used / usage.max.five * 100, week: usage.week.used / usage.max.week * 100 });
const left = ms => {
  const m = Math.ceil(ms / 60000), h = Math.floor(m / 60), d = Math.floor(h / 24);
  return d ? `${d}日${h % 24}時間` : h ? `${h}時間${m % 60}分` : `${m}分`;
};
const newRun = () => ({ start: 0, last: 0, tokens: 0, strokes: 0, shown: 0, wrote: 0 }); // wrote = 前の技から書いた量、struck = 前の技が当たった時刻
let run = newRun();
try { // 別のアプリを見ている間に iPad がこのアプリを閉じても、猶予が残っていればコンボを続ける
  const c = JSON.parse(localStorage.combo);
  if (c.run.start) thaw(c.board);
  if (c.run.start && Date.now() - c.run.last < life(board, fx.members()) * 1000) { run = { ...run, ...c.run }; combo.reset(run.tokens); } else reset();
} catch { reset(); }
let shown = usage.total, beatTimer = 0;
const drawHud = () => fx.hud(run.start ? run : null, ready, pct().five, meter(), chips());
const POT_SHORT = { atk: '威力', boss: 'ボス', spd: '速度', echo: '追撃', dp: '大技', pile: '重ね', grace: '猶予', lmd: '龍門幣', exp: '経験値', loot: '報酬', weak: '弱点', hold: '時間' };
const chips = () => {
  const now = Date.now(), list = status(board, fx.members(), run.start && !cur ? (now - run.last) / 1000 : 0), actP = grow.activeElixirs(now);
  if (actP.length) {
    const maxEnd = Math.max(...actP.map(x => x.end)), val = actP.length === 1 ? `${POT_SHORT[actP[0].key] ?? ''}${grow.formatElixir(actP[0]).replace(/（.*）/, '')}` : `${actP.length}種発動`;
    list.unshift(['薬', val, left(maxEnd - now)]);
  }
  return list;
};
const wrote = () => usage.total - (usage.byPen.skill || 0); // 大技のゲージは書いた分だけでためる。技のダメージで次の技がたまると、切れ目がなくなる
const meter = () => (wrote() + usage.dp) / usage.rate; // ゲージ = 書いた分 + 先鋒などの効果

function burst(tokens, was) {
  const now = Date.now();
  if (run.start) { resume(board, fx.members(), (now - run.last) / 1000); grow.tempo((now - run.last) / 1000, tokens); } // 考えている時間も入れて、いつもの速さを測る
  run.last = now;
  run.start ||= now;
  run.tokens += tokens;
  gauge(was);
  beatTimer ||= setInterval(beat, 66); // 数字は毎秒15回で十分。毎フレーム書き換えると線がかくつく
}
function gauge(was) { // ゲージが満ちたら、次にペンが止まったときに大技を出す
  if (Math.floor(meter() / fx.CHARGE) > Math.floor(was / fx.CHARGE)) {
    if (!ready) whenIdle(() => { const ms = showFx('skill'), k = fx.casting(); if (ms) setTimeout(strike, ms, 'grand', k); return ms && 2200; });
    ready = true;
  }
}
function beat() {
  const ease = (from, to) => (to - from < 1 ? to : from + (to - from) * 0.4);
  shown = ease(shown, usage.total);
  run.shown = ease(run.shown, run.tokens);
  paint();
  if (!cur && Date.now() - run.last > 2500 && shown === usage.total) { clearInterval(beatTimer); beatTimer = 0; }
}
const text = (el, s) => { if (el.textContent !== s) el.textContent = s; };

// 作戦のボス。上のバーの1本目に、名前・残り時間・体力を出す
const part = (k, box) => ({ k, box, hp: null, at: 0, timer: 0, lit: -1e9, fade: 1, glow: 0, ...Object.fromEntries(['Note', 'Hp', 'Life', 'Lost', 'Edge'].map(n => [n, box.querySelector(`.boss${n}`)])) });
const foe = Object.assign(part('raid', $('raid')), { end: '', gone: 0 }); // end = 'win' か 'lose'、gone = その時刻
function enter() { // ボスが現れる
  const o = grow.depot.op, r = grow.RAIDS[o.id];
  Object.assign(foe, { id: o.id, end: '', gone: 0, hp: null, form: 0 });
  foe.box.className = ''; foe.box.hidden = false; $('bar').classList.add('fight');
  $('raidMark').innerHTML = emblem(r); text($('raidName'), r.boss);
  text($('raidWeak'), r.weak ? `弱点 ${r.weak}` : '');
  foe.Life.style.transform = foe.Lost.style.transform = foe.Edge.style.transform = 'translateX(-100%)';
  if (!still.matches) foe.box.animate([{ opacity: 0, transform: 'translateX(24px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.9,.3,1)' });
}
function attack(n) {
  const o = grow.depot.op, now = Date.now();
  if (!o || now >= o.end) return;
  const end = grow.hurt(n * grow.elixir('boss', now).scale);
  if (end === 'phase') whenIdle(() => { toast(`${grow.RAIDS[o.id].boss} 第二形態`); return 1200; });
  if (end === 'win') over(grow.win(fx.members(), now));
}
function over(won, quit) { // 倒した（won = 結果）、時間切れ、または撤退（quit）
  Object.assign(foe, { end: won ? 'win' : 'lose', gone: Date.now() });
  foe.box.classList.add(foe.end);
  text(foe.Note, won ? '撃破' : quit ? '撤退' : '時間切れ'); text(foe.Hp, won ? '作戦完了' : '作戦失敗');
  scatter(!!won);
  saveUsage();
  if (!won) return soon(() => { toast(quit ? '撤退しました' : `時間切れです。${$('raidName').textContent} は去りました。素材はもらえません`); return 2500; });
  const { raid: r, sec, first, got } = won, time = `${Math.floor(sec / 60)}分${sec % 60}秒`;
  soon(() => (fx.announce({ title: '作戦完了', sub: 'MISSION ACCOMPLISHED', tag: `${r.id}　${r.name}`, talk: `${r.boss} を ${time} で撃破${grow.depot.clears[r.id]?.[1] === sec && !first ? '　最短記録' : ''}`, icon: FOE[r.kind], pal: ['#3a1a06', '#d9731a', '#ffd98a'], top: true }, bandSpot()) ? 2100 : 1));
  soon(() => loot(first ? `${r.id} 初回の報酬つき` : `${r.id} の報酬`, got));
}
// 体力バーが消えるとき。倒した = 光って砕け散る。時間切れ = 残った体力が灰になり、右へ流れて消える
function scatter(won) {
  if (still.matches) return;
  const track = foe.box.querySelector('.bossTrack'), w = track.offsetWidth, n = 26, part = won ? 1 : foe.hp ?? 1;
  foe.Life.style.transform = foe.Lost.style.transform = 'translateX(-100%)';
  for (let i = 0; i < n * part; i++) {
    const s = document.createElement('i'), k = (i + 0.5) / n, r = Math.random;
    s.className = 'shard'; s.style.left = `${i / n * 100}%`; s.style.width = `${100 / n + 0.2}%`;
    foe.box.querySelector('.bossWreck').append(s);
    s.animate(won
      ? [{ background: '#fff', transform: 'none', opacity: 1 }, { background: '#fff', transform: 'scaleY(2.2)', opacity: 1, offset: 0.14 }, { background: '#ffb52e', transform: `translate(${(k - 0.5) * w * 0.5 + (r() - 0.5) * 80}px,${(r() - 0.4) * 44}px) rotate(${(r() - 0.5) * 500}deg) scale(.3)`, opacity: 0 }]
      : [{ background: '#c4001c', transform: 'none', opacity: 1 }, { background: '#8d8f96', transform: 'none', opacity: 1, offset: 0.35 }, { background: '#8d8f96', transform: `translate(${60 + r() * 120}px,${-4 - r() * 14}px) scale(.2,.6)`, opacity: 0 }],
    { duration: won ? 900 : 1300, delay: won ? Math.abs(k - 0.5) * 160 : i * 22, easing: 'cubic-bezier(.3,.1,.6,1)', fill: 'both' }).onfinish = () => s.remove();
  }
}
function fight(now) {
  const o = grow.depot.op;
  if (o && now >= o.end) { grow.depot.op = null; over(null, !o.end); }
  if (!grow.depot.op) { // 片づける。紙の位置が動くので、書いている間は待つ
    if (!foe.gone || now - foe.gone < 1900) return;
    if (foe.end === 'win' && grow.depot.again) { grow.start(foe.id, fx.members(), now); enter(); saveUsage(); }
    else if (!cur && now - run.last > 900) { foe.gone = 0; foe.box.hidden = true; $('bar').classList.remove('fight'); }
    return;
  }
  const { phases } = grow.RAIDS[o.id], step = o.max / phases, form = Math.ceil(o.hp / step), next = (o.hp - step * (form - 1)) / step, sec = Math.ceil((o.end - now) / 1000);
  text(foe.Note, `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`);
  foe.box.classList.toggle('hurry', sec <= 60);
  if (cur && next < foe.hp && form === foe.form && now - foe.at < 400) return;
  foe.form = form;
  foe.box.classList.toggle('rage', form < phases); // 次の形態は、バーの色が変わる
  text(foe.Hp, `${phases > 1 ? `${'◆'.repeat(form)}${'◇'.repeat(phases - form)} ` : ''}${fmt(o.hp)}`);
  sink(foe, next, now);
}

// 週と5時間の制限をボスの体力として見せる。赤は一撃ごと（1画、長い線は0.4秒ごと）に減らす。白い残りは、0.5秒当たらなくなったら縮める
const bars = Object.keys(WINDOWS).map(k => part(k, $(k)));
function boss(b, now) {
  const { used } = usage[b.k], max = usage.max[b.k], next = Math.max(0, 1 - used / max);
  text(b.Note, usage[b.k].start ? `${left(usage[b.k].start + WINDOWS[b.k] - now)}後に回復` : '未使用');
  text($(`${b.k}Left`), usage[b.k].start ? left(usage[b.k].start + WINDOWS[b.k] - now) : '未使用');
  if (cur && next < b.hp && now - b.at < 400) return;
  text($(`${b.k}Pct`), next ? `${Math.ceil(next * 100)}%` : `+${fmt(used - max)}`); $(`${b.k}Pct`).classList.toggle('down', !next);
  text(b.Hp, next ? `残り ${fmt(max - used)} / ${fmt(max)}` : `上限に到達 +${fmt(used - max)}`);
  sink(b, next, now);
}
function sink(b, next, now) { // バーを next（0〜1）まで動かす
  const was = b.hp;
  if (next === was) return;
  b.hp = next; b.at = now;
  const to = `translateX(${(next - 1) * 100}%)`, drain = () => { b.Lost.style.transform = to; };
  if (was === null) b.box.offsetWidth; // 起動時は空から満ちる。初めて動く瞬間はGPUの準備で止まるので、書く前にここで済ませる
  b.box.classList.toggle('heal', was === null || next > was);
  b.box.classList.toggle('down', !next);
  b.box.setAttribute('aria-valuenow', Math.round(next * 100));
  b.Life.style.transform = b.Edge.style.transform = to;
  clearTimeout(b.timer);
  if (was === null || next > was) drain(); else b.timer = setTimeout(drain, 500);
  if ((was === null || next < was) && !still.matches) { b.lit = performance.now(); b.fade = was === null ? 900 : 260; onFrame(glow); }
}
// 赤の端の光を消していく。CSS の動きにすると、速い画面では合成が毎秒120回走って電池を食うので、演出と同じコマで進める
function glow(at) {
  let on = false;
  for (const b of [...bars, foe]) {
    const left = Math.max(0, Math.min(1, 1 - (at - b.lit) / b.fade));
    if (b.glow !== left) b.Edge.style.opacity = b.glow = left;
    on ||= left > 0;
  }
  if (on) onFrame(glow);
}
// コンボの数字の置き場所。右端と上端で持つ（桁は左へ増える）
let spot = null, spotAt = 0;
function settle(box, now) {
  // 数字そのものは字に重ねない。上の赤いダメージは一瞬なので、ほかに空きがなければ字の後ろに出してよい
  const top = combo.above(), body = (x, y, w, h) => fx.cover(x, y + top, w, h - top) || beside(x, y + top, w, h - top), crowd = (...r) => { const b = body(...r); return b ? 0.2 + b : fx.cover(...r) * 0.05; };
  const w = Math.max(combo.width(), 180) + 30, h = combo.height(), at = [(spot?.[0] ?? W) - w, spot?.[1] ?? 0], pen = fx.nib();
  if (box.hidden || now - spotAt > 1200) {
    const [x, y] = seat(crowd, W, H, w, h, at, pen);
    if (!spot || x !== at[0] || y !== at[1]) { spot = [x + w, y]; spotAt = now; box.style.transform = `translate(${x + w - W}px,${y}px)`; at[0] = x; at[1] = y; }
  }
  const near = writing() && pen.x > at[0] - 60 && pen.x < at[0] + w + 60 && pen.y > at[1] - 60 && pen.y < at[1] + h + 60;
  box.style.opacity = near || body(...at, w, h) ? 0.3 : 1; // どこも空いていなければ、重ねて薄くする
}
function paint() {
  const now = Date.now(), team = fx.members(), all = life(board, team), rest = writing() ? 1 : 1 - (now - run.last) / 1000 / all;
  if (run.start && rest <= 0) { toast(`コンボ終了　総ダメージ ${fmt(run.tokens)}`); run = newRun(); reset(); combo.reset(); }
  const box = $('combo');
  if (!run.start || fx.current() === 'off') box.hidden = true;
  else if (W) {
    settle(box, now);
    box.hidden = false;
    combo.show(run.tokens, rest, fx.tint(), now, 1 - grace(board, team) / all);
    const say = `総ダメージ ${fmt(run.tokens)}`; if (box.getAttribute('aria-label') !== say) box.setAttribute('aria-label', say);
  }
  text($('totalNum'), fmt(shown));
  drawHud();
  for (const b of bars) boss(b, now);
  fight(now);
}
setInterval(() => { roll(usage, Date.now()); if (!beatTimer) paint(); }, 1000);

function fillStats() {
  let recent = 0;
  for (let i = 0; i < 7; i++) recent += usage.days[dayKey(Date.now() - i * 86400e3)] || 0;
  const rows = [
    ['総インク消費量', `${fmt(usage.total)}`, 'big'],
    ['書いた線の長さ', usage.mm >= 1e6 ? `${(usage.mm / 1e6).toFixed(2)} km` : `${(usage.mm / 1000).toFixed(1)} m`],
    ['追加使用量', fmt(usage.extra)], null,
    ['今日', fmt(usage.days[dayKey(Date.now())] || 0)], ['直近7日', fmt(recent)],
    ...(page ? [['このページ', fmt(page.tokens)], ['このノート', fmt(book.tokens)]] : []), null,
    ...Object.entries(PENS).map(([k, p]) => [`${p.name} ×${p.mult}`, fmt(usage.byPen[k] || 0)]),
    ['技のダメージ', fmt(usage.byPen.skill || 0)], null,
    ...[['five', '5時間'], ['week', '週']].map(([k, n]) => { const l = grow.LADDER[k], i = usage[k].got ?? 0; return [`次の素材（${n}）`, i < l.length ? `あと ${fmt(Math.max(0, usage.max[k] * (i + 1) / l.length - usage[k].used))} で ${grow.RANKS[l[i]]}${i === l.length - 1 ? `＋${k === 'week' ? '聖薬' : '霊薬'}` : ''}` : `達成済み（+${fmt(usage.max[k])}ごとに${k === 'week' ? '聖薬' : '霊薬'}）`]; }),
    ...(grow.activeElixirs().length ? [null, ...grow.activeElixirs().map(e => [`薬　${e.label}${e.n > 1 ? ` ×${e.n}` : ''}`, `${grow.formatElixir(e)}　残り${left(e.end - Date.now())}`])] : []),
    ...(fx.current() === 'ops' && chips().some(x => x[0] !== '薬') ? [null, ...chips().filter(x => x[0] !== '薬').map(([k, v, n]) => [`${k}　${MARKS[k]}`, [v, n && `残り${n}${k === '追' ? '画' : '回'}`].filter(Boolean).join('　')])] : []), // 上のバーの印の意味
  ];
  $('stats').querySelector('dl').replaceChildren(...rows.flatMap(r => {
    if (!r) return [document.createElement('hr')];
    const dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = r[0]; dd.textContent = r[1]; dd.className = r[2] || '';
    return [dt, dd];
  }));
  $('maxFive').value = usage.max.five;
  $('maxWeek').value = usage.max.week;
  $('rate').value = usage.rate; sayRate();
  $('fxTheme').value = fx.current();
  $('fxSoft').value = soft;
}
$('usage').onclick = () => { fillStats(); $('stats').showModal(); };
for (const [k, name] of Object.entries(fx.THEMES)) $('fxTheme').add(new Option(name, k));
$('fxTheme').onchange = () => { fx.choose($('fxTheme').value); paint(); };
let soft = Math.min(100, Math.max(0, Number(localStorage.vivid ?? 60) || 0)); // 書いている間の演出の濃さ（%）
const setSoft = v => { soft = v; fx.setPower(v); };
setSoft(soft);
$('fxSoft').oninput = e => { setSoft(Number(e.target.value)); localStorage.vivid = soft; };
const sayRate = () => { $('rateNow').textContent = `×${usage.rate}`; };
$('rate').oninput = e => { // ゲージと、いつもの速さの見積もりは、新しい倍率に合わせ直す
  const v = Number(e.target.value), k = v / usage.rate;
  usage.rate = v; grow.depot.pace[1] *= k; run.wrote *= k; usage.dp = wrote() * (k - 1) + usage.dp * k;
  sayRate(); saveUsage();
};
const shutUp = () => { saveUsage(); paint(); };
wire(() => { enter(); shutUp(); }, shutUp);
for (const [id, open] of [['squadBtn', () => openSquad(shutUp)], ['staffBtn', () => openStaff()], ['opsBtn', () => openRaids()]]) $(id).onclick = () => { finish(lassoing()); open(); };
fx.whenFull(op => whenIdle(() => { toast(`${grow.named(op)} が LV の上限に届きました。人事から昇進できます`); return 1500; }));
// もらったものを見せる。触れると消える
let lootTimer = 0;
function loot(title, list) {
  const sum = new Map();
  for (const [id, n] of list) sum.set(+id, (sum.get(+id) ?? 0) + n);
  const box = $('loot'), b = document.createElement('b');
  b.textContent = title;
  box.replaceChildren(b, ...[...sum].map(([id, n]) => tile(id, `×${fmt(n)}`)));
  box.hidden = false;
  if (!still.matches) [...box.children].forEach((x, i) => x.animate([{ opacity: 0, transform: 'translateY(14px) scale(.8)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: i * 70, fill: 'backwards', easing: 'cubic-bezier(.2,1.3,.4,1)' }));
  clearTimeout(lootTimer);
  lootTimer = setTimeout(() => { box.hidden = true; }, 3800);
  return 3800;
}
$('fxTry').onclick = () => { $('stats').close(); showFx('skill') || toast(fx.current() === 'off' ? '演出は「なし」になっています' : '編成に隊員がいません'); drawHud(); };
$('closeStats').onclick = () => $('stats').close();
$('openPotions').onclick = () => { $('stats').close(); openStaff(shutUp, null, 'potion'); };
for (const [id, k] of [['maxFive', 'five'], ['maxWeek', 'week']]) $(id).onchange = e => {
  const v = Math.floor(Number(e.target.value));
  if (v >= 1) { usage.max[k] = v; saveUsage(); paint(); } else e.target.value = usage.max[k];
};
$('resetWindows').onclick = () => {
  for (const k in WINDOWS) usage[k] = { start: 0, used: 0, got: 0, brew: 0 };
  saveUsage(); paint();
  toast('5時間と週の制限をリセットしました');
};

roll(usage, Date.now());
if (grow.depot.op) enter();
syncTools();
paint();
navigator.storage?.persist?.();
// 端末に保存して通信なしで開く。PCで開発する間（localhost）は、直した分がすぐ出るよう使わない
if (!['localhost', '127.0.0.1'].includes(location.hostname)) addEventListener('load', () => navigator.serviceWorker?.register('sw.js').catch(e => console.error('端末への保存に失敗しました', e)));
// guard に入れない。入れると、一覧を読み終えるまでの1〜2秒に押した「作る」が無視される
await listBooks().catch(e => { console.error(e); toast('ノートを読み込めませんでした。アプリを開き直してください'); });

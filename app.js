import { PAGE_W, PAGE_H, PENS, PAPERS, WINDOWS, widthOf, newUsage, dayKey, roll, spend, drain, damage, hits, cut, shape, straighten, scribbled, seat, parseBackup, onBeat } from './core.js';
import { drawStroke, drawPage, under, box, isUnder } from './ink.js';
import { tx, newId, pictures, imagesOf, sweep, jpeg } from './store.js';
import { lasso } from './lasso.js';
import { openPages, thumb } from './pages.js';
import { readPdf, writePdf } from './pdfio.js';
import * as fx from './fx.js';
import * as combo from './combo.js';
import { EFFECTS, MARKS, board, reset, act, stroke, grace, life, resume, status, describe, freeze, thaw } from './effects.js';
import { openSquad } from './squad.js';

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
try { usage = { ...usage, ...JSON.parse(localStorage.usage) }; } catch {}
const saveUsage = () => { try { localStorage.usage = JSON.stringify(usage); } catch { toast('使用量を保存できませんでした'); } };

let book = null, page = null, dirty = null, dirtyAt = 0, saveTimer;
function changed() { // 書く合間に保存が割り込むとかくつくので手が止まるのを待つ。ただし5秒は超えない
  if (!dirty) dirtyAt = Date.now();
  dirty = page;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, Math.max(0, Math.min(800, dirtyAt + 5000 - Date.now())));
}
async function flush() {
  clearTimeout(saveTimer);
  if (!dirty) return true;
  const p = dirty;
  dirty = null;
  book.updated = Date.now();
  try {
    await tx('readwrite', (b, s) => { s.put(p); b.put(book); });
    return true;
  } catch {
    dirty ??= p;
    toast('ノートを保存できませんでした。もう一度試します');
    saveTimer = setTimeout(flush, 3000);
    return false;
  }
}
const leave = () => { finish(lassoing()); saveUsage(); try { localStorage.combo = JSON.stringify({ run, board: freeze() }); } catch {} fx.saveSquad(); flush(); };
document.addEventListener('visibilitychange', () => document.hidden && leave());
addEventListener('pagehide', leave);

// ---------- 描画 ----------
// 下から 紙 → 演出（fx.js）→ 書いた線 → 書きかけの先端。演出は必ず線の後ろになる
const sheet = $('paper'), ink = $('ink'), tail = $('tail'), stage = $('stage');
const pctx = sheet.getContext('2d', { alpha: false });
const ictx = ink.getContext('2d');
const tctx = tail.getContext('2d');
const base = document.createElement('canvas'); // 指で動かす間だけ使う、線だけのページ画像
const BASE = 2;
base.width = PAGE_W * BASE;
base.height = PAGE_H * BASE;
const bctx = base.getContext('2d');
let baseStale = true;
let W = 0, H = 0, dpr = 1, rect;
const view = { s: 1, x: 0, y: 0 };

const touching = (a, b) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];
let pics = new Map(); // 開いているページの写真とPDFの絵
let hidden = null;    // 投げ縄で動かしている間、紙から外して見せる線

const screen = () => ({ s: dpr * view.s, x: dpr * view.x, y: dpr * view.y });
const place = (c, m) => c.setTransform(m.s, 0, 0, m.s, m.x, m.y);

// areas（ページ座標の四角）の中だけ、線を消して描き直す
function redraw(c, m, areas) {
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
  for (const s of page.strokes) if (!isUnder(s) && !hidden?.has(s) && cells.some(b => touching(box(s), b))) drawStroke(c, s);
  c.restore();
}
function patch(areas) {
  redraw(ictx, screen(), areas);
  if (!baseStale) redraw(bctx, { s: BASE, x: 0, y: 0 }, areas);
}
function drawSheet() { // 紙と、線の下に敷くもの
  pctx.setTransform(1, 0, 0, 1, 0, 0);
  pctx.fillStyle = '#dfe3ea';
  pctx.fillRect(0, 0, sheet.width, sheet.height);
  place(pctx, screen());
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
  stage.classList.toggle('print', any);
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
  if (moving && baseStale) {
    redraw(bctx, { s: BASE, x: 0, y: 0 }, [[0, 0, PAGE_W, PAGE_H]]);
    baseStale = false;
  }
  const m = screen();
  fx.look(view);
  drawSheet();
  place(tctx, m);
  band.place();
  if (moving) {
    ictx.setTransform(1, 0, 0, 1, 0, 0);
    ictx.clearRect(0, 0, ink.width, ink.height);
    place(ictx, m);
    ictx.drawImage(base, 0, 0, PAGE_W, PAGE_H);
  } else {
    place(ictx, m);
    redraw(ictx, m, [[-m.x / m.s, -m.y / m.s, (ink.width - m.x) / m.s, (ink.height - m.y) / m.s]]); // 見えている所だけ
  }
}
let queued = 0;
const renderSoon = moving => { cancelAnimationFrame(queued); queued = requestAnimationFrame(() => render(moving)); };

function clampView() {
  const w = PAGE_W * view.s, h = PAGE_H * view.s;
  view.x = w <= W ? (W - w) / 2 : Math.min(0, Math.max(W - w, view.x));
  view.y = h <= H ? (H - h) / 2 : Math.min(0, Math.max(H - h, view.y));
}
const wholePage = () => Math.min(W / PAGE_W, H / PAGE_H);
function fit() { // 縦向きはページ全体、横向きは幅いっぱい
  view.s = W > H ? W / PAGE_W : wholePage();
  view.x = view.y = 0;
  clampView();
}
let resizeLater = false;
function resized() {
  if (cur) { resizeLater = true; return; } // 書きかけの線を切らない。書き終わりに finish から呼ぶ
  resizeLater = false;
  rect = stage.getBoundingClientRect();
  if (!rect.width) return;
  const turned = rect.width !== W;
  W = rect.width; H = rect.height; dpr = devicePixelRatio || 1;
  fx.size(W, H); combo.size(W);
  for (const c of [sheet, ink, tail]) {
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
    c.style.width = `${W}px`; c.style.height = `${H}px`; // 待たせている間に絵が伸び縮みしないよう固定
  }
  if (turned) fit(); else clampView(); // アドレスバーの出入りなど、高さだけの変化では拡大を保つ
  render();
}
new ResizeObserver(resized).observe(stage);

// ---------- 道具 ----------
const INKS = { 黒: '#15181f', 青: '#1f4fd8', 赤: '#d3302a', 緑: '#13804f', 紫: '#7a35c9', 橙: '#c4590a', 桃: '#d0257f', 灰: '#69728a' };
const PALETTE = { marker: { 黄: '#fff27a', 緑: '#b9f3a4', 桃: '#ffbcd8', 水: '#aee6ff' }, tape: { 橙: '#f2a65a', 緑: '#7cc29a', 桃: '#ee92b0', 青: '#86aee8' } };
const colorsOf = k => Object.entries(PALETTE[k] ?? INKS);
const SIZES = [['細', 0.6], ['中', 1], ['太', 1.6]], RUB = [['小', 5], ['中', 9], ['大', 20]];
let mode = 'pen'; // pen = 書く、eraser = 消しゴム、lasso = 投げ縄
let tools = { pen: 'ball', set: {}, rub: 9, part: false }; // set = 道具ごとの色と太さ
try { const t = JSON.parse(localStorage.tools); if (PENS[t.pen]) tools = { ...tools, ...t }; } catch {}
const kit = (k = tools.pen) => tools.set[k] ??= { color: colorsOf(k)[0][1], w: 1 };
const keep = () => { try { localStorage.tools = JSON.stringify(tools); } catch {} };
let finger = localStorage.finger === '1';
let undo = [], redo = [];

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
function use(m) { mode = m; if (m !== 'lasso') band.clear(); keep(); syncTools(); }
let colorsFor = '', colorButtons = [];
function syncTools() {
  const { color, w } = kit(), rub = mode === 'eraser';
  for (const [k, b] of penButtons) { b.setAttribute('aria-pressed', mode === 'pen' && k === tools.pen); b.style.setProperty('--pen', kit(k).color); }
  if (colorsFor !== tools.pen) {
    colorsFor = tools.pen; $('colors').replaceChildren();
    colorButtons = colorsOf(tools.pen).slice(0, 4).map(([n, c]) => {
      const b = button($('colors'), `<i style="background:${c}"></i>`, n, () => { kit().color = c; use('pen'); });
      b.className = 'color';
      return [c, b];
    });
  }
  for (const [c, b] of colorButtons) b.setAttribute('aria-pressed', c === color);
  $('eraser').setAttribute('aria-pressed', rub);
  $('lasso').setAttribute('aria-pressed', mode === 'lasso');
  $('size').replaceChildren(rub ? dot(tools.rub + 6, '#8b95a8') : bar(tools.pen, w, color));
  $('size').disabled = mode === 'lasso';
  tail.classList.toggle('marker', mode === 'pen' && tools.pen === 'marker');
  $('finger').checked = finger;
  $('undo').disabled = !undo.length;
  $('redo').disabled = !redo.length;
  if (!book || !page) return;
  const i = book.pages.indexOf(page.id), end = i === book.pages.length - 1;
  $('pageNo').textContent = `${i + 1}/${book.pages.length}`;
  $('prev').disabled = i === 0;
  $('next').querySelector('use').setAttribute('href', end ? '#i-plus' : '#i-right');
  $('next').setAttribute('aria-label', end ? 'ページを追加' : '次のページ');
}
$('eraser').onclick = () => (mode === 'eraser' ? toolMenu($('eraser')) : use('eraser'));
$('lasso').onclick = () => {
  use(mode === 'lasso' ? 'pen' : 'lasso');
  if (mode === 'lasso' && !localStorage.lassoTip) { localStorage.lassoTip = 1; toast('囲んで選びます。写真は押すだけで選べます'); }
};
$('size').onclick = () => toolMenu($('size'));
$('finger').onchange = e => { finger = e.target.checked; localStorage.finger = finger ? '1' : '0'; };

// ---------- 小さなメニュー ----------
// list = [[名前か印, 押したとき, 'danger' か 選択中か]]、groups = [見出し, 同じ形の一覧]。外側を押すと閉じる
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
    items.forEach(item(row));
  }
  if (!pop.open) pop.showModal();
  const a = at.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
  pop.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, (a.left + a.right - w) / 2))}px`;
  pop.style.top = `${a.bottom + 8 + h < innerHeight ? a.bottom + 8 : Math.max(8, a.top - h - 8)}px`;
}
for (const id of ['pop', 'pagesDlg', 'newDlg']) $(id).addEventListener('click', e => { if (e.target === $(id)) $(id).close(); });
const dot = (size, color, name = '', w = size) => { const i = document.createElement('i'); i.style.cssText = `width:${w}px;height:${size}px;background:${color}`; i.title = name; return i; };
const bar = (pen, w, color, name) => dot((PALETTE[pen] ? [8, 14, 22] : [2, 4, 8])[SIZES.findIndex(s => s[1] === w)], color, name, 26); // 太さは短い線で見せる。丸だと色と紛れる
function toolMenu(at) {
  const set = f => () => { f(); use(mode); toolMenu(at); };
  if (mode === 'eraser') return menu(at, [],
    ['大きさ', RUB.map(([n, r]) => [dot(r + 6, '#8b95a8', n), set(() => { tools.rub = r; }), tools.rub === r])],
    ['消し方', [['線ごと', set(() => { tools.part = false; }), !tools.part], ['なぞった所だけ', set(() => { tools.part = true; }), tools.part]]]);
  const k = tools.pen, now = kit(), tapes = page.strokes.filter(s => s.pen === 'tape');
  const all = open => () => { $('pop').close(); tapes.forEach(s => { s.open = open; }); patch(tapes.map(box)); changed(); };
  menu(at, [],
    ['太さ', SIZES.map(([n, w]) => [bar(k, w, now.color, n), set(() => { now.w = w; }), now.w === w])],
    ['色', colorsOf(k).map(([n, c]) => [dot(24, c, n), set(() => { now.color = c; }), now.color === c])],
    [k === 'tape' ? '答えの上に引いて隠します。触れるとめくれます' : '書いたまま少し止めると、直線・丸・三角・四角に直ります', []],
    ...(k === 'tape' && tapes.length ? [['このページのテープ', [['全部隠す', all(false)], ['全部めくる', all(true)]]]] : []));
}

// 線は書き換えないので、配列の浅いコピーだけで履歴になる
function remember() { undo.push(page.strokes.slice()); if (undo.length > 100) undo.shift(); redo = []; }
function step(from, to) {
  if (!from.length || cur) return;
  band.clear();
  to.push(page.strokes);
  swap(from.pop());
  changed(); syncTools();
}
$('undo').onclick = () => step(undo, redo);
$('redo').onclick = () => step(redo, undo);
addEventListener('keydown', e => {
  if (!page || document.querySelector('dialog[open]') || !(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z') return;
  e.preventDefault();
  e.shiftKey ? step(redo, undo) : step(undo, redo);
});

// ---------- 書く ----------
// 書いている間は、線の手前に何も出さない。文字の表示はためておき、ペンが止まったら出す
let waiting = [], idleTimer, lastY = 0;
const whenIdle = fn => waiting.push(fn);
function penRest() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => { fx.rest(); ready = false; waiting.splice(0).forEach(f => f()); drawHud(); }, 700);
}
let ready = false; // 大きな演出がたまっている
const showFx = (kind, name, k) => fx.play(kind, { name, total: usage.total, reset: k && new Date(usage[k].start + WINDOWS[k]).toLocaleString('ja-JP', k === 'week' ? { month: 'numeric', day: 'numeric', hour: 'numeric' } : { hour: 'numeric', minute: '2-digit' }) }, bandLow());
// 大技の帯は、上（380〜540あたり）か下の端に出る。書いた所の反対側に。ただし、ダメージの出る数字は隠さない
function bandLow() {
  if (!spot || !run.start) return lastY < innerHeight * 0.55;
  const y = rect.top + spot[1] + combo.height() * 0.65; // 数字の真ん中
  return y < innerHeight - 250 && (lastY < innerHeight * 0.55 || y > 300);
}

let cur = null;        // 書いている途中の線（kind: 'ink'）、または消しゴム（'erase'）、投げ縄（'loop' 'drag'）の動き
const writing = () => cur?.kind === 'ink';
const lassoing = () => cur?.kind === 'loop' || cur?.kind === 'drag';
let lastPen = -1e9;    // 最後にペンが触れた時刻
const touches = new Map();
let gesture = null;

const local = e => [e.clientX - rect.left, e.clientY - rect.top];
const toPage = e => { const [x, y] = local(e); return [(x - view.x) / view.s, (y - view.y) / view.s]; };
const pressure = e => (e.pointerType === 'pen' ? e.pressure : 0.5);
const samples = e => { const c = e.getCoalescedEvents?.(); return c?.length ? c : [e]; };

let tailBox = null;
function clearTail() {
  if (tailBox) tctx.clearRect(...tailBox);
  tailBox = null;
}
function drawTail(e) { // 確定前の先端と予測点。見かけの遅れを減らす
  clearTail();
  const { pts, whole } = cur, n = pts.length, t = Array.from(whole ? pts : pts.slice(Math.max(0, n - 6))), from = whole ? 0 : t.length / 3 - 1;
  if (!cur.fixed && !cur.line) for (const q of e.getPredictedEvents?.() ?? []) t.push(...toPage(q), pts[n - 1]);
  drawStroke(tctx, { ...cur, pts: t }, from);
  const b = box({ ...cur, pts: t }), x = b[0] - 14, y = b[1] - 14;
  tailBox = [x, y, b[2] + 14 - x, b[3] + 14 - y];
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
    if (draw) { place(tctx, screen()); draw(tctx); }
  },
  need: async list => { for (const [id, img] of await pictures({ strokes: list.filter(s => !pics.has(s.img)) })) pics.set(id, img); },
});

function startStroke(e) {
  const [x, y] = toPage(e), base = { id: e.pointerId, touch: e.pointerType === 'touch', tokens: 0 };
  if (mode === 'lasso') { stage.setPointerCapture(e.pointerId); cur = { ...base, ...band.down(x, y) }; return; }
  if (x < 0 || y < 0 || x > PAGE_W || y > PAGE_H) return;
  stage.setPointerCapture(e.pointerId);
  if (mode === 'eraser') { cur = { ...base, kind: 'erase' }; return erase(e); }
  const pen = tools.pen, { color, w } = kit();
  // whole = 書き終わるまで先端の層にだけ描く、line = 始点と終点だけの直線、far = 始点からいちばん離れた長さ、still = 止まっているかを見る点
  cur = { ...base, kind: 'ink', pen, color, ...(w !== 1 && { w }), pts: [x, y, pressure(e)], whole: pen === 'marker' || pen === 'tape', line: pen === 'tape', far: 0, still: [x, y] };
  run.strokes++;
  fx.down(x, y);
  charge(1); // 点を打つだけでも少し減る
  drawTail(e);
}
function charge(units) {
  const c = consume(() => spend(usage, cur.pen, units, cur.pts.at(-1), Date.now(), cur.w));
  cur.tokens += c;
  run.wrote += c;
}
// 技が当たった。書いた分とは別に、トークンを減らす
function strike(kind, k) {
  if (!run.start) return;
  const base = damage(kind, run.wrote / (k ? board.pace : 1)), left = 1 - usage.five.used / usage.max.five; // 早く出た技は、書いた量が少なくても弱くならない
  const { hits, dp } = k ? act(board, k.op, k.skill, base, fx.members(), { left, grand: kind === 'grand' }) : { hits: [base], dp: 0 }, mine = run;
  if (kind !== 'grand') run.wrote = 0;
  hits.forEach((n, i) => setTimeout(() => { if (run === mine) land(n, kind, i); }, i * 70));
  if (k) fx.tell(k, describe(EFFECTS[k.op][k.skill - 1], true));
  const was = meter();
  usage.dp += dp / 100 * fx.CHARGE;
  gauge(was);
}
function land(n, kind, i) { // 連撃の1発ぶん
  const c = consume(() => drain(usage, 'skill', n, Date.now()));
  for (const b of bars) b.at = 0; // 次の一撃を待たずに体力へ出す
  saveUsage();
  combo.hit(c, kind, i > 0);
  if (i) return;
  if (kind === 'grand' && !still.matches) for (const b of bars) b.box.animate({ transform: ['none', 'translateX(-6px)', 'translateX(5px)', 'translateX(-3px)', 'none'] }, 260);
  if (waiting.length && !cur) setTimeout(() => { if (!cur) penRest(); }, 1500); // 技で上限に届いたら、続けて知らせる
}
const still = matchMedia('(prefers-reduced-motion:reduce)');
fx.hits(strike);
function consume(use) {
  const before = pct(), was = meter(), c = use();
  burst(c, was);
  const after = pct();
  for (const [k, name] of [['five', '5時間'], ['week', '週']]) {
    if (before[k] < 100 && after[k] >= 100) whenIdle(() => showFx('limit', name, k) || toast(`${name}制限に達しました。ここからは追加使用量です`));
    else if (before[k] < 90 && after[k] >= 90) whenIdle(() => toast(`${name}制限の90%を使いました`));
  }
  return c;
}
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
    const d = Math.hypot(x - p[n - 3], y - p[n - 2]);
    if (d * view.s < 0.7) continue; // 静止中の細かい震えは点にも消費にもしない
    p.push(x, y, p[n - 1] * 0.6 + pressure(s) * 0.4);
    fx.move(x, y);
    charge(d);
    if (!cur.whole) drawStroke(ictx, cur, n / 3 - 1, n / 3 - 1);
    if (Math.hypot(x - cur.still[0], y - cur.still[1]) * view.s > 5) { cur.still = [x, y]; clearTimeout(holdTimer); holdTimer = setTimeout(neat, 550, e); }
  }
  drawTail(e);
}
let holdTimer = 0;
function neat(e) { // 書いたまま止めると、直線や図形に直す
  const p = writing() && !cur.line && shape(cur.pts);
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
    const near = page.strokes.filter(k => k.pen !== 'photo' && hits(k.pts, x, y, reach(k))), lid = near.filter(k => k.pen === 'tape' && !k.open);
    const gone = new Set(lid.length ? lid : near); // テープで隠れている字は、テープごしに消さない
    if (!gone.size) continue;
    if (!cur.changed) { remember(); cur.changed = true; }
    swap(page.strokes.flatMap(k => (!gone.has(k) ? k : tools.part && k.pen !== 'tape' ? cut(k.pts, x, y, reach(k)).map(pts => ({ ...k, pts })) : [])));
  }
}
function finish(discard = false) {
  if (!cur) return;
  const c = cur;
  cur = null;
  clearTimeout(holdTimer);
  penRest();
  if (resizeLater) queueMicrotask(resized); // 線を紙に足したあとで描き直す
  if (c.kind === 'loop' || c.kind === 'drag') { band.up(c, discard); return syncTools(); }
  clearTail();
  if (c.kind === 'erase') { if (c.changed) changed(); return syncTools(); }
  if (!discard) {
    const more = stroke(board, c.tokens);
    if (more) consume(() => drain(usage, 'skill', more, Date.now()));
    fx.lift(); combo.beat(run.tokens);
  }
  page.tokens += c.tokens; // 消しても戻しても、使ったトークンは返さない
  book.tokens += c.tokens;
  const s = { pen: c.pen, color: c.color, ...(c.w && { w: c.w }), pts: Float32Array.from(c.pts) }, tap = !discard && c.far < 3 && tapeAt(c.pts[0], c.pts[1]);
  if (discard || tap || (c.pen === 'tape' && c.far < 3)) { patch([box(s)]); if (tap) flip(tap); }
  else {
    const gone = c.whole ? new Set() : scribbled(s.pts, page.strokes.filter(k => k.pen !== 'photo' && k.pen !== 'tape'));
    remember();
    if (gone.size) { // 下の線ごと消え、ぐちゃぐちゃ自体も残さない
      swap(page.strokes.filter(k => !gone.has(k)), [s]);
    } else if (c.whole) swap([...page.strokes, s]);
    else {
      page.strokes.push(s);
      drawStroke(ictx, s, s.pts.length / 3 - 1);
      if (!baseStale) { place(bctx, { s: BASE, x: 0, y: 0 }); drawStroke(bctx, s); }
    }
  }
  saveUsage(); fx.saveSquad(); changed(); syncTools();
}

stage.addEventListener('pointerdown', e => {
  if (!page || busy || (e.pointerType === 'mouse' && e.button)) return; // busy = ページ切り替え中
  clearTimeout(idleTimer);
  fx.clear();
  lastY = e.clientY;
  if (e.pointerType !== 'touch') {
    if (gesture) { gesture = null; render(); }
    touches.clear(); // ペンが来たら、先に触れていた手のひらは無視する
    lastPen = e.timeStamp;
    finish();
    return startStroke(e);
  }
  // 手のひら対策の猶予。実機で誤動作するようなら、この600msを調整する
  if ((cur && !cur.touch) || e.timeStamp - lastPen < 600) return;
  touches.set(e.pointerId, local(e));
  stage.setPointerCapture(e.pointerId);
  if (touches.size === 1 && (finger || (mode === 'lasso' && band.holds(...toPage(e))))) return startStroke(e); // 選んだものは指でも動かせる
  finish(true);
  startGesture();
});
stage.addEventListener('pointermove', e => {
  if (e.pointerType === 'pen' && e.buttons) lastPen = e.timeStamp;
  if (cur?.id === e.pointerId) return cur.kind === 'ink' ? extend(e) : cur.kind === 'erase' ? erase(e) : band.move(cur, ...toPage(e));
  if (!touches.has(e.pointerId) || !gesture) return;
  touches.set(e.pointerId, local(e));
  moveGesture();
});
for (const type of ['pointerup', 'pointercancel']) stage.addEventListener(type, e => {
  if (e.pointerType === 'pen') lastPen = e.timeStamp;
  if (cur?.id === e.pointerId) finish();
  if (!touches.delete(e.pointerId) || !gesture) return;
  if (touches.size) return startGesture();
  endGesture(type === 'pointerup');
});
for (const type of ['touchstart', 'touchmove']) stage.addEventListener(type, e => e.preventDefault(), { passive: false });

// ---------- 指でめくる・動かす・拡大する ----------
const center = () => {
  const p = [...touches.values()], [a, b = a] = p;
  return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, d: Math.hypot(a[0] - b[0], a[1] - b[1]) };
};
function startGesture() {
  gesture = { from: center(), view: { ...view }, pinched: touches.size > 1 || !!gesture?.pinched, dx: 0, dy: 0, moved: gesture?.moved, at: gesture?.at ?? performance.now(), n: Math.max(touches.size, gesture?.n ?? 0) }; // at = 触れ始め、n = いちばん多いときの指の数
}
function moveGesture() {
  const g = gesture, c = center();
  g.dx = c.x - g.from.x;
  g.dy = c.y - g.from.y;
  if (!g.moved && Math.hypot(g.dx, g.dy) < 10 && Math.abs(c.d - g.from.d) < 10) return;
  g.moved = true;
  const s = g.from.d ? Math.min(6, Math.max(wholePage() * 0.9, g.view.s * c.d / g.from.d)) : g.view.s;
  view.x = c.x - (g.from.x - g.view.x) * s / g.view.s;
  view.y = c.y - (g.from.y - g.view.y) * s / g.view.s;
  view.s = s;
  clampView();
  renderSoon(true);
}
function endGesture(ok) {
  const g = gesture;
  gesture = null;
  if (g.moved) renderSoon(false);
  else if (ok && performance.now() - g.at < 300) { // 軽く触れただけ。2本指 = 戻す、3本指 = 進む、1本指 = テープをめくる
    if (g.n === 1) { const t = tapeAt((g.from.x - view.x) / view.s, (g.from.y - view.y) / view.s); if (t) flip(t); }
    else if (g.n === 2 && undo.length) { step(undo, redo); toast('戻しました'); }
    else if (g.n === 3 && redo.length) { step(redo, undo); toast('進めました'); }
  }
  const fits = PAGE_W * view.s <= W + 1;
  if (ok && !g.pinched && fits && Math.abs(g.dx) > 80 && Math.abs(g.dx) > 2 * Math.abs(g.dy)) turn(g.dx < 0 ? 1 : -1);
}
stage.addEventListener('wheel', e => { // PCで確認するとき用
  e.preventDefault();
  const [x, y] = local(e), s = Math.min(6, Math.max(wholePage() * 0.9, view.s * Math.exp(-e.deltaY / 500)));
  if (e.ctrlKey) { view.x = x - (x - view.x) * s / view.s; view.y = y - (y - view.y) * s / view.s; view.s = s; }
  else { view.x -= e.deltaX; view.y -= e.deltaY; }
  clampView();
  renderSoon(false);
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
async function open(id) { // ページを読んで見せる
  const p = await tx('readonly', (_, s) => s.get(id)), next = await pictures(p);
  for (const i of pics.values()) i.close();
  pics = next;
  show(p);
  if (book.last !== id) { book.last = id; await tx('readwrite', b => { b.put(book); }); } // 次に開いたとき、ここから続ける
}
function show(p) {
  band.clear();
  page = p;
  undo = []; redo = [];
  baseStale = true;
  clearTimeout(idleTimer); // 待っている大技や通知は、次に書いて止まったときに出す
  fx.stop(); // 前のページの技を、めくった先に残さない
  backdrop(); marks();
  if (W) fit();
  render(); syncTools();
}
const turn = by => guard(async () => {
  finish(lassoing());
  if (!await flush()) return;
  const i = book.pages.indexOf(page.id) + by;
  if (i < 0) return;
  if (i < book.pages.length) return open(book.pages[i]);
  if (!page.strokes.length && !page.bg) return toast('このページに何か書くと、次のページを足せます');
  const p = blank(page.bg ? 'grid' : page.paper);
  await edit([...book.pages, p.id], [p]);
  await open(p.id);
});
// ページの並びを変える。puts = 足すページ、drops = 消すページの id
async function edit(pages, puts = [], drops = []) {
  const at = book.pages.indexOf(page.id), next = { ...book, pages, updated: Date.now() };
  await tx('readwrite', (b, s) => { puts.forEach(p => s.put(p)); drops.forEach(id => s.delete(id)); b.put(next); });
  book = next;
  if (drops.includes(page.id)) await open(pages[Math.min(at, pages.length - 1)]);
  if (drops.length) await clean();
  syncTools();
}
const clean = () => sweep([...band.images(), ...(page ? [...undo, ...redo, page.strokes].flatMap(imagesOf) : [])]);
$('pagesBtn').onclick = () => guard(async () => {
  finish(lassoing());
  if (!await flush()) return;
  openPages({
    book: () => book, page: () => page, go: id => guard(() => open(id)), edit, menu, guard, toast, blank,
    async copyPage(id) { // 絵は同じものを使う。どのページからも使われなくなったら clean() が消す
      return { ...await tx('readonly', (_, s) => s.get(id)), id: newId(), tokens: 0 };
    },
    async setPaper(id, paper) {
      const p = id === page.id ? page : await tx('readonly', (_, s) => s.get(id));
      p.paper = paper;
      await tx('readwrite', (_, s) => { s.put(p); });
      if (p === page) { backdrop(); marks(); render(); }
    },
  });
});
$('closePages').onclick = () => $('pagesDlg').close();
$('prev').onclick = () => turn(-1);
$('next').onclick = () => turn(1);

async function openBook(b) {
  page = null; book = b;
  $('library').hidden = true;
  $('note').hidden = $('back').hidden = false;
  await open(b.pages.includes(b.last) ? b.last : b.pages.at(-1));
}
$('back').onclick = () => guard(async () => {
  finish(lassoing());
  if (!await flush()) return;
  band.clear();
  book = page = null;
  clearTimeout(idleTimer);
  waiting = []; ready = false;
  fx.stop();
  $('note').hidden = $('back').hidden = true;
  $('library').hidden = false;
  await listBooks();
});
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
$('pdfOut').onclick = () => guard(async () => {
  const c = document.createElement('canvas'), { pages, title } = book;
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
});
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

async function listBooks() {
  const books = (await tx('readonly', b => b.getAll())).sort((a, b) => b.updated - a.updated);
  const items = [];
  for (const b of books) {
    const li = document.createElement('li');
    const card = button(li, '<canvas></canvas><strong></strong><small></small>', '', () => guard(() => openBook(b)));
    card.className = 'open';
    card.querySelector('strong').textContent = b.title;
    card.querySelector('small').textContent = `${b.pages.length}ページ · ${fmt(b.tokens)} tokens`;
    thumb(card.querySelector('canvas'), b.pages[0]);
    const ops = document.createElement('div');
    ops.className = 'ops';
    button(ops, '名前を変更', `${b.title}の名前を変更`, () => guard(async () => {
      const title = prompt('ノートの名前', b.title)?.trim();
      if (!title) return;
      await tx('readwrite', s => { s.put({ ...b, title }); });
      await listBooks();
    }));
    button(ops, '削除', `${b.title}を削除`, () => guard(async () => {
      if (!confirm(`「${b.title}」の${b.pages.length}ページをすべて削除します。元に戻せません。`)) return;
      await tx('readwrite', (bs, s) => { bs.delete(b.id); for (const id of b.pages) s.delete(id); });
      await clean();
      await listBooks();
    })).className = 'danger';
    li.append(ops);
    items.push(li);
  }
  $('books').replaceChildren(...items);
  $('empty').hidden = books.length > 0;
}

// ---------- バックアップ ----------
const base64 = buf => { const b = new Uint8Array(buf); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };
$('export').onclick = () => guard(async () => {
  const books = await tx('readonly', b => b.getAll()), round = v => Math.round(v * 1000) / 1000;
  const parts = [JSON.stringify({ app: 'token-note', usage, squad: fx.squad(), books }).slice(0, -1)]; // 絵が多くても1本の長い文字列にしないよう、少しずつ足す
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
  let d, team;
  try { const t = await f.text(); d = parseBackup(t); team = JSON.parse(t).squad; } catch (e) { console.error(e); return toast('このファイルは復元できません。バックアップのJSONを選んでください'); }
  if (!confirm(`${d.books.length}冊を復元します。同じノートがこの端末にあれば、バックアップの内容で上書きします。`)) return;
  await tx('readwrite', (b, s, i) => { d.images.forEach(x => i.put(x)); d.pages.forEach(p => s.put(p)); d.books.forEach(x => b.put(x)); });
  if (d.usage.total > usage.total) { usage = d.usage; saveUsage(); shown = usage.total; if (team) fx.setSquad(team); }
  await listBooks();
  paint();
  toast('復元しました');
});

// ---------- 使用量の表示 ----------
const pct = () => ({ five: usage.five.used / usage.max.five * 100, week: usage.week.used / usage.max.week * 100 });
const left = ms => {
  const m = Math.ceil(ms / 60000), h = Math.floor(m / 60), d = Math.floor(h / 24);
  return d ? `${d}日${h % 24}時間` : h ? `${h}時間${m % 60}分` : `${m}分`;
};
const newRun = () => ({ start: 0, last: 0, tokens: 0, strokes: 0, shown: 0, wrote: 0 }); // wrote = 前の技から書いた量
let run = newRun();
try { // 別のアプリを見ている間に iPad がこのアプリを閉じても、猶予が残っていればコンボを続ける
  const c = JSON.parse(localStorage.combo);
  if (c.run.start) thaw(c.board);
  if (c.run.start && Date.now() - c.run.last < life(board, fx.members()) * 1000) { run = { ...run, ...c.run }; combo.reset(run.tokens); } else reset();
} catch { reset(); }
let shown = usage.total, beatTimer = 0;
const drawHud = () => fx.hud(run.start ? run : null, ready, pct().five, meter(), chips());
const chips = () => status(board, fx.members(), run.start && !cur ? (Date.now() - run.last) / 1000 : 0);
const wrote = () => usage.total - (usage.byPen.skill || 0); // 大技のゲージは書いた分だけでためる。技のダメージで次の技がたまると、切れ目がなくなる
const meter = () => wrote() + usage.dp; // ゲージ = 書いた分 + 先鋒などの効果

function burst(tokens, was) {
  const now = Date.now();
  if (run.start) resume(board, fx.members(), (now - run.last) / 1000);
  run.last = now;
  run.start ||= now;
  run.tokens += tokens;
  gauge(was);
  beatTimer ||= setInterval(beat, 66); // 数字は毎秒15回で十分。毎フレーム書き換えると線がかくつく
}
function gauge(was) { // ゲージが満ちたら、次にペンが止まったときに大技を出す
  if (Math.floor(meter() / fx.CHARGE) > Math.floor(was / fx.CHARGE)) {
    if (!ready) whenIdle(() => { const ms = showFx('skill'), k = fx.casting(); if (ms) setTimeout(strike, ms, 'grand', k); });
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

// 週と5時間の制限をボスの体力として見せる。赤は一撃ごと（1画、長い線は0.4秒ごと）に減らす。白い残りは、0.5秒当たらなくなったら縮める
const bars = Object.keys(WINDOWS).map(k => ({ k, box: $(k), hp: null, at: 0, timer: 0, lit: -1e9, fade: 1, glow: 0, ...Object.fromEntries(['Note', 'Hp', 'Life', 'Lost', 'Edge'].map(n => [n, $(k).querySelector(`.boss${n}`)])) }));
function boss(b, now) {
  const { used } = usage[b.k], max = usage.max[b.k], next = Math.max(0, 1 - used / max), was = b.hp;
  text(b.Note, usage[b.k].start ? `${left(usage[b.k].start + WINDOWS[b.k] - now)}後に回復` : '未使用');
  if (cur && next < was && now - b.at < 400) return;
  text(b.Hp, next ? `残り ${fmt(max - used)} / ${fmt(max)}` : `上限に到達 +${fmt(used - max)}`);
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
  if ((was === null || next < was) && !still.matches) { b.lit = performance.now(); b.fade = was === null ? 900 : 260; glowing ||= requestAnimationFrame(glow); }
}
// 赤の端の光を消していく。CSS の動きにすると、速い画面では合成が毎秒120回走って電池を食うので、演出と同じコマで進める
let glowing = 0;
function glow(at) {
  glowing = 0;
  let on = !onBeat(at);
  if (!on) for (const b of bars) {
    const left = Math.max(0, Math.min(1, 1 - (at - b.lit) / b.fade));
    if (b.glow !== left) b.Edge.style.opacity = b.glow = left;
    on ||= left > 0;
  }
  if (on) glowing = requestAnimationFrame(glow);
}
// コンボの数字の置き場所。右端と上端で持つ（桁は左へ増える）
let spot = null, spotAt = 0;
function settle(box, now) {
  // 数字そのものは字に重ねない。上の赤いダメージは一瞬なので、ほかに空きがなければ字の後ろに出してよい
  const top = combo.above(), body = (x, y, w, h) => fx.cover(x, y + top, w, h - top), crowd = (...r) => { const b = body(...r); return b ? 0.2 + b : fx.cover(...r) * 0.05; };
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
  if (run.start && rest <= 0) { toast(`コンボ終了 ${fmt(run.tokens)} tokens`); run = newRun(); reset(); combo.reset(); }
  const box = $('combo');
  if (!run.start || fx.current() === 'off') box.hidden = true;
  else if (W) {
    settle(box, now);
    box.hidden = false;
    combo.show(run.tokens, rest, fx.tint(), now, 1 - grace(board, team) / all);
    const say = `コンボ ${fmt(run.tokens)}`; if (box.getAttribute('aria-label') !== say) box.setAttribute('aria-label', say);
  }
  text($('totalNum'), fmt(shown));
  drawHud();
  for (const b of bars) boss(b, now);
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
    ['技のダメージ', fmt(usage.byPen.skill || 0)],
    ...(fx.current() === 'ops' && chips().length ? [null, ...chips().map(([k, v, n]) => [`${k}　${MARKS[k]}`, [v, n && `残り${n}${k === '追' ? '画' : '回'}`].filter(Boolean).join('　')])] : []), // 上のバーの印の意味
  ];
  $('stats').querySelector('dl').replaceChildren(...rows.flatMap(r => {
    if (!r) return [document.createElement('hr')];
    const dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = r[0]; dd.textContent = r[1]; dd.className = r[2] || '';
    return [dt, dd];
  }));
  $('maxFive').value = usage.max.five;
  $('maxWeek').value = usage.max.week;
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
$('squadBtn').onclick = () => { finish(lassoing()); openSquad(paint); };
$('fxTry').onclick = () => { $('stats').close(); showFx('skill') || toast(fx.current() === 'off' ? '演出は「なし」になっています' : '編成に隊員がいません'); drawHud(); };
$('closeStats').onclick = () => $('stats').close();
for (const [id, k] of [['maxFive', 'five'], ['maxWeek', 'week']]) $(id).onchange = e => {
  const v = Math.floor(Number(e.target.value));
  if (v >= 1) { usage.max[k] = v; saveUsage(); paint(); } else e.target.value = usage.max[k];
};
$('resetWindows').onclick = () => {
  for (const k in WINDOWS) usage[k] = { start: 0, used: 0 };
  saveUsage(); paint();
  toast('5時間と週の制限をリセットしました');
};

roll(usage, Date.now());
syncTools();
paint();
navigator.storage?.persist?.();
// 端末に保存して通信なしで開く。PCで開発する間（localhost）は、直した分がすぐ出るよう使わない
if (!['localhost', '127.0.0.1'].includes(location.hostname)) addEventListener('load', () => navigator.serviceWorker?.register('sw.js').catch(e => console.error('端末への保存に失敗しました', e)));
// guard に入れない。入れると、一覧を読み終えるまでの1〜2秒に押した「作る」が無視される
await listBooks().catch(e => { console.error(e); toast('ノートを読み込めませんでした。アプリを開き直してください'); });

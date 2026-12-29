import { PAGE_W, PAGE_H, PENS, WINDOWS, widthOf, newUsage, dayKey, roll, spend, drain, damage, hits, scribbled, parseBackup, onBeat } from './core.js';
import * as fx from './fx.js';
import * as combo from './combo.js';
import { EFFECTS, MARKS, board, reset, act, stroke, grace, life, resume, status, describe, freeze, thaw } from './effects.js';
import { openSquad } from './squad.js';

const $ = id => document.getElementById(id);
const fmt = n => Math.round(n).toLocaleString('ja-JP');
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

let toastTimer;
function toast(msg) {
  $('toast').textContent = msg;
  $('toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('on'), 3500);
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
const openDb = () => new Promise((ok, ng) => {
  const r = indexedDB.open('token-note', 1);
  r.onupgradeneeded = () => {
    r.result.createObjectStore('books', { keyPath: 'id' });
    r.result.createObjectStore('pages', { keyPath: 'id' });
  };
  r.onsuccess = () => ok(r.result);
  r.onerror = () => ng(r.error);
});
let db;
async function tx(mode, fn) {
  const run = () => new Promise((ok, ng) => {
    const t = db.transaction(['books', 'pages'], mode);
    const r = fn(t.objectStore('books'), t.objectStore('pages'));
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
const leave = () => { finish(); saveUsage(); try { localStorage.combo = JSON.stringify({ run, board: freeze() }); } catch {} fx.saveSquad(); flush(); };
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

function paper(c) {
  c.fillStyle = '#fff';
  c.fillRect(0, 0, PAGE_W, PAGE_H);
  c.fillStyle = '#d9dee6';
  const cell = PAGE_W / 42; // 5mm方眼
  for (let x = cell; x < PAGE_W - 1; x += cell) c.fillRect(x - 0.4, 0, 0.8, PAGE_H);
  for (let y = cell; y < PAGE_H; y += cell) c.fillRect(0, y - 0.4, PAGE_W, 0.8);
}

// 点from〜toの区間を、中点をつなぐ曲線で描く
function drawStroke(c, { pen, color, pts }, from = 0, to = pts.length / 3 - 1) {
  const last = pts.length / 3 - 1;
  c.strokeStyle = c.fillStyle = color;
  c.lineCap = c.lineJoin = 'round';
  if (last === 0) {
    c.beginPath();
    c.arc(pts[0], pts[1], widthOf(pen, pts[2]) / 2, 0, 7);
    c.fill();
    return;
  }
  let w = 0;
  const use = (nw, x, y) => { // 太さが変わるところでだけ線を切る
    if (nw === w) return;
    if (w) c.stroke();
    c.beginPath();
    c.lineWidth = w = nw;
    c.moveTo(x, y);
  };
  for (let i = from; i <= to; i++) {
    const k = i * 3, a = i ? k - 3 : k, b = i < last ? k + 3 : k;
    const x = pts[k], y = pts[k + 1];
    const x0 = (pts[a] + x) / 2, y0 = (pts[a + 1] + y) / 2, x1 = (pts[b] + x) / 2, y1 = (pts[b + 1] + y) / 2;
    const p0 = (pts[a + 2] + pts[k + 2]) / 2, p1 = (pts[b + 2] + pts[k + 2]) / 2;
    const steps = Math.ceil(Math.abs(widthOf(pen, p1) - widthOf(pen, p0)) / 0.25);
    if (steps < 2) {
      use(widthOf(pen, p1), x0, y0);
      c.quadraticCurveTo(x, y, x1, y1);
      continue;
    }
    let px = x0, py = y0;
    for (let j = 1; j <= steps; j++) { // 太さを少しずつ変えて段差をなくす
      const t = j / steps, u = 1 - t;
      use(widthOf(pen, p0 + (p1 - p0) * t), px, py);
      px = u * u * x0 + 2 * u * t * x + t * t * x1;
      py = u * u * y0 + 2 * u * t * y + t * t * y1;
      c.lineTo(px, py);
    }
  }
  if (w) c.stroke();
}

const boxes = new WeakMap(); // 線は書き換えないので、囲む四角は一度だけ計算する
function box(s) {
  let b = boxes.get(s);
  if (!b) {
    b = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < s.pts.length; i += 3) {
      b[0] = Math.min(b[0], s.pts[i]); b[1] = Math.min(b[1], s.pts[i + 1]);
      b[2] = Math.max(b[2], s.pts[i]); b[3] = Math.max(b[3], s.pts[i + 1]);
    }
    const pad = widthOf(s.pen, 1) / 2 + 1;
    b = [b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad];
    boxes.set(s, b);
  }
  return b;
}
const touching = (a, b) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];

const screen = () => ({ s: dpr * view.s, x: dpr * view.x, y: dpr * view.y });
const place = (c, m) => c.setTransform(m.s, 0, 0, m.s, m.x, m.y);

// areas（ページ座標の四角）の中だけ、線を消して描き直す
function redraw(c, m, areas) {
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.beginPath();
  const cut = areas.map(b => { // 画素の境目にそろえ、つなぎ目を残さない
    const x = Math.floor(b[0] * m.s + m.x), y = Math.floor(b[1] * m.s + m.y), r = Math.ceil(b[2] * m.s + m.x), d = Math.ceil(b[3] * m.s + m.y);
    c.rect(x, y, r - x, d - y);
    return [(x - m.x) / m.s, (y - m.y) / m.s, (r - m.x) / m.s, (d - m.y) / m.s];
  });
  c.clip();
  c.clearRect(0, 0, c.canvas.width, c.canvas.height);
  place(c, m);
  for (const s of page.strokes) if (cut.some(b => touching(box(s), b))) drawStroke(c, s);
  c.restore();
}
function patch(areas) {
  redraw(ictx, screen(), areas);
  if (!baseStale) redraw(bctx, { s: BASE, x: 0, y: 0 }, areas);
  fx.marks(page.strokes);
}
// 線の一覧を差し替え、増えた線と消えた線の周りだけ描き直す。ページ全体を描き直すと、線の多いページで固まる
function swap(next, extra = []) {
  const a = new Set(page.strokes), b = new Set(next);
  const diff = [...page.strokes.filter(s => !b.has(s)), ...next.filter(s => !a.has(s)), ...extra];
  page.strokes = next;
  if (diff.length) patch(diff.map(box));
}

function render(moving = false) {
  if (!page || !W) return;
  if (moving && baseStale) {
    redraw(bctx, { s: BASE, x: 0, y: 0 }, [[0, 0, PAGE_W, PAGE_H]]);
    baseStale = false;
  }
  const m = screen();
  fx.look(view);
  pctx.setTransform(1, 0, 0, 1, 0, 0);
  pctx.fillStyle = '#dfe3ea';
  pctx.fillRect(0, 0, sheet.width, sheet.height);
  place(pctx, m);
  paper(pctx);
  place(tctx, m);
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
const COLORS = { 黒: '#15181f', 青: '#1f4fd8', 赤: '#d3302a', 緑: '#13804f' };
let pen = 'ball', color = COLORS.黒, erasing = false;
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
  const b = button($('pens'), `<svg><use href="#i-${k}"/></svg><span><span class="name">${p.name} </span>×${p.mult}</span>`, `${p.name} ${p.mult}倍`, () => { pen = k; erasing = false; syncTools(); });
  b.className = 'tool pen';
  return [k, b];
});
const colorButtons = Object.entries(COLORS).map(([n, c]) => {
  const b = button($('colors'), `<i style="background:${c}"></i>`, n, () => { color = c; erasing = false; syncTools(); });
  b.className = 'color';
  return [c, b];
});
function syncTools() {
  for (const [k, b] of penButtons) b.setAttribute('aria-pressed', !erasing && k === pen);
  for (const [c, b] of colorButtons) b.setAttribute('aria-pressed', c === color);
  $('eraser').setAttribute('aria-pressed', erasing);
  $('pens').style.setProperty('--pen', color);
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
$('eraser').onclick = () => { erasing = !erasing; syncTools(); };
$('finger').onchange = e => { finger = e.target.checked; localStorage.finger = finger ? '1' : '0'; };

// 線は書き換えないので、配列の浅いコピーだけで履歴になる
function remember() { undo.push(page.strokes.slice()); if (undo.length > 100) undo.shift(); redo = []; }
function step(from, to) {
  if (!from.length || cur) return;
  to.push(page.strokes);
  swap(from.pop());
  changed(); syncTools();
}
$('undo').onclick = () => step(undo, redo);
$('redo').onclick = () => step(redo, undo);
addEventListener('keydown', e => {
  if (!page || !(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z') return;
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
const showFx = (kind, name, k) => fx.play(kind, { name, total: usage.total, reset: k && new Date(usage[k].start + WINDOWS[k]).toLocaleString('ja-JP', k === 'week' ? { month: 'numeric', day: 'numeric', hour: 'numeric' } : { hour: 'numeric', minute: '2-digit' }) }, lastY < innerHeight * 0.55);

let cur = null;        // 書いている途中の線、または消しゴムの動き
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
  const { pts, pen, color } = cur, n = pts.length;
  const t = Array.from(pts.slice(Math.max(0, n - 6)));
  const from = t.length / 3 - 1;
  for (const q of e.getPredictedEvents?.() ?? []) t.push(...toPage(q), pts[n - 1]);
  drawStroke(tctx, { pen, color, pts: t }, from);
  const xs = t.filter((_, i) => i % 3 === 0), ys = t.filter((_, i) => i % 3 === 1);
  const x = Math.min(...xs) - 20, y = Math.min(...ys) - 20;
  tailBox = [x, y, Math.max(...xs) + 20 - x, Math.max(...ys) + 20 - y];
}

function startStroke(e) {
  const [x, y] = toPage(e);
  if (x < 0 || y < 0 || x > PAGE_W || y > PAGE_H) return;
  stage.setPointerCapture(e.pointerId);
  cur = { id: e.pointerId, touch: e.pointerType === 'touch', erasing, pen, color, pts: [], tokens: 0 };
  if (erasing) return erase(e);
  cur.pts.push(x, y, pressure(e));
  run.strokes++;
  fx.down(x, y);
  charge(1); // 点を打つだけでも少し減る
  drawTail(e);
}
function charge(units) {
  const c = consume(() => spend(usage, cur.pen, units, cur.pts.at(-1), Date.now()));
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
    const p = cur.pts, n = p.length, d = Math.hypot(x - p[n - 3], y - p[n - 2]);
    if (d * view.s < 0.7) continue; // 静止中の細かい震えは点にも消費にもしない
    p.push(x, y, p[n - 1] * 0.6 + pressure(s) * 0.4);
    fx.move(x, y);
    charge(d);
    drawStroke(ictx, cur, n / 3 - 1, n / 3 - 1);
  }
  drawTail(e);
}
function erase(e) {
  const r = 9 / view.s;
  for (const s of samples(e)) {
    const [x, y] = toPage(s);
    const left = page.strokes.filter(k => !hits(k.pts, x, y, r + PENS[k.pen].base / 2));
    if (left.length === page.strokes.length) continue;
    if (!cur.changed) { remember(); cur.changed = true; }
    swap(left);
  }
}
function finish(discard = false) {
  if (!cur) return;
  const c = cur;
  cur = null;
  penRest();
  if (resizeLater) queueMicrotask(resized); // 線を紙に足したあとで描き直す
  clearTail();
  if (c.erasing) { if (c.changed) changed(); return syncTools(); }
  if (!discard) {
    const more = stroke(board, c.tokens);
    if (more) consume(() => drain(usage, 'skill', more, Date.now()));
    fx.lift(); combo.beat(run.tokens);
  }
  page.tokens += c.tokens; // 消しても戻しても、使ったトークンは返さない
  book.tokens += c.tokens;
  const s = { pen: c.pen, color: c.color, pts: Float32Array.from(c.pts) };
  if (discard) patch([box(s)]);
  else {
    const gone = scribbled(s.pts, page.strokes);
    remember();
    if (gone.size) { // 下の線ごと消え、ぐちゃぐちゃ自体も残さない
      swap(page.strokes.filter(k => !gone.has(k)), [s]);
    } else {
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
  if (finger && touches.size === 1) return startStroke(e);
  finish(true);
  startGesture();
});
stage.addEventListener('pointermove', e => {
  if (e.pointerType === 'pen' && e.buttons) lastPen = e.timeStamp;
  if (cur?.id === e.pointerId) return cur.erasing ? erase(e) : extend(e);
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
  gesture = { from: center(), view: { ...view }, pinched: touches.size > 1 || !!gesture?.pinched, dx: 0, dy: 0, moved: gesture?.moved };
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
const blank = () => ({ id: newId(), tokens: 0, strokes: [] });
let busy = false;
async function guard(fn) { // 読み書き中の連打で二重に動かさない
  if (busy) return;
  busy = true;
  try { await fn(); } catch (e) { console.error(e); toast('読み書きに失敗しました。もう一度試してください'); }
  busy = false;
}
function show(p) {
  page = p;
  undo = []; redo = [];
  baseStale = true;
  clearTimeout(idleTimer); // 待っている大技や通知は、次に書いて止まったときに出す
  fx.stop(); // 前のページの技を、めくった先に残さない
  fx.marks(p.strokes);
  if (W) fit();
  render(); syncTools();
}
const turn = by => guard(async () => {
  finish();
  if (!await flush()) return;
  const i = book.pages.indexOf(page.id) + by;
  if (i < 0) return;
  if (i < book.pages.length) return show(await tx('readonly', (b, s) => s.get(book.pages[i])));
  if (!page.strokes.length) return toast('このページに何か書くと、次のページを足せます');
  const p = blank(), next = { ...book, pages: [...book.pages, p.id], updated: Date.now() };
  await tx('readwrite', (b, s) => { s.put(p); b.put(next); });
  book = next;
  show(p);
});
$('prev').onclick = () => turn(-1);
$('next').onclick = () => turn(1);

async function openBook(b) {
  const p = await tx('readonly', (_, s) => s.get(b.pages.at(-1))); // 続きから書けるよう最後のページを開く
  book = b;
  $('library').hidden = true;
  $('note').hidden = $('back').hidden = false;
  show(p);
}
$('back').onclick = () => guard(async () => {
  finish();
  if (!await flush()) return;
  book = page = null;
  clearTimeout(idleTimer);
  waiting = []; ready = false;
  fx.stop();
  $('note').hidden = $('back').hidden = true;
  $('library').hidden = false;
  await listBooks();
});
$('newBook').onclick = () => guard(async () => {
  const title = prompt('ノートの名前', '無題のノート')?.trim();
  if (!title) return;
  const p = blank(), b = { id: newId(), title, updated: Date.now(), tokens: 0, pages: [p.id] };
  await tx('readwrite', (bs, s) => { s.put(p); bs.put(b); });
  await openBook(b);
});

async function listBooks() {
  const books = (await tx('readonly', b => b.getAll())).sort((a, b) => b.updated - a.updated);
  const items = [];
  for (const b of books) {
    const li = document.createElement('li');
    const open = button(li, '<canvas width="400" height="566"></canvas><strong></strong><small></small>', '', () => guard(() => openBook(b)));
    open.className = 'open';
    open.querySelector('strong').textContent = b.title;
    open.querySelector('small').textContent = `${b.pages.length}ページ · ${fmt(b.tokens)} tokens`;
    const c = open.querySelector('canvas').getContext('2d');
    c.scale(0.5, 0.5);
    paper(c);
    for (const s of (await tx('readonly', (_, st) => st.get(b.pages[0]))).strokes) drawStroke(c, s);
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
      await listBooks();
    })).className = 'danger';
    li.append(ops);
    items.push(li);
  }
  $('books').replaceChildren(...items);
  $('empty').hidden = books.length > 0;
}

// ---------- バックアップ ----------
$('export').onclick = () => guard(async () => {
  const books = await tx('readonly', b => b.getAll()), pages = await tx('readonly', (_, s) => s.getAll());
  const round = v => Math.round(v * 1000) / 1000;
  const data = { app: 'token-note', usage, squad: fx.squad(), books, pages: pages.map(p => ({ ...p, strokes: p.strokes.map(s => ({ ...s, pts: Array.from(s.pts, round) })) })) };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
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
  await tx('readwrite', (b, s) => { d.pages.forEach(p => s.put(p)); d.books.forEach(x => b.put(x)); });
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
  if (c.run.start && Date.now() - c.run.last < life(board, fx.members()) * 1000) run = { ...run, ...c.run }; else reset();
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
function paint() {
  const now = Date.now(), team = fx.members(), all = life(board, team), rest = cur && !cur.erasing ? 1 : 1 - (now - run.last) / 1000 / all;
  if (run.start && rest <= 0) { toast(`コンボ終了 ${fmt(run.tokens)} tokens`); run = newRun(); reset(); combo.reset(); }
  const box = $('combo');
  box.hidden = !run.start || fx.current() === 'off';
  if (!box.hidden && W) {
    combo.show(run.tokens, rest, fx.tint(), now, 1 - grace(board, team) / all);
    const w = combo.width() + 30, h = combo.height();
    box.style.opacity = fx.busy((W - w - view.x) / view.s, -view.y / view.s, (W - view.x) / view.s, (h - view.y) / view.s) ? 0.3 : 1; // 字と重なったら薄くする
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
$('squadBtn').onclick = () => { finish(); openSquad(paint); };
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
await guard(listBooks);

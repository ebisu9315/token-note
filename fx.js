// トークン消費の演出を動かす。
// 決まり: 絵は紙と文字の「間」の層に描き、書いた線を隠さない。字の近くほど紙を明るく保ち、技は近くの空いた所を狙う。
// 文字の帯（#cut）は紙の手前に出るので、ペンが止まったときだけ。触れたら即座に消す。
import { PAGE_W, PAGE_H, resample, heading, flowOf, onBeat } from './core.js';
import { OPERATORS, FORMS, deck, level, tidy } from './ops.js';
import { board, take, peek } from './effects.js';
import { painter } from './gl.js';
import { SCENES, REST, draw, drawTrail, length, peak, palette } from './scenes.js';

const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const fmt = n => Math.round(n).toLocaleString('ja-JP');
const pick = (list, not) => { const l = list.filter(x => x !== not); return l[Math.floor(Math.random() * l.length)]; };
const put = (id, s) => { const el = $(id); if (el.textContent !== s) el.textContent = s; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const CHARGE = 3000; // このトークンごとに大きな演出が1回たまる
export const THEMES = { ops: '作戦（アークナイツ風）', term: 'AIターミナル', arcade: 'アーケード', ink: 'インク瓶', off: 'なし' };
// 以前の版は「演出あり=1 / なし=0」で保存していた
let theme = localStorage.fx in THEMES ? localStorage.fx : localStorage.fx === '0' ? 'off' : 'ops';
export const current = () => theme;
export function choose(t) { theme = localStorage.fx = t; stop(); }

// ---------- 編成 ----------
let team;
try { team = tidy(JSON.parse(localStorage.squad ?? 'null')); } catch { team = tidy(null); }
export const squad = () => team;
export const saveSquad = () => { try { localStorage.squad = JSON.stringify(team); } catch {} };
export function setSquad(next) { team = tidy(next); for (const op in decks) decks[op].left = []; saveSquad(); stop(); }
export const members = () => team.list[team.sel].filter(Boolean);

// 次の出番。同じ人の技は、全部出し切るまで繰り返さない
const decks = {};
export function cast(op, skill) {
  const d = decks[op] ??= { left: [], last: null, form: 0 };
  let k;
  if (skill === undefined) {
    if (!d.left.length) d.left = deck(op, d.last, Math.random, team.skill[op]);
    k = d.last = d.left.pop();
  } else k = { skill, form: d.form++ % FORMS };
  return { op, ...k, seed: Math.floor(Math.random() * 1e6) };
}

// ---------- 絵を描く道具 ----------
const canvas = $('fx'), art = new Image();
let g = null, studio = null;
art.src = 'vfx.png';
export const ready = art.decode().then(() => {
  g = painter(canvas, art);
  if (g) { g.begin(64, 64, 1); g.add(1, 4, 4, 4, 4, 0, [1, 0, 0, 0]); g.ripple(4, 4, 4, 1); g.flush(SCENES.amiya.pal, [1, 0, 0, 8, 8], [0, 0]); g.begin(64, 64, 1); } // 最初の1枚は準備で止まるので、書き始める前に済ませる
}).catch(e => console.error('演出の素材を読めませんでした', e));
// 編成画面用。1コマを c の x,y,w,h に描く（mid = ペンと狙う先の間に寄せる）
export function still(c, k, t, x, y, w, h, wide = 620) {
  if (!art.naturalWidth || w < 1 || h < 1) return; // つぶれた枠には描けない
  studio ??= { canvas: document.createElement('canvas') };
  const p = studio.painter ??= painter(studio.canvas, art);
  if (!p?.ready) return;
  const m = c.getTransform(), tall = wide * h / w, q = Math.min(2, Math.max(m.a * w, 1) / wide);
  p.begin(wide, tall, q);
  draw(p, k, { x: wide * 0.4, y: tall * 0.58, gx: wide * 0.6, gy: tall * 0.46 }, t);
  p.flush(palette(k), [1, 0, 0, 1, 1], [0, 0]);
  c.drawImage(studio.canvas, x, y, w, h);
}

// ---------- どこに書いてあるかの地図 ----------
// 10単位ごとのマスに、線が通ったかどうかを持つ。空いた所を探すのと、字の近くを明るく保つのに使う
const CELL = 10, GW = Math.ceil(PAGE_W / CELL), GH = Math.ceil(PAGE_H / CELL), map = new Uint8Array(GW * GH);
let fresh = null, mapped = false, print = null, flat = false; // fresh = 数え直す線の一覧、print = PDFや写真の字があるマス、flat = 方眼を波打たせない
export { GW, GH };
export function marks(strokes) { fresh = strokes; }
export function backdrop(cells, grid) { print = cells; flat = !grid; } // このあと marks() を呼ぶ
function mark(x0, y0, x1, y1) {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / CELL) || 1;
  for (let i = 0; i <= n; i++) map[clamp(Math.floor((y0 + (y1 - y0) * i / n) / CELL), 0, GH - 1) * GW + clamp(Math.floor((x0 + (x1 - x0) * i / n) / CELL), 0, GW - 1)] = 255;
  mapped = false;
}
// 画面の四角のうち、書いた線や印刷の字がある割合（0〜1）
export function cover(x, y, w, h) {
  remap();
  const at = (p, o) => Math.floor((p - o) / view.s / CELL), u0 = at(x, view.x), u1 = at(x + w, view.x), v0 = at(y, view.y), v1 = at(y + h, view.y);
  let n = 0;
  for (let v = Math.max(0, v0); v <= v1 && v < GH; v++) for (let u = Math.max(0, u0); u <= u1 && u < GW; u++) if (map[v * GW + u]) n++;
  return n / (u1 - u0 + 1) / (v1 - v0 + 1);
}
export const nib = () => pen && { x: pen.x * view.s + view.x, y: pen.y * view.s + view.y, flow }; // 最後にペンがあった所（画面の座標）
// いま出ている技の、紙の上でも読める濃い色
export const tint = () => (theme === 'ops' ? now && SCENES[now.op].pal : REST[theme]?.pal) ?? ['#2f66e0', '#6c9bff', '#cfdcff'];
function remap() {
  if (fresh) {
    if (print) map.set(print); else map.fill(0);
    for (const { pts } of fresh) for (let i = 0; i < pts.length; i += 3) { const j = i ? i - 3 : i; mark(pts[j], pts[j + 1], pts[i], pts[i + 1]); }
    fresh = null; mapped = false;
  }
  if (!mapped && g?.ready) { g.mask(map, GW, GH); mapped = true; }
}
// ペンより先（書き進む側）で、いちばん空いた所を探す。後ろは狙わない。dir（線を払った向き）があれば、なるべくその先。右手で隠れやすい右下は後回し
// shortcut: 右利きの想定。左利きで使うなら hand の向きを反転できるようにする
function aim(x, y, near, far, R, dir) {
  let best = null, low = Infinity;
  for (let i = 0; i < 32; i++) {
    const q = ((i % 16) / 15 - 0.5) * 2.4, a = flow > 0 ? q : Math.PI - q, d = (i > 15 ? far : near) / view.s, X = x + Math.cos(a) * d, Y = y + Math.sin(a) * d, r = R / view.s;
    const sx = X * view.s + view.x, sy = Y * view.s + view.y, out = Math.max(0, R * 0.8 - sx, sx - W + R * 0.8, R * 0.7 - sy, sy - H + R * 0.7) / R;
    let used = 0, all = 0;
    for (let v = Math.floor((Y - r) / CELL); v <= (Y + r) / CELL; v += 2) for (let u = Math.floor((X - r) / CELL); u <= (X + r) / CELL; u += 2) { all++; if (u >= 0 && v >= 0 && u < GW && v < GH && map[v * GW + u]) used++; }
    const hand = Math.max(0, Math.cos(a - 0.9)), score = used / all * 10 + out * 2.5 + hand * 0.45 + Math.random() * 0.22 + (dir === undefined ? 0 : (1 - Math.cos(a - dir)) * 0.4);
    if (score < low) { low = score; best = [X, Y]; }
  }
  return best;
}

// ---------- 時間を進める ----------
let W = 0, H = 0, view = { s: 1, x: 0, y: 0 }, frame = 0;
let live = [];  // 出ている技 { k, t0, x, y, gx, gy（ページ座標） }。出した場所から動かさない。大きな絵がペンについてくると見苦しい
let path = [];  // 書いた跡の点。1秒で消える
let pen = null, dots = 0, writing = false, strong = 1, power = 0.6; // strong: 1 = ペンが止まっている、0 = 書いている
let now = null, line = '', lastCast = -1e9, lastHit = -1e9, went = 0;  // now = バーに出している人
let flow = localStorage.flow === '-1' ? -1 : 1, steps = []; // 書き進む向き（1 = 右へ、-1 = 左へ）と、それを測るための直前の線
let held = null; // 構えている技。1画書き終えた瞬間に出す
export const stats = { parts: 0, q: 1 };
let slow = 0, before = 0;

export function size(w, h) { W = w; H = h; stats.q = Math.min(1.25, devicePixelRatio || 1); }
export function look(v) { view = v; }
export function setPower(v) { power = v / 100; }
const wake = () => { if (g && !frame && !calm.matches) { before = 0; frame = requestAnimationFrame(step); } };
const REST_MS = 2450, LONG = 4500; // 技の間隔（ミリ秒）。LONG = 線を切らずに書き続けたときは、待たずに出す
const launch = (k, near, far, R, { wait = 0, ...more } = {}) => { const front = flow * Math.max(...(more.path ?? [[pen.x]]).map(p => p[0] * flow)), [gx, gy] = aim(front, pen.y, near, far, R, more.a); live.push({ ...more, k, flow, t0: performance.now() + wait, x: pen.x, y: pen.y, gx, gy }); wake(); };
const nextUp = () => take(board, members());
const scale = () => clamp(Math.min(W, H) / 1000, 0.55, 1.15);

function appear(k) { // 編成順に1人ずつ登場する
  const { name, write, skills } = OPERATORS[k.op];
  now = held = k; lastCast = performance.now();
  line = skills[k.skill][1] || pick(write, line);
  team.times[k.op]++;
  canvas.dataset.now = `${name} ${skills[k.skill][0]} 型${k.form + 1}`;
}
export const casting = () => (theme === 'ops' ? now : null);
export const tell = (k, text) => { if (now === k && text) line = text; }; // 技が当たったら、セリフを効果の説明に替える
let onHit = () => {};
export const hits = fn => { onHit = fn; }; // 技が当たった瞬間に呼ぶ。帯の出る大技は play() を呼んだ側が受け持つ
function fire(more) { // 構えた技を、書いた所から出す
  const k = held, u = scale();
  if (k && !more.grand) setTimeout(onHit, (peak(k) - 0.1) * 1000, k.skill === OPERATORS[k.op].skills.length - 1 ? 'wide' : 'small', k);
  held = null; lastCast = performance.now();
  if (k && !calm.matches && g) launch(k, 165 * u, 235 * u, 130 * u, more);
}
function step(at) {
  frame = 0;
  if (!g?.ready || !W) return;
  if (!onBeat(at)) { frame = requestAnimationFrame(step); return; }
  if (before) { // 続けて重ければ、絵の細かさを下げる
    slow = at - before > 24 ? slow + 1 : Math.max(0, slow - 2);
    if (slow > 40 && stats.q > 0.6) { stats.q *= 0.75; slow = 0; }
  }
  const dt = before ? Math.min(0.1, (at - before) / 1000) : 0.016;
  before = at;
  strong += ((writing ? 0 : 1) - strong) * Math.min(1, dt * 7);
  live = live.filter(p => at - p.t0 < length(p.k) * 1000);
  path = path.filter(p => at - p.t0 < 1000);
  if (theme === 'ops' && pen && writing && members().length) {
    if (!held && at - lastCast > REST_MS * peek(board, members()).pace) appear(cast(nextUp())); // 名前とセリフは先に出し、技は書き終わりを待つ
    else if (held && at - lastCast > LONG - REST_MS) fire(written());
  }
  if (g.fresh) mapped = g.fresh = false; // 取り上げられた描画先が戻った
  remap();
  g.begin(W, H, stats.q);
  stats.parts = 0;
  const u = scale(), X = x => x * view.s + view.x, Y = y => y * view.s + view.y, v = [view.s, view.x, view.y, PAGE_W, PAGE_H];
  const mix = (a, b, k) => a + (b - a) * k, low = [mix(mix(0.93, 0, power ** 0.5), 0.02, strong), mix(mix(0.97, 0.42, power), 0.5, strong), mix(0.4 * (1 - power * 0.5), 0, strong), pen ? X(pen.x) : 0, pen ? Y(pen.y) : 0, pen ? 0.7 * (1 - strong) : 0];
  const cap = mix(Math.min(1, power * 4), 1, strong);
  // 画面全体の演出。技の下に敷く。字の近くでは強く透かして、細い線が書いた線と紛れないようにする
  const spot = p => ({ x: X(p.x), y: Y(p.y), gx: X(p.gx), gy: Y(p.gy), a: p.a, flow: p.flow, grand: p.grand, glyph: p.glyph, path: p.path?.map(([x, y]) => [X(x), Y(y)]) }), wide = live.filter(p => p.k.skill);
  const over = { add: g.add, ripple() {} };
  if (cap > 0.01) for (const p of wide) {
    const t = Math.max(0, at - p.t0) / 1000;
    if (!flat) draw({ add() {}, ripple: g.ripple }, p.k, spot(p), t, u); // 方眼の波は紙を描き直すので、技の分も先に済ませる
    draw(flat ? over : g, p.k, spot(p), t, u, [0, 0, W, H]);
    stats.parts += g.count;
    g.flush(palette(p.k), v, [low[0], low[1], mix(0.86, 0.6, strong), low[3], low[4], low[5]], cap);
  }
  if (cap > 0.01) for (const pal of new Set([...path.map(p => SCENES[p.op].pal), ...live.map(p => palette(p.k))])) {
    for (const p of path) if (SCENES[p.op].pal === pal) drawTrail(g, p.op, { x: X(p.x), y: Y(p.y), a: p.a, b: p.b, l: p.l * view.s, i: p.i }, (at - p.t0) / 1000, u);
    for (const p of live) if (palette(p.k) === pal) draw(p.k.skill || flat ? over : g, p.k, spot(p), Math.max(0, at - p.t0) / 1000, u);
    stats.parts += g.count;
    g.flush(pal, v, low, cap);
  }
  if (!frame && (live.length || path.length || (theme === 'ops' && writing && members().length))) frame = requestAnimationFrame(step); // appear() が先に予約していることがある。二重に回さない
}

// ---------- 書いた線の形 ----------
let stroke = [], recent = []; // いまの1画の点、直前の3画
// 直前の3画（4秒以内）を、1辺1の枠に収める
function written() {
  const at = performance.now(), use = recent.filter(r => at - r.at < 4000);
  if (!use.length) return {};
  const all = use.flatMap(r => r.path), [x0, x1, y0, y1] = [0, 0, 1, 1].map((k, i) => (i % 2 ? Math.max : Math.min)(...all.map(p => p[k]))), z = Math.max(x1 - x0, y1 - y0) || 1;
  return { a: use[use.length - 1].a, glyph: use.map(r => r.path.map(([x, y]) => [(x - (x0 + x1) / 2) / z, (y - (y0 + y1) / 2) / z])) };
}

// ペンが動いた（ページ座標）
export function move(x, y) {
  const at = performance.now(), first = !writing || !pen;
  writing = true;
  if (theme === 'off' || !g) { pen = { x, y, a: 0 }; return; }
  const d = first || !pen ? 0 : Math.hypot(x - pen.x, y - pen.y);
  if (d) mark(pen.x, pen.y, x, y);
  went += d * view.s;
  const e = stroke[stroke.length - 1]; if (!e || Math.hypot(x - e[0], y - e[1]) * view.s > 3) stroke.push([x, y]);
  if (pen && !first && Math.hypot(x - pen.px, y - pen.py) * view.s < 10) { pen.x = x; pen.y = y; return; }
  const a = pen && !first ? Math.atan2(y - pen.py, x - pen.px) : pen?.a ?? 0;
  const l = pen && !first ? Math.hypot(x - pen.px, y - pen.py) : 0, b = went > l * view.s + 1 ? pen.a : a;
  pen = { x, y, px: x, py: y, a };
  if (theme === 'ops' && now && !first) path.push({ x, y, a, b, l, i: dots++, t0: at, op: now.op });
  wake();
}
// 1画の始まりと終わり。書き終わるたびに、いまの人が通常攻撃をする
export function down(x, y) { if (pen) { pen.x = pen.px = x; pen.y = pen.py = y; } went = 0; stroke = []; move(x, y); }
export function lift() {
  const at = performance.now(), u = scale();
  if (theme !== 'ops' || !g || !now || !pen || calm.matches || went < 14) return;
  const path = resample(stroke, 260 / view.s, 14), a = heading(path, 12 / view.s);
  recent = [...recent, { path, a, at }].slice(-3);
  const [x0, x1, y0, y1] = [0, 0, 1, 1].map((k, i) => (i % 2 ? Math.max : Math.min)(...path.map(p => p[k])));
  steps = [...steps, [(x0 + x1) / 2, (y0 + y1) / 2, Math.max(x1 - x0, y1 - y0)]].slice(-24);
  const next = flowOf(steps, flow);
  if (next !== flow) flow = localStorage.flow = next;
  if (held) { fire({ ...written(), path }); lastHit = at + 350; return; } // 技が主役の間、通常攻撃は控える
  if (at - lastHit < (SCENES[now.op].blade ? 60 : 420)) return; // 斬る人は1画ごとに斬る。「t」なら横、縦の順
  lastHit = at;
  launch(cast(now.op, 0), 105 * u, 140 * u, 70 * u, { path, a });
}
export function rest() { writing = false; }

let showing = [], slicing = 0; // 出ている帯の動きと、帯を切るまでのタイマー
export function clear() { // ペンが触れたとき
  clearTimeout(slicing);
  for (const a of showing) a.cancel();
  showing = [];
  document.querySelector('.sliced')?.remove(); $('cut').style.clipPath = '';
  $('fxLayer').hidden = true; // 重ねたままにしないほうが、書くときの合成が軽い
  if (theme !== 'ops') live = [];
}
export function stop() {
  clear();
  live = []; path = []; recent = []; steps = []; held = null; lastCast = -1e9; now = null; writing = false; pen = null;
  cancelAnimationFrame(frame);
  frame = 0; stats.parts = 0;
  if (g?.ready && W) g.begin(W, H, stats.q);
}

// ---------- 上のバー ----------
const icon = d => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
const VERBS = ['執筆中', '熟考中', '走り書き中', '清書中', 'ひらめき中', 'インク充填中'];
const WORDS = [[3000, '爆書き！！'], [1000, '止まらない！'], [300, 'いい調子！'], [100, 'ノッてきた！'], [0, 'さあ書こう！']];
const SPIN = [...'·✢✳✶✻✽'];
let badge = '', verb = VERBS[0];

// いま効いている効果の印。同じ印は使い回し、新しく付いたものだけ弾ませる（index.html の #buffs i）
function chips(list) {
  const box = $('buffs');
  for (const el of [...box.children]) if (!list.some(x => x[0] === el.dataset.k)) el.remove();
  list.forEach(([k, v, n], i) => {
    let el = [...box.children].find(x => x.dataset.k === k);
    if (!el) { el = document.createElement('i'); el.dataset.k = k; el.append(document.createElement('b'), '', document.createElement('small')); el.firstChild.textContent = k; }
    if (box.children[i] !== el) box.insertBefore(el, box.children[i] ?? null);
    if (el.childNodes[1].data !== v) el.childNodes[1].data = v;
    if (el.lastChild.textContent !== String(n)) el.lastChild.textContent = n;
  });
}

// run = ひと続きの書き込み（なければ null）、ready = 大きな演出が待っている、five = 5時間枠の使用率
export function hud(run, ready, five, total, status) {
  $('usage').dataset.fx = theme;
  $('charge').style.transform = `scaleX(${theme === 'off' ? 0 : ready ? 1 : total % CHARGE / CHARGE})`;
  $('charge').classList.toggle('ready', ready);
  let m = '', label = '', text = '', color = '';
  if (theme === 'ops') {
    const id = now?.op ?? members()[0], o = OPERATORS[id];
    if (o) {
      color = o.pal[2]; m = icon(o.icon);
      label = `${o.name} LV${level(team.times[id])}${now ? ` · ${o.skills[now.skill][0]}` : ''}`;
      text = now ? line : o.write[0];
    } else [label, text] = ['隊員がいません', '右の「編成」から選んでください'];
  } else if (theme === 'arcade') {
    label = `${run?.strokes ?? 0} COMBO`; text = WORDS.find(w => (run?.tokens ?? 0) >= w[0])[1];
  } else if (theme === 'term') {
    const busy = run && Date.now() - run.last < 2500;
    if (!busy) verb = pick(VERBS);
    text = busy ? `${SPIN[Math.floor(Date.now() / 130) % SPIN.length]}︎ ${verb}… (${Math.round((run.last - run.start) / 1000)}秒 · ↓ ${fmt(run.shown)} tokens)` : '> _';
  } else if (theme === 'ink') {
    const rest = Math.max(0, Math.ceil(100 - five)), h = 11 * rest / 100;
    m = `<svg viewBox="0 0 24 24"><rect x="6" y="${20 - h}" width="12" height="${h}" fill="currentColor" stroke="none"/><path d="M9 3h6v4l3 2v12H6V9l3-2z"/></svg>`;
    label = 'インクの残り'; text = `${rest}%`;
  }
  $('bar').style.setProperty('--fx', color);
  if (m !== badge) $('hudMark').innerHTML = badge = m;
  put('hudLabel', label); put('hudLine', text);
  chips(theme === 'ops' ? status : []);
}

// ---------- ペンが止まったときの大きな演出 ----------
// 当たるまでの時間（ミリ秒）を返す。出せなかったら false。low = 直前に書いた場所が画面の上のほうなら、下に出す
export function play(kind, info, low) {
  clear();
  if (theme === 'off' || (theme === 'ops' && !members().length)) return false;
  const over = kind === 'limit', ms = over ? 2600 : 2000, box = $('cut'), at = over ? 1700 : CUT;
  let o = null, k = null;
  if (theme === 'ops') {
    const op = over && now ? now.op : nextUp();
    o = OPERATORS[op];
    k = cast(op, (!over && team.skill[op]) || Math.max(1, o.skills.length - 1 - (over ? 0 : Math.floor(Math.random() * 2))));
    live = [];
    pen ??= { x: PAGE_W / 2, y: PAGE_H / 2, a: 0 };
    appear(k); fire({ ...written(), grand: true, wait: calm.matches ? 0 : at - (peak(k) - 0.1) * 1000 }); // 帯が切れる瞬間に、技が当たる
  }
  const [mk, title, sub, talk] = {
    ops: () => [icon(o.icon), over ? '理性 枯渇' : o.skills[k.skill][0], over ? `${info.name}制限 到達` : o.en, `「${over ? o.limit : o.skills[k.skill][1]}」`],
    arcade: () => ['', over ? `${info.name}制限 到達！` : pick(['爆書き！！', '止まらない！', '超消費！！', 'キマった！']), over ? 'LIMIT BREAK' : `+${fmt(CHARGE)} TOKENS`, ''],
    term: () => ['', over ? '● Limit reached' : '● Write(note.md)', '', over ? `⎿ ${info.name}制限に達しました · ${info.reset}に回復` : `⎿ +${fmt(CHARGE)} tokens · 累計 ${fmt(info.total)}`],
    ink: () => ['', over ? `${info.name}分のインクを使い切りました` : 'インクを一瓶ぶん使いました', '', over ? `${info.reset}に満タンに戻ります` : `累計 ${fmt(info.total)} tokens`],
  }[theme]();
  $('cutMark').innerHTML = mk;
  put('cutTitle', title); put('cutSub', sub); put('cutTalk', talk);
  $('fxLayer').hidden = false;
  $('fxLayer').style.setProperty('--fx', o?.pal[2] ?? '');
  $('fxLayer').style.setProperty('--deep', o?.pal[1] ?? '');
  box.dataset.en = o?.en ?? '';
  box.className = `${theme}${low ? ' low' : ''}`;
  if (theme === 'ops' && !calm.matches) { slash(box, at); return at; }
  const enter = calm.matches ? 'none' : { arcade: 'scale(2.5)', term: 'translateY(12px)', ink: 'none' }[theme];
  const show = box.animate([{ opacity: 0, transform: enter }, { opacity: 1, transform: 'none', offset: 0.1 }, { opacity: 1, transform: 'none', offset: 0.85 }, { opacity: 0, transform: 'none' }], { duration: ms, easing: 'ease-out' });
  show.onfinish = clear; showing = [show];
  if (REST[theme] && g && !calm.matches) { pen ??= { x: PAGE_W / 2, y: PAGE_H / 2, a: 0 }; launch({ rest: theme, form: 0, seed: Math.floor(Math.random() * 1e6) }, 190, 270, 150); }
  return 600;
}
// 作戦の帯。一瞬で走り込み、名前を見せ、at で斜めの一閃に切られて上下に分かれる
const CUT = 850;
function slash(box, at) {
  const h = box.offsetHeight, w = box.offsetWidth, layer = $('fxLayer'), IN = 'cubic-bezier(.05,.9,.1,1)', x = v => `translateX(${v * flow}px)`;
  const run = (el, frames, duration, delay = 0, more = {}) => { const a = el.animate(frames, { duration, delay, fill: 'both', ...more }); showing.push(a); return a; };
  layer.style.setProperty('--cut', `${box.offsetTop + h / 2}px`);
  run(box, [{ transform: `translateX(${-110 * flow}%)` }, { transform: 'none' }], 170, 0, { easing: IN });
  // 文字は帯より遅れて飛び込み、止まりきらずに少しずつ流れる
  for (const [id, from, wait] of [['cutMark', -160, 40], ['cutSub', -240, 60], ['cutTitle', -420, 80], ['cutTalk', -160, 130]])
    run($(id), [{ transform: x(from), opacity: 0, easing: IN }, { transform: x(-20), opacity: 1, offset: 180 / (at - wait) }, { transform: 'none', opacity: 1 }], at - wait, wait);
  run(box, [{ transform: x(160) + ' translateY(-50%)' }, { transform: 'translateY(-50%)' }], at, 0, { pseudoElement: '::after', easing: 'cubic-bezier(.05,.7,.4,1)' });
  // 一閃
  const turn = 'translateY(-50%) rotate(-11deg)';
  run(layer, [{ transform: `${turn} scale(0,1)`, opacity: 1, easing: IN }, { transform: `${turn} scale(1,1)`, opacity: 1, offset: 0.3 }, { transform: `${turn} scale(1,0)`, opacity: 1 }], 300, at - 60, { pseudoElement: '::after' });
  run(layer, [{ opacity: 0 }, { opacity: 0.62, offset: 0.25 }, { opacity: 0 }], 200, at - 50, { pseudoElement: '::before' });
  slicing = setTimeout(() => {
    const low = box.cloneNode(true), k = Math.tan(11 * Math.PI / 180) * w / 2, y = v => `${v}px`;
    low.classList.add('sliced'); layer.append(low);
    // 一閃と同じ傾きで切る
    box.style.clipPath = `polygon(0 -20px,100% -20px,100% ${y(h / 2 - k)},0 ${y(h / 2 + k)})`; low.style.clipPath = `polygon(0 ${y(h / 2 + k)},100% ${y(h / 2 - k)},100% ${y(h + 20)},0 ${y(h + 20)})`;
    for (const [el, m] of [[box, 1], [low, -1]]) { const a = run(el, [{ transform: 'none', opacity: 1, easing: 'cubic-bezier(.1,.8,.3,1)' }, { transform: `translate(${m * 26}px,${-m * 9}px)`, opacity: 1, offset: 0.42, easing: 'cubic-bezier(.6,0,.9,.4)' }, { transform: `translate(${m * w * 1.1}px,${-m * w * 0.21}px)`, opacity: 1 }], 360); if (m > 0) a.onfinish = clear; }
  }, at);
}

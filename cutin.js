// ペンが止まったときのカットイン。「時刻 t（秒）から1コマが決まる」関数 draw() で描くので、止めて確かめられる。
// 流れ: 一筆の線が走る → 線が開いて帯になる → 紋章が描かれ、技の名前が1字ずつ叩きつけられる → at で職業ごとの切れ方で砕け、画面の技とダメージが同時に当たる
import { rng } from './parts.js';

const { sin, cos, min, max, PI } = Math, TAU = PI * 2;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v)), out = k => 1 - (1 - clamp(k)) ** 3, hard = k => 1 - (1 - clamp(k)) ** 5, back = k => { k = clamp(k) - 1; return 1 + 2.4 * k ** 3 + 1.4 * k ** 2; };
const JP = '"Hiragino Sans","Yu Gothic UI",system-ui,sans-serif', EN = '"Avenir Next Condensed",Bahnschrift,"Arial Narrow",system-ui,sans-serif';
const DARK = '#0a0c12', GOLD = ['#7a5212', '#e0a526', '#fff0b8'];
// 職業ごとの切れ方と、紋章の後ろの陣
const STYLE = { 先鋒: 'blade', 前衛: 'blade', 特殊: 'claw', 重装: 'wall', 狙撃: 'shot', 術師: 'rune', 補助: 'rune', 医療: 'slat' };
export const END = 0.5; // at のあと、砕けた帯が消えるまで
const TILT = -0.085;
const tall = H => clamp(H * 0.31, 168, 300), THICK = 0.64; // ふだんの帯の高さと、重ねた帯も入れた、中心から端まで（高さの何倍か）

// 帯を出す所。書いた所には絶対に重ねない。そのうえで、技の名前が紙の上に収まり、数字・書いた字になるべく重ならず、なるべく大きく出せる所を選ぶ。{ cy, h } を返す
// pen, num = 避ける所 [x, y, 幅, 高さ]、room = 紙の見えている [上端, 下端]（道具バーは帯より手前にある）、ink(x, y, 幅, 高さ) = そこに字がある割合（0〜1）
export function berth(W, H, flow, { pen, num, room, ink }) {
  const slope = Math.tan(TILT) * flow, N = 6, full = tall(H);
  let best = null, least = Infinity;
  for (const k of [1, 0.9, 0.8, 0.7, 0.6, 0.5]) for (let h = full * k, e = h * THICK + 8, cy = room[0]; cy < room[1]; cy += 8) {
    const mid = x => cy + (x - W / 2) * slope, hit = b => (b ? max(...[b[0], b[0] + b[2]].map(x => min(b[1] + b[3], mid(x) + e) - max(b[1], mid(x) - e)), 0) / b[3] : 0);
    const ends = [mid(W * 0.08), mid(W * 0.92)], out = max(0, room[0] + h / 2 - min(...ends), max(...ends) + h / 2 - room[1]) / h;
    let used = 0;
    for (let i = 0; i < N; i++) used += ink(i * W / N, mid((i + 0.5) * W / N) - e, W / N, e * 2) / N;
    const near = pen ? 60 / (60 + Math.abs(cy - pen[1] - pen[3] / 2)) : Math.abs(cy / H - 0.5), cost = hit(pen) * 100 + hit(num) * 1.5 + used * 4 + (1 - k) * 1.2 + out * 20 + near * 0.3;
    if (cost < least) { least = cost; best = { cy, h }; }
  }
  return best;
}

// 帯（中心が原点、幅 2L、高さ h）を切る線。[通る点x, y, 角度]
function lines(style, L, h, R) {
  const many = (n, f) => Array.from({ length: n }, (_, i) => f(i, n > 1 ? i / (n - 1) * 2 - 1 : 0));
  if (style === 'claw') return many(4, (i, k) => [k * L * 0.34, 0, -0.95]);
  if (style === 'wall') return many(6, (i, k) => [k * L * 0.72, 0, PI / 2 + k * 0.1]);
  if (style === 'shot') return many(6, i => [L * 0.16, -h * 0.05, i * PI / 6 + R() * 0.25]);
  if (style === 'rune') return many(9, (i, k) => [k * L * 0.9, 0, i % 2 ? 1.05 : -1.05]);
  if (style === 'slat') return many(5, (i, k) => [0, k * h * 0.5, 0.02]);
  return [[0, 0, -0.16], [-L * 0.28, 0, 0.5], [L * 0.36, 0, -0.62]];
}
// 多角形を直線で2つに分ける
function split(poly, [px, py, a]) {
  const nx = -sin(a), ny = cos(a), d = poly.map(([x, y]) => (x - px) * nx + (y - py) * ny), A = [], B = [];
  poly.forEach((p, i) => {
    const j = (i + 1) % poly.length, q = poly[j];
    (d[i] >= 0 ? A : B).push(p);
    if ((d[i] >= 0) !== (d[j] >= 0)) { const k = d[i] / (d[i] - d[j]), m = [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; A.push(m); B.push(m); }
  });
  return [A, B].filter(x => x.length > 2);
}

const path = (c, P) => { c.beginPath(); for (const [x, y] of P) c.lineTo(x, y); c.closePath(); };
const slab = (c, x0, x1, y, h, color, skew = 0.35) => { path(c, [[x0 + h * skew, y - h / 2], [x1 + h * skew, y - h / 2], [x1 - h * skew, y + h / 2], [x0 - h * skew, y + h / 2]]); c.fillStyle = color; c.fill(); };
const spindle = (c, x, y, a, l, w, color) => { c.save(); c.translate(x, y); c.rotate(a); path(c, [[-l, 0], [0, -w], [l, 0], [0, w]]); c.fillStyle = color; c.fill(); c.restore(); };
// 紋章の後ろの陣。描かれていく（k = 0〜1）
function sign(c, style, r, t, k, color, light) {
  const arc = (R, from, to, w, ink = color) => { c.beginPath(); c.arc(0, 0, R, from, to); c.lineWidth = w; c.strokeStyle = ink; c.stroke(); };
  const ngon = (R, n, a, w, ink = color) => { c.beginPath(); for (let i = 0; i <= n * k; i++) c.lineTo(cos(a + i * TAU / n) * R, sin(a + i * TAU / n) * R); c.lineWidth = w; c.strokeStyle = ink; c.stroke(); };
  const spin = t * 0.5;
  for (let i = 0; i < 48 * k; i++) { const a = spin + i * TAU / 48, R = r * (i % 4 ? 0.97 : 0.92); c.beginPath(); c.moveTo(cos(a) * R, sin(a) * R); c.lineTo(cos(a) * r, sin(a) * r); c.lineWidth = i % 4 ? 1 : 2; c.strokeStyle = light; c.stroke(); } // 目盛り
  arc(r * 1.06, -spin, -spin + TAU * k, 1.5);
  if (style === 'shot') { for (let i = 0; i < 4; i++) { const a = i * PI / 2; c.beginPath(); c.moveTo(cos(a) * r * 0.55, sin(a) * r * 0.55); c.lineTo(cos(a) * r * (0.55 + 0.75 * k), sin(a) * r * (0.55 + 0.75 * k)); c.lineWidth = 3; c.strokeStyle = light; c.stroke(); } arc(r * 0.72, spin * 2, spin * 2 + TAU * 0.8 * k, 2.5); }
  else if (style === 'rune') { ngon(r * 0.9, 6, spin, 2); ngon(r * 0.9, 6, spin + PI / 6, 2); ngon(r * 0.78, 3, -spin, 1.2, light); arc(r * 0.66, 0, TAU * k, 1); }
  else if (style === 'wall') { ngon(r * 0.94, 6, PI / 6, 5); ngon(r * 0.8, 6, PI / 6, 1.5, light); }
  else if (style === 'slat') { for (let i = 0; i < 4; i++) arc(r * 0.86, i * PI / 2 + 0.2 + spin, i * PI / 2 + 0.2 + spin + (PI / 2 - 0.4) * k, 6, i % 2 ? light : color); }
  else if (style === 'claw') for (let i = -1; i < 2; i++) spindle(c, i * r * 0.34, 0, -1.05, r * 1.15 * k, 4, i ? color : light);
  else { spindle(c, 0, 0, -0.72, r * 1.35 * k, 5, color); spindle(c, 0, 0, 0.9, r * 1.15 * k, 3, light); arc(r * 0.84, spin, spin + TAU * 0.6 * k, 3); }
}

// f = { title, en, tag, talk, icon, pal: [暗, 主, 明], job, hero（技の絵）, flow（1 = 右へ）, cy, h（berth が決めた所。なければ画面の中ほど）, pen: [x, y]（書いた所）, at, rank（0〜2）, top（最大まで育っている） }
function band(c, W, H, f, t) { // 帯の中身。原点は帯の中心、傾きは付いた状態で呼ぶ
  const { L, h, u, flow } = f, pal = f.top ? [f.pal[0], f.pal[1], GOLD[2]] : f.pal, R = rng(7), [dark, main, light] = pal, trim = f.top ? GOLD[1] : main;
  const open = back((t - 0.05) / 0.17) * (1 - 0.1 * clamp((t - f.at + 0.07) / 0.07)), hh = h * open, slide = (from, k) => -flow * (L * 2.2) * (1 - hard(k)) + from;
  if (hh < 2) return;
  const X = v => v * flow; // 書き進む向きに合わせて左右を入れ替える
  // 紙を重ねたような、色の違う帯
  slab(c, -L + slide(0, t / 0.16), L + slide(0, t / 0.16), -h * 0.13 * open, hh * 1.02, trim);
  slab(c, -L - slide(0, (t - 0.03) / 0.18), L - slide(0, (t - 0.03) / 0.18), h * 0.12 * open, hh * 1.02, light);
  c.save();
  path(c, [[-L, -hh / 2], [L, -hh / 2], [L, hh / 2], [-L, hh / 2]]); c.clip();
  c.fillStyle = DARK; c.fillRect(-L, -hh / 2, L * 2, hh);
  let g = c.createRadialGradient(X(L * 0.42), 0, 0, X(L * 0.42), 0, L * 0.75);
  g.addColorStop(0, `${main}c0`); g.addColorStop(0.5, `${dark}b0`); g.addColorStop(1, `${dark}00`);
  c.fillStyle = g; c.fillRect(-L, -hh / 2, L * 2, hh);
  // 大きな名前。線だけで、ゆっくり逆へ流れる
  c.font = `italic 900 ${f.bigSize}px ${EN}`; c.textAlign = flow > 0 ? 'right' : 'left'; c.textBaseline = 'middle';
  const ex = X(L * 0.93 - t * 46 * u);
  c.globalAlpha = 0.16; c.fillStyle = light; c.fillText(f.sub, ex, h * 0.05); c.globalAlpha = 0.5; c.lineWidth = 1.4; c.strokeStyle = light; c.strokeText(f.sub, ex + 10 * u, h * 0.05 + 7 * u); c.globalAlpha = 1;
  if (f.hero) { // その人の技の絵
    const w = h * 3, z = 1.16 - 0.14 * out(t / f.at), k = out((t - 0.1) / 0.2);
    c.globalCompositeOperation = 'screen'; c.globalAlpha = k;
    c.save(); c.translate(X(L * 0.43 + 90 * u * (1 - k) - t * 24 * u), 0); c.scale(z * flow, z); c.drawImage(f.hero, -w / 2, -h * 0.86, w, h * 1.64); c.restore();
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  }
  g = c.createLinearGradient(X(-L), 0, X(L * 0.3), 0); g.addColorStop(0, DARK); g.addColorStop(0.62, `${DARK}d8`); g.addColorStop(1, `${DARK}00`); // 名前の下は暗くして読ませる
  c.fillStyle = g; c.fillRect(-L, -hh / 2, L * 2, hh);
  // 速さの線。はじめは速く、だんだん落ち着く
  const went = 900 * out(t / 0.5) + t * 260;
  for (let i = 0; i < 34; i++) { const y = (R() - 0.5) * h, l = (60 + R() * 300) * u, v = 0.6 + R() * 1.6, span = L * 2 + l * 2, x = ((R() * span + went * v * 1.6) % span) - L - l; c.globalAlpha = (0.16 + R() * 0.5) * (1 - 0.55 * clamp(t / 0.6)); c.fillStyle = i % 3 ? light : '#fff'; c.fillRect(X(x) - l / 2, y, l, R() < 0.2 ? 2.2 : 1); }
  c.globalAlpha = 1;
  // 紋章
  const r = h * 0.58, mx = X(f.mark), k = out((t - 0.1) / 0.32);
  c.save(); c.translate(mx, 0);
  c.save(); c.scale(flow, 1); sign(c, f.style, r * (1.25 - 0.17 * k), t, k, trim, light); c.restore();
  const s = h * 0.84 / 24, art = (dx, color, w) => { c.save(); c.translate(dx, 0); c.scale(s, s); c.translate(-12, -12); c.lineCap = c.lineJoin = 'round'; c.lineWidth = w; c.strokeStyle = color; c.setLineDash([90 * k, 200]); c.stroke(new Path2D(f.icon)); c.restore(); };
  art(5 * u * flow, main, 2.6); art(0, '#fff', 1.5);
  c.restore();
  // 端の斜線
  for (let i = 0; i < 7; i++) { c.globalAlpha = clamp((t - 0.12 - i * 0.012) / 0.05); slab(c, X(-L * 0.985) + i * 15 * u * flow - 3.5 * u, X(-L * 0.985) + i * 15 * u * flow + 3.5 * u, h * 0.4, h * 0.13, light, 0.9); }
  c.globalAlpha = 1;
  c.restore();
  // ふちの線。光が走る
  for (const [y, way] of [[-hh / 2, 1], [hh / 2, -1]]) { const p = X(way * (((t * 1.5 + 0.2) % 1.4) * 2 * L - L * 1.4)); g = c.createLinearGradient(p - L * 0.5, 0, p + L * 0.5, 0); g.addColorStop(0, `${light}90`); g.addColorStop(0.5, '#fff'); g.addColorStop(1, `${light}90`); c.fillStyle = g; c.fillRect(-L, y - 1.5, L * 2, 3); }

  // 技の名前。1字ずつ叩きつける
  const chars = [...f.title], left = f.text, size = f.size;
  c.font = `italic 900 ${size}px ${JP}`; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  let x = left;
  const base = size * 0.33;
  for (const [i, ch] of chars.entries()) {
    const w = c.measureText(ch).width * 1.02, q = (t - 0.15 - i * min(0.03, 0.26 / chars.length)) / 0.12;
    if (q > 0) {
      const z = 1 + 1.9 * (1 - hard(q)), jolt = (1 - clamp((q - 1) / 1.2)) * (q > 1 ? sin(q * 26) * 3 * u : 0);
      c.save(); c.translate(x + w / 2 + X(-70 * u * (1 - hard(q))), base + jolt); c.scale(z, z); c.translate(-w / 2, 0);
      c.globalAlpha = clamp(q * 1.5);
      c.fillStyle = trim; c.fillText(ch, 5 * u, 5 * u);
      c.lineWidth = 7 * u; c.lineJoin = 'round'; c.strokeStyle = DARK; c.strokeText(ch, 0, 0);
      g = c.createLinearGradient(0, -size * 0.85, 0, size * 0.12); g.addColorStop(0, '#fff'); g.addColorStop(0.52, '#fff'); g.addColorStop(0.53, light); g.addColorStop(1, '#fff');
      c.fillStyle = g; c.fillText(ch, 0, 0);
      const flash = 1 - clamp((q - 0.9) / 1.3); if (q > 0.9 && flash) { c.globalAlpha = flash; c.fillStyle = '#fff'; c.fillText(ch, 0, 0); }
      c.restore();
    }
    x += w;
  }
  // 名前の上: 札と名前
  const a = hard((t - 0.2) / 0.16), y1 = base - size * 1.16, tw = (c.font = `800 ${15 * u}px ${EN}`, c.measureText(f.tag).width) + 20 * u;
  c.save(); c.globalAlpha = a; c.translate(X(-60 * u * (1 - a)), 0);
  slab(c, left + 4 * u, left + 4 * u + tw, y1, 22 * u, light, 0.2); c.fillStyle = DARK; c.textBaseline = 'middle'; c.fillText(f.tag, left + 14 * u, y1 + 1);
  c.font = `italic 700 ${19 * u}px ${EN}`; c.fillStyle = '#fff'; if ('letterSpacing' in c) c.letterSpacing = `${5 * u}px`; c.fillText(f.sub, left + tw + 20 * u, y1 + 1); if ('letterSpacing' in c) c.letterSpacing = '0px';
  for (let i = 0; i < f.rank; i++) { const px = left + tw + 34 * u + f.subW + i * 20 * u; c.beginPath(); c.moveTo(px - 8 * u, y1 - 4 * u); c.lineTo(px, y1 + 5 * u); c.lineTo(px + 8 * u, y1 - 4 * u); c.lineWidth = 3 * u; c.strokeStyle = light; c.stroke(); } // 昇進の羽
  c.restore();
  // 名前の下: 線とセリフ
  const b = hard((t - 0.26) / 0.22), y2 = base + size * 0.3;
  c.fillStyle = trim; c.fillRect(left, y2, (x - left) * b, 3 * u); c.fillStyle = '#fff'; c.fillRect(left, y2, (x - left) * 0.18 * b, 3 * u);
  if (f.talk) { c.globalAlpha = clamp((t - 0.32) / 0.12); c.font = `600 ${f.talkSize}px ${JP}`; c.textBaseline = 'top'; c.lineWidth = 5; c.strokeStyle = DARK; c.strokeText(f.talk, left + 2, y2 + 10 * u); c.fillStyle = '#fff'; c.fillText(f.talk, left + 2, y2 + 10 * u); c.globalAlpha = 1; }
}

// 大きさと場所を決める。W, H = 画面
export function layout(c, W, H, f) {
  const slim = W < 620, h = f.h ?? tall(H), u = clamp(min(W, H) / 834, 0.6, 1.25) * h / tall(H), L = W * 0.56;
  const mark = slim ? f.flow * L * 0.62 : -W / 2 + h * 0.56, text = f.flow > 0 || slim ? (slim ? -W / 2 + 22 : mark + h * 0.62) : -W / 2 + 40, room = slim ? W - 44 : min(W * 0.56, W - h * 1.18 - 48); // 紋章と反対の端までに収める
  c.font = `italic 900 100px ${JP}`;
  const size = min(h * 0.47, 100 * room / (c.measureText(f.title).width * 1.02));
  c.font = `italic 700 ${19 * u}px ${EN}`;
  const subW = c.measureText(f.sub).width + f.sub.length * 5 * u;
  c.font = `italic 900 100px ${EN}`;
  const bigSize = Math.max(h * 0.5, min(h * 1.22, 100 * L * 1.8 / c.measureText(f.sub).width));
  c.font = `600 100px ${JP}`;
  const talkSize = min(20 * u, 100 * room / (c.measureText(f.talk || 'あ').width || 1));
  const cy = f.cy ?? clamp(H * 0.5, 120 + h * 0.8, H - h);
  return Object.assign(f, { W, H, u, h, L, cy, style: STYLE[f.job] ?? 'blade', size, subW, bigSize, talkSize, text, mark });
}
// 画面全体にかける色。書いた所のまわりには、かけない
function veil(c, { W, H, pen }, rgb, a) {
  c.save();
  if (pen) {
    const g = c.createRadialGradient(0, 0, 90, 0, 0, 330);
    g.addColorStop(0, `rgba(${rgb},0)`); g.addColorStop(1, `rgba(${rgb},${a})`);
    c.fillStyle = g; c.translate(...pen); c.scale(2.4, 1); c.fillRect(-W, -H, W * 2, H * 2);
  } else { c.fillStyle = `rgba(${rgb},${a})`; c.fillRect(0, 0, W, H); }
  c.restore();
}
// 1コマ。t = 始まってからの秒
export function draw(c, f, t) {
  const { W, H, L, h, cy, at, flow, u } = f, tilt = TILT * flow;
  c.clearRect(0, 0, W, H);
  const into = draw => { c.save(); c.translate(W / 2, cy); c.rotate(tilt); draw(); c.restore(); };
  const dim = t < at ? 0.3 * clamp(t / 0.1) : 0.3 * (1 - clamp((t - at - 0.06) / 0.3));
  if (dim) veil(c, f, '8,10,16', dim);
  if (t < at) {
    into(() => {
      const jolt = t > 0.15 && t < 0.5 ? sin(t * 190) * 5 * u * (1 - (t - 0.15) / 0.35) : 0;
      c.translate(0, jolt);
      if (t < 0.24) spindle(c, flow * L * (-1 + 2 * hard(t / 0.1)) * 0.5, 0, 0, L * 1.3, 5 * u * (1 - clamp((t - 0.1) / 0.14)) + 0.5, '#fff'); // 一筆
      band(c, W, H, f, t);
    });
  } else {
    if (!f.snap) { // 切れる直前の絵を1枚にして、欠片に分ける
      const s = f.snap = document.createElement('canvas'), m = c.getTransform(), g = s.getContext('2d');
      f.px = m.a; s.width = Math.ceil(L * 2 * m.a); s.height = Math.ceil(h * 2 * m.a); g.setTransform(m.a, 0, 0, m.a, s.width / 2, s.height / 2);
      band(g, W, H, f, at - 0.0701);
      const R = rng(3), off = f.pen ? Math.sign(cy - f.pen[1]) : 0; let all = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [x * L * 1.2, y * h * 0.66]); all = [all];
      for (const l of lines(f.style, L, h * 1.2, R)) all = all.flatMap(p => split(p, flow > 0 ? l : [-l[0], l[1], -l[2]]));
      f.shards = all.map(P => { const g = P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]), o = Math.atan2(g[1] * 2.2, g[0] - flow * L * 0.1); return { P, g, vx: cos(o) * (0.5 + R() * 0.6) + flow * 0.35, vy: off ? off * (0.15 + Math.abs(sin(o)) * (0.4 + R() * 0.6)) : sin(o) * (0.5 + R() * 0.7), spin: (R() - 0.5) * 1.5, wait: R() * 0.03 }; });
    }
    const s = t - at;
    into(() => { for (const { P, g, vx, vy, spin, wait } of f.shards) {
      const gap = 12 * u * out(s / 0.07), k = clamp((s - 0.07 - wait) / (END - 0.1)), go = k * k * (0.5 + k), a = 1 - clamp((k - 0.45) / 0.5);
      if (a <= 0) continue;
      c.save(); c.globalAlpha = a; c.translate(g[0] + vx * (gap + go * W * 0.75), g[1] + vy * (gap + go * H * 0.6)); c.rotate(spin * go); c.scale(1 - 0.35 * go, 1 - 0.35 * go); c.translate(-g[0], -g[1]);
      path(c, P); c.save(); c.clip(); c.drawImage(f.snap, -L, -h, L * 2, h * 2); c.restore();
      c.lineWidth = 2; c.strokeStyle = '#fff'; c.globalAlpha = a * (1 - clamp(s / 0.3)); c.stroke(); c.restore();
    } });
  }
  // 一閃。切れる線を、少しずつずらして走らせる
  if (t > at - 0.075 && t < at + 0.16) into(() => lines(f.style, L, h * 1.2, rng(3)).forEach(([x, y, a], i) => { const p = clamp((t - at + 0.075 - i * 0.01) / 0.05), w = (1 - clamp((t - at) / 0.16)) * 7 * u; if (p) { const l = (f.style === 'wall' || f.style === 'claw' || f.style === 'rune' ? h * 1.5 : L * 1.25) * hard(p), A = flow > 0 ? a : -a; spindle(c, x * flow, y, A, l, w * 2.6, `${f.pal[1]}a0`); spindle(c, x * flow, y, A, l, w, '#fff'); } }));
  // 当たりの一瞬
  const s = t - at;
  if (s >= 0 && s < 0.13) veil(c, f, ...(s < 0.034 ? ['8,10,16', 0.72] : ['255,255,255', 0.5 * (1 - (s - 0.034) / 0.096)]));
}

let frame = 0;
export function stop(canvas) { cancelAnimationFrame(frame); frame = 0; canvas.hidden = true; }
// 始める。done = 消え終わったとき
export function run(canvas, info, done) {
  stop(canvas);
  canvas.hidden = false;
  const W = innerWidth, H = innerHeight, q = min(1.5, devicePixelRatio || 1), c = canvas.getContext('2d');
  canvas.width = Math.round(W * q); canvas.height = Math.round(H * q);
  c.setTransform(q, 0, 0, q, 0, 0);
  const f = layout(c, W, H, { ...info }), t0 = performance.now(), step = () => {
    const t = (performance.now() - t0) / 1000;
    if (t > f.at + END) { stop(canvas); return done(); }
    frame = requestAnimationFrame(step);
    draw(c, f, t);
  };
  step();
}

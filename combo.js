// コンボの数字（index.html の #combo）。速く書いても遅れないよう、書いた分も技のダメージもその場で足す。待たせない、ためない。
// 文字は、色が変わったときに一度だけ絵にしておく。毎コマは貼るだけなので、書く線がかくつかない
import { onBeat } from './core.js';

const box = document.getElementById('combo'), c = box.getContext('2d');
const still = matchMedia('(prefers-reduced-motion:reduce)');
const EM = 72, TOP = 112, CHARS = [...'0123456789,COMB'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), out = t => 1 - (1 - t) ** 3, rnd = (a, b) => a + Math.random() * (b - a);
// 赤いダメージ: 数字の高さ、出た瞬間の倍率、消えるまでの秒、合計のはね方、火花の数
const HIT = { write: [20, 1.5, 0.8, 0, 0], small: [28, 1.7, 1, 0.14, 12], wide: [36, 1.9, 1.15, 0.24, 28], grand: [48, 1.9, 1.5, 0.36, 50] };
const BEAT = 120, LONG = 400; // 書いた分を合計に足す間隔と、線を切らずに書き続けたときに赤い数字を出す間隔（ミリ秒）

let pal = null, art = {}, spare = {}, wide = {}, next = null, todo = 0, cap = 0, D = 1, W = 0, H = 0, unit = 1;
const ghost = document.createElement('canvas'), gc = ghost.getContext('2d');
let goal = 0, rest = 1, bar = 1, extra = 0, stock = 0, places = [], pops = [], red = {}, poppedAt = 0, label = 1, carry = 0, spin = 1, bits = [], wave = null, punch = 0, sheen = 1, big = 1, toldAt = 0, frame = 0, before = 0;

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, k) => { const A = rgb(a), B = rgb(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k))})`; };

// 1文字につき2枚。白い縁取りと、面 = 本家の画面のような平らな濃い字に、足もとだけその人の色
// 色が変わるときは、裏の1組に数文字ずつ描いてから、いっせいに入れ替える
function paintGlyphs(pal, chars) {
  const pad = 14, size = EM * 1.3 * unit * D; // 1.3 = いちばん大きくなったときもぼけない細かさ
  const font = `${size}px Combo`, k = size / EM;
  c.font = font;
  cap = c.measureText('0').actualBoundingBoxAscent / k;
  for (const ch of chars) {
    wide[ch] = c.measureText(ch).width / k;
    spare[ch] = [0, 1].map(layer => {
      const e = spare[ch]?.[layer].e ?? document.createElement('canvas'), w = wide[ch] + pad * 2, h = cap + pad * 2 + 12;
      e.width = Math.ceil(w * k); e.height = Math.ceil(h * k);
      const g = e.getContext('2d'), put = (how, dx = 0, dy = 0) => g[how](ch, pad + dx, pad + cap + dy);
      g.scale(k, k); g.font = `${EM}px Combo`; g.lineJoin = 'round';
      if (!layer) {
        g.strokeStyle = '#fff'; g.lineWidth = 11; put('strokeText');
      } else {
        g.fillStyle = mix(pal[0], '#0b0f1c', 0.72); put('fillText');
        g.globalCompositeOperation = 'source-atop'; g.fillStyle = mix(pal[1], pal[0], 0.3); g.fillRect(0, pad + cap * 0.76, w, h);
      }
      return { e, w, h, pad };
    });
  }
}
const glyph = (ch, layer, x, y, z = 1) => { const a = art[ch][layer]; c.drawImage(a.e, x - a.pad * z, y - (a.pad + cap) * z, a.w * z, a.h * z); };
const flip = p => { pal = p; [art, spare] = [spare, art]; };
// 右端を x にそろえて1行書く
function line(s, x, y, z, gap = 0) {
  const w = [...s].reduce((n, ch) => n + (wide[ch] + gap) * z, 0) - gap * z;
  for (const layer of [0, 1]) { let at = x - w; for (const ch of s) { glyph(ch, layer, at, y, z); at += (wide[ch] + gap) * z; } }
  return w;
}

const digitW = () => Math.max(...CHARS.slice(0, 10).map(ch => wide[ch]));
function layout() { // 右から n 桁目の左端。桁が増えても、いまある桁は動かさない
  let x = 0; const d = digitW();
  return places.map((p, i) => { if (i && i % 3 === 0) { x -= wide[','] * p.in; p.comma = x; } x -= d * p.in; return x; });
}
// 赤いダメージの字。濃い影を右下に少し。白いふちは、演出の上でも読めるように細く
function paintRed() {
  const pad = 8, tall = 48 * 1.2, k = unit * D; // tall = 絵にしておく高さ。いちばん大きい大技でもぼけない
  c.font = '100px Hit';
  const px = tall / c.measureText('0').actualBoundingBoxAscent * 100;
  for (const ch of '0123456789') {
    c.font = `${px}px Hit`;
    const e = red[ch]?.e ?? document.createElement('canvas'), w = c.measureText(ch).width;
    e.width = Math.ceil((w + pad * 2) * k); e.height = Math.ceil((tall + pad * 2) * k);
    const g = e.getContext('2d'); g.scale(k, k); g.font = c.font; g.lineJoin = 'round';
    g.strokeStyle = '#ffffffe6'; g.lineWidth = 6; g.strokeText(ch, pad, pad + tall);
    g.fillStyle = '#5a0d06b3'; g.fillText(ch, pad + 1.6, pad + tall + 1.8);
    g.fillStyle = '#e2331d'; g.fillText(ch, pad, pad + tall);
    red[ch] = { e, w, pad, tall };
  }
}
// 1つぶん。大きく出てすぐ縮み、少し止まってから、昇りながら消える
function damage(p) {
  const [tall, from, life] = HIT[p.kind], k = p.t / life, a = red[0], z = tall / a.tall * (1 + (from - 1) * (1 - out(Math.min(1, p.t / 0.11))));
  let x = p.x - p.sum * z / 2;
  const y = -cap * big - 16 - tall / 2 + p.y - 24 * out(k);
  c.globalAlpha = Math.min(1, p.t / 0.04) * Math.min(1, (1 - k) / 0.35);
  for (const ch of p.s) { const g = red[ch]; c.drawImage(g.e, x - g.pad * z, y - (g.tall / 2 + g.pad) * z, (g.w + g.pad * 2) * z, (g.tall + g.pad * 2) * z); x += g.w * z; }
}
// 数字の輪。1桁ごとに、いまの数字が上へ抜けて次の数字が下から入る
function wheels(layer, xs, dt) {
  const step = cap * 1.32, d = digitW();
  places.forEach((p, i) => {
    if (p.in < 0.02) return;
    const blur = Math.min(1, p.speed * dt), n = blur > 0.3 ? 3 : 1, hop = p.pop * 7;
    for (let k = 0; k < n; k++) {
      c.globalAlpha = p.in * (n > 1 ? 0.55 : 1);
      const at = Math.max(0, p.pos - (k / n) * blur), f = at % 1;
      for (const j of f > 0.002 ? [0, 1] : [0]) { const ch = String(Math.floor(at + j) % 10); glyph(ch, layer, xs[i] + (d - wide[ch]) / 2, (j - f) * step - hop); }
    }
  });
  c.globalAlpha = 1;
}
function mask(w, ends = [[-cap - 9, -cap - 20], [8, 19]]) { // 輪の上下をなめらかに隠す
  c.globalCompositeOperation = 'destination-out';
  for (const [a, b] of ends) {
    const g = c.createLinearGradient(0, a, 0, b); g.addColorStop(0, '#0000'); g.addColorStop(0.6, '#000');
    c.fillStyle = g; c.fillRect(-w - 40, a < 0 ? b - cap * 3 : a, w + 80, Math.abs(b - a) + cap * 3);
  }
  c.globalCompositeOperation = 'source-over';
}

function spark(w, n, force) { // 技なら中心から四方へ、書いた分なら上へ少し
  for (let i = 0; i < n; i++) {
    const x = -rnd(0, w), y = -cap * rnd(0.1, 1), a = force ? Math.atan2(y + cap * 0.35, x + w / 2) + rnd(-0.35, 0.35) : rnd(-1.9, -1.2), v = force ? rnd(0.35, 1) * force : rnd(50, 130);
    bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: rnd(0.35, 0.8), r: rnd(1.4, force ? 4 : 2.4), col: Math.random() < 0.65 ? 1 : 0 });
  }
}
const wake = () => { if (!frame && !box.hidden) { before = 0; frame = requestAnimationFrame(step); } };
export const width = () => (places.length ? -Math.min(...layout()) * big : 0) * unit;
export const above = () => (TOP - 14) * unit; // 上のほうの、赤いダメージが一瞬だけ出る高さ
export const height = () => (TOP + (cap + 30) * 1.25) * unit; // いちばん大きくなったときの高さ

function step(at) { frame = 0; if (!art[0] || box.hidden) return; if (onBeat(at)) draw(at); else frame = requestAnimationFrame(step); }
function draw(at) {
  const dt = before ? Math.max(0.001, Math.min(0.05, (at - before) / 1000)) : 0.016; before = at; // 同じ時刻のコマが続くことがある。0 で割らない
  let busy = !!next;
  if (next) { paintGlyphs(next, CHARS.slice(todo, todo += 3)); if (todo >= CHARS.length) { flip(next); sheen = 0; next = null; } }
  // 増える
  const digits = String(Math.round(goal)).length;
  while (places.length < digits) places.push({ pos: 0, speed: 0, pop: 0, in: places.length ? 0 : 1 });
  places.forEach((p, i) => {
    const to = Math.floor(Math.round(goal) / 10 ** i), was = Math.floor(p.pos + 0.5);
    if (still.matches) p.pos = to;
    const old = p.pos = Math.max(p.pos, to - spin);         // 書いた分は1目盛り、技なら数目盛りだけ回して、すぐ止める
    p.pos = Math.min(to, p.pos + ((to - p.pos) * 34 + 6) * dt);
    p.speed = (p.pos - old) / dt;
    if (i > 1 && Math.floor(p.pos + 0.5) !== was) { p.pop = 1; if (i > 2) { sheen = 0; burst(i > 3 ? 1.1 : 0.6); } }
    p.pop = Math.max(0, p.pop - dt * 7); p.in = Math.min(1, p.in + dt * 9);
    busy ||= p.pos < to || p.pop > 0 || p.in < 1;
  });
  spin = Math.max(1, spin - dt * 40);
  const xs = layout(), w = -Math.min(...xs), size = 1 + 0.07 * clamp(Math.log10(goal + 1) - 2, 0, 3.5); // けたが上がるほど大きくなる
  big += (Math.min(size, (W / unit - 44) / w) - big) * Math.min(1, dt * 8);
  punch = still.matches || punch < 0.004 ? 0 : punch * Math.exp(-dt * 13);
  bar += rest > bar ? Math.min(rest - bar, dt * 3) : rest - bar;
  stock += Math.max(-dt * 1.5, Math.min(dt * 1.5, extra - stock)); // 予備が増えると、仕切りが右へ動く
  sheen = Math.min(1, sheen + dt * 1.9);
  busy ||= punch > 0 || sheen < 1 || bar < rest || stock !== extra || Math.abs(size - big) > 0.01 && w * size < W / unit - 44;

  // 描く。原点 = 数字の右下
  const base = () => c.setTransform(D * unit, 0, 0, D * unit, box.width - 30 * D * unit, (TOP + cap) * D * unit);
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, box.width, box.height);
  base();
  const top = -cap, z = big;
  c.translate(0, top); c.scale(z, z); c.translate(0, -top); // 右上を止めて大きくする
  const grow = 1 + punch; c.translate(-w * 0.2, -cap / 2); c.scale(grow, grow); c.translate(w * 0.2, cap / 2);
  const commas = layer => { for (const p of places) if (p.comma) { c.globalAlpha = p.in; glyph(',', layer, p.comma, 0); } c.globalAlpha = 1; };
  wheels(1, xs, dt); mask(w); commas(1);
  c.globalCompositeOperation = 'source-atop';
  if (punch > 0.08) { c.globalAlpha = Math.min(1, (punch - 0.08) * 5); c.fillStyle = pal[1]; c.fillRect(-w - 40, -cap - 30, w + 80, cap + 60); c.globalAlpha = 1; } // 当たった瞬間は、字がその人の色に光る
  if (sheen < 1) { const x = -w - 60 + (w + 120) * out(sheen), g = c.createLinearGradient(x - 26, 0, x + 26, 0); g.addColorStop(0, `${pal[1]}00`); g.addColorStop(0.5, pal[1]); g.addColorStop(1, `${pal[1]}00`); c.fillStyle = g; c.fillRect(x - 26, -cap - 20, 52, cap + 40); }
  c.globalCompositeOperation = 'destination-over'; // 光は字の面だけに当てる。白い縁取りはそのあとで敷く
  wheels(0, xs, dt); commas(0); mask(w, [[-cap - 9, -cap - 20]]);
  // 猶予の線。数字と同じ幅、その人の色。右から左へ減る。左端まで塗りつぶし、予備時間は仕切りだけで示す
  const y = 13, L = Math.max(0, w * bar), S = w * stock, dark = mix(pal[0], '#0b0f1c', 0.72), slab = (x, yy, ww, hh, col) => { c.fillStyle = col; c.fillRect(x, yy, ww, hh); };
  slab(-w - 4, y - 3, w + 8, 14, '#ffffffe6'); slab(-w - 1, y, w + 2, 8, dark); slab(-w, y + 1, L, 6, pal[1]);
  if (S > 3 && S < L - 2) slab(-w + S - 1, y - 2, 2.5, 12, dark);

  // 数字の後ろ: 残像、光の筋、火花
  c.globalCompositeOperation = 'destination-over';
  bits = bits.filter(b => (b.t += dt) < b.life);
  for (const b of bits) {
    b.vx *= 1 - dt * 2.4; b.vy = b.vy * (1 - dt * 2.4) + 90 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
    const k = 1 - b.t / b.life, v = Math.hypot(b.vx, b.vy) || 1, l = b.r * (1.5 + v * 0.022), r = b.r * k, nx = b.vx / v, ny = b.vy / v;
    c.globalAlpha = Math.min(1, k * 2.5); c.fillStyle = pal[b.col]; c.beginPath(); // 進む向きにとがったかけら
    c.moveTo(b.x + nx * l, b.y + ny * l); c.lineTo(b.x - ny * r, b.y + nx * r); c.lineTo(b.x - nx * l * 1.8, b.y - ny * l * 1.8); c.lineTo(b.x + ny * r, b.y - nx * r); c.fill();
  }
  if (wave && (wave.t += dt / 0.42) >= 1) wave = null;
  if (wave) {
    const k = out(wave.t), fade = 1 - wave.t, long = w * (0.55 + 0.35 * k), thin = cap * 0.16 * wave.z * fade;
    c.globalAlpha = fade * 0.75; c.fillStyle = pal[1];
    for (const [yy, m] of [[-cap * 0.98, 0.8], [-cap * 0.02, 1]]) { c.beginPath(); c.moveTo(-w / 2 - long * m, yy); c.quadraticCurveTo(-w / 2, yy - thin, -w / 2 + long * m, yy); c.quadraticCurveTo(-w / 2, yy + thin, -w / 2 - long * m, yy); c.fill(); }
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = fade * fade * 0.45;
    const g = 1 + 0.32 * k * wave.z, ox = box.width - (30 + w * z * 0.4) * D * unit, oy = (TOP + cap * 0.5) * D * unit;
    c.translate(ox, oy); c.scale(g, g); const y0 = (TOP - 8) * D * unit, gh = Math.min(box.height, (TOP + cap * z + 6) * D * unit) - y0; c.drawImage(ghost, 0, y0, box.width, gh, -ox, y0 - oy, box.width, gh); // 赤い数字は写さない
  }
  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = 1;

  // 赤いダメージ。本家と同じく、1発ずつ別の数字で出し、足し合わせない
  base();
  pops = pops.filter(p => (p.t += dt) < HIT[p.kind][2]);
  label = clamp(label + (pops.length ? -8 : 4) * dt, 0, 1);
  if (label) { c.globalAlpha = label; line('COMBO', 4, -cap - 18, 0.27, 7); }
  for (const p of pops) damage(p);
  c.globalAlpha = 1;
  if (busy || pops.length || label < 1 || bits.length || wave) frame = requestAnimationFrame(step); // 動きがなければ休む
}
// 光の筋と残像。残像は、その瞬間の絵を写して広げる
function burst(z) {
  if (still.matches || (wave && wave.t < 0.5 && wave.z > z)) return;
  gc.clearRect(0, 0, ghost.width, ghost.height); gc.drawImage(box, 0, 0);
  wave = { t: 0, z };
}

const pop = (n, kind) => {
  if (n < 1) return;
  const s = String(Math.round(n)), tall = HIT[kind][0], sum = [...s].reduce((n, ch) => n + red[ch].w, 0), half = sum * tall / red[0].tall / 2, span = Math.max(170, width() / unit + 20);
  let best = null, far = -1;
  for (let i = 0; i < 24; i++) { // 残っている数字と、いちばん重ならない所
    const x = clamp(-rnd(0, 1) * span, half + 34 - W / unit, 20 - half), y = -rnd(0, tall > 20 ? 40 : 24), d = Math.min(200, ...pops.map(p => Math.hypot((x - p.x) / (half + p.half), (y - p.y + 24 * out(p.t / HIT[p.kind][2])) / (tall + HIT[p.kind][0]) * 2))) + rnd(0, 0.1);
    if (d > far) { far = d; best = { s, kind, t: 0, x, y, sum, half }; }
  }
  pops = [...pops, best].slice(-9);
};
const tell = now => { if (!still.matches) pop(carry, 'write'); carry = 0; poppedAt = now; };
// いまの合計、猶予の残り（0〜1）、色 [ふち, 本体, 芯]、線のうち予備時間が占める割合
export function show(total, left, colors, now, more = 0) {
  if ((next ?? pal).join() !== colors.slice(0, 3).join()) { next = colors.slice(0, 3); todo = 0; }
  if (total > goal && now - toldAt >= BEAT) { carry += total - goal; goal = total; toldAt = now; if (now - poppedAt >= LONG) tell(now); }
  rest = left; extra = more;
  wake();
}
// 1画書き終えた。間隔を待たずに足し、赤い数字を1つ出す
export function beat(total) {
  if (still.matches || box.hidden) return;
  carry += total - goal; goal = total; tell(Date.now());
  punch = Math.max(punch, 0.07);
  spark(width() / unit / big, 4);
  wake();
}
// 技が当たった。その場で足し、大きく出す
export function hit(n, kind, more) { // more = 連撃の2発目から
  goal += n;
  if (still.matches) return wake();
  const [, , , kick, bitsN] = HIT[kind], w = width() / unit / big;
  pop(n, kind);
  spin = Math.max(spin, kind === 'small' || more ? 3 : 6); punch = Math.max(punch, more ? 0.09 : kick);
  if (more) spark(w, 4, 200);
  else { sheen = 0; spark(w, bitsN, 170 + kick * 800); burst(0.6 + kick * 2.4); }
  wake();
}
export function reset(total = 0) { goal = total; carry = 0; places = []; pops = []; spin = 1; bits = []; wave = null; punch = 0; rest = bar = 1; extra = stock = 0; big = 1; }
export function size(w) { // 画面の幅に合わせる
  const d = Math.min(2, devicePixelRatio || 1), was = [W, D, unit].join();
  unit = w < 600 ? 0.62 : 1; W = Math.min(480, w); H = 230 * unit; D = d;
  if (was === [W, D, unit].join()) return;
  box.width = ghost.width = Math.round(W * D); box.height = ghost.height = Math.round(H * D); box.style.width = `${W}px`; box.style.height = `${H}px`;
  pal ??= ['#2f66e0', '#6c9bff', '#cfdcff'];
  paintGlyphs(pal, CHARS); flip(pal); paintRed(); wake();
}
// 最初の1回は描画の準備に0.3秒ほどかかる。書き始めに止まらないよう、起動時に一度ひととおり描いておく
Promise.all(['Combo', 'Hit'].map(f => document.fonts.load(`${EM}px ${f}`))).catch(() => {}).then(() => {
  W = 0; size(innerWidth);
  if (!box.hidden) return;
  const was = goal;
  places = [1, 2, 3, 4].map(pos => ({ pos: pos + 0.5, speed: 0, pop: 1, in: 1 })); goal = 9999; punch = 0.3; pop(1234567890, 'small');
  burst(1); spark(200, 4, 200); draw(performance.now());
  c.getImageData(0, 0, 1, 1); // ここで描き切らせる
  reset(was); cancelAnimationFrame(frame); frame = 0;
});

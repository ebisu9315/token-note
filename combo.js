// コンボの数字（index.html の #combo）。速く書いても遅れないよう、書いた分も技のダメージもその場で足す。待たせない、ためない。
// 文字は、色が変わったときに一度だけ絵にしておく。毎コマは貼るだけなので、書く線がかくつかない
import { onBeat } from './core.js';

const box = document.getElementById('combo'), c = box.getContext('2d');
const still = matchMedia('(prefers-reduced-motion:reduce)');
const EM = 72, TOP = 62, SKEW = -0.16, CHARS = [...'0123456789,+COMB'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), out = t => 1 - (1 - t) ** 3, rnd = (a, b) => a + Math.random() * (b - a);
const HIT = { small: [34, 0.3, 0.14, 12], wide: [42, 0.45, 0.24, 28], grand: [54, 0.9, 0.36, 50] }; // 「+300」の大きさ、書いた分に場所をゆずるまでの秒、はね方、火花の数
const BEAT = 120, STAY = 0.75; // 書いた分を足す間隔（ミリ秒）。毎コマ足すと、回りっぱなしで読めない。STAY = 「+34」を残す秒

let pal = null, art = {}, spare = {}, wide = {}, next = null, todo = 0, cap = 0, D = 1, W = 0, H = 0, unit = 1;
const ghost = document.createElement('canvas'), gc = ghost.getContext('2d');
let goal = 0, rest = 1, bar = 1, extra = 0, stock = 0, places = [], chip = null, gone = null, carry = 0, spin = 1, bits = [], wave = null, punch = 0, sheen = 1, big = 1, toldAt = 0, frame = 0, before = 0;

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, k) => { const A = rgb(a), B = rgb(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k))})`; };

// 1文字につき2枚。ふち = 白い縁取りと濃い輪郭、面 = 金属のような段のある塗りと、上のふちの光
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
        g.strokeStyle = '#fff'; g.lineWidth = 13; put('strokeText');
        g.strokeStyle = mix(pal[0], '#0b0f1c', 0.62); g.lineWidth = 6; put('strokeText'); put('strokeText', 0, 2);
      } else {
        const f = g.createLinearGradient(0, pad, 0, pad + cap);
        for (const [at, col] of [[0, mix(pal[2], '#ffffff', 0.55)], [0.3, pal[2]], [0.5, pal[1]], [0.52, mix(pal[0], '#0b0f1c', 0.12)], [0.8, pal[0]], [1, pal[1]]]) f.addColorStop(at, col);
        g.fillStyle = f; put('fillText');
        g.globalCompositeOperation = 'source-atop'; // 上のふちだけを光らせる
        g.strokeStyle = '#ffffffd9'; g.lineWidth = 2.4; put('strokeText', 0, 0.6);
        const s = g.createLinearGradient(0, pad + cap * 0.45, 0, pad + cap);
        s.addColorStop(0, '#0000'); s.addColorStop(1, mix(pal[0], '#0b0f1c', 0.5).replace('rgb', 'rgba').replace(')', ',.55)'));
        g.strokeStyle = s; g.lineWidth = 2.4; put('strokeText', 0, 0.6);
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
// 数字の輪。1桁ごとに、いまの数字が上へ抜けて次の数字が下から入る
function wheels(xs, dt) {
  const step = cap * 1.32, d = digitW();
  for (const layer of [0, 1]) places.forEach((p, i) => {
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
function mask(w) { // 輪の上下をなめらかに隠す
  c.globalCompositeOperation = 'destination-out';
  for (const [a, b] of [[-cap - 9, -cap - 20], [8, 19]]) {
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
export const height = () => (TOP + (cap + 30) * big) * unit;

function step(at) { frame = 0; if (!art[0] || box.hidden) return; if (onBeat(at)) draw(at); else frame = requestAnimationFrame(step); }
function draw(at) {
  const dt = before ? Math.min(0.05, (at - before) / 1000) : 0.016; before = at;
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
  c.transform(1, 0, SKEW, 1, 0, 0);
  const grow = 1 + punch; c.translate(-w * 0.2, -cap / 2); c.scale(grow, grow); c.translate(w * 0.2, cap / 2);
  wheels(xs, dt); mask(w);
  for (const layer of [0, 1]) for (const p of places) if (p.comma) { c.globalAlpha = p.in; glyph(',', layer, p.comma, 0); }
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-atop';
  if (punch > 0.08) { c.fillStyle = `rgba(255,255,255,${Math.min(0.6, (punch - 0.08) * 4)})`; c.fillRect(-w - 40, -cap - 30, w + 80, cap + 60); } // 当たった瞬間の白
  if (sheen < 1) { const x = -w - 60 + (w + 120) * out(sheen), g = c.createLinearGradient(x - 26, 0, x + 26, 0); g.addColorStop(0, '#fff0'); g.addColorStop(0.5, '#fffffff2'); g.addColorStop(1, '#fff0'); c.fillStyle = g; c.fillRect(x - 26, -cap - 20, 52, cap + 40); }
  c.globalCompositeOperation = 'source-over';
  // 猶予の線。数字と同じ塗り、同じ幅。右から左へ減る
  const y = 15, L = Math.max(0, w * bar), slab = (x, yy, ww, hh, col) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, yy, Math.max(0, ww), hh, hh / 2); c.fill(); };
  slab(-w - 5, y - 5, w + 10, 17, '#ffffffd9'); slab(-w, y + 2, w, 3, mix(pal[0], '#ffffff', 0.62));
  if (L > 1) {
    slab(-w - 1.5, y - 1.5, L + 3, 10, mix(pal[0], '#0b0f1c', 0.62));
    const g = c.createLinearGradient(0, y, 0, y + 7); g.addColorStop(0, pal[2]); g.addColorStop(0.5, pal[1]); g.addColorStop(0.55, pal[0]); g.addColorStop(1, pal[1]);
    slab(-w, y, L, 7, g);
    const S = Math.min(L, w * stock); // 左端の白い部分が予備時間。猶予を使い切ってから減る
    if (S > 3) { slab(-w + 1, y + 1, S - 2, 5, '#ffffffd9'); if (S < L) slab(-w + S - 1, y - 3, 3, 13, mix(pal[0], '#0b0f1c', 0.62)); }
    if (L > 12) slab(-w + L - 9, y + 1, 8, 5, '#fff');
  }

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
    c.translate(ox, oy); c.scale(g, g); const gh = Math.min(box.height, (TOP + cap * z + 6) * D * unit); c.drawImage(ghost, 0, 0, box.width, gh, -ox, -oy, box.width, gh);
  }
  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = 1;

  // 上の段。書いた分は1つの「+34」に積み上げる。技のダメージは割り込んで大きく出す。古いものは上へ抜ける
  base(); c.transform(1, 0, SKEW, 1, 0, 0);
  const row = -cap - 20, say = (p, x, y, z) => line(`+${Math.round(p.n).toLocaleString('ja-JP')}`, x, y, z, 1);
  if (chip) {
    chip.t += dt; chip.kick *= Math.exp(-dt * 14);
    if (chip.t > STAY + (chip.kind ? 0.3 : 0)) drop();
  }
  if (gone && (gone.t += dt / 0.12) >= 1) gone = null;
  if (gone) { c.globalAlpha = 1 - gone.t; say(gone, 4, row - 16 * gone.t, gone.z * (1 - gone.t * 0.2)); }
  if (chip) { c.globalAlpha = 1; chip.z = (HIT[chip.kind]?.[0] ?? 24 + 4 * clamp(Math.log10(chip.n), 0, 3)) / EM; say(chip, 4, row, chip.z * (1 + chip.kick)); }
  else { c.globalAlpha = gone ? gone.t : 1; line('COMBO', 6, row, 0.29, 7); }
  c.globalAlpha = 1;
  if (busy || chip || gone || bits.length || wave) frame = requestAnimationFrame(step); // 動きがなければ休む
}
// 光の筋と残像。残像は、その瞬間の絵を写して広げる
function burst(z) {
  if (still.matches || (wave && wave.t < 0.5 && wave.z > z)) return;
  gc.clearRect(0, 0, ghost.width, ghost.height); gc.drawImage(box, 0, 0);
  wave = { t: 0, z };
}

const drop = () => { gone = { ...chip, t: 0 }; chip = null; };
const add = () => { // たまった分を「+34」へ積む。技のダメージを読ませている間は待つ
  if (still.matches || carry < 1 || (chip?.kind && chip.t < HIT[chip.kind][1])) return;
  if (chip?.kind) drop();
  chip ??= { n: 0, t: 0, kick: 0, z: 0 };
  chip.n += carry; chip.t = carry = 0; chip.kick = Math.max(chip.kick, 0.08);
};
// いまの合計、猶予の残り（0〜1）、色 [ふち, 本体, 芯]、線のうち予備時間が占める割合
export function show(total, left, colors, now, more = 0) {
  if ((next ?? pal).join() !== colors.slice(0, 3).join()) { next = colors.slice(0, 3); todo = 0; }
  if (total > goal && now - toldAt >= BEAT) { carry += total - goal; goal = total; toldAt = now; add(); }
  rest = left; extra = more;
  wake();
}
// 1画書き終えた。間隔を待たずに足し、画ごとに小さくはねる
export function beat(total) {
  if (still.matches || box.hidden) return;
  carry += total - goal; goal = total; add();
  if (chip && !chip.kind) chip.kick = 0.3;
  punch = Math.max(punch, 0.07);
  spark(width() / unit / big, 4);
  wake();
}
// 技が当たった。その場で足し、大きく出す
export function hit(n, kind, more) { // more = 連撃の2発目から。同じ「+300」に積み上げる
  goal += n;
  if (still.matches) return wake();
  if (more && chip?.kind === kind) { chip.n += n; chip.t = 0; chip.kick = 0.35; punch = Math.max(punch, 0.09); spin = 3; spark(width() / unit / big, 4, 200); return wake(); }
  const [, , kick, bitsN] = HIT[kind];
  if (chip) drop();
  chip = { n, kind, t: 0, kick: 0.5, z: 0 };
  spin = kind === 'small' ? 3 : 6; punch = Math.max(punch, kick); sheen = 0;
  spark(width() / unit / big, bitsN, 170 + kick * 800); burst(0.6 + kick * 2.4);
  wake();
}
export function reset() { goal = carry = 0; places = []; chip = gone = null; spin = 1; bits = []; wave = null; punch = 0; rest = bar = 1; extra = stock = 0; big = 1; }
export function size(w) { // 画面の幅に合わせる
  const d = Math.min(2, devicePixelRatio || 1), was = [W, D, unit].join();
  unit = w < 600 ? 0.62 : 1; W = Math.min(480, w); H = 230 * unit; D = d;
  if (was === [W, D, unit].join()) return;
  box.width = ghost.width = Math.round(W * D); box.height = ghost.height = Math.round(H * D); box.style.width = `${W}px`; box.style.height = `${H}px`;
  pal ??= ['#2f66e0', '#6c9bff', '#cfdcff'];
  paintGlyphs(pal, CHARS); flip(pal); wake();
}
// 最初の1回は描画の準備に0.3秒ほどかかる。書き始めに止まらないよう、起動時に一度ひととおり描いておく
document.fonts.load(`${EM}px Combo`).catch(() => {}).then(() => {
  W = 0; size(innerWidth);
  if (!box.hidden) return;
  places = [1, 2, 3, 4].map(pos => ({ pos: pos + 0.5, speed: 0, pop: 1, in: 1 })); goal = 9999; punch = 0.3; chip = { n: 9, kind: 'small', t: 0, kick: 0.2 };
  burst(1); spark(200, 4, 200); draw(performance.now());
  c.getImageData(0, 0, 1, 1); // ここで描き切らせる
  reset(); cancelAnimationFrame(frame); frame = 0;
});

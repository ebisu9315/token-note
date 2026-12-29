// 演出の部品。時刻 t（秒）と種（seed）だけで1コマが決まるので、どのコマからでも描ける。
// 組み立ての順は effekseer-vfx-skill（MIT）の指針: 予備動作 → 一瞬の閃光 → 本体 → 火花・破片 → ゆっくり消える。
import { KIND } from './gl.js';
import { resample } from './core.js';

const TAU = Math.PI * 2, { sin, cos, min, max, hypot, atan2 } = Math;
const clip = v => max(0, min(1, v)), out = k => 1 - (1 - k) ** 3, snap = k => 1 - 2 ** (-9 * k), ease = k => k * k * (3 - 2 * k);
const pop = k => (k >= 1 ? 1 : 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2); // 少し行き過ぎて止まる
// 大きな絵の濃さ: 一瞬で頂点、すぐ半分、あとは余韻。同じ濃さで居座らせない（maneki-vfx（MIT）の点検表: 頂点は寿命の最初の4分の1、余韻は立ち上がりの2〜5倍）
const env = (k, keep = 0.45) => (k < 0.07 ? k / 0.07 * 1.35 : keep + (1.35 - keep) * Math.exp((0.07 - k) * 6)) * clip((1 - k) * 2.4);
export function rng(a) { // 同じ種なら毎コマ同じ乱数になる（mulberry32）
  return () => { a = (a + 0x6D2B79F5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
// 光の層: M=本体の色、A=差し色、D=闇、W=紙の白
export const M = [1, 0, 0, 0], A = [0, 1, 0, 0], D = [0, 0, 1, 0], W = [0, 0, 0, 1];
export const mix = (...p) => p.reduce((s, [c, k]) => s.map((v, i) => v + c[i] * k), [0, 0, 0, 0]);

// 絵の置き場所 [層, 4分割の番号]
export const ART = { slash: [0, -1], rune: [1, -1], vortex: [2, -1], crack: [3, -1], impact: [5, 0], shard: [5, 1], wisp: [5, 2], star: [6, 0], cross4: [6, 1], muzzle: [6, 2], scorch: [6, 3], twirl: [7, 0], dirt: [7, 2], twinkle: [7, 3] };
['sword', 'feather', 'petal', 'flake', 'key', 'lock', 'saw', 'oni', 'shield', 'heart', 'die', 'box', 'note', 'clef', 'cross', 'crystal', 'hand', 'mask', 'wing', 'fluke', 'crown', 'bullet', 'chain', 'cage',
  'hammer', 'flag', 'lion', 'fox', 'jelly', 'lantern', 'charm', 'coin', 'arrow', 'axe', 'spear', 'dragon', 'moon', 'sun', 'leaf', 'fist', 'scale', 'skull', 'rock', 'rice', 'pen', 'brush', 'splat', 'cello', 'thorn', 'slab', 'gourd', 'wave', 'flame', 'flame2', 'blade', 'shade'].forEach((k, i) => { ART[k] = [20 + (i >> 2), i & 3]; });
const BOOM = 8, FIRE = 12, SMOKE = 16;

// g = 描く道具（gl.js の painter）、u = 大きさの倍率
export function stage(g, t, seed, u = 1) {
  let calls = 0;
  const put = (kind, x, y, w, h, rot, ch, p, k) => g.add(KIND[kind], x * u, y * u, w * u, h * u, rot, ch, p, k);
  const start = (at, d) => { const r = rng(seed + 7919 * ++calls), k = (t - at) / d; return [k > 0 && k < 1 ? k : -1, r, seed * 0.001 % 50 + calls * 3.17]; };
  const s = {
    t,
    put,
    glow(x, y, R, { at = 0, d = 0.6, ch = M, e = 0.6, flat = 1, p = 2 } = {}) {
      const [k] = start(at, d);
      if (k >= 0) put('glow', x, y, R, R * flat, 0, ch, { p0: p }, e * sin(Math.PI * k ** 0.6));
    },
    // 当たった瞬間の閃光。0.15秒で消える
    flash(x, y, R, { at = 0, ch = M, e = 1, rot } = {}) {
      const [k, r, sd] = start(at, 0.17), a = rot ?? r() * TAU;
      if (k < 0) return;
      const q = R * (0.75 + 0.5 * out(k)), f = 1 - k * k, art = calls % 2 ? [5, 0] : [6, 3], z = calls % 2 ? 1 : 1.25; // 形は2種類を交互に
      put('tex', x, y, q * z, q * z, a, ch, { p0: art[0], p1: art[1], seed: sd, ero: k * 0.7 }, 0.95 * e * f);
      put('tex', x, y, q * z * 0.6, q * z * 0.6, a, W, { p0: art[0], p1: art[1] }, 0.9 * f);
      put('streak', x, y, q * 1.9, 7 * f, a + 0.3, mix([ch, 0.9], [W, 0.6]), {}, f);
      put('glow', x, y, q * 1.15, q * 1.15, 0, ch, { p0: 2.4 }, 0.45 * f);
    },
    // 火花。はじけてから失速し、重力で落ちる（g<0 なら昇る）。四方へ散るときも、前（右）へ強く飛ぶ
    sparks(x, y, { at = 0, n = 16, d = 0.6, v = 420, a = 0, spread = TAU, g: fall = 380, len = 1, w = 2.6, ch = M, e = 1.3, drag = 4.5, from = 0 } = {}) {
      const r = rng(seed + 7919 * ++calls);
      for (let i = 0; i < n; i++) {
        const th = a + (r() - 0.5) * spread, sp = v * (0.35 + 0.65 * r()) * (1 + 0.35 * cos(th)), life = d * (0.45 + 0.55 * r()), k = (t - at - r() * 0.05) / life, wd = w * (0.6 + 0.8 * r());
        if (k <= 0 || k >= 1) continue;
        const T = k * life, q = (1 - Math.exp(-drag * T)) / drag, vx = cos(th) * sp * Math.exp(-drag * T), vy = sin(th) * sp * Math.exp(-drag * T) + fall * T;
        put('streak', x + cos(th) * (from + sp * q), y + sin(th) * (from + sp * q) + fall * T * T / 2, max(wd * 1.6, hypot(vx, vy) * 0.05 * len), wd * (1.15 - k), atan2(vy, vx), ch, { p0: 0.55 }, e * (1 - k ** 3));
      }
    },
    // 角ばった破片
    debris(x, y, { at = 0, n = 9, d = 0.8, v = 300, a = -Math.PI / 2, spread = 2.6, g: fall = 700, size = 9, area = 0, ch = M, e = 0.9 } = {}) {
      const r = rng(seed + 7919 * ++calls);
      for (let i = 0; i < n; i++) {
        const ox = (r() - 0.5) * area * 2, oy = (r() - 0.5) * area * 0.7;
        const th = a + (r() - 0.5) * spread, sp = v * (0.4 + 0.6 * r()), life = d * (0.6 + 0.4 * r()), k = (t - at) / life, z = size * (0.5 + r()), spin = (r() - 0.5) * 16, tone = 0.25 + r() * 0.4;
        if (k <= 0 || k >= 1) continue;
        const T = k * life, q = (1 - Math.exp(-2.4 * T)) / 2.4;
        put('shard', x + ox + cos(th) * sp * q, y + oy + sin(th) * sp * q + fall * T * T / 2, z * (1.3 - k * 0.5), z * 0.55 * abs1(cos(T * spin)), th + T * spin, ch, { p0: tone }, e * (1 - k ** 4));
      }
    },
    // 衝撃の輪。rip を付けると方眼も波打つ
    ring(x, y, R, { at = 0, d = 0.6, w = 0.34, flat = 1, rot = 0, ch = M, e = 0.9, rip = 0 } = {}) {
      const [k, , sd] = start(at, d);
      if (k < 0) return;
      const q = R * (1 - 2 ** (-6 * k)), z = 1 - k * 1.5; // 輪は方眼の波より先に、途切れながら消える。最後まで残ると、どの技も同じに見える
      if (z > 0) put('ring', x, y, q / 0.86, q / 0.86 * flat, rot, ch, { p0: 0.86, p1: max(0.05, w * z ** 1.2), p2: 1, seed: sd, ero: 0.2 + k * 1.2 }, e * 1.2 * z ** 0.7);
      if (rip) g.ripple(x * u, y * u, q * u, rip * u * (1 - k) ** 1.5);
    },
    // 技の予備動作。書いた線が光り、光の筋になって (x, y) へ集まる。d 秒で着く
    lead(P, x, y, d, ch = M) {
      const r = rng(seed + 7919 * ++calls), n = P.length - 1, k = t / d;
      if (k < 1.5) for (let i = 0; i < n; i++) { // 書いた順に線が光る
        const [x0, y0] = P[i], [x1, y1] = P[i + 1], f = clip(k * 3 - i / n) * clip(1.5 - k);
        put('streak', (x0 + x1) / 2, (y0 + y1) / 2, hypot(x1 - x0, y1 - y0) * 0.75, 9 * f, atan2(y1 - y0, x1 - x0), ch, { p1: 0.3, p2: 1 }, 0.9 * f);
      }
      if (k < 1) for (let i = 0; i < 12; i++) { // 線からほどけて飛ぶ筋。だんだん速く
        const [x0, y0] = P[Math.round(r() * n)], q = clip((k - r() * 0.3) / 0.7), h = (r() - 0.5) * 1.1, dx = x - x0, dy = y - y0, L = hypot(dx, dy) || 1, B = max(40, L * 0.5) * h;
        const pos = z => { const b = 4 * z * (1 - z) * B; return [x0 + dx * z - dy / L * b, y0 + dy * z + dx / L * b]; };
        if (q <= 0) continue;
        const [ax, ay] = pos(q ** 1.7), [bx, by] = pos(max(0, q - 0.2) ** 1.7);
        put('streak', (ax + bx) / 2, (ay + by) / 2, hypot(ax - bx, ay - by) / 2 + 3, 2.6, atan2(ay - by, ax - bx), ch, { p0: 0.5 }, 1.2);
      }
      put('glow', x, y, 46 * k, 46 * k, 0, ch, { p0: 2 }, k < 1 ? 0.8 * k * k : 0);
    },
    // 当たりの針。太い三角のすじが放射状に飛び出し、根元から細って消える。少ない数で、はっきり見せる
    spikes(x, y, R, { at = 0, d = 0.38, n = 9, a = 0, spread = TAU, flat = 1, ch = M, w = 9, e = 1.2 } = {}) {
      const [k, r] = start(at, d);
      if (k < 0) return;
      for (let i = 0; i < n; i++) {
        const q = spread >= TAU ? i / n : n > 1 ? i / (n - 1) - 0.5 : 0, th = a + q * spread + (r() - 0.5) * spread / n * 0.8, L = R * (0.55 + 0.75 * r()) * (1 + 0.35 * cos(th)), h = L * snap(clip(k * 1.6)), b = L * ease(k) * 0.9, c = cos(th), z = sin(th) * flat;
        put('streak', x + c * (h + b) / 2, y + z * (h + b) / 2, max(1, (h - b) / 2) * hypot(c, z), w * (0.6 + 0.6 * r()) * (1 - k * 0.7), atan2(z, c), ch, { p0: -0.55, p1: 0.8 }, e);
      }
    },
    // 弧の斬撃。a=始まる角度、turn=回る量（1で1周）、flat=寝かせ具合
    slash(x, y, R, { at = 0, d = 0.5, a = 0, turn = 0.5, w = 0.42, dir = 1, flat = 1, rot = 0, ch = M, e = 1, sp = 10, soft = D } = {}) {
      const [k, r, sd] = start(at, d);
      const head = turn * snap(clip(k * 1.5)), tail = turn * ease(clip(k * 1.25 - 0.12)) * 0.8, len = max(0.02, head - tail);
      if (k >= 0) {
        const o = (z, W1, c, f, er) => put('arc', x, y, R * z, R * z * flat, rot, c, { p0: head, p1: len, p2: W1 * dir, spin: a, seed: sd, ero: er }, f);
        if (soft) o(1.03, w * 1.25, soft, 0.16 * e, clip(k * 1.1 - 0.1));
        o(1, w, ch, e * (1.1 - k * 0.55), clip((k - 0.3) * 1.35));
        o(1, w * 0.2, mix([ch, 1.1], [W, 0.9]), e * (1 - k) ** 0.7, clip((k - 0.45) * 1.6));
        put('arc', x, y, R * 1.09, R * 1.09 * flat, rot, ch, { p0: head * 0.96, p1: len * 0.8, p2: 0.035 * dir, spin: a, seed: sd + 9, ero: clip(k * 1.3) }, 0.7 * e);
        const h = a + dir * head * TAU, hx = cos(h) * R * 0.94, hy = sin(h) * R * 0.94 * flat, c = cos(rot), z = sin(rot); // 刃先の光
        put('glow', x + c * hx - z * hy, y + z * hx + c * hy, R * 0.2, R * 0.2, 0, mix([ch, 0.8], [W, 0.5]), {}, clip(1 - k * 3));
      }
      for (let i = 0; i < sp; i++) { // 弧にそって散る火花
        const q = (i + r()) / sp, z = a + dir * turn * q * TAU, T = t - at - d * 0.4 * q, life = 0.25 + r() * 0.35, v = 120 + r() * 260, m = T / life;
        if (m <= 0 || m >= 1) continue;
        const rr = R * (0.9 + 0.1 * r()) + v * T * (1 - m * 0.5), th = z + dir * T * 1.4, X = cos(th) * rr, Y = sin(th) * rr * flat, c = cos(rot), zz = sin(rot);
        put('streak', x + c * X - zz * Y, y + zz * X + c * Y, 13 * (1.2 - m), 1.9 * (1.1 - m), th + rot + dir * 1.1, ch, {}, 1.2 * (1 - m * m));
      }
    },
    // 直線の一閃
    cut(x, y, len, a, { at = 0, d = 0.55, w = 13, ch = M, e = 1, sp = 8, soft = D, asis = false } = {}) {
      if (!asis && cos(a) < -1e-6) a += Math.PI; // いつも前（右）へ走らせる
      const [k, r, sd] = start(at, d);
      if (k >= 0) {
        const L = len / 2 * snap(clip(k * 4)), th = w * (0.22 + 0.68 * (1 - clip(k * 3)) ** 1.6), c = cos(a), z = sin(a), back = (1 - snap(clip(k * 4))) * len / 2;
        const X = x - c * back, Y = y - z * back;
        if (soft) put('streak', X, Y, L * 1.04, th * 2.6, a, soft, { p0: 0.25, seed: sd, ero: clip(k * 1.2) }, 0.14);
        put('streak', X, Y, L, th * 1.7, a, ch, { p0: 0.3, p1: 0.5, seed: sd, ero: clip((k - 0.25) * 1.3) }, e * (1.15 - k * 0.5));
        put('streak', X, Y, L * 0.94, th * 0.62, a, mix([W, 1.2], [ch, 0.6]), { p0: 0.35, seed: sd + 4, ero: clip((k - 0.4) * 1.7) }, 1);
        put('streak', x - z * w * 1.4, y + c * w * 1.4, L * 0.62, 1.8, a + 0.012, ch, { p0: 0.5, ero: clip(k * 1.1) }, 0.8);
        put('streak', x, y, w * 4, w * 0.8 * (1 - clip(k * 5)), a + Math.PI / 2, ch, {}, 0.7 * (1 - clip(k * 5)));
      }
      for (let i = 0; i < sp; i++) {
        const q = r() - 0.5, side = r() < 0.5 ? -1 : 1, life = 0.25 + r() * 0.4, v = 60 + r() * 190, m = (t - at - 0.05) / life;
        if (m <= 0 || m >= 1) continue;
        const T = m * life, n = a + side * (0.35 + r() * 0.8);
        put('shard', x + cos(a) * q * len * 0.85 + cos(n) * v * T, y + sin(a) * q * len * 0.85 + sin(n) * v * T, 12 * (1.1 - m), 2.6 * (1 - m), n, ch, { p0: 0.6 }, 1.1);
      }
    },
    // 書いた線をそのままなぞる斬撃。P = 点の並び。まっすぐなら一閃、曲がっていれば刃が線にそって走る
    swing(P, { at = 0, d = 0.55, w = 13, ch = M, e = 1, ext = 34, sp = 8, soft = D } = {}) {
      const n = P.length, [ax, ay] = P[0], [bx, by] = P[n - 1], chord = hypot(bx - ax, by - ay);
      let len = 0; for (let i = 1; i < n; i++) len += hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
      if (chord > len * 0.88) return s.cut((ax + bx) / 2, (ay + by) / 2, chord * 1.15 + ext * 2, atan2(by - ay, bx - ax), { at, d, w, ch, e, sp, soft, asis: true });
      const out1 = (p, q, k) => { const l = hypot(p[0] - q[0], p[1] - q[1]) || 1; return [p[0] + (p[0] - q[0]) / l * k, p[1] + (p[1] - q[1]) / l * k]; }; // 端を、線の向きのまま少し伸ばす
      let Q = resample([out1(P[0], P[1], ext * 0.7), ...P, out1(P[n - 1], P[n - 2], ext * 0.7)], 1e9, 30); const m = Q.length - 1;
      for (let i = 0; i < 3; i++) Q = Q.map((p, j) => (j && j < m ? [0, 1].map(k => (Q[j - 1][k] + p[k] * 2 + Q[j + 1][k]) / 4) : p)); // 角を丸める
      const [k, r, sd] = start(at, d);
      if (k >= 0) {
        const head = snap(clip(k * 1.5)), tail = ease(clip(k * 1.2 - 0.12)) * 0.9, thin = 1 - clip((k - 0.3) / 0.7) ** 1.4; // 1枚ずつ欠けさせると櫛の歯に見えるので、細くして消す
        for (let i = 0; i < m; i++) {
          const z = ((i + 0.5) / m - tail) / (head - tail);
          if (z <= 0 || z >= 1) continue;
          const [x0, y0] = Q[i], [x1, y1] = Q[i + 1], th = w * sin(Math.PI * z ** 1.25) ** 0.8 * thin + 0.4, a = atan2(y1 - y0, x1 - x0), L = hypot(x1 - x0, y1 - y0) * 0.75, X = (x0 + x1) / 2, Y = (y0 + y1) / 2;
          put('streak', X, Y, L, th * 1.05, a, ch, { p1: 0.75, p2: 1 }, e * (1.15 - k * 0.6));
          put('streak', X, Y, L, th * 0.42, a, mix([W, 1.2], [ch, 0.6]), { p1: 0.6, p2: 1 }, thin);
          if (soft) put('streak', X + sin(a) * th, Y - cos(a) * th, L, th * 0.9, a, soft, { p2: 1 }, 0.14 * (1 - k));
          if (i % 5 === 2) put('streak', X - sin(a) * (th + 5), Y + cos(a) * (th + 5), L * 3, 1.5 * thin + 0.2, a, ch, { p0: 0.5 }, 0.8 * thin);
        }
        const [hx, hy] = Q[min(m, Math.round(head * m))]; put('glow', hx, hy, w * 2, w * 2, 0, mix([ch, 0.8], [W, 0.5]), {}, clip(1 - k * 3));
      }
      for (let i = 0; i < sp; i++) { // 刃の通ったあとに散る火花
        const j = Math.floor(r() * m), T = t - at - d * 0.35 * j / m, life = 0.25 + r() * 0.35, q = T / life, a = atan2(Q[j + 1][1] - Q[j][1], Q[j + 1][0] - Q[j][0]) + (r() - 0.5) * 1.8, v = 110 + r() * 220;
        if (q > 0 && q < 1) put('streak', Q[j][0] + cos(a) * v * T, Q[j][1] + sin(a) * v * T, 12 * (1.2 - q), 1.9 * (1.1 - q), a, ch, {}, 1.2 * (1 - q * q));
      }
    },
    // 刷毛で払ったような三日月（素材の絵）
    crescent(x, y, R, a, { at = 0, d = 0.5, flat = 1, ch = M, e = 1, mirror = 1 } = {}) {
      const [k, , sd] = start(at, d);
      if (k < 0) return;
      const z = R * (0.82 + 0.26 * out(k));
      put('tex', x, y, z, z * flat * mirror, a, ch, { p0: 0, p1: -1, seed: sd, ero: clip((k - 0.15) * 1.25) }, e * (1.2 - k * 0.6));
      put('tex', x, y, z * 0.985, z * 0.985 * flat * mirror, a, W, { p0: 0, p1: -1, seed: sd, ero: clip(0.25 + k * 1.8) }, 0.8);
    },
    // 炎。寄せ集めて1つの塊にする
    flames(x, y, w, h, { at = 0, d = 1, n = 4, ch = M, e = 1, ember = 8 } = {}) {
      const r = rng(seed + 7919 * ++calls), sd0 = seed % 97 + calls;
      if (w < 80) { // 小さい火は、計算の炎だと丸いだんごに見える。描いた炎2枚を、こま送りで入れ替える。大小の舌を根元で束ね、火ごとに大きさと傾きを変える（そろうと絵文字を並べたように見える）
        const big = 0.72 + 0.62 * r(), tilt = (r() - 0.5) * 0.44, side = r() > 0.5 ? 1 : -1;
        for (let i = 0; i < 3; i++) {
          const b = r(), k = (t - at - i * 0.05) / (d * [1, 0.8, 0.66][i]), o = [0, side, -side][i];
          if (k <= 0 || k >= 1) continue;
          const Z = min(h * 0.62, w * 1.05) * big * [1, 0.66, 0.46][i] * (0.9 + 0.2 * b), [p0, p1] = ART[(t * 11 + b * 7) % 2 < 1 ? 'flame' : 'flame2'], tall = Z * out(clip(k * 5)) * (1.22 + 0.12 * sin(t * 17 + b * 7)) * (1 + 0.25 * k);
          const lean = max(-0.3, tilt + o * 0.34) + 0.04 * sin(t * 7 + b * 6) + 0.3 * k, up = tall * 0.86;
          put('tex', x + o * Z * 0.62 + sin(lean) * up, y - cos(lean) * up - k * k * h * 0.12, Z * (0.7 - 0.2 * k) * (b > 0.5 ? 1 : -1), tall, lean, ch, { p0, p1, seed: sd0 + i, ero: clip(k * 1.5 - 0.42) }, e * (1 - k ** 3));
        }
      } else for (let i = 0; i < n; i++) {
        const q = n > 1 ? i / (n - 1) - 0.5 : 0, b = r(), life = d * (0.75 + 0.25 * r()), k = (t - at - abs1(q) * 0.12) / life, H = h * (1 - 0.7 * q * q * 2) * (0.75 + 0.4 * b);
        if (k <= 0 || k >= 1) continue;
        const g1 = out(clip(k * 4)), z = w * (n > 1 ? 0.62 : 0.8) * (0.8 + 0.4 * b);
        put('flame', x + q * w * 0.8, y - H * g1 * 0.5, z, H * g1 * 0.56, (b - 0.5) * 0.12, ch, { p0: t * 1.7, p1: 0.9 + z / 62, seed: seed % 97 + i * 5.3 + x * 0.013, ero: clip(k * 1.2 - 0.25) }, e * (n > 2 ? 0.62 : 0.8) * (1.4 - k * 0.6));
      }
      const [k] = start(at, d);
      if (k >= 0) put('glow', x, y - h * 0.15, w * 0.8, h * 0.4, 0, ch, {}, 0.3 * sin(Math.PI * min(1, k * 1.9)));
      if (ember) s.sparks(x, y - h * 0.3, { at: at + 0.05, n: ember, d: d * 1.1, v: 170, a: -Math.PI / 2, spread: 1.6, g: -160, w: 2.4, len: 0.8, drag: 2, ch });
    },
    // 爆発
    boom(x, y, R, { at = 0, ch = M, sub = A, soot = 0.5, e = 1, rip = 7, flat = 0.4, n = 14 } = {}) {
      s.flash(x, y, R * 0.95, { at, ch });
      const [k, r, sd] = start(at + 0.03, 0.62);
      if (k >= 0) {
        const z = R * (0.62 + 0.42 * out(k)), a = r() * TAU;
        put('sheet', x, y - k * R * 0.1, z, z, a, ch, { p0: FIRE, p1: 1 + 13 * k ** 0.8 }, e * (1.7 - k));
        put('tex', x, y - k * R * 0.06, z * 0.82, z * 0.82, a * 0.1, sub, { p0: 5, p1: 3, seed: sd, ero: clip(k * 1.5 - 0.05) }, 0.8 * e);
        put('tex', x, y, z * 0.95, z * 0.95, a, ch, { p0: 6, p1: 3, ero: clip(k * 1.6) }, 0.8);
      }
      s.ring(x, y, R * 1.55, { at: at + 0.02, d: 0.5, w: 0.3, flat, ch, rip });
      s.sparks(x, y, { at: at + 0.02, n, v: R * 5.5, d: 0.75, ch });
      s.debris(x, y, { at: at + 0.02, n: 7, v: R * 4, size: R * 0.085, ch: mix([D, 0.8], [ch, 0.4]) });
      if (soot) s.smoke(x, y - R * 0.15, R * 0.95, { at: at + 0.16, d: 1, ch: D, e: soot });
    },
    smoke(x, y, R, { at = 0, d = 1, ch = D, e = 0.4, up = 0.45, n = 2 } = {}) {
      const r = rng(seed + 7919 * ++calls);
      for (let i = 0; i < n; i++) {
        const a = r() * TAU, b = r() - 0.5, k = (t - at - i * 0.08) / d, z = R * (0.7 + 0.45 * out(clip(k))) * (0.8 + r() * 0.3);
        if (k > 0 && k < 1) put('sheet', x + b * R * 0.7 + R * 0.4 * k, y - up * R * k - i * R * 0.15, z, z, a * 0.12, ch, { p0: SMOKE, p1: 3 + 12 * k, seed: i * 3 + x * 0.01, ero: clip(0.12 + (k - 0.3) * 1.1) }, e * 0.42 * (1 - k * 0.6) * clip(k * 8));
      }
    },
    mist(x, y, R, { at = 0, d = 1.2, ch = M, e = 0.35 } = {}) { s.smoke(x, y, R * 0.72, { at, d, ch, e: e * 1.3, up: 0.15, n: 3 }); }, // 色のついた、薄いもや
    // 光が集まる
    gather(x, y, R, { at = 0, d = 0.6, n = 22, ch = M, swirl = 0.7, e = 1.1 } = {}) {
      const r = rng(seed + 7919 * ++calls);
      for (let i = 0; i < n; i++) {
        const a = r() * TAU, k = (t - at - r() * d * 0.45) / (d * 0.55), q = 0.6 + r() * 0.5;
        if (k <= 0 || k >= 1) continue;
        const z = R * q * (1 - k * k), th = a + swirl * k * k * 2;
        put('streak', x + cos(th) * z, y + sin(th) * z, 6 + 26 * k, 2.4 * (0.5 + k * 0.6), th + 0.5 * swirl, ch, { p0: -0.6 }, e * clip(k * 3));
      }
      const [k] = start(at, d);
      if (k >= 0) { put('glow', x, y, R * 0.4 * k, R * 0.4 * k, 0, mix([ch, 1], [W, 0.7 * k]), {}, k); }
    },
    // ただよう光の粒
    motes(x, y, R, { at = 0, d = 1.4, n = 14, up = 70, ch = M, size = 5, e = 1.1, flat = 1 } = {}) {
      const r = rng(seed + 7919 * ++calls);
      for (let i = 0; i < n; i++) {
        const a = r() * TAU, q = Math.sqrt(r()), k = (t - at - r() * d * 0.4) / (d * 0.6), z = size * (0.5 + r()), w = r() * 9;
        if (k <= 0 || k >= 1) continue;
        const X = x + cos(a) * q * R + sin(k * 5 + w) * 9, Y = y + sin(a) * q * R * flat - up * k, tw = sin(Math.PI * k) * (0.65 + 0.35 * sin(t * 13 + w));
        put('glow', X, Y, z * 2.4, z * 2.4, 0, ch, { p0: 3 }, e * tw);
        if (i % 3 === 0) put('tex', X, Y, z * 4.2, z * 4.2, 0, ch, { p0: 6, p1: 0 }, e * 0.8 * tw);
      }
    },
    // 羽根・花びら・雪。裏返りながら舞う
    tumble(art, x, y, R, { at = 0, d = 1.6, n = 9, size = 20, fall = 60, swirl = 0, burst = 0, ch = M, e = 0.95 } = {}) {
      const r = rng(seed + 7919 * ++calls), [p0, p1] = ART[art];
      for (let i = 0; i < n; i++) {
        const a = r() * TAU, q = 0.25 + 0.75 * Math.sqrt(r()), k = (t - at - r() * d * 0.25) / (d * 0.75), z = size * (0.55 + 0.75 * r()), w = r() * 9, sp = (r() - 0.5) * 5;
        if (k <= 0 || k >= 1) continue;
        const go = burst ? out(k) * burst + 1 - burst : 1, th = a + swirl * k, X = x + cos(th) * q * R * go + sin(k * 6 + w) * 12 + 45 * k, Y = y + sin(th) * q * R * go * (swirl ? 0.7 : 1) + fall * k * k;
        put('tex', X, Y, z, z * (0.35 + 0.65 * abs1(cos(k * 7 + w))), w + sp * k, ch, { p0, p1, seed: w, ero: clip((k - 0.6) * 2.5) }, e * clip(k * 7));
      }
    },
    // 紋章の陣。寝かせて描く
    rune(x, y, R, { at = 0, d = 1.5, flat = 0.45, rot = 0, dir = 1, ch = A, e = 0.75, art = 'rune' } = {}) {
      const [k, , sd] = start(at, d);
      if (k < 0) return;
      const z = R * (0.75 + 0.25 * pop(clip(k * 6)) + 0.06 * k), er = max(1 - clip(k * 9), clip((k - 0.45) * 1.7)), [p0, p1] = ART[art], f = env(k);
      put('tex', x, y, z, z * flat, rot, ch, { p0, p1, spin: dir * out(k) * 1.9, seed: sd, ero: er * 0.98 }, e * f);
      put('ticks', x, y, z * 1.12, z * 1.12 * flat, rot, ch, { p0: 60, p1: 0.075, spin: dir * t * 0.5, seed: sd, ero: er }, e * f);
      put('ring', x, y, z * 1.3, z * 1.3 * flat, rot, ch, { p0: 0.9, p1: 0.05, seed: sd, ero: er * 0.9 }, e * 0.8 * f);
      put('glow', x, y, z, z * flat, rot, ch, {}, 0.22 * sin(Math.PI * k));
    },
    // 本家の配置マスのような、細いひし形の枠
    deploy(x, y, R, { at = 0, d = 0.6, ch = A, n = 4, spin = n === 4 ? Math.PI / 4 : 0, flat = 1, e = 0.8 } = {}) {
      const [k] = start(at, d);
      if (k < 0) return;
      const z = R * (1.45 - 0.45 * snap(clip(k * 2))), f = clip(k * 8) * clip((1 - k) * 3);
      put('frame', x, y, z, z * flat, 0, ch, { p0: n, p1: 2.6 / z, spin }, e * f);
      put('frame', x, y, z * 1.12, z * 1.12 * flat, 0, ch, { p0: n, p1: 3.4 / z, p2: 0.84, spin }, e * f);
    },
    bolt(x0, y0, x1, y1, { at = 0, d = 0.4, amp = 0.5, w = 60, ch = M, e = 1 } = {}) {
      const [k, , sd] = start(at, d);
      if (k < 0) return;
      const L = hypot(x1 - x0, y1 - y0) / 2, a = atan2(y1 - y0, x1 - x0), beat = Math.floor(t * 24), f = (beat % 3 === 1 ? 0.55 : 1) * (1 - k * k);
      put('bolt', (x0 + x1) / 2, (y0 + y1) / 2, L, w, a, mix([ch, 1], [W, 0.45]), { p0: amp, p1: clip(k * 9) * 1.05, seed: sd + beat * 1.7 }, e * f);
      put('bolt', (x0 + x1) / 2, (y0 + y1) / 2, L, w * 1.3, a, ch, { p0: amp * 1.5, p1: clip(k * 9) * 1.05, seed: sd + 31 + beat * 2.3 }, 0.55 * e * f);
      put('glow', x1, y1, w * 0.8, w * 0.8, 0, ch, {}, 0.7 * e * f);
    },
    // 飛び道具。bend で弧を描く。着くのは at + d
    shot(x0, y0, x1, y1, { at = 0, d = 0.24, bend = 0, size = 8, ch = M, core = W, tail = 0.5, e = 1 } = {}) {
      const [k, , sd] = start(at, d * 1.5);
      if (k < 0) return;
      const dx = x1 - x0, dy = y1 - y0; if (Math.abs(dy) > Math.abs(dx) && dy * bend > 0) bend = -bend; // 急な角度のときは、前へふくらませる
      const pos = q => { const h = 4 * q * (1 - q) * bend; return [x0 + dx * q - dy * h, y0 + dy * q + dx * h]; }, q = k * 1.5, N = 9;
      for (let i = 0; i < N; i++) { // 尾。先頭が着いたあとも、少し遅れて消える
        const a = clip(q - i / N * tail), b = clip(q - (i + 1.6) / N * tail);
        if (a <= b) continue;
        const [ax, ay] = pos(a), [bx, by] = pos(b), L = hypot(ax - bx, ay - by) / 2, f = 1 - i / N;
        put('streak', (ax + bx) / 2, (ay + by) / 2, L * 1.35 + 2, size * (0.35 + 0.75 * f), atan2(ay - by, ax - bx), ch, { p0: 0.4, seed: sd }, e * f * 0.9);
      }
      if (q >= 1) return;
      const [x, y] = pos(q), [bx, by] = pos(max(0, q - 0.03)), a = atan2(y - by, x - bx);
      put('streak', x, y, size * 4.2, size * 0.95, a, mix([ch, 1.1], [core, 0.9]), { p0: 0.6 }, 1);
      put('glow', x, y, size * 2.6, size * 2.6, 0, ch, { p0: 3 }, 0.7 * e);
    },
    // 空から突き刺さる
    drop(art, x, y, z, { at = 0, stay = 0.7, lean = 0, ch = M, e = 1, far = 420, hit = true } = {}) {
      const [k, , sd] = start(at, 0.15 + stay), T = t - at, q = clip(T / 0.15), [p0, p1] = ART[art], c = cos(lean + Math.PI / 2), n = sin(lean + Math.PI / 2);
      if (k >= 0) {
        const go = (1 - q * q) * far, X = x - c * (go + z * 0.8), Y = y - n * (go + z * 0.8), er = clip((T - 0.15 - stay * 0.35) / (stay * 0.65));
        if (q < 1 || T < 0.3) put('streak', X - c * z * 1.6, Y - n * z * 1.6, z * 2.6, z * 0.16, lean + Math.PI / 2, ch, { p0: 0.7 }, 0.9 * (1 - clip((T - 0.12) * 6)));
        put('tex', X, Y, z, z, lean, ch, { p0, p1, seed: sd, ero: er * 0.98 }, e * (T < 0.22 ? 1.5 : 1.05));
        put('glow', X, Y, z * 0.5, z * 1.1, lean, ch, {}, 0.3 * clip(1 - er * 2));
      }
      if (hit) {
        s.flash(x, y, z * 0.62, { at: at + 0.14, ch });
        s.ring(x, y, z * 0.95, { at: at + 0.14, d: 0.45, flat: 0.36, ch, rip: 3 });
        const [m, , s2] = start(at + 0.14, stay);
        if (m >= 0) put('tex', x, y, z * 0.75, z * 0.75 * 0.4, 0, mix([ch, 0.8], [D, 0.4]), { p0: 3, p1: -1, seed: s2, ero: m * 0.95 }, 1);
        s.sparks(x, y, { at: at + 0.14, n: 7, v: 330, a: -Math.PI / 2, spread: 2.4, d: 0.5, ch });
      }
    },
    // 象徴の絵。ぱっと出て、欠けながら消える
    glyph(art, x, y, z, { at = 0, d = 1, rot = 0, spin = 0, ch = M, back = D, e = 0.85, flat = 1, mirror = 1, echo = 1 } = {}) {
      const [k, , sd] = start(at, d);
      if (k < 0) return;
      const [p0, p1] = ART[art], q = z * (0.55 + 0.45 * pop(clip(k * d / 0.2)) + 0.07 * k), a = rot + spin * (t - at), er = max(0.7 - k * d / 0.12, clip((k - 0.45) * 1.8)), f = env(k, 0.62);
      if (back) put('tex', x, y, q * 1.02, q * 1.02 * flat * mirror, a, back, { p0, p1, seed: sd, ero: max(er, 0.18) }, 0.2);
      put('tex', x, y, q, q * flat * mirror, a, ch, { p0, p1, p2: 1 + t, seed: sd, ero: er }, e * f * 1.15);
      put('glow', x, y, q * 1.25, q * 1.25 * flat, 0, ch, {}, 0.28 * sin(Math.PI * k));
      if (echo) { const m = clip((k * d) / 0.4); if (m < 1) put('tex', x, y, q * (1 + 0.45 * out(m)), q * (1 + 0.45 * out(m)) * flat * mirror, a, ch, { p0, p1, ero: m * 0.9 }, 0.45 * (1 - m)); }
    },
    disc(x, y, R, { at = 0, d = 0.95, a = 0, flat = 0.62, rot = 0, ch = M, e = 0.75 } = {}) {
      const [k, , sd] = start(at, d);
      if (k < 0) return;
      put('disc', x, y, R, R * flat, rot, ch, { p0: t, p1: snap(clip(k * 2.4)) * 1.13, spin: a, seed: sd, ero: clip((k - 0.3) * 1.4) }, e * env(k, 0.6));
    },
    hexes(x, y, R, { at = 0, d = 1.4, flat = 1, n = 7, ch = M, e = 0.85 } = {}) {
      const [k, , sd] = start(at, d);
      if (k >= 0) put('hex', x, y, R, R * flat, 0, ch, { p0: t, p1: n, p2: 1.35 * out(clip(k * 2.6)), seed: Math.floor(sd), ero: clip((k - 0.25) * 1.3) }, 1.25 * e * env(k, 0.7));
    },
    bubble(x, y, R, { at = 0, d = 1.3, ch = M, e = 0.8, flat = 1 } = {}) {
      const [k, , sd] = start(at, d);
      if (k >= 0) { const z = R * (0.95 * pop(clip(k * 7)) + 0.07 * k); put('bubble', x, y, z, z * flat, 0, ch, { p0: t, seed: sd, ero: clip((k - 0.5) * 1.8) }, 1.3 * e * env(k, 0.6)); }
    },
    // 流れるすじ（風・水・気の流れ）
    flow(x, y, len, w, { at = 0, d = 1, rot = 0, bend = 0, speed = 1.6, rep = 1, ch = M, e = 0.9 } = {}) {
      const [k, , sd] = start(at, d);
      if (k >= 0) put('flow', x, y, len / 2, w, rot, ch, { p0: t * speed, p1: rep, p2: bend, seed: sd, ero: max(0.9 - k * 9, clip((k - 0.25) * 1.3)) }, e * env(k, 0.6));
    },
    // 渦。右回り（上側が前へ進む）。素材は左回りなので裏返す
    vortex(x, y, R, { at = 0, d = 1.2, flat = 0.7, ch = M, e = 0.8, close = 0 } = {}) {
      const [k, , sd] = start(at, d), z = R * (close ? 1.25 - 0.75 * ease(clip(k)) : 0.6 + 0.4 * out(clip(k)));
      if (k >= 0) put('tex', x, y, z, -z * flat, 0, ch, { p0: 2, p1: -1, spin: -5 * out(clip(k)) * d, seed: sd, ero: max(0.85 - k * 9, clip((k - 0.3) * 1.35)) }, e * env(k, 0.6));
    },
    // 生えてくる結晶
    grow(x, y, z, a, { at = 0, d = 1.1, ch = M, e = 0.95, art = 'shard' } = {}) {
      const [k, r, sd] = start(at, d), [p0, p1] = ART[art];
      if (k >= 0) {
        const q = pop(clip(k * d / 0.16)) * z, c = sin(a), n = -cos(a), er = clip((k - 0.5) * 2);
        put('tex', x + c * q * 0.85, y + n * q * 0.85, q * (0.8 + r() * 0.3), q, a, ch, { p0, p1, seed: sd, ero: er }, e * env(k, 0.75));
      }
      s.debris(x + sin(a) * z, y - cos(a) * z, { at: at + d * 0.68, n: 4, v: 150, size: z * 0.13, d: 0.5, ch });
    },
    beam(x0, y0, x1, y1, w, { at = 0, d = 0.6, ch = M, e = 1 } = {}) {
      const [k, , sd] = start(at, d);
      if (k < 0) return;
      const L = hypot(x1 - x0, y1 - y0) / 2, a = atan2(y1 - y0, x1 - x0), th = w * (k < 0.15 ? 0.5 + k * 3.6 : (1 - (k - 0.15) / 0.85) ** 0.6);
      put('beam', (x0 + x1) / 2, (y0 + y1) / 2, L, th, a, mix([ch, 1], [W, 0.35]), { p0: t * 2, p1: clip(k * 7) * 1.06, seed: sd, ero: clip((k - 0.55) * 1.7) }, e);
      put('streak', (x0 + x1) / 2, (y0 + y1) / 2, L * 1.05, th * 2.4, a, ch, {}, 0.3 * e * (1 - k));
    },
    // 上に抜ける光の柱
    pillar(x, y, w, h, { at = 0, d = 1.1, ch = M, e = 0.7 } = {}) {
      const [k, , sd] = start(at, d);
      if (k < 0) return;
      const f = env(k, 0.3), H = h * 1.25 * out(clip(k * 6));
      put('beam', x, y - H / 2, H / 2, w * 1.5 * (0.5 + 0.5 * f), -Math.PI / 2, ch, { p0: t, p1: 1.4, p2: 1, seed: sd }, e * 1.3 * f);
      put('ring', x, y, w * 1.9, w * 0.75, 0, ch, { p0: 0.86, p1: 0.2, seed: sd }, e * 0.8 * f);
      put('glow', x, y, w * 2, w * 0.8, 0, ch, {}, 0.3 * f);
    },
    clock(x, y, R, { at = 0, d = 1.6, flat = 1, ch = M, sub = A, e = 0.85, fast = 5 } = {}) {
      const [k, , sd] = start(at, d);
      if (k < 0) return;
      const z = R * (pop(clip(k * 7)) + 0.05 * k), er = max(1 - clip(k * 9), clip((k - 0.45) * 1.8)), [p0, p1] = ART.hand; e *= env(k, 0.6);
      put('ticks', x, y, z, z * flat, 0, ch, { p0: 60, p1: 0.13, seed: sd, ero: er }, e);
      put('frame', x, y, z * 1.06, z * 1.06 * flat, 0, ch, { p0: 48, p1: 0.022 }, e * (1 - er));
      put('ring', x, y, z * 0.86, z * 0.86 * flat, 0, sub, { p0: 0.9, p1: 0.1, seed: sd, ero: er * 0.9 }, e * 0.8);
      put('tex', x, y, z * 0.62, z * 0.62 * flat, 0, sub, { p0: 1, p1: -1, spin: t * 0.6, seed: sd, ero: er }, e * 0.55);
      for (const [a, l, c] of [[t * fast, 0.8, ch], [t * fast / 12 + 2, 0.55, mix([ch, 0.7], [D, 0.6])]]) put('tex', x + sin(a) * z * l * 0.45, y - cos(a) * z * l * 0.45 * flat, z * l * 0.52, z * l * 0.52, atan2(sin(a), cos(a) * flat), c, { p0, p1, ero: er }, 1);
    },
    // 天使の光輪
    halo(x, y, R, { at = 0, d = 2, ch = M, e = 1 } = {}) {
      const [k, , sd] = start(at, d);
      if (k < 0) return;
      const z = R * pop(clip(k * 7)), er = clip((k - 0.5) * 2); e *= env(k, 0.65);
      put('ring', x, y, z * 1.12, z * 0.36, 0, ch, { p0: 0.86, p1: 0.22, seed: sd, ero: er }, e);
      put('ring', x, y, z * 1.02, z * 0.31, 0, W, { p0: 0.86, p1: 0.07, seed: sd, ero: er }, 0.9 * e);
      for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + t * 0.7; put('streak', x + cos(a) * z * 1.32, y + sin(a) * z * 0.42, 11, 2.6, atan2(sin(a) * 0.32, cos(a)), ch, { ero: er }, e); }
      put('glow', x, y, z * 1.6, z * 0.9, 0, ch, {}, 0.14 * sin(Math.PI * k));
    },
    // 光の翼。m = 左(-1) / 右(1)
    wings(x, y, R, m, { at = 0, d = 1.8, ch = M, e = 0.9 } = {}) {
      const [k, , sd] = start(at, d);
      if (k < 0) return;
      const o = pop(clip(k * 6)), er = max(0.8 - k * 9, clip((k - 0.45) * 1.8)); e *= env(k, 0.65);
      for (let i = 0; i < 7; i++) { // 1枚ずつ離れて浮く光の羽根
        const q = i / 6, a = (0.18 - 1.25 * q) * o - 0.06 * sin(t * 3 + i * 0.6), L = R * (0.4 + 0.42 * q) * (0.6 + 0.4 * o), r0 = R * 0.26, c = cos(a) * m, n = sin(a), X = x + c * (r0 + L * 0.6), Y = y + n * (r0 + L * 0.6) - R * 0.12 * q;
        put('shard', X, Y, L * 0.62, R * (0.085 - 0.04 * q), atan2(n, c) - m * 0.22, ch, { p0: 0.4, seed: sd + i, ero: er }, e);
        put('streak', X, Y, L * 0.66, 1.5, atan2(n, c) - m * 0.22, mix([ch, 0.6], [W, 0.9]), { ero: er }, 0.8);
      }
      put('glow', x + m * R * 0.5, y - R * 0.3, R * 0.6, R * 0.5, 0, ch, {}, 0.1 * sin(Math.PI * k));
    },
    // 絵を飛ばして、刺す・当てる。絵は下向きに描いてあるので、進む向きへ回す。spin なら回りながら飛ぶ。着くのは at + d
    fly(art, x0, y0, x1, y1, z, { at = 0, d = 0.16, stay = 0.45, spin = 0, bend = 0, ch = M, e = 1, tail = 1 } = {}) {
      const [k, , sd] = start(at, d + stay), T = t - at, q = clip(T / d), dx = x1 - x0, dy = y1 - y0, [p0, p1] = ART[art];
      if (k < 0) return;
      const pos = v => { const h = 4 * v * (1 - v) * bend; return [x0 + dx * v - dy * h, y0 + dy * v + dx * h]; }, [x, y] = pos(q), [bx, by] = pos(max(0, q - 0.04)), a = q > 0.04 ? atan2(y - by, x - bx) : atan2(dy, dx), er = clip((T - d - stay * 0.3) / (stay * 0.7)), c = cos(a), n = sin(a), L = hypot(dx, dy), f = 1 - clip((T - d) * 7);
      if (tail && f > 0) { put('streak', x - c * z * 1.5, y - n * z * 1.5, max(z * 1.6, min(L * 0.34, z * 3)), z * 0.2, a, ch, { p0: 0.7 }, 0.75 * tail * f); put('streak', x - c * z * 1.7, y - n * z * 1.7, z * 1.9, 1.8, a, mix([W, 1], [ch, 0.6]), { p0: 0.6 }, tail * f); }
      put('tex', x - (spin ? 0 : c * z * 0.8), y - (spin ? 0 : n * z * 0.8), z, z, spin ? a + spin * min(T, d) : a - Math.PI / 2, ch, { p0, p1, seed: sd, ero: er * 0.98 }, e * (T < d + 0.07 ? 1.5 : 1.05));
    },
    // 太い筆の一払い。後ろから前へ伸び、かすれて消える
    stroke(x, y, len, w, a, { at = 0, d = 0.9, ch = D, e = 0.9 } = {}) {
      const [k, , sd] = start(at, d);
      if (k < 0) return;
      const q = snap(clip(k * 3)), h = len / 2 * q, back = len / 2 * (1 - q), [p0, p1] = ART.brush;
      put('tex', x - cos(a) * back, y - sin(a) * back, h, w * (0.8 + 0.2 * q), a, ch, { p0, p1, seed: sd, ero: clip((k - 0.35) * 1.5) }, e * env(k, 0.7));
    },
    // 龍。path(0〜1) の道を、頭から尾まで連なって進む。len = 体の長さ（道の割合）
    serpent(path, w, { at = 0, d = 1.3, len = 0.6, ch = M, sub = A, head = 2.6, e = 1 } = {}) {
      const [k, , sd] = start(at, d);
      if (k < 0) return;
      const go = ease(clip(k * 1.25)) * (1 + len * 0.25), N = 44, f = clip(k * 8) * clip((1 - k) * 3.2), P = Array.from({ length: N + 1 }, (_, i) => path(go - i / N * len)), up = clip((k - 0.62) * 2.4);
      for (let i = N - 1; i >= 0; i--) {
        if (go - (i + 1) / N * len < 0) continue; // まだ道に出ていない
        const [x0, y0] = P[i + 1], [x1, y1] = P[i], q = i / N, a = atan2(y1 - y0, x1 - x0), th = w * (0.35 + 0.65 * sin(Math.PI * min(1, q * 0.8 + 0.3)) ** 0.8) * (1 - q ** 3) + 1, L = hypot(x1 - x0, y1 - y0) * 0.75, X = (x0 + x1) / 2, Y = (y0 + y1) / 2, z = e * f * (1 - clip(up * 1.6 - (1 - q) * 0.6)), s1 = sin(a), c1 = cos(a);
        put('streak', X, Y, L, th, a, mix([ch, 0.8], [D, 0.28]), { p1: 0.35, p2: 1 }, 0.62 * z);
        put('streak', X + s1 * th * 0.72, Y - c1 * th * 0.72, L, 1.7, a, ch, { p1: 1, p2: 1 }, 1.5 * z); put('streak', X - s1 * th * 0.72, Y + c1 * th * 0.72, L, 1.4, a, sub, { p1: 1, p2: 1 }, 1.2 * z);
        put('streak', X - s1 * th * 0.1, Y + c1 * th * 0.1, th * 0.62, 1.5, a + 1.1, mix([ch, 0.7], [W, 0.6]), { p0: 0.5, p1: 0.8 }, z); // うろこ
        if (i % 2 === 0) put('shard', X + s1 * th * 1.15, Y - c1 * th * 1.15, th * 0.6, th * 0.26, a - 2.35, sub, { p0: 0.45, seed: sd + i }, z); // 背びれ
      }
      const [x, y] = P[0], [bx, by] = P[2], a = atan2(y - by, x - bx), [p0, p1] = ART.dragon, z = w * head;
      put('tex', x + cos(a) * z * 0.5, y + sin(a) * z * 0.5, z * 1.05, z * 1.05, a, D, { p0, p1, seed: sd, ero: up }, 0.35 * f);
      put('tex', x + cos(a) * z * 0.5, y + sin(a) * z * 0.5, z, z, a, ch, { p0, p1, seed: sd, ero: up }, 1.35 * e * f);
    },
    // つる・茨。後ろから前へ伸びながら、とげ（または葉）を開く。bend = うねり、leaf = 絵の名前
    vine(x0, y0, x1, y1, { at = 0, d = 1.3, bend = 0.12, turns = 1.5, w = 7, n = 9, ch = M, sub = A, leaf = null, e = 1 } = {}) {
      const [k, r, sd] = start(at, d);
      if (k < 0) return;
      const dx = x1 - x0, dy = y1 - y0, L = hypot(dx, dy), g1 = out(clip(k * 2.2)), er = clip((k - 0.5) * 2), N = Math.ceil(L / 13), pos = q => { const o = sin(q * turns * TAU) * L * bend * (0.4 + 0.6 * q); return [x0 + dx * q - dy / L * o, y0 + dy * q + dx / L * o]; };
      let [px, py] = pos(0);
      for (let i = 1; i <= N * g1; i++) {
        const q = i / N, [x, y] = pos(q), a = atan2(y - py, x - px), l = hypot(x - px, y - py) * 0.75, th = w * (1 - q * 0.6) * clip((g1 - q) * 9) * (1 - er) + 0.3;
        put('streak', (x + px) / 2, (y + py) / 2, l, th, a, ch, { p1: 0.7, p2: 1 }, e * (1 - er * 0.6)); put('streak', (x + px) / 2, (y + py) / 2, l, th * 0.35, a, mix([W, 1.1], [ch, 0.6]), { p1: 0.6, p2: 1 }, 0.8 * e * (1 - er)); [px, py] = [x, y];
      }
      for (let i = 0; i < n; i++) {
        const q = (i + 0.3 + r() * 0.4) / n, side = i % 2 ? 1 : -1, [x, y] = pos(q), [bx, by] = pos(q - 0.02), a = atan2(y - by, x - bx) + side * (leaf ? 0.8 : 1.15), z = (leaf ? 2.6 : 2.9) * w * (0.7 + 0.5 * r()) * pop(clip((g1 - q) * 6));
        if (g1 <= q) continue;
        if (leaf) put('tex', x + cos(a) * z, y + sin(a) * z, z, z, a + Math.PI / 2, sub, { p0: ART[leaf][0], p1: ART[leaf][1], seed: sd + i, ero: er }, e);
        else put('streak', x + cos(a) * z * 0.6, y + sin(a) * z * 0.6, z * 0.72, w * 0.55, a, sub, { p0: -0.7, p1: 1, ero: er }, 1.2 * e);
      }
    },
    // 竜巻。寝かせた輪を積み、上ほど太く、風のすじを巻きつける
    twister(x, y, w, h, { at = 0, d = 1.2, ch = M, sub = A, e = 1 } = {}) {
      const [k, , sd] = start(at, d);
      if (k < 0) return;
      const f = clip(k * 7) * clip((1 - k) * 2.2), g1 = out(clip(k * 3));
      for (let i = 0; i < 9; i++) {
        const q = i / 8, R = w * (0.16 + 0.84 * q ** 1.4), Y = y - h * q * g1, X = x + sin(t * 5 - q * 3.4) * w * 0.13 * q, c = i % 3 === 1 ? sub : ch;
        put('ring', X, Y, R / 0.86, R / 0.86 * 0.3, -0.05, c, { p0: 0.86, p1: 0.62, p2: 1, spin: -t * 13 - i * 1.9, seed: sd + i, ero: clip((k - 0.45) * 1.6) }, e * f * 1.1); // 輪ごと回すので、場所は動かない
        put('ring', X, Y, R * 1.13 / 0.86, R * 1.13 / 0.86 * 0.3, -0.05, ch, { p0: 0.86, p1: 0.09, p2: 1, spin: -t * 10 - i * 2.7, seed: sd + i + 20, ero: clip((k - 0.4) * 1.6) }, e * f);
      }
      put('glow', x, y - h * 0.5, w * 0.7, h * 0.6, 0, ch, {}, 0.16 * f);
    },
    // ここから下は画面全体の演出用。b = 画面の範囲 { x, y, w, h }
    // 細い線だけの大きな紋。箔のように照り返す。style: 0=魔法陣 1=文字盤 2=重ねた円 3=雪の結晶 4=ひし形 5=円に内接する線 6=太陽 7=月の満ち欠け 8=八卦 9=うねる輪
    sigil(x, y, R, { at = 0, d = 1.6, n = 8, style = 0, flat = 1, rot = 0, spin = 0.2, ch = M, e = 1 } = {}) {
      const [k, , sd] = start(at, d);
      if (k >= 0) put('sigil', x, y, R, R * flat, rot, ch, { p0: n, p1: out(clip(k * d / 0.5)), p2: style, spin: spin * out(k), seed: sd, ero: clip((k - 0.4) * 1.75), foil: 0.05 + t * 0.55 }, e * env(k, 0.75));
    },
    // 画面を渡る絹糸の束。後ろから入って、前へ抜ける
    silk(b, y, w, { at = 0, d = 1.5, n = 14, rot = 0, ch = M, e = 1 } = {}) {
      const [k, , sd] = start(at, d);
      if (k >= 0) put('silk', b.x + b.w / 2, b.y + b.h * y, b.w * 0.62, w, rot, ch, { p0: t * 1.2, p1: 0.15 + 1.95 * out(k), p2: n, seed: sd, foil: 0.05 + t * 0.5 }, e * clip((1 - k) * 3));
    },
    rays(x, y, R, { at = 0, d = 1.1, hole = 0.06, ch = M, e = 0.5 } = {}) {
      const [k, , sd] = start(at, d);
      if (k >= 0) put('rays', x, y, R, R, 0, ch, { p1: hole, p2: 0.1 + 1.9 * out(k), seed: sd }, e * 1.4 * (1 - k ** 3));
    },
    // 画面のふちに引く細い枠と、ごく薄い色（e が色の濃さ）
    edge(b, w, { at = 0, d = 1.6, ch = M, e = 0.5 } = {}) {
      const [k, , sd] = start(at, d);
      if (k >= 0) put('edge', b.x + b.w / 2, b.y + b.h / 2, b.w / 2, b.h / 2, 0, ch, { p0: w, p1: 1.1 * out(clip(k * 2.6)), p2: e * 0.3 * clip(k * 6) * (1 - k), seed: sd, foil: 0.05 + t * 0.5 }, 1.1 * clip((1 - k) * 2.5));
    },
    // 画面いっぱいの小さなきらめき。後ろから前へ順に灯る
    dust(b, { at = 0, d = 1.5, n = 34, size = 5, ch = M, e = 1.1 } = {}) {
      const r = rng(seed + 7919 * ++calls);
      for (let i = 0; i < n; i++) {
        const q = (i + r()) / n, y = r(), far = r() ** 2, k = (t - at - q * d * 0.45) / (d * 0.55), z = size * (0.5 + 1.3 * far), w = r() * 9;
        if (k <= 0 || k >= 1) continue;
        const f = sin(Math.PI * k) ** 0.7 * (0.6 + 0.4 * sin(t * 15 + w)), X = b.x + b.w * q + 60 * k * (0.4 + far), Y = b.y + b.h * y - 16 * k;
        put('streak', X, Y, z * 3.4 * f, 1.3, 0, ch, { p1: 0.7 }, e); put('streak', X, Y, z * 3.4 * f, 1.3, Math.PI / 2, ch, { p1: 0.7 }, e); put('shard', X, Y, z * 0.4, z * 0.4, 0, ch, { p0: 1 }, e * f);
      }
    },
    // 花びら・雪・羽根が、画面いっぱいを前へ流れる。奥は小さく薄く、手前は大きい
    drift(art, b, { at = 0, d = 1.7, n = 24, size = 14, fall = 70, ch = M, e = 0.95 } = {}) {
      const r = rng(seed + 7919 * ++calls), [p0, p1] = ART[art];
      for (let i = 0; i < n; i++) {
        const q = (i + r()) / n, y = r(), far = r() ** 1.6, k = (t - at - q * d * 0.3) / (d * 0.7), z = size * (0.45 + 1.1 * far), w = r() * 9, sp = (r() - 0.5) * 4;
        if (k <= 0 || k >= 1) continue;
        put('tex', b.x + b.w * (q * 1.02 - 0.1) + (90 + 190 * far) * out(k), b.y + b.h * y + fall * (0.5 + far) * k + sin(k * 5 + w) * 12, z, z * (0.3 + 0.7 * abs1(cos(k * 6 + w))), w + sp * k, ch, { p0, p1, seed: w, ero: clip((k - 0.6) * 2.5) }, e * (0.55 + 0.45 * far) * clip(k * 6));
      }
    },
    // 方眼だけを大きく波打たせる
    wave(x, y, R, amp, { at = 0, d = 1.2 } = {}) { const [k] = start(at, d); if (k >= 0) g.ripple(x * u, y * u, R * out(k) * u, amp * u * (1 - k) ** 1.3); },
    // 五線譜
    staff(x, y, R, rot, { at = 0, d = 1.8, ch = M, e = 0.8 } = {}) {
      const [k, , sd] = start(at, d);
      if (k < 0) return;
      const c = cos(rot), z = sin(rot);
      for (let i = -2; i <= 2; i++) { const L = R * snap(clip(k * 3 - (i + 2) * 0.06)); put('streak', x - z * i * 15, y + c * i * 15, L, 2, rot, ch, { p1: 1, seed: sd + i, ero: clip((k - 0.6) * 2.5) }, e); }
    },
  };
  return s;
}

// 書いた跡。p = 点、t = 書いてからの秒。部品はすべて1秒以内に消える
export function trace(g, p, t, u = 1) {
  const r = rng(p.i * 7919 + 13), x = p.x / u, y = p.y / u;
  const put = (kind, X, Y, w, h, rot, ch, o, k) => g.add(KIND[kind], X * u, Y * u, w * u, h * u, rot, ch, o, k);
  const drift = (up, life) => { const k = t / (life * (0.7 + 0.3 * r())), s = r() < 0.5 ? -1 : 1, off = 9 + r() * 13; return [k, x + cos(p.a + s * 1.57) * (off + 22 * out(clip(k))), y + sin(p.a + s * 1.57) * (off + 22 * out(clip(k))) + up * k * k]; }; // 字の上でなく、線の脇へ逃がす
  const L = (p.l ?? 10) / u, b = p.b ?? p.a, X0 = x - cos(p.a) * L, Y0 = y - sin(p.a) * L;
  return {
    // 線に巻きつく光の糸。ペン先で束になり、古くなるほど広がって細く消える
    dot(ch, e = 1, sub = ch) {
      const k = t / 0.85;
      if (k >= 1) return;
      const f = (1 - k) ** 1.5;
      put('glow', x, y, 24, 24, 0, ch, { p0: 2 }, 0.2 * e * f);
      for (let j = 0; j < 4; j++) {
        const wave = q => (j - 1.5) * (1.6 + 5 * k) + sin(q * (0.26 + j * 0.08) + j * 2.1) * (3 + 7 * k), o0 = wave(p.i - 1), o1 = wave(p.i);
        const ax = X0 - sin(b) * o0, ay = Y0 + cos(b) * o0, bx = x - sin(p.a) * o1, by = y + cos(p.a) * o1; // 前の点の向きから続けると、曲がり角でも切れない
        put('streak', (ax + bx) / 2, (ay + by) / 2, hypot(bx - ax, by - ay) * 0.75, (j % 3 ? 2.6 : 1.5) * (1 - k) + 0.3, atan2(by - ay, bx - ax), j === 3 ? sub : ch, { p1: 0.6, p2: 1 }, (j === 1 ? 1.5 : 0.95) * e * f);
      }
      if (t < 0.09) { put('tex', x, y, 26 - t * 150, 26 - t * 150, r() * TAU, ch, { p0: 6, p1: 1 }, 1.2); put('glow', x, y, 8, 8, 0, W, { p0: 1.5 }, 0.9); } // ペン先のきらめき
    },
    // きらっと光る粒
    star(z, ch, up) { const [k, X, Y] = drift(up, 0.95), f = 0.7 + r() * 0.7, w = r() * 9; if (k < 1) { const q = z * f * (0.6 + 0.4 * abs1(sin(t * 9 + w))) * (1 - k * k); put('tex', X, Y, q * 2.6, q * 2.6, w * 0.1, ch, { p0: ART.star[0], p1: ART.star[1] }, 1.3); put('shard', X, Y, q * 0.42, q * 0.42, w, ch, { p0: 1 }, 1.4); } },
    // 小さな煙
    puff(z, ch, up) { const [k, X, Y] = drift(up, 1), f = 0.7 + r() * 0.6, a = r() * TAU; if (k < 1) put('sheet', X, Y, z * f * (1 + 0.8 * k), z * f * (1 + 0.8 * k), a, ch, { p0: SMOKE, p1: 3 + 11 * k, seed: a, ero: clip(k * 0.9) }, 0.6 * (1 - k)); },
    spark(v, len, fall = 380) { const a = p.a + Math.PI + (r() - 0.5) * 2.4, life = 0.25 + r() * 0.4, k = t / life, q = v * (0.5 + r()); if (k < 1) { const vx = cos(a) * q, vy = sin(a) * q + fall * t; put('streak', x + vx * t * (1 - k * 0.4), y + sin(a) * q * t * (1 - k * 0.4) + fall * t * t / 2, 5 + 7 * len, 1.7 * (1.1 - k), atan2(vy, vx), M, { p0: 0.5 }, 1.2 * (1 - k * k)); } },
    leaf(art, z, up, ch = M) { const [k, X, Y] = drift(up, 1), [p0, p1] = ART[art], w = r() * 9, f = 0.7 + r() * 0.6; if (k < 1) put('tex', X, Y, z * f, z * f * (0.4 + 0.6 * abs1(cos(k * 5 + w))), w + k * 2, ch, { p0, p1, seed: w, ero: clip((k - 0.5) * 2) }, 0.9 * clip(k * 8)); },
    fire(z) { const k = t / (0.45 + r() * 0.3), w = 0.8 + r() * 0.5; if (k < 1) put('flame', x, y - z * w * 0.9, z * w * 0.9, z * w * 1.5 * (0.6 + 0.6 * out(k)), (r() - 0.5) * 0.4, M, { p0: t * 1.6, p1: 1.2, seed: p.i * 0.77, ero: clip(k * 1.1 - 0.1) }, 0.8 * (1.1 - k)); },
    circle(R) { const k = t / 0.7; if (k < 1) put('ring', x, y, R * out(k) / 0.86, R * out(k) / 0.86 * 0.5, 0, M, { p0: 0.86, p1: 0.3 * (1 - k) + 0.04, seed: p.i, ero: k * 0.8 }, 0.8 * (1 - k)); },
    dial(R) { const k = t / 0.9; if (k < 1) put('ticks', x, y, R * (0.8 + 0.4 * out(k)), R * (0.8 + 0.4 * out(k)), 0, M, { p0: 12, p1: 0.34, spin: t * 2.5, seed: p.i, ero: clip(k * 1.2 - 0.2) }, 0.75); },
    poly(R, n) { const [k, X, Y] = drift(-20, 0.9); if (k < 1) put('frame', X, Y, R * (0.8 + 0.3 * k), R * (0.8 + 0.3 * k), 0, M, { p0: n, p1: 0.09, spin: 0.5 + k }, 1.1 * (1 - k)); },
    chip(z, up, ch = M) { const [k, X, Y] = drift(up, 1); if (k < 1) put('shard', X, Y, z, z * 0.6 * (0.4 + 0.6 * abs1(cos(k * 6 + p.i))), p.i + k * 3, ch, { p0: 0.5 }, 0.95 * (1 - k ** 3)); },
    spike() { const s = r() < 0.5 ? -1 : 1, a = p.a + s * (1 + r() * 0.8), k = t / 0.5, L = 13 * out(clip(k * 5)); if (k < 1) put('streak', x + cos(a) * (9 + L), y + sin(a) * (9 + L), L, 2.6 * (1 - k), a, M, { p0: -0.6, p1: 1 }, 1); },
  };
}
function abs1(v) { return v < 0 ? -v : v; }

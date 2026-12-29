// 振り付けを書くための道具。scenes.js〜scenes4.js が使う
import { M, A, D, W, mix } from './parts.js';

export const PI = Math.PI, TAU = PI * 2, { sin, cos, max, min, abs } = Math, out = k => 1 - (1 - k) ** 3, ease = k => k * k * (3 - 2 * k);
export const each = (n, fn) => { for (let i = 0; i < n; i++) fn(i, n > 1 ? i / (n - 1) - 0.5 : 0); };
export const MA = mix([M, 0.7], [A, 0.6]), MD = mix([M, 0.5], [D, 0.9]), MW = mix([M, 0.8], [W, 0.6]);
// 技1つ。hitAt = 主役の一撃が当たる時刻（ここで一拍止まる）。home = 近くの空きでなく、書いた字の所で出す型の番号
// 決まり: 主役の形は1つ。0.7秒までに山場を作り、あとは薄れるだけにする。脇役（火花・輪・煙）は主役より小さく短く
export const skill = (hitAt, fn, home = []) => Object.assign(fn, { hitAt, home });
export const hit = (s, x, y, R, { at = 0, flat = 1, rip = 7, ch = M, a = 0, spread = TAU } = {}) => { s.flash(x, y, R * 0.8, { at, ch }); s.spikes(x, y, R * 1.35, { at, ch, a, spread, flat: 0.5 + flat / 2 }); s.ring(x, y, R * 1.5, { at: at + 0.02, d: 0.6, flat, ch, rip }); s.sparks(x, y, { at: at + 0.02, n: 20, v: R * 4.5, a, spread, ch }); };
export const near = (c, r, a) => [c.x + cos(a) * r, c.y + sin(a) * r]; // ペンの周り
export const goal = (c, r, a, back = 0) => [c.gx - back + cos(a) * r, c.gy + sin(a) * r]; // 狙う先の周り。back = 手前へずらす量
export const lap = (i, n) => PI + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * TAU / n; // 円に並ぶ n 個の i 番目の角度。後ろから前へ、上下交互に進む
export const rise = a => (1 + cos(a)) / 2; // 円の上の場所が、どれだけ前か（0〜1）
export const side = (c, k, o) => [c.x + (c.gx - c.x) * k - sin(c.th) * o, c.y + (c.gy - c.y) * k + cos(c.th) * o]; // ペンと狙う先を結ぶ線の上
export const mid = P => P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]);
export const tip = c => c.path[c.path.length - 1];
// 線を中心の周りで回し（a）、広げ（k）、横へずらす（o）
export const vary = (P, a, k = 1, o = 0) => { const [x, y] = mid(P), [p, q] = [P[0], P[P.length - 1]], t = Math.atan2(q[1] - p[1], q[0] - p[0]); return P.map(([u, v]) => { const X = (u - x) * k, Y = (v - y) * k; return [x + X * cos(a) - Y * sin(a) - sin(t) * o, y + X * sin(a) + Y * cos(a) + cos(t) * o]; }); };
// 直前に書いた字の形に、書いた順で n 回斬る。R = 大きさ。後ろへ払った線は、同じ線を逆にたどって前へ斬る。2周目からは少しずつ前へ出る
export const write = (s, c, R, { at = 0.1, gap = 0.2, n = 3, chs = [M], spark = {}, ...o } = {}) => each(n, i => {
  const G = c.glyph, Q = G[i % G.length], P = Q[Q.length - 1][0] < Q[0][0] - 0.1 ? Q.toReversed() : Q, lap = Math.floor(i / G.length), z = R * (1 + 0.22 * lap), T = at + i * gap, L = P.map(([a, b]) => [c.gx + a * z + (lap - Math.floor((n - 1) / G.length) / 2) * R * 0.18, c.gy + b * z]), [x, y] = L[L.length - 1], ch = chs[i % chs.length];
  s.swing(L, { at: T, d: 0.6, w: 15, ch, ...o }); s.flash(x, y, 38, { at: T + 0.06, ch }); s.sparks(x, y, { at: T + 0.06, n: 12, a: Math.atan2(y - L[0][1], x - L[0][0]), spread: 1.7, v: 460, ch, ...spark });
});
export const on = (b, x, y) => [b.x + b.w * x, b.y + b.h * y]; // 画面の中の割合で場所を指す
export const AD = mix([A, 0.6], [D, 0.8]); // 差し色を暗くしたもの（岩や鉄の破片）
export const crack = (s, x, y, R, at, d = 1.2) => s.rune(x, y, R, { at, d, flat: 0.42, art: 'crack', ch: M, e: 1.1, dir: 0 }); // 地割れ
export const claws = (s, x, y, len, a, gap, { at = 0, w = 13, n = 3, ...o } = {}) => each(n, (i, v) => s.cut(x - sin(a) * v * gap * (n - 1), y + cos(a) * v * gap * (n - 1), len * (1 - 0.35 * abs(v)), a, { at: at + i * 0.025, d: 0.75, w: w * (1 - 0.4 * abs(v)), sp: 5, ...o })); // 並んだ爪あと
export const splash = (s, x, y, R, at, n = 24) => { s.ring(x, y, R * 1.3, { at, d: 0.7, flat: 0.42, rip: 6 }); s.sparks(x, y, { at, n, v: R * 5, g: 1100, w: 5, len: 0.6, a: -PI / 2 + 0.25, spread: 2, d: 0.85 }); s.mist(x, y, R * 0.7, { at: at + 0.02, d: 0.9, e: 0.26 }); }; // 水しぶき

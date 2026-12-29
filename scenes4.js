// 人気投票の上位から足した13人の振り付け。書き方の決まりは scenes.js の先頭と DESIGN.md。wide = 画面全体の演出（b = 画面の範囲、h = 当たる時刻）
import { M, A, D, W, mix } from './parts.js';
import { PI, TAU, sin, cos, max, min, abs, out, each, MA, MD, MW, skill, hit, near, goal, lap, rise, side, tip, vary, on, claws, splash } from './kit.js';

const clip = v => max(0, min(1, v)), gold = (i, k = 0.618) => (i * k + 0.13) % 1; // gold = 散らばって見える、決まった並び
// 雨。前へ少し傾いて落ち、地面で小さな輪になる
const rain = (s, x, y, w, h, { at = 0, d = 1.2, n = 20, len = 26, ch = M, lean = 0.16, e = 1 } = {}) => each(n, i => {
  const k = (s.t - at - gold(i, 0.382) * d * 0.62) / 0.24, X = x + w * (gold(i) - 0.5), Y = y + h * (0.5 - 0.5 * gold(i, 0.271));
  if (k <= 0) return;
  if (k < 1) s.put('streak', X - lean * h * (1 - k), Y - h * 0.9 * (1 - k), len * (0.7 + 0.5 * gold(i, 0.77)), 2, PI / 2 - lean, ch, { p0: 0.7 }, e * min(1, k * 5));
  else if (k < 3) s.put('ring', X, Y, 9 + 13 * (k - 1), 3 + 4 * (k - 1), 0, ch, { p0: 0.86, p1: 0.2 }, e * (3 - k) / 2);
});
// ひと回りの弧。上半分と下半分が同時に後ろから走り、前で合わさる（1本で回すと、後半が書く向きに逆らう）
const halves = (s, x, y, R, o) => { for (const dir of [1, -1]) s.slash(x, y, R, { ...o, a: PI, turn: 0.5, dir }); };
// 丸鋸。回る刃と、刃先の光
const saw = (s, x, y, R, { at = 0, d = 1, ch = M, flat = 1, e = 1.1 } = {}) => {
  s.glyph('saw', x, y, R, { at, d, spin: 17, ch, flat, e, echo: 0 });
  const f = clip((s.t - at) * 9) * clip((at + d * 0.7 - s.t) * 5);
  if (f > 0) s.put('ring', x, y, R * 1.1, R * 1.1 * flat, 0, A, { p0: 0.9, p1: 0.14, p2: 1, spin: -s.t * 20, seed: 3 }, f);
};
// 心電図。後ろから前へ走る1本の線
const pulse = (s, x, y, w, H, { at = 0, d = 1.3, beats = 2, ch = A, pen = 3 } = {}) => {
  const T = s.t - at, N = 64, go = out(clip(T / (d * 0.55))), f = clip(T * 9) * clip((d - T) * 2.6);
  const v = q => { const p = (q * beats) % 1 - 0.5; return -H * (Math.exp(-((p / 0.035) ** 2)) - 0.42 * Math.exp(-(((p - 0.075) / 0.03) ** 2)) + 0.16 * Math.exp(-(((p - 0.24) / 0.07) ** 2))); };
  if (f <= 0) return;
  for (let i = 0; i < N * go; i++) { const q = i / N, a = v(q), z = v(q + 1 / N); s.put('streak', x + w * (q - 0.5) + w / N / 2, y + (a + z) / 2, Math.hypot(w / N, z - a) * 0.6 + 1, pen, Math.atan2(z - a, w / N), ch, { p1: 0.8, p2: 1 }, 1.3 * f * (0.45 + 0.55 * clip(1 - (go - q) * 1.6))); }
  if (go < 1) s.put('glow', x + w * (go - 0.5), y + v(go), 26, 26, 0, mix([ch, 1], [W, 0.6]), {}, f);
};

export const MORE = {
  // ---------- 先鋒 ----------
  saga: { pal: ['#a82410', '#ec5c30', '#ffe0c4', '#a87a14', '#eebe48', '#fff2c8', '#1c0e10'],
    trail: (s, i) => { s.dot(M, 1, A); if (i % 5 === 0) s.leaf('petal', 10, 36); if (i % 4 === 2) s.puff(10, MD, -24); },
    cast: [
      (s, c) => { const [x, y] = tip(c); s.swing(vary(c.path, [0, 0.22, -0.3][c.f]), { w: 16, d: 0.6 }); s.stroke(x - 34, y + 8, 170, 22, [0.05, -0.3, 0.32][c.f], { at: 0.04, d: 0.65, ch: MD, e: 0.6 }); s.sparks(x, y, { at: 0.08, n: 10, spread: 1.5 }); },
      skill(0.3, (s, c) => { // 突撃指令γ: 薙刀をくるりと回して、石突きをどんと突く
        const { gx: x, gy: y } = c, R = [118, 104, 128][c.f]; halves(s, x, y - 6, R, { d: 0.62, flat: [0.45, 1, 0.7][c.f], w: 0.3, rot: [0, 0, -0.3][c.f] }); s.drop('spear', x + 12, y + 46, 92, { at: 0.16, lean: -0.12, stay: 0.85, far: 300 }); s.ring(x + 12, y + 46, 168, { at: 0.31, d: 0.65, flat: 0.36, rip: 9 }); s.spikes(x + 12, y + 44, 130, { at: 0.3, n: 8, flat: 0.5, w: 8 });
        each(5, i => s.glyph('coin', x - 70 + i * 40, y + 10 - 54 * out(clip((s.t - 0.32 - i * 0.03) * 3)), 15, { at: 0.32 + i * 0.03, d: 0.85, ch: A, echo: 0, back: null })); s.debris(x, y + 46, { at: 0.31, n: 9, v: 300, size: 8, ch: MD }); }, [2]),
      skill(0.44, (s, c) => { // 懲悪: 縦と横、二筆で十文字に断つ
        const { gx: x, gy: y } = c, r = [0, PI / 4, -0.2][c.f]; s.stroke(x, y, 340, 44, r, { at: 0.04, d: 1.1, ch: D, e: 0.55 }); s.cut(x, y, 390, r, { at: 0.08, d: 0.9, w: 24 }); s.stroke(x, y, 320, 44, r + PI / 2, { at: 0.24, d: 1.05, ch: D, e: 0.55 }); s.cut(x, y, 370, r + PI / 2, { at: 0.28, d: 0.9, w: 26, asis: true }); hit(s, x, y, 122, { at: 0.44, rip: 11 });
        each(4, i => { const a = r + i * PI / 2; s.flash(x + cos(a) * 128, y + sin(a) * 128, 42, { at: 0.46, ch: A }); s.debris(x + cos(a) * 118, y + sin(a) * 118, { at: 0.46, n: 4, v: 240, size: 8, a, spread: 1.5, ch: MD }); }); s.tumble('petal', x, y, 180, { at: 0.46, n: 14, size: 15, d: 1.15, burst: 0.8 }); }),
      skill(0.56, (s, c) => { // 怒目: 一息で描いた大きな円の中に、鬼の眼が開く
        const { gx: x, gy: y } = c, fl = [1, 0.62, 1][c.f]; each(2, i => halves(s, x, y, 146 - i * 24, { at: 0.02 + i * 0.26, d: 0.85, flat: fl, w: i ? 0.2 : 0.34, ch: i ? A : M, sp: 7 })); s.glyph('oni', x, y - 4, [76, 62, 88][c.f], { at: 0.34, d: 1.05, e: 1.2 });
        each(2, i => s.put('streak', x + (i ? 24 : -24), y - 12, 30 * clip((s.t - 0.5) * 12), 5 * clip((1.2 - s.t) * 3), i ? -0.35 : 0.35, W, { p0: 0 }, s.t > 0.5 ? 1.4 : 0)); s.flash(x, y, 110, { at: 0.56 }); s.spikes(x, y, 215, { at: 0.56, n: 14, w: 12, flat: fl }); s.ring(x, y, 240, { at: 0.57, d: 0.7, flat: fl, rip: 13 }); s.tumble('petal', x, y, 200, { at: 0.58, n: 12, size: 15, d: 1.05, burst: 0.8, ch: MA }); }),
    ],
    wide(s, c, b, h) { // 特大の筆が、紙いっぱいに一息で円を描く
      const R = b.S * [0.4, 0.46, 0.35][c.f], n = 46, go = out(clip(s.t / (h * 1.05))), f = clip((1.75 - s.t) * 1.7);
      each(n, i => { const q = i / n, k = clip((go - q) * 12); if (k <= 0) return; const a = PI * 1.06 + q * TAU * 0.95, w = b.S * 0.058 * (0.35 + 0.65 * sin(PI * min(1, q * 0.82 + 0.18))) * (0.86 + 0.14 * sin(i * 2.7)); s.put('streak', c.gx + cos(a) * R, c.gy + sin(a) * R, R * TAU * 0.95 / n * 0.85, w * k * 0.72, a + PI / 2, MD, { p1: 0.75, p2: 1 }, 0.55 * f * (1 - 0.6 * q)); each(9, j => { const o = R + w * (j - 4) * 0.24 + 2 * sin(j * 5 + i * 0.4); if (gold(i * 9 + j, 0.271) > 0.2 + 0.75 * q) s.put('streak', c.gx + cos(a) * o, c.gy + sin(a) * o, o * TAU / n * 0.62, w * (0.05 + 0.07 * gold(j)), a + PI / 2, j % 3 ? M : MD, { p1: 0.9 }, 1.05 * f * k); }); });
      s.sigil(c.gx, c.gy, R * 0.8, { at: 0.12, n: [16, 12, 8][c.f], style: 6, spin: 0.3, d: 1.65, ch: A }); s.rays(c.gx, c.gy, b.w * 0.75, { at: h, hole: 0.12, e: 0.75 }); each(3, (i, v) => s.silk(b, 0.5 + v * 0.72, b.S * 0.2, { at: h * 0.5 + i * 0.08, n: 9, ch: i === 1 ? A : M, rot: v * 0.12, d: 1.4 })); s.drift('petal', b, { at: h * 0.5, d: 1.4, n: 34, size: 15 }); s.edge(b, 160, { ch: MD, e: 0.4 }); s.wave(c.gx, c.gy, b.w, 14, { at: h }); } },

  // ---------- 前衛 ----------
  lappland: { pal: ['#4a5468', '#98a6be', '#ffffff', '#a40c24', '#ee3a50', '#ffd0d2', '#07090e'],
    trail: (s, i) => { s.dot(M, 1, A); if (i % 3 === 0) s.spike(); if (i % 5 === 2) s.puff(12, D, -30); },
    cast: [
      (s, c) => { const [x, y] = tip(c); s.swing(vary(c.path, [0.12, 0.3, 0][c.f], 1, -8), { w: 12, d: 0.55 }); s.swing(vary(c.path, [-0.12, -0.3, 0][c.f], 1, 12), { at: 0.09, w: 9, d: 0.55, ch: A }); s.sparks(x, y, { at: 0.12, n: 9, spread: 1.4, ch: A }); },
      skill(0.5, (s, c) => { // 影落とす時針: 二本の剣が時計の針になり、重なった刻に影ごと断つ
        const { gx: x, gy: y } = c, q = out(clip(s.t / 0.5)), fl = [1, 0.7, 1][c.f]; s.sigil(x, y, 150, { d: 1.45, n: 12, style: 1, flat: fl, spin: 0.1, ch: MD, e: 1.1 });
        each(2, i => { const a = PI * 1.02 + q * PI * (i ? 0.98 : 1.98) - 0.12, L = i ? 62 : 82; s.put('tex', x + cos(a) * L * 0.9, y + sin(a) * L * 0.9 * fl, L, L, a - PI / 2, i ? A : M, { p0: 20, p1: 0, seed: 7 + i }, 1.2 * clip(s.t * 9) * clip((1.15 - s.t) * 3)); }); halves(s, x, y, 140, { at: 0.04, d: 0.95, flat: fl, w: 0.24 }); s.slash(x, y, 100, { at: 0.08, d: 0.8, a: PI, turn: 0.5, flat: fl, w: 0.2, ch: A });
        s.cut(x + 20, y, 430, [0, 0.12, -0.4][c.f], { at: 0.46, d: 0.8, w: 22 }); hit(s, x + 26, y, 108, { at: 0.5, a: 0, spread: 2.4, rip: 10 }); s.smoke(x, y + 20, 100, { at: 0.4, d: 1, e: 0.45 }); }, [1]),
      skill(0.46, (s, c) => { // 狼魂: 影の狼が、上と下の牙で噛み砕く
        const { gx: x, gy: y } = c, shut = clip(s.t / 0.42) ** 3, r = [0, -0.35, 0.3][c.f], cr = cos(r), sr = sin(r), P = (u, v) => [x + u * cr - v * sr, y + u * sr + v * cr], f = clip(s.t * 7) * clip((1.05 - s.t) * 2.6);
        each(2, j => { const m = j ? 1 : -1; const gum = v => m * (120 * (1 - shut) + 78 * (1 - 3.4 * v * v)), turn = v => r + Math.atan2(m * -530 * v, 270); each(8, (i, v) => { const big = i === 1 || i === 6, L = big ? 44 : i === 3 || i === 4 ? 22 : 28, a = turn(v), [X, Y] = P(v * 270, gum(v)), th = a - m * PI / 2; s.put('streak', X + cos(th) * L * 0.72, Y + sin(th) * L * 0.72, L, big ? 15 : 12, th, M, { p0: -0.7, p1: 0.9, seed: i }, 1.35 * f); }); each(15, (i, v) => { const [X, Y] = P(v * 300, gum(v * 1.11)); s.put('streak', X, Y, 17, 15 * (1.15 - 1.4 * abs(v)), turn(v * 1.11), D, { p1: 0.4, p2: 1 }, 0.8 * f); s.put('streak', X, Y + m * 9, 15, 3.4 * (1.2 - 1.6 * abs(v)), turn(v * 1.11), A, { p1: 0.8, p2: 1 }, 1.3 * f); }); });
        claws(s, x + 8, y, 330, r + [0.62, 0.3, -0.7][c.f], 46, { at: 0.44, n: 3, w: 17, ch: A }); s.flash(x, y, 96, { at: 0.46, ch: A }); s.spikes(x, y, 190, { at: 0.46, n: 11, w: 10 }); s.ring(x, y, 210, { at: 0.47, d: 0.6, flat: 0.7, rip: 11 }); s.sparks(x, y, { at: 0.47, n: 26, v: 620, ch: A }); s.smoke(x, y, 130, { at: 0.36, d: 1.1, e: 0.5 }); }),
    ],
    wide(s, c, b, h) { // 赤い月の下、巨大な爪あとが紙を三たび裂く
      const [mx, my] = on(b, [0.76, 0.7, 0.8][c.f], 0.2); s.glyph('moon', mx, my, b.S * 0.13, { at: 0.02, d: 1.7, ch: A, back: null, echo: 0, e: 0.9 }); s.rays(mx, my, b.w * 0.6, { at: 0.05, d: 1.5, ch: A, hole: 0.2, e: 0.45 });
      each(3, i => { const p = on(b, [[0.24, 0.52, 0.76], [0.2, 0.48, 0.8], [0.3, 0.5, 0.72]][c.f][i], [0.3, 0.62, 0.5][i]), at = h * [0.4, 0.72, 1][i] - 0.02; claws(s, ...p, b.S * (0.74 + i * 0.14), [0.72, -0.6, 0.5][(i + c.f) % 3], b.S * 0.055, { at, n: 4, w: 13 + i * 3, d: 1.05, ch: i === 1 ? A : M }); s.sparks(...p, { at: at + 0.04, n: 16, v: 700, ch: i === 1 ? M : A }); });
      each(4, (i, v) => s.smoke(...on(b, 0.5 + v * 0.95, 0.94), b.S * 0.16, { at: 0.05 + i * 0.05, d: 1.5, e: 0.4 })); s.silk(b, 0.55, b.S * 0.34, { at: h * 0.5, n: 11, ch: MD, rot: -0.1 }); s.edge(b, 210, { ch: D, e: 0.6 }); s.dust(b, { at: h, d: 1.15, n: 24 }); s.wave(c.gx, c.gy, b.w, 14, { at: h }); } },

  ayerscarpe: { pal: ['#0a7284', '#28bccc', '#d4ffff', '#5444c0', '#988cf6', '#e6e2ff', '#08181f'],
    trail: (s, i) => { s.dot(M, 1, A); if (i % 5 === 0) s.poly(11, 4); if (i % 3 === 1) s.chip(8, -26); },
    cast: [
      (s, c) => { const [x, y] = tip(c); s.swing(vary(c.path, [0, 0.18, -0.18][c.f]), { w: 10, d: 0.55 }); each(2, i => s.fly('blade', c.x, c.y, x + 26, y + (i ? 30 : -30), 24, { at: 0.02 + i * 0.05, d: 0.12, stay: 0.4, bend: i ? 0.35 : -0.35, ch: A })); s.deploy(x + 14, y, 46, { at: 0.06, d: 0.6 }); },
      skill(0.4, (s, c) => { // 多目標型散弾: 刃のかけらが扇に広がり、六つの的を同時に縫い止める
        s.deploy(c.x, c.y, 58, { d: 0.8 }); s.slash(c.x, c.y, 130, { at: 0.12, a: c.th - 0.9, turn: 0.3, d: 0.6, w: 0.22 });
        each(6, (i, v) => { const g = c.f === 2 ? goal(c, 104, lap(i, 6)) : near(c, [250, 215][c.f] - 70 * v * v, c.th + v * [1.5, 2.3][c.f]), at = 0.12 + i * 0.022; s.fly('blade', c.x, c.y, ...g, 40, { at, d: 0.16, stay: 0.85, ch: i % 2 ? A : M }); s.deploy(...g, 40, { at: at + 0.12, d: 0.95, ch: i % 2 ? M : A }); s.flash(...g, 40, { at: at + 0.16 }); s.ring(...g, 66, { at: at + 0.17, d: 0.5, rip: 3 }); s.sparks(...g, { at: at + 0.16, n: 7, a: c.th, spread: 1.8 }); }); }),
      skill(0.56, (s, c) => { // ブレイドビット起動: 八つの刃が輪を組み、まわりの八マスを同時に斬る
        const { gx: x, gy: y } = c, k = out(clip(s.t / 0.44)), f = clip(s.t * 8) * clip((1.05 - s.t) * 2.8), G = 74; each(8, i => { const a = PI + i / 8 * TAU + k * PI * [0.5, 0.25, 0.75][c.f], R = 64 + 34 * sin(k * PI); s.put('tex', x + cos(a) * R, y + sin(a) * R, 30, 30, a - PI / 2 + (c.f === 1 ? PI / 2 : 0), i % 2 ? A : M, { p0: 33, p1: 2 }, 1.25 * f); }); s.sigil(x, y, 112, { d: 1.2, n: 8, style: 4, spin: 0.5, ch: A });
        each(9, i => { if (i === 4) return; const u = (i % 3 - 1) * G, v = (Math.floor(i / 3) - 1) * G, at = 0.44 + (i % 3) * 0.03; s.deploy(x + u, y + v, 36, { at: 0.16 + (i % 3) * 0.04, d: 1.05, ch: M }); s.cut(x + u, y + v, 96, [0.785, -0.785, 0][(i + c.f) % 3], { at, d: 0.7, w: 10, sp: 3, ch: i % 2 ? A : M }); }); s.flash(x, y, 90, { at: 0.56 }); s.spikes(x, y, 200, { at: 0.56, n: 8, w: 9, ch: A }); s.ring(x, y, 215, { at: 0.57, d: 0.65, rip: 11 }); s.sparks(x, y, { at: 0.57, n: 20, v: 520 }); }),
    ],
    wide(s, c, b, h) { // 紙を盤面に見立て、マスが次々に点灯し、刃の編隊が横切る
      const z = b.S * 0.2, nx = Math.ceil(b.w / z), ny = Math.ceil(b.h / z); each(nx * ny, i => { const u = i % nx, v = Math.floor(i / nx); if (gold(i, [0.618, 0.382, 0.727][c.f]) < 0.45) s.deploy(b.x + (u + 0.5) * b.w / nx, b.y + (v + 0.5) * b.h / ny, z * 0.36, { at: 0.05 + u / nx * h * 0.8, d: 1.1, ch: i % 3 ? M : A }); });
      each(8, (i, v) => { const y = b.y + b.h * (0.5 + v * 0.86), at = h * 0.5 + abs(v) * 0.14; s.fly('blade', b.x - 60, y, b.x + b.w * (0.95 - 0.35 * abs(v)), y + v * 30, b.S * 0.07, { at, d: 0.24, stay: 0.75, ch: i % 2 ? A : M }); s.cut(b.x + b.w * 0.48, y, b.w * 0.96, v * 0.03, { at: at + 0.06, d: 0.85, w: 5, sp: 5, ch: i % 2 ? A : M, soft: null }); });
      s.sigil(c.gx, c.gy, b.S * 0.42, { n: 8, style: 4, spin: 0.35, d: 1.7 }); s.edge(b, 120, { ch: A, e: 0.45 }); s.dust(b, { at: h, d: 1.2, n: 26, ch: A }); s.wave(c.gx, c.gy, b.w, 12, { at: h }); } },

  specter: { pal: ['#2c4878', '#7090c4', '#e8f2ff', '#a01020', '#ea3c50', '#ffd0d2', '#080c1a'],
    trail: (s, i) => { s.dot(M, 1, A); if (i % 4 === 0) s.spark(260, 1.1, 420); if (i % 6 === 3) s.circle(20); },
    cast: [
      (s, c) => { const [x, y] = tip(c); s.swing(vary(c.path, [0, 0.2, -0.2][c.f]), { w: 13, d: 0.55 }); saw(s, x + 14, y, 32, { at: 0.03, d: 0.55 }); s.sparks(x + 14, y, { at: 0.08, n: 14, a: -0.5, spread: 1, v: 520, ch: A }); },
      skill(0.42, (s, c) => { // 攻撃力強化γ: 丸鋸が地を走り、火花の尾を引いて食い込む
        const arc = [0, -0.55, 0.45][c.f], [x1, y1] = [c.gx + 16, c.gy], at = p => [c.x + (x1 - c.x) * p, c.y + (y1 - c.y) * p + sin(p * PI) * 150 * arc]; saw(s, ...at(clip(s.t / 0.42) ** 2), 78, { d: 1.35 }); each(8, i => { const [x, y] = at(i / 8); s.sparks(x, y + 40, { at: 0.42 * Math.sqrt(i / 8), n: 6, a: -2.5, spread: 0.9, v: 460, ch: A }); });
        s.cut(x1, y1, 360, [0, 0.35, -0.4][c.f], { at: 0.42, d: 0.85, w: 20 }); hit(s, x1, y1, 112, { at: 0.42, a: 0, spread: 2.6, rip: 10 }); s.sparks(x1, y1, { at: 0.44, n: 26, a: -0.7, spread: 1.4, v: 760, ch: A }); }),
      skill(0.62, (s, c) => { // 肉斬骨断: 三枚の鋸が噛み合い、赤い十字のもとで斬り続ける
        const { gx: x, gy: y } = c, m = c.f === 2 ? -1 : 1; s.glyph('cross', x, y - 24, 132, { at: 0.02, d: 1.45, ch: MD, e: 0.6, echo: 0 }); each(3, i => { const [u, v, R] = [[-76, 34, 62], [66, 44, 52], [6, -40, 92]][i]; saw(s, x + u, y + v * m, R, { at: 0.06 + i * 0.12, d: 1.15 - i * 0.05, ch: i === 2 ? A : M }); });
        each(6, i => s.cut(x + (i % 2 ? 26 : -20), y + (i - 2.5) * 20, 250 + i * 14, [0.5, -0.45, 0.2, -0.65, 0.05, -0.2][i] + c.f * 0.1, { at: 0.12 + i * 0.09, d: 0.55, w: 8 + i * 1.6, sp: 5, ch: i % 2 ? A : M })); s.flash(x, y, 126, { at: 0.62, ch: A }); s.spikes(x, y, 220, { at: 0.62, n: 13, w: 12 }); s.ring(x, y, 230, { at: 0.63, d: 0.7, flat: 0.6, rip: 13 }); s.sparks(x, y, { at: 0.63, n: 30, v: 700, ch: A }); }),
    ],
    wide(s, c, b, h) { // 画面の高さほどの鋸が、紙を挽き割りながら転がっていく
      const q = clip((s.t - 0.04) / (h * 1.5)), Y = b.y + b.h * [0.6, 0.42, 0.72][c.f], R = b.S * 0.26, X = b.x - R * 0.4 + (b.w + R * 0.2) * (1 - (1 - q) ** 2); saw(s, X, Y, R, { at: 0.02, d: 1.55 }); saw(s, X - R * 1.35, Y + R * 0.62 * (c.f === 1 ? -1 : 1), R * 0.46, { at: 0.08, d: 1.4, ch: A }); s.cut(b.x + b.w / 2, Y + R * 0.1, b.w * 1.05, 0, { at: h * 0.4, d: 1.15, w: 15, sp: 24 });
      each(9, i => { const p = (i + 0.5) / 9; s.sparks(b.x + b.w * p, Y + R * 0.75, { at: 0.06 + (1 - Math.sqrt(1 - p)) * h * 1.5, n: 12, a: -2.3, spread: 1, v: 900, d: 0.8, w: 3.4, ch: i % 2 ? M : A }); }); s.sigil(c.gx, c.gy, b.S * 0.56, { n: [12, 16, 9][c.f], style: 9, spin: 0.3, ch: MD, d: 1.7 }); s.sigil(c.gx, c.gy, b.S * 0.3, { at: 0.12, n: 4, style: 2, spin: -0.2, ch: A, d: 1.55 });
      s.silk(b, 0.24, b.S * 0.24, { at: h * 0.5, n: 10, rot: 0.06, ch: MD }); s.edge(b, 190, { ch: A, e: 0.42 }); s.wave(X, Y, b.w, 13, { at: h * 0.7 }); } },

  laplume: { pal: ['#127058', '#38bc8c', '#d8ffee', '#c0401c', '#f48454', '#ffe2d0', '#081814'],
    trail: (s, i) => { s.dot(M, 1, A); if (i % 4 === 0) s.leaf('feather', 13, 30); if (i % 5 === 2) s.spike(); },
    cast: [
      (s, c) => { const [x, y] = tip(c); s.crescent(x - 20, y, 74, [0.1, -0.5, 0.6][c.f], { d: 0.6 }); s.swing(vary(c.path, 0), { at: 0.05, w: 10, d: 0.5, ch: A }); s.tumble('feather', x, y, 60, { at: 0.08, n: 4, size: 12, d: 0.75, burst: 0.7 }); },
      skill(0.36, (s, c) => { // ソニックスラッシュ: 音より速い二連。行きと返しの大鎌が交わる
        const { gx: x, gy: y } = c, r = [0, 0.5, -0.45][c.f]; each(2, i => { const at = 0.06 + i * 0.22, m = i ? -1 : 1; s.slash(x - 20 + i * 14, y, 150 + i * 14, { at, d: 0.72, a: PI + m * 0.35, turn: 0.52, dir: m, flat: [0.62, 0.8, 0.62][c.f], w: 0.42, rot: r, ch: i ? A : M, sp: 14 }); s.crescent(x + 22, y, 118, r + m * 0.25, { at: at + 0.05, d: 0.6, mirror: m, ch: i ? A : M, e: 0.7 }); s.ring(x + 60 + i * 26, y, 100 + i * 40, { at: at + 0.08, d: 0.45, rot: r, flat: 1.5, rip: 4 }); });
        s.flash(x + 40, y, 88, { at: 0.36 }); s.spikes(x + 40, y, 190, { at: 0.36, a: r, spread: 1.6, n: 8, w: 9 }); s.sparks(x + 40, y, { at: 0.36, n: 20, a: r, spread: 1.7, v: 640 }); s.tumble('feather', x, y, 150, { at: 0.36, n: 10, size: 18, d: 1.1, burst: 0.8 }); }),
      skill(0.6, (s, c) => { // リーピング: 刈るほどに速く。最後は一息に刈り取る
        const { gx: x, gy: y } = c; const o = { flat: [0.42, 0.9, 0.6][c.f], rot: [0, 0.2, -0.25][c.f] }; each(4, i => s.slash(x, y, [170, 150, 130, 112][i], { ...o, at: 0.52 * (1 - (1 - i / 4) ** 1.5), d: 0.5, a: PI, dir: i % 2 ? -1 : 1, w: 0.22, ch: i % 2 ? A : M, sp: 6, soft: null })); halves(s, x + 8, y, 188, { ...o, at: 0.52, d: 0.85, w: 0.44, sp: 9 });
        hit(s, x + 10, y, 126, { at: 0.6, flat: 0.55, rip: 12 }); s.tumble('feather', x, y, 210, { at: 0.56, n: 16, size: 21, d: 1.15, burst: 0.75 }); s.vortex(x, y, 150, { at: 0.2, d: 1.05, flat: 0.5, e: 0.5 }); }, [1]),
    ],
    wide(s, c, b, h) { // 紙の幅いっぱいの大鎌が、二度、草を刈るように通りすぎる
      each(2, i => { const p = on(b, [0.42, 0.5][i], [[0.74, 0.34], [0.3, 0.72], [0.62, 0.4]][c.f][i]), at = i ? h - 0.05 : h * 0.35, o = { turn: 0.6, dir: i ? -1 : 1, flat: 0.55 }; s.slash(...p, b.S * (0.5 + i * 0.08), { ...o, at, d: 1.05, a: PI + 0.15, w: 0.3, ch: i ? A : M, sp: 26 }); s.slash(...p, b.S * (0.57 + i * 0.08), { ...o, at: at + 0.04, d: 0.95, a: PI + 0.05, w: 0.07, ch: i ? M : A, sp: 0, soft: null }); });
      each(26, i => { const q = (i + 0.5) / 26, T = max(0, s.t - h * (0.35 + 0.65 * q)); s.grow(b.x + b.w * q + 60 * T, b.y + b.h - 6 - 90 * T, b.S * (0.035 + 0.03 * gold(i)), 0.12 + T * 1.6, { at: q * 0.12, d: 1.4, art: 'leaf', ch: i % 4 === 1 ? A : M, e: 0.85 }); });
      s.sigil(c.gx, c.gy, b.S * 0.46, { n: 9, style: 9, spin: 0.5, d: 1.7 }); s.drift('feather', b, { at: h * 0.4, d: 1.5, n: 32, size: 27 }); s.silk(b, 0.5, b.S * 0.3, { at: h * 0.6, n: 13, rot: -0.09 }); s.edge(b, 140, { ch: MD, e: 0.4 }); s.wave(c.gx, c.gy, b.w, 13, { at: h }); } },

  // ---------- 狙撃 ----------
  platinum: { pal: ['#a07412', '#e6bc48', '#fff6cc', '#4470b0', '#90b8ee', '#eef6ff', '#181a28'],
    trail: (s, i) => { s.dot(M, 1, A); if (i % 4 === 0) s.leaf('feather', 12, 32, A); if (i % 5 === 2) s.star(6, M, -30); },
    cast: [
      (s, c) => { const g = side(c, 1.08, [0, 26, -26][c.f]); s.fly('arrow', c.x, c.y, ...g, 40, { d: 0.12, stay: 0.55 }); s.flash(...g, 30, { at: 0.12 }); s.ring(...g, 60, { at: 0.13, d: 0.45, rip: 4 }); s.tumble('feather', ...g, 46, { at: 0.12, n: 4, size: 11, d: 0.75, burst: 0.7, ch: A }); },
      skill(0.42, (s, c) => { // 攻撃力強化γ: 光の弓をぎりりと引き、三本を束ねて放つ
        const f = clip(s.t * 8) * clip((0.95 - s.t) * 2.6), a = c.th, H = 92, P = (u, v) => [c.x + cos(a) * (26 + u) - sin(a) * v, c.y + sin(a) * (26 + u) + cos(a) * v], S = P(s.t > 0.28 ? -6 : -14 - 44 * out(clip(s.t / 0.26)), 0); // P = 弓の上の場所、S = 引いた弦の真ん中
        each(14, i => { const q = i / 13 * 2 - 1; s.put('streak', ...P(20 * (1 - q * q) - 6, q * H), 10, 7 * (1 - 0.6 * abs(q)), a + PI / 2 - q * 0.42, M, { p1: 0.7, p2: 1 }, 1.2 * f); }); each(2, i => { const E = P(-6, i ? H : -H); s.put('streak', (S[0] + E[0]) / 2, (S[1] + E[1]) / 2, Math.hypot(S[0] - E[0], S[1] - E[1]) / 2, 1.8, Math.atan2(E[1] - S[1], E[0] - S[0]), A, { p1: 1, p2: 1 }, 1.2 * f); }); s.gather(...S, 70, { d: 0.3, n: 14 });
        each(3, (i, v) => { const g = c.f === 1 ? goal(c, i === 1 ? 0 : 66, a + (i - 1) * PI / 2) : side(c, 1.1, v * [44, 0, 130][c.f]); s.fly('arrow', c.x, c.y, ...g, i === 1 ? 74 : 54, { at: 0.28, d: 0.14, stay: 0.85, ch: i === 1 ? M : A }); s.flash(...g, i === 1 ? 86 : 44, { at: 0.42 }); s.sparks(...g, { at: 0.42, n: 10, a, spread: 1.6 }); }); s.spikes(...side(c, 1.1, 0), 170, { at: 0.42, a, spread: 1.7, n: 7 }); s.ring(...side(c, 1.1, 0), 160, { at: 0.43, d: 0.6, rip: 8 }); }),
      skill(0.6, (s, c) => { // ペガサスアイ: 天馬の翼がひらき、遠くの一点を一矢で射抜く
        const { gx: x, gy: y } = c, a = [0.02, -0.32, 0.26][c.f], R = 74 * (1.7 - 0.7 * out(clip(s.t * 3))), f = clip(s.t * 7) * clip((1.05 - s.t) * 3), P = k => [x + cos(a) * k, y + sin(a) * k]; for (const m of [-1, 1]) s.wings(c.x, c.y - 10, 138, m, { d: 1.4, ch: A, e: 0.95 }); s.put('ticks', x, y, R, R, 0, M, { p0: 48, p1: 0.14, spin: s.t * 0.7 }, f); s.sigil(x, y, 96, { at: 0.06, d: 1.2, n: 8, style: 4, ch: A, spin: 0.15 });
        each(2, i => s.put('streak', x, y + (i ? 1 : -1) * (34 * clip(1 - s.t * 1.9) + 7), 54, 3, 0, M, { p0: 0 }, 1.1 * f)); s.fly('arrow', ...P(-420), ...P(24), 124, { at: 0.46, d: 0.14, stay: 0.8 }); s.cut(...P(-20), 640, a, { at: 0.56, d: 0.8, w: 28 }); s.flash(x, y, 120, { at: 0.6 }); s.spikes(x, y, 235, { at: 0.6, n: 9, a, spread: 2, w: 12 }); each(3, i => s.ring(...P(i * 54), 150 - i * 34, { at: 0.6 + i * 0.05, d: 0.55, rot: a, flat: 2, rip: i ? 0 : 11 })); s.tumble('feather', x, y, 200, { at: 0.6, n: 14, size: 20, d: 1.1, burst: 0.8, ch: A }); }, [0]),
    ],
    wide(s, c, b, h) { // 紙の端から端へ、天馬の羽根を散らしながら一本の矢が飛ぶ
      const y = (c.gy + b.y + b.h * [0.5, 0.36, 0.64][c.f]) / 2, sl = [-0.05, 0.06, -0.1][c.f], P = q => [b.x + b.w * q, y + b.w * (q - 0.5) * sl], end = P(0.93); s.fly('arrow', ...P(-0.08), ...end, b.S * 0.2, { at: h - 0.3, d: 0.32, stay: 0.85, e: 1.2 }); s.beam(...P(-0.04), ...end, b.S * 0.035, { at: h - 0.1, d: 0.9 }); each(4, i => s.ring(...P(0.24 + i * 0.2), b.S * (0.12 + i * 0.035), { at: h - 0.16 + i * 0.045, d: 0.7, flat: 2, rot: sl, ch: i % 2 ? A : M }));
      for (const m of [-1, 1]) s.wings(b.x + b.w * 0.42, b.y + b.h * 0.62, b.S * 0.62, m, { at: 0.03, d: 1.7, ch: A, e: 0.7 }); s.sigil(...on(b, 0.8, 0.44), b.S * 0.32, { n: 8, style: 4, spin: 0.2, d: 1.7 }); s.rays(...end, b.w * 0.6, { at: h, e: 0.7 }); s.drift('feather', b, { at: h * 0.6, d: 1.45, n: 34, size: 30, ch: A }); s.edge(b, 130, { ch: M, e: 0.35 }); s.dust(b, { at: h, d: 1.2 }); s.wave(...end, b.w, 13, { at: h }); } },

  azureus: { pal: ['#1650c0', '#4496f2', '#d8f2ff', '#8c24c4', '#d068f4', '#f8dcff', '#0a0e2e'],
    trail: (s, i) => { s.dot(M, 1, A); if (i % 4 === 0) s.circle(16); if (i % 6 === 2) s.leaf('splat', 8, 30, A); },
    cast: [
      (s, c) => { const g = side(c, 1.05, [0, 20, -20][c.f]); s.shot(c.x, c.y, ...g, { d: 0.13, size: 8, core: MW }); s.glyph('splat', ...g, 34, { at: 0.12, d: 0.7, ch: c.f === 1 ? M : A, echo: 0 }); s.sparks(...g, { at: 0.13, n: 10, g: 800, v: 330 }); s.ring(...g, 58, { at: 0.13, d: 0.45, flat: 0.6, rip: 4 }); },
      skill(0.4, (s, c) => { // ダブルショット: 青と紫、二つの毒が並んで飛び、花のように咲く
        each(2, i => { const m = i ? 1 : -1, g = c.f === 1 ? side(c, 0.82 + i * 0.4, 0) : side(c, 1.02, m * [36, 0, 84][c.f]), ch = i ? A : M, T = 0.3 + i * 0.07; s.shot(c.x, c.y, ...g, { at: 0.1 + i * 0.07, d: 0.2, bend: m * 0.45, size: 14, ch, core: MW }); s.glyph('splat', ...g, 88, { at: T, d: 1.15, ch, rot: i * 2 + c.f, e: 1.05 }); s.flash(...g, 60, { at: T, ch }); s.ring(...g, 126, { at: T + 0.01, d: 0.65, flat: 0.6, ch, rip: 7 }); s.sparks(...g, { at: T + 0.01, n: 16, g: 900, v: 460, w: 4, len: 0.6, ch });
          each(4, j => s.bubble(g[0] - 50 + j * 34, g[1] - 10 - 60 * clip((s.t - 0.4 - j * 0.05) * 1.4), 9 + (j * 5) % 11, { at: 0.42 + j * 0.05, d: 0.95, ch })); }); }),
      skill(0.58, (s, c) => { // 毒液装填: 三つの小瓶が割れ、泡立つ毒が広がっていく
        const { gx: x, gy: y } = c, G = [[[0, 0], [-104, 46], [96, 42]], [[0, -44], [-74, 48], [84, 44]], [[24, 0], [-86, -10], [122, 8]]][c.f]; s.disc(x, y + 38, 160, { at: 0.26, d: 1.35, flat: 0.34, a: PI, ch: A, e: 0.7 });
        each(3, j => { const i = [1, 2, 0][j], p = [x + G[i][0], y + G[i][1]], at = 0.02 + j * 0.13, ch = i ? A : M, z = i ? 74 : 112; s.shot(c.x, c.y, ...p, { at, d: 0.26, bend: [-0.5, -0.7, 0.4][j], size: 13, ch, core: MW }); s.bubble(...p, z * 0.62, { at: at + 0.24, d: 0.85, ch }); s.glyph('splat', ...p, z, { at: at + 0.28, d: 1.05, ch, rot: i * 1.9, e: 1.05 }); splash(s, ...p, z * 0.7, at + 0.28, 12); });
        each(14, i => { const at = 0.5 + gold(i, 0.38) * 0.4, T = max(0, s.t - at); s.bubble(x + (gold(i) - 0.5) * 280, y + 50 - 110 * T, 7 + 15 * gold(i, 0.27), { at, d: 0.75, ch: i % 2 ? A : M }); }); s.flash(x, y, 116, { at: 0.58, ch: A }); s.spikes(x, y, 190, { at: 0.58, n: 11, flat: 0.7 }); s.ring(x, y + 30, 225, { at: 0.59, d: 0.7, flat: 0.45, rip: 12 }); }),
    ],
    wide(s, c, b, h) { // 紙に毒がぽたぽたと落ちてにじみ、泡が昇っていく
      each(11, i => { const q = (i + 0.5) / 11, p = on(b, q, 0.1 + gold(i, [0.618, 0.382, 0.727][c.f]) * 0.8), at = q * h * 0.9, z = b.S * (0.055 + 0.075 * gold(i, 0.43)), ch = i % 2 ? A : M; s.glyph('splat', ...p, z, { at, d: 1.3, ch, rot: i * 2.1, back: null, e: 0.85 }); s.ring(...p, z * 1.7, { at: at + 0.02, d: 0.65, ch }); s.sparks(...p, { at: at + 0.02, n: 7, v: 330, g: 700, w: 4, len: 0.6, ch }); });
      each(30, i => { const at = 0.1 + gold(i, 0.271) * 0.75, T = max(0, s.t - at); s.bubble(b.x + b.w * gold(i) + 34 * T, b.y + b.h * (0.3 + 0.75 * gold(i, 0.382)) - b.h * 0.2 * T, b.S * (0.008 + 0.026 * gold(i, 0.77) ** 2), { at, d: 0.95, ch: i % 3 ? M : A, e: 0.9 }); }); s.sigil(c.gx, c.gy, b.S * 0.54, { n: [6, 9, 12][c.f], style: 2, spin: 0.25, d: 1.75 }); s.sigil(c.gx, c.gy, b.S * 0.3, { at: 0.12, n: 7, style: 9, spin: -0.4, ch: A, d: 1.6 });
      s.silk(b, 0.46, b.S * 0.34, { at: h * 0.5, n: 12, ch: A, rot: 0.07 }); s.edge(b, 170, { ch: mix([M, 0.6], [A, 0.5]), e: 0.45 }); s.dust(b, { at: h, d: 1.2, n: 26 }); each(2, i => s.wave(c.gx, c.gy, b.w, 10, { at: h + i * 0.16 })); } },

  kroos: { pal: ['#bc6c08', '#f4ac34', '#fff2c4', '#2c8444', '#74cc78', '#e2ffdc', '#24180e'],
    trail: (s, i) => { s.dot(M, 1, A); if (i % 5 === 0) s.leaf('leaf', 10, 30, A); if (i % 4 === 2) s.star(5, M, -26); },
    cast: [
      (s, c) => { const g = side(c, 1.05, [0, 22, -22][c.f]); s.fly('arrow', c.x, c.y, ...g, 32, { d: 0.13, stay: 0.6, bend: [0, 0.2, -0.2][c.f] }); s.flash(...g, 26, { at: 0.13 }); s.tumble('leaf', ...g, 44, { at: 0.13, n: 4, size: 10, d: 0.75, burst: 0.7, ch: A }); s.ring(...g, 52, { at: 0.14, d: 0.45, rip: 4 }); },
      skill(0.46, (s, c) => { // 2点・バースト: ぱしゅ、ぱしゅっ。二本目が一本目の矢を割って当たる
        const R = 62 * (1.4 - 0.4 * out(clip(s.t * 5))), f = clip(s.t * 8) * clip((1.1 - s.t) * 3), G = side(c, 1.06, 0), { gx: x, gy: y } = c; each(3, i => s.put('ring', x, y, R * (1 - i * 0.3), R * (1 - i * 0.3), 0, i % 2 ? A : M, { p0: 0.9, p1: 0.16 }, 1.1 * f)); s.deploy(x, y, 86, { d: 1.05 });
        each(2, i => { const at = 0.12 + i * 0.2, bend = [[0, 0], [-0.45, 0.45], [0.4, 0]][c.f][i], p = i ? G : [G[0] - 4, G[1] + 3]; s.fly('arrow', c.x, c.y, ...p, i ? 82 : 50, { at, d: 0.14, stay: 0.85, bend, ch: i ? M : A }); s.flash(...p, i ? 92 : 44, { at: at + 0.14 }); s.sparks(...p, { at: at + 0.14, n: i ? 22 : 8, a: c.th, spread: 1.9 }); s.ring(...p, i ? 170 : 84, { at: at + 0.15, d: 0.6, rip: i ? 9 : 4 }); });
        s.spikes(x, y, 175, { at: 0.46, n: 9, w: 9 }); s.tumble('leaf', x, y, 170, { at: 0.46, n: 16, size: 16, d: 1.15, burst: 0.75, ch: A }); }, [2]),
    ],
    wide(s, c, b, h) { // のどかな矢が二本ずつ、紙の野原にぽんぽん刺さる
      each(9, i => { const q = (i + 0.5) / 9, p = on(b, q, 0.16 + gold(i, [0.618, 0.382, 0.727][c.f]) * 0.74); each(2, j => s.drop('arrow', p[0] + j * 26, p[1] + j * 8, b.S * 0.05, { at: q * h * 0.85 + j * 0.08, lean: -0.4, stay: 0.85, far: 420, ch: j ? A : M })); }); s.sigil(c.gx, c.gy, b.S * 0.5, { n: [8, 12, 6][c.f], style: 2, spin: 0.2, d: 1.7, ch: A }); s.sigil(c.gx, c.gy, b.S * 0.28, { at: 0.12, n: 12, style: 6, spin: 0.3, d: 1.6 });
      each(24, i => { const q = (i + 0.5) / 24; s.grow(b.x + b.w * q, b.y + b.h + 4, b.S * (0.03 + 0.035 * gold(i)), 0.25 * sin(i * 2), { at: q * 0.4, d: 1.2, art: 'leaf', ch: i % 4 ? A : M, e: 0.85 }); }); s.drift('leaf', b, { at: h * 0.4, d: 1.5, n: 30, size: 16, ch: A }); s.silk(b, 0.4, b.S * 0.26, { at: h * 0.6, n: 9, rot: -0.08 }); s.edge(b, 110, { ch: A, e: 0.35 }); s.dust(b, { at: h, d: 1.2 }); s.wave(c.gx, c.gy, b.w, 9, { at: h }); } },

  // ---------- 術師 ----------
  ebenholz: { pal: ['#5420a4', '#965ce2', '#f0e0ff', '#a87c10', '#eec048', '#fff2c4', '#0e071c'],
    trail: (s, i) => { s.dot(M, 1, A); if (i % 5 === 0) s.leaf('note', 10, -34, A); if (i % 7 === 3) s.leaf('die', 7, 34); },
    cast: [
      (s, c) => { s.shot(c.x, c.y, c.gx, c.gy, { d: 0.2, bend: [0.3, -0.3, 0][c.f], size: 12, core: D }); s.glyph('note', c.gx, c.gy - 8, 28, { at: 0.18, d: 0.75, ch: A }); s.ring(c.gx, c.gy, 78, { at: 0.2, d: 0.5, rip: 6, w: 0.2 }); s.flash(c.gx, c.gy, 36, { at: 0.2 }); },
      skill(0.58, (s, c) => { // アッチェレランド: だんだん速くなる音符の連打。五線が追い立てる
        const top = side(c, 1.08, 0); s.staff((c.x + c.gx) / 2, (c.y + c.gy) / 2, 220, c.th + [0, 0.16, -0.2][c.f], { d: 1.25, ch: MD });
        each(9, i => { const last = i === 8, at = 0.44 * (1 - (1 - i / 8) ** 2), g = last ? top : c.f === 1 ? goal(c, 62, lap(i, 8), 6) : side(c, 1.02, sin(i * 2.4) * [48, 0, 88][c.f]); s.shot(c.x, c.y, ...g, { at, d: 0.14, bend: sin(i * 1.7) * 0.3, size: last ? 16 : 8, core: D, ch: i % 3 === 2 ? A : M }); s.glyph('note', ...g, last ? 58 : 22, { at: at + 0.13, d: last ? 1 : 0.6, ch: i % 2 ? A : M, echo: last ? 1 : 0, rot: sin(i) * 0.25 }); if (!last) s.flash(...g, 24, { at: at + 0.14 }); }); hit(s, ...top, 112, { at: 0.58, a: c.th, spread: 2.6, rip: 11 }); }),
      skill(0.5, (s, c) => { // 旧日の残響: 五つの残像が輪になって現れ、真ん中へ引きずり込む
        const { gx: x, gy: y } = c, fl = [0.55, 0.95, 0.35][c.f]; each(5, i => { const a = PI + i / 5 * TAU, at = 0.02 + rise(a) * 0.2, R = 138 * (1 - 0.35 * clip((s.t - at - 0.14) / 0.3) ** 2); s.glyph('shade', x + cos(a) * R, y + 16 + sin(a) * R * fl, 46, { at, d: 1.05, ch: i % 2 ? MD : M, e: 0.95, echo: 0 }); s.vine(x + cos(a) * 128, y + 16 + sin(a) * 128 * fl, x, y, { at: at + 0.06, d: 0.85, bend: 0.12, n: 0, w: 5, ch: A }); });
        s.vortex(x, y + 10, 160, { at: 0.12, d: 1.15, flat: fl, close: 1, e: 0.75 }); s.sigil(x, y + 10, 150, { d: 1.35, n: 6, style: 0, flat: fl, spin: 0.7, ch: A }); s.put('glow', x, y, 70, 70, 0, D, { p0: 1.4 }, 0.8 * clip(s.t * 3) * clip((0.95 - s.t) * 3)); s.flash(x, y, 104, { at: 0.5, ch: A }); s.spikes(x, y, 190, { at: 0.5, n: 10, flat: 0.75, w: 10 }); each(2, i => s.ring(x, y + 10, 190 + i * 40, { at: 0.51 + i * 0.09, d: 0.65, flat: fl, rip: i ? 0 : 12, ch: i ? A : M })); }, [1]),
      skill(0.66, (s, c) => { // 無響の声: ためた四つの賽子が一つに重なり、音のない闇の一撃になる
        const { x: px, y: py, gx: x, gy: y } = c, a = Math.atan2(y - py, x - px), k = clip((s.t - 0.22) / 0.24) ** 2, f = clip(s.t * 7) * clip((0.62 - s.t) * 12), O = [px + cos(a) * 10, py - 14], e = [x + cos(a) * 130, y + sin(a) * 130]; each(4, i => { const t = PI + i / 4 * TAU + s.t * 2.2, R = 84 * (1 - k), X = O[0] + cos(t) * R, Y = O[1] + sin(t) * R * [0.6, 1, 0.4][c.f]; s.put('tex', X, Y, 33, 33, t * 2, i % 2 ? A : M, { p0: 22, p1: 2 }, 1.3 * f); s.put('glow', X, Y, 44, 44, 0, i % 2 ? A : M, {}, 0.25 * f); });
        s.gather(...O, 130, { at: 0.12, d: 0.42, n: 26, ch: A }); const cx = (O[0] + e[0]) / 2, cy = (O[1] + e[1]) / 2, L = Math.hypot(e[0] - O[0], e[1] - O[1]); s.cut(cx, cy, L * 1.25, a, { at: 0.56, d: 0.9, w: 36 }); each(2, i => s.cut(cx, cy + (i ? 26 : -26), L * 0.9, a + (i ? -0.05 : 0.05), { at: 0.6, d: 0.7, w: 7, sp: 4, ch: A, soft: null })); each(3, i => s.ring(px + (x - px) * (0.4 + i * 0.35), py + (y - py) * (0.4 + i * 0.35), 110 - i * 12, { at: 0.6 + i * 0.04, d: 0.55, rot: a, flat: 2, ch: i % 2 ? A : M, w: 0.2 }));
        hit(s, x, y, 132, { at: 0.66, rip: 13, ch: A }); s.smoke(x, y, 110, { at: 0.68, d: 0.95, e: 0.45 }); s.debris(x, y, { at: 0.67, n: 12, v: 460, size: 11, ch: MD }); }),
    ],
    wide(s, c, b, h) { // 紙いっぱいに弧を描く五線の上を、賽子と音符が転がっていく
      const N = 34, H = b.h * [0.16, -0.14, 0.22][c.f], F = q => b.y + b.h * [0.62, 0.4, 0.7][c.f] - H * sin(q * PI) + b.h * 0.03 * sin(q * 7), go = clip(s.t * 2.6), f = clip(s.t * 6) * clip((1.7 - s.t) * 2);
      each(5, (j, v) => { let p = null; each(N + 1, i => { const q = i / N, P = [b.x + b.w * q, F(q) + v * b.S * 0.16 + (s.t > h ? sin((s.t - h) * 34 + q * 9) * 6 * Math.exp(-(s.t - h) * 4) : 0)]; if (p && q <= go) s.put('streak', (p[0] + P[0]) / 2, (p[1] + P[1]) / 2, Math.hypot(P[0] - p[0], P[1] - p[1]) * 0.75, 1.6, Math.atan2(P[1] - p[1], P[0] - p[0]), j === 2 ? A : MD, { p1: 1, p2: 1 }, 1.2 * f); p = P; }); });
      each(9, i => { const at = 0.06 + i * 0.05, q = clip((i + 0.6) / 10 + 0.08 * out(clip((s.t - at) * 0.9))), die = i % 3 === 1; s.glyph(die ? 'die' : i ? 'note' : 'clef', b.x + b.w * q, F(q) + ((i * 3) % 5 - 2) * b.S * 0.04, b.S * (die ? 0.045 : i ? 0.034 : 0.075), { at, d: 1.35, ch: i % 2 ? A : M, rot: die ? q * 14 : sin(i) * 0.2, echo: 0, back: null, e: 1 }); });
      s.sigil(c.gx, c.gy, b.S * 0.56, { n: [6, 8, 12][c.f], style: 0, spin: 0.25, ch: MD, d: 1.75 }); s.sigil(c.gx, c.gy, b.S * 0.32, { at: 0.12, n: 4, style: 5, spin: -0.4, ch: A, d: 1.6 }); s.rays(c.gx, c.gy, b.w * 0.7, { at: h, hole: 0.14, e: 0.6 }); s.edge(b, 220, { ch: D, e: 0.55 }); s.dust(b, { at: h, d: 1.2, ch: A }); s.wave(c.gx, c.gy, b.w, 13, { at: h }); } },

  // ---------- 医療 ----------
  ansel: { pal: ['#c03c6c', '#f48cb0', '#fff0f6', '#24889c', '#74d0dc', '#e4ffff', '#2a101c'],
    trail: (s, i) => { s.dot(M, 1, A); if (i % 5 === 0) s.leaf('cross', 7, -36); if (i % 3 === 1) s.star(5, A, -34); },
    cast: [
      (s, c) => { s.glyph('cross', c.gx, c.gy - 14, 24, { d: 0.8, ch: M }); s.ring(c.gx, c.gy + 12, [70, 84, 60][c.f], { at: 0.04, d: 0.6, flat: 0.45, rip: 4, ch: A }); s.motes(c.gx, c.gy, 48, { n: 9, up: 76, d: 0.9 }); },
      skill(0.34, (s, c) => { // 回復範囲強化: 手元の十字から、癒やしの届く輪が一段ずつ広がる
        const { gx: x, gy: y } = c, fl = [0.5, 0.9, 0.5][c.f]; s.glyph('cross', x, y - 16, 52, { at: 0.02, d: 1.35, e: 1.2 });
        each(3, i => { const at = 0.08 + i * 0.13, R = 66 + i * 48, n = 4 + i * 2; s.ring(x, y + 18, R * 1.1, { at, d: 0.85, flat: fl, ch: i % 2 ? A : M, w: 0.2, rip: i === 2 ? 8 : 2 }); s.put('ring', x, y + 18, R, R * fl, 0, i % 2 ? A : M, { p0: 0.92, p1: 0.07 }, 1.1 * clip((s.t - at) * 8) * clip((1.35 - s.t) * 2.4)); each(n, j => { const a = PI + (j + i * 0.5) / n * TAU; s.glyph(c.f === 2 ? 'petal' : 'cross', x + cos(a) * R, y + 18 + sin(a) * R * fl, 13 + i * 2, { at: at + 0.06 + rise(a) * 0.05, d: 0.95, ch: j % 2 ? M : A, echo: 0, back: null, e: 1.1 }); }); });
        s.pillar(x, y + 22, 34, 170, { at: 0.3, d: 1, e: 0.45 }); s.flash(x, y - 10, 56, { at: 0.34 }); s.motes(x, y, 150, { at: 0.3, n: 20, up: 90, d: 1.15 }); s.tumble('petal', x, y, 150, { at: 0.36, n: 8, size: 13, d: 1.1, burst: 0.5 }); }, [0, 1, 2]),
    ],
    wide(s, c, b, h) { // 手当ての輪が紙の端まで届き、十字の灯りが次々にともる
      each(5, i => s.ring(c.gx, c.gy, b.S * (0.26 + i * 0.2), { at: 0.04 + i * h * 0.28, d: 1.1, w: 0.12, ch: i % 2 ? A : M })); each(22, i => { const [x, y] = on(b, (i + 0.5) / 22, 0.08 + gold(i, [0.618, 0.382, 0.727][c.f]) * 0.84), at = min(0.75, 0.04 + Math.hypot(x - c.gx, y - c.gy) / b.S * h * 1.1); s.glyph('cross', x, y - 40 * out(clip((s.t - at) * 0.8)), b.S * (0.018 + 0.022 * gold(i, 0.43)), { at, d: 1.05, ch: i % 2 ? A : M, echo: 0, back: null, e: 1.1 }); });
      s.sigil(c.gx, c.gy, b.S * 0.48, { n: [8, 12, 6][c.f], style: 2, spin: 0.2, d: 1.75 }); s.sigil(c.gx, c.gy, b.S * 0.26, { at: 0.1, n: 4, style: 4, spin: -0.2, ch: A, d: 1.6 }); s.silk(b, 0.55, b.S * 0.3, { at: h * 0.6, n: 11, rot: -0.06, ch: A }); s.drift('petal', b, { at: h * 0.5, d: 1.45, n: 26, size: 13 }); s.dust(b, { at: h, d: 1.3, n: 40 }); s.edge(b, 110, { ch: M, e: 0.35 }); s.wave(c.gx, c.gy, b.w, 8, { at: h }); } },

  ptilopsis: { pal: ['#1c7c68', '#54c8a8', '#e0fff4', '#a87008', '#f2b838', '#fff2c8', '#0c1f1b'],
    trail: (s, i) => { s.dot(M, 1, A); if (i % 5 === 0) s.poly(10, 6); if (i % 6 === 3) s.leaf('feather', 11, -30); },
    cast: [
      (s, c) => { pulse(s, c.gx, c.gy, [150, 200, 120][c.f], 34, { d: 0.9, beats: 1 }); s.ring(c.gx, c.gy + 6, 74, { at: 0.12, d: 0.55, flat: 0.5, rip: 4 }); s.deploy(c.gx, c.gy, 42, { at: 0.05, d: 0.7, n: 6, spin: 0, ch: M }); s.motes(c.gx, c.gy, 44, { at: 0.1, n: 7, up: 60, d: 0.8 }); },
      skill(0.4, (s, c) => { // 回復力強化γ: 読み込みの輪がひと回りし、梟の翼と目が起動する
        const { gx: x, gy: y } = c, go = clip(s.t / 0.38), f = clip((1.3 - s.t) * 2.4), o = clip((s.t - 0.3) * 9); each(24, i => { const q = i / 24, a = PI + q * TAU; if (q <= go) s.put('streak', x + cos(a) * 92, y + sin(a) * 92, 15, 5, a, i % 6 ? M : A, { p1: 0.8 }, 1.2 * f * (0.5 + 0.5 * clip(1 - (go - q) * 2))); }); for (const m of [-1, 1]) { s.wings(x, y + 6, [128, 108, 150][c.f], m, { at: 0.26, d: 1.15, e: 0.9 }); s.put('ring', x + m * 24, y - 6, 21 * o, 21 * o, 0, A, { p0: 0.86, p1: 0.3 }, 1.2 * f * o); s.put('glow', x + m * 24, y - 6, 13 * o, 13 * o, 0, A, { p0: 1 }, 1.4 * f * o); }
        if (c.f === 1) s.hexes(x, y, 130, { at: 0.2, d: 1.2, n: 6, e: 0.5 }); pulse(s, x, y + 74, 280, 30, { at: 0.24, d: 1.05 }); s.flash(x, y, 60, { at: 0.4 }); s.ring(x, y, 175, { at: 0.4, d: 0.75, rip: 7 }); s.motes(x, y, 130, { at: 0.38, n: 16, up: 90, d: 1.1, ch: A }); }, [0, 1, 2]),
      skill(0.52, (s, c) => { // エンケファリン: 六角の分子が次々に連なり、脈が一気に速まる
        const { gx: x, gy: y } = c, z = [66, 58, 72][c.f]; [[-1.5, -0.87], [-1, 0], [-0.5, 0.87], [-0.5, -0.87], [0, 0], [0.5, 0.87], [0.5, -0.87], [1, 0], [1.5, 0.87], [1.5, -0.87]].forEach(([u, v], i) => { const X = x + u * z, Y = y + v * z, at = 0.03 + (u + 1.5) * 0.11, o = clip((s.t - at) * 8), f = o * clip((1.35 - s.t) * 2.2), ch = i % 3 === 1 ? A : M, R = z * 0.55 * (1.3 - 0.3 * out(o)); s.put('frame', X, Y, R, R, 0, ch, { p0: 6, p1: 0.07, spin: PI / 6 }, 1.2 * f); s.flash(X, Y, 22, { at: at + 0.05, ch }); s.put('glow', X, Y, z * 0.5, z * 0.5, 0, ch, {}, 0.32 * f); });
        pulse(s, x, y, 400, [62, 48, 76][c.f], { at: 0.14, d: 1.2, beats: 5, pen: 4 }); each(4, i => s.ring(x, y, 110 + i * 34, { at: 0.24 + i * 0.09, d: 0.55, ch: i % 2 ? A : M, w: 0.18, rip: i === 3 ? 9 : 2 })); s.pillar(x, y + 30, 60, 230, { at: 0.5, d: 0.95, e: 0.4 }); s.flash(x, y, 90, { at: 0.52 }); s.tumble('feather', x, y, 180, { at: 0.5, n: 12, size: 18, d: 1.1, burst: 0.6 }); s.motes(x, y, 160, { at: 0.5, n: 18, up: 110, d: 1, ch: A }); }, [1]),
    ],
    wide(s, c, b, h) { // 紙全体がモニターになり、波形とデータの列が流れる
      each(3, (i, v) => pulse(s, b.x + b.w / 2, b.y + b.h * (0.5 + v * [0.6, 0.72, 0.5][c.f]), b.w, b.S * [0.08, 0.16, 0.08][i], { at: 0.04 + abs(v) * 0.24, d: 1.6, beats: [7, 4, 7][i], ch: i === 1 ? A : M, pen: i === 1 ? 4.5 : 2.6 })); each(18, i => { const q = (i + 0.5) / 18, at = q * h * 0.7, L = b.h * (0.12 + 0.3 * gold(i)); each(7, j => s.put('streak', b.x + b.w * q, b.y + b.h - 14 - j * L / 7 * out(clip((s.t - at) * 3)), b.w / 46, 4, 0, j === 6 || i % 5 === 2 ? A : M, { p1: 0.8, p2: 1 }, 0.75 * clip((s.t - at - j * 0.03) * 9) * clip((1.6 - s.t) * 2))); });
      s.hexes(c.gx, c.gy, b.S * 0.5, { at: 0.05, d: 1.6, n: 9, e: 0.42 }); s.sigil(c.gx, c.gy, b.S * 0.52, { n: [12, 6, 16][c.f], style: 1, spin: 0.15, d: 1.75 }); for (const m of [-1, 1]) s.wings(c.gx, c.gy + b.S * 0.08, b.S * 0.42, m, { at: h * 0.6, d: 1.3, e: 0.6 }); s.drift('feather', b, { at: h * 0.6, d: 1.4, n: 18, size: 26 }); s.dust(b, { at: h, d: 1.2, ch: A }); s.edge(b, 90, { ch: M, e: 0.35 }); s.wave(c.gx, c.gy, b.w, 9, { at: h }); } },

  lumen: { pal: ['#0c6ca0', '#40b4e2', '#dcfaff', '#b87808', '#fcc444', '#fff4cc', '#081c2c'],
    trail: (s, i) => { s.dot(M, 1, A); if (i % 4 === 0) s.circle(18); if (i % 5 === 2) s.star(6, A, -36); },
    cast: [
      (s, c) => { rain(s, c.gx, c.gy + 26, 110, 100, { d: 0.6, n: 8 + c.f * 2, len: 18 }); s.ring(c.gx, c.gy + 26, 80, { at: 0.1, d: 0.6, flat: 0.4, rip: 4 }); s.put('glow', c.gx, c.gy - 20, 34, 34, 0, A, {}, clip(s.t * 8) * clip((0.75 - s.t) * 3)); s.motes(c.gx, c.gy, 46, { at: 0.08, n: 8, up: 60, d: 0.85, ch: A }); },
      skill(0.32, (s, c) => { // 恵みの慈雨: 細かな雨が静かに降り、水紋がいくつも重なる
        const { gx: x, gy: y } = c; rain(s, x, y + 56, [280, 210, 340][c.f], 210, { d: 1.15, n: 34, len: 24 }); each(5, i => { const a = PI + i * 2.4, r = i ? 96 : 0; s.ring(x + cos(a) * r, y + 52 + sin(a) * r * 0.36, 108 - i * 10, { at: 0.12 + i * 0.09, d: 0.95, flat: 0.34, ch: i % 2 ? A : M, w: 0.16, rip: i ? 2 : 7 }); }); s.disc(x, y + 52, 160, { at: 0.08, d: 1.4, flat: 0.3, a: PI, e: 0.55 });
        s.glyph('lantern', x, y - 34, 50, { at: 0.1, d: 1.25, ch: A, e: 1.15, rot: 0.08 * sin(s.t * 6) }); s.put('glow', x, y - 30, 120, 120, 0, A, {}, 0.55 * clip(s.t * 5) * clip((1.4 - s.t) * 2)); s.flash(x, y - 30, 44, { at: 0.32, ch: A }); s.motes(x, y, 140, { at: 0.3, n: 18, up: 80, d: 1.1, ch: A }); }, [0, 1, 2]),
      skill(0.46, (s, c) => { // 清めの沛雨: 雨脚が一気に強まり、寄せた波がけがれを洗い流す
        const { gx: x, gy: y } = c; rain(s, x, y + 60, 350, 280, { d: 0.95, n: 46, len: 40, lean: [0.2, 0.05, 0.42][c.f], e: 1.1 }); each(3, (i, v) => s.glyph('wave', x - 130 + 170 * out(clip((s.t - 0.12 - i * 0.07) / 0.5)) + v * 40, y + 34 + i * 16, 96 - i * 14, { at: 0.12 + i * 0.07, d: 1.15, ch: i % 2 ? A : M, echo: 0, e: 0.95 })); splash(s, x + 40, y + 50, 125, 0.46, 30); s.flash(x + 40, y + 20, 88, { at: 0.46 });
        s.spikes(x + 40, y + 40, 180, { at: 0.46, n: 9, a: -PI / 2 + 0.5, spread: 2.4, w: 9 }); each(3, i => s.glyph('cross', x - 60 + i * 70, y - 40 - 30 * out(clip((s.t - 0.5) * 2)), 20, { at: 0.48 + i * 0.04, d: 0.85, ch: A, echo: 0, back: null, e: 1.2 })); s.flow(x, y + 40, 420, 40, { at: 0.2, d: 1.2, speed: 2, bend: 0.4 }); }, [1]),
      skill(0.56, (s, c) => { // 不滅の灯火: 灯台に火がともり、光の帯が闇を払う
        const { gx: x, gy: y } = c, Y = y - 64, f = clip(s.t * 6) * clip((1.45 - s.t) * 2.2), up = out(clip(s.t * 3.4)), sw = -PI * 0.92 + PI * out(clip((s.t - 0.26) / 0.42)); each(14, i => s.put('streak', x, y + 86 - i * 9 * up, 36 - i * 1.5, 7.5, 0, Math.floor(i / 3) % 2 ? MW : MD, { p1: 0.9, p2: 1 }, 1.15 * f)); s.put('streak', x, Y + 30, 34, 6, 0, M, { p1: 0.9, p2: 1 }, 1.3 * f * up); s.put('streak', x, Y - 28, 26, 7, 0, M, { p1: 0.4, p2: 1 }, 1.3 * f * up); s.put('frame', x, Y, 28, 28, 0, A, { p0: 4, p1: 0.13, spin: PI / 4 }, 1.2 * f); s.flames(x, Y + 22, 34, 48, { at: 0.24, d: 1.1, n: 2, ch: A, ember: 6 });
        each(c.f === 1 ? 2 : 1, i => { const a = sw + i * PI, L = 230 * clip((s.t - 0.26) * 7); s.put('beam', x + cos(a) * L / 2, Y + sin(a) * L / 4, L / 2, [52, 38, 66][c.f], Math.atan2(sin(a) * 0.5, cos(a)), A, { p0: s.t, p1: 1.4, p2: 1 }, 1.25 * f); }); s.halo(x, Y - 6, 58, { at: 0.4, d: 1.05, ch: A }); each(2, i => s.ring(x, y + 88, 180 + i * 44, { at: 0.5 + i * 0.1, d: 0.75, flat: 0.3, rip: i ? 0 : 9 })); s.flash(x, Y, 96, { at: 0.56, ch: A }); s.spikes(x, Y, 200, { at: 0.56, n: 12, w: 9, ch: A }); s.disc(x, y + 90, 170, { at: 0.1, d: 1.35, flat: 0.24, a: PI, e: 0.6 }); s.motes(x, y, 160, { at: 0.5, n: 20, up: 100, d: 1.05, ch: A }); }, [0, 1]),
    ],
    wide(s, c, b, h) { // 夜の海。灯台の光が紙を端から端まで照らし、波が満ちてくる
      const L0 = on(b, 0.08, [0.2, 0.14, 0.3][c.f]), f = clip(s.t * 5) * clip((1.65 - s.t) * 2.2), a = 0.95 - 0.95 * out(clip(s.t / (h * 1.5))), R = Math.hypot(b.w, b.h) * 0.56; each(2, i => s.put('beam', L0[0] + cos(a - i * 0.2) * R, L0[1] + sin(a - i * 0.2) * R, R, b.S * (0.2 - i * 0.07), a - i * 0.2, i ? M : A, { p0: s.t * 0.5, p1: 1.4, p2: 1 }, (i ? 0.24 : 0.5) * f)); s.flash(...L0, b.S * 0.1, { at: h, ch: A }); s.sigil(...L0, b.S * 0.2, { n: 16, style: 6, spin: 0.4, ch: A, d: 1.7 }); s.sigil(c.gx, c.gy, b.S * 0.48, { n: [9, 12, 7][c.f], style: 9, spin: 0.25, d: 1.75 });
      each(7, i => { const q = (i + 0.2) / 7, at = 0.04 + q * 0.22; s.glyph('wave', b.x + b.w * (q + 0.09 * max(0, s.t - at)), b.y + b.h * 0.97 - 10 * sin(s.t * 5 + i) - (i % 2) * 24, b.S * 0.12, { at, d: 1.4, echo: 0, back: null, e: 0.8 }); }); rain(s, b.x + b.w / 2, b.y + b.h * 0.93, b.w * 1.05, b.h * 0.9, { at: 0.05, d: 1.3, n: 54, len: 38, e: 0.85 }); each(2, i => s.silk(b, 0.84 - i * 0.14, b.S * 0.16, { at: 0.1 + i * 0.1, n: 9, ch: i ? A : M, rot: i ? -0.03 : 0.03, d: 1.5 }));
      s.edge(b, 210, { ch: MD, e: 0.5 }); s.dust(b, { at: h, d: 1.2, n: 30, ch: A }); s.wave(c.gx, b.y + b.h, b.w, 11, { at: h }); } },

  // ---------- 特殊 ----------
  exualter: { pal: ['#d01830', '#fc5c68', '#ffe6e0', '#d88608', '#ffc438', '#fff6cc', '#280c14'],
    trail: (s, i) => { s.dot(M, 1, A); if (i % 3 === 0) s.spark(220, 0.8, 460); if (i % 6 === 2) s.leaf('feather', 12, 36); if (i % 7 === 4) s.star(7, A, -30); },
    cast: [
      (s, c) => { each(4, (i, v) => { const g = side(c, 1.1, v * [34, 80, 14][c.f]), at = i * 0.055; s.shot(c.x, c.y, ...g, { at, d: 0.09, size: 6, tail: 1, ch: i % 2 ? A : M }); s.flash(...g, 24, { at: at + 0.09 }); s.sparks(...g, { at: at + 0.09, n: 5, a: c.th, spread: 1.5 }); }); s.halo(c.x, c.y - 58, 24, { d: 0.9, ch: A, e: 0.8 }); },
      skill(0.62, (s, c) => { // スカイスイーパー: 空へ向けて撃ち上げ、降ってくる弾で地上も掃く
        const { gx: x, gy: y } = c; s.halo(c.x, c.y - 66, 32, { d: 1.35, ch: A }); each(10, i => { const at = i * 0.032, a = -PI / 2 + 0.1 + (i / 9) * [0.9, 0.5, 1.2][c.f], g = near(c, 300, a); s.shot(c.x, c.y, ...g, { at, d: 0.12, size: 6, tail: 1, ch: i % 3 === 1 ? A : M }); if (i % 2) s.flash(...g, 26, { at: at + 0.12, ch: A }); });
        each(10, i => { const last = i === 9, a = lap(i, 9), r = last ? 0 : [104, 70, 128][c.f] * (0.6 + 0.4 * gold(i)); s.drop('bullet', x + cos(a) * r, y + 16 + sin(a) * r * 0.5, last ? 60 : 27, { at: last ? 0.48 : 0.2 + i * 0.028, lean: -0.22, stay: last ? 0.7 : 0.45, far: 520, ch: i % 3 === 1 ? A : M }); }); s.spikes(x, y + 14, 205, { at: 0.62, n: 11, flat: 0.7, w: 11 }); s.ring(x, y + 16, 220, { at: 0.63, d: 0.65, flat: 0.5, rip: 12 }); s.flash(x, y + 6, 104, { at: 0.62 }); s.tumble('feather', x, y, 170, { at: 0.62, n: 8, size: 18, d: 1, burst: 0.7 }); }),
      skill(0.6, (s, c) => { // トリガーハッピー: 光の盾の中から、二丁ぶんの弾がリズムに乗って飛ぶ
        const top = side(c, 1.1, 0); s.bubble(c.x, c.y - 4, 74, { d: 1.35, ch: A, e: 0.9 }); s.halo(c.x, c.y - 82, 34, { d: 1.35, ch: A }); each(16, i => { const last = i === 15, m = i % 2 ? 1 : -1, ch = i % 2 ? A : M, at = 0.06 + i * 0.031, g = last ? top : c.f === 1 ? goal(c, 58, lap(i, 15), 8) : side(c, 1.06, m * [18 + (i % 5) * 9, 0, 60 - i * 3.4][c.f]); s.shot(...side(c, 0, m * 26), ...g, { at, d: 0.07, size: last ? 15 : 6.5, tail: 1, ch }); if (last) return; s.flash(...g, 27, { at: at + 0.07, ch }); if (i % 3 === 0) s.sparks(...g, { at: at + 0.07, n: 6, a: c.th, spread: 1.6, v: 480 }); });
        each(4, i => s.glyph('note', c.x - 10 + i * 60, c.y - 74 - (i % 2) * 24, 16, { at: 0.1 + i * 0.12, d: 0.75, ch: A, echo: 0, back: null })); hit(s, ...top, 118, { at: 0.6, a: c.th, spread: 2.4, rip: 10 }); }, [1]),
      skill(0.68, (s, c) => { // 絶対に、確実に！: 届け先に印がつき、空から木箱がどすんと届いて、弾ける
        const { gx: x, gy: y } = c, R = 90 * (1.6 - 0.6 * out(clip(s.t * 4))), f = clip(s.t * 8) * clip((1.05 - s.t) * 3), up = 460 * (1 - clip((s.t - 0.3) / 0.22) ** 2); s.put('ticks', x, y + 26, R, R * 0.55, 0, A, { p0: 36, p1: 0.2, spin: s.t * 1.4 }, 1.2 * f); s.deploy(x, y + 26, 96, { d: 1.05, flat: 0.55 }); s.pillar(x, y + 26, 30, 300, { d: 0.62, ch: A, e: 0.45 });
        s.glyph('box', x, y - 6 - up, 72, { at: 0.3, d: 1.1, rot: [0.1, -0.16, 0.22][c.f] * up / 460, e: 1.2, echo: 0 }); for (const m of [-1, 1]) s.wings(x, y - 24 - up, 96, m, { at: 0.3, d: 1.05, ch: A, e: 0.85 }); s.ring(x, y + 40, 150, { at: 0.52, d: 0.45, flat: 0.38, rip: 8 }); each(5, i => { const a = lap(i, 5), g = [x + cos(a) * [96, 74, 118][c.f], y + 20 + sin(a) * 58], at = 0.56 + i * 0.024; s.shot(x - 340, y - 200 + i * 22, ...g, { at: at - 0.08, d: 0.08, size: 8, tail: 1 }); s.boom(...g, 46, { at, rip: 0, n: 8, soot: 0 }); });
        s.boom(x, y + 6, 122, { at: 0.68, rip: 13, n: 28, soot: 0.3 }); s.spikes(x, y + 6, 215, { at: 0.68, n: 11, w: 13, ch: A }); s.tumble('feather', x, y, 190, { at: 0.68, n: 12, size: 19, d: 1, burst: 0.8 }); s.tumble('heart', x, y, 150, { at: 0.68, n: 6, size: 13, d: 0.95, burst: 0.8, ch: A }); }),
    ],
    wide(s, c, b, h) { // 大きな光輪の下、羽の生えた木箱が次々に届き、弾の筋が空を渡る
      const X = b.x + b.w * [0.5, 0.42, 0.58][c.f], Y = b.y + b.h * 0.15; s.halo(X, Y, b.S * 0.3, { at: 0.02, d: 1.7, ch: A, e: 0.95 }); s.rays(X, Y, b.h * 1.1, { at: 0.05, d: 1.5, ch: A, hole: 0.24, e: 0.55 });
      each(7, i => { const q = (i + 0.5) / 7, [x, y0] = on(b, q, [0.8, 0.52, 0.9, 0.62, 0.84, 0.46, 0.74][(i + c.f * 2) % 7]), at = q * h * 0.75, z = b.S * (0.036 + 0.02 * gold(i)), k = clip((s.t - at) / 0.26) ** 2, y = y0 - b.h * 0.5 * (1 - k); s.glyph('box', x, y, z, { at, d: 1.25, echo: 0, back: null, rot: 0.2 * sin(i * 3) * (1 - k), ch: i % 3 === 1 ? A : M, e: 1.05 }); for (const m of [-1, 1]) s.wings(x, y - z * 0.3, z * 1.6, m, { at, d: 1.2, ch: A, e: 0.8 }); s.ring(x, y0 + z * 0.8, z * 3, { at: at + 0.26, d: 0.55, flat: 0.36 }); });
      each(14, i => { const y = b.y + b.h * (0.12 + gold(i) * 0.8); s.shot(b.x - 30, y, b.x + b.w * (0.72 + 0.26 * gold(i, 0.43)), y - b.h * 0.05, { at: h * 0.35 + i * 0.035, d: 0.13, size: 7, tail: 1, ch: i % 3 === 1 ? A : M }); }); s.sigil(c.gx, c.gy, b.S * 0.46, { n: [8, 12, 6][c.f], style: 4, spin: 0.3, d: 1.7 }); s.drift('feather', b, { at: h * 0.4, d: 1.5, n: 26, size: 28 }); s.edge(b, 130, { ch: A, e: 0.4 }); s.dust(b, { at: h, d: 1.2 }); s.wave(c.gx, c.gy, b.w, 14, { at: h }); } },
};

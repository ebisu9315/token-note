// あとから足した人の振り付け（先鋒・前衛・重装）。書き方の決まりは scenes.js の先頭と DESIGN.md。wide = 画面全体の演出（b = 画面の範囲、h = 当たる時刻）
import { M, A, D, W, mix } from './parts.js';
import { PI, TAU, sin, cos, max, min, abs, out, ease, each, MA, MD, MW, skill, hit, goal, lap, rise, side, mid, tip, vary, write, on, AD, crack, claws, splash } from './kit.js';

const hop = (x0, x1, y, h, q) => [x0 + (x1 - x0) * q, y - 4 * h * q * (1 - q)]; // 山なりの道

export const FRONT = {
  // ---------- 先鋒 ----------
  siege: { pal: ['#a86400', '#f0a41c', '#ffeaa8', '#3a4452', '#7f8b9b', '#e2e9f1', '#1a1510'],
    trail: (s, i) => { s.dot(M, 1, A); if (i % 3 === 0) s.spark(200, 0.8); if (i % 5 === 2) s.chip(9, 30, AD); },
    cast: [
      (s, c) => { s.drop('hammer', c.gx, c.gy + 14, 42, { lean: [-0.35, 0, -0.7][c.f], stay: 0.45, far: 160, e: 1.1 }); s.debris(c.gx, c.gy + 14, { at: 0.15, n: 7, ch: AD, v: 240 }); },
      skill(0.34, (s, c) => { // 突撃指令γ: 進む先へ号令の楔が並び、獅子の紋が立つ
        each(3, i => { const p = side(c, [0.35, 0.3, 0.5][c.f] + i * [0.3, 0.42, 0.22][c.f], c.f === 2 ? (i - 1) * 66 : 0); s.pillar(p[0], p[1] + 40, 16 + i * 6, 120 + i * 40, { at: 0.04 + i * 0.1, d: 1 }); s.ring(p[0], p[1] + 40, 60 + i * 22, { at: 0.04 + i * 0.1, d: 0.6, flat: 0.38, rip: i === 2 ? 7 : 0 }); });
        s.glyph('lion', c.gx, c.gy - 26, 74, { at: 0.3, d: 1.15, e: 1.1 }); s.spikes(c.gx, c.gy - 20, 150, { at: 0.34, n: 12, w: 7 }); s.motes(c.gx, c.gy, 110, { at: 0.36, n: 12, up: 110, d: 1.1 }); }, [1]),
      skill(0.32, (s, c) => { // スカイスマッシュ: 空から大槌が落ちて、地面が割れる
        const { gx: x, gy: y } = c; if (c.f === 1) each(2, i => s.drop('hammer', x - 130 + i * 74, y + 36 - i * 10, 36 + i * 8, { at: i * 0.07, lean: -0.3, stay: 0.4 }));
        s.drop('hammer', x, y + 34, [104, 92, 112][c.f], { at: 0.17, lean: [-0.16, -0.24, 0][c.f], stay: 0.75, far: 560, e: 1.1 }); crack(s, x, y + 38, 150, 0.32); s.ring(x, y + 38, 215, { at: 0.33, d: 0.7, flat: 0.4, rip: 13 }); s.spikes(x, y + 34, 190, { at: 0.32, a: -PI / 2 + 0.15, spread: 2.7, n: 9, w: 13 }); s.debris(x, y + 30, { at: 0.33, n: 20, v: 520, size: 14, ch: AD, area: 40 }); s.smoke(x, y + 24, 92, { at: 0.42, d: 1, e: 0.32 }); }),
      skill(0.6, (s, c) => { // スカルクラッシュ: 大振りを三度。最後に獅子が吼える
        each(3, i => { const last = i === 2, at = i * 0.2, g = last ? [c.gx + 16, c.gy] : c.f === 1 ? side(c, 0.35 + i * 0.35, i ? 60 : -60) : side(c, 0.45 + i * 0.3, 0), R = last ? 175 : 105; s.slash(g[0] - R * 0.35, g[1], R, { at, d: 0.5, a: -PI * 0.95, turn: 0.42, w: 0.5, flat: [0.9, 0.9, 1.1][c.f], sp: last ? 22 : 8 }); s.flash(g[0] + R * 0.3, g[1] + 24, last ? 100 : 46, { at: at + 0.15 }); s.ring(g[0] + R * 0.3, g[1] + 30, last ? 210 : 95, { at: at + 0.16, d: 0.6, flat: 0.4, rip: last ? 12 : 5 }); s.debris(g[0] + R * 0.3, g[1] + 24, { at: at + 0.16, n: last ? 16 : 6, v: last ? 460 : 280, ch: AD, size: last ? 13 : 8 }); });
        crack(s, c.gx + 60, c.gy + 32, 130, 0.56); s.glyph('lion', c.gx + 40, c.gy - 34, 92, { at: 0.52, d: 1.05, e: 1.15 }); s.spikes(c.gx + 40, c.gy - 20, 200, { at: 0.58, n: 11, w: 11 }); }),
    ],
    wide(s, c, b, h) { // 紙を横切る地割れが前へ走り、大槌が順に落ちる
      const y = c.gy + b.S * [0.16, 0.24, 0.1][c.f]; s.sigil(c.gx, c.gy - 20, b.S * 0.58, { n: 16, style: 6, spin: 0.12, d: 1.7 }); each(7, i => { const q = (i + 0.5) / 7; crack(s, b.x + b.w * q, y + sin(i * 2.3) * 26, b.S * (0.13 + 0.05 * (i % 3)), 0.1 + q * h, 1.5); s.debris(b.x + b.w * q, y, { at: 0.12 + q * h, n: 4, v: 420, size: 13, ch: AD, area: 30 }); });
      each(4, i => { const q = (i + 0.5) / 4; s.drop('hammer', b.x + b.w * q, y - 6, 66, { at: q * h, lean: -0.2, stay: 0.8, far: 640, hit: false, ch: i % 2 ? A : M }); }); s.rays(c.gx, c.gy, b.w * 0.75, { at: h, e: 0.6 }); s.edge(b, 150, { at: h * 0.6, ch: MD, e: 0.5 }); s.wave(c.gx, y, b.w, 15, { at: h }); } },

  saileach: { pal: ['#2a69b0', '#5fa4ea', '#dcefff', '#c08a14', '#f6c846', '#fff6cc', '#1c2c48'],
    trail: (s, i) => { s.dot(M, 1, A); if (i % 4 === 0) s.star(7, A, -40); if (i % 6 === 3) s.leaf('feather', 11, 34); },
    cast: [
      (s, c) => { s.beam(c.x, c.y, c.gx, c.gy, 11, { d: 0.35 }); s.fly('spear', c.x, c.y, c.gx + 26, c.gy, 34, { d: 0.12, stay: 0.4, bend: [0, 0.3, -0.3][c.f] }); s.ring(c.gx, c.gy, 62, { at: 0.12, d: 0.5, rip: 4, ch: A }); s.sparks(c.gx, c.gy, { at: 0.12, n: 10, a: c.th, spread: 1.4, ch: A }); },
      skill(0.16, (s, c) => { // 支援指令γ: 旗が立ち、金の輪が広がる
        const { gx: x, gy: y } = c; s.glyph('flag', x, y - 44, 84, { at: 0.06, d: 1.35, e: 1.1 }); each(3, i => s.ring(x - 40, y + 38, [90, 130, 175][i], { at: 0.14 + i * 0.12, d: 0.85, flat: 0.38, ch: i % 2 ? M : A, rip: i ? 0 : 7 })); s.pillar(x - 40, y + 40, 30, 210, { at: 0.12, d: 1.1, ch: A, e: 0.5 }); s.motes(x, y, 130, { at: 0.16, n: 18, up: 130, d: 1.3, ch: A });
        if (c.f) each(c.f + 1, (i, v) => s.glyph('flag', x + (c.f === 1 ? v * 260 : [-150, 0, 150][i]), y + 20, 38, { at: 0.18 + i * 0.07, d: 1.1, ch: A })); }, [0, 1, 2]),
      skill(0.42, (s, c) => { // 信念の義旗: 投げた旗が弧を描いて立ち、癒やしの光が囲む
        const { gx: x, gy: y } = c; s.fly('spear', c.x, c.y, x, y + 44, 70, { d: 0.4, bend: [-0.55, -0.9, 0.45][c.f], stay: 0.6, tail: 0.6 }); s.glyph('flag', x + 30, y - 40, 86, { at: 0.4, d: 1.25, e: 1.1 }); s.ring(x, y + 44, 160, { at: 0.42, d: 0.8, flat: 0.4, ch: A, rip: 9 }); s.flash(x, y + 40, 60, { at: 0.41 });
        each(6, i => { const a = i / 6 * TAU, at = 0.46 + rise(a) * 0.2; s.glyph('cross', x + cos(a) * 116, y + 34 + sin(a) * 48, 14, { at, d: 0.9, ch: A, e: 1.1 }); s.motes(x + cos(a) * 116, y + 40 + sin(a) * 48, 24, { at, n: 4, up: 90, d: 0.9, ch: A }); }); }, [2]),
      skill(0.3, (s, c) => { // 光輝の御旗: 天から旗と光が降り、まわりを打つ
        const { gx: x, gy: y } = c, fl = [0.42, 0.42, 0.8][c.f]; s.pillar(x, y + 40, 74, 330, { at: 0.1, d: 1.2, e: 0.55, ch: A }); s.drop('spear', x, y + 42, 96, { at: 0.15, stay: 0.7, far: 620, lean: c.f === 1 ? -0.25 : 0 }); s.glyph('flag', x + 62, y - 58, 66, { at: 0.3, d: 1.1, ch: A, e: 1.1 }); s.spikes(x, y + 34, 205, { at: 0.3, n: 12, w: 12, flat: 0.55, ch: A }); s.ring(x, y + 42, 220, { at: 0.31, d: 0.8, flat: fl, rip: 12 }); s.rune(x, y + 42, 120, { at: 0.26, d: 1.3, flat: fl, ch: A }); s.tumble('feather', x, y, 170, { at: 0.32, n: 9, size: 17, burst: 0.6, d: 1.3 }); }, [2]),
    ],
    wide(s, c, b, h) { // 天の一点から光が扇に降り、旗が後ろから前へ並び立つ
      s.rays(...on(b, [0.5, 0.2, 0.75][c.f], -0.06), b.h * 1.25, { at: 0.04, d: 1.6, hole: 0.02, e: 1, ch: A }); s.sigil(c.gx, c.gy, b.S * 0.6, { n: [8, 12, 6][c.f], style: 0, ch: A, d: 1.7 }); each(6, i => { const q = (i + 0.5) / 6, y = [0.93, 0.9 - 0.3 * abs(q - 0.5), 0.72 + 0.22 * q][c.f]; s.drop('spear', ...on(b, q, y), 60, { at: q * 0.5, stay: 0.95, far: 400, hit: false }); s.glyph('flag', ...on(b, q + 0.028, y - 0.045), 58, { at: 0.12 + q * 0.5, d: 1.15, ch: i % 2 ? A : M, echo: 0 }); });
      s.silk(b, 0.4, b.S * 0.32, { at: h * 0.6, n: 12 }); s.dust(b, { at: h, d: 1.3, ch: A }); s.edge(b, 140, { at: 0.1, ch: A, e: 0.45 }); s.wave(c.gx, c.gy, b.w, 11, { at: h }); } },

  flametail: { blade: true, pal: ['#c42a08', '#ff6a2a', '#ffdca8', '#2c7040', '#5cb070', '#d8f8d0', '#2a1210'],
    trail: (s, i) => { s.dot(M, 1); if (i % 3 === 0) s.fire(11); if (i % 4 === 1) s.leaf('leaf', 9, 40, A); },
    cast: [
      (s, c) => { s.swing(c.path, { w: 10 }); s.swing(vary(c.path, [0.28, -0.28, 0][c.f], 1.2, c.f === 2 ? 14 : 0), { at: 0.07, w: 8 }); s.flames(...tip(c), 40, 46, { at: 0.1, d: 0.6, n: 2, ember: 4 }); },
      skill(0.34, (s, c) => { // 俊敏なる直覚: ひらりとかわした足どりから、切り返す
        const step = i => (c.f === 1 ? side(c, 0.2 + i * 0.25, sin(i * 1.6) * 60) : c.f === 2 ? hop(c.x, c.gx, c.gy + 10, 90, (i + 1) / 4) : side(c, 0.2 + i * 0.25, i % 2 ? 44 : -44));
        each(4, i => { const p = step(i); s.ring(...p, 38, { at: i * 0.07, d: 0.4, flat: 0.5 }); s.tumble('leaf', ...p, 34, { at: i * 0.07, n: 3, size: 11, d: 0.9, ch: A }); if (i) s.shot(...step(i - 1), ...p, { at: i * 0.07 - 0.03, d: 0.08, size: 12, tail: 1 }); });
        write(s, c, [170, 150, 190][c.f], { at: 0.3, gap: 0.1, n: 3, w: 14 }); s.flames(c.gx, c.gy + 30, 150, 90, { at: 0.42, d: 0.85, n: 3 }); }),
      skill(0.28, (s, c) => { // 「レッドパイン」: 炎の尾が二度、まわりを払う
        const { gx: x, gy: y } = c, fl = [0.5, 0.8, 0.5][c.f]; each(2, i => { s.slash(x, y, 150 + i * 28, { at: 0.02 + i * 0.22, d: 0.65, a: PI, turn: 0.56, dir: (i + (c.f === 2 ? 1 : 0)) % 2 ? -1 : 1, flat: fl, rot: i ? 0.16 : -0.16, w: 0.55, sp: 24 }); s.ring(x, y, 180 + i * 40, { at: 0.08 + i * 0.22, d: 0.6, flat: fl, rip: 6 + i * 4 }); });
        each(7, i => { const a = i / 7 * TAU; s.flames(x + cos(a) * 140, y + sin(a) * 140 * fl + 16, 46, 70, { at: 0.12 + rise(a) * 0.2, d: 0.85, n: 2, ember: 3 }); }); s.tumble('leaf', x, y, 180, { at: 0.26, n: 12, size: 15, d: 1.2, burst: 0.7, ch: A }); }, [1]),
      skill(0.68, (s, c) => { // フレイムハート: 燃える連撃。最後に大きく駆け抜ける
        write(s, c, [170, 200, 145][c.f], { at: 0, gap: 0.085, n: 7, w: 12, spark: { n: 6 } }); each(4, (i, v) => s.flames(c.gx + v * 230, c.gy + 44, 62, 96, { at: 0.16 + i * 0.1, d: 0.95, n: 2, ember: 4 }));
        s.cut(c.gx, c.gy, 520, c.a, { at: 0.68, d: 0.85, w: 30, sp: 24 }); s.crescent(c.gx + 40, c.gy, 170, c.a + PI / 2, { at: 0.7, d: 0.6 }); s.ring(c.gx, c.gy, 210, { at: 0.7, d: 0.6, flat: 0.5, rip: 11 }); s.tumble('leaf', c.gx, c.gy, 190, { at: 0.7, n: 12, size: 15, d: 1, burst: 0.8, ch: A }); }),
    ],
    wide(s, c, b, h) { // 炎の尾が大きくうねって紙を渡り、松葉が舞う
      const path = q => on(b, -0.08 + q * 1.1, [0.62, 0.42, 0.55][c.f] + 0.2 * sin(q * 5.2 + c.f * 2) * (1 - 0.3 * q)); each(15, i => { const q = (i + 0.5) / 15; s.flames(...path(q), b.w * 0.15, b.h * (0.13 + 0.12 * ((i * 0.618) % 1)), { at: q * h * 0.9, d: 1.15, n: 3, ember: 3, e: 0.95 }); });
      s.silk(b, 0.36, b.S * 0.3, { at: h * 0.4, n: 12, rot: 0.08 }); s.silk(b, 0.7, b.S * 0.24, { at: h * 0.6, n: 8, ch: A, rot: -0.08 }); s.drift('leaf', b, { at: h * 0.5, d: 1.45, n: 26, size: 14, ch: A }); s.cut(c.gx, c.gy, b.w * 1.9, c.a * 0.5, { at: h, d: 0.9, w: 8, sp: 26 }); s.edge(b, 140, { at: h * 0.5, e: 0.5 }); s.wave(c.gx, c.gy, b.w, 12, { at: h }); } },

  muelsyse: { pal: ['#0f7ac0', '#3fb6ee', '#d2f6ff', '#2a8a52', '#6cc98a', '#defce0', '#0c3048'],
    trail: (s, i) => { s.dot(M, 1, A); if (i % 5 === 0) s.circle(26); if (i % 2 === 0) s.spark(130, 0.7, 520); if (i % 7 === 3) s.leaf('leaf', 9, 30, A); },
    cast: [
      (s, c) => { s.shot(c.x, c.y, c.gx, c.gy, { d: 0.24, bend: [0.35, -0.35, 0][c.f], size: 12 }); splash(s, c.gx, c.gy + 8, 46, 0.23, 14); s.bubble(c.gx + 14, c.gy - 14, 22, { at: 0.24, d: 0.7 }); },
      skill(0.2, (s, c) => { // 段階的湿潤化: 泡が満ち、しずくの輪が重なる
        const { gx: x, gy: y } = c; each(9, i => { const a = i * 2.4 + c.f, r = 30 + (i * 37) % 100, at = i * 0.05, T = max(0, s.t - at); s.bubble(x + cos(a) * r + 10 * T, y + 26 + sin(a) * r * 0.5 - T * (40 + (i * 17) % 40), 14 + (i * 7) % 24, { at, d: 1.15 }); }); each(3, i => s.ring(x + (i - 1) * [0, 74, 40][c.f], y + 40, 90 + i * 40, { at: 0.1 + i * 0.14, d: 0.9, flat: 0.36, rip: i ? 0 : 6 })); s.pillar(x, y + 44, 34, 200, { at: 0.12, d: 1.2, e: 0.45 }); s.motes(x, y, 120, { at: 0.2, n: 14, up: 110, d: 1.3 }); }, [0, 1, 2]),
      skill(0.36, (s, c) => { // 生態系統結合: 水の分身と、つるで結ばれる
        const { gx: x, gy: y } = c, p = [[-110, 30], [-80, -50], [-120, 0]][c.f]; for (const [i, X, Y, R] of [[0, x + p[0], y + p[1], 50], [1, x + 44, y - 6, 82]]) { s.bubble(X, Y, R, { at: i * 0.22, d: 1.4 }); s.ring(X, Y + R * 0.7, R * 1.5, { at: 0.04 + i * 0.24, d: 0.8, flat: 0.36, rip: i ? 8 : 3 }); s.glyph('leaf', X, Y, R * 0.42, { at: 0.08 + i * 0.24, d: 1.15, ch: A, rot: i ? 0.4 : -0.4, e: 1.1 }); }
        each(2, i => s.vine(x + p[0], y + p[1] + (i ? 22 : -22), x + 30, y - 6 + (i ? 46 : -46), { at: 0.1, d: 1.35, bend: i ? 0.16 : -0.16, turns: 1, w: 5, n: 5, ch: A, leaf: 'leaf' })); s.tumble('leaf', x, y, 150, { at: 0.36, n: 8, size: 13, d: 1.2, burst: 0.5, ch: A }); s.motes(x, y, 130, { at: 0.36, n: 12, up: 90, d: 1.2 }); }, [0]),
      skill(0.42, (s, c) => { // ノンエントロピー適応: 水が渦を巻いて集まり、花のように開く
        const { gx: x, gy: y } = c, fl = [0.6, 1, 0.45][c.f]; s.vortex(x, y, 165, { d: 1.2, flat: fl, e: 0.75 }); s.gather(x, y, 180, { d: 0.42, n: 24, swirl: 1.4 }); each(7, (i, v) => s.crescent(x + v * 120, y - 40 + abs(v) * 60, 70 + 40 * (1 - 2 * abs(v)), v * 2.2, { at: 0.42 + abs(v) * 0.08, d: 0.75, flat: 0.55 })); splash(s, x, y + 30, 130, 0.43, 40); s.bubble(x, y - 10, 100, { at: 0.42, d: 1.1, e: 0.7 }); s.tumble('leaf', x, y, 190, { at: 0.44, n: 11, size: 15, d: 1.2, burst: 0.8, ch: A }); }, [1]),
    ],
    wide(s, c, b, h) { // 泡が紙じゅうに浮き、水紋が重なりながら広がる
      s.sigil(c.gx, c.gy, b.S * 0.6, { n: [9, 7, 12][c.f], style: 9, spin: 0.3, d: 1.7 }); s.sigil(c.gx + b.S * 0.4, c.gy - b.S * 0.36, b.S * 0.24, { at: 0.16, n: 6, style: 9, spin: -0.5, ch: A, d: 1.5 }); each(18, i => { const at = i / 18 * 0.55, T = max(0, s.t - at); s.bubble(...on(b, (i + 0.5) / 18 + 0.03 * T, 0.96 - (i * 0.618) % 0.8 - 0.1 * T), 10 + (i * 13) % 34, { at, d: 1.15 }); });
      each(2, i => s.silk(b, 0.34 + i * 0.36, b.S * 0.28, { at: i * 0.14 + h * 0.3, n: 11, ch: i ? A : M, rot: i ? -0.06 : 0.06 })); s.drift('leaf', b, { at: 0.2, d: 1.5, n: 18, size: 15, ch: A }); s.edge(b, 150, { at: 0.1, e: 0.45 }); each(2, i => s.wave(c.gx, c.gy, b.w, 11, { at: h + i * 0.16 })); } },

  ines: { blade: true, pal: ['#4a3a8a', '#8270d8', '#d8ceff', '#9a2a4c', '#d8587a', '#ffd0da', '#100c1e'],
    trail: (s, i) => { s.dot(M, 1, mix([D, 0.9])); if (i % 3 === 0) s.puff(14, mix([D, 0.8], [M, 0.2]), -20); if (i % 5 === 1) s.chip(10, 26, MD); },
    cast: [
      (s, c) => { s.swing(vary(c.path, 0, 1.15, [18, -18, 0][c.f]), { w: 13, ch: MD }); s.swing(c.path, { at: 0.06, w: 9 }); s.smoke(...tip(c), 30, { at: 0.06, d: 0.75, e: 0.3 }); },
      skill(0.3, (s, c) => { // 影纏う刃: 地面を影が走り、足もとから刃が突き出す
        const g = side(c, 1, 0); s.stroke(...side(c, 0.55, 24), c.dist * 1.5, 34, c.th, { d: 1, ch: MD, e: 0.8 }); each(5, (i, v) => { const p = side(c, 0.35 + i * 0.18, [0, v * 90, (i % 2 ? 1 : -1) * 30][c.f]), big = i === 4; s.glyph('blade', p[0], p[1] - (big ? 62 : 34) * out(min(1, max(0, s.t - 0.06 - i * 0.055) * 9)), big ? 100 : 56, { at: 0.06 + i * 0.055, d: 1.05, rot: PI + 0.2, ch: MD, e: 1.1, echo: 0 }); s.sparks(...p, { at: 0.08 + i * 0.055, n: big ? 16 : 5, a: -PI / 2, spread: 1.4 }); });
        s.flash(...g, 74, { at: 0.3, ch: A }); s.spikes(...g, 150, { at: 0.3, a: -PI / 2 + 0.2, spread: 1.5, n: 6, ch: A }); s.ring(...g, 140, { at: 0.31, d: 0.6, flat: 0.4, rip: 8 }); }),
      skill(0.62, (s, c) => { // 光亡き闇: 闇が下り、その中を刃だけが光る
        const { gx: x, gy: y } = c; s.smoke(x, y, 128, { d: 1.45, e: 0.55, n: 3, up: 0.1, ch: MD }); s.vortex(x, y, 160, { d: 1.35, ch: MD, flat: [0.6, 1, 0.5][c.f], e: 0.6 }); each(6, i => { const a = [i * 0.52 - 1.3, (i % 2 ? 0.7 : -0.7) + i * 0.05, -0.35][c.f], o = c.f === 2 ? (i - 2.5) * 34 : sin(i * 2.4) * 34; s.cut(x + (c.f === 2 ? (i - 2.5) * 12 : 0), y + o, 230, a, { at: 0.16 + i * 0.075, d: 0.55, w: 9, sp: 4, ch: i % 3 === 2 ? A : M }); });
        s.cut(x, y, 440, c.a, { at: 0.62, d: 0.8, w: 26, sp: 18 }); s.ring(x, y, 190, { at: 0.64, d: 0.6, flat: 0.55, rip: 9 }); s.tumble('feather', x, y, 170, { at: 0.63, n: 8, size: 18, d: 1.05, burst: 0.7, ch: MD }); }),
      skill(0.44, (s, c) => { // 孤影の帰路: 影の目印へ、残した影が一直線に戻ってくる
        const back = side(c, -0.55, 0), far = side(c, 1.2, 0), lanes = c.f === 1 ? [-56, 0, 56] : c.f === 2 ? [-26, 26] : [0]; s.glyph('shade', far[0] + 6, far[1] - 34, 78, { at: 0, d: 1.35, ch: MD, e: 1.05 }); s.ring(...far, 80, { at: 0.16, d: 0.7, flat: 0.4 });
        for (const o of lanes) { s.stroke(...side(c, 0.35, o), c.dist * 2, 42, c.th, { at: 0.24, d: 1.05, ch: MD, e: 0.75 }); s.fly('blade', back[0] - sin(c.th) * o, back[1] + cos(c.th) * o, ...side(c, 1.15, o * 0.3), o ? 60 : 92, { at: 0.24, d: 0.2, stay: 0.6, e: 1.15 }); }
        hit(s, ...far, 122, { at: 0.44, a: c.th, spread: 2, rip: 10 }); s.cut(...side(c, 0.6, 0), 520, c.th, { at: 0.43, d: 0.8, w: 18, sp: 20 }); s.smoke(...far, 70, { at: 0.5, d: 0.95, e: 0.35 }); }),
    ],
    wide(s, c, b, h) { // 長い影が何本も伸び、紙を斜めに渡る
      const a = [-0.18, 0.16, -0.32][c.f]; s.sigil(c.gx, c.gy, b.S * 0.55, { n: 8, style: 7, spin: 0.2, d: 1.7 }); each(7, (i, v) => { s.stroke(c.gx + v * 60, c.gy + v * b.h * 0.86, b.w * (1.5 - abs(v)), 30 + (i * 17) % 30, a, { at: i * 0.05, d: 1.4, ch: MD, e: 0.5 }); s.cut(c.gx, c.gy + v * b.h * 0.8 + 26, b.w * 1.6, a, { at: h + abs(v) * 0.14, d: 0.8, w: 4.5, sp: 6, ch: i % 3 === 1 ? A : M }); });
      s.drift('feather', b, { at: h * 0.6, d: 1.4, n: 22, size: 26, ch: MD }); s.edge(b, 210, { ch: mix([D, 1], [M, 0.4]), e: 0.5 }); s.dust(b, { at: h, d: 1.2 }); s.wave(c.gx, c.gy, b.w, 11, { at: h }); } },

  // ---------- 前衛 ----------
  mountain: { pal: ['#3c4c66', '#7f93b4', '#e8effa', '#b8620c', '#f0983a', '#ffe2bc', '#181c26'],
    trail: (s, i) => { s.dot(M, 1, A); if (i % 3 === 0) s.chip(9, 34, MD); if (i % 4 === 2) s.spark(210, 0.8); },
    cast: [
      (s, c) => { s.fly('fist', c.x, c.y, c.gx, c.gy, 36, { d: 0.1, stay: 0.3, bend: [0, 0.4, -0.4][c.f], tail: 0.8 }); s.flash(c.gx, c.gy, 44, { at: 0.1 }); claws(s, c.gx + 14, c.gy, 120, c.th + 0.7, 20, { at: 0.12, w: 7 }); s.ring(c.gx, c.gy, 74, { at: 0.11, d: 0.45, rip: 5 }); },
      skill(0.26, (s, c) => { // 左鉤突き: 大きく回り込む左の一発
        const { gx: x, gy: y } = c; s.slash(x - 60, y, 135, { at: 0.02, d: 0.45, a: [PI * 0.9, -PI * 0.9, PI * 0.75][c.f], turn: 0.4, dir: c.f === 1 ? 1 : -1, flat: [0.75, 0.75, 1][c.f], w: 0.5, sp: 10 }); s.fly('fist', c.x, c.y, x + 20, y, 72, { at: 0.08, d: 0.18, bend: [0.6, -0.6, 0.35][c.f], stay: 0.35, e: 1.1 });
        hit(s, x + 24, y, 138, { at: 0.26, a: c.th, spread: c.f === 2 ? TAU : 2.2, rip: 12 }); s.ring(x + 40, y, 90, { at: 0.27, d: 0.5, rot: c.th + PI / 2, flat: 0.34, ch: A }); s.debris(x + 24, y, { at: 0.27, n: 14, a: c.th - 0.3, v: 460, ch: MD, size: 12 }); s.smoke(x + 30, y, 70, { at: 0.36, d: 0.9, e: 0.3 }); }),
      skill(0.5, (s, c) => { // 猛虎の構え: 虎の爪が、重なりながら深くなる
        const { gx: x, gy: y } = c; s.ring(x, y + 36, 130, { d: 0.6, flat: 0.4, ch: A, rip: 4 }); each(4, i => { const last = i === 3, a = [i % 2 ? -0.75 : 0.75, 0.5 - i * 0.33, i % 2 ? 0.25 : 1.05][c.f]; claws(s, x - 40 + i * 22, y + (i % 2 ? 14 : -14), last ? 360 : 200, a, last ? 36 : 25, { at: 0.04 + i * 0.15, w: last ? 20 : 11, ch: i % 2 ? A : M, n: last ? 4 : 3 }); s.sparks(x + i * 14, y, { at: 0.08 + i * 0.15, n: 7, a, spread: 1 }); });
        s.flash(x + 20, y, 96, { at: 0.5 }); s.ring(x + 20, y, 185, { at: 0.51, d: 0.6, flat: 0.55, rip: 10 }); s.debris(x, y, { at: 0.52, n: 12, v: 380, ch: MD, size: 11 }); }),
      skill(0.58, (s, c) => { // 震地砕岩撃: 拳で二度、大地を打つ
        const { gx: x, gy: y } = c; each(2, i => { const X = x + (i ? 24 : [-96, -70, -110][c.f]), at = 0.1 + i * 0.32, R = i ? 150 : 92; s.drop('fist', X, y + 36, i ? 88 : 58, { at, lean: -0.12, stay: 0.55, far: 380, e: 1.1 }); crack(s, X, y + 40, R, at + 0.14); s.ring(X, y + 40, R * 1.45, { at: at + 0.15, d: 0.7, flat: 0.4, rip: i ? 14 : 7 }); s.spikes(X, y + 36, R * 1.25, { at: at + 0.15, a: -PI / 2 + 0.2, spread: 2.6, n: i ? 9 : 5, w: i ? 13 : 9, ch: i ? A : M }); s.debris(X, y + 34, { at: at + 0.15, n: i ? 18 : 8, v: i ? 540 : 340, size: i ? 16 : 11, ch: MD, area: 40 }); });
        each(c.f === 2 ? 6 : 4, i => s.tumble('rock', x + (i - 1.5) * 70, y + 10, 26, { at: 0.58 + i * 0.03, n: 1, size: 20, d: 0.95, fall: 120 })); s.smoke(x + 20, y + 20, 100, { at: 0.64, d: 1, e: 0.32, n: 3 }); }),
    ],
    wide(s, c, b, h) { // 巨大な爪あとが四本、紙を端まで裂く
      const a = [0.42, -0.36, 0.16][c.f]; claws(s, c.gx, c.gy, b.w * 1.9, a, b.S * 0.16, { at: h, w: 15, n: 4, d: 1.05, sp: 26 }); each(4, (i, v) => s.put('streak', c.gx - sin(a) * v * b.S * 0.48, c.gy + cos(a) * v * b.S * 0.48, b.w * min(1, s.t * 2.2), 1.1, a, MW, {}, s.t < h ? 0.7 : 0));
      each(12, i => { const q = (i + 0.5) / 12; s.debris(...on(b, q, 0.94 - 0.5 * ((i * 0.618) % 1)), { at: h + q * 0.2, n: 4, v: 330, a: -1, spread: 1, size: 15, area: 30, d: 1, ch: i % 4 === 1 ? A : MD }); }); s.sigil(c.gx, c.gy, b.S * 0.5, { n: 10, style: 5, spin: 0.15, d: 1.5 }); s.edge(b, 140, { at: h * 0.7, ch: MD, e: 0.5 }); s.dust(b, { at: h, d: 1.2, ch: A }); s.wave(c.gx, c.gy, b.w, 16, { at: h }); } },

  chongyue: { pal: ['#a83c10', '#ea7430', '#ffe0b4', '#20242e', '#5c6472', '#dfe4ec', '#121014'],
    trail: (s, i) => { s.dot(M, 1, mix([D, 0.7])); if (i % 6 === 0) s.leaf('brush', 15, 10, MD); if (i % 4 === 1) s.spark(150, 0.8, 60); },
    cast: [
      (s, c) => { s.ring(...side(c, 0.55, 0), 44, { d: 0.4, rot: c.th + PI / 2, flat: 0.36 }); s.fly('fist', c.x, c.y, c.gx, c.gy, 32, { d: 0.1, stay: 0.22 }); s.ring(c.gx + 10, c.gy, 86, { at: 0.1, d: 0.5, rot: c.th + PI / 2, flat: [0.4, 0.7, 1][c.f], rip: 6 }); s.stroke(c.gx + 10, c.gy, 150, 22, c.th + [0, 0.5, -0.5][c.f], { at: 0.08, d: 0.75, ch: MD }); },
      skill(0.44, (s, c) => { // 満盈: 溜めた三拍。拍ごとに拳が重くなる
        each(3, i => { const last = i === 2, at = 0.04 + i * 0.17, g = last ? [c.gx + 20, c.gy] : c.f === 1 ? goal(c, 70, lap(i, 3), 40) : side(c, 0.5 + i * 0.25, c.f ? (i ? 50 : -50) : 0); s.shot(c.x, c.y, ...g, { at, d: 0.07, size: 12 + i * 4, tail: 1 }); s.glyph('fist', g[0] - 6, g[1], 30 + i * 14, { at: at + 0.05, d: 0.55, rot: c.th - PI / 2, echo: 1 }); s.ring(g[0] + 16, g[1], 80 + i * 44, { at: at + 0.06, d: 0.55, rot: c.th + PI / 2, flat: 0.4, rip: 4 + i * 4 }); s.flash(...g, 36 + i * 30, { at: at + 0.06 }); if (last) { s.spikes(...g, 170, { at: 0.44, a: c.th, spread: 1.8, n: 8, w: 12 }); s.debris(...g, { at: 0.44, n: 14, a: c.th, v: 480, ch: MD }); } }); }),
      skill(0.5, (s, c) => { // 払塵: 円を描く一払い。塵が舞い上がり、掌で落とす
        const { gx: x, gy: y } = c, fl = [0.5, 0.75, 0.5][c.f]; s.slash(x, y, 160, { at: 0.02, d: 0.75, a: PI, turn: 0.56, dir: c.f === 2 ? -1 : 1, flat: fl, w: 0.5, ch: MD, sp: 14 }); s.slash(x, y, 178, { at: 0.08, d: 0.7, a: PI, turn: 0.56, dir: c.f === 2 ? 1 : -1, flat: fl, w: 0.2, sp: 10 }); s.debris(x, y + 40, { at: 0.12, n: 20, g: -220, v: 260, spread: 2.4, d: 0.8, size: 9, area: 110, ch: MD }); s.twister(x, y + 60, 96, 170, { at: 0.12, d: 0.75, ch: MD, sub: M, e: 0.7 });
        s.ring(x, y + 40, 210, { at: 0.5, d: 0.7, flat: 0.42, rip: 13 }); s.flash(x, y + 34, 96, { at: 0.5 }); s.spikes(x, y + 34, 185, { at: 0.5, n: 11, flat: 0.55, w: 10 }); s.smoke(x, y + 30, 90, { at: 0.56, d: 0.95, e: 0.3 }); }, [1]),
      skill(0.44, (s, c) => { // 我無: 音の消える間のあと、ただ一打
        const { gx: x, gy: y } = c, q = min(1, s.t / 0.42), r = 150 * (1 - 0.75 * ease(q)) / 0.86; s.gather(x, y, 170, { d: 0.42, n: 18 }); s.put('ring', x, y, r, r, 0, MD, { p0: 0.86, p1: 0.05 }, s.t < 0.43 ? q : 0); s.glyph('splat', x, y, [128, 104, 142][c.f], { at: 0.44, d: 1.15, ch: mix([D, 0.8], [M, 0.35]), back: null, e: 0.9, rot: c.f });
        s.glyph('fist', x + 4, y, 66, { at: 0.42, d: 0.8, rot: c.f === 1 ? 0 : c.th - PI / 2, e: 1.25 }); s.stroke(x, y, 480, 62, c.a + [0, 0.3, -0.25][c.f], { at: 0.44, d: 1.1, ch: MD }); s.spikes(x, y, 215, { at: 0.44, n: 10, w: 14 }); each(3, i => s.ring(x + i * 26, y, 150 + i * 50, { at: 0.45 + i * 0.06, d: 0.7, rot: c.th + PI / 2, flat: 0.42, rip: i ? 0 : 14 })); s.debris(x, y, { at: 0.45, n: 16, v: 520, spread: TAU, ch: MD, size: 12 }); }, [1]),
    ],
    wide(s, c, b, h) { // 大筆の三筆が紙を渡り、拳の輪が端まで抜ける
      each(3, (i, v) => s.stroke(c.gx + v * 40, c.gy + v * b.h * [0.66, 0.5, 0.8][c.f], b.w * (1.15 - 0.2 * abs(v)), b.S * (i === 1 ? 0.125 : 0.075), [-0.08, 0.14, -0.2][c.f] + v * 0.12, { at: h * 0.4 + i * 0.1, d: 1.35, ch: mix([D, 0.62], [M, 0.3]), e: 0.62 })); s.sigil(c.gx, c.gy, b.S * 0.56, { n: 8, style: 8, spin: 0.18, d: 1.65 });
      each(3, i => s.ring(c.gx + i * b.w * 0.14, c.gy, b.S * (0.5 + i * 0.2), { at: h + i * 0.08, d: 0.9, rot: PI / 2, flat: 0.45, w: 0.08 })); s.dust(b, { at: h, d: 1.3 }); s.edge(b, 130, { at: h * 0.5, ch: MD, e: 0.5 }); s.wave(c.gx, c.gy, b.w, 16, { at: h }); } },

  hellagur: { blade: true, pal: ['#2446a0', '#5f8cf0', '#e0ebff', '#9a7a20', '#e8c860', '#fff6d0', '#0c1230'],
    trail: (s, i) => { s.dot(M, 1, A); if (i % 6 === 0) s.leaf('moon', 10, -26, A); if (i % 4 === 1) s.star(6, M, -30); },
    cast: [
      (s, c) => { s.swing(c.path, { w: 14, ext: 46 }); s.crescent(...mid(c.path), 74, c.a + PI / 2, { at: 0.07, d: 0.5, flat: [0.7, 1, 0.45][c.f], ch: A }); s.sparks(...tip(c), { at: 0.08, n: 8, a: c.a, spread: 1.2 }); },
      skill(0.3, (s, c) => { // 新月: 細い月が二つ、音もなく重なる
        const { gx: x, gy: y } = c; each(2, i => { const a = c.a * 0.35 + [i ? -0.4 : 0.4, i ? 0.15 : -0.15, i ? -0.75 : 0.1][c.f]; s.slash(x - 14 + i * 28, y, 158 + i * 12, { at: 0.06 + i * 0.2, d: 0.7, a: PI + a, turn: 0.5, dir: i ? -1 : 1, flat: 0.72, w: 0.15, soft: null, sp: 12, ch: i ? M : A }); if (i) s.crescent(x + 20, y, 150, a + PI / 2, { at: 0.3, d: 0.75, flat: 0.62 }); s.flash(x, y, 40 + i * 44, { at: 0.12 + i * 0.18 }); }); s.ring(x, y, 180, { at: 0.31, d: 0.7, flat: 0.55, rip: 9 }); s.motes(x, y, 130, { at: 0.3, n: 10, d: 1.1, ch: A }); }),
      skill(0.52, (s, c) => { // 弦月: 半月を背に、二の太刀・三の太刀
        const { gx: x, gy: y } = c; s.glyph('moon', x + 10, y - 16, 104, { at: 0, d: 1.45, ch: A, e: 0.95, rot: [0.2, -0.3, 0.7][c.f] }); write(s, c, [165, 195, 140][c.f], { at: 0.1, gap: 0.14, n: 4, w: 14, chs: [M, M, A] }); s.cut(x, y, 400, c.a, { at: 0.52, d: 0.8, w: 22, sp: 16 }); s.ring(x, y, 175, { at: 0.54, d: 0.6, flat: 0.5, rip: 9 }); }),
      skill(0.44, (s, c) => { // 満月: 欠けた月が満ちて、円のまま斬り払う
        const { gx: x, gy: y } = c, q = min(1, s.t / 0.42), fl = [1, 0.62, 1][c.f]; s.disc(x, y, 150, { at: 0, d: 1.45, a: PI, flat: fl, e: 0.6, ch: A }); s.put('ring', x, y, 150 / 0.86, 150 / 0.86 * fl, 0, A, { p0: 0.86, p1: 0.05 }, q * max(0, 1 - max(0, s.t - 0.7) * 1.8)); each(2, i => s.slash(x, y, 172 + i * 20, { at: 0.38 + i * 0.09, d: 0.75, a: PI, turn: 0.55, dir: i ? -1 : 1, flat: fl, w: i ? 0.12 : 0.3, sp: 22, rot: c.f === 2 ? 0.3 : 0 }));
        if (c.f === 2) write(s, c, 170, { at: 0.46, gap: 0.07, n: 3, w: 12 }); s.flash(x, y, 120, { at: 0.44 }); s.ring(x, y, 235, { at: 0.46, d: 0.75, flat: 0.6, rip: 12 }); s.motes(x, y, 170, { at: 0.46, n: 16, up: 50, d: 1.1, ch: A }); }),
    ],
    wide(s, c, b, h) { // 月の満ち欠けの輪。大きな弧が夜を渡る
      s.sigil(c.gx, c.gy, b.S * [0.62, 0.52, 0.68][c.f], { n: [12, 8, 16][c.f], style: 7, spin: 0.3, d: 1.75 }); each(3, i => s.slash(c.gx, c.gy, b.S * (0.5 + i * 0.14), { at: h * 0.7 + i * 0.09, d: 0.9, a: PI + (i - 1) * 0.16, turn: 0.53, dir: i === 1 ? -1 : 1, flat: [0.72, 1, 0.55][c.f], rot: (i - 1) * 0.1, w: 0.045, soft: null, sp: 16, ch: i === 1 ? A : M }));
      s.silk(b, 0.3, b.S * 0.24, { at: h, n: 10, ch: A, rot: -0.05 }); s.dust(b, { at: 0.1, d: 1.6, n: 46 }); s.edge(b, 170, { ch: MD, e: 0.5 }); s.wave(c.gx, c.gy, b.w, 11, { at: h }); } },

  nearl: { blade: true, pal: ['#c88400', '#ffc02a', '#fff6c8', '#d85a14', '#ff9048', '#ffe2c4', '#3c2a10'],
    trail: (s, i) => { s.dot(M, 1, A); if (i % 3 === 0) s.star(8, M, -50); if (i % 8 === 4) s.leaf('sun', 10, -30); },
    cast: [
      (s, c) => { s.swing(c.path, { w: 14, ext: 44 }); s.beam(...side(c, 0.2, 0), ...side(c, 1.15, 0), 9, { at: 0.06, d: 0.35 }); s.spikes(...tip(c), 74, { at: 0.07, n: [5, 7, 4][c.f], w: 6 }); },
      skill(0.36, (s, c) => { // 夜に灯る白焔: 光の槍が三本、順に突き立つ
        each(3, (i, v) => { const last = i === 2, g = last ? [c.gx + 26, c.gy + 24] : c.f === 1 ? [c.gx - 130 + i * 80, c.gy + 34] : side(c, 0.45 + i * 0.3, v * 130); s.drop('spear', ...g, last ? 98 : 60, { at: 0.02 + i * 0.1, lean: [-0.45, -0.1, -0.3][c.f], stay: last ? 0.85 : 0.6, far: 520 }); s.pillar(g[0], g[1], last ? 30 : 16, last ? 210 : 130, { at: 0.15 + i * 0.1, d: 1, e: 0.55 }); }); s.spikes(c.gx + 26, c.gy + 20, 180, { at: 0.36, n: 10, w: 10 }); s.ring(c.gx + 26, c.gy + 26, 185, { at: 0.37, d: 0.7, flat: 0.42, rip: 10 }); }),
      skill(0.3, (s, c) => { // 闇を払う暁光: 地平から光の幕が立ち、前へ払っていく
        const { gx: x, gy: y } = c; s.beam(c.x - 60, y + 46, x + 190, y + 46, 12, { d: 1, ch: A }); each(8, (i, v) => { const X = x + v * 340, at = 0.05 + i * 0.045; s.pillar(X, y + 46 + [0, -abs(v) * 30, abs(v) * 30][c.f], 22, [150 + 70 * cos(v * 3), 120 + 110 * (v + 0.5), 220 - 100 * abs(v)][c.f], { at, d: 1.05, ch: i % 3 === 1 ? A : M, e: 0.8 }); }); s.slash(x, y + 20, 180, { at: 0.24, d: 0.7, a: PI, turn: 0.5, flat: 0.6, w: 0.3, sp: 20 }); s.flash(x, y, 84, { at: 0.3 }); s.ring(x, y + 40, 210, { at: 0.32, d: 0.7, flat: 0.4, rip: 9 }); s.motes(x, y, 160, { at: 0.3, n: 16, up: 120, d: 1.15 }); }),
      skill(0.46, (s, c) => { // 大地を照らす烈陽: 小さな太陽が昇り、光条を放つ
        const { gx: x, gy: y } = c, q = ease(min(1, s.t / 0.44)), Y = y + 50 * (1 - q) - 14; s.gather(x, y, 190, { d: 0.44, n: 26 }); s.glyph('sun', x, Y, 44 + 50 * q, { d: 1.45, spin: 0.7, e: 1.2, echo: 0 }); s.flash(x, y - 14, 130, { at: 0.46 }); s.spikes(x, y - 14, 245, { at: 0.46, n: 16, w: 11, d: 0.55 }); each(2, i => s.ring(x, y - 14, 190 + i * 60, { at: 0.47 + i * 0.1, d: 0.75, flat: [1, 0.5, 1][c.f], rip: i ? 0 : 13, ch: i ? A : M }));
        if (c.f === 1) each(4, i => s.pillar(x + (i - 1.5) * 90, y + 50, 18, 150, { at: 0.46 + i * 0.05, d: 0.95, e: 0.7 })); if (c.f === 2) { s.drop('spear', x, y + 40, 92, { at: 0.31, stay: 0.7, far: 600 }); s.halo(x, y - 90, 48, { at: 0.46, d: 1.1 }); } s.motes(x, y, 190, { at: 0.48, n: 20, up: 90, d: 1.1, ch: MA }); }, [0]),
    ],
    wide(s, c, b, h) { // 太陽の紋が紙を満たし、光が端まで射す
      s.sigil(c.gx, c.gy, b.S * 0.64, { n: [16, 24, 12][c.f], style: 6, spin: 0.16, d: 1.75, e: 1.15 }); s.sigil(c.gx, c.gy, b.S * 0.86, { at: 0.08, n: 12, style: 2, spin: -0.1, ch: A, d: 1.6, e: 0.6 }); s.rays(c.gx, c.gy, b.w * 0.95, { at: h, d: 1.2, e: 1 }); s.silk(b, 0.78, b.S * 0.26, { at: h * 0.6, n: 12, ch: A });
      s.dust(b, { at: 0.1, d: 1.6, n: 46 }); s.edge(b, 160, { at: h * 0.4, e: 0.5 }); each(2, i => s.wave(c.gx, c.gy, b.w, 13, { at: h + i * 0.18 })); } },

  mlynar: { blade: true, pal: ['#a07608', '#e8b830', '#fff2b8', '#46586c', '#8ea4ba', '#e6eff8', '#201c14'],
    trail: (s, i) => { s.dot(M, 1, A); if (i % 2 === 0) s.spark(170, 1, 40); if (i % 6 === 3) s.star(7, M, 0); },
    cast: [
      (s, c) => { s.swing(c.path, { w: 12, ext: 52 }); s.put('streak', ...mid(c.path), 130 * min(1, s.t * 8), 1.4, c.a, MW, {}, s.t < 0.5 ? 1 - s.t * 2 : 0); s.spikes(...tip(c), 60, { at: 0.08, a: c.a, spread: [0.8, 1.6, 0.4][c.f], n: 4, w: 6 }); },
      skill(0.4, (s, c) => { // 秘めたる怒り: 静かに抜き、一太刀。遅れて光が裂ける
        const { gx: x, gy: y } = c, a = c.a + [0, -0.3, 0.3][c.f]; s.put('streak', x, y, 240 * min(1, s.t * 6), 1.6, a, MW, {}, s.t < 0.42 ? 1 : 0); s.glyph('blade', x - 30, y - 8, 118, { d: 0.62, rot: a - PI / 2, e: 1.1, echo: 0 }); s.flash(x + cos(a) * 80, y + sin(a) * 80, 34, { at: 0.22 }); s.cut(x, y, 500, a, { at: 0.4, d: 0.85, w: 28, sp: 20 }); each(5, (i, v) => s.cut(x + v * 260, y + (i % 2 ? 1 : -1) * 16, 120, a - 0.9, { at: 0.44 + i * 0.03, d: 0.6, w: 8, sp: 3 })); s.ring(x, y, 180, { at: 0.42, d: 0.6, flat: 0.5, rip: 10 }); s.sparks(x, y, { at: 0.42, n: 24, a, spread: 1.2, v: 620, g: 60 }); }),
      skill(0.44, (s, c) => { // 癒えぬ悲しみ: 重い二の太刀。残った光が消えずに揺れる
        const { gx: x, gy: y } = c; each(2, i => { const at = 0.06 + i * 0.36, a = [[0.7, -0.5], [-0.55, 0.45], [0.1, -0.12]][c.f][i]; s.slash(x - 30, y, 170 + i * 26, { at, d: 0.8, a: PI + a, turn: 0.52, dir: i ? -1 : 1, flat: 0.62, w: 0.4, sp: 20 }); s.crescent(x + 10, y, 165 + i * 18, a + PI / 2, { at: at + 0.04, d: 0.8, flat: 0.7 }); s.flash(x + 20, y, 60 + i * 40, { at: at + 0.04 }); s.ring(x, y, 150 + i * 60, { at: at + 0.05, d: 0.6, flat: 0.5, rip: 6 + i * 5 }); }); s.motes(x, y, 140, { at: 0.2, n: 16, up: 30, d: 1.3 }); }),
      skill(0.6, (s, c) => { // 輝かざる栄光: 幾筋もの剣光が扇に開き、前を薙ぐ
        const { gx: x, gy: y } = c, o = side(c, 0.05, 0); each(9, (i, v) => { const a = c.th + v * [1.5, 0.9, 2][c.f], at = 0.06 + (c.f === 1 ? abs(v) * 0.5 : i * 0.05), L = 330 - 90 * abs(v); s.cut(o[0] + cos(a) * L * 0.55, o[1] + sin(a) * L * 0.55, L, a, { at, d: 0.9, w: 11, sp: 4, ch: i % 4 === 2 ? A : M }); s.flash(o[0] + cos(a) * L, o[1] + sin(a) * L, 26, { at: at + 0.05 }); });
        s.slash(...side(c, 0.45, 0), 215, { at: 0.56, d: 0.75, a: PI + 0.25, turn: 0.46, flat: 0.8, w: 0.42, sp: 28 }); s.flash(x, y, 120, { at: 0.6 }); s.spikes(x, y, 210, { at: 0.6, a: c.th, spread: 1.9, n: 9, w: 12 }); s.ring(x, y, 220, { at: 0.62, d: 0.65, flat: 0.55, rip: 12 }); }),
    ],
    wide(s, c, b, h) { // 金の剣光が、上から順に紙を横切っていく
      s.sigil(c.gx, c.gy, b.S * 0.58, { n: 12, style: 6, spin: 0.08, d: 1.7, e: 0.8 }); each(11, (i, v) => { const y = b.y + b.h * (0.05 + i * 0.09), a = [0, v * 0.5, -0.14][c.f]; s.cut(b.x + b.w * (0.4 + (i * 0.381) % 0.25), c.f === 1 ? c.gy + v * b.h * 0.8 : y, b.w * (0.9 + (i * 0.618) % 0.6), a, { at: h * 0.35 + (c.f === 1 ? abs(v) : i / 11) * 0.42, d: 0.95, w: i % 3 === 1 ? 8 : 4.5, sp: 7, ch: i % 4 === 3 ? A : M }); });
      s.rays(c.gx, c.gy, b.w * 0.8, { at: h, e: 0.7 }); s.dust(b, { at: h * 0.6, d: 1.4, n: 40 }); s.edge(b, 140, { at: 0.1, ch: MD, e: 0.45 }); s.wave(c.gx, c.gy, b.w, 13, { at: h }); } },

  irene: { blade: true, pal: ['#1f64a8', '#54a0e4', '#dcefff', '#c08410', '#ffc640', '#fff2bc', '#101e32'],
    trail: (s, i) => { s.dot(M, 1, A); if (i % 4 === 0) s.leaf('feather', 11, 36); if (i % 4 === 2) s.star(7, A, -40); },
    cast: [
      (s, c) => { const g = c.f === 2 ? [c.gx, c.gy] : tip(c); s.swing(c.path, { w: 9, ext: 46 }); if (c.f === 2) s.shot(c.x, c.y, ...g, { at: 0.1, d: 0.09, size: 8, ch: A }); else s.cut(...side(c, 0.7, 0), 150, c.th + [0.1, -0.1][c.f], { at: 0.1, w: 7, sp: 5 }); s.flash(...g, 30, { at: c.f === 2 ? 0.19 : 0.06, ch: A }); },
      skill(0.38, (s, c) => { // 舞風: 斬り上げて浮かせ、風の中でもう一太刀
        const { gx: x, gy: y } = c; s.slash(x - 30, y + 10, 150, { at: 0.02, d: 0.55, a: PI * 0.75, turn: 0.45, dir: 1, flat: 1, w: 0.26, sp: 12 }); s.twister(x, y + 60, [88, 70, 110][c.f], 190, { at: 0.06, d: 0.95, e: 0.8 }); s.tumble('feather', x, y, 130, { at: 0.1, n: 10, size: 18, d: 1.3, fall: -90, swirl: 2.4 }); write(s, c, [150, 175, 130][c.f], { at: 0.34, gap: 0.08, n: 3, w: 12, chs: [M, A] }); s.ring(x, y, 170, { at: 0.4, d: 0.65, flat: 0.5, rip: 8 }); }),
      skill(0.24, (s, c) => { // 裂潮: 細剣の突きが、潮を左右に割る
        const g = side(c, 1.1, 0); s.cut(...side(c, 0.75, 0), 460, c.th, { at: 0.2, d: 0.85, w: 20, sp: 18 }); s.fly('sword', c.x, c.y, ...g, 60, { at: 0.08, d: 0.14, stay: 0.3 }); each(6, i => { const m = i % 2 ? 1 : -1, k = 0.25 + Math.floor(i / 2) * 0.36, p = side(c, k, m * (30 + 34 * out(min(1, max(0, s.t - 0.2) * 3)))); s.crescent(...p, [66, 80, 54][c.f] + i * 5, c.th + m * 0.9 + PI / 2, { at: 0.2 + k * 0.1, d: 0.75, flat: 0.62 }); }); splash(s, ...g, 86, 0.25, 26); s.spikes(...g, 130, { at: 0.24, a: c.th, spread: 1.2, n: 5, ch: A }); }),
      skill(0.7, (s, c) => { // 判決: 灯りが掲げられ、照らされたものへ砲火が降る
        const { gx: x, gy: y } = c, L = [x - [0, 90, 0][c.f], y - [70, 60, 90][c.f]]; s.glyph('lantern', ...L, 66, { at: 0, d: 1.5, ch: A, e: 1.15 }); s.halo(L[0], L[1] + 4, 62, { at: 0.08, d: 1.35, ch: A, e: 0.7 }); s.slash(x, y + 20, 175, { at: 0.06, d: 0.6, a: PI, turn: 0.54, flat: 0.5, w: 0.24, sp: 14 }); each(10, i => { const last = i === 9, a = lap(i, 9), g = last ? [x + 14, y + 26] : [x + cos(a) * [96, 110, 70][c.f], y + 30 + sin(a) * 56], at = 0.18 + i * 0.05; s.shot(L[0], L[1] + 10, ...g, { at, d: 0.07, size: last ? 13 : 7, tail: 1, ch: A }); s.flash(...g, last ? 90 : 28, { at: at + 0.06, ch: A }); if (!last) s.ring(...g, 34, { at: at + 0.06, d: 0.35, flat: 0.45 }); });
        s.spikes(x + 14, y + 26, 180, { at: 0.7, n: 9, ch: A, w: 11 }); s.ring(x + 10, y + 28, 205, { at: 0.7, d: 0.65, flat: 0.45, rip: 11 }); s.tumble('feather', x, y, 170, { at: 0.44, n: 7, size: 17, d: 1.2, burst: 0.5 }); }, [2]),
    ],
    wide(s, c, b, h) { // 灯台の光が紙を照らし、砲火の線が交差する
      const [x, y] = on(b, [0.12, 0.5, 0.2][c.f], [0.1, 0.06, 0.88][c.f]); s.rays(x, y, b.S * 1.7, { at: 0.02, d: 1.65, hole: 0.03, e: 1.1, ch: A }); s.glyph('lantern', x, y, 74, { d: 1.6, ch: A, e: 1.2 }); s.sigil(c.gx, c.gy, b.S * 0.56, { n: [8, 6, 10][c.f], style: 0, d: 1.65 }); s.sigil(x, y, b.S * 0.22, { at: 0.06, n: 12, style: 6, ch: A, spin: 0.4 });
      each(16, i => { const q = i / 16, Y = 0.06 + (i * 0.618) % 0.88; s.shot(...on(b, -0.05, Y), ...on(b, 1.08, Y + (i % 2 ? 0.16 : -0.16)), { at: h * 0.7 + q * 0.4, d: 0.26, size: 5, tail: 0.35, ch: i % 3 ? M : A }); }); s.drift('feather', b, { at: h * 0.5, d: 1.4, n: 20, size: 26 }); s.edge(b, 160, { ch: MD, e: 0.45 }); s.wave(c.gx, c.gy, b.w, 11, { at: h }); } },

  // ---------- 重装 ----------
  nian: { pal: ['#b82408', '#ff5c20', '#ffdc88', '#946a08', '#dcae3a', '#fff2b4', '#280e06'],
    trail: (s, i) => { s.dot(M, 1, A); if (i % 2 === 0) s.spark(230, 0.9, 500); if (i % 7 === 3) s.leaf('coin', 9, 40, A); if (i % 5 === 0) s.fire(10); },
    cast: [
      (s, c) => { s.glyph('shield', c.gx, c.gy, 46, { d: 0.75, ch: A, rot: [0, 0.35, -0.35][c.f] }); s.flash(c.gx, c.gy, 44, { at: 0.05 }); s.sparks(c.gx, c.gy, { at: 0.06, n: 20, v: 460, g: 700 }); s.ring(c.gx, c.gy, 78, { at: 0.06, d: 0.5, rip: 5 }); },
      skill(0.5, (s, c) => { // 錫灼: 槌を三度打つと、赤く焼けた剣が打ち上がる
        const { gx: x, gy: y } = c; each(3, i => { const at = i * 0.16, X = x - 34 + i * 26; s.drop('hammer', X, y + 34, 40 + i * 7, { at, lean: -0.4, stay: 0.14, far: 170, e: 1.1, ch: A }); s.sparks(X, y + 30, { at: at + 0.15, n: 18, v: 520, a: -1.2, spread: 2, g: 900 }); s.flash(X, y + 30, 40 + i * 14, { at: at + 0.14 }); }); s.glyph('sword', x + 8, y - 26 - 24 * out(min(1, max(0, s.t - 0.46) * 4)), [98, 84, 98][c.f], { at: 0.46, d: 1.1, rot: PI + [0.12, 0, 0.5][c.f], e: 1.2 }); if (c.f === 1) for (const m of [-1, 1]) s.glyph('sword', x + m * 74, y - 14, 60, { at: 0.52, d: 1, rot: PI + m * 0.4, ch: A }); s.flames(x, y + 48, 150, 110, { at: 0.48, d: 0.95, n: 4, ember: 10 }); s.ring(x, y + 40, 180, { at: 0.5, d: 0.7, flat: 0.4, rip: 10 }); }, [1]),
      skill(0.14, (s, c) => { // 銅印: 焼けた銅の盾。触れた力をはね返す
        const { gx: x, gy: y } = c, fl = c.f === 1 ? 0.6 : 1; s.glyph('shield', x, y - 4, 88, { d: 1.35, ch: A, e: 1.15 }); each(8, i => { const a = i / 8 * TAU; s.glyph('coin', x + cos(a) * 128, y + sin(a) * 128 * fl, 20, { at: 0.04 + rise(a) * 0.14, d: 1.15, ch: A, echo: 0, flat: 0.35 + 0.65 * abs(cos(s.t * 5 + i)) }); }); s.spikes(x, y, 190, { at: 0.14, n: 12, w: 8 }); each(2, i => s.ring(x, y, 150 + i * 60, { at: 0.14 + i * 0.16, d: 0.65, flat: fl, rip: i ? 0 : 9 })); if (c.f === 2) each(4, i => s.shot(x, y, x + cos(i * 0.5 - 0.75) * 230, y + sin(i * 0.5 - 0.75) * 230, { at: 0.3 + i * 0.05, d: 0.16, size: 10 })); s.flames(x, y + 70, 170, 70, { at: 0.12, d: 1, n: 4 }); }, [0, 1]),
      skill(0.36, (s, c) => { // 鉄御: 鉄の壁が次々に立ち、一列の城になる
        const { gx: x, gy: y } = c; each(5, (i, v) => { const X = x + v * 330, Y = y + [0, abs(v) * 60, v * -60][c.f]; s.drop('slab', X, Y + 46, 74 - 28 * abs(v), { at: 0.02 + i * 0.08, stay: 0.85, far: 420, ch: i % 2 ? A : M, e: 1.05 }); }); s.glyph('shield', x, y - 34, 56, { at: 0.38, d: 1, ch: A, e: 1.2 }); s.ring(x, y + 46, 260, { at: 0.38, d: 0.8, flat: 0.34, rip: 12 }); s.flash(x, y + 20, 90, { at: 0.38 }); s.sparks(x, y + 40, { at: 0.38, n: 30, v: 560, a: -PI / 2, spread: 2.6, g: 800 }); s.smoke(x, y + 40, 110, { at: 0.46, d: 0.95, e: 0.28, n: 3 }); }),
    ],
    wide(s, c, b, h) { // 溶けた鉄が筋になって流れ、銭と火の粉が降る
      each(3, (i, v) => s.silk(b, 0.5 + v * [0.64, 0.4, 0.8][c.f], b.S * 0.22, { at: i * 0.1, d: 1.6, n: 9, ch: i === 1 ? A : M, rot: [0.05, -0.12, 0.12][c.f], e: 1.2 })); s.sigil(c.gx, c.gy, b.S * 0.58, { n: 8, style: 8, spin: 0.2, ch: A, d: 1.7 }); each(8, i => s.sparks(...on(b, (i + 0.5) / 8, 0.02), { at: h * 0.6 + i * 0.04, n: 10, a: 1.2, spread: 0.8, v: 700, g: 700, d: 1.1 }));
      s.drift('coin', b, { at: h * 0.5, d: 1.45, n: 18, size: 17, fall: 150, ch: A }); s.rays(c.gx, c.gy, b.w * 0.75, { at: h, e: 0.6 }); s.edge(b, 150, { at: 0.1, e: 0.5 }); s.wave(c.gx, c.gy, b.w, 14, { at: h }); } },

  mudrock: { pal: ['#6e4a2a', '#b88a5a', '#f6e4c0', '#1f7a62', '#4cc09c', '#d4fff0', '#241a12'],
    trail: (s, i) => { s.dot(M, 1, A); if (i % 2 === 0) s.chip(9, 50); if (i % 6 === 1) s.leaf('rock', 9, 60); if (i % 7 === 3) s.star(6, A, -40); },
    cast: [
      (s, c) => { s.fly('rock', c.x, c.y, c.gx, c.gy, 28, { d: 0.18, spin: 12, bend: [-0.4, 0.3, 0][c.f], stay: 0.12 }); s.debris(c.gx, c.gy, { at: 0.18, n: 14, v: 360, spread: TAU, size: 12 }); s.ring(c.gx, c.gy, 76, { at: 0.18, d: 0.5, flat: 0.5, rip: 6 }); s.flash(c.gx, c.gy, 34, { at: 0.18 }); },
      skill(0.36, (s, c) => { // 防御力強化γ: 岩が浮かんで集まり、盾の形に組み上がる
        const { gx: x, gy: y } = c, q = ease(min(1, s.t / 0.36)); each(9, i => { const a = i / 9 * TAU, r = (150 - 64 * q) * (c.f === 1 && i % 2 ? 1.25 : 1); s.glyph('rock', x + cos(a) * r, y + sin(a) * r * [0.62, 0.8, 1][c.f], 24 + (i * 7) % 16, { at: i * 0.012, d: 1.4, rot: i + s.t, echo: 0 }); }); s.glyph('shield', x, y, 60, { at: 0.34, d: 1.05, ch: A, e: 1.1 }); s.ring(x, y, 150, { at: 0.36, d: 0.65, flat: 0.6, rip: 9, ch: A }); s.flash(x, y, 74, { at: 0.36, ch: A }); s.motes(x, y, 110, { at: 0.36, n: 12, up: 80, d: 1, ch: A }); }, [0, 1, 2]),
      skill(0.3, (s, c) => { // 岩崩し: 大槌の一撃で、岩の柱が前へ突き出す
        const y = c.gy + 42; s.drop('hammer', c.gx - 60, y, 86, { at: 0.12, lean: -0.3, stay: 0.4, far: 460, e: 1.1 }); crack(s, c.gx - 20, y, 140, 0.27); each(6, (i, v) => { const X = c.gx - 40 + i * 36, o = c.f === 1 ? v * 80 : c.f === 2 ? (i % 2 ? -20 : 20) : 0; s.grow(X, y + o * 0.6, 34 + i * 6, 0.22 + v * 0.3, { at: 0.3 + i * 0.035, d: 1.1, art: 'crystal' }); s.debris(X, y + o * 0.6, { at: 0.3 + i * 0.035, n: 5, v: 380, size: 12 }); }); s.ring(c.gx, y, 220, { at: 0.3, d: 0.7, flat: 0.38, rip: 14 }); s.spikes(c.gx - 20, y, 170, { at: 0.3, a: -PI / 2 + 0.3, spread: 2.2, n: 7, w: 12 }); s.smoke(c.gx, y - 20, 100, { at: 0.38, d: 1, e: 0.32, n: 3 }); }),
      skill(0.62, (s, c) => { // 悪土の血脈: 大地の脈が光り、眠りから覚めて全方位へ噴き上がる
        const { gx: x } = c, y = c.gy + 36; s.rune(x, y, 145, { d: 1.55, flat: 0.44, ch: A, e: 0.9, art: c.f === 1 ? 'rune' : 'crack', dir: c.f === 1 ? 1 : 0 }); each(5, i => { const a = lap(i, 5); s.vine(x, y, x + cos(a) * 165, y + sin(a) * 78, { at: 0.06, d: 1.3, bend: 0.1, turns: 1, w: 5, n: 0, ch: A }); }); s.gather(x, y, 170, { at: 0.1, d: 0.5, n: 20, ch: A }); each(9, i => { const a = i / 9 * TAU, r = c.f === 2 ? 70 + (i % 2) * 60 : 118; s.grow(x + cos(a) * r, y + sin(a) * r * 0.45, 48 + (i * 11) % 26, cos(a) * 0.45, { at: 0.56 + rise(a) * 0.08, d: 1, art: 'crystal' }); });
        s.glyph('rock', x, y - 60 * out(min(1, max(0, s.t - 0.6) * 3)), 52, { at: 0.6, d: 0.95, rot: s.t, e: 1.1 }); s.flash(x, y, 120, { at: 0.62 }); s.ring(x, y, 240, { at: 0.63, d: 0.75, flat: 0.42, rip: 15 }); s.debris(x, y, { at: 0.63, n: 24, v: 560, size: 16, area: 90 }); }, [0, 2]),
    ],
    wide(s, c, b, h) { // 紙の下から岩の峰が順にせり上がり、光る地脈が走る
      each(9, i => { const q = (i + 0.5) / 9, H = b.S * (0.1 + 0.08 * ((i * 0.618) % 1) + [0.05 * sin(q * PI), 0.08 * q, 0.06 * (1 - abs(2 * q - 1))][c.f]); s.grow(...on(b, q, 1.0), H, (q - 0.5) * 0.3 + 0.08, { at: h * 0.4 + q * 0.35, d: 1.25, art: 'crystal' }); s.debris(...on(b, q, 0.96), { at: h * 0.5 + q * 0.35, n: 5, v: 520, size: 14, a: -1.2, spread: 1.1 }); });
      each(3, (i, v) => s.vine(...on(b, -0.04, 0.5 + v * 0.7), ...on(b, 1.04, 0.46 + v * 0.56), { at: i * 0.08, d: 1.6, bend: 0.05, turns: 3, w: 4, n: 0, ch: A })); s.sigil(c.gx, c.gy, b.S * 0.56, { n: 9, style: 5, spin: 0.1, ch: A, d: 1.7 }); s.edge(b, 150, { at: h * 0.5, ch: MD, e: 0.5 }); s.dust(b, { at: h, d: 1.2, ch: A }); s.wave(c.gx, c.gy, b.w, 17, { at: h }); } },

  shu: { pal: ['#4c7a10', '#8fc438', '#f0ffc4', '#b8860a', '#f2c83e', '#fff6c2', '#1e2c0e'],
    trail: (s, i) => { s.dot(M, 1, A); if (i % 3 === 0) s.leaf('leaf', 10, -20); if (i % 4 === 1) s.star(6, A, -50); },
    cast: [
      (s, c) => { each(3, (i, v) => s.grow(c.gx + v * 80, c.gy + 24, 26 - abs(v) * 12, v * 0.8, { at: i * 0.05, d: 0.8, art: c.f === 1 ? 'rice' : 'leaf' })); s.ring(c.gx, c.gy + 24, 78, { at: 0.04, d: 0.6, flat: 0.4, rip: 4, ch: c.f === 2 ? A : M }); s.motes(c.gx, c.gy, 50, { n: 9, up: 70, d: 0.9, ch: A }); },
      skill(0.2, (s, c) => { // 化被草木: 触れた所から草が芽吹き、輪になって広がる
        const { gx: x, gy: y } = c; each(2, j => each(8 + j * 4, i => { const a = i / (8 + j * 4) * TAU + j * 0.3, r = [64, 118][j]; s.grow(x + cos(a) * r, y + 30 + sin(a) * r * [0.45, 0.45, 0.7][c.f], 17 + (i * 5) % 12, cos(a) * 0.7, { at: 0.06 + j * 0.16 + rise(a) * 0.08, d: 1.2, art: c.f === 1 && i % 3 === 0 ? 'petal' : 'leaf', ch: i % 4 === 3 ? A : M }); })); s.ring(x, y + 30, 165, { at: 0.18, d: 0.85, flat: 0.45, rip: 7 }); s.glyph('cross', x, y - 44, 26, { at: 0.2, d: 1.05, ch: A, e: 1.1 }); s.pillar(x, y + 30, 32, 180, { at: 0.16, d: 1.1, e: 0.45 }); s.motes(x, y, 120, { at: 0.2, n: 18, up: 110, d: 1.3, ch: A }); }, [0, 1, 2]),
      skill(0.44, (s, c) => { // 嘉禾満作: 稲穂が一列ずつ伸び、金色に実る
        const { gx: x, gy: y } = c; each(3, j => each(6, (i, v) => s.grow(x + v * [330, 280, 230][c.f] + (j % 2) * 24, y + 14 + j * 26, 38 + j * 9 - 8 * abs(v), 0.1 + v * 0.16 + 0.1 * sin(s.t * 4 + i), { at: 0.04 + j * 0.1 + (v + 0.5) * 0.24, d: 1.25, art: 'rice', ch: s.t > 0.4 ? A : M }))); s.ring(x, y + 40, 220, { at: 0.44, d: 0.8, flat: 0.36, ch: A, rip: 8 }); s.flash(x, y + 10, 80, { at: 0.44, ch: A }); s.motes(x, y, 170, { at: 0.42, n: 22, up: 120, d: 1.15, ch: A, flat: 0.6 }); if (c.f === 2) s.glyph('sun', x + 60, y - 84, 38, { at: 0.36, d: 1.1, ch: A, spin: 0.6 }); }, [1]),
      skill(0.4, (s, c) => { // 離離枯栄: 円い田に風が渡り、枯れてはまた芽吹く
        const { gx: x, gy: y } = c, fl = [0.5, 0.8, 0.5][c.f]; s.disc(x, y + 24, 160, { d: 1.4, a: PI, flat: fl, e: 0.4, ch: A }); each(14, i => { const a = i / 14 * TAU; s.grow(x + cos(a) * 138, y + 24 + sin(a) * 138 * fl, 34 + (i * 7) % 12, cos(a) * 0.5, { at: rise(a) * 0.3, d: 1.3, art: i % 2 ? 'rice' : 'leaf', ch: s.t > 0.62 && i % 2 ? A : M }); }); s.slash(x, y + 24, 186, { at: 0.34, d: 0.8, a: PI, turn: 0.55, flat: fl, w: 0.12, soft: null, ch: A, sp: 18, dir: c.f === 2 ? -1 : 1 }); s.ring(x, y + 24, 225, { at: 0.4, d: 0.8, flat: fl, rip: 9 }); s.pillar(x, y + 30, 46, 230, { at: 0.36, d: 1.15, e: 0.4, ch: A }); s.tumble('leaf', x, y, 190, { at: 0.4, n: 14, size: 15, d: 1.25, burst: 0.6 }); }, [0, 1]),
    ],
    wide(s, c, b, h) { // 紙の下いっぱいに稲穂の波。風が前へ渡る
      each(2, j => each(11, i => { const q = (i + 0.5 + j * 0.5) / 11, wind = 0.26 * ease(min(1, max(0, s.t - 0.2 - q * 0.5) * 3)) + 0.02 * sin(s.t * 5 - q * 7); s.grow(...on(b, q, 1.02 - j * 0.02), b.S * (0.12 - 0.03 * j + 0.05 * ((i * 0.618 + j * 0.3) % 1) + [0, 0.05 * q, 0.05 * abs(2 * q - 1)][c.f]), 0.16 + wind, { at: q * 0.4 + j * 0.08, d: 1.3, art: 'rice', ch: j ? M : A, e: 0.95 }); })); each(3, (i, v) => s.silk(b, 0.46 + v * 0.56, b.S * 0.24, { at: h * 0.3 + i * 0.1, n: 9, ch: i % 2 ? A : M, rot: v * 0.1 }));
      s.sigil(c.gx, c.gy, b.S * 0.56, { n: [12, 16, 10][c.f], style: 2, spin: 0.14, d: 1.7 }); s.drift('leaf', b, { at: 0.2, d: 1.5, n: 24, size: 14 }); s.dust(b, { at: h, d: 1.3, ch: A }); s.edge(b, 140, { at: 0.1, e: 0.4 }); s.wave(c.gx, c.gy, b.w, 9, { at: h }); } },

  penance: { pal: ['#8a1426', '#d23a52', '#ffc4cc', '#6a5a48', '#b0a088', '#f8f0e0', '#1a1012'],
    trail: (s, i) => { s.dot(M, 1, A); if (i % 2 === 0) s.spike(); if (i % 5 === 0) s.leaf('petal', 9, 40); if (i % 6 === 3) s.chip(8, 30, A); },
    cast: [
      (s, c) => { s.drop('hammer', c.gx, c.gy + 12, 34, { lean: [-0.5, -0.2, -0.8][c.f], stay: 0.35, far: 130, ch: A }); s.ring(c.gx, c.gy + 12, 82, { at: 0.15, d: 0.5, flat: 0.45, rip: 6 }); s.vine(c.gx - 30, c.gy + 20, c.gx + 70, c.gy + 4, { at: 0.15, d: 0.75, w: 4, n: 5 }); },
      skill(0.32, (s, c) => { // 裁決のガベル: 木槌が鳴り、判決の輪が三度ひびく
        const { gx: x } = c, y = c.gy + 36; s.drop('hammer', x, y, [96, 80, 96][c.f], { at: 0.17, lean: [-0.3, -0.3, 0][c.f], stay: 0.6, far: 360, ch: A, e: 1.15 }); if (c.f === 1) s.drop('hammer', x - 100, y, 50, { at: 0.04, lean: -0.3, stay: 0.35, ch: A }); each(3, i => s.ring(x, y, 130 + i * 58, { at: 0.32 + i * 0.13, d: 0.65, flat: 0.42, ch: i % 2 ? A : M, rip: i ? 0 : 12 })); s.spikes(x, y, 190, { at: 0.32, a: -PI / 2 + 0.2, spread: 2.8, n: 10, w: 11 }); s.glyph('scale', x + 4, y - 128, 54, { at: 0.38, d: 1, ch: A, e: 1.05 }); s.debris(x, y, { at: 0.33, n: 12, v: 400, ch: AD }); }),
      skill(0.3, (s, c) => { // 確固たる決意: 天秤を茨が囲み、触れるものを刺す
        const { gx: x, gy: y } = c, fl = [0.7, 1, 0.55][c.f]; s.glyph('scale', x, y - 14, 84, { at: 0.02, d: 1.4, ch: A, e: 1.1, rot: 0.07 * sin(s.t * 7) * max(0, 1 - s.t) }); each(2, j => { const m = j ? 1 : -1, p = i => { const a = PI + m * i / 8 * PI; return [x + cos(a) * 130, y + sin(a) * 130 * fl]; }; each(8, i => s.vine(...p(i), ...p(i + 1), { at: 0.02 + i * 0.03, d: 1.25, bend: 0.12 * m, turns: 0.5, w: 6, n: 2 })); }); s.spikes(x, y, 205, { at: 0.3, n: 16, flat: fl, w: 7 }); s.ring(x, y, 190, { at: 0.31, d: 0.65, flat: fl, rip: 9 }); s.tumble('petal', x, y, 170, { at: 0.32, n: 9, size: 13, d: 1.1, burst: 0.7 }); }, [0, 1]),
      skill(0.52, (s, c) => { // 茨道を拓く: 茨が前へ押し寄せ、道の先で花開く
        const g = side(c, 1.25, 0); each([3, 5, 4][c.f], (i, v) => s.vine(...side(c, -0.05, v * 40), ...side(c, 1.35 - abs(v) * 0.3, v * [190, 260, 60][c.f]), { at: 0.02 + abs(v) * 0.1, d: 1.45, bend: (i % 2 ? 1 : -1) * 0.09, turns: 1.5, w: 10 - 4 * abs(v), n: 10 })); each(5, i => { const p = side(c, 0.4 + i * 0.24, sin(i * 2.2) * 44); s.sparks(...p, { at: 0.1 + i * 0.09, n: 6, a: c.th, spread: 1.6 }); s.tumble('petal', ...p, 34, { at: 0.14 + i * 0.09, n: 2, size: 14, d: 0.95 }); }); hit(s, ...g, 126, { at: 0.52, a: c.th, spread: 2.2, rip: 11 }); s.glyph('shield', c.gx, c.gy, 62, { at: 0.46, d: 1, ch: A, e: 1.05 }); s.tumble('petal', ...g, 160, { at: 0.54, n: 14, size: 15, d: 1.1, burst: 0.8 }); }),
    ],
    wide(s, c, b, h) { // 上と下から茨が伸びて紙を囲み、花びらが散る
      each(2, j => each(2, i => s.vine(...on(b, -0.04, j ? 0.95 - i * 0.07 : 0.05 + i * 0.07), ...on(b, 1.05, [j ? 0.88 : 0.12, j ? 0.7 : 0.06, j ? 0.94 : 0.3][c.f]), { at: i * 0.1 + j * 0.05, d: 1.65, bend: (j ? 1 : -1) * 0.035, turns: 3.5 + i, w: 9 - i * 4, n: 22 }))); s.sigil(c.gx, c.gy, b.S * 0.58, { n: [8, 12, 6][c.f], style: 0, ch: A, d: 1.7, spin: 0.12 }); s.cut(c.gx, c.gy, b.w * 1.8, 0, { at: h, d: 0.9, w: 6, sp: 20 });
      s.drift('petal', b, { at: h, d: 1.3, n: 30, size: 14 }); s.edge(b, 150, { at: 0.05, ch: MD, e: 0.5 }); each(2, i => s.wave(c.gx, c.gy, b.w, 11, { at: h + i * 0.15 })); } },
};

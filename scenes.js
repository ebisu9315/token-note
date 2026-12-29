// 最初の18人の振り付けと、全員に共通の描き方。部品は parts.js、書くための道具は kit.js、あとから足した人は scenes2.js〜scenes4.js。
// 振り付けはすべて「前 = 右」で書く。大きなものは後ろ（左）へ動かさない。左へ書き進むときは、draw() が全体を左右に裏返す
// 引数 c: x,y = ペンのあった所、gx,gy = 近くの空いた所（狙う先）、th/dist = 狙う先の向きと距離、f = 型（0〜2）
// 書いた線とのつながり: path = いま書いた1画（紙の上の場所のまま）、glyph = 直前の3画を1辺1の枠に収めた形、a = 最後の1画の傾き（いつも前向き）。無いとき（編成画面）は見本を使う
// blade: true の人は、1画ごとにその線をなぞって斬り、技でも直前の字の形に斬る。ほかの人は、線を払った向きへ撃つ
// pal: [ふち, 本体, 芯, 差し色のふち, 差し色, 差し色の芯, 闇]。cast の先頭は通常攻撃で、書き終わりごとに出る。trail は書いた跡に出る
import { stage, trace, M, A, D, W, mix } from './parts.js';

import { PI, TAU, sin, cos, max, min, abs, out, ease, each, MA, MD, MW, skill, hit, near, goal, lap, rise, side, mid, tip, vary, write, on } from './kit.js';
import { FRONT } from './scenes2.js';
import { BACK } from './scenes3.js';
import { MORE } from './scenes4.js';

export const SCENES = {
  amiya: { pal: ['#1b3fd6', '#3f7dff', '#a8dcff', '#5a2bd0', '#9a6bff', '#dccbff', '#0b1030'],
    trail: (s, i) => { s.dot(M, 1, A); if (i % 5 === 0) s.chip(9, -40, mix([D, 1], [A, 0.25])); if (i % 4 === 2) s.star(6, A, -30); },
    cast: [
      (s, c) => { s.shot(c.x, c.y, c.gx, c.gy, { d: 0.28, bend: [0.25, -0.25, 0][c.f], size: 9, core: D }); s.ring(c.gx, c.gy, 62, { at: 0.27, d: 0.45, rip: 4 }); s.flash(c.gx, c.gy, 34, { at: 0.27 }); s.smoke(c.gx, c.gy, 30, { at: 0.3, d: 0.6, e: 0.35 }); },
      skill(0.62, (s, c) => { // 戦術詠唱γ: だんだん速くなる連射。最後の1発が大きい
        each(6, (i, v) => { const last = i === 5, at = 0.52 * out(i / 5) ** 1.4, [x, y] = last ? [c.gx + 20, c.gy] : c.f === 1 ? goal(c, 84, lap(i, 5), 50) : c.f === 2 ? side(c, 0.45 + i * 0.12, v * 190) : goal(c, 54, lap(i, 5), 30); s.shot(c.x, c.y, x, y, { at, d: 0.12, bend: (i % 2 ? 1 : -1) * 0.3, size: last ? 15 : 7, core: D }); if (last) { hit(s, x, y, 96, { at: 0.62 }); s.smoke(x, y, 74, { at: 0.68, d: 0.9, e: 0.4 }); } else { s.flash(x, y, 26, { at: at + 0.12 }); s.ring(x, y, 40, { at: at + 0.12, d: 0.35 }); } }); }),
      skill(0.4, (s, c) => { // ソウルブースト: 5つの魂が、弧を描いて一点に落ちる
        each(5, (i, v) => s.shot(...near(c, 60, c.th + PI + v * [2.6, 4.6, 1.2][c.f]), c.gx, c.gy, { d: 0.4, bend: v * [1.2, 1.7, 0.8][c.f], size: 12, tail: 0.8, core: D, ch: i % 2 ? A : M }));
        hit(s, c.gx, c.gy, 124, { at: 0.4, flat: 0.6 }); s.ring(c.gx, c.gy, 120, { at: 0.46, d: 0.7, flat: 0.6, ch: D, e: 0.6 }); s.motes(c.gx, c.gy, 120, { at: 0.42, n: 14, up: 90, d: 1.1, ch: MA }); }),
      skill(0.24, (s, c) => { // キメラ: 黒い冠と、放射状の稲妻
        const { gx: x, gy: y } = c; s.vortex(x, y, 170, { d: 1.3, flat: [0.55, 0.7, 1][c.f], ch: MD, e: 0.7 }); hit(s, x, y, 130, { at: 0.24, flat: 0.55, rip: 8 });
        each(6, i => { const a = i / 6 * TAU + 0.4 + c.f; s.bolt(x, y, x + cos(a) * 190, y + sin(a) * 118, { at: 0.24 + (i % 3) * 0.05, d: 0.42, w: 40, ch: i % 2 ? M : A }); });
        s.glyph('crown', x, y - 40 - 46 * out(min(1, max(0, s.t - 0.24) * 3)), 50, { at: 0.24, d: 1.3, ch: MD, e: 1 }); s.debris(x, y, { at: 0.26, n: 14, v: 380, spread: TAU, size: 13, ch: mix([D, 1.2], [M, 0.4]) }); s.smoke(x, y, 96, { at: 0.34, d: 1.1, e: 0.4 }); }, [1]),
    ] },
  texas: { blade: true, pal: ['#c2410c', '#ff8a1f', '#ffd98a', '#1d4f91', '#4f97dd', '#bfe2ff', '#101a2b'],
    trail: (s, i) => { s.dot(M, 1, A); if (i % 2 === 0) s.spark(200, 0.8); if (i % 7 === 0) s.leaf('sword', 10, 20); },
    cast: [
      (s, c) => { s.swing(c.path, { w: 11 }); s.swing([vary(c.path, 0, 1.1, 13), vary(c.path, 0.6, 1.2), vary(c.path, -0.6, 1.2)][c.f], { at: 0.08, w: 8, ch: A }); s.flash(...tip(c), 30, { at: 0.06 }); },
      skill(0.12, (s, c) => { // 突撃指令γ: 一気に駆け抜けて、字の形に斬る
        each(3, i => { const p = side(c, 0.15 + i * 0.28, 0); s.put('frame', ...p, 34, 34, c.th, M, { p0: 3, p1: 0.08 }, max(0, 1 - abs(s.t - i * 0.05 - 0.04) * 7)); });
        s.shot(c.x, c.y, ...side(c, 1.5, 0), { d: 0.13, size: 16, tail: 1 }); each(2, (i, v) => s.flow(...side(c, 0.8, v * [50, 90, 30][c.f]), c.dist * 1.7, 24, { at: 0.02, d: 0.6, rot: c.th, speed: 3 }));
        write(s, c, [170, 200, 145][c.f], { at: 0.12, gap: 0.1, n: 3, chs: [M, A, M] }); s.spikes(c.gx, c.gy, 90, { at: 0.34, a: c.th, spread: 1.3, n: 5 }); }),
      skill(0.62, (s, c) => { // 剣雨: 最後に大剣が中央へ
        each(9, i => { const last = i === 8, r = c.f === 1 ? 112 : 46 + (i * 53) % 90, a = lap(i, 8), [x, y] = last ? [c.gx + 20, c.gy] : c.f === 2 ? side(c, 0.4 + i * 0.11, i % 2 ? 44 : -44) : [c.gx - 20 + cos(a) * r, c.gy + sin(a) * r * 0.6]; s.drop('sword', x, y, last ? 74 : 38 + (i % 3) * 6, { at: last ? 0.48 : i * 0.05, lean: -0.2, stay: last ? 0.8 : 0.5, ch: i % 4 === 3 ? A : M }); });
        s.spikes(c.gx, c.gy, 130, { at: 0.62, n: 8, flat: 0.5 }); s.ring(c.gx, c.gy, 200, { at: 0.63, d: 0.7, flat: 0.5, rip: 7 }); }),
    ] },
  bagpipe: { pal: ['#c22a0a', '#ff6a1f', '#ffd28a', '#2f7a4a', '#5bc07c', '#d0f5c8', '#2b1712'],
    trail: (s, i) => { s.dot(M); if (i % 3 === 0) s.puff(13, mix([D, 0.6], [M, 0.3]), -46); if (i % 3 === 1) s.spark(220, 0.7); if (i % 9 === 4) s.leaf('bullet', 8, 60, A); },
    cast: [
      (s, c) => { s.beam(c.x, c.y, c.gx, c.gy, 15, { d: 0.35 }); s.boom(c.gx, c.gy, 42, { at: 0.08, rip: 4, soot: 0.3 }); s.ring(...side(c, 0.5, 0), 34, { at: 0.03, rot: c.th + PI / 2, flat: [0.35, 0.6, 1][c.f] }); },
      skill(0.44, (s, c) => { // 迅速な突き。最後は深く
        each(5, (i, v) => { const last = i === 4, o = last ? 0 : [v * 60, i % 2 ? 36 : -36, v * 170][c.f], at = i * 0.1 + (last ? 0.04 : 0), g = side(c, last ? 1.2 : 0.95, o); s.beam(...side(c, 0.15, o * 0.4), ...g, last ? 20 : 8, { at, d: last ? 0.5 : 0.26 }); s.flash(...g, last ? 74 : 30, { at: at + 0.02 }); s.sparks(...g, { at: at + 0.02, n: last ? 26 : 7, a: c.th, spread: 1.3, v: last ? 720 : 420 }); if (last) { s.spikes(...g, 120, { at, a: c.th, spread: 1.6, n: 6 }); s.ring(...side(c, 0.8, 0), 70, { at, d: 0.45, rot: c.th + PI / 2, flat: 0.34 }); } }); }),
      skill(0.34, (s, c) => { // ハイパーインパクト: 貫いて、遅れて爆ぜる
        const g = side(c, c.f === 1 ? 0.8 : 1, 0); s.beam(c.x, c.y, ...side(c, 1.15, 0), 16, { d: 0.3 }); s.beam(c.x, c.y, ...g, 34, { at: 0.34, d: 0.5 }); each(3, i => s.ring(...side(c, 0.25 + i * 0.26, 0), 64 - i * 10, { at: 0.35 + i * 0.03, d: 0.45, rot: c.th + PI / 2, flat: [0.32, 0.5, 0.2][c.f] }));
        s.boom(...g, 118, { sub: M, at: 0.36, rip: 11, n: 26 }); s.spikes(...g, 170, { at: 0.36, a: c.th, spread: 1.8, n: 7, w: 12 }); s.smoke(...g, 84, { at: 0.55, d: 1.1, e: 0.4, n: 3 }); }),
      skill(0.5, (s, c) => { each(3, j => each(j === 2 ? 1 : 2, i => { const at = j * 0.2 + i * 0.06, last = j === 2, g = last ? [c.gx, c.gy] : c.f === 1 ? goal(c, 90, lap(j * 2 + i, 5), 40) : c.f === 2 ? side(c, 0.5 + j * 0.22, i ? 60 : -60) : side(c, 0.85, (i ? 1 : -1) * (70 - j * 26)); s.shot(c.x, c.y, ...g, { at, d: 0.1, size: last ? 15 : 9, tail: 0.9 }); s.boom(...g, last ? 98 : 44, { sub: M, at: at + 0.1, rip: last ? 10 : 3, soot: last ? 0.4 : 0.2, n: last ? 22 : 7 }); })); s.sparks(c.x, c.y, { at: 0.4, n: 12, a: -PI / 2, spread: 1.2, v: 300, ch: A }); }),
    ] },
  chen: { blade: true, pal: ['#b3081c', '#f0243a', '#ffb0a8', '#0f5fa8', '#38a5e8', '#c8efff', '#1a0a12'],
    trail: (s, i) => { s.dot(M, 1, i % 12 < 6 ? M : A); if (i % 3 === 0) s.leaf('petal', 7, 40); if (i % 4 === 1) s.spark(180, 0.7); },
    cast: [
      (s, c) => { s.swing(c.path, { w: 13 }); s.swing(vary(c.path, [0.3, -0.3, 0][c.f], 1.35, c.f === 2 ? -12 : 0), { at: 0.13, w: 6, ch: c.f === 2 ? A : M }); s.tumble('petal', ...tip(c), 46, { at: 0.05, d: 0.9, n: 4, size: 9, burst: 0.5 }); },
      skill(0.1, (s, c) => { // 鞘打ち: 重い打撃、そこから三連
        s.shot(c.x, c.y, c.gx, c.gy, { d: 0.1, size: 17, tail: 1 }); hit(s, c.gx, c.gy, 118, { at: 0.1, a: c.th, spread: c.f === 2 ? TAU : 1.7, flat: 0.5, rip: 9 }); s.debris(c.gx, c.gy, { at: 0.11, n: 9, a: c.th, v: 420, ch: MD });
        write(s, c, [150, 175, 130][c.f], { at: 0.36, gap: 0.1, n: 3, w: 12, chs: [M, A, M] }); s.tumble('petal', c.gx, c.gy, 120, { at: 0.42, d: 1.1, n: 7, size: 12, burst: 0.6 }); }),
      skill(0.2, (s, c) => { // 赤霄・抜刀: 静かな一線のあと、一閃
        const g = side(c, 0.85, 0), a = c.a + [0, 0.35, -0.35][c.f]; s.put('streak', ...g, 230 * min(1, s.t * 9), 1.8, a, MW, {}, s.t < 0.24 ? 1 : 0);
        s.cut(...g, 600, a, { at: 0.2, d: 0.85, w: 32, sp: 22 }); s.crescent(...g, 185, a + PI / 2, { at: 0.22, d: 0.6, flat: 0.8 }); s.spikes(...g, 150, { at: 0.2, a, spread: 0.5, n: 3 }); s.ring(...g, 190, { at: 0.24, d: 0.6, flat: 0.45, rip: 9 }); s.tumble('petal', ...g, 180, { at: 0.24, d: 1.35, n: 14, size: 13, burst: 0.75 }); }),
      skill(0.66, (s, c) => { // 赤霄・絶影: 目で追えない連斬から、最後の一太刀
        write(s, c, [170, 145, 200][c.f], { gap: 0.065, at: 0, n: 8, chs: [M, M, A], w: 10, spark: { n: 5 } });
        s.cut(c.gx, c.gy, 540, c.a, { at: 0.66, d: 0.85, w: 36, sp: 26 }); s.flash(c.gx, c.gy, 120, { at: 0.67 }); s.ring(c.gx, c.gy, 230, { at: 0.69, d: 0.7, flat: 0.55, rip: 12 }); s.tumble('petal', c.gx, c.gy, 200, { at: 0.7, d: 1, n: 16, size: 14, burst: 0.8 }); }),
    ] },
  silverash: { blade: true, pal: ['#2a86d6', '#62bdf2', '#d8f4ff', '#5b74b8', '#a5bbe6', '#f0f6ff', '#1c2c48'],
    trail: (s, i) => { s.dot(M, 1, A); if (i % 3 === 0) s.leaf('flake', 8, 34); if (i % 5 === 2) s.star(6, M, 20); },
    cast: [
      (s, c) => { s.swing(c.path, { w: 14, soft: A, ext: 44 }); s.disc(...mid(c.path), 62, { d: 0.6, a: c.a - 2, flat: [0.55, 0.75, 0.4][c.f], rot: c.a * 0.3, e: 0.45 }); s.tumble('flake', ...tip(c), 52, { d: 0.9, n: 4, size: 10 }); },
      skill(0.39, (s, c) => { write(s, c, [165, 195, 140][c.f], { at: 0, gap: 0.13, n: 4, soft: A }); s.tumble('flake', c.gx, c.gy, 140, { at: 0.1, n: 9, size: 13, d: 1.4, burst: 0.5 }); s.mist(c.gx, c.gy + 16, 130, { at: 0.2, d: 1.2, e: 0.25 }); }),
      skill(0.04, (s, c) => { // 雪境生存戦略: 透ける氷の殻。まわりに霜柱が順に立つ
        const { gx: x, gy: y } = c, fl = c.f === 1 ? 0.62 : 1; s.bubble(x, y, 104, { d: 1.6, flat: fl }); s.ring(x, y, 150, { at: 0.02, d: 0.6, flat: 0.5 * fl + 0.1, rip: 7 });
        each(9, i => { const a = i / 9 * TAU + c.f - 1.2; s.grow(x + cos(a) * 112, y + sin(a) * 66 * (0.5 + fl / 2) + 18, 17 + (i * 5) % 14, cos(a) * 0.5, { at: 0.08 + rise(a) * 0.28, d: 1.25 }); }); s.tumble('flake', x, y, 170, { at: 0.04, d: 1.6, n: 13, size: 14, swirl: c.f === 2 ? 2.6 : 1.6, burst: 0.4 }); }, [0, 1, 2]),
      skill(0.42, (s, c) => { // 真銀斬: 透けた氷の円盤が重なる
        each(3, (i, v) => { const last = i === 2, at = i * 0.21, g = last ? [c.gx, c.gy] : c.f === 0 ? side(c, 0.4 + i * 0.4, i ? 46 : -46) : c.f === 1 ? near(c, 130, c.th + v * 1.8) : side(c, 0.85, v * 170), R = last ? 196 : 132, a = PI + (i % 2 ? -0.3 : 0.3), flat = [0.62, 0.74, 0.5][c.f], rot = i % 2 ? 0.16 : -0.2; s.disc(...g, R, { at, d: last ? 1.15 : 0.8, a, flat, rot, e: last ? 0.75 : 0.5 }); s.slash(...g, R * 1.02, { at, d: 0.5, a, turn: 0.55, dir: i % 2 ? -1 : 1, flat, rot, w: last ? 0.28 : 0.18, soft: null, sp: last ? 18 : 6 }); });
        s.ring(c.gx, c.gy, 240, { at: 0.5, d: 0.8, flat: 0.55, rip: 10 }); s.tumble('flake', c.gx, c.gy, 210, { at: 0.46, d: 1.2, n: 14, size: 15, burst: 0.6 }); }),
    ] },
  surtr: { blade: true, pal: ['#d11a06', '#ff6a08', '#ffd23a', '#7a1fa0', '#c04be0', '#f3c0ff', '#2a0a06'],
    trail: (s, i) => { s.dot(M, 1); if (i % 2 === 0) { s.fire(15); s.spark(120, 1.1, -190); } },
    cast: [
      (s, c) => { s.swing(c.path, { w: 14, ext: 42 }); each(3, i => { const [x, y] = c.path[Math.floor((c.path.length - 1) * i / 2)]; s.flames(x, y + 10, [40, 52, 34][c.f], [46, 38, 60][c.f], { at: 0.08 + i * 0.05, d: 0.7, n: 2, ember: 3 }); }); },
      skill(0.16, (s, c) => { // レーヴァテイン: 斬った線が燃え上がる
        const a = c.a + [0, 0.35, -0.35][c.f]; s.put('streak', c.gx, c.gy, 170 * min(1, s.t * 10), 1.8, a, MW, {}, s.t < 0.2 ? 1 : 0); s.cut(c.gx, c.gy, 440, a, { at: 0.16, d: 0.75, w: 36, sp: 18 }); s.crescent(c.gx, c.gy, 165, a + PI / 2, { at: 0.18, d: 0.6 }); s.flash(c.gx, c.gy, 90, { at: 0.17 }); s.ring(c.gx, c.gy, 190, { at: 0.2, flat: 0.5, rip: 8 });
        each(5, (i, v) => s.flames(c.gx + cos(a) * v * 340, c.gy + sin(a) * v * 340 + 20, 78, 130 - abs(v) * 90, { at: 0.2 + (v + 0.5) * 0.16, d: 0.95, n: 3, ember: 5 })); }),
      skill(0.1, (s, c) => { // 災厄の巨焔: 炎をまとった大振り。後ろから前へ、型3は下をくぐる
        const g = c.f === 1 ? side(c, 0.75, 0) : [c.gx, c.gy], fl = [0.55, 0.55, 0.8][c.f]; s.slash(...g, 172, { at: 0, d: 0.7, a: PI, turn: 0.58, flat: fl, rot: -0.14, dir: c.f === 2 ? -1 : 1, w: 0.6, sp: 26 }); s.ring(...g, 200, { at: 0.1, d: 0.6, flat: fl, rip: 9 });
        each(7, i => { const q = i / 7, a = q * TAU; s.flames(g[0] + cos(a) * 138, g[1] + sin(a) * 138 * fl + 18, 62, 92 + (i % 3) * 22, { at: 0.06 + rise(a) * 0.18, d: 0.95, n: 2, ember: 3 }); }); }),
      skill(0.3, (s, c) => { // ラグナロク: 並んで噴き上がる火柱
        s.rune(c.gx, c.gy + 30, 150, { d: 1.2, flat: 0.4, ch: M, e: 0.7 });
        each(5, (i, v) => { const g = c.f === 0 ? [c.gx + v * 290, c.gy + 46 + (i % 2) * 20] : c.f === 1 ? side(c, 0.3 + i * 0.22, 20) : [c.gx + cos(i / 5 * TAU) * 118, c.gy + sin(i / 5 * TAU) * 64 + 44], big = c.f === 1 ? i / 4 : 1 - abs(v), at = c.f === 1 ? i * 0.09 : 0.04 + (c.f ? rise(i / 5 * TAU) : v + 0.5) * 0.28, H = 130 + 130 * big; s.flames(...g, 100, H, { at, d: 1.15, n: 4, e: 1.1, ember: 8 }); s.flash(g[0], g[1] - 10, 40 + 30 * big, { at }); s.ring(...g, 80, { at, flat: 0.36, rip: 4 }); });
        s.smoke(c.gx, c.gy - 70, 100, { at: 0.75, d: 0.95, e: 0.28, n: 2 }); }),
    ] },
  skadi: { blade: true, pal: ['#1550b8', '#2f8fe6', '#b4ecff', '#a3123a', '#e64a6a', '#ffc4cf', '#0a1838'],
    trail: (s, i) => { s.dot(M, 1); if (i % 6 === 0) s.circle(30); if (i % 2 === 0) s.spark(150, 0.9, 520); if (i % 5 === 2) s.star(5, A, 40); },
    cast: [
      (s, c) => { s.swing(c.path, { w: [17, 13, 21][c.f], ext: 42 }); s.sparks(...tip(c), { at: 0.06, n: 14, v: 300, a: -PI / 2, spread: 2.4, g: 900, w: 4, len: 0.7 }); s.ring(...tip(c), 40, { at: 0.05, flat: 0.45, d: 0.5 }); },
      skill(0.42, (s, c) => { write(s, c, [160, 190, 135][c.f], { at: 0, gap: 0.14, n: 4, w: 19, spark: { g: 900, w: 4, len: 0.7, a: -PI / 2, spread: 2.6, v: 380 } }); s.ring(c.gx, c.gy + 20, 150, { at: 0.44, d: 0.7, flat: 0.42, w: 0.3, rip: 6 }); }),
      skill(0.26, (s, c) => { // 波濤の裂刃: 三日月の大波が押し寄せて、砕ける
        const k = out(min(1, s.t / 0.3)), p = side(c, 0.15 + 0.95 * k, 0), e = side(c, 1.1, 0), bend = [0.3, -0.3, 0][c.f]; each(2, (i, v) => s.flow(...side(c, 0.55, v * 90), c.dist * 1.5, 34, { d: 0.8, rot: c.th, bend: bend * (v < 0 ? 1 : -1), speed: 2.4, e: 0.7 }));
        s.crescent(...p, 90 + 96 * k, c.th + PI / 2, { d: 0.95, flat: [0.95, 0.95, 1.2][c.f] }); s.slash(c.gx, c.gy, 165, { at: 0.24, d: 0.55, a: c.th - 2.2, turn: 0.5, w: 0.42, flat: 0.85, sp: 14 });
        s.sparks(...e, { at: 0.27, n: 34, v: 620, g: 1000, w: 5, len: 0.6, a: c.th - 0.3, spread: 2, d: 0.85 }); s.ring(...e, 180, { at: 0.28, flat: 0.45, rip: 10 }); s.mist(...e, 90, { at: 0.3, d: 0.9, e: 0.3 }); }),
      skill(0.46, (s, c) => { // 海嘯の悲歌: 渦から尾びれが持ち上がり、水面を叩く
        const { gx: x, gy: y } = c, up = sin(min(1, s.t / 0.46) * PI) ** 0.7, q = min(1, s.t / 0.46); s.vortex(x, y + 34, 150, { d: 1.5, flat: c.f === 2 ? 0.5 : 0.38, e: 0.6 }); s.glyph('fluke', x - 40 * (1 - q), y - 10 - 92 * up, 96, { d: 1.05, e: 1, rot: 0.3 * (q - 0.5), echo: 0 });
        each(2, i => s.ring(x, y + 34, 190 + i * 60, { at: 0.46 + i * 0.12, d: 0.85, flat: 0.38, w: 0.34, rip: i ? 0 : 11 })); s.spikes(x, y + 30, 165, { at: 0.46, a: -PI / 2, spread: [2.4, 1.5, 2.4][c.f], n: 9, w: 13, d: 0.45 }); s.sparks(x, y + 24, { at: 0.47, n: 40, v: 680, g: 1200, w: 5, len: 0.6, a: -PI / 2, spread: 1.9, d: 1 }); s.mist(x, y + 20, 130, { at: 0.5, d: 0.95, e: 0.35 }); }, [1]),
    ] },
  blaze: { blade: true, pal: ['#c81808', '#ff4a1c', '#ffc27a', '#d98a00', '#ffc02e', '#fff0b0', '#220a08'],
    trail: (s, i) => { s.dot(M, 1, A); s.spark(260, 1, 420); if (i % 7 === 0) s.leaf('saw', 8, 30); },
    cast: [
      (s, c) => { s.swing(c.path, { w: 9, ch: [M, A, M][c.f] }); const p = c.path[Math.floor((c.path.length - 1) * min(1, s.t / 0.3))]; s.glyph('saw', ...p, [26, 22, 32][c.f], { d: 0.6, spin: 26, echo: 0 }); s.sparks(...tip(c), { at: 0.1, n: 20, a: c.a, spread: 1.1, v: 560, ch: A }); },
      skill(0.48, (s, c) => { write(s, c, [160, 185, 135][c.f], { at: 0, gap: 0.12, n: 5, w: 13, spark: { n: 14, ch: A, v: 620 } }); s.glyph('saw', c.gx, c.gy, 50, { at: 0.48, d: 0.7, spin: 24, echo: 0, e: 0.8 }); s.spikes(c.gx, c.gy, 110, { at: 0.48, n: 8, ch: A }); }),
      skill(0.55, (s, c) => { // 鎖鋸拡張モジュール: 走るのこぎり
        const path = k => (c.f === 1 ? goal(c, 92, PI + k * 3.5) : side(c, 0.15 + k * 0.95, c.f ? sin(k * 6) * 46 : 0)), end = path(1);
        s.glyph('saw', ...path(ease(min(1, s.t / 0.55))), 66, { d: 1.25, spin: 30, echo: 0, e: 1.1 }); each(8, i => s.sparks(...path(ease(i / 8)), { at: i * 0.068, n: 9, a: c.th - 0.6, spread: 0.8, v: 600, ch: i % 2 ? A : M, d: 0.5 }));
        if (c.f !== 1) s.cut(...side(c, 0.65, 0), c.dist * 1.35, c.th, { at: 0.2, d: 0.9, w: 10 }); s.flash(...end, 80, { at: 0.55 }); s.spikes(...end, 150, { at: 0.55, a: c.th, spread: 1.7, n: 6, ch: A }); s.ring(...end, 140, { at: 0.56, d: 0.5, flat: 0.6, rip: 8 }); }),
      skill(0.34, (s, c) => { // ボイリングバースト: 溜めて、爆ぜる
        const { gx: x, gy: y } = c; s.gather(x, y, 170, { d: 0.36, n: 24 }); each(2, i => s.ring(x, y, 52 + i * 18, { at: i * 0.12, d: 0.26, flat: 0.6 })); s.boom(x, y, 142, { at: 0.34, rip: 14, n: 36, soot: 0.5 }); s.spikes(x, y, 215, { at: 0.34, n: 10, w: 13 }); s.slash(x, y, 190, { at: 0.36, d: 0.6, a: PI, turn: 0.55, w: 0.34, flat: c.f === 2 ? 1 : 0.55, rot: c.f ? 0.2 : -0.1, sp: 18 }); s.flames(x, y + 44, 210, 130, { at: 0.42, d: 0.95, n: 5 }); }, [1]),
    ] },
  thorns: { blade: true, pal: ['#9a7a00', '#e8b91c', '#fff3a0', '#0c7a6a', '#2cc4a4', '#c4ffe9', '#12221e'],
    trail: (s, i) => { s.dot(M, 1, A); if (i % 4 === 0) s.star(6, A, -50); if (i % 2 === 0) s.spike(); },
    cast: [
      (s, c) => { s.swing(c.path, { w: 8, ext: 40 }); const [x, y] = tip(c); each(3, (i, v) => { const a = c.a + v * [0.5, 1, 0.16][c.f]; s.shot(x, y, x + cos(a) * 120, y + sin(a) * 120, { at: 0.05 + i * 0.04, d: 0.15, size: 5, tail: 0.9 }); }); s.mist(x, y, 38, { at: 0.12, d: 0.8, ch: A }); },
      skill(0.52, (s, c) => { each(4, i => { const last = i === 3, [x, y] = last ? [c.gx + 20, c.gy] : goal(c, 74, lap(i, 4) + c.f * 0.3, 40), at = i * 0.12; s.shot(c.x, c.y, x, y, { at, d: 0.16, bend: (i % 2 ? 0.4 : -0.4) * (1 - c.f * 0.5), size: last ? 11 : 7, ch: A }); s.flash(x, y, last ? 60 : 28, { at: at + 0.16, ch: A }); s.mist(x, y, last ? 105 : 58, { at: at + 0.16, d: 1.05, ch: A, e: 0.42 }); s.motes(x, y, 50, { at: at + 0.2, n: 5, ch: A, d: 0.9 }); }); s.cut(c.gx, c.gy, 260, c.th + [0.6, -0.6, 0][c.f], { at: 0.53, w: 15 }); }),
      skill(0.12, (s, c) => { // 迎撃針棘: 一斉に伸びて、撃ち出す
        const { gx: x, gy: y } = c, n = 18, fl = c.f === 2 ? 1 : 0.66, T = max(0, s.t - 0.42); s.ring(x, y, 96, { d: 0.4, flat: fl }); s.flash(x, y, 60, { at: 0.1 });
        each(n, i => { const a = i / n * TAU, k = out(max(0, min(1, (s.t - 0.1 - (i % 3) * 0.03) / 0.1))), z = 40 + (i % 3) * 20, r = 54 + z * k + T * 900; s.put('streak', x + cos(a) * r, y + sin(a) * r * fl, z * k, 5.5, Math.atan2(sin(a) * fl, cos(a)), M, { p0: 0.6, p1: 1, seed: i }, 1.15 * max(0, 1 - T * 3.4)); });
        s.ring(x, y, 230, { at: 0.42, d: 0.6, flat: fl, ch: A, rip: 7 }); s.sparks(x, y, { at: 0.42, n: 18, from: 90, v: 560, ch: A }); }, [0, 2]),
      skill(0.62, (s, c) => { // デストレッツァ: 円に内接する突き。最後に陣がはじける
        const R = 132, f = min(1, s.t * 12) * max(0, 1 - max(0, s.t - 0.6) * 4); s.put('ring', c.gx, c.gy, R / 0.86, R / 0.86, 0, A, { p0: 0.86, p1: 0.05, seed: 3 }, 0.9 * f); s.put('ticks', c.gx, c.gy, R, R, 0, A, { p0: 60, p1: 0.09, spin: s.t }, 0.8 * f);
        each(6, i => { const w = [PI, TAU / 3, TAU * 0.4][c.f], a = c.a + (c.f ? i * w : i / 6 * TAU) + (c.f === 1 && i > 2 ? PI : 0), at = 0.02 + i * 0.09, p = goal(c, R, a), q = goal(c, R, a + w); s.cut((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, Math.hypot(p[0] - q[0], p[1] - q[1]) * 1.3, Math.atan2(q[1] - p[1], q[0] - p[0]), { at, d: 0.95, w: 12, sp: 5 }); s.flash(...(q[0] > p[0] ? q : p), 30, { at: at + 0.03 }); });
        hit(s, c.gx, c.gy, 130, { at: 0.62, rip: 9 }); }),
    ] },
  hoshiguma: { pal: ['#0c7a44', '#2fc274', '#d0ffd8', '#c08a00', '#ffc83a', '#fff2b8', '#0a2018'],
    trail: (s, i) => { s.dot(M, 1, A); if (i % 5 === 0) s.leaf('petal', 8, 30); if (i % 3 === 0) s.spark(170, 0.7); },
    cast: [
      (s, c) => { s.glyph('shield', c.gx, c.gy, 48, { d: 0.8, rot: [0, 0.4, -0.4][c.f] }); s.ring(c.gx, c.gy, 82, { at: 0.06, rip: 6 }); s.sparks(c.gx, c.gy, { at: 0.06, n: 14, ch: A }); },
      skill(0.05, (s, c) => { // 戦意昂揚: 盾が立ち、気が立ちのぼる
        const { gx: x, gy: y } = c; s.glyph('shield', x, y - 8, 62, { d: 1.2, rot: [0, 0.14, -0.14][c.f], e: 1 }); s.ring(x, y + 40, 130, { at: 0.05, d: 0.7, flat: 0.38, rip: 7 }); each(2, i => s.ring(x, y + 40 - i * 36, 88 - i * 18, { at: 0.16 + i * 0.12, d: 0.7, flat: 0.36, ch: A })); s.pillar(x, y + 44, [36, 60, 24][c.f], 170, { at: 0.04, d: 1.1, e: 0.4 }); s.motes(x, y, 100, { at: 0.08, n: 14, up: 130, d: 1.4, ch: MA }); }, [0, 1, 2]),
      skill(0.16, (s, c) => { // 荊棘: 盾の殻から棘が突き出す
        const { gx: x, gy: y } = c, fl = c.f === 2 ? 0.62 : 1; s.bubble(x, y, 84, { d: 1.4, flat: fl }); each(14, i => { const a = i / 14 * TAU; s.grow(x + cos(a) * 70, y + sin(a) * 70 * fl, 30 + (i % 3) * 14, a + PI / 2, { at: 0.14 + rise(a) * 0.09, d: 1.1 }); }); s.ring(x, y, 170, { at: 0.17, d: 0.6, flat: fl, rip: 8 }); s.spikes(x, y, 175, { at: 0.16, n: 14, flat: fl, w: 6 }); s.sparks(x, y, { at: 0.17, n: 18, from: 90, ch: A }); }, [0, 2]),
      skill(0.2, (s, c) => { // 般若: 面が浮かび、金の刃が上と下から回り込み、前で合わさる
        const fl = [0.5, 0.9, 0.36][c.f]; s.smoke(c.gx, c.gy, 105, { d: 1.4, e: 0.32 }); s.glyph('oni', c.gx, c.gy - 16, 96, { d: 1.5, e: 1.05 }); each(2, i => s.slash(c.gx, c.gy, 150 + i * 24, { at: 0.2 + i * 0.14, d: 0.65, a: PI, turn: 0.56, dir: i ? -1 : 1, flat: fl, rot: i ? 0.2 : -0.2, ch: i ? M : A, w: 0.32, sp: 16 })); s.ring(c.gx, c.gy, 220, { at: 0.34, d: 0.7, flat: fl, rip: 11 }); s.sparks(c.gx, c.gy, { at: 0.22, n: 26, v: 600, ch: A }); }),
    ] },
  saria: { pal: ['#c98300', '#ffb62e', '#fff0b8', '#8a94a8', '#c8d2e2', '#ffffff', '#2a2216'],
    trail: (s, i) => { s.dot(M); if (i % 4 === 0) s.poly(10, 6); if (i % 3 === 0) s.star(6, M, -50); },
    cast: [
      (s, c) => { s.hexes(c.gx, c.gy, 72, { d: 0.9, n: 3.6 }); s.ring(c.gx, c.gy, 86, { at: 0.05, rip: 6, flat: [1, 0.5, 0.7][c.f] }); s.flash(c.gx, c.gy, 40, { at: 0.04 }); },
      skill(0.04, (s, c) => { // 応急処置
        const { gx: x, gy: y } = c; s.pillar(x, y + 40, 34, 200, { d: 1.2 }); s.glyph('cross', x + [0, 66, -66][c.f], y - 80, 32, { at: 0.04, d: 1.1, e: 1.1 }); each(2, i => s.ring(x, y + 40, 80 + i * 50, { at: i * 0.1, d: 0.75, flat: 0.4, rip: i ? 0 : 5 })); s.motes(x, y + 10, 84, { n: 18, up: 140, d: 1.4 }); }, [0, 1, 2]),
      skill(0.06, (s, c) => { // 薬剤配置: 波が届いた所から、順に癒やしの光が立つ
        const { gx: x, gy: y } = c; s.hexes(x, y, 165, { d: 1.5, flat: 0.5, n: 5, e: 0.7 }); s.ring(x, y, 185, { at: 0.02, d: 0.8, flat: 0.5, rip: 6 }); each(6, i => { const a = i / 6 * TAU + c.f * 0.5, r = c.f === 1 ? 70 + (i % 2) * 60 : 112, X = x + cos(a) * r, Y = y + sin(a) * r * 0.5, at = 0.06 + rise(a) * (c.f === 2 ? 0.4 : 0.22); s.glyph('cross', X, Y - 22, 15, { at, d: 0.95, e: 1.1 }); s.motes(X, Y, 26, { at, n: 5, up: 90, d: 1 }); }); s.pillar(x, y + 14, 26, 150, { at: 0.02, d: 1 }); }, [0, 1, 2]),
      skill(0.05, (s, c) => { // 硬質化: 六角の波が広がり、縁に結晶が立つ
        const { gx: x, gy: y } = c, flat = c.f === 1 ? 1 : 0.58; s.hexes(x, y, 185, { d: 1.5, flat, n: 5, e: 0.95 }); s.flash(x, y, 84, { at: 0.03 }); s.ring(x, y, 215, { at: 0.05, d: 0.75, flat, rip: 11 }); each(12, i => { const a = i / 12 * TAU + 0.2, r = 142 + (i % 2) * 20; s.grow(x + cos(a) * r, y + sin(a) * r * flat, 22 + (i * 7) % 20, cos(a) * 0.55, { at: 0.16 + rise(a) * (c.f === 2 ? 0.34 : 0.2), d: 1.05, ch: i % 3 ? M : A }); }); }, [0, 1]),
    ] },
  exusiai: { pal: ['#e06a00', '#ffac1c', '#fff0a0', '#e03a3a', '#ff7a6a', '#ffd8cc', '#2a1c10'],
    trail: (s, i) => { s.dot(M); if (i % 2 === 0) s.spark(240, 0.7, 500); if (i % 6 === 0) s.leaf('feather', 12, 50); if (i % 5 === 2) s.star(6, M, -30); },
    cast: [
      (s, c) => { each(4, (i, v) => { const g = side(c, 1.15, v * [30, 90, 10][c.f]), at = 0.09 + i * 0.07; s.shot(c.x, c.y, ...g, { at: i * 0.07, d: 0.09, size: 5.5, tail: 1 }); s.flash(...g, 24, { at }); s.sparks(...g, { at, n: 6, a: c.th, spread: 1.6, v: 420 }); }); s.put('tex', ...side(c, 0.08, 0), 26, 26, c.th + PI / 2, M, { p0: 6, p1: 2 }, s.t < 0.3 && Math.floor(s.t * 30) % 2 ? 1 : 0); },
      skill(0.59, (s, c) => { // アサルトモード: 照準を合わせ、3点射を重ねる
        const R = 58 * (1.5 - 0.5 * out(min(1, s.t * 6))); s.put('ticks', c.gx, c.gy, R, R, 0, M, { p0: 40, p1: 0.16, spin: s.t }, min(1, s.t * 9) * max(0, min(1, (0.85 - s.t) * 4))); s.deploy(c.gx, c.gy, 75, { d: 0.9, spin: PI / 4 });
        each(12, i => { const j = Math.floor(i / 3), at = 0.06 + j * 0.13 + (i % 3) * 0.035, last = i === 11, g = last ? [c.gx, c.gy] : c.f === 1 ? goal(c, 38, lap(j, 4), 20) : side(c, 1.02, (i % 3 - 1) * [16, 6, 34][c.f]); s.shot(c.x, c.y, ...g, { at, d: 0.07, size: last ? 11 : 6, tail: 1 }); s.flash(...g, last ? 80 : 26, { at: at + 0.07 }); s.sparks(...g, { at: at + 0.07, n: last ? 22 : 4, a: c.th, spread: 1.5, v: 520 }); }); s.spikes(c.gx, c.gy, 115, { at: 0.59, a: c.th, spread: 1.8, n: 6 }); s.ring(c.gx, c.gy, 110, { at: 0.6, d: 0.5, rip: 6 }); }),
      skill(0.67, (s, c) => { // 薙ぎ払う掃射。撃つほど広がる
        each(14, i => { const q = i / 13, at = q * 0.6, v = sin(i * 1.7), g = c.f === 1 ? near(c, 220, c.th - 0.8 + q * 1.6) : c.f === 2 ? goal(c, 40 + 40 * abs(v), lap(i, 14)) : side(c, 1.05, v * (24 + 60 * q)); s.shot(c.x, c.y, ...g, { at, d: 0.07, size: 6, tail: 1 }); s.flash(...g, i === 13 ? 66 : 28, { at: at + 0.07 }); if (i % 2) s.sparks(...g, { at: at + 0.07, n: 6, a: c.th, spread: 1.6, v: 460 }); }); s.ring(c.x, c.y, 60, { d: 0.4, rip: 3 }); }),
      skill(0.86, (s, c) => { // オーバーロード: 光輪と翼、そして弾幕
        s.halo(c.x, c.y - 92, 42, { d: 1.6 }); for (const m of [-1, 1]) s.wings(c.x, c.y - 16, 112, m, { d: 1.5, e: 0.8 }); each(20, i => { const at = 0.1 + i * 0.036, last = i === 19, g = last ? side(c, 1.1, 0) : c.f === 1 ? near(c, 240, c.th + ((i * 0.381) % 1 - 0.5) * 1.6) : c.f === 2 ? goal(c, 50 + (i * 37) % 60, lap(i, 19)) : side(c, 1.1, ((i * 0.618) % 1 - 0.5) * 150); s.shot(c.x, c.y, ...g, { at, d: 0.07, size: last ? 15 : 6, tail: 1, ch: i % 7 === 3 ? A : M }); if (last) hit(s, ...g, 118, { at: 0.86, a: c.th, spread: 2.2, rip: 9 }); else { s.flash(...g, 26, { at: at + 0.07 }); if (i % 3 === 0) s.sparks(...g, { at: at + 0.07, n: 6, a: c.th, spread: 1.6, v: 500 }); } }); s.tumble('feather', c.x, c.y, 150, { at: 0.05, n: 7, size: 19, d: 1.6 }); }),
    ] },
  w: { pal: ['#c00f20', '#f5333a', '#ffb45a', '#d96a00', '#ff9a2a', '#ffe6a0', '#16080c'],
    trail: (s, i) => { s.dot(M, 1, A); if (i % 3 === 0) s.spark(160, 1, -60); if (i % 5 === 0) s.puff(12, mix([D, 0.8], [M, 0.2]), -34); if (i % 8 === 4) s.leaf('heart', 7, -30); },
    cast: [
      (s, c) => { s.shot(c.x, c.y, c.gx, c.gy, { d: 0.26, bend: [-0.5, 0.5, 0.25][c.f], size: 8, core: D }); s.boom(c.gx, c.gy, 58, { at: 0.26, rip: 6 }); },
      skill(0.56, (s, c) => { // ハートのK: 貼り付いた心臓が3回脈打って、爆ぜる
        s.shot(c.x, c.y, c.gx, c.gy, { d: 0.14, bend: -0.35, size: 10 }); if (s.t < 0.58) s.glyph('heart', c.gx, c.gy - 8, 56 * (1 + 0.16 * abs(sin(min(s.t, 0.56) * PI / 0.187))), { at: 0.12, d: 0.95, rot: [0, 0.25, -0.25][c.f], e: 1.1 }); each(3, i => s.ring(c.gx, c.gy, 78 - i * 14, { at: 0.14 + i * 0.14, d: 0.22 }));
        s.boom(c.gx, c.gy, 128, { at: 0.56, rip: 13, n: 30 }); s.spikes(c.gx, c.gy, 200, { at: 0.56, n: 9, w: 13 }); s.tumble('petal', c.gx, c.gy, 180, { at: 0.58, n: 10, size: 13, burst: 0.85, d: 1.05 }); if (c.f === 2) s.bolt(c.gx - 130, c.gy, c.gx + 130, c.gy, { at: 0.56 }); }),
      skill(0.68, (s, c) => { // びっくり箱: 小さく2つ、最後に大きく1つ
        each(3, i => { const last = i === 2, g = c.f === 0 ? side(c, 0.5 + i * 0.27, last ? 0 : i ? 56 : -56) : c.f === 1 ? [c.gx + (last ? 60 : i ? -30 : -130), c.gy + (last ? 0 : i ? 50 : -30)] : goal(c, last ? 0 : 92, lap(i, 3), last ? -20 : 50), bang = [0.4, 0.52, 0.68][i], z = last ? 42 : 27; if (s.t < bang + 0.02) s.glyph('box', g[0], g[1] - 6, z * (1 + 0.6 * max(0, s.t - bang + 0.18)), { at: i * 0.07, d: 1.4, rot: s.t > bang - 0.2 ? sin(s.t * 60) * 0.1 : 0, e: 1.1 }); s.boom(...g, last ? 124 : 62, { at: bang, rip: last ? 12 : 5, n: last ? 28 : 12, soot: 0.35 }); if (last) s.spikes(...g, 185, { at: bang, n: 9, w: 12 }); }); }),
      skill(0.66, (s, c) => { // D12: 転がって並び、手前から次々に起爆
        each(3, (i, v) => { const last = i === 1, g = c.f === 0 ? goal(c, 0, 0, [130, -60, 35][i]) : c.f === 1 ? side(c, [0.4, 1.1, 0.75][i], 0) : goal(c, 82, [PI, 0, -PI / 2][i]), at = [0, 0.1, 0.05][i], bang = [0.54, 0.66, 0.6][i]; s.shot(c.x, c.y, ...g, { at, d: 0.16, bend: v * 0.8, size: 9, core: D }); if (s.t < bang + 0.02) { s.glyph('die', ...g, 28, { at: at + 0.14, d: 1.3, rot: 5 * (1 - Math.exp(-5 * s.t)), ch: mix([M, 0.9], [D, 0.25]), e: 1.1 }); each(2, j => s.ring(...g, 44, { at: at + 0.24 + j * 0.13, d: 0.16, w: 0.2 })); } s.boom(...g, last ? 112 : 82, { at: bang, rip: 9, n: 20, soot: 0.4 }); s.spikes(...g, last ? 160 : 110, { at: bang, n: 7 }); }); }),
    ] },
  eyja: { pal: ['#cf2a0a', '#ff7016', '#ffd75a', '#8a2f10', '#e0603a', '#ffd0b0', '#2a100c'],
    trail: (s, i) => { s.dot(M); if (i % 3 === 0) s.fire(12); if (i % 3 === 1) s.spark(170, 0.8, 300); if (i % 5 === 0) s.star(6, M, -40); },
    cast: [
      (s, c) => { s.shot(c.x, c.y, c.gx, c.gy, { d: 0.3, bend: [-0.4, 0.4, 0][c.f], size: 13 }); s.boom(c.gx, c.gy, 50, { at: 0.29, rip: 5, soot: 0.35 }); s.flames(c.gx, c.gy + 16, 56, 50, { at: 0.35, d: 0.6, n: 2 }); },
      skill(0.44, (s, c) => { // 二重詠唱: 双子の火球が交差して落ちる
        s.rune(c.x, c.y, 62, { d: 0.95, flat: 0.45, ch: M }); each(2, i => { const g = c.f === 1 ? goal(c, 62, c.th + (i ? 1 : -1) * PI / 2) : c.f === 2 ? side(c, 0.7 + i * 0.4, 0) : [c.gx, c.gy], at = i * 0.2; s.shot(c.x, c.y - 24, ...g, { at, d: 0.24, bend: i ? 0.45 : -0.45, size: 17, tail: 0.8 }); s.boom(...g, i ? 104 : 72, { at: at + 0.24, rip: i ? 10 : 5, soot: 0.35, n: i ? 22 : 12 }); s.flames(g[0], g[1] + 20, 80, 78, { at: at + 0.28, d: 0.8, n: 3, ember: 5 }); if (i) s.spikes(...g, 150, { at: 0.44, n: 8 }); }); }),
      skill(0.3, (s, c) => { // イグニッション: 一点に絞って、撃ち抜く
        s.rune(c.gx, c.gy, 104, { d: 1.05, flat: c.f === 1 ? 1 : 0.45, ch: M }); s.gather(c.gx, c.gy, 160, { d: 0.32, n: 22 }); s.shot(c.x, c.y, c.gx, c.gy, { at: 0.16, d: 0.14, size: 20, tail: 1 }); s.boom(c.gx, c.gy, 138, { at: 0.3, rip: 13, n: 32 }); s.spikes(c.gx, c.gy, 205, { at: 0.3, n: 10, w: 13 }); each(c.f === 2 ? 7 : 5, i => s.flames(c.gx + cos(i * 1.26 + c.f) * 84, c.gy + sin(i * 1.26 + c.f) * 42 + 28, 68, 104, { at: 0.38 + i * 0.03, d: 0.95, n: 2 })); }),
      skill(0.18, (s, c) => { // イラプション: 地割れと噴火
        const x = c.gx, y = c.gy + 26; s.rune(x, y, 140, { d: 1.6, flat: 0.4, art: 'crack', ch: M, e: 1.2, dir: 0 }); s.flash(x, y, 84, { at: 0.18 }); s.flames(x, y + 8, 105, 215, { at: 0.18, d: 1, n: 4, e: 1.1, ember: 14 }); s.ring(x, y, 190, { at: 0.2, d: 0.7, flat: 0.4, rip: 11 });
        each(6, i => { const at = 0.22 + i * 0.07, a = lap(i, 6) + c.f * 0.3, r = c.f === 1 ? 150 : 84 + (i * 41) % 78, X = x + cos(a) * r, Y = y + sin(a) * r * 0.45; s.shot(x, y - 40, X, Y, { at, d: 0.34, bend: (X > x ? -1 : 1) * [1.1, 0.8, 1.6][c.f], size: 11, tail: 0.6 }); s.boom(X, Y, 40, { at: at + 0.33, rip: 3, soot: 0.25, n: 7 }); }); s.smoke(x, y - 120, 84, { at: 0.5, d: 1.1, e: 0.3 }); }),
    ] },
  mostima: { pal: ['#1c4fd0', '#3f93ff', '#b8f0ff', '#2a2f6a', '#6a78d8', '#d4dcff', '#0a0e28'],
    trail: (s, i) => { s.dot(M, 1, A); if (i % 7 === 0) s.dial(24); if (i % 3 === 0) s.star(6, M, -30); },
    cast: [
      (s, c) => { each(2, i => s.ring(c.gx, c.gy, 92, { at: i * 0.14, d: 0.7, flat: [1, 0.5, 0.7][c.f], rip: i ? 0 : 5 })); s.put('ticks', c.gx, c.gy, 60, 60, 0, M, { p0: 12, p1: 0.3, spin: s.t * 3, ero: min(1, s.t * 1.2) }, 0.9); },
      skill(0.24, (s, c) => { // 光輪が灯り、羽根の弾が扇に飛ぶ
        s.halo(c.x, c.y - 78, 38, { d: 0.8 }); each(5, (i, v) => { const g = c.f === 1 ? near(c, 200, c.th + v * 1.7) : c.f === 2 ? goal(c, i === 2 ? 0 : 44, v * 2.4) : side(c, 1, v * 150), at = 0.04 + abs(v) * 0.24; s.shot(c.x, c.y, ...g, { at, d: 0.2, bend: v * 0.9, size: 10, tail: 0.8 }); s.flash(...g, 40, { at: at + 0.19 }); if (i === 2) s.ring(...g, 90, { at: at + 0.19, d: 0.5, rip: 6 }); }); s.put('ticks', c.gx, c.gy, 78 + 30 * s.t, 78 + 30 * s.t, 0, A, { p0: 24, p1: 0.2, spin: s.t }, 0.8 * min(1, max(0, s.t - 0.2) * 9) * max(0, 1 - max(0, s.t - 0.3) * 1.8)); }),
      skill(0.4, (s, c) => { // 時荒びの黒き錠: 時計が早回りし、錠が落ちて止まる
        const flat = c.f === 1 ? 0.55 : 1, q = min(1, s.t / 0.4); s.clock(c.gx, c.gy, 112, { d: [1.6, 1.6, 1.3][c.f], flat, fast: s.t < 0.4 ? 9 : 3.6 / s.t }); s.glyph('lock', c.gx, c.gy - 60 * (1 - q * q), 46, { at: 0.12, d: 1.25, ch: MD, e: 1.1 });
        s.flash(c.gx, c.gy, 74, { at: 0.4 }); s.spikes(c.gx, c.gy, 150, { at: 0.4, n: 4, a: PI / 4, w: 11 }); s.ring(c.gx, c.gy, 175, { at: 0.41, d: 0.7, flat, rip: 10 }); s.sparks(c.gx, c.gy, { at: 0.41, n: 18, v: 460 }); }),
      skill(0.24, (s, c) => { // 時闢きの白き鍵: 鍵が回り、時の波が押し寄せる
        const { gx: x, gy: y } = c, flat = c.f === 2 ? 0.55 : 1, turn = PI / 2 * ease(min(1, max(0, s.t - 0.1) / 0.14)); s.clock(x, y, 100, { d: 1.6, fast: s.t < 0.24 ? 2 : 8, flat }); s.glyph('key', x, y - (c.f === 2 ? 56 : 0), 66, { d: 1.25, rot: -PI / 2 + turn, e: 1.15 }); s.flash(x, y, 66, { at: 0.24 });
        each(2, i => { const T = s.t - 0.24 - i * 0.12, r = 90 + 150 * out(min(1, max(0, T) * 1.3)); s.ring(x, y, 240 - i * 40, { at: 0.24 + i * 0.12, d: 0.9, w: 0.2, flat, rip: i ? 0 : 10 }); s.put('ticks', x, y, r, r * flat, 0, A, { p0: 48, p1: 0.07, spin: i + s.t * 0.4 }, T > 0 ? max(0, 0.9 - T * 1.5) : 0); }); s.motes(x, y, 160, { at: 0.26, n: 14, up: 30, d: 1.1 }); }, [0, 2]),
    ] },
  nightingale: { pal: ['#6a7fd0', '#a8bdf5', '#f2f6ff', '#c9a03a', '#f0d27a', '#fff8dc', '#2a3050'],
    trail: (s, i) => { s.dot(M, 1, A); if (i % 4 === 0) s.leaf('feather', 13, 40); if (i % 3 === 0) s.star(6, A, -60); },
    cast: [
      (s, c) => { s.tumble('feather', c.gx, c.gy, 74, { d: 1, n: 6, size: 20 }); s.ring(c.gx, c.gy, 78, { d: 0.8, flat: [0.4, 1, 0.6][c.f], ch: A }); s.motes(c.gx, c.gy, 60, { d: 0.95, n: 10, up: 90, ch: MA }); },
      skill(0.05, (s, c) => { // 回復力強化γ: 光が3本、順に降りる
        each(3, (i, v) => { const x = c.gx + v * 200, y = c.gy + (c.f === 1 ? 0 : abs(v) * 36), at = 0.05 + i * (c.f === 2 ? 0.14 : 0.1), big = i === 1; s.pillar(x, y + 36, big ? 30 : 18, big ? 200 : 140, { at, d: 1.2, ch: c.f === 2 ? A : M }); s.glyph('cross', x, y - 44, big ? 24 : 15, { at, d: 1, ch: A, e: 1.1 }); s.motes(x, y + 10, 36, { at, n: 7, up: 120, d: 1.1 }); }); s.ring(c.gx, c.gy + 34, 150, { at: 0.05, d: 0.9, flat: 0.36, ch: A, rip: 5 }); s.tumble('feather', c.gx, c.gy, 140, { at: 0.1, n: 7, size: 19, d: 1.5 }); }, [0, 1, 2]),
      skill(0.05, (s, c) => { // アーツシールド: 光の殻が1つ、まわりに小さく2つ
        const { gx: x, gy: y } = c; s.bubble(x, y, 88, { d: 1.55 }); s.hexes(x, y, 86, { at: 0.02, d: 1.1, n: 3.5, e: 0.4 }); s.ring(x, y, 130, { at: 0.04, d: 0.7, flat: [0.4, 1, 0.6][c.f], ch: A, rip: 6 }); for (const m of [-1, 1]) s.bubble(x + m * [128, 112, 128][c.f], y + [22, -46, m * 40][c.f], 38, { at: 0.12 + (m > 0 ? 0.06 : 0), d: 1.25 }); s.motes(x, y, 130, { n: 14, d: 1.5, ch: A }); s.tumble('feather', x, y, 150, { at: 0.06, n: 6, d: 1.55, size: 17, burst: 0.5 }); }, [0, 1, 2]),
      skill(0.12, (s, c) => { // 聖域: 鳥籠が開いて、光と羽根があふれる
        const { gx: x, gy: y } = c; s.rune(x, y + 48, 130, { d: 1.6, flat: 0.38, e: 0.7 }); s.pillar(x, y + 48, 62, 290, { at: 0.1, d: 1.35, e: 0.38 }); if (c.f) for (const m of [-1, 1]) s.pillar(x + m * 96, y + 30, 22, 170, { at: 0.2, d: 1.1, ch: A, e: 0.6 }); if (c.f !== 1) s.glyph('cage', x, y - 40, 66, { at: 0.02, d: 1.15, e: 0.95, back: null }); for (const m of [-1, 1]) s.wings(x, y - 24, 128, m, { at: 0.12, d: 1.4, e: 0.75 }); s.ring(x, y + 48, 190, { at: 0.12, d: 0.85, flat: 0.36, rip: 8 }); s.tumble('feather', x, y - 20, 190, { at: 0.12, n: 13, size: 22, d: 1.6, burst: 0.6 }); }, [0, 1]),
    ] },
  angelina: { pal: ['#e0356a', '#ff7aa6', '#ffdce8', '#e8730c', '#ffab4a', '#ffecc8', '#3a1428'],
    trail: (s, i) => { s.dot(M, 1, A); if (i % 3 === 0) s.chip(8, -90); if (i % 4 === 0) s.star(6, A, -80); },
    cast: [
      (s, c) => { s.shot(c.x, c.y, c.gx, c.gy, { d: 0.26, bend: [0.4, -0.4, 0][c.f], size: 9 }); s.ring(c.gx, c.gy, 66, { at: 0.25, rip: 6 }); s.debris(c.gx, c.gy, { at: 0.25, n: 9, g: -240, v: 200, spread: TAU, d: 0.8, size: 8 }); s.flash(c.gx, c.gy, 34, { at: 0.25 }); },
      skill(0.44, (s, c) => { // 秘杖・急収束: 吸い込んで、はじける
        const flat = [0.55, 1, 0.55][c.f]; s.vortex(c.gx, c.gy, 150, { d: 0.62, close: 1, flat, ch: MA, e: 1 }); s.gather(c.gx, c.gy, 200, { d: 0.46, n: 30, swirl: 1.6 }); hit(s, c.gx, c.gy, 132, { at: 0.44, flat, rip: 13 }); s.ring(c.gx, c.gy, 160, { at: 0.5, d: 0.6, flat: 0.55, ch: A }); s.debris(c.gx, c.gy, { at: 0.45, n: c.f === 2 ? 20 : 11, g: -200, v: 340, spread: TAU, size: 11 }); }),
      skill(0.62, (s, c) => { // 秘杖・微粒子: 曲がりながら追いかける粒
        each(13, i => { const last = i === 12, at = i * 0.04, ch = i % 3 ? M : A, g = last ? [c.gx, c.gy] : c.f === 1 ? goal(c, 82, lap(i, 12), 20) : c.f === 2 ? side(c, 0.8 + i * 0.02, sin(i) * 96) : goal(c, 40 + (i * 23) % 40, lap(i, 12), 20); s.shot(c.x, c.y, ...g, { at, d: last ? 0.14 : 0.22, bend: last ? 0 : sin(i * 2.3) * 0.8, size: last ? 14 : 7, ch }); if (!last) s.flash(...g, 24, { at: at + 0.2, ch }); }); hit(s, c.gx, c.gy, 104, { at: 0.62, rip: 8 }); s.debris(c.gx, c.gy, { at: 0.62, n: 12, g: -190, v: 260, spread: TAU, size: 9 }); }),
      skill(0.1, (s, c) => { // 秘杖・反重力: 地面が割れて、かけらが浮く
        const { gx: x, gy: y } = c; s.rune(x, y + 40, 128, { d: 1.6, flat: 0.4, ch: M }); s.ring(x, y + 40, 185, { at: 0.08, d: 0.75, flat: 0.4, rip: 11 }); each(3, i => s.ring(x, y + 40 - i * 40 - 30 * s.t, 118 - i * 22, { at: 0.14 + i * 0.1, d: 0.9, flat: 0.38, ch: i % 2 ? A : M, w: 0.18 })); s.pillar(x, y + 40, 64, 230, { at: 0.08, d: 1.2, e: 0.3 }); s.debris(x, y + 46, { at: 0.1, n: c.f === 1 ? 14 : 20, g: -150, v: 210, spread: c.f === 2 ? 3 : 1.5, d: 1.45, size: c.f === 1 ? 20 : 15, area: 120 }); s.motes(x, y + 20, 140, { at: 0.1, n: 18, up: 200, d: 1.5, ch: MA, flat: 0.5 }); }, [0, 2]),
    ] },
  phantom: { blade: true, pal: ['#8a0a2a', '#cf2450', '#ffb4c4', '#4a2a6a', '#8a62b0', '#e2d0f2', '#0c070e'],
    trail: (s, i) => { s.dot(M, 1, mix([D, 0.9])); if (i % 3 === 0) s.puff(15, mix([D, 0.9]), -26); if (i % 6 === 0) s.leaf('petal', 9, 44); },
    cast: [
      (s, c) => { each(3, (i, v) => s.swing(vary(c.path, c.f === 1 ? v * 0.5 : 0, c.f === 2 ? 1.3 : 1.1, v * 24), { at: i * 0.05, w: i === 1 ? 10 : 6 })); s.smoke(...mid(c.path), 36, { d: 0.8, e: 0.35 }); },
      skill(0.5, (s, c) => { // 闇夜の影法師: 仮面が3つ現れ、順に斬る
        each(3, (i, v) => { const g = c.f === 1 ? goal(c, 84, PI + i * 1.5) : side(c, 0.75 + abs(v) * 0.3, v * 210), at = i * 0.08; s.smoke(...g, 54, { at, d: 1.05, e: 0.4 }); s.glyph('mask', g[0], g[1] - 6, 36, { at: at + 0.03, d: 0.95, ch: mix([M, 0.8], [D, 0.7]), e: 1.1, rot: v * 0.4 }); s.cut(...g, 200, c.th + 0.9 * (i % 2 ? 1 : -1), { at: 0.3 + i * 0.1, w: 13 }); }); if (c.f === 2) s.vortex(c.gx, c.gy, 140, { d: 1, ch: D, e: 0.35 }); write(s, c, 170, { at: 0.58, gap: 0.07, n: 3, w: 13 }); }),
      skill(0.62, (s, c) => { // 血染めの楽章: 譜面が走り、最後の和音で裂ける
        const a = [0, -0.3, 0.3][c.f]; s.staff(c.gx, c.gy, 210, a, { d: 1.5 }); each(7, (i, v) => { const x = c.gx + v * 350, y = c.gy + sin(i * 2.1) * 30 + v * 350 * Math.tan(a), at = 0.03 + i * 0.075; s.glyph(i ? 'note' : 'clef', x, y, i ? 21 : 42, { at, d: 1.1, rot: sin(i) * 0.2, echo: 0, e: 1.1 }); s.ring(x, y, 30, { at, d: 0.35 }); }); each(3, (i, v) => s.cut(c.gx + v * 170, c.gy, 250, 1.1 + a + (i % 2) * 0.9, { at: 0.62 + i * 0.04, w: 17 })); s.flash(c.gx, c.gy, 84, { at: 0.63 }); s.ring(c.gx, c.gy, 190, { at: 0.64, d: 0.6, flat: 0.55, rip: 9 }); s.tumble('petal', c.gx, c.gy, 180, { at: 0.64, n: 11, size: 13, d: 1, burst: 0.7 }); }),
      skill(0.64, (s, c) => { // 襲来の悪夢: 仮面が浮かび、闇ごと切り裂く
        s.smoke(c.gx, c.gy + 24, 118, { d: 1.5, e: 0.45, n: 3, up: 0.2 }); s.vortex(c.gx, c.gy, 160, { d: 1.35, ch: MD, flat: c.f === 1 ? 1 : 0.55, e: 0.65 }); s.glyph('mask', c.gx, c.gy - 8, 84, { at: 0.02, d: 1.2, ch: mix([M, 0.8], [D, 0.7]), e: 1.2 }); write(s, c, [200, 170, 225][c.f], { at: 0.3, gap: 0.06, n: 6, w: 14, spark: { n: 5 } }); s.flash(c.gx, c.gy, 100, { at: 0.64 }); s.ring(c.gx, c.gy, 215, { at: 0.64, d: 0.7, rip: 10, flat: 0.6 }); s.tumble('petal', c.gx, c.gy, 190, { at: 0.64, n: 14, size: 15, burst: 0.8, d: 1 }); }),
    ] },
};

// 画面全体を使う演出。最後のスキルと、ペンが止まったときの大技で、その人の技の下に敷く（それ以外の技は GUST）
// b = 画面の範囲と、大きさの基準 S（短い辺と、面積から出した辺の平均。横長でも端まで届く）、h = 技が当たる時刻。決まり: 面で塗らない。細い線・粒・ふちの色で広さを見せ、当たりに合わせて画面が応える
const GUST = (s, c, b, h) => { s.silk(b, 0.3 + 0.4 * ((c.f * 0.37 + 0.2) % 1), b.S * 0.3, { at: h * 0.5, d: 1.3, n: 8, ch: c.f % 2 ? A : M, e: 0.7 }); s.wave(c.gx, c.gy, b.w * 0.9, 5, { at: h }); s.dust(b, { at: h, d: 1.2, n: 14, ch: A }); };
const WIDE = {
  amiya(s, c, b, h) { // 黒い術式の陣。当たりで光の筋が走り、欠片が浮く
    s.sigil(c.gx, c.gy, b.S * 0.6, { n: [7, 9, 5][c.f], ch: A }); s.sigil(c.gx, c.gy, b.S * 0.34, { at: 0.1, n: 6, style: 5, spin: -0.3, d: 1.4 }); s.rays(c.gx, c.gy, b.w * 0.75, { at: h, ch: M }); s.edge(b, 150, { at: h * 0.5, ch: MD, e: 0.55 });
    each(12, i => s.debris(...on(b, (i + 0.5) / 12, 0.2 + (i * 0.37) % 0.75), { at: h + i * 0.03, n: 2, g: -160, v: 110, a: -0.5, spread: 0.9, size: 12, d: 1.1, ch: mix([D, 1.1], [A, 0.4]) })); },
  texas(s, c, b, h) { // 弧に並んだ剣が、端から端へ順に降る
    s.sigil(c.gx, c.gy, b.S * 0.56, { n: 8, style: 4, spin: 0.3, ch: A }); each(11, (i, v) => { const y = [0.8 - 1.5 * v * v, 0.34 + 0.44 * (v + 0.5), 0.3 + 1.6 * v * v][c.f], z = 58 + 74 * (1 - 2 * abs(v)); s.drop('sword', ...on(b, 0.5 + v * 0.92, y), z, { at: 0.06 + (v + 0.5) * h, lean: -0.22, stay: 0.85, far: 620, hit: false, ch: i % 3 === 1 ? A : M, e: 0.95 }); });
    s.silk(b, 0.55, b.S * 0.42, { at: h * 0.6, n: 12, ch: A, rot: -0.08 }); s.edge(b, 140, { at: h * 0.7, ch: A, e: 0.5 }); s.dust(b, { at: h, d: 1.2 }); s.wave(c.gx, c.gy, b.w, 9, { at: h }); },
  bagpipe(s, c, b, h) { // 照準の輪が横に並び、砲火がその中を貫く
    const rot = [0, -0.1, 0.1][c.f]; each(5, i => { const X = b.x + b.w * (0.1 + i * 0.2); s.sigil(X, c.gy + (X - c.gx) * Math.tan(rot), b.S * (0.17 + 0.045 * i), { at: 0.02 + i * 0.06, n: 12, style: i % 2 ? 5 : 1, flat: 0.34, rot: rot + PI / 2, spin: 0.7, d: 1.5, ch: i % 2 ? A : M, e: 1.1 }); });
    s.beam(b.x - 60, c.gy - (c.gx - b.x + 60) * Math.tan(rot), b.x + b.w * 1.1, c.gy + (b.x + b.w * 1.1 - c.gx) * Math.tan(rot), 26, { at: h - 0.05, d: 0.7 }); s.cut(c.gx, c.gy, b.w * 2, rot, { at: h - 0.04, d: 1, w: 9, sp: 40 });
    s.rays(c.gx, c.gy, b.w * 0.8, { at: h, e: 0.6 }); s.edge(b, 140, { at: h * 0.6, e: 0.5 }); s.dust(b, { at: h, d: 1.3 }); s.wave(c.gx, c.gy, b.w, 13, { at: h }); },
  chen(s, c, b, h) { // 画面を断つ一線。遅れて花びらが吹き抜ける
    const a = max(-0.5, min(0.5, c.a)) + [0, -0.16, 0.16][c.f]; s.put('streak', c.gx, c.gy, b.w * min(1, s.t * 2.4), 1.2, a, MW, {}, s.t < h ? 0.8 : 0); s.cut(c.gx, c.gy, b.w * 2.1, a, { at: h, d: 1.05, w: 15, sp: 40 }); each(2, i => s.cut(c.gx, c.gy + (i ? 1 : -1) * b.S * 0.17, b.w * 1.7, a + (i ? 0.05 : -0.05), { at: h + 0.06 + i * 0.05, d: 0.7, w: 4, sp: 10, ch: i ? A : M }));
    s.drift('petal', b, { at: h * 0.5, d: 1.5, n: 34, size: 13 }); s.edge(b, 130, { at: h, ch: mix([D, 0.7], [M, 0.5]), e: 0.6 }); s.wave(c.gx, c.gy, b.w, 13, { at: h }); },
  silverash(s, c, b, h) { // 雪の結晶が紙いっぱいに咲き、三つの大きな弧が渡る
    s.sigil(c.gx, c.gy, b.S * [0.62, 0.5, 0.7][c.f], { n: 6, style: 3, spin: 0.12, d: 1.7 }); each(3, i => s.slash(c.gx, c.gy, b.S * (0.42 + i * 0.12), { at: h * 0.3 + i * 0.14, d: 0.8, a: PI + (i % 2 ? -0.25 : 0.25), turn: 0.54, dir: i % 2 ? -1 : 1, flat: [0.6, 0.85, 0.5][c.f], rot: i % 2 ? 0.14 : -0.14, w: 0.055, soft: null, sp: 14 }));
    s.drift('flake', b, { d: 1.75, n: 34, size: 12, fall: 110 }); s.edge(b, 170, { at: 0.1, ch: M, e: 0.45 }); s.wave(c.gx, c.gy, b.w, 11, { at: h }); },
  surtr(s, c, b, h) { // 画面の下から、炎の壁が前へ立ち上がっていく
    each(11, i => { const q = (i + 0.5) / 11, H = b.h * [0.3, 0.2 + 0.2 * q, 0.42 - 0.5 * abs(q - 0.5)][c.f] * (0.75 + 0.5 * ((i * 0.618) % 1)); s.flames(...on(b, q, 1.02), b.w * 0.13, H, { at: q * 0.4, d: 1.25, n: 2, e: 1, ember: 4 }); });
    s.dust(b, { at: h, d: 1.4, n: 40, size: 4 }); s.edge(b, 150, { at: h * 0.5, ch: MD, e: 0.5 }); s.wave(c.gx, c.gy, b.w, 9, { at: h }); },
  skadi(s, c, b, h) { // 潮が満ちるように、波の糸が画面を渡る
    each(4, (i, v) => s.silk(b, [0.62, 0.5, 0.5][c.f] + v * [0.6, 0.8, 0.35][c.f], b.S * 0.26, { at: i * 0.09, d: 1.6, n: 16, ch: i === 2 ? A : M, rot: [0, -0.1, 0.1][c.f], e: 1.1 })); each(3, i => s.ring(c.gx, c.gy + 34, b.w * (0.5 + i * 0.2), { at: h + i * 0.13, d: 1, flat: 0.36, w: 0.07 }));
    each(14, i => { const T = s.t - h * 0.5 - i * 0.04, z = 7 + (i * 5) % 13; s.bubble(...on(b, (i + 0.5) / 14 + T * 0.03, 0.98 - (i * 0.37) % 0.55 - max(0, T) * 0.16), z, { at: h * 0.5 + i * 0.04, d: 1.1 }); }); s.edge(b, 150, { ch: M, e: 0.5 }); s.wave(c.gx, c.gy, b.w, 14, { at: h }); },
  blaze(s, c, b, h) { // 溜めた熱が、紙いっぱいの輪になってはじける
    s.rays(c.gx, c.gy, b.w * 0.85, { at: h, e: 0.8 }); each(2, i => s.slash(c.gx, c.gy, b.S * (0.52 + i * 0.13), { at: h + 0.03 + i * 0.07, d: 0.85, a: PI, turn: 0.55, dir: (i + c.f) % 2 ? -1 : 1, flat: [0.8, 1, 0.6][c.f], rot: i ? 0.1 : -0.1, w: 0.075, soft: null, ch: i ? A : M, sp: 30 })); s.ring(c.gx, c.gy, b.S * 0.95, { at: h, d: 0.9, w: 0.09 });
    each(7, i => s.sparks(...on(b, (i + 0.5) / 7, 1), { at: h + i * 0.05, n: 9, a: -1.2, spread: 0.7, v: 760, g: 500, d: 1, ch: i % 2 ? A : M })); s.edge(b, 140, { at: h, e: 0.55 }); s.wave(c.gx, c.gy, b.w, 16, { at: h }); },
  thorns(s, c, b, h) { // 至高の術: 円に内接する線が、紙いっぱいに引かれる
    s.sigil(c.gx, c.gy, b.S * 0.62, { n: [12, 9, 16][c.f], style: 5, spin: 0.1, ch: M }); s.sigil(c.gx, c.gy, b.S * 0.3, { at: 0.16, n: 4, style: 4, spin: 0.5, ch: A }); each(3, (i, v) => s.cut(c.gx, c.gy + v * b.S * 0.34, b.w * 1.6, v * 0.5, { at: h + i * 0.04, d: 0.8, w: 5, sp: 12, ch: i === 1 ? A : M })); s.dust(b, { at: h, d: 1.2, ch: A }); s.wave(c.gx, c.gy, b.w, 10, { at: h }); },
  hoshiguma(s, c, b, h) { // 重なる円の紋。上と下から金の刃が回り込む
    s.sigil(c.gx, c.gy, b.S * 0.6, { n: [16, 12, 10][c.f], style: 2, spin: 0.14, ch: A }); each(2, i => s.slash(c.gx, c.gy, b.S * 0.68, { at: h + i * 0.1, d: 0.95, a: PI, turn: 0.52, dir: i ? -1 : 1, flat: 0.8, w: 0.07, soft: null, ch: i ? M : A, sp: 34 })); s.drift('petal', b, { at: h, d: 1.4, n: 20, size: 11 }); s.edge(b, 150, { ch: mix([D, 0.6], [M, 0.5]), e: 0.6 }); s.wave(c.gx, c.gy, b.w, 14, { at: h }); },
  saria(s, c, b, h) { // 六角の壁が、紙の端まで張りめぐらされる
    s.put('hex', c.gx, c.gy, b.w * 0.72, b.w * 0.72, 0, M, { p0: s.t, p1: [11, 8, 15][c.f], p2: 1.4 * out(min(1, s.t / 0.95)), seed: c.f + 3, ero: max(0, (s.t - 0.65) * 0.95), foil: 0.05 + s.t * 0.5 }, s.t < 1.7 ? 0.95 : 0); s.sigil(c.gx, c.gy, b.S * 0.56, { at: 0.06, n: 6, style: 0, ch: A, e: 0.8 }); s.dust(b, { at: 0.15, d: 1.4, n: 26 }); s.edge(b, 120, { at: 0.1, e: 0.4 }); s.wave(c.gx, c.gy, b.w, 12, { at: h }); },
  exusiai(s, c, b, h) { // 照準が紙いっぱいに開き、弾の雨が渡っていく
    s.sigil(c.gx, c.gy, b.S * 0.6, { n: 8, style: 4, spin: 0.35, d: 1.75 }); s.sigil(c.gx, c.gy, b.S * 0.4, { at: 0.1, n: 12, style: 1, spin: -0.5, ch: A, d: 1.6 });
    each(44, i => { const q = i / 44, y = [0.03 + (i * 0.618) % 0.94, 0.5 + 0.46 * sin(i * 0.52), 0.05 + 0.9 * q][c.f]; s.shot(...on(b, -0.05, y), ...on(b, 1.08, y + 0.04), { at: 0.06 + q * (h - 0.05), d: 0.24, size: 3 + (i * 5) % 7, tail: 0.3, ch: i % 6 === 2 ? A : M }); });
    s.drift('feather', b, { at: 0.2, d: 1.55, n: 22, size: 30 }); s.rays(c.gx, c.gy, b.w * 0.85, { at: h, e: 0.7, d: 0.9 }); s.edge(b, 140, { at: 0.2, e: 0.5, d: 1.75 }); s.wave(c.gx, c.gy, b.w, 9, { at: h }); },
  w(s, c, b, h) { // 十二面の陣で狙いを絞り、紙の外から大爆発が前へ走る
    s.sigil(c.gx, c.gy, b.S * 0.56, { n: [12, 10, 5][c.f], style: 5, spin: 0.4, d: 1.4 }); s.sigil(c.gx, c.gy, b.S * 0.24, { at: 0.12, n: 8, style: 4, spin: -0.8, d: 1.1, ch: A }); each(2, i => s.put('streak', i ? c.gx : b.x + b.w / 2, i ? b.y + b.h / 2 : c.gy, i ? b.h : b.w, 1.6, i ? PI / 2 : 0, A, { p1: 1 }, s.t < h ? min(1, s.t * 4) : 0));
    each(4, i => { const q = (i + 0.4) / 4, up = (i + c.f) % 2; s.boom(...on(b, q, up ? 0.02 : 0.99), 150 + (i * 37) % 60, { at: h - 0.12 + i * 0.09, rip: 0, n: 24, soot: 0, flat: 0.5 }); }); s.rays(c.gx, c.gy, b.w * 0.85, { at: h, e: 0.8 }); s.edge(b, 170, { at: h * 0.4, ch: MD, e: 0.6 }); s.dust(b, { at: h, d: 1.2, n: 30, ch: A }); s.wave(c.gx, c.gy, b.w, 16, { at: h }); },
  eyja(s, c, b, h) { // 火山弾が、空から斜めに降りそそぐ
    s.sigil(c.gx, c.gy, b.S * 0.6, { n: [3, 6, 4][c.f] * 2, style: 0, spin: 0.25 }); each(9, i => { const q = (i + 0.5) / 9, at = min(h, 0.25) + 0.02 + i * 0.06, [X, Y] = on(b, q, 0.2 + (i * 0.618) % 0.72); s.shot(X - b.w * 0.24, b.y - 60, X, Y, { at, d: 0.26, size: 8 + (i % 3) * 3, tail: 0.75 }); s.boom(X, Y, 34 + (i % 3) * 12, { at: at + 0.25, rip: 0, soot: i < 4 ? 0.25 : 0, n: 9 }); });
    s.edge(b, 160, { at: h * 0.5, ch: MD, e: 0.55 }); s.rays(c.gx, c.gy, b.w * 0.75, { at: h, e: 0.6 }); s.wave(c.gx, c.gy, b.w, 15, { at: h }); },
  mostima(s, c, b, h) { // 紙いっぱいの文字盤。時の波が端まで届く
    s.sigil(c.gx, c.gy, b.S * 0.64, { n: 12, style: 1, spin: 0.35, d: 1.75 }); s.sigil(c.gx + b.S * 0.42, c.gy + b.S * [0.34, -0.34, 0.34][c.f], b.S * 0.24, { at: 0.14, n: 12, style: 1, spin: 0.9, ch: A }); const { x, y } = { x: c.gx, y: c.gy }, k = min(1, max(0, s.t - 0.05) / 1.5), f = min(1, s.t * 6) * max(0, min(1, (1.35 - s.t) * 2.5));
    for (const [a, l] of [[-1.9 + 2.6 * ease(k), 0.54], [-2.2 + 1.1 * ease(k), 0.36]]) s.put('streak', x + cos(a) * b.S * l * 0.46, y + sin(a) * b.S * l * 0.46, b.S * l * 0.52, 3.4, a, M, { p0: 0.4, p1: 1 }, 1.1 * f);
    s.silk(b, 0.5, b.S * 0.4, { at: h, d: 1.4, n: 20, ch: A, rot: [0, 0.12, -0.12][c.f] }); s.edge(b, 150, { ch: MD, e: 0.5 }); each(2, i => s.wave(c.gx, c.gy, b.w, 10, { at: h + i * 0.18 })); },
  nightingale(s, c, b, h) { const gold = mix([A, 1], [D, 0.35]); // 天窓のような紋から細い光が降り、羽根が画面を満たす
    s.rays(...on(b, [0.5, 0.15, 0.4][c.f], -0.12), b.h * 1.35, { at: 0.02, d: 1.6, hole: 0.02, e: 1.3, ch: gold }); s.rays(...on(b, [0.5, 0.15, 0.4][c.f], -0.12), b.h * 1.2, { at: 0.1, d: 1.5, hole: 0.02, e: 1.1 }); s.sigil(c.gx, c.gy, b.S * 0.6, { n: [12, 8, 16][c.f], style: 2, spin: 0.16, ch: gold, d: 1.75, e: 1.4 }); s.sigil(c.gx, c.gy, b.S * 0.27, { at: 0.12, n: 8, style: 2, spin: -0.3, d: 1.6, e: 1.3, ch: mix([M, 1], [D, 0.4]) });
    s.drift('feather', b, { at: 0.05, d: 1.75, n: 26, size: 32, fall: 130 }); s.edge(b, 140, { ch: A, e: 0.5, d: 1.75 }); s.dust(b, { at: h, d: 1.4, ch: A }); s.wave(c.gx, c.gy, b.w, 7, { at: h }); },
  angelina(s, c, b, h) { // 紙ごと重さを失う。軌道の輪が積み重なって昇り、欠片が浮く
    each(4, i => s.sigil(c.gx, c.gy + b.S * (0.3 - i * [0.24, 0.17, 0.3][c.f]) - 60 * out(min(1, s.t / 1.6)), b.S * (0.66 - i * 0.1), { at: 0.03 + i * 0.09, n: i % 2 ? 7 : 12, style: i % 2 ? 5 : 1, flat: 0.2, spin: 0.5 + i * 0.2, ch: i % 2 ? A : M, e: 1.15 })); each(16, i => s.debris(...on(b, (i + 0.5) / 16, 0.35 + (i * 0.618) % 0.7), { at: 0.08 + i * 0.03, n: 3, g: -210, v: 130, a: -1.2, spread: 0.8, size: [11, 17, 8][c.f], d: 1.3, area: 26, ch: i % 3 ? M : A }));
    s.silk(b, 0.6, b.S * 0.36, { at: h, d: 1.5, rot: -0.22, ch: A }); s.edge(b, 140, { at: 0.05, ch: M, e: 0.5 }); s.dust(b, { at: h, d: 1.5, ch: A }); s.wave(c.gx, c.gy, b.w, 10, { at: h }); },
  phantom(s, c, b, h) { // 譜面の糸が画面を渡り、幕が下りるようにふちが暗くなる
    each(2, i => s.silk(b, i ? 0.74 : 0.27, b.S * 0.3, { at: i * 0.12, d: 1.65, n: 10, rot: (i ? 1 : -1) * [0.05, 0.14, 0][c.f], ch: i ? A : M, e: 1.1 })); each(10, i => s.glyph(i ? 'note' : 'clef', ...on(b, 0.05 + i * 0.1, (i % 2 ? 0.74 : 0.27) + 0.05 * sin(i * 2.1)), i ? 17 + (i % 3) * 5 : 40, { at: 0.08 + i * 0.06, d: 1.05, rot: sin(i) * 0.2, echo: 0, back: null }));
    s.edge(b, 220, { ch: mix([D, 1.1], [M, 0.3]), e: 0.45 }); s.drift('petal', b, { at: h, d: 1.3, n: 28, size: 14 }); s.cut(c.gx, c.gy, b.w * 1.9, c.a * 0.4 - 0.2, { at: h, d: 0.9, w: 8, sp: 26 }); s.wave(c.gx, c.gy, b.w, 12, { at: h }); },
};
for (const op in WIDE) SCENES[op].wide = WIDE[op];
Object.assign(SCENES, FRONT, BACK, MORE);

// 「作戦」以外。ペンが止まったときに一度だけ出る
export const REST = {
  arcade: { pal: ['#ff2f6e', '#ffb020', '#fff2a0', '#1f7be0', '#35d0a0', '#d8fff0', '#2a1040'], draw(s, c) {
    s.flash(c.gx, c.gy, 170); s.ring(c.gx, c.gy, 330, { rip: 16 }); s.ring(c.gx, c.gy, 250, { at: 0.12, ch: A }); for (const ch of [M, A]) s.debris(c.gx, c.gy, { n: 46, v: 900, spread: TAU, g: 900, d: 1.4, size: 15, ch }); s.sparks(c.gx, c.gy, { n: 60, v: 1100, d: 0.9, w: 4 }); s.motes(c.gx, c.gy, 260, { at: 0.2, n: 26, size: 8 }); } },
  ink: { pal: ['#1f3fb0', '#4a6fe0', '#c0d0ff', '#4a2fa8', '#8a70e0', '#dcd0ff', '#141c50'], draw(s, c) {
    each(6, i => s.smoke(c.gx + cos(i * 2.1) * 130, c.gy + sin(i * 2.1) * 90, 120, { at: i * 0.09, d: 1.8, ch: i % 2 ? A : M, e: 0.5, up: 0.2 })); s.flow(c.gx, c.gy, 640, 70, { d: 2, bend: 0.5, speed: 0.5, e: 0.6 }); } },
};

// 秒。技は 線から光が集まる（LEAD）→ 振り付け。当たりで HOLD だけ止める。SIZE = 技の大きさ
const HIT = 1, LEAD = 0.2, HOLD = 0.05, SKILL = LEAD + HOLD + 1.75, SIZE = 0.86;
export const length = k => (k.op && !k.skill ? HIT : SKILL);
export const peak = k => (k.skill ? LEAD + SCENES[k.op].cast[k.skill].hitAt + 0.1 : 0.14); // いちばん見栄えのする時刻
export const palette = k => (k.op ? SCENES[k.op] : REST[k.rest]).pal;
const GLYPH = [[[-0.5, -0.2], [0.5, -0.2]], [[0, -0.5], [0, 0.5]], [[0.4, -0.45], [-0.4, 0.45]]]; // 見本の字「十」と払い
// 1回の出番を描く。k = { op または rest, skill, form, seed }、c = 場所（px）、t = 始まってからの秒、u = 大きさの倍率
// screen = [x, y, 幅, 高さ]（px）を渡すと、技の代わりに、その下に敷く画面全体の演出を描く。c.grand = ペンが止まったときの大技
export function draw(g, k, c, t, u = 1, screen = null) {
  if (c.flow === -1) { // 左へ書き進むとき。絵（vfx.png の 20 枚目から。音符や仮面など）は、場所だけ移して裏返さない
    const flip = P => P?.map(([x, y]) => [-x, y]);
    return draw({ add: (kind, x, y, w, h, rot, ch, p, e) => g.add(kind, -x, y, kind === 0 && p?.p0 >= 20 ? w : -w, h, -rot, ch, p, e), ripple: (x, y, r, a) => g.ripple(-x, y, r, a) }, k, { x: -c.x, y: c.y, gx: -c.gx, gy: c.gy, a: c.a === undefined ? undefined : PI - c.a, path: flip(c.path), glyph: c.glyph?.map(flip), grand: c.grand }, t, u, screen && [-screen[0] - screen[2], ...screen.slice(1)]);
  }
  const fn = k.op ? SCENES[k.op].cast[k.skill] : REST[k.rest].draw, big = fn.hitAt !== undefined;
  if (big) u *= SIZE;
  const z = { x: c.x / u, y: c.y / u, gx: c.gx / u, gy: c.gy / u, f: k.form }, P = c.path?.map(([x, y]) => [x / u, y / u]);
  z.th = Math.atan2(z.gy - z.y, z.gx - z.x); z.dist = Math.hypot(z.gx - z.x, z.gy - z.y);
  z.a = Math.atan(Math.tan(c.a ?? z.th)); if (big) z.a = max(-1.05, min(1.05, z.a)); // 後ろへ払った線も、傾きはそのままで前向きに。大きな技は、まっすぐ上下にもしない
  z.glyph = c.glyph ?? GLYPH;
  if (big) {
    const ink = P ?? Array.from({ length: 8 }, (_, i) => [z.x - 42 + i * 12, z.y + sin(i) * 4]), top = fn.hitAt + 0.02;
    if (P) [z.x, z.y] = mid(P);
    if (fn.home.includes(k.form)) { [z.gx, z.gy] = [z.x, z.y]; z.th = z.a; }
    const T = t - LEAD < top ? t - LEAD : max(top, t - LEAD - HOLD);
    if (screen) {
      const [x, y, w, h] = screen.map(v => v / u), full = c.grand || k.skill === SCENES[k.op].cast.length - 1;
      const b = { x, y, w, h, S: (min(w, h) + Math.sqrt(w * h)) / 2 };
      const left = min(1, (SKILL - t) * 3), G = left < 1 ? { add: (kind, x, y, w, h, rot, ch, p, e = 1) => g.add(kind, x, y, w, h, rot, ch, p, e * left), ripple: g.ripple } : g; // 終わりの0.3秒で、残りをまとめて薄める
      if (T > 0 && full) SCENES[k.op].wide(stage(G, T, k.seed + 2, u), z, b, fn.hitAt);
      if (T > 0 && (c.grand || !full)) GUST(stage(G, T, k.seed + 3, u), z, b, fn.hitAt);
      return;
    }
    stage(g, t, k.seed, u).lead(ink, z.gx, z.gy, LEAD);
    if (T > 0) fn(stage(g, T, k.seed + 1, u), z);
    return;
  }
  const size = P && Math.hypot(max(...P.map(p => p[0])) - min(...P.map(p => p[0])), max(...P.map(p => p[1])) - min(...P.map(p => p[1])));
  z.path = P ? vary(P, 0, max(1.1, min(2.6, 105 / size))) : // 小さな字は広げて、字の周りを斬る（真上に重ねない）
    Array.from({ length: 12 }, (_, i) => { const a = z.th - 1.7 + i * 0.2; return [z.gx + cos(a) * 62, z.gy + sin(a) * 50]; });
  fn(stage(g, t, k.seed, u), z);
}
// 書いた跡の1点。p = { x, y, a（向き）, b（前の点の向き）, l（前の点からの長さ）, i（通し番号） }、t = 書いてからの秒
export function drawTrail(g, op, p, t, u = 1) { SCENES[op].trail(trace(g, p, t, u), p.i); }

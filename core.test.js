// 実行: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { newUsage, spend, drain, damage, roll, hits, scribbled, parseBackup, WINDOWS, resample, heading, flowOf, pace } from './core.js';

const T0 = new Date(2026, 0, 5, 10).getTime();
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);
const A4 = 800; // 紙の横幅 = 210mm

test('ペンの倍率がそのまま消費に効く', () => {
  const u = newUsage();
  near(spend(u, 'ball', A4, 0.5, T0), 210);
  near(spend(u, 'fountain', A4, 0.5, T0), 630);
  near(spend(u, 'brush', A4, 0.5, T0), 2100);
  near(u.total, 2940);
  near(u.mm, 630);
});

test('5時間枠は最初の一画から始まり、週の枠は残る', () => {
  const u = newUsage();
  spend(u, 'ball', A4, 0.5, T0);
  spend(u, 'ball', A4, 0.5, T0 + 3600e3);
  roll(u, T0 + WINDOWS.five - 1);
  near(u.five.used, 420);
  roll(u, T0 + WINDOWS.five);
  assert.equal(u.five.used, 0);
  near(u.week.used, 420);
  roll(u, T0 + WINDOWS.week);
  assert.equal(u.week.used, 0);
  near(u.total, 420);
});

test('追加使用量は上限を超えた分だけで、二重に数えない', () => {
  const u = newUsage();
  u.max = { five: 300, week: 300 };
  spend(u, 'ball', A4, 0.5, T0);
  assert.equal(u.extra, 0);
  spend(u, 'ball', A4, 0.5, T0);
  near(u.extra, 120);
  spend(u, 'ball', A4, 0.5, T0);
  near(u.extra, 330);
});

test('消しゴムは点と点の間の線にも当たる', () => {
  const line = [0, 0, 0.5, 100, 0, 0.5];
  assert.ok(hits(line, 50, 5, 6));
  assert.ok(!hits(line, 50, 7, 6));
  assert.ok(!hits(line, 110, 0, 6));
  assert.ok(hits([10, 10, 0.5], 12, 10, 3));
});

// 点列を作る。f(t) は t=0..1 で [x, y] を返す
const path = (f, n = 200) => Array.from({ length: n + 1 }, (_, i) => [...f(i / n), 0.5]).flat();
const zig = t => 1 - Math.abs(((t % 2) + 2) % 2 - 1); // 0→1→0の往復
// (100,100)から幅20・高さ25の「文字」を4つ並べた単語
const word = [0, 1, 2, 3].flatMap(i => [
  { pts: path(t => [102 + i * 25, 100 + 25 * t], 20) },
  { pts: path(t => [102 + i * 25 + 18 * t, 112], 20) },
]);
const erased = (f, strokes = word) => scribbled(path(f), strokes).size;

test('ぐちゃぐちゃ書きは下の文字を消す', () => {
  assert.equal(erased(t => [95 + 110 * zig(t * 6), 98 + 28 * t]), 8, '横に往復');
  assert.equal(erased(t => [95 + 110 * t, 98 + 28 * zig(t * 12)]), 8, '縦に往復しながら横へ');
  assert.equal(erased(t => [95 + 100 * t + 9 * zig(t * 14), 98 + 28 * zig(t * 14)]), 8, '斜めに往復');
  assert.equal(erased(t => [105 + 90 * t + 12 * Math.cos(t * 50), 112 + 15 * Math.sin(t * 50)]), 8, 'ぐるぐる巻き');
  assert.equal(erased(t => [98 + 25 * zig(t * 6), 98 + 28 * t]), 2, '1文字だけ');
});

test('ふつうの書き込みでは消えない', () => {
  const over = f => assert.equal(erased(f), 0, String(f));
  over(t => [150 + 65 * Math.cos(t * 19), 112 + 24 * Math.sin(t * 19)]); // 単語を3重丸
  over(t => [95 + 110 * t, 112 + 18 * Math.sin(t * 20)]);                 // 波線
  over(t => [95 + 110 * t, 112]);                                       // 取り消し線
  over(t => [95 + 110 * zig(t * 6), 112 + 2 * t]);                       // 同じ線をなぞって太く
  over(t => [95 + 110 * zig(t * 6), 95 + 45 * zig(t * 6) + 2 * t]);      // 同上、斜め
  over(t => [100 + 20 * t, 100 + 25 * zig(t * 4)]);                      // w
  over(t => [95 + 110 * zig(t * 6), 160 + 28 * t]);                      // 何もない所の塗り
  const one = [{ pts: path(t => [100 + 9 * Math.cos(t * 5), 100 + 12 * Math.sin(t * 5)], 30) }];
  assert.equal(erased(t => [100 + 18 * Math.cos(t * 13), 100 + 18 * Math.sin(t * 13)], one), 0, '1文字を2重丸');
  const line = [{ pts: path(t => [50 + 500 * t, 126], 100) }];
  assert.equal(erased(t => [95 + 110 * zig(t * 6), 98 + 28 * t], line), 0, '少し重なっただけの長い下線');
});

test('バックアップの往復と、壊れたファイルの拒否', () => {
  const ok = {
    app: 'token-note', usage: newUsage(),
    books: [{ id: 'b', title: '数学', updated: 1, tokens: 5, pages: ['p'] }],
    pages: [{ id: 'p', tokens: 5, strokes: [{ pen: 'ball', color: '#000', pts: [1, 2, 0.5] }] }],
  };
  const r = parseBackup(JSON.stringify(ok));
  assert.equal(r.books[0].title, '数学');
  assert.deepEqual([...r.pages[0].strokes[0].pts], [1, 2, 0.5]);
  assert.throws(() => parseBackup('{}'));
  assert.throws(() => parseBackup(JSON.stringify({ ...ok, pages: [] })));
  ok.pages[0].strokes[0].pts = [1, 2];
  assert.throws(() => parseBackup(JSON.stringify(ok)));
});

test('書き進む向き: 横書きは右、縦書きは左（行の並び）。改行や、字の中の左払いでは変わらない', () => {
  const lines = (n, at) => Array.from({ length: n }, (_, i) => at(i)), word = [[0, 0, 24], [6, 4, 26], [-5, 10, 22]]; // 1字3画
  const across = (dir, per) => lines(24, i => { const c = Math.floor(i / 3), [x, y, z] = word[i % 3]; return [400 + dir * (c % per) * 34 + x, 100 + Math.floor(c / per) * 48 + y, z]; });
  const down = lines(24, i => { const c = Math.floor(i / 3), [x, y, z] = word[i % 3]; return [700 - Math.floor(c / 6) * 48 + x, 100 + (c % 6) * 34 + y, z]; });
  for (const old of [1, -1]) {
    for (const per of [8, 4, 3]) { assert.equal(flowOf(across(1, per), old), 1, `右へ ${per}字ずつ`); assert.equal(flowOf(across(-1, per), old), -1, `左へ ${per}字ずつ`); }
    assert.equal(flowOf(down, old), -1, '縦書き');
    assert.equal(flowOf(word, old), old, '1字だけでは決めない');
    assert.equal(flowOf([], old), old);
  }
});

test('演出用の線の形: 等間隔にならし、書いた順と向きを保つ', () => {
  const line = resample([[0, 0], [3, 0], [40, 0], [100, 0]], 1000, 11);
  assert.equal(line.length, 11);
  line.forEach(([x, y], i) => assert.ok(Math.abs(x - i * 10) < 1e-6 && y === 0, `${i}: ${x}`));
  assert.deepEqual(resample([[0, 0], [100, 0]], 50, 6)[0].map(Math.round), [50, 0]); // 長い線は終わりだけ
  assert.equal(heading(line, 5), 0);
  assert.equal(heading(line.toReversed(), 5), Math.PI); // 右から左へ書けば逆向き
  const ring = resample(Array.from({ length: 41 }, (_, i) => [50 * Math.cos(i / 40 * Math.PI * 2), 50 * Math.sin(i / 40 * Math.PI * 2)]), 1000, 14);
  assert.ok(Math.abs(heading(ring, 5) - Math.PI / 2) < 0.9, String(heading(ring, 5)));
  assert.deepEqual(resample([[7, 7]], 100, 3), [[7, 7], [7, 7], [7, 7]]);
});

test('技のダメージ: 大技 > 全画面 > ほか。書いた線の長さは増えない', () => {
  for (const wrote of [0, 100, 400, 5000]) assert.ok(damage('grand', wrote) > damage('wide', wrote) && damage('wide', wrote) > damage('small', wrote));
  const u = newUsage();
  spend(u, 'ball', 100, 0.5, T0);
  const { total, mm } = u;
  drain(u, 'skill', 1500, T0);
  near(u.total, total + 1500); near(u.five.used, u.total); near(u.week.used, u.total); near(u.byPen.skill, 1500);
  assert.equal(u.mm, mm);
});

test('演出は60Hzなら毎コマ、120Hzなら1つおき。同じコマの呼び出しはそろう', () => {
  const count = hz => { const p = pace(); let n = 0; for (let i = 0; i < hz; i++) { const at = i * 1000 / hz, a = p(at); assert.equal(p(at), a); n += a; } return n; };
  assert.equal(count(60), 60); assert.equal(count(120), 60);
});

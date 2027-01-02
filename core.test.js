// 実行: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { newUsage, renew, spend, drain, damage, roll, hits, cut, inside, shape, straighten, scribbled, scribbling, parseBackup, WINDOWS, resample, heading, flowOf, pace, seat, rubber, unrubber, coast, speed, steady, slack, push, sharpen, widthOf, onFrame, offFrame } from './core.js';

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

test('追加使用量は上限を超えた分だけで、二重に数えない。5時間枠を使い切ると回復まで5時間も週も進まない', () => {
  const u = newUsage();
  u.max = { five: 300, week: 600 };
  spend(u, 'ball', A4, 0.5, T0);
  assert.equal(u.extra, 0);
  spend(u, 'ball', A4, 0.5, T0);
  near(u.five.used, 300); near(u.week.used, 300); near(u.extra, 120);
  spend(u, 'ball', A4, 0.5, T0);
  near(u.five.used, 300); near(u.week.used, 300); near(u.extra, 330); // 5時間枠も週枠も300で止まる
  // 5時間たって回復すると、また週枠も進む
  spend(u, 'ball', A4, 0.5, T0 + WINDOWS.five);
  near(u.five.used, 210); near(u.week.used, 510); near(u.extra, 330);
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

test('ぐちゃぐちゃ消しは、3往復目までに気づく。1本の線では気づかない', () => {
  const zig = (rows, gap) => Array.from({ length: rows * 10 }, (_, i) => { const r = Math.floor(i / 10), k = i % 10 * 9; return [r % 2 ? 90 - k : k, r * gap + k * gap / 90, 0]; }).flat();
  for (const gap of [4, 6, 9]) assert.ok(scribbling(zig(2, gap)), `間隔 ${gap}`);
  assert.equal(scribbling(zig(1, 4)), false);
});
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

test('太さを選ぶと、その分だけ消費も変わる', () => {
  const u = newUsage();
  near(spend(u, 'ball', A4, 0.5, T0, 1.6), 336);
  near(spend(u, 'marker', A4, 0.5, T0), 420);
});

test('なぞった所だけ消す: 点の少ない直線も途中で切れ、残りは動かない', () => {
  const parts = cut(Float32Array.from([0, 0, 0.5, 100, 0, 0.5]), 50, 0, 10);
  assert.equal(parts.length, 2);
  assert.ok(Math.abs(parts[0].at(-3) - 39) < 2 && Math.abs(parts[1][0] - 61) < 2, parts.map(p => [p[0], p.at(-3)]).join());
  assert.equal(parts[0][0], 0); assert.equal(parts[1].at(-3), 100);
  assert.equal(cut([0, 0, 0.5, 100, 0, 0.5], 50, 30, 10), null);
  assert.deepEqual(cut([0, 0, 0.5, 5, 0, 0.5], 2, 0, 10), []);
});

test('投げ縄の内と外', () => {
  const U = [0, 0, 90, 0, 90, 90, 60, 90, 60, 30, 30, 30, 30, 90, 0, 90]; // 凹んだ囲み
  assert.ok(inside(U, 15, 60) && inside(U, 75, 60) && inside(U, 45, 15));
  assert.ok(!inside(U, 45, 60) && !inside(U, 120, 15));
});

test('図形の補正: 直線・丸・三角・四角だけを直し、字は直さない', () => {
  let seed = 1; const shake = () => ((seed = seed * 16807 % 2147483647) / 2147483647 - 0.5) * 4;
  const poly = (...C) => C.flatMap(([x, y], i) => (i ? Array.from({ length: 30 }, (_, j) => { const [a, b] = C[i - 1], t = (j + 1) / 30; return [a + (x - a) * t + shake(), b + (y - b) * t + shake(), 0.5]; }).flat() : [x, y, 0.5]));
  const round = (rx, ry, turn = 0) => path(t => { const x = rx * Math.cos(t * 6.4), y = ry * Math.sin(t * 6.4); return [200 + x * Math.cos(turn) - y * Math.sin(turn) + shake(), 200 + x * Math.sin(turn) + y * Math.cos(turn) + shake()]; }, 60);
  const line = shape(poly([10, 10], [200, 16]));
  assert.equal(line.length, 6); assert.equal(line[1], line[4], '水平にそろう');
  assert.equal(shape(poly([50, 10], [120, 120], [5, 110], [52, 14])).length / 3, 8, '三角');
  const box = shape(poly([10, 10], [160, 14], [155, 90], [12, 88], [12, 14]));
  assert.equal(box.length / 3, 10, '四角'); assert.equal(new Set(box.filter((_, i) => i % 3 === 0)).size, 2, '四角の辺は垂直');
  const ring = shape(round(60, 56)), r = ring.flatMap((v, i) => (i % 3 ? [] : [Math.hypot(v - 200, ring[i + 1] - 200)]));
  assert.ok(Math.max(...r) - Math.min(...r) < 6, '丸に近ければ正円');
  assert.ok(shape(round(90, 40)), 'だ円');
  for (const [name, p] of [['かぎ形', poly([10, 10], [100, 10], [100, 100])], ['五角形', poly([100, 10], [190, 75], [155, 180], [45, 180], [10, 75], [100, 12])], ['字の1画', poly([10, 10], [40, 12])], ['波線', path(t => [100 + 200 * t, 100 + 20 * Math.sin(t * 20)])], ['点', [5, 5, 0.5]]]) assert.equal(shape(p), null, name);
  assert.deepEqual(straighten(0, 0, 3, 100), [0, 100]); assert.deepEqual(straighten(0, 0, 50, 100), [50, 100]);
});

test('バックアップに、用紙・写真・テープ・太さが残る。前の版のバックアップも読める', () => {
  const pages = [{ id: 'p', tokens: 0, paper: 'dots', bg: 'i', strokes: [{ pen: 'photo', color: '#000', img: 'i', pts: [0, 0, 0, 9, 9, 0] }, { pen: 'tape', color: '#f00', w: 1.6, open: true, pts: [0, 0, 1, 9, 0, 1] }] }];
  const file = { app: 'token-note', books: [{ id: 'b', title: 'x', pages: ['p'], last: 'p' }], pages, images: [{ id: 'i', data: btoa('jpg') }] }, r = parseBackup(JSON.stringify(file));
  assert.equal(r.pages[0].paper, 'dots'); assert.equal(r.pages[0].bg, 'i'); assert.equal(r.pages[0].strokes[0].img, 'i'); assert.equal(r.books[0].last, 'p');
  assert.deepEqual([r.pages[0].strokes[1].w, r.pages[0].strokes[1].open], [1.6, true]);
  assert.equal(String.fromCharCode(...new Uint8Array(r.images[0].buf)), 'jpg');
  assert.throws(() => parseBackup(JSON.stringify({ ...file, pages: [{ id: 'p', strokes: [{ pen: 'photo', pts: [0, 0, 0] }] }] })));
  const old = parseBackup(JSON.stringify({ app: 'token-note', books: [], pages: [{ id: 'p', strokes: [] }] }));
  assert.equal(old.pages[0].paper, 'grid'); assert.deepEqual(old.images, []);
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

test('描画は1つの流れにまとまり、120Hzの画面でも毎秒60回。頼まれなければ止まる', async () => {
  const old = globalThis.requestAnimationFrame; let now = performance.now(), asked = [], a = 0, b = 0;
  globalThis.requestAnimationFrame = f => asked.push(f);
  const sleep = ms => new Promise(r => setTimeout(r, ms)), frame = async () => { now += 1000 / 120; await sleep(Math.max(0, now - performance.now())); const list = asked; asked = []; for (const f of list) f(now); };
  let due = true; const A = () => { a++; if (due) onFrame(A); }, B = () => { b++; if (due) onFrame(B); };
  onFrame(A); onFrame(A); onFrame(B);
  assert.equal(asked.length, 1, '予約は1つ');
  for (let i = 0; i < 24; i++) await frame();
  assert.ok(a >= 6 && a <= 13, `120Hzで24コマ → ${a}回`); assert.equal(a, b);
  due = false; for (let i = 0; i < 6; i++) await frame();
  assert.equal(asked.length, 0); onFrame(A); offFrame(A); const n = a; for (let i = 0; i < 4; i++) await frame(); assert.equal(a, n, '取り消せる');
  globalThis.requestAnimationFrame = old;
});

test('コンボの数字は、邪魔なときだけ、空いた所へ動く', () => {
  const W = 1000, H = 700, w = 220, h = 190, ink = boxes => (x, y, w, h) => boxes.reduce((n, [a, b, c, d]) => n + Math.max(0, Math.min(x + w, c) - Math.max(x, a)) * Math.max(0, Math.min(y + h, d) - Math.max(y, b)), 0) / w / h;
  const free = ink([]), home = [780, 0], pen = (x, y) => ({ x, y, flow: 1 });
  assert.deepEqual(seat(free, W, H, w, h, home, pen(100, 60)), home, '離れて書いている間は動かない');
  const away = seat(free, W, H, w, h, home, pen(740, 60));
  assert.ok(away[1] > 60 + 110 || away[0] > 740 + 90, `ペンが来たら、書く行から外れる ${away}`);
  const text = ink([[40, 0, 1000, 480]]), [x, y] = seat(text, W, H, w, h, home, pen(500, 470));
  assert.equal(text(x, y, w, h), 0, '字のない所を選ぶ');
  assert.ok(x >= 0 && y >= 0 && x + w <= W && y + h <= H);
  const full = ink([[0, 0, W, H]]), here = [400, 300];
  assert.deepEqual(seat(full, W, H, w, h, here, pen(10, 10)), here, 'どこも空いていなければ、うろうろしない');
  assert.deepEqual(seat(free, W, H, w, h, [900, 650], null), [W - w, H - h], '桁が増えたら内側へ戻す');
});

test('スクロールの勢い: 滑ってから止まり、端では跳ね返って戻る', () => {
  const run = (p, v, range) => { let far = p; for (let t = 0; t < 4000; t += 16) { [p, v] = coast(p, v, range, 16); far = Math.min(far, p); } return [p, v, far]; };
  const [p, v] = run(0, -2, [-1e5, 0]);
  assert.ok(Math.abs(p + 1000) < 5 && Math.abs(v) < 0.001, '速さ2なら、約1000px滑って止まる');
  assert.ok(Math.abs(coast(0, -2, [-1e5, 0], 32)[0] - coast(...coast(0, -2, [-1e5, 0], 16), [-1e5, 0], 16)[0]) < 1e-9, 'コマの間隔が変わっても同じ所に着く');
  const [end, , far] = run(-300, -4, [-500, 0]);
  assert.ok(Math.abs(end + 500) < 0.5 && far < -520 && far > -800, '端を少し越えて、端に戻る');
  assert.ok(rubber(200, 700) < 120 && rubber(1e6, 700) < 700, '端を越えると重くなる');
  assert.ok(Math.abs(unrubber(rubber(200, 700), 700) - 200) < 1e-6);
});
test('指を離した速さ', () => {
  const t = Array.from({ length: 20 }, (_, i) => [i * 10, 0, i * 20]);
  assert.deepEqual(speed(t, 195), [0, 2]);
  assert.deepEqual(speed(t, 260), [0, 0], '止めてから離したら滑らない');
  assert.deepEqual(speed([[0, 0, 0]], 5), [0, 0]);
});

test('手ぶれ補正は震えを減らし、0なら何も変えない', () => {
  const draw = (v, step, f = x => Math.sin(x * 1.2) * 1.5) => { // 5pxごとに震える横線
    const a = { x: 0, y: f(0), rx: 0, ry: f(0) }, ys = [];
    for (let x = step; x <= 300; x += step) { steady(a, x, f(x), slack(v)); if (x > 100) ys.push(a.y); }
    return { a, high: Math.max(...ys) };
  };
  const [none, low, half, full] = [0, 30, 60, 100].map(v => draw(v, 0.5).high);
  assert.ok(none > 1.49 && low < 0.8 && half < low * 0.7 && full < half, [none, low, half, full].join());
  near(draw(0, 0.5).a.x, 300);
  const flat = [1, 30].map(s => draw(100, s, () => 7).a); // 点の細かさが違っても、遅れは同じ
  assert.ok(flat.every(a => Math.abs(a.x - 288) < 1e-3)); near(flat[0].y, 7);
  const a = { x: 3, y: 4, rx: 5, ry: 6 }; steady(a, 5, 6, 10); assert.deepEqual(a, { x: 3, y: 4, rx: 5, ry: 6 }); // 止まっている間は動かない
});

test('筆圧の効きと先のとがり', () => {
  assert.deepEqual([0, 0.3, 1].map(p => push(p, 50)), [0, 0.3, 1]);
  assert.deepEqual([push(0.1, 0), push(1, 100), push(0, 100)], [0.5, 1, 0]);
  const pts = Float32Array.from(Array.from({ length: 41 }, (_, i) => [i * 5, 0, 0.5]).flat()), p = sharpen(pts, 'brush', 1, 100), w = i => widthOf('brush', p[i * 3 + 2]);
  assert.deepEqual([w(0), w(20), w(40), p[60]], [0.25, 7.5, 0.25, 100]);
  assert.ok(w(2) < w(5) && pts[2] === 0.5); // 元の線は書き換えない
  assert.equal(sharpen(pts, 'ball', 1, 100), pts);
  assert.equal(sharpen(pts, 'brush'), pts);
  assert.ok(sharpen([1, 1, 0.5, 1, 1, 0.5], 'brush', 1, 100).every(Number.isFinite)); // 長さ0
});

test('トークン倍率: 書いた分にそのまま掛かる。前の版の上限は、変えていない人だけ60万と300万になる', () => {
  const a = newUsage(), b = { ...newUsage(), rate: 2 };
  spend(a, 'ball', 100, 0.5, 1e12); spend(b, 'ball', 100, 0.5, 1e12);
  assert.equal(b.five.used, a.five.used * 2); assert.equal(b.mm, a.mm);
  assert.deepEqual(renew({ total: 5, max: { five: 88000, week: 440000 } }), { total: 5, rate: 1, max: { five: 600000, week: 3000000 } });
  assert.deepEqual(renew({ max: { five: 50000, week: 440000 } }).max, { five: 50000, week: 3000000 });
  const now = { rate: 1, max: { five: 88000, week: 440000 } }; assert.equal(renew(now), now); // いまの版で選んだ値は変えない
  const back = u => parseBackup(JSON.stringify({ app: 'token-note', books: [], pages: [], usage: u })).usage;
  assert.deepEqual([back({ rate: 2, five: { start: 1, used: 2, got: 3 } }).rate, back({ rate: 99 }).rate, back({ five: { start: 1, used: 2, got: 3 } }).five.got, back({ max: { five: 88000 } }).max.five], [2, 1, 3, 600000]);
});

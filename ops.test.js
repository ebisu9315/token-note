import test from 'node:test';
import assert from 'node:assert/strict';
import { OPERATORS, JOBS, FORMS, SLOTS, SQUADS, deck, level, tidy, assign } from './ops.js';
import { KIND } from './gl.js';
import { heading } from './core.js';
import { SCENES, REST, draw, drawTrail, length, peak } from './scenes.js';

// 描かれる部品を記録するだけの偽の描画先
function fake() {
  const log = [];
  return [{ add: (kind, x, y, w, h, rot, ch, p = {}, k = 1) => {
    const nums = [kind, x, y, w, h, rot, ...ch, ...Object.values(p), k];
    assert.ok(nums.every(Number.isFinite), `部品${kind}: ${JSON.stringify([x, y, w, h, rot, ch, p, k])}`);
    if (Math.abs(w) > 0.2 && Math.abs(h) > 0.1 && k > 0.004 && !(p.ero >= 1)) log.push(nums.map(v => v.toFixed(2)).join());
  }, ripple() {} }, log];
}
const place = { x: 400, y: 600, gx: 560, gy: 500 }, SCREEN = [0, 0, 1000, 1300];

test('全員の全スキル・全型が描けて、どれも別の絵になり、多すぎず、時間内に消える', () => {
  let n = 0, most = 0;
  for (const [op, o] of Object.entries(OPERATORS)) {
    assert.ok(JOBS[o.job] && o.write.length >= 5 && o.limit && o.pal.length === 3, op);
    assert.ok(SCENES[op].cast.length === o.skills.length && SCENES[op].pal.length === 7, op);
    const seen = new Set();
    o.skills.forEach(([name], skill) => {
      for (let form = 0; form < FORMS; form++) {
        const k = { op, skill, form, seed: 5 }, all = [];
        for (let t = 0.02; t < length(k); t += 0.05) { const [g, log] = fake(); draw(g, k, place, t); all.push(...log); most = Math.max(most, log.length); }
        assert.ok(all.length > (skill ? 60 : 12), `${op} ${name} 型${form}: ${all.length}個`);
        const [g, last] = fake(); draw(g, k, place, length(k) - 0.01);
        assert.ok(last.length < 40, `${name} 型${form}: 終わりに${last.length}個残っている`);
        if (skill) for (const grand of [false, true]) { // 画面全体の演出。最後のスキルと、ペンが止まったときの大技は、広い範囲を使う
          let wide = 0;
          for (let t = 0.02; t < length(k); t += 0.05) { const [g, log] = fake(); draw(g, k, { ...place, grand }, t, 1, SCREEN); most = Math.max(most, log.length); if (t > 0.3 && t < 1.4) { const xs = log.map(l => +l.split(',')[1]), ws = log.map(l => Math.abs(+l.split(',')[3])); wide = Math.max(wide, ...xs.map((x, i) => x + ws[i])) - 0; } }
          const [g, last] = fake(); draw(g, k, { ...place, grand }, length(k) - 0.001, 1, SCREEN);
          assert.ok(wide > 900 && last.length < 40, `${op} ${name} 型${form}: 右端${wide.toFixed()}、終わりに${last.length}個`);
        }
        seen.add(all.join());
        n++;
      }
    });
    assert.equal(seen.size, o.skills.length * FORMS, op);
    const [g, log] = fake();
    for (let i = 0; i < 40; i++) drawTrail(g, op, { x: 10 * i, y: 5, a: 0.3, i }, 0.2);
    assert.ok(log.length > 40, op);
    const [g2, gone] = fake();
    for (let i = 0; i < 40; i++) drawTrail(g2, op, { x: 10 * i, y: 5, a: 0.3, i }, 1);
    assert.equal(gone.length, 0, `${op}: 書いた跡が1秒で消えない`);
  }
  for (const rest in REST) { const [g, log] = fake(); draw(g, { rest, form: 0, seed: 1 }, place, 0.4); assert.ok(log.length, rest); }
  assert.ok(n >= 200 && most < 1500, `${n}種類、最大${most}個`);
});

test('技は途中に山場があり、そのあとは薄れていく（同じ強さで居座らない）', () => {
  for (const [op, o] of Object.entries(OPERATORS)) for (let skill = 1; skill < o.skills.length; skill++) for (let form = 0; form < FORMS; form++) {
    const k = { op, skill, form, seed: 5 }, light = t => { // 部品の強さ×面積の合計
      let sum = 0;
      draw({ add: (kind, x, y, w, h, rot, ch, { ero = 0 } = {}, e = 1) => { if (w && h) sum += Math.max(0, e) * (1 - Math.min(1, ero)) * ch.reduce((a, b) => a + b) * Math.sqrt(Math.abs(w * h)); }, ripple() {} }, k, place, t);
      return sum;
    };
    const top = Math.max(...Array.from({ length: 24 }, (_, i) => light(0.2 + i * 0.05))), name = `${o.name} ${o.skills[skill][0]} 型${form + 1}`;
    assert.ok(peak(k) <= 1.2, `${name}: 山場が${peak(k)}秒と遅い`);
    assert.ok(light(length(k) - 0.4) < top * 0.5, `${name}: 終わりぎわの強さが山場の${(light(length(k) - 0.4) / top * 100).toFixed()}%`);
  }
});

test('大きな技は書き進む向きに逆らわない。左へ書くときは左右が裏返る', () => {
  const line = (x, y) => Array.from({ length: 14 }, (_, i) => [400 + x * i / 13, 540 + y * i / 13]);
  for (const path of [line(100, 0), line(0, 100), line(-80, 100)]) for (const [op, o] of Object.entries(OPERATORS)) for (let skill = 1; skill < o.skills.length; skill++) for (let form = 0; form < FORMS; form++) for (const screen of [null, SCREEN]) {
    const k = { op, skill, form, seed: 5 }, [x, y] = path.at(-1), c = { grand: true, x, y, gx: Math.max(...path.map(p => p[0])) + 140, gy: 500, path, a: heading(path, 12), glyph: [path.map(([X, Y]) => [(X - 400) / 100, (Y - 590) / 100])] };
    let prev = new Map(), fore = 0, back = 0; // 大きな部品1つずつの、前後への動き×明るさ
    for (let t = 0.24; t < length(k); t += 1 / 60) {
      const now = new Map(), n = {};
      draw({ add: (kind, X, Y, w, h, rot, ch, { seed, spin = 0, p0 = 0, p2 = 0, ero = 0 } = {}, e = 1) => {
        const light = Math.max(0, e) * (1 - Math.min(1, ero)) * ch.reduce((a, b) => a + b) * Math.sqrt(Math.abs(w * h)), a = spin + Math.sign(p2) * p0 * Math.PI * 2;
        if (seed === undefined || light < 8 || Math.max(Math.abs(w), Math.abs(h)) < 35 || kind === KIND.glow) return;
        const id = [kind, seed, ...ch].join(), i = n[id] = (n[id] ?? 0) + 1;
        now.set(id + i, [kind === KIND.arc ? X + Math.cos(rot) * Math.cos(a) * w - Math.sin(rot) * Math.sin(a) * h : X, light]); // 弧は刃先を見る
      }, ripple() {} }, k, c, t, 1, screen);
      for (const [id, [X, light]] of now) { const d = X - prev.get(id)?.[0]; if (Math.abs(d) < 150) { if (d > 0) fore += d * light / 100; else back -= d * light / 100; } }
      prev = now;
    }
    assert.ok(back < 100 + fore * 0.25, `${o.name} ${o.skills[skill][0]} 型${form + 1}${screen ? '（画面全体）' : ''}: 後ろへ${back.toFixed()}、前へ${fore.toFixed()}`);
  }
  const all = (flow, screen) => { const out = [], m = v => flow * v; draw({ add: (kind, x, y, w, h) => out.push([m(x), y, Math.abs(w), h].map(v => v.toFixed(3)).join()), ripple() {} }, { op: 'chen', skill: 3, form: 0, seed: 5 }, { x: m(300), y: 500, gx: m(440), gy: 460, a: flow > 0 ? 0.3 : Math.PI - 0.3, path: line(-90, 40).map(([x, y]) => [m(x), y]), glyph: [[[m(-0.5), 0], [m(0.5), 0.2]]], flow }, 0.6, 1, screen); return out; };
  assert.deepEqual(all(-1), all(1));
  assert.deepEqual(all(-1, [-1000, 0, 1000, 1300]), all(1, SCREEN)); // 左へ書くときの画面は、-1000〜0 を裏返したもの
});

test('山札: 引き切るまで同じ演出は出ず、切れ目でも同じスキルが続かない', () => {
  for (const op in OPERATORS) {
    assert.equal(new Set(deck(op).map(x => `${x.skill}-${x.form}`)).size, (OPERATORS[op].skills.length - 1) * FORMS);
    assert.ok(deck(op).every(x => x.skill)); // 通常攻撃は書き終わりに出すので、山には入れない
    if (OPERATORS[op].skills.length > 2) { const d = deck(op, null, Math.random, 1).reverse(); assert.ok(d.every((x, i) => (x.skill === 1) === (i % 2 === 0)), op); assert.ok(new Set(d.map(x => `${x.skill}${x.form}`)).size === (OPERATORS[op].skills.length - 1) * FORMS); } // 得意技は1回おき。ほかの技も全部出る
    if (OPERATORS[op].skills.length > 2) for (let i = 0; i < 50; i++) assert.notEqual(deck(op, { skill: 1 }).at(-1).skill, 1);
  }
});

test('編成: 初期値、壊れたデータ、入れ替え', () => {
  const first = tidy(null);
  assert.equal(first.list.length, SQUADS);
  assert.equal(first.list[0].filter(Boolean).length, SLOTS);
  assert.deepEqual(tidy(JSON.parse(JSON.stringify(first))), first);
  const odd = tidy({ sel: 9, names: ['', 3], list: [['chen', 'chen', '__proto__', 'nobody'], 'x'], times: { chen: '4', w: -3, amiya: 'x' } });
  assert.deepEqual([odd.sel, odd.list[0].slice(0, 4), odd.list[1].some(Boolean), odd.times.chen, odd.times.w, odd.times.amiya, odd.names[0]], [0, ['chen', null, null, null], false, 4, 0, 0, '編成1']);
  assert.ok(tidy({ list: [[], [], [], []] }).list[0].every(x => x === null)); // 全員外した編成が勝手に戻らない
  assert.deepEqual(assign(['a', 'b', null], 2, 'a'), [null, 'b', 'a']);
  assert.deepEqual(assign(['a', 'b', null], 1, 'a'), ['b', 'a', null]);
  assert.deepEqual(assign(['a', 'b', null], 0, null), [null, 'b', null]);
  assert.deepEqual([level(0), level(1), level(120), level(1e9)], [1, 2, 11, 90]);
});

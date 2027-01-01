import test from 'node:test';
import assert from 'node:assert/strict';
import { OPERATORS } from './ops.js';
import { STATS } from './stats.js';
import * as g from './growth.js';

const fresh = (raw = { lmd: 0 }, times) => g.load(raw, times), ids = Object.keys(OPERATORS);

test('隊員とボスの名前は日本名にそろえる。英字は、日本版でも英字の W と PRTS だけ', () => {
  const names = [...Object.values(OPERATORS).map(o => o.name), ...Object.values(g.RAIDS).map(r => r.boss)];
  assert.deepEqual(names.filter(n => /[A-Za-z]/.test(n.replace(/^(W|PRTS)(?![A-Za-z])/, ''))), []);
});

test('保存データ: 前の版の LV を引き継ぎ、壊れた値は直し、往復しても変わらない', () => {
  fresh(null, { chen: 120, w: 1e9 });
  assert.deepEqual([g.rank('chen'), g.rank('w').lv, g.rank('amiya').lv], [{ e: 0, lv: 11, exp: 0 }, 50, 1]);
  fresh({ lmd: -5, items: { 30012: 3.7, 99999: 4, x: 1 }, ranks: { kroos: [9, 999, 5], chen: [1, 'x', NaN], nobody: [1, 1, 1] }, hard: 99, op: { id: '1-8', hp: 9, max: 5, start: 1, end: 2 }, clears: { '1-8': [2, 60], zz: [1, 1] } });
  assert.deepEqual([g.depot.lmd, g.depot.items, g.depot.hard, g.depot.op, g.depot.clears], [0, { 30012: 3 }, 1, null, { '1-8': [2, 60] }]);
  assert.deepEqual([g.rank('kroos'), g.rank('chen')], [{ e: 1, lv: 55, exp: 0 }, { e: 1, lv: 1, exp: 0 }]);
  g.start('JT8-2', ['amiya'], 1000);
  const s = JSON.stringify(g.depot); fresh(JSON.parse(s)); assert.equal(JSON.stringify(g.depot), s);
});

test('LV: 経験値で上がり、上限で止まる。作戦記録と龍門幣は、使った分だけ減る', () => {
  fresh();
  assert.equal(g.gain('chen', 217), 2); assert.deepEqual(g.rank('chen'), { e: 0, lv: 3, exp: 0 });
  g.gain('chen', 1e9); assert.deepEqual(g.rank('chen'), { e: 0, lv: 50, exp: 0 }); assert.ok(g.full('chen') && !g.perfect('chen'));
  fresh({ lmd: 1e6, items: { 2004: 2, 2001: 1 } });
  const to = g.reachable('surtr'), p = g.plan('surtr', to);
  assert.ok(to > 15 && p.ok && !g.plan('surtr', to + 1).ok);
  assert.equal(g.feed('surtr', to + 1), 0); assert.equal(g.has(2004), 2); // 足りなければ、何も減らない
  const was = g.has(g.LMD); assert.equal(g.feed('surtr', to), to - 1); assert.equal(g.rank('surtr').lv, to);
  assert.equal(was - g.has(g.LMD), p.cost.at(-1)[1]); for (const [id, n] of p.cost.slice(0, -1)) assert.equal(g.has(id), { 2004: 2, 2001: 1 }[id] - n);
});

test('昇進: 上限の LV と素材がそろって初めてできる。全員が最後まで育ち、強さは下がらない', () => {
  fresh();
  g.gain('chen', 1e9); assert.ok(!g.promote('chen')); g.give(g.nextCost('chen')); assert.ok(g.promote('chen'));
  assert.deepEqual([g.rank('chen'), g.has(g.LMD), g.depot.items], [{ e: 1, lv: 1, exp: 0 }, 0, {}]);
  for (const op of ids) {
    fresh();
    let was = g.might(op);
    assert.deepEqual([was.pow, was.grace], [1, 0], op);
    for (;;) {
      g.gain(op, 1e9);
      const now = g.might(op); for (const k in now) assert.ok(k === 'sp' ? now[k] <= was[k] : now[k] >= was[k], `${op} ${k}`); was = now;
      if (!g.nextCost(op)) break;
      g.give(g.nextCost(op)); assert.ok(g.promote(op), op);
      assert.ok(g.might(op).pow >= was.pow - 1e-9, `${op}: 昇進で弱くなる`);
    }
    assert.ok(g.perfect(op) && g.rank(op).lv === g.CAPS[OPERATORS[op].star].at(-1) && was.pow > 1.5 && was.pow < 5, `${op} ×${was.pow}`);
  }
});

test('昇進の素材は、どれも作戦か加工で手に入る', () => {
  const got = new Set(Object.values(g.RAIDS).flatMap(r => r.drop.map(d => String(d[0]))));
  for (let n = -1; n !== got.size;) { n = got.size; for (const [id, [, l]] of Object.entries(g.RECIPES)) if (l.every(x => got.has(String(x[0])))) got.add(id); }
  for (const op of ids) for (const l of STATS[op].cost) for (const [id] of l) assert.ok(g.ITEMS[id] && got.has(String(id)), `${op}: ${g.ITEMS[id]}`);
  fresh({ lmd: 200, items: { 30012: 5 } }); assert.ok(g.craft(30013)); assert.deepEqual([g.depot.items, g.has(g.LMD)], [{ 30013: 1 }, 0]); assert.ok(!g.craft(30013));
  fresh(); const w = g.wants(['chen']); g.give(Object.entries(w).map(([id, n]) => [+id, n])); assert.deepEqual(g.wants(['chen']), {});
});

test('制限の報酬: 5分の1ごと、10分の1ごとに1つ。二重に渡さず、後ろほど珍しい', () => {
  fresh();
  const max = 600000, tier = id => g.ITEMS[id][1];
  assert.deepEqual(g.ladder('five', 119999, max, 0, ['chen']), { got: 0, out: [] });
  const a = g.ladder('five', 250000, max, 0, ['chen']); assert.deepEqual([a.got, a.out.length], [2, 2]); // 一気に越えても、抜けない
  assert.equal(g.ladder('five', 250000, max, a.got, ['chen']).out.length, 0);
  const all = g.ladder('five', 9e9, max, 0, ['chen']).out.map(l => tier(l[0][0])); assert.deepEqual(all, [2, 3, 3, 4, 5]);
  for (const l of g.ladder('week', 9e9, 1, 0, ['chen']).out) assert.ok(l[0][1] === 1 && g.info(l[0][0]));
  const need = g.wants(['chen']), five = g.ladder('five', 9e9, max, 4, ['chen']).out[0][0][0]; assert.ok(five in need || !Object.keys(need).some(id => tier(id) === 5)); // 編成の人に足りないものを優先
});

test('作戦: 弱点・形態・勝ち・初回の報酬・制限時間', () => {
  const team = ['chen', 'saria'];
  for (const r of Object.values(g.RAIDS)) {
    fresh(); g.start(r.id, team, 0);
    assert.ok(r.hp / 2000 < r.min * 0.9 && r.min >= 10 && r.drop.every(([id, n]) => g.ITEMS[id] && n >= 1), r.id); // ふつうの速さなら間に合う
    let forms = 0, end = '';
    while (end !== 'win') { end = g.hurt(r.hp / 20); forms += end === 'phase'; }
    const a = g.win(team, 90000); assert.equal(forms, r.phases - 1, r.id); assert.ok(a.first && a.sec === 90 && !g.depot.op);
    assert.equal(a.got.filter(([id]) => g.ITEMS[id]).length, (r.either ? 1 : r.drop.length) + 1, r.id);
    g.start(r.id, team, 0); while (g.hurt(r.hp) !== 'win'); assert.ok(!g.win(team, 80000).first); assert.deepEqual(g.depot.clears[r.id], [2, 80]);
  }
  fresh({ lmd: 0, hard: 2 }); assert.equal(g.start('1-8', team, 0).max, 12000); assert.equal(g.drops(g.RAIDS['1-8'])[0][1], 4);
  const r = g.RAIDS['1-8'], low = g.limit(r, ['saria']); g.gain('saria', 1e9); assert.ok(g.limit(r, ['saria']) > low && low > r.min * 60);
  assert.deepEqual([g.edge(r, false), g.edge(r, true), g.edge(undefined, true)], [1.3, 1, 1]);
  fresh(); assert.equal(g.speed(), 2000); for (let i = 0; i < 600; i++) g.tempo(2, 100); assert.ok(Math.abs(g.speed() - 3000) < 1);
});

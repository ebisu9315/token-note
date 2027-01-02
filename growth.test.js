import test from 'node:test';
import assert from 'node:assert/strict';
import { OPERATORS } from './ops.js';
import { STATS } from './stats.js';
import { GEAR } from './gear.js';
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

test('昇進・スキル・モジュールの素材は、どれも作戦か加工で手に入る', () => {
  const got = new Set(Object.values(g.RAIDS).flatMap(r => r.drop.map(d => String(d[0]))));
  for (let n = -1; n !== got.size;) { n = got.size; for (const [id, [, l]] of Object.entries(g.RECIPES)) if (l.every(x => got.has(String(x[0])))) got.add(id); }
  for (const op of ids) for (const l of [...STATS[op].cost, ...GEAR[op].all, ...GEAR[op].skills.flatMap(s => s.cost), ...GEAR[op].mods.flatMap(m => m.cost)]) for (const [id] of l) assert.ok(+id === g.LMD || (g.ITEMS[id] && got.has(String(id))), `${op}: ${id} ${g.ITEMS[id]}`);
  fresh({ lmd: 200, items: { 30012: 5 } }); assert.ok(g.craft(30013)); assert.deepEqual([g.depot.items, g.has(g.LMD)], [{ 30013: 1 }, 0]); assert.ok(!g.craft(30013));
  fresh(); for (let i = 0; i < 2; i++) g.give(Object.entries(g.wants(['chen'])).map(([id, n]) => [+id, n])); assert.deepEqual(g.wants(['chen']), {}); // 昇進の分、スキルの分の順に足りなくなる
});

test('スキル: LV7 まで共通で上げ、昇進2から1つずつ特化3まで。条件と素材がそろわないとできない', () => {
  for (const op of ids) {
    fresh(); const top = g.topRank(op), n = GEAR[op].skills.length;
    assert.equal(g.skillStep(op, 1), 1); assert.ok(!g.train(op, 0), op);
    for (let k = 0; k < 9; k++) { const c = g.skillCost(op, 0); if (c) { assert.ok(c.every(([, n]) => Number.isInteger(n) && n > 0)); g.give(c); } g.train(op, 0); }
    assert.equal(g.skillLv(op), 4); assert.match(g.skillGate(op, 0), /昇進1/); // 未昇進では LV4 まで
    g.depot.ranks[op] = [1, 1, 0]; g.give([...Object.keys(g.ITEMS).map(id => [+id, 999]), [g.LMD, 1e8]]);
    while (g.train(op, 0)); assert.equal(g.skillLv(op), 7); assert.ok(!g.train(op, 1), op);
    g.depot.ranks[op] = [top, 1, 0];
    for (let i = 1; i <= n; i++) { while (g.train(op, i)); assert.equal(g.mastery(op, i), top > 1 ? 3 : 0, op); assert.equal(g.skillCost(op, i), null); }
    const s = JSON.stringify(g.depot); fresh(JSON.parse(s)); assert.equal(JSON.stringify(g.depot), s);
  }
  fresh({ lmd: 0, skills: { chen: [99, -1, 'x', 9], kroos: [3, 3], zz: [1] } }); assert.deepEqual(g.depot.skills, { chen: [7, 0, 0, 3], kroos: [3, 0] });
});

test('モジュール: 昇進2の LV60 から。作ると付き、付け替えられ、強くなる', () => {
  for (const op of ids.filter(op => GEAR[op].mods.length)) {
    fresh(); g.depot.ranks[op] = [2, 59, 0]; g.give([...Object.keys(g.ITEMS).map(id => [+id, 999]), [g.LMD, 1e8]]); assert.ok(!g.build(op, 1));
    g.depot.ranks[op] = [2, 60, 0]; assert.equal(g.module(op), null); let was = g.might(op);
    for (let i = 1; i <= GEAR[op].mods.length; i++) {
      for (let k = 1; k <= 3; k++) { assert.ok(g.build(op, i), op); const m = g.module(op); assert.deepEqual([m.i, m.lv], [i, k]); assert.ok(!/undefined|NaN/.test(m.say), m.say); const now = g.might(op); for (const key of ['talent', 'grace', 'pow']) assert.ok(now[key] >= (k > 1 || i < 2 ? was[key] : 0) - 1e-9, `${op} ${m.type} ${key}`); was = now; }
      assert.ok(!g.build(op, i) && g.modCost(op, i) === null);
    }
    g.equip(op, 1); assert.equal(g.module(op).i, 1); const on = g.might(op).pow; g.equip(op, 0); assert.ok(g.module(op) === null && g.might(op).pow <= on);
  }
  assert.ok(ids.every(op => OPERATORS[op].star < 4 || GEAR[op].mods.length));
  fresh({ lmd: 0, mods: { chen: [2, 1, 0], surtr: [1, 7], kroos: [1, 1] } }); assert.deepEqual(g.depot.mods, { chen: [0, 1, 0], surtr: [1, 3] }); // 持っていないものは付けられない
});

test('足りない素材は、何に要るかも分かる。昇進 → スキル → モジュールの順', () => {
  fresh(); assert.ok(Object.values(g.lacks(['chen'])).some(x => x[1] === '昇進') && g.lacks(['chen'])[3301][1] === 'スキル');
  g.depot.ranks.chen = [2, 60, 0]; g.depot.skills.chen = [7, 0, 0, 3]; const l = g.lacks(['chen']); assert.ok(Object.values(l).every(x => x[1] !== '昇進')); assert.equal(l[3401][1], 'モジュール'); assert.equal(l[3303][1], 'スキル');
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
    assert.ok(r.hp / 2000 < r.min * 0.9 && r.min >= 10 && r.drop.every(([id, n]) => g.info(id) && n >= 1), r.id); // ふつうの速さなら間に合う
    let forms = 0, end = '';
    while (end !== 'win') { end = g.hurt(r.hp / 20); forms += end === 'phase'; }
    const a = g.win(team, 90000); assert.equal(forms, r.phases - 1, r.id); assert.ok(a.first && a.sec === 90 && !g.depot.op);
    assert.equal(a.got.filter(([id]) => g.ITEMS[id]).length, (r.either ? 1 : r.drop.filter(([id]) => g.ITEMS[id]).length) + 1, r.id);
    assert.deepEqual(a.got.filter(([id]) => id === g.LMD), [[g.LMD, r.kind === 'gold' ? r.drop[0][1] : r.hp / 4]], r.id); // 龍門幣は1回だけ渡す
    if (r.kind === 'exp') assert.deepEqual(a.got.filter(([id]) => g.CARDS[id]), r.drop, r.id); // 作戦記録は1回だけ渡す
    g.start(r.id, team, 0); while (g.hurt(r.hp) !== 'win'); assert.ok(!g.win(team, 80000).first); assert.deepEqual(g.depot.clears[r.id], [2, 80]);
  }
  fresh({ lmd: 0, hard: 2 }); assert.equal(g.start('1-8', team, 0).max, 12000); for (const h of [1.25, 1.5, 2, 3, 4]) assert.ok(g.bounty(h) > h); for (const h of [0.25, 0.5, 0.75]) assert.ok(g.bounty(h) < h); // 上げるほど得、下げるほど損
  const coin = g.sources(g.LMD); assert.deepEqual(coin.map(r => r.id), ['CE-1', 'CE-3', 'CE-6']); coin.reduce((a, r) => { const v = r.drop[0][1] / r.hp; assert.ok(v > a, r.id); return v; }, 1 / 4); // 龍門幣の作戦は、上の級ほど割がよい
  const tapes = Object.values(g.RAIDS).filter(r => r.kind === 'exp'); assert.deepEqual(tapes.map(r => r.id), ['LS-1', 'LS-3', 'LS-6']); tapes.reduce((a, r) => { const v = r.drop.reduce((s, [id, n]) => s + g.CARDS[id][2] * n, 0) / r.hp; assert.ok(v > a, r.id); return v; }, 0.4); // 作戦記録の作戦は、上の級ほど割がよい
  for (const id of Object.keys(g.CARDS)) assert.ok(g.sources(id).length > 0, id); // どの作戦記録を押しても、作戦に出られる
  const beat = (hard, roll) => { fresh({ lmd: 0, hard }); g.start('1-8', team, 0); while (g.hurt(1e4) !== 'win'); return g.win(team, 9000, () => roll); };
  assert.deepEqual(beat(4, 0).got[0], [30032, 16]); assert.deepEqual([beat(0.25, 0.5).got.some(x => x[0] === 30032), g.depot.clears['1-8'], g.has(g.LMD)], [false, undefined, 94]); assert.ok(beat(0.5, 0.6).got[0][1] === 1 && !beat(0.5, 0.6).first);
  const r = g.RAIDS['1-8'], low = g.limit(r, ['saria']); g.gain('saria', 1e9); assert.ok(g.limit(r, ['saria']) > low && low > r.min * 60);
  assert.deepEqual([g.edge(r, false), g.edge(r, true), g.edge(undefined, true)], [1.3, 1, 1]);
  fresh(); assert.equal(g.speed(), 2000); for (let i = 0; i < 600; i++) g.tempo(2, 100); assert.ok(Math.abs(g.speed() - 3000) < 1);
});

test('並び替え: レベル・レア度・出番・職業・名前の昇順降順と、編成中の先頭固定', () => {
  fresh({ ranks: { kroos: [1, 55, 0], chen: [2, 1, 0], surtr: [1, 80, 0], amiya: [0, 50, 0] } });
  const sample = ['amiya', 'kroos', 'surtr', 'chen'];
  // レベル順は昇進段階 → LV の順。同じならレア度が高いほうが先
  assert.deepEqual(g.sortOps(sample, { by: 'lv', desc: true }), ['chen', 'surtr', 'kroos', 'amiya']);
  assert.deepEqual(g.sortOps(sample, { by: 'lv', desc: false }), ['amiya', 'kroos', 'surtr', 'chen']);
  // 同じ LV 同士はレア度が高いほうが先
  fresh();
  assert.deepEqual(g.sortOps(['kroos', 'amiya', 'chen'], { by: 'lv', desc: true }), ['chen', 'amiya', 'kroos']);
  // レア度順（昇順・降順）
  fresh({ ranks: { chen: [2, 10, 0], surtr: [0, 1, 0] } });
  assert.deepEqual(g.sortOps(['kroos', 'surtr', 'amiya', 'chen'], { by: 'star', desc: true }), ['chen', 'surtr', 'amiya', 'kroos']);
  assert.deepEqual(g.sortOps(['kroos', 'surtr', 'amiya', 'chen'], { by: 'star', desc: false }), ['kroos', 'amiya', 'chen', 'surtr']);
  // 出番順
  assert.deepEqual(g.sortOps(sample, { by: 'use', desc: true, times: { kroos: 90, amiya: 30, chen: 5, surtr: 0 } }), ['kroos', 'amiya', 'chen', 'surtr']);
  assert.deepEqual(g.sortOps(sample, { by: 'use', desc: false, times: { kroos: 90, amiya: 30, chen: 5, surtr: 0 } }), ['surtr', 'chen', 'amiya', 'kroos']);
  // 職業順（先鋒→前衛→…→狙撃→術師）と名前順（五十音）
  assert.deepEqual(g.sortOps(['amiya', 'kroos', 'chen'], { by: 'job', desc: false }), ['chen', 'kroos', 'amiya']);
  assert.deepEqual(g.sortOps(['amiya', 'kroos', 'chen'], { by: 'job', desc: true }), ['amiya', 'kroos', 'chen']);
  assert.deepEqual(g.sortOps(['surtr', 'amiya', 'chen'], { by: 'name', desc: false }), ['amiya', 'surtr', 'chen']);
  assert.deepEqual(g.sortOps(['surtr', 'amiya', 'chen'], { by: 'name', desc: true }), ['chen', 'surtr', 'amiya']);
  // 編成中は先頭に固定（重複があっても最初の位置を守る）
  assert.deepEqual(g.sortOps(sample, { by: 'lv', desc: true, pin: ['amiya', 'kroos', 'amiya'] }), ['amiya', 'kroos', 'chen', 'surtr']);
});

test('ポーション: 5時間制限は加算（30分）、週制限は乗算（3時間・壊れ）。ランダム抽選・重ね掛け・期限・各効果への反映', () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} !== ${b}`);
  fresh();
  // 12種ずつそろっていて、ランダム抽選でそれぞれ出る
  const five = new Set(), week = new Set();
  for (let i = 0; i < 12; i++) {
    const a = g.brew('five', 1, () => i / 12)[0][0], b = g.brew('week', 1, () => i / 12)[0][0];
    assert.equal(g.POTIONS[a][5], false); assert.equal(g.POTIONS[a][4], 30);
    assert.equal(g.POTIONS[b][5], true); assert.equal(g.POTIONS[b][4], 180);
    five.add(a); week.add(b);
  }
  assert.deepEqual([five.size, week.size], [12, 12]);
  // 5時間ポーションは足し算、週ポーションは掛け算、併用は (1 + 加算) × 乗算
  fresh({ items: { 5001: 3, 5101: 2 } });
  const T = 100000;
  assert.ok(g.drink(5001, T) && g.drink(5001, T + 5 * 60e3));
  assert.equal(g.has(5001), 1);
  near(g.elixir('atk', T + 10 * 60e3).add, 0.6); near(g.elixir('atk', T + 10 * 60e3).scale, 1.6);
  // 週の聖薬を2本重ねると 2.5 × 2.5 = 6.25倍、加算+60%と合わせて 1.6 × 6.25 = 10倍
  assert.ok(g.drink(5101, T) && g.drink(5101, T));
  near(g.elixir('atk', T + 10 * 60e3).mul, 6.25); near(g.elixir('atk', T + 10 * 60e3).scale, 10);
  // 1本目の霊薬が30分で切れたら +30% × 6.25 = 8.125倍。3時間後に聖薬も切れたら 1倍に戻る
  near(g.elixir('atk', T + 31 * 60e3).scale, 8.125);
  near(g.elixir('atk', T + 181 * 60e3).scale, 1);
  assert.ok(!g.drink(5101, T)); // 0本なら飲めない
  // 龍門幣・弱点・制限時間・作戦報酬への反映と、戦闘中の制限時間延長
  fresh({ lmd: 0, items: { 5008: 2, 5108: 1, 5011: 1, 5111: 1, 5012: 1, 5112: 1, 5010: 1, 5110: 1 } });
  g.drink(5008, T); g.drink(5008, T); g.drink(5108, T); // (1 + 1.0) * 3 = 6倍
  g.earn(400, T); near(g.depot.lmd, 600);
  g.drink(5011, T); g.drink(5111, T); // (1.3 + 0.35) * 2.5 = 4.125倍
  near(g.edge(g.RAIDS['1-8'], false, T), 4.125);
  const baseLim = g.limit(g.RAIDS['1-8'], ['chen'], T);
  g.start('1-8', ['chen'], T);
  const end0 = g.depot.op.end;
  g.drink(5012, T); assert.ok(g.depot.op.end > end0); // 戦闘中にも制限時間が延びる
  const end1 = g.depot.op.end;
  g.drink(5112, T); near(g.depot.op.end - T, (end1 - T) * 3);
  assert.ok(g.limit(g.RAIDS['1-8'], ['chen'], T) > baseLim * 3);
  g.drink(5010, T); g.drink(5110, T); // loot: 1.3 * 2.5 = 3.25倍
  while (g.hurt(1e5) !== 'win');
  const won = g.win(['chen'], T + 1000, () => 0);
  assert.ok(won.got[0][1] >= 6); // 通常2個 → 2 * 3.25 = 6個以上
  // 保存データの往復
  const s = JSON.stringify(g.depot); fresh(JSON.parse(s)); assert.equal(JSON.stringify(g.depot), s);
});

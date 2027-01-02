import test from 'node:test';
import assert from 'node:assert/strict';
import { OPERATORS } from './ops.js';
import { damage } from './core.js';
import { EFFECTS, TALENTS, GRACE, describe, describeTalent, tags, every, share, choose, fresh, take, peek, act, stroke, grace, life, resume, status, forecast, reach, explain, MARKS, freeze, thaw, board, reset, effect, boost, piled, pile, worth, LAYERS, GAIN, FULL } from './effects.js';
import { depot, CAPS, unlocked, load, drink } from './growth.js';
import { GEAR } from './gear.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`), all = r => r.hits.reduce((a, x) => a + x, 0);
const elite = e => { depot.ranks = Object.fromEntries(Object.keys(OPERATORS).map(op => [op, [Math.min(e, CAPS[OPERATORS[op].star].length - 1), 1, 0]])); }; // 全員を昇進させる

test('全員の全スキルに効果と説明がある。どれも知っている言葉だけで書いてある', () => {
  const words = ['pow', 'n', 'atk', 'vul', 'spd', 'heal', 'def', 'echo', 'bomb', 'time', 'guard', 'stop', 'sp', 'call', 'copy', 'again', 'grow', 'charge', 'open', 'low', 'dp', 'cure', 'rest'], used = new Set();
  assert.deepEqual(Object.keys(EFFECTS).sort(), Object.keys(OPERATORS).sort());
  for (const op in OPERATORS) {
    assert.equal(EFFECTS[op].length, OPERATORS[op].skills.length - 1, op);
    for (const e of EFFECTS[op]) { for (const k in e) { assert.ok(words.includes(k), `${op}: ${k}`); used.add(k); } assert.ok(!/undefined|NaN|null|Infinity/.test(describe(e) + describe(e, true)), `${op}: ${describe(e)}`); }
    assert.ok(tags(op).length <= 4 && [...tags(op), ...EFFECTS[op].flatMap(e => explain(e).map(x => x[0])).filter(Boolean)].every(m => MARKS[m]), op);
  }
  assert.deepEqual(words.filter(w => !used.has(w)), []); // 使っていない仕組みを残さない
  for (const op in TALENTS) assert.ok(OPERATORS[op] && !/undefined|NaN/.test(describeTalent(op)), op);
});

test('攻撃力と脆弱は掛け合わさり、技の回数で切れる。術だけ・職業だけの効果は、ほかの人に乗らない', () => {
  const b = fresh(), team = ['skalter', 'suzuran', 'chen', 'ifrit', 'kroos'];
  act(b, 'skalter', 3, 0, team); act(b, 'suzuran', 3, 0, team); // 攻撃力+80%（4回）と、受けるダメージ+50%（6回）+ 足止め2回
  near(all(act(b, 'kroos', 1, 100, team)), 100 * 1.5 * 1.8 * 1.5);
  for (let i = 0; i < 9; i++) act(b, 'kroos', 1, 100, team);
  near(all(act(b, 'kroos', 1, 100, team)), 150);
  const c = fresh(); act(c, 'saria', 3, 0, ['saria']);
  near(all(act(c, 'chen', 1, 100, [])), 100 * EFFECTS.chen[0].pow); near(all(act(c, 'hoolheyak', 2, 100, [])), 100 * EFFECTS.hoolheyak[1].pow * (1 + EFFECTS.saria[2].vul[0]));
  near(all(act(fresh(), 'skadi', 1, 100, ['skadi'])), 100 * EFFECTS.skadi[0].pow * 1.16); // 素質
});

test('足止めの間は、味方の効果の残り回数が減らない', () => {
  const b = fresh();
  act(b, 'skalter', 3, 0, []); act(b, 'mostima', 2, 0, []);
  const left = () => b.buffs.find(x => x.key === 'atk').left, was = left();
  for (let i = 0; i < 4; i++) act(b, 'kroos', 1, 1, []);
  assert.equal(left(), was); act(b, 'kroos', 1, 1, []); assert.equal(left(), was - 1);
});

test('出番: 枠の順に回り、続けて出る・呼ぶ・もう一度・休みが効く', () => {
  const b = fresh(), team = ['gladiia', 'chen', 'surtr', 'amiya'], go = () => take(b, team);
  assert.equal(go(), 'gladiia'); act(b, 'gladiia', 1, 1, team);
  assert.ok(peek(b, team).pace < 0.45); assert.equal(go(), 'chen'); assert.ok(peek(b, team).pace > 0.5); // すぐ続くのは1人だけ
  assert.equal(go(), 'surtr'); act(b, 'surtr', 1, 1, team);
  assert.equal(go(), 'amiya'); act(b, 'amiya', 3, 1, team);
  assert.equal(go(), 'gladiia');
  assert.equal(go(), 'surtr'); act(b, 'surtr', 1, 1, team); // 3回あとに呼び戻された番。ここでは次を予約しない
  assert.deepEqual([go(), go(), go(), go()], ['chen', 'surtr', 'gladiia', 'chen']); // アーミヤは反動で休み
  const c = fresh(), t2 = ['exualter', 'eyja', 'chen']; take(c, t2); act(c, 'exualter', 3, 1, t2);
  assert.deepEqual([take(c, t2), take(c, t2)], ['chen', 'eyja']);
  const d = fresh(); for (let i = 0; i < 5; i++) { assert.equal(take(d, ['amiya']), 'amiya'); act(d, 'amiya', 3, 1, ['amiya']); } // 1人編成で休んでも止まらない
});

test('時間: 猶予・予備・踏みとどまりの順に使い、書くと猶予だけ戻る。考えられる時間は2分を切らない', () => {
  const b = fresh(), team = ['skadi'], T = EFFECTS.nightingale[1].time;
  act(b, 'nightingale', 2, 0, team); // 予備+T秒、踏みとどまる1回
  assert.equal(life(b, team), GRACE + T + 60); // LV1 の人は猶予を足さない
  resume(b, team, 170); assert.equal(b.pool, T); resume(b, team, 183); assert.equal(b.pool, T - 3); assert.equal(b.guard, 1);
  resume(b, team, 200); assert.deepEqual([b.pool, b.guard], [0, 0]);
  act(b, 'surtr', 3, 0, team); act(b, 'silverash', 3, 0, team); assert.ok(grace(b, team) >= 120);
  for (let i = 0; i < 40; i++) act(b, 'ansel', 1, 0, team); assert.equal(b.pool, 420);
});

test('爆弾・追加ダメージ・コピー・使うほど強い', () => {
  const b = fresh();
  act(b, 'w', 2, 0, []); act(b, 'kroos', 1, 100, []); const r = act(b, 'kroos', 1, 100, []);
  assert.equal(r.hits.length, 3); near(r.hits[2], 300 * 0.4);
  const c = fresh(); act(c, 'thorns', 2, 0, []); for (let i = 0; i < 20; i++) near(stroke(c, 10), 6); assert.equal(stroke(c, 10), 0);
  const d = fresh(); act(d, 'saileach', 2, 0, []); const m = act(d, 'muelsyse', 2, 0, []); assert.equal(m.dp, EFFECTS.saileach[1].dp + (EFFECTS.muelsyse[1].dp ?? 0)); assert.ok(d.pool > EFFECTS.saileach[1].time);
  const e = fresh(), x = all(act(e, 'thorns', 3, 100, [])); assert.ok(all(act(e, 'thorns', 3, 100, [])) > x * 1.3);
});

test('考えて手を止めた30秒ごとに技がたまり、使うとなくなる', () => {
  const b = fresh(), team = ['chongyue'];
  resume(b, team, 29); assert.equal(b.charge, 0);
  assert.deepEqual(status(b, team, 65).find(s => s[0] === '溜'), ['溜', '', 2]); assert.equal(b.charge, 0); // 見るだけでは増えない
  resume(b, team, 500); const r = act(b, 'chongyue', 1, 100, team); assert.equal(r.hits.length, 9); near(all(r), 300 * EFFECTS.chongyue[0].pow); assert.equal(b.charge, 0);
  assert.equal(act(b, 'chongyue', 1, 100, team).hits.length, 3);
});

test('閉じても続きから始められる。「コンボが続く間」の効果もそのまま', () => {
  act(board, 'surtr', 3, 0, []); act(board, 'saileach', 2, 0, []); const was = board.buffs.map(x => [x.id, x.v, x.left]), s = freeze();
  reset(); assert.equal(board.buffs.length, 0); thaw(s); assert.deepEqual(board.buffs.map(x => [x.id, x.v, x.left]), was); assert.ok(board.pool > 20);
  assert.ok(act(board, 'muelsyse', 2, 0, []).dp >= EFFECTS.saileach[1].dp); reset(); // 直前の人の効果も写せる
});

test('素質がだれに効くか。得意技を選ぶと目安が変わる', () => {
  assert.equal(reach('mostima', ['mostima', 'chen', 'eyja']), 'モスティマ・エイヤフィヤトラに効く'); assert.equal(reach('siege', ['siege']), 'シージに効く');
  assert.equal(reach('shu', ['shu', 'ling']), 'あと2人で効く'); assert.equal(reach('exusiai', ['exusiai']), '効く相手がいない'); assert.equal(reach('kroos', ['kroos']), '');
  elite(2); const team = ['suzuran', 'skalter', 'eyja'], f = i => forecast(team, damage, { suzuran: i, skalter: i }); assert.ok(f(1).time > f(3).time); elite(0);
  assert.deepEqual(f(3), f(0)); // まだ使えないスキルを選んであっても、おまかせと同じ
});

test('スキルを強化すると、威力も効果も弱くならず、たまるのも遅くならない。説明も合う', () => {
  elite(2);
  for (const op in OPERATORS) for (let i = 1; i <= EFFECTS[op].length; i++) {
    let was = { k: 0, e: {}, n: 99 };
    for (let s = 1; s <= GEAR[op].skills[i - 1].up.length; s++) {
      depot.skills[op] = [Math.min(7, s), ...EFFECTS[op].map(() => Math.max(0, s - 7))];
      const k = boost(op, i), e = effect(op, i), n = every(op, i, 0);
      assert.ok(k >= was.k && k <= 2 && n <= was.n && n >= 1, `${op}${i} ${k} ${n}`); assert.ok(!/undefined|NaN/.test(describe(e)));
      for (const key of ['atk', 'vul', 'echo', 'heal', 'def']) if (e[key]?.[0] > 0 && was.e[key]) assert.ok(e[key][0] >= was.e[key][0], `${op}${i} ${key}`);
      was = { k, e, n };
    }
    assert.ok(was.k > 1.1, `${op}${i} ${was.k}`); assert.ok(all(act(fresh(), op, i, 100, [op])) > 110 * (EFFECTS[op][i - 1].pow ?? 1) * 0.99, op);
  }
  depot.skills = {}; elite(0);
});

test('スキル2は昇進1、スキル3は昇進2で解放。解放したら、すぐに出る', () => {
  for (const e of [0, 1, 2]) {
    elite(e);
    for (const op in OPERATORS) for (const star of [0, 1, 2, 3]) {
      const b = fresh(), seen = new Set(); for (let i = 0; i < 60; i++) seen.add(choose(b, op, star));
      assert.deepEqual([...seen].sort(), [1, 2, 3].slice(0, Math.min(e + 1, EFFECTS[op].length)), `${op} 昇進${e}`);
      assert.equal(unlocked(op), seen.size);
      const most = { 3: 1, 4: 2, 5: op === 'amiya' ? 3 : 2, 6: 3 }[OPERATORS[op].star]; if (e === 2) assert.equal(seen.size, most, op); // 最後まで昇進すれば、全部使える
    }
  }
  elite(0); const b = fresh(); for (let i = 0; i < 20; i++) assert.equal(choose(b, 'surtr'), 1);
  elite(1); assert.equal(choose(b, 'surtr'), 2); elite(0);
  assert.ok(tags('surtr').length < (elite(2), tags('surtr').length)); elite(0); // 印も、使えるスキルの分だけ
});

test('スキルは、本家のSPが多いものほど出にくい。得意技は倍の速さでたまり、どの技も必ず出る', () => {
  elite(2);
  for (const op in OPERATORS) for (const star of [0, 1]) {
    const b = fresh(), n = EFFECTS[op].map(() => 0), need = n.map((_, i) => every(op, i + 1, star));
    for (let i = 0; i < 240; i++) n[choose(b, op, star) - 1]++;
    assert.ok(n.every(Boolean), `${op}: ${n}`); assert.ok(need.every(x => x >= 1 && x <= 8), op);
    n.forEach((a, i) => assert.ok(need[i] === Math.min(...need) || a <= 240 / need[i] + 1, `${op}: ${need} → ${n}`)); // いちばん軽い技のほかは、必要な回数より早くは出ない
    assert.ok(Math.abs(share(op, 1, star) - 240 / n[0]) < 0.01);
    if (n.length > 1) assert.ok(every(op, 1, 1) <= every(op, 1, 0) || every(op, 1, 0) === 1, op);
  }
  elite(0);
});

test('どの編成でも、火力の目安は行きすぎない', () => {
  const ids = Object.keys(OPERATORS), rnd = (() => { let s = 7; return () => (s = s * 16807 % 2147483647) / 2147483647; })();
  for (const e of [0, 1, 2]) for (let i = elite(e) ?? 0; i < 60; i++) {
    const team = [...ids].sort(() => rnd() - 0.5).slice(0, 1 + i % 12), f = forecast(team, damage, Object.fromEntries(team.map(op => [op, i % 2 ? EFFECTS[op].length : 0])));
    assert.ok(Object.values(f).every(Number.isFinite) && f.power > 0.1 && f.power < [8, 12, 18][e] && f.pace >= 1 && f.pace < 3, JSON.stringify([team, f]));
  }
  elite(0); const b = fresh(); for (const op of ids) { act(b, op, 1, 1, ids); assert.ok(status(b, ids).every(s => s.length === 3 && !/NaN|Inf|undef/.test(s.join()))); }
});

test('スキルの重ね: 書いた分だけ重なり、約50分で最大になり、コンボが切れると消える', () => {
  assert.deepEqual([worth(3, 999), worth(60, 999), worth(3, 1), worth(60, 20), worth(3, 0)], [3, 10, 0.1, 2, 0]); // 書かずに待っても、点を打つだけでも、ほとんど重ならない
  const go = (team, sec, credit) => { const b = fresh(); for (let t = 0; t < sec; t += 5) { const op = take(b, team); act(b, op, choose(b, op), 100, team, { sec: credit }); } return b; };
  const mean = (b, team) => { const l = team.flatMap(op => EFFECTS[op].map((_, i) => pile(b, op, i + 1)).filter((_, i) => b.pile[op + (i + 1)] !== undefined)); return l.reduce((a, x) => a + x, 0) / l.length / LAYERS; };
  for (const team of [['amiya'], ['amiya', 'chen', 'surtr', 'silverash']]) { const m = [0.5, 1.2].map(k => mean(go(team, FULL * k, 5), team)); assert.ok(m[0] > 0.35 && m[0] < 0.6 && m[1] > 0.95, `${team} ${m}`); assert.equal(mean(go(team, FULL, 0), team), 0); } // 人数によらない
  const a = fresh(), b = fresh(), hit = x => x.hits.reduce((n, v) => n + v, 0); b.pile.skalter3 = 1; b.pile.chen1 = 1;
  assert.ok(piled(b, 'skalter', 3).atk[0] > piled(a, 'skalter', 3).atk[0] && piled(a, 'skalter', 3) === effect('skalter', 3) && piled(b, 'skalter', 3).time === effect('skalter', 3).time); // 時間は伸びない
  assert.ok(Math.abs(hit(act(b, 'chen', 1, 100, ['chen'])) / hit(act(a, 'chen', 1, 100, ['chen'])) - 1 - GAIN * LAYERS) < 1e-6);
  assert.equal(pile(b, 'chen', 1), LAYERS); act(b, 'chen', 1, 100, ['chen'], { grand: true, sec: 99 }); assert.equal(status(b, ['chen'])[0][0], '重');
  Object.assign(board, { pile: { chen1: 0.5 } }); const s = freeze(); reset(); assert.equal(pile(board, 'chen', 1), 0); thaw(s); assert.equal(pile(board, 'chen', 1), LAYERS / 2); reset();
});

test('ポーションの効果: 技の威力・追加ダメージ・猶予・速度・重ね速度に効き、編成の目安には混ざらない', () => {
  const team = ['chen', 'amiya'];
  const baseF = forecast(team, damage);
  const baseHit = act(fresh(), 'chen', 1, 100, team).hits[0], basePace = peek(fresh(), team).pace, baseGrace = grace(fresh(), team);
  load({ lmd: 0, items: { 5001: 2, 5101: 1, 5004: 2, 5104: 2, 5007: 2, 5107: 1, 5003: 1, 5103: 1, 5006: 1, 5106: 1 } });
  const now = Date.now();
  drink(5001, now); drink(5001, now); near(act(fresh(), 'chen', 1, 100, team).hits[0], baseHit * 1.6);
  drink(5101, now); near(act(fresh(), 'chen', 1, 100, team).hits[0], baseHit * 4);
  drink(5004, now); drink(5004, now); near(stroke(fresh(), 100), 70);
  drink(5104, now); near(stroke(fresh(), 100), (1.7 * 3 - 1) * 100);
  drink(5104, now); near(stroke(fresh(), 100), (1.7 * 9 - 1) * 100);
  drink(5007, now); drink(5007, now); near(grace(fresh(), team), baseGrace + 120);
  drink(5107, now); near(grace(fresh(), team), (baseGrace + 120) * 3);
  drink(5003, now); drink(5103, now); assert.ok(peek(fresh(), team).pace < basePace * 0.6);
  const pSlow = fresh(); act(pSlow, 'chen', 1, 100, team, { sec: 10, useElixir: false });
  drink(5006, now); drink(5106, now);
  const pFast = fresh(); act(pFast, 'chen', 1, 100, team, { sec: 10 });
  near(pFast.pile.chen1, pSlow.pile.chen1 * 6);
  near(forecast(team, damage).power, baseF.power);
  load({ lmd: 0 });
});

// 育成と作戦の計算。画面に触らないので node でテストできる（growth.test.js）。
// 数値は本家の表（stats.js）をそのまま使い、このアプリの仕組みに置き換える:
//   攻撃力 → 技の威力 / HP → コンボの猶予 / 防御力 → ボスの制限時間 / 術耐性 → 予備時間の回復量
import { OPERATORS, level } from './ops.js';
import { STATS, ITEMS, RECIPES, EXP, FEE } from './stats.js';

export { ITEMS, RECIPES };
export const CAPS = { 3: [40, 55], 4: [45, 60, 70], 5: [50, 70, 80], 6: [50, 80, 90] }; // レア度ごとの LV の上限 [未昇進, 昇進1, 昇進2]
const GOLD = { 3: [10000], 4: [15000, 60000], 5: [20000, 120000], 6: [30000, 180000] }; // 昇進の龍門幣
const SHARE = 4; // 昇進の素材は、本家の個数をこれで割る（切り上げ）。勉強の合間に集まる量にする
export const CARDS = { 2004: ['上級作戦記録', 5, 2000], 2003: ['中級作戦記録', 4, 1000], 2002: ['初級作戦記録', 3, 400], 2001: ['入門作戦記録', 2, 200] }; // 番号: [名前, レア度, 経験値]
export const LMD = 4001;
export const info = id => (+id === LMD ? ['龍門幣', 4] : CARDS[id] ?? ITEMS[id]);
const SOC = ['先鋒', '前衛', '重装', '狙撃', '術師', '医療', '補助', '特殊']; // SoC の番号は 3211 から職業順
const isSoc = id => id < 10000 && id > 3000;
const RES_K = 0.002, HP_K = 1 / 400, DEF_K = 0.00005; // 術耐性1 = 回復+0.2%、HP400 = 猶予1秒、防御100 = 制限時間+0.5%

// ---------- 持ち物と育ち具合 ----------
const fresh = () => ({ lmd: 20000, items: { 2004: 5 }, ranks: {}, op: null, clears: {}, hard: 1, again: false, pace: [0, 0] }); // pace = いつもの速さを測る [分, トークン]
export const depot = fresh();
// 保存データやバックアップを、必ず正しい形にして返す。times = 前の版の出番の回数（LV の引き継ぎに使う）
export function tidyDepot(raw, times = {}) {
  const d = fresh(), num = v => (Number.isFinite(v) && v > 0 ? v : 0), int = v => Math.floor(num(v));
  for (const op in OPERATORS) {
    const r = raw?.ranks?.[op], caps = CAPS[OPERATORS[op].star];
    if (r) { const e = Math.min(caps.length - 1, int(r[0])), lv = Math.max(1, Math.min(caps[e], int(r[1]))); d.ranks[op] = [e, lv, lv < caps[e] ? Math.min(EXP[e][lv - 1] - 1, int(r[2])) : 0]; }
    else if (!raw && times[op] > 0) d.ranks[op] = [0, Math.min(caps[0], level(times[op])), 0];
  }
  if (!raw) return d;
  d.lmd = int(raw.lmd); d.items = {};
  for (const [id, n] of Object.entries(raw.items ?? {})) if (info(id) && int(n)) d.items[id] = int(n);
  for (const [id, c] of Object.entries(raw.clears ?? {})) if (RAIDS[id] && int(c?.[0])) d.clears[id] = [int(c[0]), int(c[1])];
  if (raw.hard >= 0.25 && raw.hard <= 4) d.hard = raw.hard;
  d.again = raw.again === true;
  if (raw.pace?.length === 2) d.pace = raw.pace.map(num);
  const o = raw.op;
  if (o && RAIDS[o.id] && o.max > 0 && o.hp > 0 && o.hp <= o.max && o.end > o.start) d.op = { id: o.id, hp: o.hp, max: o.max, start: num(o.start), end: num(o.end) };
  return d;
}
export const load = (raw, times) => Object.assign(depot, tidyDepot(raw, times));
export const has = id => (+id === LMD ? Math.floor(depot.lmd) : depot.items[id] ?? 0);
export function give(list) { for (const [id, n] of list) if (+id === LMD) depot.lmd += n; else depot.items[id] = has(id) + n; return list; }
const pay = list => { for (const [id, n] of list) if (+id === LMD) depot.lmd -= n; else if (!(depot.items[id] -= n)) delete depot.items[id]; };
export const enough = list => list.every(([id, n]) => has(id) >= n);

export function rank(op) { const [e, lv, exp] = depot.ranks[op] ?? [0, 1, 0]; return { e, lv, exp }; }
export const unlocked = op => Math.min(OPERATORS[op].skills.length - 1, rank(op).e + 1); // 使えるスキルの数。本家と同じく、スキル2は昇進1、スキル3は昇進2から
export const pinned = (op, n) => (n <= unlocked(op) ? n : 0); // 得意技。まだ使えないものを選んであれば、解放されるまで「おまかせ」
export const named = op => OPERATORS[op].name;
export const cap = (op, e = rank(op).e) => CAPS[OPERATORS[op].star][e];
export const progress = op => { const { e, lv, exp } = rank(op); return full(op) ? 1 : exp / EXP[e][lv - 1]; }; // 次の LV まで（0〜1）
export const topRank = op => CAPS[OPERATORS[op].star].length - 1;
export const full = op => rank(op).lv >= cap(op);                     // いまの昇進での上限
export const perfect = op => rank(op).e === topRank(op) && full(op);  // 昇進も LV も最大。特別な印になる
// そのときのステータス。本家と同じく、昇進の始まりは前の段階の上限と同じ
export function stat(op, { e, lv } = rank(op)) {
  const s = STATS[op], k = (lv - 1) / (cap(op, e) - 1);
  return Object.fromEntries(['hp', 'atk', 'def', 'res'].map(n => [n, Math.round(s[n][e] + (s[n][e + 1] - s[n][e]) * k)]));
}
// このアプリでの強さ。LV1 を基準にした伸び
export function might(op, r = rank(op)) {
  const a = stat(op, r), b = stat(op, { e: 0, lv: 1 });
  return { pow: a.atk / b.atk, grace: (a.hp - b.hp) * HP_K, hold: a.def * DEF_K, heal: a.res * RES_K, talent: 1 + r.e / 4, sp: r.e > 1 ? 0.8 : 1 };
}
export const force = (team, key) => team.reduce((n, op) => n + might(op)[key], 0);

// ---------- LV ----------
export const PLAY = 200; // 出番1回の経験値（12人編成のとき。少ない人数では出番が増えるので、その分減らす）
export function gain(op, exp) { // 上がった LV を返す。上限で止まり、余りは残らない
  let { e, lv, exp: has } = rank(op), up = 0;
  for (has += exp; lv < cap(op, e) && has >= EXP[e][lv - 1]; lv++, up++) has -= EXP[e][lv - 1];
  depot.ranks[op] = [e, lv, lv < cap(op, e) ? Math.round(has) : 0];
  return up;
}
// to まで上げるのに使う作戦記録と龍門幣。足りなければ ok が false
export function plan(op, to) {
  const { e, lv, exp } = rank(op), cards = [];
  let need = -exp, fee = 0;
  for (let l = lv; l < to; l++) { const all = EXP[e][l - 1]; need += all; fee += FEE[e][l - 1] * (l === lv ? (all - exp) / all : 1); }
  let rest = Math.max(0, need), spent = 0;
  const ids = Object.keys(CARDS).sort((a, b) => b - a), left = Object.fromEntries(ids.map(id => [id, has(id)]));
  for (const id of ids) { const n = Math.min(left[id], Math.floor(rest / CARDS[id][2])); if (n) { cards.push([id, n]); left[id] -= n; rest -= n * CARDS[id][2]; spent += n * CARDS[id][2]; } }
  if (rest > 0) { // 端数は、足りるいちばん小さい1枚で
    const id = ids.toReversed().find(id => left[id] && CARDS[id][2] >= rest);
    if (id) { const c = cards.find(x => x[0] === id); if (c) c[1]++; else cards.push([id, 1]); spent += CARDS[id][2]; rest = 0; }
  }
  const cost = [...cards, [LMD, Math.ceil(fee)]];
  return { cost, exp: spent, ok: rest <= 0 && enough(cost) };
}
export function reachable(op) { let to = rank(op).lv; while (to < cap(op) && plan(op, to + 1).ok) to++; return to; } // いまの持ち物で上げられる LV
export function feed(op, to) { const p = plan(op, to); if (!p.ok || to <= rank(op).lv || to > cap(op)) return 0; pay(p.cost); return gain(op, p.exp); }

// ---------- 昇進 ----------
const costAt = (op, e) => [[LMD, GOLD[OPERATORS[op].star][e]], ...STATS[op].cost[e].map(([id, n]) => [id, Math.ceil(n / SHARE)])];
export const nextCost = op => (rank(op).e < topRank(op) ? costAt(op, rank(op).e) : null);
export const canPromote = op => full(op) && rank(op).e < topRank(op) && enough(nextCost(op));
export function promote(op) { if (!canPromote(op)) return false; pay(nextCost(op)); depot.ranks[op] = [rank(op).e + 1, 1, 0]; return true; }
export const canCraft = id => !!RECIPES[id] && enough([[LMD, RECIPES[id][0]], ...RECIPES[id][1]]);
export function craft(id) { if (!canCraft(id)) return false; pay([[LMD, RECIPES[id][0]], ...RECIPES[id][1]]); give([[id, 1]]); return true; }
// この人たちが最後まで昇進するのに、まだ足りない数。番号 → 個数
export function wants(team) {
  const n = {};
  for (const op of team) for (let e = rank(op).e; e < topRank(op); e++) for (const [id, k] of costAt(op, e)) if (+id !== LMD) n[id] = (n[id] ?? 0) + k;
  for (const id in n) { n[id] -= has(id); if (n[id] <= 0) delete n[id]; }
  return n;
}

// ---------- 使った分のごほうび ----------
// 5時間制限は1時間分（5分の1）ごと、週制限は10分の1ごとに1つ。後ろほど珍しい。s = 初級SoC、S = 上級SoC、数字 = レア度
export const LADDER = { five: [2, 3, 's', 4, 5], week: [3, 's', 3, 4, 's', 4, 'S', 4, 5, 5] };
const pool = tier => Object.keys(ITEMS).filter(id => (tier === 's' || tier === 'S' ? isSoc(id) && id % 10 === (tier === 's' ? 1 : 3) : !isSoc(id) && ITEMS[id][1] === tier));
export const RANKS = { 2: '初級素材', 3: '中級素材', 4: '上級素材', 5: '最上級素材', s: '初級SoC', S: '上級SoC' };
const pick = (list, rand) => list[Math.floor(rand() * list.length)];
// 編成の人に足りないものを優先して選ぶ
const useful = (list, team, rand) => { const w = wants(team), l = list.filter(id => w[id]); return Number(pick(l.length ? l : list, rand)); };
const records = exp => { const out = []; for (const id of Object.keys(CARDS).sort((a, b) => b - a)) { const n = Math.floor(exp / CARDS[id][2]); if (n) out.push([+id, n]); exp %= CARDS[id][2]; } return out; }; // 経験値を作戦記録に直す
// used / max まで使った。まだ渡していない分を渡す。got = 渡した数
export function ladder(k, used, max, got, team, rand = Math.random) {
  const steps = LADDER[k], out = [];
  for (; got < steps.length && used >= max * (got + 1) / steps.length; got++) out.push(give([[useful(pool(steps[got]), team, rand), 1], ...records(k === 'five' ? 8000 + 2000 * got : 20000), [LMD, k === 'five' ? 5000 : 10000]]));
  return { got, out };
}
export const earn = tokens => { depot.lmd += tokens / 4; }; // 書いた分と技の分から、龍門幣がたまる

// ---------- 作戦 ----------
// ステージ名・ボス・HP・素材は本家のもの。本家のドロップは中級までなので、上級より上は「その素材から作れるもの」を足した
// [番号, ステージ名, ボス, HP, 弱点, [[素材, 個数], …], 形態の数]。弱点は本家の防御力と術耐性の低いほう
const list = [
  ['mid', [
    ['1-8', '意志', 'クラウンスレイヤー', 6000, '物理', [[30032, 2]]], ['1-12', '代価', 'W', 10000, '物理', [[30062, 2], [30022, 1]]], ['2-10', '不治の病', 'スカルシュレッダー', 10500, '物理', [[30103, 1], [30042, 1]]],
    ['3-3', '旋回', 'クラウンスレイヤー', 10000, '物理', [[30093, 1], [30052, 1]]], ['3-4', '亀裂', 'サルカズケントゥリオ', 15000, '物理', [[30063, 1], [30012, 1]]], ['5-8', 'お見通し', '凶悪ブッチャー', 14000, '物理', [[30053, 1], [30052, 1]]],
    ['R8-3', '燃え易き「麦藁」', '闘士タルラ', 15000, '物理', [[30013, 1], [30012, 2]]], ['7-16', '無比', '遊撃隊盾兵', 15000, '術', [[30083, 1], [30012, 1]]], ['6-10', 'ベルを外して', 'アイスピッカー', 16000, '術', [[30043, 1], [30042, 1]]],
    ['4-4', '恐れるなかれ', 'クラウンスレイヤー', 20000, '物理', [[30073, 2]]], ['4-10', '風前の灯火', 'フロストノヴァ', 25000, '物理', [[30063, 2]]], ['3-8', 'たそがれ', 'スカルシュレッダー', 30000, '物理', [[30033, 2], [30032, 1]]],
    ['13-17', '打ち明け話', '指揮官ウルスラ', 30000, '術', [[30023, 2], [30022, 1]]], ['11-14', '相まみえる時', '枯朽サルカズ吸収者', 30000, '物理', [[31023, 2]]], ['16-13', '決して忘れない', 'フォートブレイカーⅡ', 35000, '術', [[31013, 2]]],
    ['12-13', '逆光の影', '「グレーシルクハット」', 36000, '術', [[31063, 2]]], ['11-8', '停滞', 'ナハツェーラーの使徒', 40000, '術', [[31043, 2]]],
  ]],
  // SoC は職業の組ごと。[職業, 職業] のどちらかが落ちる。HPは、本家の敵では少なすぎるのでそろえた
  ['soc', [
    ['PR-A-1', '守備', '凶悪流れ者', 12000, '物理', ['s', 3, 6]], ['PR-B-1', '干渉', '機動盾兵', 12000, '術', ['s', 4, 5]], ['PR-C-1', '急行', '凶暴猟犬', 12000, '物理', ['s', 1, 7]], ['PR-D-1', '突破', '潜入者', 12000, '術', ['s', 2, 8]],
    ['PR-A-2', '防衛', 'サルカズ大剣隊長', 30000, '物理', ['S', 3, 6]], ['PR-B-2', '打撃', '飛龍', 30000, '術', ['S', 4, 5]], ['PR-C-2', '突撃', 'クラウンスレイヤー', 30000, '物理', ['S', 1, 7]], ['PR-D-2', '猛攻', '凶悪伐採者', 30000, '物理', ['S', 2, 8]],
  ]],
  ['boss', [
    ['6-16', '黒うさぎ、白うさぎ', 'フロストノヴァ・冬痕', 30000, '物理', [[30054, 1], [30063, 1]]], ['5-10', '長夜の黎明', 'ファウスト', 37000, '', [[30064, 1], [30063, 1]]], ['10-17', 'そびえたつ城壁', 'マンフレッド', 40000, '術', [[31054, 1], [31053, 1]]],
    ['7-18', '愛国者の死', 'パトリオット', 45000, '', [[30044, 1], [30043, 1]]], ['R8-11', '国土覆う「黒雪」', '「皇帝の利刃」', 50000, '術', [[31034, 1], [31033, 1]]], ['9-19', '長き夜を照らす戦火', 'マンドラゴラ', 50000, '術', [[30104, 1], [30103, 1]]],
    ['M8-8', '夢からの「覚醒」', 'メフィスト・歌う者', 60000, '術', [[30074, 1], [30063, 1]]], ['13-21', '暗紅の君主', 'ドゥカレ・「君主の紅」', 30000, '物理', [[30094, 2], [30093, 1]], 2],
  ]],
  ['last', [
    ['11-20', '最後の蒸気騎士', '「最後の蒸気騎士」', 65000, '術', [[30125, 1], [30063, 2]]], ['16-16', '真を示せ', '佯狂者', 80000, '術', [[30115, 1], [30013, 2]]], ['12-20', '真摯な誘い', '「変形者」', 100000, '術', [[30135, 1], [30053, 2]]],
    ['JT8-2', '瞠目の先に「黄昏」', 'タルラ', 50000, '術', [[30145, 1], [31013, 2]], 2], ['JT8-3', '烈炎の中で「邁進」', '「不死の黒蛇」', 50000, '術', [[30115, 1], [30053, 2]], 2],
    ['14-21', 'それぞれの願う明日', 'テレジア', 50000, '物理', [[30155, 1], [31053, 2]], 2], ['15-20', '果たされた再帰', 'PRTS、「ソースコード」', 50000, '術', [[30165, 1], [31033, 2]], 2],
  ]],
];
const PAR = 2000; // 5時間で60万の速さ（1分あたり）。この速さで削りきれる時間の1.5倍+3分を、制限時間にする（5分きざみ）
export const KINDS = { mid: '中ボス', soc: 'SoC', boss: '章ボス', last: '決戦' };
export const RAIDS = Object.fromEntries(list.flatMap(([kind, l]) => l.map(([id, name, boss, hp, weak, drop, phases = 1]) => [id, { id, kind, min: Math.max(10, Math.round((hp * phases / PAR * 1.5 + 3) / 5) * 5), name, boss, hp: hp * phases, weak, phases, drop: drop[0] === 's' || drop[0] === 'S' ? drop.slice(1).map(j => [3200 + j * 10 + (drop[0] === 's' ? 1 : 3), drop[0] === 's' ? 2 : 1]) : drop, either: typeof drop[0] === 'string' }])));
export const jobsOf = id => SOC[Math.floor((id - 3200) / 10) - 1]; // SoC の職業
const WEAK = 1.3;
export const edge = (raid, arts) => (raid?.weak === (arts ? '術' : '物理') ? WEAK : 1); // 弱点を突いたときの倍率
export const limit = (raid, team) => raid.min * 60 * (1 + force(team, 'hold')); // 制限時間（秒）。防御力で伸びる
export const speed = () => (depot.pace[0] > 5 ? depot.pace[1] / depot.pace[0] : PAR); // いつもの速さ（1分あたり）。まだ測れていなければ、5時間で60万の速さ
export function tempo(sec, tokens) { const k = 0.5 ** (sec / 60 / 120); depot.pace = [depot.pace[0] * k + sec / 60, depot.pace[1] * k + tokens]; } // 2時間前の書き方は半分の重さで数える
export const drops = raid => raid.drop.map(([id, n]) => [id, n * Math.max(1, Math.floor(depot.hard))]); // 体力を2倍にしたら、素材も2倍

export function start(id, team, now) { const max = Math.round(RAIDS[id].hp * depot.hard); return depot.op = { id, hp: max, max, start: now, end: now + limit(RAIDS[id], team) * 1000 }; }
// ボスに当たった。'phase' = 次の形態へ、'win' = 倒した
export function hurt(n) {
  const o = depot.op, step = o.max / RAIDS[o.id].phases, at = v => Math.ceil(v / step), was = at(o.hp);
  o.hp = Math.max(0, o.hp - n);
  return o.hp <= 0 ? 'win' : at(o.hp) < was ? 'phase' : '';
}
export function win(team, now, rand = Math.random) { // 素材を渡す
  const { id, max, start } = depot.op, r = RAIDS[id], sec = Math.round((now - start) / 1000), [n, best] = depot.clears[id] ?? [0, 0], first = !n, one = r.either && useful(r.drop.map(x => x[0]), team, rand);
  const main = drops(r).filter(d => !one || d[0] === one);
  const more = first ? [[useful(pool({ mid: 3, soc: 3, boss: 4, last: 5 }[r.kind]), team, rand), 1]] : [];
  depot.clears[id] = [n + 1, best ? Math.min(best, sec) : sec];
  depot.op = null;
  return { raid: r, sec, first, got: give([...main, ...more, ...records(max * 0.4), [LMD, Math.round(max / 4)]]) };
}
// その素材を落とす作戦
export const sources = id => Object.values(RAIDS).filter(r => r.drop.some(d => d[0] === +id));

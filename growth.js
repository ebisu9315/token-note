// 育成と作戦の計算。画面に触らないので node でテストできる（growth.test.js）。
// 数値は本家の表（stats.js）をそのまま使い、このアプリの仕組みに置き換える:
//   攻撃力 → 技の威力 / HP → コンボの猶予 / 防御力 → ボスの制限時間 / 術耐性 → 予備時間の回復量
import { OPERATORS, JOBS, level } from './ops.js';
import { STATS, ITEMS as BASIC, RECIPES as WORKS, EXP, FEE } from './stats.js';
import { GEAR, PARTS, MIX } from './gear.js';

export const ITEMS = { ...BASIC, ...PARTS }, RECIPES = { ...WORKS, ...MIX };
export const CAPS = { 3: [40, 55], 4: [45, 60, 70], 5: [50, 70, 80], 6: [50, 80, 90] }; // レア度ごとの LV の上限 [未昇進, 昇進1, 昇進2]
const GOLD = { 3: [10000], 4: [15000, 60000], 5: [20000, 120000], 6: [30000, 180000] }; // 昇進の龍門幣
const SHARE = 4; // 昇進・スキル・モジュールの素材は、本家の個数をこれで割る（切り上げ）。勉強の合間に集まる量にする
export const CARDS = { 2004: ['上級作戦記録', 5, 2000], 2003: ['中級作戦記録', 4, 1000], 2002: ['初級作戦記録', 3, 400], 2001: ['入門作戦記録', 2, 200] }; // 番号: [名前, レア度, 経験値]
// ポーション（消耗品）。5時間制限を使い切ると加算の霊薬（30分）、週制限を使い切ると乗算の聖薬（3時間・壊れアイテム）がランダムでもらえる
// 番号: [名前, レア度, 効果キー, 値, 持続分, 乗算か, 効果名]
export const POTIONS = {
  5001: ['剛力の霊薬', 4, 'atk', 0.3, 30, false, '技の威力'],
  5002: ['破甲の劇薬', 4, 'boss', 0.35, 30, false, 'ボスへのダメージ'],
  5003: ['疾風の霊薬', 4, 'spd', 0.2, 30, false, '技の回転速度'],
  5004: ['追撃の秘薬', 4, 'echo', 0.35, 30, false, '1画ごとの追加ダメージ'],
  5005: ['必殺の霊薬', 4, 'dp', 0.4, 30, false, '大技ゲージのたまり'],
  5006: ['集中の秘薬', 4, 'pile', 0.5, 30, false, 'スキルの重ね速度'],
  5007: ['不動の霊薬', 4, 'grace', 60, 30, false, 'コンボの猶予'],
  5008: ['財宝の霊薬', 4, 'lmd', 0.5, 30, false, 'もらえる龍門幣'],
  5009: ['戦訓の霊薬', 4, 'exp', 1, 30, false, '隊員の獲得経験値'],
  5010: ['豊穣の秘薬', 4, 'loot', 0.3, 30, false, '作戦の報酬'],
  5011: ['弱点看破の薬', 4, 'weak', 0.35, 30, false, 'ボスの弱点ダメージ'],
  5012: ['不屈の霊薬', 4, 'hold', 0.25, 30, false, 'ボスの制限時間'],
  5101: ['覇王の聖薬', 5, 'atk', 2.5, 180, true, '技の威力'],
  5102: ['殲滅の聖薬', 5, 'boss', 2.5, 180, true, 'ボスへのダメージ'],
  5103: ['神速の聖薬', 5, 'spd', 1.8, 180, true, '技の回転速度'],
  5104: ['連撃の聖薬', 5, 'echo', 3, 180, true, '1画のダメージ'],
  5105: ['覚醒の聖薬', 5, 'dp', 3, 180, true, '大技ゲージのたまり'],
  5106: ['極意の聖薬', 5, 'pile', 4, 180, true, 'スキルの重ね速度'],
  5107: ['永遠の聖薬', 5, 'grace', 3, 180, true, 'コンボの猶予'],
  5108: ['黄金の聖薬', 5, 'lmd', 3, 180, true, 'もらえる龍門幣'],
  5109: ['叡智の聖薬', 5, 'exp', 4, 180, true, '隊員の獲得経験値'],
  5110: ['天恵の聖薬', 5, 'loot', 2.5, 180, true, '作戦の報酬'],
  5111: ['必滅の聖薬', 5, 'weak', 2.5, 180, true, 'ボスの弱点ダメージ'],
  5112: ['時空の聖薬', 5, 'hold', 3, 180, true, 'ボスの制限時間'],
};
export const LMD = 4001;
export const info = id => (+id === LMD ? ['龍門幣', 4] : CARDS[id] ?? POTIONS[id] ?? ITEMS[id]);
const SOC = ['先鋒', '前衛', '重装', '狙撃', '術師', '医療', '補助', '特殊']; // SoC の番号は 3211 から職業順
const isSoc = id => id > 3200 && id < 3300;
const RES_K = 0.002, HP_K = 1 / 400, DEF_K = 0.00005; // 術耐性1 = 回復+0.2%、HP400 = 猶予1秒、防御100 = 制限時間+0.5%

// ---------- 持ち物と育ち具合 ----------
const fresh = () => ({ lmd: 20000, items: { 2004: 5 }, elixirs: [], ranks: {}, skills: {}, mods: {}, op: null, clears: {}, hard: 1, again: false, pace: [0, 0] }); // elixirs = 発動中のポーション [[id, 期限ms], …]、pace = いつもの速さを測る [分, トークン]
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
  for (const op in OPERATORS) { // スキルは [LV1〜7, スキルごとの特化0〜3]、モジュールは [付けているもの（0 = なし）, 1つずつの段階0〜3]
    const s = raw.skills?.[op], m = raw.mods?.[op], { skills, mods } = GEAR[op], fit = (v, max) => Math.min(max, int(Number(v)));
    if (Array.isArray(s)) d.skills[op] = [Math.max(1, fit(s[0], 7)), ...skills.map((x, i) => fit(s[i + 1], x.cost.length))];
    if (Array.isArray(m) && mods.length) { const lv = mods.map((_, i) => fit(m[i + 1], 3)), on = fit(m[0], mods.length); d.mods[op] = [lv[on - 1] ? on : 0, ...lv]; }
  }
  d.lmd = int(raw.lmd); d.items = {};
  for (const [id, n] of Object.entries(raw.items ?? {})) if (info(id) && int(n)) d.items[id] = int(n);
  for (const x of raw.elixirs ?? []) if (POTIONS[x?.[0]] && num(x[1]) > 0) d.elixirs.push([+x[0], num(x[1])]);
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
export function stat(op, { e, lv } = rank(op), m = e > 1 ? module(op) : null) {
  const s = STATS[op], k = (lv - 1) / (cap(op, e) - 1);
  return Object.fromEntries(['hp', 'atk', 'def', 'res'].map((n, i) => [n, Math.round(s[n][e] + (s[n][e + 1] - s[n][e]) * k) + (m?.add[i] ?? 0)]));
}
// このアプリでの強さ。LV1 を基準にした伸び
export function might(op, r = rank(op), m = r.e > 1 ? module(op) : null) {
  const a = stat(op, r, m), b = stat(op, { e: 0, lv: 1 }), t = k => (m?.trait[0] === k ? m.trait[1] : 0);
  return { pow: a.atk / b.atk * (1 + t('pow')), grace: (a.hp - b.hp) * HP_K + t('grace'), hold: a.def * DEF_K + t('hold'), heal: a.res * RES_K + t('heal'), talent: 1 + r.e / 4 + (m ? (m.lv - 1) * 0.15 : 0), sp: (r.e > 1 ? 0.8 : 1) * (1 - t('sp')), dp: t('dp'), quick: t('quick') + (m?.add[4] ?? 0) / 100 };
}
export const force = (team, key) => team.reduce((n, op) => n + might(op)[key], 0);

// オペレーターの並び替え（本家のソート: 項目ごとに昇順・降順。同点は 昇進/LV → レア度 → 元の順）
export const SORTS = [['lv', 'レベル', true], ['star', 'レア度', true], ['use', '出番', true], ['job', '職業', false], ['name', '名前', false]];
const JOB_AT = Object.fromEntries(Object.keys(JOBS).map((j, i) => [j, i]));
const JA = new Intl.Collator('ja');
export function sortOps(ids, { by = 'lv', desc = true, times = {}, pin = [] } = {}) {
  const base = new Map(ids.map((id, i) => [id, i])), top = new Map();
  for (const id of pin) if (id && !top.has(id)) top.set(id, top.size);
  const lv = id => { const r = rank(id); return r.e * 1000 + r.lv; }, dir = desc ? -1 : 1;
  const cmp = {
    lv: (a, b) => (lv(a) - lv(b)) * dir,
    star: (a, b) => (OPERATORS[a].star - OPERATORS[b].star) * dir,
    use: (a, b) => ((times[a] ?? 0) - (times[b] ?? 0)) * dir,
    job: (a, b) => (JOB_AT[OPERATORS[a].job] - JOB_AT[OPERATORS[b].job]) * dir,
    name: (a, b) => JA.compare(OPERATORS[a].name, OPERATORS[b].name) * dir,
  }[by] ?? (() => 0);
  return [...ids].sort((a, b) => {
    const pa = top.has(a), pb = top.has(b);
    if (pa || pb) return pa && pb ? top.get(a) - top.get(b) : pa ? -1 : 1;
    return cmp(a, b) || lv(b) - lv(a) || OPERATORS[b].star - OPERATORS[a].star || base.get(a) - base.get(b);
  });
}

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

// ---------- スキルの強化と特化 ----------
const bill = list => list.map(([id, n]) => [id, +id === LMD ? n : Math.ceil(n / SHARE)]);
const drill = op => depot.skills[op] ?? [1, ...GEAR[op].skills.map(() => 0)];
export const skillLv = op => drill(op)[0];                 // 全部のスキルに共通の LV（1〜7）
export const mastery = (op, i) => drill(op)[i];            // スキル i の特化（0〜3）
export const skillStep = (op, i) => skillLv(op) + mastery(op, i); // 1〜10
// 次の強化に要るもの。i = 0 なら共通の LV、1〜3 ならそのスキルの特化。これ以上なければ null
export const skillCost = (op, i) => { const c = i ? GEAR[op].skills[i - 1].cost[mastery(op, i)] : GEAR[op].all[skillLv(op) - 1]; return c ? bill(c) : null; };
// まだできないわけ。できるなら ''。本家と同じく、LV5から昇進1、特化は昇進2で LV7 から
export const skillGate = (op, i) => (i ? (rank(op).e < 2 ? '昇進2 で特化できます' : skillLv(op) < 7 ? 'スキルLV7 で特化できます' : '') : skillLv(op) > 3 && !rank(op).e ? '昇進1 で、LV5から上に強化できます' : '');
export const canTrain = (op, i) => !!skillCost(op, i) && !skillGate(op, i) && enough(skillCost(op, i));
export function train(op, i) { if (!canTrain(op, i)) return false; pay(skillCost(op, i)); const s = [...drill(op)]; s[i]++; depot.skills[op] = s; return true; }

// ---------- モジュール ----------
// 特性は、本家の条件と効果をこのアプリの仕組みに置き換える。[何を, 段階1の大きさ]。段階2で1.5倍、段階3で2倍
//   攻撃力・追加ダメージ・防御無視 = pow / 攻撃速度・再配置 = quick / SP = sp / コスト = dp / 回避・防御・復活 = grace / 足止め・ブロック数 = hold / 治療 = heal
const TRAITS = {
  'AFT-X': ['quick', 0.08], 'AGE-Y': ['quick', 0.12], 'AMB-X': ['hold', 0.03], 'AMB-Y': ['grace', 8], 'ART-X': ['pow', 0.1], 'ART-Y': ['pow', 0.08], 'BAR-X': ['pow', 0.08], 'BEA-X': ['hold', 0.03], 'BEA-Y': ['grace', 8], 'BLA-X': ['pow', 0.1], 'BLA-Δ': ['pow', 0.08], 'BOM-X': ['pow', 0.1],
  'CCR-X': ['pow', 0.1], 'CCR-Y': ['sp', 0.1], 'CCR-Δ': ['pow', 0.08], 'CEN-X': ['pow', 0.1], 'CHG-X': ['dp', 1.5], 'CHG-Y': ['pow', 0.1], 'DEC-X': ['sp', 0.12], 'DEC-Y': ['hold', 0.03], 'DRE-X': ['pow', 0.12], 'DRE-Y': ['grace', 10], 'EXE-X': ['dp', 1.5], 'EXE-Y': ['pow', 0.1],
  'FGT-X': ['grace', 8], 'FGT-Y': ['quick', 0.1], 'FUN-X': ['pow', 0.1], 'GEE-X': ['sp', 0.12], 'GUA-X': ['heal', 0.12], 'GUA-Y': ['grace', 8], 'HOK-X': ['pow', 0.12], 'HOK-Y': ['hold', 0.03], 'INC-X': ['heal', 0.1], 'LIB-X': ['pow', 0.12], 'LOR-X': ['pow', 0.1], 'LOR-Δ': ['pow', 0.1],
  'MAR-X': ['pow', 0.1], 'MAR-Y': ['quick', 0.08], 'MER-X': ['dp', 1.5], 'MER-Y': ['pow', 0.12], 'MSC-X': ['sp', 0.1], 'MSC-Y': ['quick', 0.12], 'MSC-Δ': ['pow', 0.08], 'PHY-X': ['heal', 0.12], 'PHY-Y': ['heal', 0.1], 'PRO-X': ['grace', 8], 'PRO-Y': ['hold', 0.03], 'REA-X': ['grace', 8],
  'RIN-X': ['heal', 0.1], 'RIN-Y': ['heal', 0.12], 'RIT-X': ['pow', 0.12], 'RPR-X': ['pow', 0.12], 'SBL-X': ['grace', 8], 'SBL-Y': ['grace', 10], 'SIE-X': ['pow', 0.12], 'SOL-X': ['pow', 0.08], 'SOL-Y': ['dp', 1.5], 'SPC-X': ['pow', 0.08], 'SPC-Y': ['dp', 1.5], 'SUM-Y': ['pow', 0.1],
  'SWO-X': ['pow', 0.1], 'SWO-Y': ['pow', 0.08], 'TAC-X': ['grace', 8], 'TAC-Y': ['pow', 0.12], 'UNY-X': ['grace', 8], 'UNY-Y': ['pow', 0.08], 'WAH-X': ['grace', 8], 'WAH-Y': ['heal', 0.12],
};
const fine = v => Math.round(v * 1000) / 1000, pct = v => `${Math.round(v * 100)}%`;
const SAY = { pow: v => `自分の技の威力+${pct(v)}`, quick: v => `自分の出番が${pct(v)}早い`, sp: v => `自分のスキルが${pct(v)}早くたまる`, dp: v => `自分の出番ごとに大技ゲージ+${v}%`, grace: v => `コンボの猶予+${v}秒`, hold: v => `ボスの制限時間+${fine(v * 100)}%`, heal: v => `予備時間の回復+${pct(v)}` };
export const MOD_LV = 60; // 昇進2でこの LV になると開く
const shelf = op => depot.mods[op] ?? [0, ...GEAR[op].mods.map(() => 0)];
export const modsOf = op => GEAR[op].mods;
export const modOpen = op => modsOf(op).length > 0 && rank(op).e > 1 && rank(op).lv >= MOD_LV;
export const modStage = (op, i) => shelf(op)[i];           // i 番目（1から）のモジュールの段階（0 = まだない）
// 段階 lv のモジュールの中身。i と lv を省くと、いま付けているもの。なければ null
export function module(op, i = shelf(op)[0], lv = i && modStage(op, i)) {
  if (!i || !lv) return null;
  const m = modsOf(op)[i - 1], [key, v] = TRAITS[m.type], trait = [key, fine(v * (1 + lv) / 2)];
  return { i, lv, type: m.type, name: m.name, add: m.add[lv - 1], trait, say: SAY[key](trait[1]) };
}
export const modCost = (op, i) => { const c = modsOf(op)[i - 1].cost[modStage(op, i)]; return c ? bill(c) : null; };
export const canBuild = (op, i) => modOpen(op) && !!modCost(op, i) && enough(modCost(op, i));
export function build(op, i) { if (!canBuild(op, i)) return false; pay(modCost(op, i)); const s = [...shelf(op)]; if (!s[i]++) s[0] = i; depot.mods[op] = s; return true; } // 新しく作ったら、そのまま付ける
export function equip(op, i) { if (i && !modStage(op, i)) return; const s = [...shelf(op)]; s[0] = i; depot.mods[op] = s; }

export const canCraft = id => !!RECIPES[id] && enough([[LMD, RECIPES[id][0]], ...RECIPES[id][1]]);
export function craft(id) { if (!canCraft(id)) return false; pay([[LMD, RECIPES[id][0]], ...RECIPES[id][1]]); give([[id, 1]]); return true; }
// この人たちの育成に、まだ足りない数。番号 → [個数, 何に]。昇進 → スキル → モジュールの順に、持っている分を充てる
// 先の長いものまで数えると全部が足りないことになるので、スキルは今の昇進で上げられる所まで、特化はいちばん進めている1つ、モジュールは1つだけ
export function lacks(team) {
  const need = { 昇進: [], スキル: [], モジュール: [] }, out = {}, left = {};
  for (const op of team) {
    const { e } = rank(op), { all, skills, mods } = GEAR[op];
    for (let k = e; k < topRank(op); k++) need.昇進.push(...costAt(op, k));
    for (let k = skillLv(op) - 1; k < (e ? 6 : 3); k++) need.スキル.push(...bill(all[k]));
    if (e > 1) { const i = skills.reduce((a, _, k) => (mastery(op, k + 1) % 3 >= mastery(op, a) % 3 && mastery(op, k + 1) < 3 ? k + 1 : a), skills.length); for (let k = mastery(op, i); k < 3; k++) need.スキル.push(...bill(skills[i - 1].cost[k])); }
    if (modOpen(op)) { const i = shelf(op)[0] || 1; for (let k = modStage(op, i); k < 3; k++) need.モジュール.push(...bill(mods[i - 1].cost[k])); }
  }
  for (const [why, list] of Object.entries(need)) {
    const sum = {};
    for (const [id, n] of list) if (+id !== LMD) sum[id] = (sum[id] ?? 0) + n;
    for (const id in sum) { left[id] = (left[id] ?? has(id)) - sum[id]; if (left[id] < 0 && !out[id]) out[id] = [-left[id], why]; }
  }
  return out;
}
export const wants = team => Object.fromEntries(Object.entries(lacks(team)).map(([id, [n]]) => [id, n]));

// ---------- 使った分のごほうび ----------
// 5時間制限は1時間分（5分の1）ごと、週制限は10分の1ごとに1つ。後ろほど珍しい。s = 初級SoC、S = 上級SoC、数字 = レア度
export const LADDER = { five: [2, 3, 's', 4, 5], week: [3, 's', 3, 4, 's', 4, 'S', 4, 5, 5] };
const pool = tier => Object.keys(ITEMS).filter(id => (tier === 's' || tier === 'S' ? isSoc(id) && id % 10 === (tier === 's' ? 1 : 3) : id > 10000 && ITEMS[id][1] === tier));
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
// ---------- ポーション ----------
const cleanNum = v => Number(v.toFixed(2)).toString();
export function pruneElixirs(now = Date.now()) {
  if (depot.elixirs.some(x => x[1] <= now)) depot.elixirs = depot.elixirs.filter(x => x[1] > now);
  return depot.elixirs;
}
// 効果 key の、いまの加算合計と乗算の積（5時間ポーションは足し算、週ポーションは掛け算）
export function elixir(key, now = Date.now()) {
  let add = 0, mul = 1;
  for (const [id, end] of pruneElixirs(now)) {
    const p = POTIONS[id];
    if (p && p[2] === key && end > now) { if (p[5]) mul *= p[3]; else add += p[3]; }
  }
  return { add, mul, scale: (1 + add) * mul };
}
// ポーションを1本飲む。同じ効果は加算（5時間）や乗算（週）で重ね掛けできる
export function drink(id, now = Date.now()) {
  const p = POTIONS[id];
  if (!p || !has(id)) return false;
  pay([[+id, 1]]);
  depot.elixirs.push([+id, now + p[4] * 60e3]);
  if (p[2] === 'hold' && depot.op && depot.op.end > now) {
    depot.op.end = p[5] ? now + (depot.op.end - now) * p[3] : depot.op.end + RAIDS[depot.op.id].min * 60e3 * p[3];
  }
  return true;
}
export function potionText(id) {
  const p = POTIONS[id];
  if (!p) return '';
  const [, , key, v, min, mul, label] = p;
  const mag = mul ? `×${cleanNum(v)}倍（乗算）` : key === 'grace' ? `+${v}秒（加算）` : `+${Math.round(v * 100)}%（加算）`;
  return `${label} ${mag}・${min >= 60 ? `${min / 60}時間` : `${min}分`}`;
}
export function activeElixirs(now = Date.now()) {
  const map = new Map();
  for (const [id, end] of pruneElixirs(now)) {
    const [, , key, v, , mul, label] = POTIONS[id];
    const cur = map.get(key) ?? { key, label, add: 0, mul: 1, n: 0, end: 0, broken: false };
    if (mul) { cur.mul *= v; cur.broken = true; } else cur.add += v;
    cur.n++; cur.end = Math.max(cur.end, end);
    map.set(key, cur);
  }
  return [...map.values()];
}
export function formatElixir({ key, add, mul }) {
  if (key === 'grace') return [add && `+${Math.round(add)}秒`, mul > 1 && `×${cleanNum(mul)}倍`].filter(Boolean).join('・');
  if (mul === 1) return `+${Math.round(add * 100)}%`;
  if (!add) return `×${cleanNum(mul)}倍`;
  return `×${cleanNum((1 + add) * mul)}倍（+${Math.round(add * 100)}%×${cleanNum(mul)}）`;
}
// 制限を使い切ったときのランダムなポーション抽選。k = 'five'（加算）または 'week'（乗算・壊れ）
export function brew(k, count = 1, rand = Math.random) {
  const list = Object.keys(POTIONS).map(Number).filter(id => POTIONS[id][5] === (k === 'week'));
  const out = [];
  for (let i = 0; i < count; i++) out.push([list[Math.floor(rand() * list.length)], 1]);
  return out.length ? give(out) : [];
}

export const earn = (tokens, now = Date.now()) => { depot.lmd += tokens / 4 * elixir('lmd', now).scale; }; // 書いた分と技の分から、龍門幣がたまる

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
    ['15-9', '減圧症', '侵入式コールコマンド', 10000, '術', [[31093, 1], [30022, 1]]], ['13-15', '束の間の集い', 'サルカズ骨骸拷問者', 20000, '術', [[31083, 1], [30032, 1]]], ['17-17', '疑うことなく', '踊る「ルサルカ」', 37500, '物理', [[31073, 2]]],
    ['12-13', '逆光の影', '「グレーシルクハット」', 36000, '術', [[31063, 2]]], ['11-8', '停滞', 'ナハツェーラーの使徒', 40000, '術', [[31043, 2]]],
  ]],
  // SoC は職業の組ごと。[職業, 職業] のどちらかが落ちる。HPは、本家の敵では少なすぎるのでそろえた
  ['soc', [
    ['PR-A-1', '守備', '凶悪流れ者', 12000, '物理', ['s', 3, 6]], ['PR-B-1', '干渉', '機動盾兵', 12000, '術', ['s', 4, 5]], ['PR-C-1', '急行', '凶暴猟犬', 12000, '物理', ['s', 1, 7]], ['PR-D-1', '突破', '潜入者', 12000, '術', ['s', 2, 8]],
    ['PR-A-2', '防衛', 'サルカズ大剣隊長', 30000, '物理', ['S', 3, 6]], ['PR-B-2', '打撃', '飛龍', 30000, '術', ['S', 4, 5]], ['PR-C-2', '突撃', 'クラウンスレイヤー', 30000, '物理', ['S', 1, 7]], ['PR-D-2', '猛攻', '凶悪伐採者', 30000, '物理', ['S', 2, 8]],
  ]],
  // スキルの本。本家では敵の群れなので、HPは SoC の作戦にそろえた
  ['book', [['CA-2', '探査基地一掃', '怪鳥', 12000, '術', [[3301, 3]]], ['CA-3', '巡回経路一掃', '暴徒', 20000, '術', [[3302, 3], [3301, 2]]], ['CA-5', '戦略要路一掃', '飛龍', 30000, '術', [[3303, 3], [3302, 2]]]]],
  // 龍門幣。本家でもらえる額の3倍（技や制限の報酬とそろえた）
  ['gold', [['CE-1', '個人家具護送（初級）', '兵士', 12000, '術', [[LMD, 5100]]], ['CE-3', '希少原料護送（中級）', '流れ者', 20000, '物理', [[LMD, 12300]]], ['CE-6', '実験機材護送（上級）', 'クラッシャー', 30000, '術', [[LMD, 30000]]]]],
  // 作戦記録。本家でもらえる経験値の5倍（ふつうの作戦の約1.7 / 2.5 / 4.2倍になるよう、龍門幣の作戦とそろえた）
  ['exp', [['LS-1', '遭遇戦演習（初級）', 'ゴースト兵', 12000, '物理', [[2002, 15], [2001, 10]]], ['LS-3', '陣地戦演習（中級）', '伐採者', 20000, '物理', [[2003, 15], [2002, 10], [2001, 5]]], ['LS-6', '機動戦演習（上級）', 'ヴェンデッタ', 30000, '物理', [[2004, 20], [2003, 10]]]]],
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
const EXTRA = { boss: [[3401, 1], [3402, 5]], last: [[3401, 1], [3403, 3]] }; // モジュールの材料。本家では作戦から落ちないので、章ボスと決戦に足した
export const KINDS = { mid: '中ボス', soc: 'SoC', book: 'アーツ学', gold: '龍門幣', exp: '作戦記録', boss: '章ボス', last: '決戦' };
export const RAIDS = Object.fromEntries(list.flatMap(([kind, l]) => l.map(([id, name, boss, hp, weak, drop, phases = 1]) => [id, { id, kind, min: Math.max(10, Math.round((hp * phases / PAR * 1.5 + 3) / 5) * 5), name, boss, hp: hp * phases, weak, phases, drop: drop[0] === 's' || drop[0] === 'S' ? drop.slice(1).map(j => [3200 + j * 10 + (drop[0] === 's' ? 1 : 3), drop[0] === 's' ? 2 : 1]) : [...drop, ...(EXTRA[kind] ?? [])], either: typeof drop[0] === 'string' }])));
export const jobsOf = id => SOC[Math.floor((id - 3200) / 10) - 1]; // SoC の職業
const WEAK = 1.3;
export const edge = (raid, arts, now = Date.now()) => { if (raid?.weak !== (arts ? '術' : '物理')) return 1; const { add, mul } = elixir('weak', now); return (WEAK + add) * mul; }; // 弱点を突いたときの倍率
export const limit = (raid, team, now = Date.now()) => { const { add, mul } = elixir('hold', now); return raid.min * 60 * (1 + force(team, 'hold') + add) * mul; }; // 制限時間（秒）。防御力とポーションで伸びる
export const speed = () => (depot.pace[0] > 5 ? depot.pace[1] / depot.pace[0] : PAR); // いつもの速さ（1分あたり）。まだ測れていなければ、5時間で60万の速さ
export function tempo(sec, tokens) { const k = 0.5 ** (sec / 60 / 120); depot.pace = [depot.pace[0] * k + sec / 60, depot.pace[1] * k + tokens]; } // 2時間前の書き方は半分の重さで数える
// ボスの体力の倍率 h で、もらえるものが何倍になるか。上げるほど、かかる時間より多くもらえ、下げると時間より減る
export const bounty = (h = depot.hard) => (h < 1 ? h * h : h ** 1.5);
const coins = raid => (raid.kind === 'gold' ? [] : [[LMD, raid.hp / 4]]); // どの作戦でももらえる龍門幣。龍門幣の作戦は、落とすものに入っている
export const drops = (raid, now = Date.now()) => {
  const gift = bounty() * elixir('loot', now).scale, lmdK = elixir('lmd', now).scale, expK = elixir('exp', now).scale;
  return [...raid.drop, ...coins(raid)].map(([id, n]) => [id, n * gift * (id === LMD ? lmdK : CARDS[id] ? expK : 1)]);
}; // もらえる見込みの個数。端数は、その割合で1つ増える

export function start(id, team, now) { const max = Math.round(RAIDS[id].hp * depot.hard); return depot.op = { id, hp: max, max, start: now, end: now + limit(RAIDS[id], team, now) * 1000 }; }
// ボスに当たった。'phase' = 次の形態へ、'win' = 倒した
export function hurt(n) {
  const o = depot.op, step = o.max / RAIDS[o.id].phases, at = v => Math.ceil(v / step), was = at(o.hp);
  o.hp = Math.max(0, o.hp - n);
  return o.hp <= 0 ? 'win' : at(o.hp) < was ? 'phase' : '';
}
export function win(team, now, rand = Math.random) { // 素材を渡す
  const { id, max, start } = depot.op, r = RAIDS[id], h = max / r.hp, lootK = elixir('loot', now).scale, lmdK = elixir('lmd', now).scale, expK = elixir('exp', now).scale, gift = bounty(h) * lootK, easy = h < 0.999, sec = Math.round((now - start) / 1000), [n, best] = depot.clears[id] ?? [0, 0], first = !n && !easy, one = r.either && useful(r.drop.map(x => x[0]), team, rand);
  const main = r.drop.filter(d => !one || d[0] === one).map(([id, n]) => {
    const k = gift * (id === LMD ? lmdK : CARDS[id] ? expK : 1);
    return [id, id === LMD ? Math.round(n * k) : Math.floor(n * k + rand())];
  }).filter(d => d[1]);
  const more = first ? [[useful(pool({ mid: 3, soc: 3, book: 3, gold: 3, exp: 3, boss: 4, last: 5 }[r.kind]), team, rand), 1]] : [];
  if (!easy) depot.clears[id] = [n + 1, best ? Math.min(best, sec) : sec]; // 体力を下げたときは、撃破の記録にも初回の報酬にも数えない
  depot.op = null;
  return { raid: r, sec, first, got: give([...main, ...more, ...(r.kind === 'exp' ? [] : records(r.hp * gift * expK * 0.4)), ...coins(r).map(([id, n]) => [id, Math.round(n * gift * lmdK)])]) };
}
// その素材を落とす作戦
export const sources = id => Object.values(RAIDS).filter(r => r.drop.some(d => d[0] === +id));

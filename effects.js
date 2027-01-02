// スキルと素質の効果。画面に触らないので node でテストできる（effects.test.js）。
// 原作の効果を、このアプリの仕組みに置き換えている。敵の攻撃にあたるのは「時間切れ」。
//   ダメージ = 威力（pow・n） / 攻撃力+ = atk / 防御力-・術耐性-・脆弱 = vul / 攻撃速度+ = spd / SP回復・引き寄せ = sp・call
//   治療・突き飛ばし = time（予備時間） / 防御力+・回避 = def（猶予） / バリア・HP1で耐える = guard / 所持コスト = dp（大技ゲージ。コスト2で1%）
//   スタン・バインド = stop / 継続ダメージ・反撃・召喚物 = echo / 爆弾・マーク = bomb / 再配置の速さ = again / 使うほど強い = grow / チャージ = charge（考えて手を止めた時間でたまる） / 自身がスタン = rest / 状態異常の解除 = cure
// 長さは秒でなく「技の回数」で数える。考えている間に効果が減らない。原作の秒数は、およそ5秒で1回に直した。攻撃力の上がる時間が長いスキルは、通常攻撃（1画ごと）が強くなるので echo。SPの少ない「次の通常攻撃時」は、すぐ次へ回るので spd
import { OPERATORS } from './ops.js';
import { STATS } from './stats.js';
import { GEAR } from './gear.js';
import { might, force, unlocked, pinned, skillStep, elixir } from './growth.js';

const ON = Infinity; // 原作の「退場まで効果継続」= コンボが続く間
const RAPID = { pow: 1.45, spd: [0.25, 3] }, FORCE = { pow: 1.7, echo: [0.3, 20] }, STRIKE = { pow: 2.9, spd: [0.3, 1] }, CHARGE_IN = { pow: 0.6, dp: 6 }, MEND = { pow: 0.3, time: 10, heal: [0.9, 5] }; // 名前が同じスキルは効果も同じ

// 編成の仲間の範囲。melee・arts などの言葉は WHO で読む
const GROUP = {
  kaz: ['flametail', 'nearl', 'mlynar', 'platinum'], abyssal: ['skadi', 'specter', 'gladiia'], sui: ['chongyue', 'nian', 'shu', 'dusk', 'ling'], ammo: ['chenholi', 'typhon', 'wisadel', 'lumen', 'exualter'],
  arts: ['surtr', 'texalter'], // 職業の決まりから外れて、術で攻撃する人
};
const WHO = { self: '自身', near: '隣の枠の隊員', melee: '近距離の隊員', arts: '術', phys: '物理', kaz: 'カジミエーシュ', abyssal: 'アビサルハンター', sui: '歳', ammo: '弾薬を使う隊員' };
export const isArts = op => ['術師', '補助', '医療'].includes(OPERATORS[op].job) || GROUP.arts.includes(op);
function fits(who, op, from, team) {
  if (!who) return true;
  if (who === 'self') return op === from;
  if (who === 'near') return Math.abs(team.indexOf(op) - team.indexOf(from)) === 1;
  if (who === 'arts' || who === 'phys') return isArts(op) === (who === 'arts');
  if (who === 'melee') return ['先鋒', '前衛', '重装', '特殊'].includes(OPERATORS[op].job);
  return GROUP[who]?.includes(op) ?? OPERATORS[op].job === who;
}

// スキル（通常攻撃を除く）。ops.js の skills と同じ順
export const EFFECTS = {
  amiya: [{ spd: [0.35, 5] }, { pow: 2.2, n: 8, rest: 1 }, { pow: 3, rest: 1 }],
  texas: [CHARGE_IN, { pow: 1.7, n: 2, dp: 6, stop: 1 }],
  bagpipe: [RAPID, { pow: 2, n: 2, charge: 2 }, { pow: 2.4, n: 3, def: [20, 4] }],
  chen: [{ pow: 1.7, stop: 1 }, { pow: 2.2, n: 2 }, { pow: 2.6, n: 10, stop: 2 }],
  silverash: [STRIKE, { pow: 0.5, def: [40, 4], time: 15 }, { pow: 3, n: 3, def: [-30, 5] }],
  surtr: [{ pow: 2.4, again: 3 }, { pow: 2, echo: [0.3, 16] }, { pow: 2.6, time: 30, atk: [1, ON, 'self'], def: [-40, ON] }],
  skadi: [RAPID, { open: [1.7, 12] }, { pow: 2.3, def: [30, 8] }],
  blaze: [STRIKE, { atk: [1, ON, 'self'], def: [15, ON] }, { pow: 2.8, time: -10 }],
  thorns: [FORCE, { pow: 0.5, echo: [0.6, 20], def: [30, 6] }, { pow: 1.6, spd: [0.15, 5], grow: [0.6, 1] }],
  hoshiguma: [{ pow: 1.4, def: [40, 5] }, { pow: 0.5, echo: [0.6, 24], def: [15, 5] }, { pow: 2.4, n: 3, def: [40, 4] }],
  saria: [{ pow: 0.5, time: 15 }, { pow: 0.4, time: 20 }, { pow: 0.5, time: 20, vul: [0.55, 5, 'arts'] }],
  exusiai: [{ pow: 1.6, n: 3, spd: [0.3, 1] }, { pow: 1.9, n: 4 }, { pow: 2.6, n: 5, spd: [0.25, 3] }],
  w: [{ pow: 2, stop: 1 }, { pow: 0.8, bomb: [2, 0.4], stop: 1 }, { pow: 1.6, n: 4, bomb: [3, 0.4], stop: 2 }],
  eyja: [{ pow: 1.3, spd: [0.25, 4], grow: [0.6, 1] }, { pow: 2, vul: [0.25, 3, 'arts'] }, { pow: 2.8, n: 6 }],
  mostima: [FORCE, { pow: 1.4, n: 7, stop: 4 }, { pow: 2.4, stop: 2, time: 10 }],
  nightingale: [MEND, { pow: 0.3, time: 10, guard: 1 }, { pow: 0.3, time: 20, def: [60, 8] }],
  angelina: [{ pow: 1.8, echo: [0.3, 20] }, { pow: 1.2, n: 6, spd: [0.35, 5] }, { pow: 2.2, n: 5, stop: 3 }],
  phantom: [{ pow: 0.6, guard: 1, again: 3 }, { pow: 1.8, n: 10, again: 3 }, { pow: 1.8, stop: 1, time: 5, again: 4 }],
  siege: [CHARGE_IN, { pow: 2.1, dp: 2 }, { pow: 2.6, stop: 1 }],
  saileach: [{ pow: 0.2, dp: 9 }, { pow: 0.2, dp: 10, time: 10, def: [20, 3] }, { pow: 1.4, dp: 5, stop: 2, vul: [0.3, 3] }],
  flametail: [{ pow: 0.8, dp: 3, def: [30, 2] }, { pow: 1.7, n: 2, dp: 7, def: [20, 3] }, { pow: 1.6, n: 3, dp: 4, spd: [0.2, 2] }],
  muelsyse: [{ pow: 1.2, dp: 7, spd: [0.2, 3] }, { pow: 0.5, dp: 8, time: 10, copy: 1 }, { pow: 0.5, dp: 8, stop: 1, copy: 1 }],
  ines: [{ dp: 1, echo: [0.5, 8] }, { pow: 1.4, dp: 4, spd: [0.3, 5] }, { pow: 1.7, dp: 5, again: 4 }],
  mountain: [{ pow: 2, n: 2, spd: [0.3, 1] }, { pow: 1.5, time: 15 }, { pow: 2.5, n: 2, time: 10 }],
  chongyue: [{ pow: 2.4, n: 3, charge: 2 }, { pow: 2.4, n: 2, stop: 1 }, { pow: 1.8, grow: [0.4, 5] }],
  hellagur: [{ pow: 1.8, n: 2, spd: [0.3, 1] }, { pow: 1.9, n: 2, def: [35, 3] }, { pow: 2.4, n: 3 }],
  nearl: [{ pow: 1.3, atk: [0.7, ON, 'self'], spd: [0.2, 3] }, { pow: 2.6, guard: 1, again: 5 }, { pow: 2.4, n: 2, stop: 2, def: [30, 4] }],
  mlynar: [{ pow: 2, def: [30, 5] }, { pow: 2.3, n: 2, charge: 2 }, { pow: 1.8, n: 5, atk: [0.5, 6, 'kaz'] }],
  irene: [{ pow: 1.9, n: 2, stop: 1 }, { pow: 2.1, stop: 2 }, { pow: 2.8, n: 12, stop: 1 }],
  nian: [{ pow: 1.5, def: [35, 5] }, { pow: 0.4, echo: [0.5, 24], def: [50, 6] }, { pow: 1.5, def: [60, 8], cure: 1 }],
  mudrock: [{ pow: 0.7, def: [50, 6] }, { pow: 1.7, time: 10, stop: 1 }, { pow: 2.4, stop: 2, def: [30, 5] }],
  shu: [{ pow: 0.5, time: 15 }, { pow: 0.3, time: 25, def: [15, 4] }, { pow: 0.6, time: 15, atk: [0.25, 5], spd: [0.15, 5] }],
  penance: [{ pow: 2, stop: 1 }, { pow: 0.4, echo: [0.6, 16], def: [45, 4] }, { pow: 2.8, guard: 1 }],
  typhon: [RAPID, { pow: 1.7, n: 2, stop: 1, grow: [0.5, 1] }, { pow: 2.8, n: 5, stop: 1 }],
  rosmontis: [{ pow: 1.8, n: 2, spd: [0.3, 1] }, { pow: 2, n: 3, stop: 1 }, { pow: 1.9, n: 2, stop: 1, vul: [0.3, 4, 'phys'] }],
  wisadel: [{ pow: 1.9, n: 3, stop: 1 }, { pow: 2.2, n: 4, spd: [0.2, 3] }, { pow: 2.8, echo: [0.5, 30] }],
  chenholi: [{ pow: 1.9, n: 4, spd: [0.3, 1] }, { pow: 1.3, vul: [0.3, 4, 'phys'] }, { pow: 2, n: 8, vul: [0.4, 5, 'phys'] }],
  ifrit: [{ pow: 1.2, spd: [0.3, 4] }, { pow: 1.6, vul: [0.3, 3, 'phys'], echo: [0.4, 12] }, { pow: 2, n: 6, vul: [0.2, 5, 'arts'], time: -10 }],
  ceobe: [{ pow: 2.1, stop: 1 }, { pow: 1.3, n: 4, spd: [0.35, 6] }, { pow: 2.8, vul: [0.2, 3] }],
  goldenglow: [{ pow: 1.2, spd: [0.2, 5], echo: [0.4, 20] }, { atk: [0.6, ON, 'self'], echo: [0.15, ON] }, { pow: 1.6, n: 6, echo: [0.8, 24] }],
  dusk: [{ pow: 2.5, charge: 2 }, { pow: 1.6, spd: [0.2, 4], low: [0.5, 0.3] }, { pow: 2, echo: [0.6, 30] }],
  logos: [{ atk: [1, ON, 'self'], low: [0.2, 1.5] }, { pow: 1.6, n: 6, grow: [0.5, 3] }, { pow: 3, n: 4, def: [30, 5] }],
  hoolheyak: [{ pow: 2, n: 2, stop: 1 }, { pow: 2.4, n: 9, stop: 1 }, { pow: 2.7, stop: 2 }],
  kaltsit: [{ pow: 0.5, def: [50, 6] }, { pow: 1.7, spd: [0.35, 4] }, { pow: 3.2, time: -10 }],
  shining: [{ pow: 0.3, time: 10, heal: [0.8, 4] }, { pow: 0.3, guard: 1, def: [25, 3] }, { pow: 0.3, time: 15, def: [80, 8] }],
  reed: [{ ...RAPID, time: 10 }, { pow: 0.8, time: 15, echo: [0.6, 18] }, { pow: 2, echo: [0.6, 24] }],
  suzuran: [{ pow: 1.8, spd: [0.15, 5] }, { pow: 1.2, n: 3, atk: [0.6, ON, 'self'] }, { pow: 0.2, time: 20, vul: [0.5, 6], stop: 2 }],
  skalter: [{ pow: 0.2, time: 30, def: [30, 5] }, { pow: 0.2, atk: [0.2, ON] }, { pow: 0.7, atk: [0.8, 4], time: -15 }],
  ling: [{ pow: 1.2, spd: [0.2, 4], echo: [0.4, 20] }, { pow: 2.2, n: 2, stop: 1 }, { pow: 1.6, echo: [0.8, 30], def: [30, 5] }],
  virtuosa: [{ pow: 2, vul: [0.15, 2] }, { spd: [0.25, 4], vul: [0.25, 4] }, { pow: 0.2, atk: [0.3, 8], def: [30, 8] }],
  texalter: [{ pow: 1.7, echo: [0.6, 14], again: 4 }, { pow: 1.6, n: 2, vul: [0.3, 3, 'arts'], again: 4 }, { pow: 2.4, n: 8, stop: 2, again: 5 }],
  gladiia: [{ pow: 1.8, sp: 1 }, { pow: 1.9, n: 2, sp: 1 }, { pow: 1.8, n: 5, stop: 1, sp: 2 }],
  mizuki: [{ pow: 2.2, charge: 2 }, { pow: 1.5, n: 2, spd: [0.25, 4], stop: 1 }, { pow: 2.8, n: 3, stop: 2, time: -10 }],
  lee: [{ atk: [0.6, ON, 'self'], def: [20, ON] }, { pow: 0.6, spd: [0.2, 2], bomb: [5, 0.35] }, { pow: 1.6, time: 10, def: [30, ON] }],
  saga: [CHARGE_IN, { pow: 2.2, n: 2, dp: 2 }, { pow: 2, dp: 10, low: [0.5, 0.5] }],
  lappland: [{ atk: [0.7, ON, 'self'], def: [15, ON] }, { pow: 2.2, n: 2, echo: [0.3, 16] }],
  ayerscarpe: [{ pow: 1.7, n: 3, stop: 1 }, { pow: 2.2, n: 3, atk: [0.25, 4, 'melee'] }],
  specter: [FORCE, { pow: 2.6, guard: 1, rest: 1 }],
  laplume: [{ pow: 1.8, n: 2, spd: [0.3, 1] }, { pow: 1.7, spd: [0.35, 5], low: [0.5, 0.5] }],
  platinum: [FORCE, { pow: 1.2, atk: [1, ON, 'self'] }],
  azureus: [{ pow: 1.9, n: 2, spd: [0.3, 1] }, { pow: 1.9, n: 4, echo: [0.3, 16] }],
  kroos: [{ pow: 1.5, n: 2, again: 4 }],
  ebenholz: [{ pow: 1.6, n: 9, spd: [0.25, 2] }, { pow: 1.4, n: 4, echo: [0.5, 16], sp: 1 }, { pow: 2.6, spd: [0.3, 4] }],
  ansel: [{ pow: 0.4, time: 20 }],
  ptilopsis: [MEND, { pow: 0.3, time: 25, spd: [0.25, 5] }],
  lumen: [{ pow: 0.3, time: 15 }, { pow: 0.3, time: 25, cure: 1 }, { pow: 0.4, time: 20, cure: 1, spd: [0.1, 5] }],
  exualter: [{ pow: 2, n: 8 }, { pow: 2, n: 6, guard: 1, spd: [0.3, 4] }, { pow: 2, n: 5, call: 'melee' }],
};
// ---------- 何回の出番に1回出るか ----------
// 本家のSPを秒に直し（攻撃で回復 = 攻撃の間隔、被弾で回復 = 3秒に1回、常に発動 = 30秒とみなす）、12秒を1回と数える。SPが少なくても、強い技は2〜3回に1回まで
const NEED = Object.fromEntries(Object.keys(EFFECTS).map(op => [op, EFFECTS[op].map(({ pow = 1 }, i) => {
  const [sp, how] = STATS[op].sp[i], sec = how === 'p' ? 30 : sp * { t: 1, a: STATS[op].t, d: 3 }[how];
  return EFFECTS[op].length < 2 ? 1 : Math.max(pow >= 2.4 ? 3 : pow >= 1.9 ? 2 : 1, Math.min(8, Math.ceil(sec / 12)));
})]));
// めったに出ない技ほど強くする。3回に1回の技を1倍として、毎回なら約0.7倍、8回に1回なら約1.4倍。上に書いた値は、その3回に1回のもの
for (const op in EFFECTS) EFFECTS[op] = EFFECTS[op].map((e, i) => {
  const k = EFFECTS[op].length < 2 ? 1 : (NEED[op][i] / 3) ** 0.35, turns = ([v, n, who]) => [v, n === ON ? n : Math.max(1, Math.round(n * k)), ...(who ? [who] : [])], out = { ...e };
  if (e.pow > 1) out.pow = Math.round(e.pow * k * 20) / 20;
  if (e.time > 0) out.time = Math.round(e.time * k);
  if (e.dp) out.dp = Math.round(e.dp * k);
  for (const key of ['atk', 'vul', 'spd', 'heal', 'def', 'echo']) if (e[key]) out[key] = turns(e[key]);
  return out;
});
// スキルの強化と特化。威力は本家の伸びの通り、ほかの効果はその半分。たまるのに要る回数も、本家の必要SPと同じ割合で減る
const at = (op, skill, key) => GEAR[op].skills[skill - 1][key][skillStep(op, skill) - 1] / 100, memo = new Map();
export const boost = (op, skill) => at(op, skill, 'up');
export function effect(op, skill) { // いまの強さでの効果。画面の説明にも、計算にも使う
  const e = EFFECTS[op][skill - 1], k = boost(op, skill), id = `${op} ${skill} ${k}`, half = 1 + (k - 1) / 2, two = v => Math.round(v * 100) / 100;
  if (k === 1) return e;
  if (!memo.has(id)) {
    const out = { ...e, pow: two((e.pow ?? 1) * k) };
    for (const key of ['atk', 'vul', 'spd', 'heal', 'echo']) if (e[key]?.[0] > 0) out[key] = [two(e[key][0] * half), ...e[key].slice(1)];
    if (e.def?.[0] > 0) out.def = [Math.round(e.def[0] * half), ...e.def.slice(1)];
    if (e.bomb) out.bomb = [e.bomb[0], two(e.bomb[1] * half)];
    for (const key of ['time', 'dp']) if (e[key] > 0) out[key] = Math.round(e[key] * half);
    memo.set(id, out);
  }
  return memo.get(id);
}
// 得意技は半分の回数でたまる（ほかの技も見せたいので、2回に1回まで）。昇進2で2割早くなる
export const every = (op, skill, star) => { const n = NEED[op].length; return n < 2 ? 1 : Math.max(star === skill ? 2 : 1, Math.round(NEED[op][skill - 1] * might(op).sp * at(op, skill, 'sp') * (star === skill ? 0.5 : 1))); };
// 実際に出る割合。何回に1回か。軽い技は、ほかの技がたまるまでのつなぎにも使うので、every より多く出る
const shares = new Map();
export function share(op, skill, star) {
  const id = [op, star, unlocked(op), EFFECTS[op].map((_, i) => every(op, i + 1, star))].join();
  if (!shares.has(id)) {
    const b = { tank: {} }, n = EFFECTS[op].map(() => 0);
    for (let i = 0; i < 240; i++) n[choose(b, op, star) - 1]++;
    shares.set(id, n.map(x => 240 / x));
  }
  return shares.get(id)[skill - 1];
}
// ---------- スキルの重ね。コンボの間、同じスキルを出すたびに重なり、威力と攻撃の効果が強くなる ----------
// 得意技にしなければ、どのスキルも約50分で最大になる。1回で重なる量は、その間に出る回数から決まる（めったに出ない技ほど多い）
export const LAYERS = 20, GAIN = 0.04, FULL = 50 * 60; // 段の数、1段で強くなる割合、最大までの秒
export const WAIT = 10, INK = 10; // 1回に数えるのは10秒まで。書いた量が1秒あたり10トークンに足りなければ、その分だけ少なく数える
export const worth = (sec, wrote) => Math.max(0, Math.min(sec, WAIT, wrote / INK)); // 前の技からの秒数と書いた量 → 重ねに数える秒数。考えている時間や、点を打っただけの分は重ならない
export const pile = (b, op, skill) => Math.floor((b.pile[`${op}${skill}`] ?? 0) * LAYERS + 1e-9);
function heap(b, op, skill, sec, size, useElixir = true) { const k = `${op}${skill}`; b.pile[k] = Math.min(1, (b.pile[k] ?? 0) + sec * (useElixir ? elixir('pile').scale : 1) * size * Math.min(24, share(op, skill, 0)) / FULL); } // 得意技でなければ出ない技は、share が無限になる
export function piled(b, op, skill) { // 重ねた分も入れた効果（威力の分は act で掛ける）
  const e = effect(op, skill), k = 1 + GAIN * pile(b, op, skill), out = { ...e };
  if (k === 1) return e;
  for (const key of ['atk', 'vul', 'echo']) if (e[key]?.[0] > 0) out[key] = [Math.round(e[key][0] * k * 100) / 100, ...e[key].slice(1)];
  if (e.bomb) out.bomb = [e.bomb[0], Math.round(e.bomb[1] * k * 100) / 100];
  return out;
}
// 次に出す技の番号。使えるのは昇進で解放した技だけ（まだの技もたまり続け、解放したらすぐ出る）。たまった技のうち、得意技、なければいちばん珍しいもの（同じなら、長く出ていないもの）。どれもたまっていなければ、いちばん軽い技でつなぐ（強い技が、約束より多く出ないように）。8回待った技は先に出す。昇進2では、2回でたまる技が2つあると、残りが出なくなるため
export function choose(b, op, star = 0) {
  star = pinned(op, star);
  const need = EFFECTS[op].map((_, i) => every(op, i + 1, star)), g = b.tank[op] = (b.tank[op] ?? need.map(n => n / 2)).map(v => v + 1), all = [...need.keys()].slice(0, unlocked(op)), rare = i => (g[i] >= 8 ? 9 : i + 1 === star ? 8.5 : need[i]) + g[i] / 1e4;
  const on = all.filter(i => g[i] >= need[i]), at = on.length ? on.reduce((a, i) => (rare(i) > rare(a) ? i : a)) : all.reduce((a, i) => (need[i] - g[i] / 100 < need[a] - g[a] / 100 ? i : a));
  g[at] = 0;
  return at + 1;
}

// 素質。編成にいる間ずっと効く。昇進すると強くなる（might の talent）。原作の素質のうち、ほかの隊員に効くもの。quick = 技の間隔を縮める割合。need = 歳がこの人数以上
export const TALENTS = {
  bagpipe: ['軍人の作法', { quick: [0.25, '先鋒'] }], chen: ['発破', { quick: [0.05] }], mostima: ['スキルブースト・術師', { quick: [0.25, '術師'] }], suzuran: ['スキルブースト・補助', { quick: [0.25, '補助'] }], ptilopsis: ['スキルブースト', { quick: [0.12] }],
  angelina: ['アクセルフィールド', { quick: [0.08] }], saileach: ['決意の旗', { quick: [0.15, 'near'] }], ayerscarpe: ['索敵支援', { quick: [0.12, 'near'] }],
  skadi: ['深海の捕食者', { atk: [0.16, 'abyssal'] }], eyja: ['フレイムブレス', { atk: [0.16, '術師'] }], siege: ['万獣の王', { atk: [0.1, '先鋒'] }], rosmontis: ['思念維持', { atk: [0.08, '術師'] }], mlynar: ['我関せず', { atk: [0.18, 'kaz'] }],
  exusiai: ['天使の祝福', { atk: [0.08, 'near'] }], exualter: ['銃弾協約', { atk: [0.13, 'ammo'] }], shu: ['天に四時あり', { need: 4, atk: [0.12], quick: [0.15] }],
  ifrit: ['精神融解', { vul: [0.2, 'arts'] }], logos: ['魂抉る声遣', { vul: [0.1, 'arts'] }], w: ['悪巧み', { vul: [0.21, 'phys'], stunned: true }],
  hoshiguma: ['重装戦略態勢', { def: 10 }], nian: ['金城鉄壁', { def: 20 }], nightingale: ['白き悪魔の加護', { def: 15 }], shining: ['黒き悪魔の加護', { def: 15 }],
};

// ---------- 説明文。データから作るので、実際の効果と食い違わない ----------
const pct = v => `${Math.round(v * 100)}%`, sign = v => (v < 0 ? '−' : '+') + Math.abs(v), turns = n => (n === ON ? 'コンボが続く間' : `次の${n}回`);
const whose = w => (w ? `${WHO[w] ?? w}の` : '');
// 印。カード、スキルの説明、書いている間のバーで、同じ字は同じ意味
export const MARKS = { 攻: '味方の攻撃力', 脆: '敵が受けるダメージ', 速: '技の間隔の短さ', 続: '続けて出る', 止: '足止め（効果が減らない）', 追: '1画ごとの追加ダメージ', 爆: '爆発まで', 溜: '考えてためた技', 大: '大技ゲージ', 時: 'コンボの予備時間', 守: 'コンボの猶予', 重: 'スキルの重ね（出すほど強い）', 耐: '時間切れで1分踏みとどまる', 薬: 'ポーションの効果' };
const MARK = { atk: '攻', vul: '脆', spd: '速', quick: '速', sp: '続', call: '続', copy: '続', again: '続', stop: '止', echo: '追', bomb: '爆', charge: '溜', dp: '大', time: '時', heal: '時', def: '守', guard: '耐' };
export const describe = (e, brief) => explain(e, brief).map(x => x[1]).join(' / ');
export function explain(e, brief) { // [印, 文] の並び。brief = ほかの隊員に効くところだけ
  const { pow = 1, n = 1 } = e, out = [], push = (key, s) => out.push([MARK[key] ?? '', s]);
  if (!brief) push('', n > 1 ? `威力${pow}倍の${n}連撃` : pow === 1 ? '通常の威力' : `威力${pow}倍`);
  if (e.grow && !brief) push('', `使うたび威力+${pct(e.grow[0])}${e.grow[1] > 1 ? `（${e.grow[1]}回まで）` : '（1回だけ）'}`);
  if (e.open && !brief) push('', `コンボの最初の${e.open[1]}回以内なら威力+${pct(e.open[0])}`);
  if (e.low && !brief) push('', `5時間制限の残りが${pct(e.low[0])}以下なら威力+${pct(e.low[1])}`);
  if (e.charge && !brief) push('charge', `手を止めて考えた${THINK}秒ごとに1回分ふえる（${e.charge}回まで）`);
  if (e.atk) push('atk', `${turns(e.atk[1])}、${whose(e.atk[2])}攻撃力+${pct(e.atk[0])}`);
  if (e.vul) push('vul', `${turns(e.vul[1])}、敵が受ける${WHO[e.vul[2]] ?? ''}ダメージ+${pct(e.vul[0])}`);
  if (e.spd) push('spd', `${turns(e.spd[1])}、技の間隔−${pct(e.spd[0])}`);
  if (e.sp) push('sp', `次の${e.sp}人がすぐに続く`);
  if (e.call) push('call', `${WHO[e.call] ?? e.call}を1人すぐに呼ぶ`);
  if (e.copy) push('copy', '直前の隊員の効果をもう一度使う');
  if (e.again) push('again', `${e.again}回あとにもう一度登場`);
  if (e.stop) push('stop', `足止め${e.stop}回（味方の効果が減らない）`);
  if (e.echo) push('echo', `${e.echo[1] === ON ? 'コンボが続く間' : `次の${e.echo[1]}画`}、書いた分の${pct(e.echo[0])}を追加ダメージ`);
  if (e.bomb) push('bomb', `${e.bomb[0]}回あとに爆発（それまでの技のダメージの${pct(e.bomb[1])}）`);
  if (e.dp) push('dp', `大技ゲージ+${e.dp}%`);
  if (e.time) push('time', `コンボの予備時間${sign(e.time)}秒`);
  if (e.heal) push('heal', `${turns(e.heal[1])}、回復する予備時間+${pct(e.heal[0])}`);
  if (e.def) push('def', `${turns(e.def[1])}、コンボの猶予${sign(e.def[0])}秒`);
  if (e.guard) push('guard', '時間切れでも1分だけ踏みとどまる');
  if (e.cure) push('', '休みの隊員を復帰させる');
  if (e.rest) push('', '反動で次の出番は休み');
  return out;
}
export function describeTalent(op) {
  const t = TALENTS[op], k = might(op).talent;
  if (!t) return '';
  const [name, e] = t, out = [];
  if (e.atk) out.push(`${whose(e.atk[1])}攻撃力+${pct(e.atk[0] * k)}`);
  if (e.vul) out.push(`${e.stunned ? '足止め中の' : ''}敵が受ける${WHO[e.vul[1]] ?? ''}ダメージ+${pct(e.vul[0] * k)}`);
  if (e.quick) out.push(`${whose(e.quick[1])}出番が${pct(e.quick[0] * k)}早い`);
  if (e.def) out.push(`コンボの猶予+${Math.round(e.def * k)}秒`);
  return `${name}: ${e.need ? `歳が${e.need}人以上なら、` : ''}${out.join('、')}`;
}
// 素質が、この編成のだれに効くか。自分も数える
export function reach(op, team) {
  const [, e] = TALENTS[op] ?? [], who = e && (e.atk ?? e.vul ?? e.quick), sui = team.filter(x => GROUP.sui.includes(x)).length;
  if (!e) return '';
  if (e.need && sui < e.need) return `あと${e.need - sui}人で効く`;
  if (e.def || !who[1]) return '全員に効く';
  const l = team.filter(x => fits(who[1], x, op, team));
  return l.length ? `${l.map(x => OPERATORS[x].name).join('・')}に効く` : '効く相手がいない';
}
// カードに出す、得意なことの印。まだ使えないスキルの分は出さない
const usable = op => EFFECTS[op].slice(0, unlocked(op));
export function tags(op) {
  const n = {};
  for (const e of [...usable(op), TALENTS[op]?.[1] ?? {}]) {
    const good = Object.keys(e).filter(k => MARK[k] && !(k === 'atk' && e.atk[2] === 'self') && !(k === 'time' && e.time < 0) && !(k === 'def' && e.def[0] < 0) && !(k === 'spd' && e.spd[1] === 1)); // 自分だけ、不利になる、一瞬だけのものは得意に数えない
    for (const m of new Set(good.map(k => MARK[k]))) n[m] = (n[m] ?? 0) + 1;
  }
  return Object.keys(n).sort((a, b) => n[b] - n[a]).slice(0, 4);
}

// ---------- 戦況。コンボが切れるまで続く ----------
export const GRACE = 180, POOL = 420, GUARD = 60, MOST = 9, THINK = 30; // 猶予・予備時間の上限・踏みとどまる長さ（秒）、倍率の上限、手を止めて1回分たまるまで（秒）
const LEAST = 120, HASTE = 0.35, FASTEST = 0.5, CHAIN = 0.4; // HASTE = 攻撃速度の上限、FASTEST = 間隔の下限。これより詰めると技が重なりすぎて字が読みにくい。CHAIN = すぐに続くとき
export const fresh = () => ({ turn: 0, count: 0, buffs: [], echo: [], bombs: [], soon: [], tired: [], uses: {}, pool: 0, guard: 0, stop: 0, sp: 0, charge: 0, pace: 1, prev: null, extra: false, tank: {}, pile: {} }); // tank = 技ごとの、たまり具合、pile = スキルごとの重ね（0〜1）
export const board = fresh();
export const reset = () => Object.assign(board, fresh());

const talent = (key, op, team, b) => team.reduce((sum, from) => {
  const e = TALENTS[from]?.[1], t = e?.[key];
  if (!t || (e.need && team.filter(x => GROUP.sui.includes(x)).length < e.need) || (e.stunned && !b.stop)) return sum;
  const k = might(from).talent;
  return key === 'def' ? sum + t * k : fits(t[1], op, from, team) ? sum + t[0] * k : sum;
}, 0);
const sum = (b, key, op, team) => b.buffs.reduce((n, x) => n + (x.key === key && fits(x.who, op, x.from, team) ? x.v : 0), 0);

// 次に出る人と、それまでの間隔の倍率。見るだけで、何も変えない
export function peek(b, team, useElixir = true) {
  const due = b.soon.find(s => s.in <= 0 && team.includes(s.op));
  let i = b.turn;
  if (!due) for (const skip = [...b.tired]; skip.includes(team[i % team.length]) && i < b.turn + team.length; i++) skip.splice(skip.indexOf(team[i % team.length]), 1);
  const op = due?.op ?? team[i % team.length];
  const base = b.sp || due?.now ? CHAIN : Math.max(FASTEST, 1 - Math.min(HASTE, sum(b, 'spd', op, team)) - talent('quick', op, team, b) - might(op).quick);
  const spd = useElixir ? elixir('spd').scale : 1;
  return { op, due, i, pace: spd > 1 ? Math.max(0.2, base / spd) : base };
}
// 次の人を出す
export function take(b, team, useElixir = true) {
  const { op, due, i, pace } = peek(b, team, useElixir);
  if (due) b.soon.splice(b.soon.indexOf(due), 1);
  else {
    for (let k = b.turn; k < i; k++) b.tired.splice(b.tired.indexOf(team[k % team.length]), 1);
    b.turn = i + 1;
  }
  for (const s of b.soon) s.in--;
  if (b.sp) b.sp--;
  b.pace = pace; b.extra = !!due;
  return op;
}

// 技が当たった。base = 効果のないときのダメージ、left = 5時間制限の残り（0〜1）、sec = 重ねに数える秒数。返すもの = 当たるごとのダメージと、大技ゲージに足す%
export function act(b, op, skill, base, team, { left = 1, grand = false, sec = 0, useElixir = true } = {}) {
  if (!grand) heap(b, op, skill, sec, team.length, useElixir);
  const e = piled(b, op, skill), raw = EFFECTS[op][skill - 1].pow ?? 1, key = `${op}${skill}`, used = b.uses[key] ?? 0, more = grand ? 0 : Math.min(e.charge ?? 0, b.charge), n = (e.n ?? 1) * (1 + more);
  b.charge -= more;
  const own = grand ? 1 : raw * (1 + more) * (1 + (e.grow ? e.grow[0] * Math.min(used, e.grow[1]) : 0) + (e.open && b.count < e.open[1] ? e.open[0] : 0) + (e.low && left <= e.low[0] ? e.low[1] : 0)); // 帯の大技はもともと大きいので、威力は掛けない
  const { pow: power, dp: gift } = might(op), total = base * power * boost(op, skill) * (1 + GAIN * pile(b, op, skill)) * (useElixir ? elixir('atk').scale : 1) * Math.min(MOST, own * (1 + sum(b, 'atk', op, team) + talent('atk', op, team, b)) * (1 + sum(b, 'vul', op, team) + talent('vul', op, team, b)));
  const hits = Array(n).fill(total / n);
  b.uses[key] = used + 1; b.count++;
  for (const m of b.bombs) { m.sum += total * m.v; m.left--; }
  hits.push(...b.bombs.filter(m => m.left <= 0).map(m => m.sum));
  b.bombs = b.bombs.filter(m => m.left > 0);
  if (b.stop) b.stop--; // 足止めの間は減らさない
  else { for (const x of b.buffs) x.left--; b.buffs = b.buffs.filter(x => x.left > 0); }

  let dp = gift;
  const add = (from, k, { atk, vul, spd, heal, def, echo, bomb, ...f }) => {
    for (const [key, v] of Object.entries({ atk, vul, spd, heal, def })) if (v) { // 同じスキルの効果は重ねず、延ばす
      b.buffs = b.buffs.filter(x => x.id !== k + key);
      b.buffs.push({ id: k + key, key, v: v[0], left: v[1], who: v[2], from });
    }
    if (echo) b.echo = [...b.echo.filter(x => x.id !== k), { id: k, v: echo[0], left: echo[1] }];
    if (bomb) b.bombs.push({ left: bomb[0], v: bomb[1], sum: 0 });
    if (f.time) b.pool = Math.max(0, Math.min(POOL, b.pool + f.time * (f.time > 0 ? (1 + sum(b, 'heal', op, team)) * (1 + force(team, 'heal')) * (1 + power) / 2 : 1)));
    b.guard = Math.min(2, b.guard + (f.guard ?? 0));
    b.stop = Math.min(6, b.stop + (f.stop ?? 0));
    b.sp = Math.min(3, b.sp + (f.sp ?? 0));
    dp += f.dp ?? 0;
    if (f.cure) b.tired = [];
    if (f.rest) b.tired.push(op);
    if (f.again && !b.extra) b.soon.push({ op, in: f.again - 1 }); // 呼び戻された番では、もう一度は予約しない。終わらなくなる
    if (f.call) { const next = team.map((_, i) => team[(b.turn + i) % team.length]).find(x => x !== op && fits(f.call, x)); if (next) b.soon.push({ op: next, in: 0, now: true }); }
  };
  add(op, key, e);
  if (e.copy && b.prev) add(op, `copy${b.prev}`, piled(b, ...b.prev));
  if (!e.copy) b.prev = [op, skill];
  return { hits, dp };
}
// 1画書き終えた。書いた分に足すダメージを返す
export function stroke(b, wrote, useElixir = true) {
  const skillEcho = b.echo.reduce((n, x) => n + x.v, 0);
  const { add, mul } = useElixir ? elixir('echo') : { add: 0, mul: 1 };
  const more = ((1 + skillEcho + add) * mul - 1) * wrote;
  for (const x of b.echo) x.left--;
  b.echo = b.echo.filter(x => x.left > 0);
  return more;
}

// コンボが切れるまでの長さ（秒）。書くと猶予は満タンに戻り、予備は使った分だけ減ったまま
export const grace = (b, team = [], useElixir = true) => {
  const { add, mul } = useElixir ? elixir('grace') : { add: 0, mul: 1 };
  return Math.max(LEAST, (GRACE + b.buffs.reduce((n, x) => n + (x.key === 'def' ? x.v : 0), 0) + talent('def', null, team, b) + force(team, 'grace') + add) * mul);
};
export const life = (b, team, useElixir = true) => grace(b, team, useElixir) + b.pool + b.guard * GUARD;
function spare(b, team, away) { // 書かずに away 秒たったときの、予備時間と踏みとどまる回数
  const over = Math.max(0, away - grace(b, team));
  return { pool: Math.max(0, b.pool - over), guard: over > b.pool ? Math.max(0, b.guard - Math.ceil((over - b.pool) / GUARD)) : b.guard };
}
export function resume(b, team, away) { // away 秒ぶりに書いた
  Object.assign(b, spare(b, team, away));
  b.charge = Math.min(2, b.charge + Math.floor(away / THINK));
}
// アプリが閉じられても続きから始められるように、文字列にする。「ずっと」（Infinity）は JSON で null になるので戻す
export const freeze = () => JSON.stringify(board);
export const thaw = s => Object.assign(board, JSON.parse(s, (k, v) => (k === 'left' && v === null ? ON : v)));

// いま効いているもの。上のバーに出す [印, 大きさ, 残り]
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export function status(b, team, away = 0) {
  const all = (key, mark, show) => { const l = b.buffs.filter(x => x.key === key && x.who !== 'self'), v = l.reduce((n, x) => n + x.v, 0), left = Math.max(...l.map(x => x.left)); return l.length ? [[mark, show(v), left === ON ? '' : left]] : []; };
  const echo = b.echo.reduce((n, x) => n + x.v, 0), more = Math.max(...b.echo.map(x => (x.left === ON ? 0 : x.left)), 0), extra = grace(b, team) - GRACE, { pool, guard } = spare(b, team, away), charge = Math.min(2, b.charge + Math.floor(away / THINK));
  const each = team.flatMap(op => usable(op).map((_, i) => pile(b, op, i + 1))), high = each.reduce((n, x) => n + x, 0) / each.length; // 使えるスキルの平均
  return [
    ...(high ? [['重', `+${pct(high * GAIN)}`, '']] : []),
    ...all('atk', '攻', v => `+${pct(v)}`), ...all('vul', '脆', v => `+${pct(v)}`), ...all('spd', '速', v => `+${pct(Math.min(HASTE, v))}`),
    ...(b.stop ? [['止', '', b.stop]] : []), ...(b.echo.length ? [['追', `+${pct(echo)}`, more || '']] : []), ...(b.bombs.length ? [['爆', '', Math.min(...b.bombs.map(m => m.left))]] : []),
    ...(charge && team.some(op => usable(op).some(e => e.charge)) ? [['溜', '', charge]] : []), ...(Math.round(extra) ? [['守', `${sign(Math.round(extra))}秒`, '']] : []), ...(pool >= 1 ? [['時', clock(pool), '']] : []), ...(guard ? [['耐', '', guard]] : []),
  ];
}

// 編成の特徴の目安。書き続けた場合を、くじ引きなしで回して平均する。base = 技の種類と書いた量からダメージを出す関数、fav = 得意技 { 隊員: 番号 }
export function forecast(team, base, fav = {}) {
  const PER = 250, SEC = 2.45, ROUNDS = 24, run = plain => {
    const b = fresh(), r = { sec: 0, dmg: 0, time: 0, dp: 0, def: 0 };
    for (let i = 0; i < ROUNDS * team.length; i++) {
      const op = take(b, team, false), pace = plain ? 1 : b.pace, count = EFFECTS[op].length, skill = choose(b, op, fav[op]);
      const at = b.pool = plain ? 0 : Math.min(b.pool, POOL / 2), e = effect(op, skill), hit = act(b, op, skill, base(skill === count ? 'wide' : 'small', PER), team, { useElixir: false });
      r.sec += SEC * pace; r.def += grace(b, team, false) - GRACE; r.time += b.pool - at; r.dp += hit.dp;
      r.dmg += plain ? base(skill === count ? 'wide' : 'small', PER) : hit.hits.reduce((a, x) => a + x, 0) + [1, 2, 3, 4].reduce((a) => a + stroke(b, PER * pace / 4, false), 0);
      if (e.rest && plain) b.tired = [];
    }
    return r;
  };
  const a = run(false), z = run(true), min = a.sec / 60;
  return { power: a.dmg / a.sec / (z.dmg / z.sec), pace: z.sec / a.sec, time: a.time / min, dp: a.dp / min, def: a.def / (ROUNDS * team.length) };
}

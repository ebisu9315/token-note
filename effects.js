// スキルと素質の効果。画面に触らないので node でテストできる（effects.test.js）。
// 原作の効果を、このアプリの仕組みに置き換えている。敵の攻撃にあたるのは「時間切れ」。
//   ダメージ = 威力（pow・n） / 攻撃力+ = atk / 防御力-・術耐性-・脆弱 = vul / 攻撃速度+ = spd / SP回復・引き寄せ = sp・call
//   治療・突き飛ばし = time（予備時間） / 防御力+・回避 = def（猶予） / バリア・HP1で耐える = guard / 所持コスト = dp（大技ゲージ。コスト2で1%）
//   スタン・バインド = stop / 継続ダメージ・反撃・召喚物 = echo / 爆弾・マーク = bomb / 再配置の速さ = again / 使うほど強い = grow / 自身がスタン = rest / 状態異常の解除 = cure
// 長さは秒でなく「技の回数」で数える。考えている間に効果が減らない。原作の秒数は、およそ5秒で1回に直した
import { OPERATORS } from './ops.js';

const ON = Infinity; // 原作の「退場まで効果継続」= コンボが続く間
const RAPID = { pow: 1.45, spd: [0.25, 3] }, FORCE = { pow: 2 }, STRIKE = { pow: 2.9 }, CHARGE_IN = { pow: 0.6, dp: 6 }, MEND = { pow: 0.3, time: 10, heal: [0.9, 5] }; // 名前が同じスキルは効果も同じ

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
  bagpipe: [RAPID, { pow: 2, n: 2 }, { pow: 2.4, n: 3, def: [20, 4] }],
  chen: [{ pow: 1.7, stop: 1 }, { pow: 2.2, n: 2 }, { pow: 2.6, n: 10, stop: 2 }],
  silverash: [STRIKE, { pow: 0.5, def: [40, 4], time: 15 }, { pow: 3, n: 3, def: [-30, 5] }],
  surtr: [{ pow: 2.4, again: 3 }, { pow: 2.3 }, { pow: 2.6, time: 30, atk: [1, ON, 'self'], def: [-40, ON] }],
  skadi: [RAPID, { open: [1.7, 12] }, { pow: 2.3, def: [30, 8] }],
  blaze: [STRIKE, { atk: [1, ON, 'self'], def: [15, ON] }, { pow: 2.8, time: -10 }],
  thorns: [FORCE, { pow: 0.5, echo: [0.6, 20], def: [30, 6] }, { pow: 1.6, spd: [0.15, 5], grow: [0.6, 1] }],
  hoshiguma: [{ pow: 1.4, def: [40, 5] }, { pow: 0.5, echo: [0.6, 24], def: [15, 5] }, { pow: 2.4, n: 3, def: [40, 4] }],
  saria: [{ pow: 0.5, time: 15 }, { pow: 0.4, time: 20 }, { pow: 0.5, time: 20, vul: [0.55, 5, 'arts'] }],
  exusiai: [{ pow: 1.6, n: 3 }, { pow: 1.9, n: 4 }, { pow: 2.6, n: 5, spd: [0.25, 3] }],
  w: [{ pow: 2, stop: 1 }, { pow: 0.8, bomb: [2, 0.4], stop: 1 }, { pow: 1.6, n: 4, bomb: [3, 0.4], stop: 2 }],
  eyja: [{ pow: 1.3, spd: [0.25, 4], grow: [0.6, 1] }, { pow: 2, vul: [0.25, 3, 'arts'] }, { pow: 2.8, n: 6 }],
  mostima: [FORCE, { pow: 1.4, n: 7, stop: 4 }, { pow: 2.4, stop: 2, time: 10 }],
  nightingale: [MEND, { pow: 0.3, time: 10, guard: 1 }, { pow: 0.3, time: 20, def: [60, 8] }],
  angelina: [{ pow: 2.1 }, { pow: 1.2, n: 6, spd: [0.35, 5] }, { pow: 2.2, n: 5, stop: 3 }],
  phantom: [{ pow: 0.6, guard: 1, again: 3 }, { pow: 1.8, n: 10, again: 3 }, { pow: 1.8, stop: 1, time: 5, again: 4 }],
  siege: [CHARGE_IN, { pow: 2.1, dp: 2 }, { pow: 2.6, stop: 1 }],
  saileach: [{ pow: 0.2, dp: 9 }, { pow: 0.2, dp: 10, time: 10, def: [20, 3] }, { pow: 1.4, dp: 5, stop: 2, vul: [0.3, 3] }],
  flametail: [{ pow: 0.8, dp: 3, def: [30, 2] }, { pow: 1.7, n: 2, dp: 7, def: [20, 3] }, { pow: 1.6, n: 3, dp: 4, spd: [0.2, 2] }],
  muelsyse: [{ pow: 1.2, dp: 7, spd: [0.2, 3] }, { pow: 0.5, dp: 8, time: 10, copy: 1 }, { pow: 0.5, dp: 8, stop: 1, copy: 1 }],
  ines: [{ dp: 1, echo: [0.5, 8] }, { pow: 1.4, dp: 4, spd: [0.3, 5] }, { pow: 1.7, dp: 5, again: 4 }],
  mountain: [{ pow: 2, n: 2 }, { pow: 1.5, time: 15 }, { pow: 2.5, n: 2, time: 10 }],
  chongyue: [{ pow: 2.4, n: 3 }, { pow: 2.4, n: 2, stop: 1 }, { pow: 1.8, grow: [0.4, 5] }],
  hellagur: [{ pow: 1.8, n: 2 }, { pow: 1.9, n: 2, def: [35, 3] }, { pow: 2.4, n: 3 }],
  nearl: [{ pow: 1.3, atk: [0.7, ON, 'self'], spd: [0.2, 3] }, { pow: 2.6, guard: 1, again: 5 }, { pow: 2.4, n: 2, stop: 2, def: [30, 4] }],
  mlynar: [{ pow: 2, def: [30, 5] }, { pow: 2.3, n: 2 }, { pow: 1.8, n: 5, atk: [0.5, 6, 'kaz'] }],
  irene: [{ pow: 1.9, n: 2 }, { pow: 2.1, stop: 2 }, { pow: 2.8, n: 12, stop: 1 }],
  nian: [{ pow: 1.5, def: [35, 5] }, { pow: 0.4, echo: [0.5, 24], def: [50, 6] }, { pow: 1.5, def: [60, 8], cure: 1 }],
  mudrock: [{ pow: 0.7, def: [50, 6] }, { pow: 1.7, time: 10, stop: 1 }, { pow: 2.4, stop: 2, def: [30, 5] }],
  shu: [{ pow: 0.5, time: 15 }, { pow: 0.3, time: 25, def: [15, 4] }, { pow: 0.6, time: 15, atk: [0.25, 5], spd: [0.15, 5] }],
  penance: [{ pow: 2, stop: 1 }, { pow: 0.4, echo: [0.6, 16], def: [45, 4] }, { pow: 2.8, guard: 1 }],
  typhon: [RAPID, { pow: 1.7, n: 2, stop: 1, grow: [0.5, 1] }, { pow: 2.8, n: 5 }],
  rosmontis: [{ pow: 1.8, n: 2 }, { pow: 2, n: 3, stop: 1 }, { pow: 1.9, n: 2, stop: 1, vul: [0.3, 4, 'phys'] }],
  wisadel: [{ pow: 1.9, n: 3, stop: 1 }, { pow: 2.2, n: 4, spd: [0.2, 3] }, { pow: 2.8, echo: [0.5, 30] }],
  chenholi: [{ pow: 1.9, n: 4 }, { pow: 1.3, vul: [0.3, 4, 'phys'] }, { pow: 2, n: 8, vul: [0.4, 5, 'phys'] }],
  ifrit: [{ pow: 1.2, spd: [0.3, 4] }, { pow: 1.6, vul: [0.3, 3, 'phys'], echo: [0.4, 12] }, { pow: 2, n: 6, vul: [0.2, 5, 'arts'], time: -10 }],
  ceobe: [{ pow: 2.1, stop: 1 }, { pow: 1.3, n: 4, spd: [0.35, 6] }, { pow: 3.1 }],
  goldenglow: [{ pow: 1.2, spd: [0.2, 5], echo: [0.4, 20] }, { atk: [0.6, ON, 'self'], echo: [0.15, ON] }, { pow: 1.6, n: 6, echo: [0.8, 24] }],
  dusk: [{ pow: 2.5 }, { pow: 1.6, spd: [0.2, 4], low: [0.5, 0.3] }, { pow: 2, echo: [0.6, 30] }],
  logos: [{ atk: [1, ON, 'self'], low: [0.2, 1.5] }, { pow: 1.6, n: 6, grow: [0.5, 3] }, { pow: 3, n: 4, def: [30, 5] }],
  hoolheyak: [{ pow: 2, n: 2, stop: 1 }, { pow: 2.4, n: 9 }, { pow: 2.7, stop: 2 }],
  kaltsit: [{ pow: 0.5, def: [50, 6] }, { pow: 1.7, spd: [0.35, 4] }, { pow: 3.2, time: -10 }],
  shining: [{ pow: 0.3, time: 10, heal: [0.8, 4] }, { pow: 0.3, guard: 1, def: [25, 3] }, { pow: 0.3, time: 15, def: [80, 8] }],
  reed: [{ ...RAPID, time: 10 }, { pow: 0.8, time: 15, echo: [0.6, 18] }, { pow: 2, echo: [0.6, 24] }],
  suzuran: [{ pow: 1.8, spd: [0.15, 5] }, { pow: 1.2, n: 3, atk: [0.6, ON, 'self'] }, { pow: 0.2, time: 20, vul: [0.5, 6], stop: 2 }],
  skalter: [{ pow: 0.2, time: 30, def: [30, 5] }, { pow: 0.2, atk: [0.2, ON] }, { pow: 0.7, atk: [0.8, 4], time: -15 }],
  ling: [{ pow: 1.2, spd: [0.2, 4], echo: [0.4, 20] }, { pow: 2.2, n: 2, stop: 1 }, { pow: 1.6, echo: [0.8, 30], def: [30, 5] }],
  virtuosa: [{ pow: 2, vul: [0.15, 2] }, { spd: [0.25, 4], vul: [0.25, 4] }, { pow: 0.2, atk: [0.3, 8], def: [30, 8] }],
  texalter: [{ pow: 1.7, echo: [0.6, 14], again: 4 }, { pow: 1.6, n: 2, vul: [0.3, 3, 'arts'], again: 4 }, { pow: 2.4, n: 8, stop: 2, again: 5 }],
  gladiia: [{ pow: 1.8, sp: 1 }, { pow: 1.9, n: 2, sp: 1 }, { pow: 1.8, n: 5, stop: 1, sp: 2 }],
  mizuki: [{ pow: 2.2 }, { pow: 1.5, n: 2, spd: [0.25, 4], stop: 1 }, { pow: 2.8, n: 3, stop: 2, time: -10 }],
  lee: [{ atk: [0.6, ON, 'self'], def: [20, ON] }, { pow: 0.6, spd: [0.2, 2], bomb: [5, 0.35] }, { pow: 1.6, time: 10, def: [30, ON] }],
  saga: [CHARGE_IN, { pow: 2.2, n: 2, dp: 2 }, { pow: 2, dp: 10, low: [0.5, 0.5] }],
  lappland: [{ atk: [0.7, ON, 'self'], def: [15, ON] }, { pow: 2.4, n: 2 }],
  ayerscarpe: [{ pow: 1.7, n: 3, stop: 1 }, { pow: 2.2, n: 3, atk: [0.25, 4, 'melee'] }],
  specter: [FORCE, { pow: 2.6, guard: 1, rest: 1 }],
  laplume: [{ pow: 1.8, n: 2 }, { pow: 1.7, spd: [0.35, 5], low: [0.5, 0.5] }],
  platinum: [FORCE, { pow: 1.2, atk: [1, ON, 'self'] }],
  azureus: [{ pow: 1.9, n: 2 }, { pow: 1.9, n: 4, echo: [0.3, 16] }],
  kroos: [{ pow: 1.5, n: 2, again: 4 }],
  ebenholz: [{ pow: 1.6, n: 9, spd: [0.25, 2] }, { pow: 1.4, n: 4, echo: [0.5, 16], sp: 1 }, { pow: 2.6, spd: [0.3, 4] }],
  ansel: [{ pow: 0.4, time: 20 }],
  ptilopsis: [MEND, { pow: 0.3, time: 25, spd: [0.25, 5] }],
  lumen: [{ pow: 0.3, time: 15 }, { pow: 0.3, time: 25, cure: 1 }, { pow: 0.4, time: 20, cure: 1, spd: [0.1, 5] }],
  exualter: [{ pow: 2, n: 8 }, { pow: 2, n: 6, guard: 1, spd: [0.3, 4] }, { pow: 2, n: 5, call: 'melee' }],
};
// 素質。編成にいる間ずっと効く。原作の素質のうち、ほかの隊員に効くもの。quick = 技の間隔を縮める割合。need = 歳がこの人数以上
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
export function describe(e, brief) { // brief = ほかの隊員に効くところだけ
  const { pow = 1, n = 1 } = e, out = [];
  if (!brief) out.push(n > 1 ? `威力${pow}倍の${n}連撃` : pow === 1 ? '通常の威力' : `威力${pow}倍`);
  if (e.grow && !brief) out.push(`使うたび威力+${pct(e.grow[0])}${e.grow[1] > 1 ? `（${e.grow[1]}回まで）` : '（1回だけ）'}`);
  if (e.open && !brief) out.push(`コンボの最初の${e.open[1]}回以内なら威力+${pct(e.open[0])}`);
  if (e.low && !brief) out.push(`5時間制限の残りが${pct(e.low[0])}以下なら威力+${pct(e.low[1])}`);
  if (e.atk) out.push(`${turns(e.atk[1])}、${whose(e.atk[2])}攻撃力+${pct(e.atk[0])}`);
  if (e.vul) out.push(`${turns(e.vul[1])}、敵が受ける${WHO[e.vul[2]] ?? ''}ダメージ+${pct(e.vul[0])}`);
  if (e.spd) out.push(`${turns(e.spd[1])}、技の間隔−${pct(e.spd[0])}`);
  if (e.sp) out.push(`次の${e.sp}人がすぐに続く`);
  if (e.call) out.push(`${WHO[e.call] ?? e.call}を1人すぐに呼ぶ`);
  if (e.copy) out.push('直前の隊員の効果をもう一度使う');
  if (e.again) out.push(`${e.again}回あとにもう一度登場`);
  if (e.stop) out.push(`足止め${e.stop}回（味方の効果が減らない）`);
  if (e.echo) out.push(`${e.echo[1] === ON ? 'コンボが続く間' : `次の${e.echo[1]}画`}、書いた分の${pct(e.echo[0])}を追加ダメージ`);
  if (e.bomb) out.push(`${e.bomb[0]}回あとに爆発（それまでの技のダメージの${pct(e.bomb[1])}）`);
  if (e.dp) out.push(`大技ゲージ+${e.dp}%`);
  if (e.time) out.push(`コンボの予備時間${sign(e.time)}秒`);
  if (e.heal) out.push(`${turns(e.heal[1])}、回復する予備時間+${pct(e.heal[0])}`);
  if (e.def) out.push(`${turns(e.def[1])}、コンボの猶予${sign(e.def[0])}秒`);
  if (e.guard) out.push('時間切れでも1分だけ踏みとどまる');
  if (e.cure) out.push('休みの隊員を復帰させる');
  if (e.rest) out.push('反動で次の出番は休み');
  return out.join(' / ');
}
export function describeTalent(op) {
  const t = TALENTS[op];
  if (!t) return '';
  const [name, e] = t, out = [];
  if (e.atk) out.push(`${whose(e.atk[1])}攻撃力+${pct(e.atk[0])}`);
  if (e.vul) out.push(`${e.stunned ? '足止め中の' : ''}敵が受ける${WHO[e.vul[1]] ?? ''}ダメージ+${pct(e.vul[0])}`);
  if (e.quick) out.push(`${whose(e.quick[1])}出番が${pct(e.quick[0])}早い`);
  if (e.def) out.push(`コンボの猶予+${e.def}秒`);
  return `${name}: ${e.need ? `歳が${e.need}人以上なら、` : ''}${out.join('、')}`;
}
// カードに出す、得意なことの印
const TAGS = [['時', e => e.time > 0 || e.heal], ['守', e => e.guard || e.def?.[0] > 0], ['攻', e => e.atk && e.atk[2] !== 'self'], ['脆', e => e.vul], ['速', e => e.spd || e.quick], ['続', e => e.sp || e.call || e.copy || e.again], ['大', e => e.dp], ['止', e => e.stop], ['追', e => e.echo || e.bomb]];
export const tags = op => { const all = [...EFFECTS[op], TALENTS[op]?.[1] ?? {}].map(e => (typeof e.def === 'number' ? { ...e, def: [e.def] } : e)); return TAGS.map(([t, has]) => [t, all.filter(has).length]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0]); };

// ---------- 戦況。コンボが切れるまで続く ----------
export const GRACE = 180, POOL = 420, GUARD = 60, MOST = 6; // 猶予・予備時間の上限・踏みとどまる長さ（秒）、倍率の上限
const LEAST = 120, HASTE = 0.35, FASTEST = 0.5, CHAIN = 0.4; // HASTE = 攻撃速度の上限、FASTEST = 間隔の下限。これより詰めると技が重なりすぎて字が読みにくい。CHAIN = すぐに続くとき
export const fresh = () => ({ turn: 0, count: 0, buffs: [], echo: [], bombs: [], soon: [], tired: [], uses: {}, pool: 0, guard: 0, stop: 0, sp: 0, pace: 1, prev: null, extra: false });
export const board = fresh();
export const reset = () => Object.assign(board, fresh());

const talent = (key, op, team, b) => team.reduce((sum, from) => {
  const e = TALENTS[from]?.[1], t = e?.[key];
  if (!t || (e.need && team.filter(x => GROUP.sui.includes(x)).length < e.need) || (e.stunned && !b.stop)) return sum;
  return key === 'def' ? sum + t : fits(t[1], op, from, team) ? sum + t[0] : sum;
}, 0);
const sum = (b, key, op, team) => b.buffs.reduce((n, x) => n + (x.key === key && fits(x.who, op, x.from, team) ? x.v : 0), 0);

// 次に出る人と、それまでの間隔の倍率。見るだけで、何も変えない
export function peek(b, team) {
  const due = b.soon.find(s => s.in <= 0 && team.includes(s.op));
  let i = b.turn;
  if (!due) for (const skip = [...b.tired]; skip.includes(team[i % team.length]) && i < b.turn + team.length; i++) skip.splice(skip.indexOf(team[i % team.length]), 1);
  const op = due?.op ?? team[i % team.length];
  return { op, due, i, pace: b.sp || due?.now ? CHAIN : Math.max(FASTEST, 1 - Math.min(HASTE, sum(b, 'spd', op, team)) - talent('quick', op, team, b)) };
}
// 次の人を出す
export function take(b, team) {
  const { op, due, i, pace } = peek(b, team);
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

// 技が当たった。base = 効果のないときのダメージ、left = 5時間制限の残り（0〜1）。返すもの = 当たるごとのダメージと、大技ゲージに足す%
export function act(b, op, skill, base, team, { left = 1, grand = false } = {}) {
  const e = EFFECTS[op][skill - 1], key = `${op}${skill}`, used = b.uses[key] ?? 0, n = e.n ?? 1;
  const own = grand ? 1 : (e.pow ?? 1) * (1 + (e.grow ? e.grow[0] * Math.min(used, e.grow[1]) : 0) + (e.open && b.count < e.open[1] ? e.open[0] : 0) + (e.low && left <= e.low[0] ? e.low[1] : 0)); // 帯の大技はもともと大きいので、威力は掛けない
  const total = base * Math.min(MOST, own * (1 + sum(b, 'atk', op, team) + talent('atk', op, team, b)) * (1 + sum(b, 'vul', op, team) + talent('vul', op, team, b)));
  const hits = Array(n).fill(total / n);
  b.uses[key] = used + 1; b.count++;
  for (const m of b.bombs) { m.sum += total * m.v; m.left--; }
  hits.push(...b.bombs.filter(m => m.left <= 0).map(m => m.sum));
  b.bombs = b.bombs.filter(m => m.left > 0);
  if (b.stop) b.stop--; // 足止めの間は減らさない
  else { for (const x of b.buffs) x.left--; b.buffs = b.buffs.filter(x => x.left > 0); }

  let dp = 0;
  const add = (from, k, { atk, vul, spd, heal, def, echo, bomb, ...f }) => {
    for (const [key, v] of Object.entries({ atk, vul, spd, heal, def })) if (v) { // 同じスキルの効果は重ねず、延ばす
      b.buffs = b.buffs.filter(x => x.id !== k + key);
      b.buffs.push({ id: k + key, key, v: v[0], left: v[1], who: v[2], from });
    }
    if (echo) b.echo = [...b.echo.filter(x => x.id !== k), { id: k, v: echo[0], left: echo[1] }];
    if (bomb) b.bombs.push({ left: bomb[0], v: bomb[1], sum: 0 });
    if (f.time) b.pool = Math.max(0, Math.min(POOL, b.pool + f.time * (f.time > 0 ? 1 + sum(b, 'heal', op, team) : 1)));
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
  if (e.copy && b.prev) add(op, `copy${b.prev}`, b.prev);
  if (!e.copy) b.prev = e;
  return { hits, dp };
}
// 1画書き終えた。書いた分に足すダメージを返す
export function stroke(b, wrote) {
  const more = b.echo.reduce((n, x) => n + x.v, 0) * wrote;
  for (const x of b.echo) x.left--;
  b.echo = b.echo.filter(x => x.left > 0);
  return more;
}

// コンボが切れるまでの長さ（秒）。書くと猶予は満タンに戻り、予備は使った分だけ減ったまま
export const grace = (b, team = []) => Math.max(LEAST, GRACE + b.buffs.reduce((n, x) => n + (x.key === 'def' ? x.v : 0), 0) + talent('def', null, team, b));
export const life = (b, team) => grace(b, team) + b.pool + b.guard * GUARD;
export function resume(b, team, away) { // away 秒ぶりに書いた
  const over = away - grace(b, team);
  if (over <= 0) return;
  if (over > b.pool) b.guard = Math.max(0, b.guard - Math.ceil((over - b.pool) / GUARD));
  b.pool = Math.max(0, b.pool - over);
}

// いま効いているもの。上のバーに出す [印, 大きさ, 残り]
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export function status(b, team) {
  const all = (key, mark, show) => { const l = b.buffs.filter(x => x.key === key && x.who !== 'self'), v = l.reduce((n, x) => n + x.v, 0), left = Math.max(...l.map(x => x.left)); return l.length ? [[mark, show(v), left === ON ? '' : left]] : []; };
  const echo = b.echo.reduce((n, x) => n + x.v, 0), more = Math.max(...b.echo.map(x => (x.left === ON ? 0 : x.left)), 0), extra = grace(b, team) - GRACE;
  return [
    ...all('atk', '攻', v => `+${pct(v)}`), ...all('vul', '脆', v => `+${pct(v)}`), ...all('spd', '速', v => `+${pct(Math.min(HASTE, v))}`),
    ...(b.stop ? [['止', '', b.stop]] : []), ...(b.echo.length ? [['追', `+${pct(echo)}`, more || '']] : []), ...(b.bombs.length ? [['爆', '', Math.min(...b.bombs.map(m => m.left))]] : []),
    ...(extra ? [['猶', `${sign(Math.round(extra))}秒`, '']] : []), ...(b.pool >= 1 ? [['備', clock(b.pool), '']] : []), ...(b.guard ? [['守', '', b.guard]] : []),
  ];
}

// 編成の特徴の目安。書き続けた場合を、くじ引きなしで回して平均する。base = 技の種類と書いた量からダメージを出す関数
export function forecast(team, base) {
  const PER = 250, SEC = 2.45, ROUNDS = 24, run = plain => {
    const b = fresh(), r = { sec: 0, dmg: 0, time: 0, dp: 0, def: 0 };
    for (let i = 0; i < ROUNDS * team.length; i++) {
      const op = take(b, team), pace = plain ? 1 : b.pace, k = i % ROUNDS, count = EFFECTS[op].length, skill = 1 + (b.uses[op] = (b.uses[op] ?? k) + 1) % count;
      const at = b.pool = plain ? 0 : Math.min(b.pool, POOL / 2), e = EFFECTS[op][skill - 1], hit = act(b, op, skill, base(skill === count ? 'wide' : 'small', PER), team);
      r.sec += SEC * pace; r.def += grace(b, team) - GRACE; r.time += b.pool - at; r.dp += hit.dp;
      r.dmg += plain ? base(skill === count ? 'wide' : 'small', PER) : hit.hits.reduce((a, x) => a + x, 0) + [1, 2, 3, 4].reduce((a) => a + stroke(b, PER * pace / 4), 0);
      if (e.rest && plain) b.tired = [];
    }
    return r;
  };
  const a = run(false), z = run(true), min = a.sec / 60;
  return { power: a.dmg / a.sec / (z.dmg / z.sec), pace: z.sec / a.sec, time: a.time / min, dp: a.dp / min, def: a.def / (ROUNDS * team.length) };
}

// 人事（育成・倉庫・加工所）と作戦の画面。計算は growth.js。素材とボスの絵は自前の線画
import { OPERATORS, JOBS } from './ops.js';
import { EFFECTS, effect, boost, describe, describeTalent, share, isArts } from './effects.js';
import * as fx from './fx.js';
import * as cutin from './cutin.js';
import { depot, info, has, rank, cap, full, perfect, progress, topRank, unlocked, stat, might, force, plan, reachable, feed, nextCost, canPromote, promote, canCraft, craft, lacks, speed, drops, bounty, skillLv, mastery, skillCost, skillGate, canTrain, train, modsOf, modOpen, modStage, module, modCost, canBuild, build, equip, MOD_LV, limit, start, sources, jobsOf, sortOps, drink, potionText, activeElixirs, formatElixir, POTIONS, ITEMS, RECIPES, CARDS, LMD, CAPS, KINDS, RAIDS } from './growth.js';
import { IDS, CREST, el, card, wall, sortBar, label, often, until, focused, refresh } from './squad.js';

const $ = id => document.getElementById(id);
let begin, done;
export function wire(a, b) { begin = a; done = b; } // app.js の、ボスが現れたときと、画面を閉じたときの処理
const fmt = n => Math.round(n).toLocaleString('ja-JP'), pct = v => `${Math.round(v * 100)}%`;
const svg = d => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
const press = (b, on) => { b.setAttribute('aria-pressed', on); return b; };

// ---------- 素材とボスの絵 ----------
const TIER = { 2: '#c3cf3f', 3: '#35a5ec', 4: '#b79be8', 5: '#f0b13c' }; // レア度の色
const GLYPH = { // 素材の番号の上4桁ごと
  3001: 'M5 15 8 6l7-2 5 7-3 8H8zM8 6l4 6 8-1M12 12l-1 7', 3002: 'M8 3l4.500 2.600v5L8 13.200 3.500 10.600v-5zM16 10.800l4.500 2.600v5L16 21l-4.500-2.600v-5z', 3003: 'M9 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM21 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 18a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0zM8.500 14.300l7-5.600M9 16.500l6 1.200',
  3004: 'M3 19l3-6h12l3 6zM7 12l2-6h6l2 6', 3005: 'M9 3h6M10 3v6L4.500 20h15L14 9V3M7 15h10', 3006: 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4', 3007: 'M4 8c3-6 5 5 8 0s5 5 8 0M4 16c3-6 5 5 8 0s5 5 8 0', 3008: 'M12 3l8 4.500v9L12 21l-8-4.500v-9zM12 12l8-4.500M12 12 4 7.500M12 12v9',
  3009: 'M3 16 14 5l7 4-11 11zM7 12l7 4', 3010: 'M12 3l7 6-3 11H8L5 9zM12 3v17M5 9l14 0', 3101: 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11zM9 15a3 3 0 0 0 3 2.500', 3102: 'M3 7h12l6 5-6 5H3l5-5z', 3103: 'M12 2l5 6-5 14L7 8zM7 8h10', 3104: 'M8 3h8v4l2 3v11H6V10l2-3zM6 14h12', 3105: 'M6 7h12v14H6zM9 7V3h6v4M9 12h6M9 16h6',
  3106: 'M8 3l3.500 3.500L8 10 4.500 6.500zM16 8l3.500 3.500L16 15l-3.500-3.500zM8.500 14l3.500 3.500L8.500 21 5 17.500z', 3011: 'M12 3a9 9 0 1 0 .01 0M12 3c-7 6 7 12 0 18', 3012: 'M4 6l16-2v14L4 20zM4 11l16-2M4 15.500l16-2M9.500 5.300v14M15 4.600v14', 3013: 'M3 14l6-9h12l-6 9zM3 14v5h12v-5M15 19l6-9V5', 3014: 'M5 5h14v14H5zM9 9h6v6H9zM5 12H2M22 12h-3M12 5V2M12 22v-3',
  3107: 'M7 3c6 4 4 14 10 18M17 3c-6 4-4 14-10 18M8.500 7h7M8.500 17h7M10.500 12h3', 3108: 'M8 4l4 2.300v4.700L8 13.300 4 11V6.300zM16 11l4 2.300V18l-4 2.300L12 18v-4.700zM12 6.300 16 4l4 2.300', 3109: 'M12 2v20M3.500 7l17 10M20.500 7l-17 10M12 8l3.500 2v4L12 16l-3.500-2v-4z',
  3015: 'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z', 3016: 'M3 3h11v11H3zM10 10h11v11H10zM14 3l7 7M3 14l7 7',
};
const BOOK = 'M5 3h12l2 2v16H7a2 2 0 0 1-2-2zM5 19a2 2 0 0 1 2-2h12M9 7h6M9 11h6', CHIP = { 3401: 'M12 2l9 5v10l-9 5-9-5V7zM12 12l9-5M12 12v10M12 12 3 7', 3402: 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4', 3403: 'M12 2l8.700 5v10L12 22l-8.700-5V7zM8 9h8v6H8zM12 5v4M12 15v4' }, TAPE = 'M2 6h20v12H2zM10 12a2 2 0 1 0-4 0 2 2 0 0 0 4 0zM18 12a2 2 0 1 0-4 0 2 2 0 0 0 4 0zM8 14h8', COIN = 'M12 3a9 9 0 1 0 .01 0M9 7.500h3.500a4.500 4.500 0 0 1 0 9H9zM7 12h6', FLASK = 'M9 3h6M10 3v5l-4.5 7.5A4.5 4.5 0 0 0 9.4 21h5.2a4.5 4.5 0 0 0 3.9-5.5L14 8V3M7.5 15h9', ELIXIR = 'M9 2h6M10 2v4.5L5 13l4 8h6l4-8-5-6.5V2M12 10.5l1.2 2.3 2.3 1.2-2.3 1.2-1.2 2.3-1.2-2.3-2.3-1.2 2.3-1.2z';
const glyph = id => (id === LMD ? COIN : POTIONS[id] ? (POTIONS[id][5] ? ELIXIR : FLASK) : CARDS[id] ? TAPE : CHIP[id] ?? (id > 3300 && id < 3400 ? BOOK : id < 10000 ? JOBS[jobsOf(id)] : GLYPH[Math.floor(id / 10)]));
export const FOE = { book: BOOK, gold: COIN, exp: TAPE, mid: 'M12 4c2.600 3.500 4.500 6 4.500 9a4.500 4.500 0 0 1-9 0c0-3 1.900-5.500 4.500-9zM7 10C4.500 9 3.500 6.500 3.500 4M17 10c2.500-1 3.500-3.500 3.500-6M10 13.500l1 .8M14 13.500l-1 .8', soc: 'M12 3l7 3v6c0 5-3 8-7 9-4-1-7-4-7-9V6zM9 12h6M12 9v6', boss: 'M4 19h16M4 16 3 6l5 4 4-6 4 6 5-4-1 10z', last: 'M2 13c4-6 16-6 20 0-4 6-16 6-20 0zM12 10a3 3 0 1 0 .01 0M12 7V2M6 8 4 4M18 8l2-4' };
export const emblem = r => svg(FOE[r.kind]);
// 素材1つ分。note = 下の数字、tap = 押したとき
export function tile(id, note, { few, none, tap } = {}) {
  const [name, tier] = info(id), t = el(tap ? 'button' : 'span', { className: `item${few ? ' few' : ''}${none ? ' none' : ''}`, onclick: tap ?? null }), pic = el('span', { className: 'pic', innerHTML: svg(glyph(+id)) });
  t.style.setProperty('--t', TIER[tier]);
  t.append(pic, el('output', { textContent: note }), el('small', { textContent: name }));
  return t;
}
const need = (list, back) => el('div', { className: 'tiles' }, ...list.map(([id, n]) => tile(id, +id === LMD ? fmt(n) : `${fmt(has(id))}/${fmt(n)}`, { few: has(id) < n, tap: () => about(id, back) }))); // 持っている数 / いる数

// 素材の説明。どこで手に入るか
function about(id, back) {
  const box = $('item'), r = RECIPES[id], p = POTIONS[id], lack = lacks(fx.members())[id], close = () => { box.close(); back?.(); };
  const ways = sources(id).map(x => el('button', { textContent: `${x.id}　${x.boss}　${KINDS[x.kind]}`, onclick: () => { box.close(); $('staff').close(); openRaids(x.id); } }));
  box.replaceChildren(
    el('header', {}, tile(id, ''), el('div', {}, el('h2', { id: 'itemName', textContent: info(id)[0] }), el('p', { textContent: `持っている数 ${fmt(has(id))}${lack ? `　編成の人の${lack[1]}に、あと ${lack[0]}` : ''}` }))),
    ...(p ? [el('p', { textContent: potionText(id) }), el('div', { className: 'row' }, el('button', { className: `act${p[5] ? ' gold' : ''}`, textContent: '1本使う', disabled: !has(id), onclick: () => { if (drink(id)) { done(); about(id, back); } } }))] : []),
    ...(ways.length ? [el('h3', { textContent: '落とす作戦' }), el('div', { className: 'ways' }, ...ways)] : []),
    ...(r ? [el('h3', { textContent: '加工所で作る' }), need([...r[1], [LMD, r[0]]], () => about(id, back)), el('div', { className: 'row' }, el('button', { className: 'act', textContent: '1つ作る', disabled: !canCraft(id), onclick: () => { craft(id); about(id, back); } }))] : []),
    el('p', { textContent: +id === LMD ? '書いた分と技のダメージの4分の1がたまります。報酬と作戦でも手に入ります。' : p ? (p[5] ? '週制限を使い切るごとにランダムで1本もらえます。効果は掛け算で重ね掛けできます。' : '5時間制限を使い切るごとにランダムで1本もらえます。効果は足し算で重ね掛けできます。') : CARDS[id] ? `隊員の経験値 ${fmt(CARDS[id][2])}。使用量の報酬と作戦で手に入ります。` : id < 10000 && !jobsOf(id) ? '' : '5時間制限と週制限の報酬でも手に入ります。編成の人に足りないものが優先です。' }),
    el('div', { className: 'row' }, el('span'), el('button', { className: 'solid', textContent: '閉じる', onclick: close })),
  );
  if (!box.open) box.showModal();
  box.oncancel = e => { e.preventDefault(); close(); };
}

// ---------- 人事 ----------
const TABS = { list: '隊員', potion: 'ポーション', depot: '倉庫', craft: '加工所' };
let tab = 'list', one = null, job = '', onShut = null; // one = 育てている人
const stSort = { by: 'lv', desc: true };
const gold = () => { $('stGold').textContent = `龍門幣 ${fmt(has(LMD))}`; };
export async function openStaff(shut, op = null, startTab = 'list') { // shut = 閉じたとき、下の画面を書き直す
  await fx.ready;
  onShut = shut; one = op; tab = op ? 'list' : startTab;
  if (!$('staff').open) $('staff').showModal();
  show();
}
$('stTabs').append(...Object.entries(TABS).map(([k, name]) => el('button', { textContent: name, onclick: () => { tab = k; one = null; show(); } })));
$('staff').onclose = () => { cutin.stop($('stCut')); done(); onShut?.(); };
$('stBack').onclick = () => { if (one && tab === 'list' && !focused()) { one = null; show(); } else $('staff').close(); };
$('staff').addEventListener('cancel', e => { if (one && !focused()) { e.preventDefault(); one = null; show(); } });
function show() {
  gold();
  [...$('stTabs').children].forEach((b, i) => { if (press(b, Object.keys(TABS)[i] === tab).getAttribute('aria-pressed') === 'true') b.scrollIntoView({ inline: 'nearest', block: 'nearest' }); });
  if (tab === 'list') return one ? raise() : list();
  const body = el('div', { className: 'scroll' }), lack = lacks(fx.members());
  if (tab === 'potion') {
    const now = Date.now(), act = activeElixirs(now), rem = ms => { const m = Math.ceil(ms / 60e3), h = Math.floor(m / 60); return h ? `${h}時間${m % 60}分` : `${m}分`; };
    const use = id => {
      if (!drink(id)) return;
      done();
      const y = body.scrollTop;
      show();
      $('stBody').querySelector('.scroll').scrollTop = y;
    };
    const row = (id, p) => el('div', { className: `box potion${p[5] ? ' gold' : ''}${has(id) ? '' : ' empty'}` },
      tile(id, `×${fmt(has(id))}`, { none: !has(id) }),
      el('div', {}, el('b', {}, p[0], el('mark', { textContent: p[5] ? '乗算・3時間' : '加算・30分' })), el('p', { textContent: potionText(id) })),
      el('button', { className: `act${p[5] ? ' gold' : ''}`, textContent: '使う', disabled: !has(id), onclick: () => use(id) }));
    const group = mul => Object.entries(POTIONS).filter(([, p]) => p[5] === mul).sort((a, b) => (has(b[0]) > 0) - (has(a[0]) > 0) || +a[0] - +b[0]);
    body.append(
      el('div', { className: `box${act.some(x => x.broken) ? ' gold' : ''}` },
        el('h3', { textContent: act.length ? `発動中のポーション（${act.reduce((n, x) => n + x.n, 0)}本重ね掛け中）` : '発動中のポーションはありません' }),
        ...(act.length ? [el('div', { className: 'activePots' }, ...act.map(e => el('p', {}, el('b', { textContent: `${e.label} ${formatElixir(e)}` }), el('small', { textContent: `${e.n > 1 ? `${e.n}本重ね　` : ''}残り ${rem(e.end - now)}` }))))]
          : [el('p', { textContent: '5時間制限を使い切るごとに加算の霊薬（30分）、週制限を使い切るごとに乗算の聖薬（3時間）がランダムで1本もらえます。同じ効果は何度でも重ね掛けできます。' })])),
      el('h3', { textContent: '週制限の聖薬（3時間・掛け算で重ね掛け）' }),
      el('div', { className: 'potions' }, ...group(true).map(([id, p]) => row(id, p))),
      el('h3', { textContent: '5時間制限の霊薬（30分・足し算で重ね掛け）' }),
      el('div', { className: 'potions' }, ...group(false).map(([id, p]) => row(id, p))),
    );
  } else if (tab === 'depot') {
    const all = [...Object.keys(POTIONS), ...Object.keys(CARDS), ...Object.keys(ITEMS)].sort((a, b) => info(b)[1] - info(a)[1] || a - b);
    body.append(el('h3', { textContent: '持っている素材・ポーション。押すと、詳細や使い方が分かります' }), el('div', { className: 'tiles' }, ...all.map(id => tile(id, fmt(has(id)), { none: !has(id), tap: () => about(id, show) }))));
  } else {
    const all = Object.keys(RECIPES).sort((a, b) => canCraft(b) - canCraft(a) || !!lack[b] - !!lack[a] || info(a)[1] - info(b)[1]);
    body.append(el('h3', { textContent: '下の素材をまとめて、1つ上の素材を作ります' }), el('div', { className: 'recipes' }, ...all.map(id => el('div', { className: `box recipe${lack[id] ? ' gold' : ''}` },
      tile(id, fmt(has(id)), { tap: () => about(id, show) }), el('span', { textContent: '←' }), need([...RECIPES[id][1], [LMD, RECIPES[id][0]]], show), el('button', { className: 'act', textContent: '作る', disabled: !canCraft(id), onclick: () => { craft(id); const y = body.scrollTop; show(); $('stBody').querySelector('.scroll').scrollTop = y; } })))));
  }
  $('stBody').replaceChildren(body);
}
function list() {
  const grid = el('div', { id: 'stList' }), scroll = el('div', { className: 'scroll' }, grid), team = fx.members(), { times } = fx.squad();
  const filters = [['', '全て'], ['team', '編成中'], ...Object.keys(JOBS).map(j => [j, j])];
  const bar = el('div', { id: 'stBar' }, ...filters.map(([k, name]) => { const b = el('button', { textContent: name, onclick: () => { job = k; fill(); } }); b.dataset.k = k; return b; }));
  const sbar = sortBar(stSort, () => fill());
  $('stBody').replaceChildren(bar, sbar, scroll);
  const draw = wall(scroll);
  function fill() {
    for (const b of bar.children) if (press(b, b.dataset.k === job).dataset.k === job) b.scrollIntoView({ inline: 'nearest', block: 'nearest' });
    const filtered = IDS.filter(id => !job || (job === 'team' ? team.includes(id) : OPERATORS[id].job === job));
    draw(grid, sortOps(filtered, { ...stSort, times }), id => { one = id; show(); });
    for (const b of grid.children) {
      const id = b.dataset.id;
      b.setAttribute('aria-label', label(id));
      b.querySelector('i').textContent = canPromote(id) ? '昇進できます' : full(id) && !perfect(id) ? 'LV上限' : team.includes(id) ? '編成中' : '';
    }
    scroll.scrollTop = 0;
  }
  fill();
}
// 育成。本家のステータスと、このアプリでの意味を並べる
const MEAN = { atk: ['攻撃力', m => `技の威力 ×${m.pow.toFixed(2)}`], hp: ['HP', m => `コンボの猶予 +${m.grace.toFixed(1)}秒`], def: ['防御力', m => `ボスの制限時間 +${(m.hold * 100).toFixed(1)}%`], res: ['術耐性', m => `予備時間の回復 +${Math.round(m.heal * 100)}%`] };
function raise(to) {
  const op = one, o = OPERATORS[op], r = rank(op), max = cap(op), most = reachable(op), was = $('stDo')?.dataset.op === op ? $('stDo').scrollTop : 0, redo = () => raise(to);
  to = Math.max(Math.min(r.lv + 1, max), Math.min(max, to ?? Math.max(most, r.lv + 1)));
  const table = el('div', { className: 'stats' }), cost = el('div'), go = el('button', { className: 'act', onclick: () => { const up = feed(op, to); if (up) cheer(); } }), big = el('b'), slide = el('input', { type: 'range', min: Math.min(r.lv + 1, max), max, value: to, disabled: full(op) });
  slide.setAttribute('aria-label', '上げる先の LV');
  const draw = () => { // スライダーに合わせて書き直す
    const p = plan(op, to), next = full(op) ? null : { ...r, lv: to }, a = stat(op), b = next && stat(op, next), m = might(op), n = next && might(op, next);
    big.textContent = full(op) ? r.lv : `${r.lv} → ${to}`;
    table.replaceChildren(...Object.entries(MEAN).flatMap(([k, [name, say]]) => [el('span', { textContent: name }), el('b', { textContent: a[k] }), el('span', {}, say(m), ...(n && b[k] !== a[k] ? [' → ', el('u', { textContent: say(n).replace(/^\D+/, '') })] : []))]));
    cost.replaceChildren(...(full(op) ? [el('p', { textContent: r.e < topRank(op) ? 'この昇進段階の上限です。昇進すると、LV1から、さらに上まで育ちます。' : 'これ以上は上がりません。' })] : [need(p.cost, redo), ...(p.ok ? [] : [el('p', { textContent: has(LMD) < p.cost.at(-1)[1] ? '龍門幣が足りません。' : `作戦記録が足りません。いまは LV${most} まで上げられます。` })])]));
    go.textContent = `LV${to} まで強化`; go.disabled = !p.ok || full(op);
  };
  slide.oninput = () => { to = +slide.value; draw(); };
  const jump = (name, v) => el('button', { className: 'line', textContent: name, disabled: full(op), onclick: () => raise(v) });
  const next = nextCost(op), star = fx.squad().skill[op];
  const body = el('div', { id: 'stDo' },
    el('div', {}, el('h2', {}, o.name, el('small', { textContent: `${'★'.repeat(o.star)}　${o.job}・${isArts(op) ? '術' : '物理'}` })), ...(perfect(op) ? [el('span', { className: 'crest', innerHTML: `${svg(CREST)}育成完了。昇進・LVともに最大` })] : [])),
    el('div', { className: 'box' }, el('div', { id: 'stLv' }, el('small', { textContent: `${r.e ? `昇進${r.e}` : '未昇進'}　LV` }), big, el('small', { textContent: `/ ${max}` }), slide), el('div', { className: 'exp' }, Object.assign(el('i'), { style: `width:${pct(progress(op))}` })),
      el('div', { className: 'row' }, table), ...(perfect(op) ? [] : [el('div', { className: 'row' }, cost), el('div', { className: 'row' }, el('span', {}, jump('+1', r.lv + 1), ' ', jump('持っている分', most), ' ', jump('上限', max)), go)])),
    ...(next ? [el('div', { className: 'box gold' }, el('h3', { textContent: `昇進${r.e + 1}　${o.skills[r.e + 2] ? `スキル「${o.skills[r.e + 2][0]}」を解放。` : ''}LVの上限が ${CAPS[o.star][r.e + 1]} に、素質が強く${r.e ? '、スキルのたまりが20%早く' : ''}なります` }), need(next, redo),
      el('div', { className: 'row' }, el('p', { textContent: full(op) ? canPromote(op) ? '' : '赤い数字の素材が足りません。押すと、手に入る作戦が分かります。' : `LV${max} になると昇進できます。` }), el('button', { className: 'act gold', textContent: `昇進${r.e + 1} にする`, disabled: !canPromote(op), onclick: () => { if (promote(op)) { ceremony(op); raise(); } } })))] : []),
    drills(op, star, redo), ...racks(op, redo),
  );
  body.dataset.op = op;
  draw(); gold();
  $('stBody').replaceChildren(el('div', { id: 'stOne' }, el('div', { id: 'stArt' }, card(op, star)), body));
  body.scrollTop = was;
  function cheer() { // LV が上がった
    raise();
    if (!matchMedia('(prefers-reduced-motion:reduce)').matches) $('stLv').querySelector('b').animate([{ transform: 'scale(1.7)', color: '#e0a12a' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,1.4,.4,1)' });
  }
}
// 強化の1段。素材と、ボタン
const step = (list, name, ok, go, redo) => [el('div', { className: 'row' }, need(list, redo), el('button', { className: 'act', textContent: name, disabled: !ok, onclick: () => { if (go()) redo(); } }))];
function drills(op, star, redo) { // スキルの強化と特化
  const o = OPERATORS[op], lv = skillLv(op), cost = skillCost(op, 0), gate = skillGate(op, 0), pow = i => `威力 ${pct(boost(op, i))}`;
  return el('div', { className: 'box skills' },
    el('h3', {}, `スキル LV${lv} / 7`, el('small', { textContent: lv < 7 ? gate || '全部のスキルの威力と効果が上がり、早くたまるようになります' : rank(op).e < 2 && topRank(op) > 1 ? '昇進2で、1つずつ特化できます' : '' })),
    ...(cost && !gate ? step(cost, `LV${lv + 1} にする`, canTrain(op, 0), () => train(op, 0), redo) : []),
    ...EFFECTS[op].map((_, k) => { const i = k + 1, m = mastery(op, i), next = skillCost(op, i);
      return el('div', { className: i > unlocked(op) ? 'skill lock' : 'skill' },
        el('p', {}, el('b', { textContent: o.skills[i][0] }), ...(m ? [el('mark', { textContent: `特化${m}` })] : []), el('em', { textContent: i <= unlocked(op) ? often(share(op, i, star)) : until(i) }), el('em', { textContent: pow(i) }), el('br'), describe(effect(op, i))),
        ...(next && !skillGate(op, i) ? step(next, `特化${m + 1} にする`, canTrain(op, i), () => train(op, i) && (ceremony(op, { title: `特化${m + 1}`, tag: `MASTERY ${m + 1}`, talk: `スキル「${o.skills[i][0]}」`, skill: i }), true), redo) : []));
    }),
    ...(describeTalent(op) ? [el('p', {}, el('b', { textContent: '素質　' }), describeTalent(op))] : []));
}
function racks(op, redo) { // モジュール
  const all = modsOf(op), on = module(op), open = modOpen(op), NAMES = ['HP', '攻撃力', '防御力', '術耐性', '攻撃速度'];
  if (!all.length) return [];
  return [el('div', { className: 'box skills' },
    el('h3', {}, 'モジュール', el('small', { textContent: open ? '付けられるのは1つ。段階を上げると、特性と素質も強くなります' : `昇進2の LV${MOD_LV} で開きます` })),
    ...all.map((m, k) => { const i = k + 1, lv = modStage(op, i), cost = modCost(op, i), now = module(op, i, lv || 1), next = lv && lv < 3 ? module(op, i, lv + 1) : null, add = x => x.add.map((v, j) => (v ? `${NAMES[j]}${v > 0 ? '+' : ''}${v}` : '')).filter(Boolean).join(' ');
      return el('div', { className: lv ? 'skill' : 'skill lock' },
        el('p', {}, el('b', { textContent: m.name }), el('mark', { textContent: m.type }), el('em', { textContent: lv ? `段階${lv}` : open ? 'まだ作っていません' : '' }), el('br'), `${now.say} / ${add(now)}`, ...(next ? [el('br'), `段階${lv + 1}: ${next.say} / ${add(next)}`] : [])),
        ...(lv ? [press(el('button', { className: 'line', textContent: on?.i === i ? '付けている。外す' : 'これに付け替える', onclick: () => { equip(op, on?.i === i ? 0 : i); redo(); } }), on?.i === i)] : []),
        ...(open && cost ? step(cost, lv ? `段階${lv + 1} にする` : '作って付ける', canBuild(op, i), () => build(op, i) && (ceremony(op, { title: m.type, tag: `MODULE ${lv + 1}`, talk: m.name }), true), redo) : []));
    }))];
}
function ceremony(op, more) { // 昇進の演出。more = 特化とモジュールのときの文字。大技と同じカットインを、この画面の上で流す
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const o = OPERATORS[op], { e } = rank(op), skill = o.skills[e + 1]; // この昇進で解放したスキル。★3には、ない
  cutin.run($('stCut'), { title: `昇進${e}`, sub: o.name, tag: `ELITE ${e}`, talk: skill ? `スキル「${skill[0]}」を解放` : `「${o.skills.at(-1)[1]}」`, icon: o.icon, pal: o.pal, job: o.job, hero: fx.portrait(fx.cast(op, more?.skill ?? unlocked(op))), rank: e, top: e === topRank(op), at: more ? 1 : 1.7, flow: 1, ...more }, () => {});
}

// ---------- 作戦 ----------
let kind = 'need', picked = ''; // kind = 'need' なら、足りない素材を落とす作戦だけ
const need2 = () => { const w = lacks(fx.members()); return Object.values(RAIDS).filter(r => r.drop.some(([id]) => w[id] || Object.keys(w).some(x => RECIPES[x]?.[1].some(m => m[0] === id)))); }; // そのものか、作る材料になるもの
export function openRaids(go) {
  picked = go ?? depot.op?.id ?? picked;
  kind = go ? RAIDS[go].kind : depot.op ? RAIDS[depot.op.id].kind : kind === 'need' && !need2().length ? 'mid' : kind;
  if (!$('raids').open) $('raids').showModal();
  board();
  $('rdList').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'center' });
}
$('raids').onclose = () => done();
$('rdBack').onclick = () => $('raids').close();
$('rdStaff').onclick = () => openStaff(board);
$('sqStaff').onclick = () => openStaff(refresh);
$('pickStaff').onclick = () => openStaff(refresh, focused());
$('rdTabs').append(...Object.entries({ need: '不足素材', ...KINDS }).map(([k, name]) => { const b = el('button', { textContent: name, onclick: () => { kind = k; picked = ''; board(); } }); b.dataset.k = k; return b; }));
const count = n => (n < 1 ? pct(n) : n % 1 ? `×${Math.floor(n)}〜${Math.ceil(n)}` : `×${n}`); // もらえる見込み。1つ未満なら、もらえる確率
const mins = s => (s < 60 ? `${Math.round(s)}秒` : `${Math.round(s / 60)}分`);
function board() {
  for (const b of $('rdTabs').children) if (press(b, b.dataset.k === kind).dataset.k === kind) b.scrollIntoView({ inline: 'nearest', block: 'nearest' }); // 狭い画面では、タブの列が横に流れる
  const list = kind === 'need' ? need2() : Object.values(RAIDS).filter(r => r.kind === kind), lack = lacks(fx.members());
  if (!list.some(r => r.id === picked)) picked = (list[0] ?? Object.values(RAIDS)[0]).id;
  const y = $('rdList').scrollTop;
  const note = list.some(r => r.drop.some(([id]) => lack[id])) ? [el('p', { textContent: '素材の下の「昇進に あと2」は、いまの編成の全員の育成に、まだ足りない数です。' })] : [];
  $('rdList').replaceChildren(...note, ...(list.length ? list.map(r => press(el('button', { onclick: () => { picked = r.id; board(); } },
    el('b', { textContent: r.id }), el('span', {}, r.boss, el('small', { textContent: `${r.name}　HP ${fmt(r.hp * depot.hard)}${r.weak ? `　弱点 ${r.weak}` : ''}${depot.clears[r.id] ? `　撃破 ${depot.clears[r.id][0]}回` : ''}` })), el('span', {}, ...r.drop.map(([id, n]) => tile(id, lack[id] ? `${lack[id][1]}に\nあと${lack[id][0]}` : id === LMD ? fmt(n * bounty()) : CARDS[id] ? count(n * bounty()) : '', { few: lack[id] })))), r.id === picked))
    : [el('p', { textContent: '編成の人の育成に足りない素材はありません。ほかの作戦は、上から選べます。' })]));
  $('rdList').scrollTop = y;
  const r = RAIDS[picked], team = fx.members(), hp = r.hp * depot.hard, sec = hp / speed() * 60, room = limit(r, team), clear = depot.clears[r.id], on = depot.op, best = drops(r);
  const how = sec < room * 0.75 ? ['ok', '余裕があります'] : sec < room ? ['hard', '急げば間に合います'] : ['no', 'いまの速さでは足りません。育成するか、体力の倍率を下げてください'];
  const again = el('input', { type: 'checkbox', checked: depot.again, onchange: e => { depot.again = e.target.checked; } }), hard = el('input', { type: 'range', min: 0.25, max: 4, step: 0.25, value: depot.hard, disabled: !!on, oninput: e => { depot.hard = +e.target.value; board(); } });
  hard.setAttribute('aria-label', 'ボスの体力の倍率');
  const held = document.activeElement?.type === 'range' && $('rdInfo').contains(document.activeElement);
  const parts = {
    boss: el('div', { id: 'rdBoss', innerHTML: emblem(r) }),
    est: el('p', { className: how[0], textContent: `いつもの速さで 約${mins(sec)} / 制限 ${mins(room)}　${how[1]}` }),
  };
  parts.boss.append(el('div', {}, el('p', { textContent: `${r.id}　${r.name}　${KINDS[r.kind]}` }), el('h2', { textContent: r.boss }), el('p', { textContent: `HP ${fmt(hp)}${r.phases > 1 ? `（${r.phases}形態）` : ''}${r.weak ? `　弱点 ${r.weak}（ダメージ1.3倍）` : ''}` })));
  const fill = [parts.boss, parts.est,
    el('p', { textContent: `編成の防御力で、制限時間 +${pct(force(team, 'hold'))}。時間内に削りきれないと、ボスは去り、何ももらえません。` }),
    el('div', {}, el('h3', { textContent: r.either ? '報酬（どちらか1つ。足りないほうが優先）' : '報酬' }), el('div', { className: 'tiles' }, ...best.map(([id, n]) => tile(id, id === LMD ? fmt(n) : count(n), { tap: () => about(id, board) })), ...(r.kind === 'exp' ? [] : [tile(2004, 'ほか')]))), ...(clear ? [el('p', { textContent: `撃破 ${clear[0]}回　最短 ${Math.floor(clear[1] / 60)}分${clear[1] % 60}秒` })] : [el('p', { textContent: depot.hard < 1 ? '体力を下げたときは、初回の報酬も撃破の記録も付きません' : '初回は、レア度の高い素材がもう1つ' })]),
    el('label', {}, 'ボスの体力', hard, el('b', { textContent: `×${depot.hard}` })), el('p', { className: depot.hard < 1 ? 'no' : depot.hard > 1 ? 'ok' : '', textContent: depot.hard === 1 ? '上げると、体力が増えた以上に報酬が増えます（4倍で8倍）。下げると、それ以上に減ります。' : `もらえるものは ×${(+bounty().toFixed(2)).toString()}。同じ時間で、ふつうの${(+(bounty() / depot.hard).toFixed(2)).toString()}倍${depot.hard > 1 ? 'もらえます' : 'しかもらえません'}` }),
    el('label', {}, again, '倒したら、続けて挑む'),
    on ? el('button', { className: 'act stop', textContent: `${RAIDS[on.id].boss} と戦っています。撤退する`, onclick: () => { if (confirm('撤退します。素材はもらえません。')) { on.end = 0; $('raids').close(); } } })
      : el('button', { className: 'act', textContent: '作戦開始', onclick: () => { start(r.id, team, Date.now()); $('raids').close(); if ($('squad').open) $('squad').close(); begin(); } }),
  ];
  if (held) { // つまみを動かしている間は、つまみそのものを作り直さない
    const old = $('rdInfo').querySelector('input[type=range]'), now = fill.findIndex(x => x.contains(hard));
    old.parentElement.querySelector('b').textContent = `×${depot.hard}`;
    [...$('rdInfo').children].forEach((x, i) => { if (i !== now) x.replaceWith(fill[i]); });
  } else $('rdInfo').replaceChildren(...fill);
}

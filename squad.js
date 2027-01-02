// 編成画面。並びと操作は本家の編成画面とオペレーター選択画面に合わせ、絵は自前で描く。
import { OPERATORS, JOBS, SLOTS, assign } from './ops.js';
import { length, peak } from './scenes.js';
import { damage, onFrame, offFrame } from './core.js';
import { effect, explain, describeTalent, reach, tags, forecast, share, isArts } from './effects.js';
import { rank, full, perfect, progress, topRank, unlocked, pinned, mastery, SORTS, sortOps } from './growth.js';
import * as fx from './fx.js';

const $ = id => document.getElementById(id);
export const IDS = Object.keys(JOBS).flatMap(j => Object.keys(OPERATORS).filter(id => OPERATORS[id].job === j)); // 選ぶ画面は職業の順に並べる
export const FONT = '"Hiragino Sans","Yu Gothic UI",system-ui,sans-serif', EN = '"Avenir Next Condensed",Bahnschrift,system-ui,sans-serif';
export const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

// ---------- カードの絵（186×400を基準に描く） ----------
const CW = 186, CH = 400;
function poly(c, color, ...p) { c.fillStyle = color; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.fill(); }
function icon(c, d, x, y, s, color, w = 2) {
  c.save(); c.translate(x, y); c.scale(s / 24, s / 24);
  c.strokeStyle = color; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.stroke(new Path2D(d)); c.restore();
}
const scene = (c, op, skill, x, y, w, h, wide) => { const k = { op, skill, form: 0, seed: 11 }; fx.still(c, k, peak(k), x, y, w, h, wide); }; // 演出の1コマを枠の中に描く
function name(c, text, y) { // 右下の名前。長ければ詰める
  c.fillStyle = '#fff'; c.textAlign = 'right';
  let s = 23;
  do c.font = `600 ${s}px ${FONT}`; while (c.measureText(text).width > 168 && --s > 15);
  c.fillText(text, 178, y, 170);
}
// 昇進も LV も最大にした人だけの印
export const CREST = 'M12 2.500 14.300 9.700 21.500 12 14.300 14.300 12 21.500 9.700 14.300 2.500 12 9.700 9.700zM5.500 5.500 8 8M18.500 5.500 16 8M5.500 18.500 8 16M18.500 18.500 16 16';
export function card(op, star) {
  star = op && pinned(op, star);
  const canvas = el('canvas', { width: CW * 2, height: CH * 2 }), c = canvas.getContext('2d');
  c.scale(2, 2);
  if (!op) {
    poly(c, '#17181cd9', 0, 0, 96, 0, 0, 44); poly(c, '#5b5d63', 6, 6, 40, 6, 40, 38, 6, 38);
    poly(c, '#c3c5c9', 6, 124, 178, 44, 178, 384, 6, 384); poly(c, '#a6a8ae', 6, 124, 150, 57, 60, 384, 6, 384);
    poly(c, '#7fbdd8', 128, 160, 136, 160, 142, 206, 134, 262, 112, 330, 100, 330, 124, 260, 133, 206); poly(c, '#fff', 142, 160, 178, 160, 178, 360, 112, 336, 138, 264, 146, 206);
    poly(c, '#fff', 86, 150, 94, 150, 94, 238, 86, 238); poly(c, '#fff', 46, 190, 134, 190, 134, 198, 46, 198);
    poly(c, '#17181c', 0, 268, CW, 345, CW, CH, 90, CH, 0, 362);
    c.save(); c.translate(8, 318); c.rotate(0.39); c.fillStyle = '#5b5d63'; c.font = `800 24px ${EN}`; c.fillText('TOKEN NOTE', 0, 0); c.restore();
    return canvas;
  }
  const o = OPERATORS[op], [dark, mid, light] = o.pal, last = o.skills.length - 1, { e, lv } = rank(op), top = perfect(op);
  const g = c.createLinearGradient(0, 0, 0, 340);
  g.addColorStop(0, '#f7f8fa'); g.addColorStop(0.5, light); g.addColorStop(1, mid);
  c.fillStyle = g; c.fillRect(0, 0, CW, CH);
  poly(c, '#ffffff80', 0, 90, CW, 0, CW, 60, 0, 190);
  c.fillStyle = o.star > 5 ? '#ffd23f' : '#fff3c4'; // レア度の色の網点
  for (let y = 0; y < 14; y++) for (let x = 0; x < 24; x++) { c.beginPath(); c.arc(x * 8 + (y % 2) * 4, 238 + y * 8, 0.6 + y * 0.2, 0, 7); c.fill(); }
  scene(c, op, last, 0, 0, CW, 345, 430);
  icon(c, o.icon, 26, 82, 134, '#fff', 3.4); icon(c, o.icon, 26, 82, 134, dark, 1.7);
  poly(c, mid, 0, 258, CW, 335, CW, 345, 0, 268); poly(c, '#17181c', 0, 268, CW, 345, CW, CH, 0, CH);
  c.fillStyle = '#2b2622'; c.fillRect(0, 0, 46, 46); icon(c, JOBS[o.job], 9, 9, 28, '#fff', 2.4);
  for (let i = 0; i < o.star; i++) { // 星
    c.fillStyle = '#ffd60a'; c.strokeStyle = '#6b4e00'; c.lineWidth = 1; c.beginPath();
    for (let s = 0; s < 10; s++) { const q = s % 2 ? 4 : 9, a = -Math.PI / 2 + s * Math.PI / 5; c.lineTo(62 + i * 17 + q * Math.cos(a), 15 + q * Math.sin(a)); }
    c.closePath(); c.fill(); c.stroke();
  }
  for (let i = 0; i < e; i++) { // 昇進の羽
    c.save(); c.shadowColor = '#000'; c.shadowBlur = 6; icon(c, 'M2 6c4 6 7 7 10 7s6-1 10-7M2 11c4 4 7 5 10 5s6-1 10-5', 18, 242 + i * 13, 52, top ? '#ffd76a' : '#fff', 2.4); c.restore(); }
  const prog = progress(op);
  c.fillStyle = '#0c0d10e6'; c.beginPath(); c.arc(44, 338, 38, 0, 7); c.fill();
  c.lineWidth = 3; c.strokeStyle = '#5b5d63'; c.stroke(); c.strokeStyle = '#ffd60a'; c.beginPath(); c.arc(44, 338, 38, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2); c.stroke();
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `600 11px ${FONT}`; c.fillText('LV', 44, 318); c.font = `600 34px ${FONT}`; c.fillText(lv, 44, 351);
  c.fillStyle = '#17181c'; c.fillRect(128, 306, 48, 48); scene(c, op, star || unlocked(op), 128, 306, 48, 48, 460); c.strokeStyle = star ? '#ffd60a' : '#fff'; // 得意技を選んでいれば、その絵と金の枠
  c.lineWidth = 2; c.strokeRect(128, 306, 48, 48);
  for (let i = 0; i < mastery(op, star || unlocked(op)); i++) { c.fillStyle = '#17181c'; c.fillRect(127 + i * 11, 295, 11, 11); c.fillStyle = '#ffd60a'; c.beginPath(); c.arc(132.500 + i * 11, 300.500, 3.500, 0, 7); c.fill(); } // 特化の印
  c.textAlign = 'center'; // 得意なことの印
  tags(op).forEach((t, i) => { c.fillStyle = '#17181ce6'; c.fillRect(154, 104 + i * 30, 26, 26); c.fillStyle = '#fff'; c.font = `700 19px ${FONT}`; c.fillText(t, 167, 124 + i * 30); });
  name(c, o.name, 390);
  if (top) { // 金の枠と、金の紋章
    const gold = c.createLinearGradient(0, 0, CW, CH);
    ['#fff3bf', '#d9981e', '#fff0b0', '#b87512', '#ffe08a'].forEach((x, i) => gold.addColorStop(i / 4, x));
    c.strokeStyle = gold; c.lineWidth = 7; c.strokeRect(3.5, 3.5, CW - 7, CH - 7);
    c.save(); c.shadowColor = '#ffb52e'; c.shadowBlur = 18; c.translate(36, 82); c.rotate(Math.PI / 4); c.fillStyle = '#17181c'; c.fillRect(-19, -19, 38, 38); c.lineWidth = 3.5; c.strokeRect(-19, -19, 38, 38); c.restore();
    c.save(); c.translate(15, 61); c.scale(42 / 24, 42 / 24); c.fillStyle = gold; c.fill(new Path2D(CREST)); c.restore(); icon(c, CREST, 15, 61, 42, '#fff3bf', 0.8);
  }
  return canvas;
}
export const label = op => { const o = OPERATORS[op], { e, lv } = rank(op); return `${o.name}、${o.job}、${e ? `昇進${e}、` : ''}レベル${lv}${perfect(op) ? '、最大まで育成済み' : ''}`; };

// ---------- 編成 ----------
let pick = null; // 選択中 { slot（簡易編成なら null）, chosen: [id], focus }
const roster = () => { const s = fx.squad(); return s.list[s.sel]; };
const setRoster = (list, skill = fx.squad().skill) => { const s = fx.squad(); fx.setSquad({ ...s, skill, list: s.list.map((l, i) => (i === s.sel ? list : l)) }); };
const say = (...parts) => { for (const id of ['sqNote', 'pickNote']) $(id).replaceChildren(...parts.filter(Boolean).map(p => el('span', typeof p === 'string' ? { textContent: p } : p))); };

// 編成の目安。書き続けたときに、効果のない編成と比べてどうなるか
function outlook(list, skill) {
  const team = list.filter(Boolean);
  if (!team.length) return {};
  const f = forecast(team, damage, skill), sec = Math.round(f.def);
  return { 火力: `${f.power.toFixed(1)}倍`, 速さ: `${f.pace.toFixed(1)}倍`, 猶予: `3分${sec ? `${sec < 0 ? '−' : '+'}${Math.abs(sec)}秒` : ''}`, 予備: `+${Math.round(f.time)}秒/分`, 大技ゲージ: `+${Math.round(f.dp)}%/分` };
}
function showMain() {
  const s = fx.squad();
  pick = null;
  offFrame(preview);
  $('sqMain').hidden = false; $('sqPick').hidden = true;
  say(...Object.entries(outlook(roster(), s.skill)).map(x => x.join(' ')));
  $('slots').replaceChildren(...roster().map((op, i) => {
    const b = el('button', { className: 'card', onclick: () => showPick(i) }, card(op, s.skill[op]));
    b.setAttribute('aria-label', op ? `${i + 1}番: ${label(op)}` : `${i + 1}番: 空き。オペレーターを選ぶ`);
    return b;
  }));
  $('sqTabs').replaceChildren(...s.names.map((n, i) => {
    const on = i === s.sel, b = el('button', { textContent: n, onclick: () => (on ? rename() : go(i)) });
    if (on) { b.setAttribute('aria-current', 'true'); b.setAttribute('aria-label', `${n}。名前を変える`); b.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24"><path d="M5 19l1-5L16 4l4 4L10 18zM4 22h16"/></svg>'); }
    return b;
  }));
}
const go = i => { fx.setSquad({ ...fx.squad(), sel: (i + fx.squad().names.length) % fx.squad().names.length }); showMain(); };
function rename() {
  const s = fx.squad(), n = prompt('編成の名前（12文字まで）', s.names[s.sel]);
  if (n === null) return;
  fx.setSquad({ ...s, names: s.names.map((x, i) => (i === s.sel ? n : x)) });
  showMain();
}

// ---------- オペレーター選択 ----------
let demo = null, demoAt = 0, turn = 0; // turn = 見本で最後に出した技
// カードは1枚描くのが重い（54枚まとめてだと画面が固まる）。見える所に来たものだけを、1コマに1枚ずつ描き、出番が変わるまで使い回す
const arts = new Map();
export function wall(root) { // 人事の一覧でも使う
  let due = [], busy = 0;
  const step = () => {
    const b = due.shift();
    if (b?.isConnected) {
      const id = b.dataset.id, star = fx.squad().skill[id], key = [...Object.values(rank(id)), star, mastery(id, pinned(id, star) || unlocked(id))].join();
      if (arts.get(id)?.key !== key) arts.set(id, { key, art: card(id, star) });
      b.prepend(arts.get(id).art);
    }
    busy = due.length && requestAnimationFrame(step);
  };
  const seen = new IntersectionObserver(list => { for (const { target: b, isIntersecting } of list) if (isIntersecting) { seen.unobserve(b); due.push(b); } busy ||= requestAnimationFrame(step); }, { root, rootMargin: '200px' });
  return (box, ids, tap) => {
    seen.disconnect(); due = [];
    box.replaceChildren(...ids.map(id => {
      const b = el('button', { className: 'card', onclick: () => tap(id) }, el('i'));
      b.dataset.id = id;
      seen.observe(b);
      return b;
    }));
  };
}
// 本家風の並び替えバー。押した項目に切り替え、同じ項目をもう一度押すと昇順・降順を裏返す
export function sortBar(state, onChange) {
  const bar = el('div', { className: 'sortBar' }, el('span', { textContent: '並び替え' }));
  bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', '並び替え');
  for (const [key, title, defDesc] of SORTS) {
    const dir = el('span', { className: 'dir' }, el('i', { textContent: '▲' }), el('i', { textContent: '▼' }));
    dir.setAttribute('aria-hidden', 'true');
    const b = el('button', {
      onclick: () => {
        if (state.by === key) state.desc = !state.desc;
        else { state.by = key; state.desc = defDesc; }
        paint();
        onChange();
      },
    }, title, dir);
    b.dataset.by = key;
    bar.append(b);
  }
  function paint() {
    for (const b of bar.querySelectorAll('button')) {
      const on = b.dataset.by === state.by, [, title] = SORTS.find(x => x[0] === b.dataset.by);
      b.setAttribute('aria-pressed', on);
      b.dataset.dir = on ? (state.desc ? 'desc' : 'asc') : '';
      b.setAttribute('aria-label', `${title}順${on ? `（${state.desc ? '降順' : '昇順'}。押すと${state.desc ? '昇順' : '降順'}に切り替え）` : ''}`);
    }
  }
  paint();
  return bar;
}

const picks = wall($('pickScroll')), pickSort = { by: 'lv', desc: true };
let pickJob = '';
$('pickJobs').append(...['', ...Object.keys(JOBS)].map(job => {
  const b = el('button', { onclick: () => only(job) }, job || '全て');
  b.dataset.job = job;
  b.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 24 24"><path d="${JOBS[job] ?? 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'}"/></svg>`);
  return b;
}));
$('pickHead').append(sortBar(pickSort, () => { if (pick) { renderPick(); sync(false); } }));
function only(job) { // 職業でしぼる
  pickJob = job;
  for (const b of $('pickJobs').children) b.setAttribute('aria-pressed', b.dataset.job === job);
  for (const b of $('pickList').children) b.hidden = !!job && OPERATORS[b.dataset.id].job !== job;
  $('pickScroll').scrollTop = 0;
}
function renderPick() {
  picks($('pickList'), sortOps(IDS, { ...pickSort, times: fx.squad().times, pin: pick.pin }), tap);
  only(pickJob);
}
function showPick(slot) {
  const now = roster(), pin = slot === null ? now.filter(Boolean) : [now[slot], ...now].filter(Boolean);
  pick = { slot, chosen: slot === null ? now.filter(Boolean) : [now[slot]].filter(Boolean), pin, skill: { ...fx.squad().skill }, was: outlook(now, fx.squad().skill) };
  const ordered = sortOps(IDS, { ...pickSort, times: fx.squad().times, pin });
  pick.focus = pick.chosen[0] ?? ordered.find(id => !now.includes(id)) ?? ordered[0];
  pickJob = '';
  $('sqMain').hidden = true; $('sqPick').hidden = false;
  renderPick();
  sync(true);
  $('pickList').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' });
  offFrame(preview);
  onFrame(preview);
}
function tap(id) {
  const on = pick.chosen.includes(id), moved = pick.focus !== id;
  pick.focus = id;
  if (pick.slot !== null) pick.chosen = on ? [] : [id];
  else if (on) pick.chosen = pick.chosen.filter(x => x !== id);
  else if (pick.chosen.length < SLOTS) pick.chosen.push(id);
  else { sync(moved); return say(`${SLOTS}人までです。だれかを外してから選んでください`); }
  sync(moved);
}
const planned = () => (pick.slot === null ? pick.chosen : assign(roster(), pick.slot, pick.chosen[0] ?? null)); // 決定したときの並び
// 決定すると目安がどう変わるか、素質がだれに効くか
function compare() {
  const next = planned(), f = outlook(next, pick.skill), num = s => Number(s.replace('3分', '').replace('−', '-').replace(/[^\d.-]/g, '')), short = s => s.replace('3分', '') || '±0秒';
  const diff = Object.keys(f).filter(k => pick.was[k] && pick.was[k] !== f[k]).map(k => { const up = num(f[k]) > num(pick.was[k]); return { className: up ? 'up' : 'down', textContent: `${k} ${short(pick.was[k]).replace(/[^\d.]+$/, '')}→${short(f[k])}${up ? '▲' : '▼'}` }; });
  const head = pick.slot === null ? `${pick.chosen.length} / ${SLOTS}人` : pick.chosen.length ? '' : '決定すると、この枠は空きになります';
  say(head, ...diff);
  const now = $('pickSkills').querySelector('.reach'), team = next.filter(Boolean);
  if (now) now.textContent = team.includes(pick.focus) ? ` → ${reach(pick.focus, team)}` : '';
  [...$('pickSkills').querySelectorAll('button')].forEach((b, i) => {
    b.setAttribute('aria-pressed', !!i && pinned(pick.focus, pick.skill[pick.focus]) === i);
    if (i && i <= unlocked(pick.focus)) b.querySelector('em').textContent = often(share(pick.focus, i, pick.skill[pick.focus]));
  });
}
export const until = i => `昇進${i - 1} で解放`; // スキル i が使えるようになるとき
export const often = n => (n < 1.4 ? 'ほぼ毎回' : `${Math.round(n)}回に1回`);
function star(i) { // 得意技にする。もう一度押すと、おまかせに戻る。解放前のスキルは、見本だけ見られる
  const id = pick.focus;
  if (i && i <= unlocked(id) && unlocked(id) > 1) pick.skill[id] = pick.skill[id] === i ? 0 : i;
  demo = fx.cast(id, turn = i); demoAt = 0;
  compare();
}
function sync(moved) {
  const now = roster();
  for (const b of $('pickList').children) {
    const id = b.dataset.id, i = pick.chosen.indexOf(id), elsewhere = pick.slot !== null && i < 0 ? now.indexOf(id) + 1 : 0;
    b.setAttribute('aria-pressed', i >= 0);
    b.setAttribute('aria-label', label(id) + (elsewhere ? `、${elsewhere}番に編成中` : ''));
    b.querySelector('i').textContent = i >= 0 ? (pick.slot === null ? i + 1 : pick.slot + 1) : elsewhere ? `${elsewhere}番` : '';
    b.classList.toggle('elsewhere', !!elsewhere);
  }
  if (!moved) return compare();
  const o = OPERATORS[pick.focus];
  $('pickName').textContent = o.name;
  const { e, lv } = rank(pick.focus);
  $('pickLv').textContent = lv;
  $('pickRank').textContent = `${e ? `昇進${e}` : '未昇進'}${perfect(pick.focus) ? '　育成完了' : full(pick.focus) && e < topRank(pick.focus) ? '　昇進できるLVです' : ''}`;
  $('pickInfo').textContent = `${'★'.repeat(o.star)}　${o.job}・${isArts(pick.focus) ? '術' : '物理'}　出番 ${fx.squad().times[pick.focus].toLocaleString('ja-JP')}回`;
  $('pickSkills').replaceChildren(...o.skills.map(([n], i) => {
    const art = el('canvas', { width: 112, height: 112 }), c = art.getContext('2d');
    c.fillStyle = '#17181c'; c.fillRect(0, 0, 112, 112); scene(c, pick.focus, i, 0, 0, 112, 112, i ? 460 : 300);
    return el('button', { className: i > unlocked(pick.focus) ? 'lock' : '', onclick: () => star(i) }, art, el('span', {}, el('b', {}, n, ...(i && mastery(pick.focus, i) ? [el('mark', { textContent: `特化${mastery(pick.focus, i)}` })] : [])), ...(i ? [el('em', { textContent: until(i) })] : []), el('small', {}, ...(i ? explain(effect(pick.focus, i)) : [['', '1画書き終えるごとに出る']]).flatMap(([m, s], j) => [j && !m ? ' / ' : ' ', m ? el('i', { textContent: m }) : '', s]))));
  }), ...(describeTalent(pick.focus) ? [el('p', { className: 'talent' }, el('b', { textContent: '素質　' }), describeTalent(pick.focus), el('b', { className: 'reach' }))] : []));
  $('pickStar').hidden = unlocked(pick.focus) < 2;
  demo = null; turn = 0;
  compare();
}
function preview(at) { // 選んでいる人の演出を流し続ける
  const v = $('pickView'), c = v.getContext('2d'), w = v.clientWidth * 2, h = v.clientHeight * 2;
  if (v.width !== w || v.height !== h) { v.width = w; v.height = h; }
  if (!demo || (demoAt && at - demoAt > length(demo) * 1000 + 100)) { turn = pinned(pick.focus, pick.skill[pick.focus]) || turn % unlocked(pick.focus) + 1; demo = fx.cast(pick.focus, turn); demoAt = 0; }
  demoAt ||= at;
  const t = (at - demoAt) / 1000, skills = $('pickSkills').children;
  c.clearRect(0, 0, w, h);
  if (t < length(demo)) fx.still(c, demo, t, 0, 0, w, h, 640);
  for (let i = 0; i < OPERATORS[demo.op].skills.length; i++) skills[i].classList.toggle('on', i === demo.skill);
  $('pickForm').textContent = `${OPERATORS[demo.op].skills[demo.skill][0]}　型${demo.form + 1}`;
  onFrame(preview);
}

// ---------- 開く・閉じる ----------
export const focused = () => ($('squad').open && pick?.focus) || null;
export function refresh() { // 人事で育てたあと
  if (!$('squad').open) return;
  if (!pick) return showMain();
  renderPick();
  sync(true);
}
export async function openSquad(done) {
  await fx.ready;
  const dialog = $('squad');
  dialog.onclose = () => { offFrame(preview); done(); };
  dialog.showModal();
  showMain();
}
$('squad').addEventListener('cancel', e => { if (pick) { e.preventDefault(); showMain(); } }); // Escは1段だけ戻る
$('sqBack').onclick = () => $('squad').close();
$('sqPrev').onclick = () => go(fx.squad().sel - 1);
$('sqNext').onclick = () => go(fx.squad().sel + 1);
$('sqQuick').onclick = () => showPick(null);
$('sqTrash').onclick = () => {
  if (!roster().some(Boolean)) return say('この編成には、まだだれもいません');
  if (confirm(`「${fx.squad().names[fx.squad().sel]}」から全員を外します。`)) { setRoster([]); showMain(); }
};
$('sqStart').onclick = () => {
  if (!roster().some(Boolean)) return say('1人以上編成すると、行動を開始できます');
  fx.choose('ops');
  $('squad').close();
};
$('pickBack').onclick = $('pickNo').onclick = showMain;
$('pickOk').onclick = () => {
  setRoster(planned(), pick.skill);
  showMain();
};

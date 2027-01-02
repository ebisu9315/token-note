// 画面に依存しない計算だけを置く（core.test.js で検証）

export const PAGE_W = 800;
export const PAGE_H = 1131; // A4比
const MM_PER_UNIT = 210 / PAGE_W;

// base = 筆圧0.5のときの太さ。ここを基準に、強く書くほど消費が増える。tip = 太さがほぼ0になる筆圧（とがらせた先）
export const PENS = {
  ball: { name: 'ボールペン', mult: 1, base: 2, width: () => 2 },
  fountain: { name: '万年筆', mult: 3, base: 2.25, tip: -0.3, width: p => 1 + 2.5 * p },
  brush: { name: '筆', mult: 10, base: 7.5, tip: -0.058, width: p => 1 + 13 * p },
  marker: { name: '蛍光ペン', mult: 2, base: 15, width: () => 15 },
  tape: { name: 'テープ', mult: 1, base: 26, width: () => 26 }, // 答えを隠す。触れるとめくれる
};
export const PAPERS = { grid: '方眼', ruled: '横罫', dots: 'ドット', plain: '無地' };

export const WINDOWS = { five: 5 * 3600e3, week: 7 * 86400e3 };

// 0.25刻みに丸めると同じ太さが続き、まとめて描けるので再描画が速い
export const widthOf = (pen, p, w = 1) => Math.max(1, Math.round(PENS[pen].width(p) * w * 4)) / 4; // w = 選んだ太さ（中 = 1）

// 1 token = ボールペンで紙の上を1mm
export const inkCost = (pen, units, p, w = 1) =>
  units * MM_PER_UNIT * (PENS[pen].width(p) * w / PENS[pen].base) * PENS[pen].mult;

// ---------- 書きごこち（どれも 0〜100） ----------
export const FEEL = { smooth: 30, press: 50, sharp: 0 }; // はじめの値
// 手ぶれ補正の強さを、線がペンを追いかける長さ（画面のpx）にする。長いほど細かい震えが消えるが、字の角も丸くなる。12より長いと「日」の角がなくなる
export const slack = v => 12 * (v / 100) ** 1.5;
// 線の先 a = { x, y, rx, ry } を、ペンの位置 (x, y) へ近づける。時間ではなく進んだ長さで決めるので、書く速さや点の細かさで形が変わらない
export function steady(a, x, y, l) {
  const d = Math.hypot(x - a.rx, y - a.ry), e = l ? Math.exp(-d / l) : 0, k = d ? l * (1 - e) / d : 0;
  a.x = x - (x - a.rx) * k + (a.x - a.rx) * e;
  a.y = y - (y - a.ry) * k + (a.y - a.ry) * e;
  a.rx = x; a.ry = y;
}
// 筆圧の効き。50 = ペンのまま、0 = いつも同じ太さ
export const push = (p, v) => Math.max(0, Math.min(1, 0.5 + (p - 0.5) * v / 50));
// 線の両端を細くする
export function sharpen(pts, pen, w = 1, v = 0) {
  const { tip, base } = PENS[pen], n = pts.length / 3, at = [0];
  if (tip === undefined || !v || n < 2) return pts;
  for (let i = 1; i < n; i++) at.push(at[i - 1] + Math.hypot(pts[i * 3] - pts[i * 3 - 3], pts[i * 3 + 1] - pts[i * 3 - 2]));
  const len = at[n - 1], t = Math.min(base * w * v / 20, len * 0.45);
  return pts.map((p, i) => { const s = at[(i - 2) / 3]; return i % 3 === 2 && t ? tip + (p - tip) * Math.min(1, s / t, (len - s) / t) : p; });
}

// 前の版の上限。変えずに使っていた人だけ、いまの初期値に替える。rate（トークン倍率）がないのが、前の版のしるし
const OLD_MAX = { five: 88000, week: 440000 };
export function renew(u) {
  if (u.rate) return u;
  const { max } = newUsage();
  return { ...u, rate: 1, max: Object.fromEntries(Object.keys(max).map(k => [k, !u.max?.[k] || u.max[k] === OLD_MAX[k] ? max[k] : u.max[k]])) };
}
export const newUsage = () => ({
  rate: 1, // トークン倍率。書いた分・技・ボスへのダメージ・もらえるものが、まとめて速くなる
  total: 0, mm: 0, extra: 0, dp: 0, byPen: {}, days: {}, // dp = 技の効果で大技ゲージに足した分
  max: { five: 600000, week: 3000000 },
  five: { start: 0, used: 0, got: 0, brew: 0 }, // got = 受け取ったごほうびの数（growth.js の ladder）、brew = 受け取ったポーションの数
  week: { start: 0, used: 0, got: 0, brew: 0 },
});

export function dayKey(t) {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// 期限が過ぎた枠を全回復させる
export function roll(u, now) {
  for (const k in WINDOWS)
    if (u[k].start && now >= u[k].start + WINDOWS[k]) u[k] = { start: 0, used: 0, got: 0, brew: 0 };
}

export function spend(u, pen, units, p, now, w, pay = c => c) { // pay = 本来の量から、いま減らす量を決める
  u.mm += units * MM_PER_UNIT;
  return drain(u, pen, pay(inkCost(pen, units, p, w) * u.rate), now);
}

// 技のもとのダメージ。これにスキルの威力と編成の効果が掛かる（effects.js の act）。kind = grand（帯の出る大技）、wide（全画面の演出）、small（ほかの技）。wrote = 前の技から書いた量
export const damage = (kind, wrote) => (kind === 'grand' ? 1000 : kind === 'wide' ? Math.min(400, Math.max(60, wrote * 0.6)) : Math.min(120, Math.max(20, wrote * 0.2)));

// トークンを減らす。by = ペンの名前か 'skill'。5時間枠を使い切ったら、回復するまで5時間も週もそれ以上進まない（書き続けはでき、追加使用量に数える）
export function drain(u, by, cost, now) {
  roll(u, now);
  for (const k in WINDOWS) u[k].start ||= now; // 枠は最初の一画から始まる
  const takeFive = Math.min(cost, Math.max(0, u.max.five - u.five.used));
  const takeWeek = Math.min(takeFive, Math.max(0, u.max.week - u.week.used));
  u.five.used += takeFive;
  u.week.used += takeWeek;
  u.extra += cost - Math.min(takeFive, takeWeek);
  u.total += cost;
  u.byPen[by] = (u.byPen[by] || 0) + cost;
  const d = dayKey(now);
  u.days[d] = (u.days[d] || 0) + cost;
  return cost;
}

// 点(x,y)から半径r以内を線が通るか。pts = [x, y, 筆圧, ...]
export function hits(pts, x, y, r) {
  for (let i = 0; i < pts.length; i += 3) {
    const j = Math.max(0, i - 3);
    const ax = pts[j], ay = pts[j + 1], dx = pts[i] - ax, dy = pts[i + 1] - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    if ((ax + t * dx - x) ** 2 + (ay + t * dy - y) ** 2 <= r * r) return true;
  }
  return false;
}

// 点(x,y)から半径r以内だけを消し、残った線の一覧を返す。当たらなければ null
export function cut(pts, x, y, r) {
  if (!hits(pts, x, y, r)) return null;
  const out = [];
  let run = [];
  const end = () => { if (run.length > 3) out.push(Float32Array.from(run)); run = []; }; // 1点だけの切れ端は残さない
  const put = (X, Y, p) => { if ((X - x) ** 2 + (Y - y) ** 2 > r * r) run.push(X, Y, p); else end(); };
  put(pts[0], pts[1], pts[2]);
  for (let i = 3; i < pts.length; i += 3) {
    const a = pts.slice(i - 3, i), b = pts.slice(i, i + 3);
    const n = hits([...a, ...b], x, y, r) ? Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.5) || 1 : 1; // 当たった区間だけ細かく分ける
    for (let j = 1; j <= n; j++) put(...a.map((v, k) => v + (b[k] - v) * j / n));
  }
  end();
  return out;
}

// 点(x,y)が、[x, y, ...] の並びで囲んだ中にあるか
export function inside(loop, x, y) {
  let on = false;
  for (let i = 0, j = loop.length - 2; i < loop.length; j = i, i += 2) {
    if (loop[i + 1] > y !== loop[j + 1] > y && x < (loop[j] - loop[i]) * (y - loop[i + 1]) / (loop[j + 1] - loop[i + 1]) + loop[i]) on = !on;
  }
  return on;
}

// ---------- 図形の補正 ----------
// 水平・垂直に近い線は、ぴったりにする。終わりの点を返す
export function straighten(x0, y0, x, y) {
  const dx = Math.abs(x - x0), dy = Math.abs(y - y0);
  return dy < dx * 0.07 ? [x, y0] : dx < dy * 0.07 ? [x0, y] : [x, y];
}
// 折れ線の角だけを残す（Ramer–Douglas–Peucker）
function corners(P, eps) {
  const a = P[0], b = P[P.length - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  let far = 0, at = 0;
  P.forEach((p, i) => { const d = Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / l; if (d > far) { far = d; at = i; } });
  return far > eps ? [...corners(P.slice(0, at + 1), eps).slice(0, -1), ...corners(P.slice(at), eps)] : [a, b];
}
// 書いた線を、直線・丸・三角・四角に直した点の並びを返す。どれでもなければ null
export function shape(pts) {
  const P = [];
  let len = 0, press = 0;
  for (let i = 0; i < pts.length; i += 3) {
    if (i) len += Math.hypot(pts[i] - pts[i - 3], pts[i + 1] - pts[i - 2]);
    P.push([pts[i], pts[i + 1]]); press += pts[i + 2] * 3 / pts.length;
  }
  const flat = list => list.flatMap(([x, y]) => [x, y, press]), [a, b] = [P[0], P[P.length - 1]], gap = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (len < 50) return null; // 文字の一部（約13mm未満）は直さない
  if (gap > len * 0.9) return corners(P, Math.max(3, gap * 0.05)).length === 2 ? flat([a, straighten(...a, ...b)]) : null;
  if (gap > len * 0.2 || len < 100) return null;
  const [x0, x1, y0, y1] = [0, 0, 1, 1].map((k, i) => (i % 2 ? Math.max : Math.min)(...P.map(p => p[k]))), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  let rx = (x1 - x0) / 2, ry = (y1 - y0) / 2;
  if (Math.min(rx, ry) < 6) return null;
  if (P.reduce((s, [x, y]) => s + Math.abs(Math.hypot((x - cx) / rx, (y - cy) / ry) - 1), 0) / P.length < 0.09) {
    if (Math.abs(rx - ry) < Math.max(rx, ry) * 0.15) rx = ry = (rx + ry) / 2;
    return flat(Array.from({ length: 65 }, (_, i) => [cx + rx * Math.cos(i / 32 * Math.PI), cy + ry * Math.sin(i / 32 * Math.PI)]));
  }
  // 中心からいちばん遠い点は必ず角。そこと、そこからいちばん遠い点で2つに分けて角を探す
  const away = (x, y) => P.reduce((m, p, i) => (Math.hypot(p[0] - x, p[1] - y) > Math.hypot(P[m][0] - x, P[m][1] - y) ? i : m), 0);
  const s = away(cx, cy), Q = [...P.slice(s), ...P.slice(0, s + 1)], t = Q.reduce((m, p, i) => (Math.hypot(p[0] - Q[0][0], p[1] - Q[0][1]) > Math.hypot(Q[m][0] - Q[0][0], Q[m][1] - Q[0][1]) ? i : m), 0), eps = Math.hypot(rx, ry) * 0.16;
  let C = [...corners(Q.slice(0, t + 1), eps).slice(0, -1), ...corners(Q.slice(t), eps).slice(0, -1)];
  if (C.length !== 3 && C.length !== 4) return null;
  const upright = C.length === 4 && C.every((p, i) => { const q = C[(i + 1) % 4], dx = Math.abs(q[0] - p[0]), dy = Math.abs(q[1] - p[1]); return Math.min(dx, dy) < Math.max(dx, dy) * 0.25; });
  if (upright) C = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  return flat([...C, C[0]].flatMap(p => [p, p])); // 角は点を重ねる。重ねないと、線をなめらかにするときに丸まる
}

// ぐちゃぐちゃ書きなら、塗りつぶしたとみなす半径を返す。違えば0。least = 往復の回数。書きかけを見るときは少なくする
function scribbleReach(pts, least = 4) {
  const n = pts.length / 3;
  let len = 0, mx = 0, my = 0, xx = 0, yy = 0, xy = 0;
  for (let i = 0; i < pts.length; i += 3) {
    if (i) len += Math.hypot(pts[i] - pts[i - 3], pts[i + 1] - pts[i - 2]);
    mx += pts[i] / n; my += pts[i + 1] / n;
  }
  for (let i = 0; i < pts.length; i += 3) {
    const x = pts[i] - mx, y = pts[i + 1] - my;
    xx += x * x / n; yy += y * y / n; xy += x * y / n;
  }
  // 一番薄い向きの厚み。約2mm未満は、同じ線をなぞって太くする動き
  if (Math.sqrt(12 * Math.max(0, (xx + yy) / 2 - Math.hypot((xx - yy) / 2, xy))) < least * 2) return 0;
  for (const a of [0, Math.PI / 4, Math.PI / 2, Math.PI * 3 / 4]) { // 往復の向きを4方向で探す
    const c = Math.cos(a), s = Math.sin(a), us = [], vs = [];
    for (let i = 0; i < pts.length; i += 3) {
      us.push(pts[i] * c + pts[i + 1] * s);
      vs.push(pts[i + 1] * c - pts[i] * s);
    }
    const u0 = Math.min(...us), v0 = Math.min(...vs), w = Math.max(...us) - u0, h = Math.max(...vs) - v0;
    if (w < 12) continue; // 小さな点の塗り
    let turns = 0, dir = 0, edge = us[0];
    for (const u of us) {
      if ((u - edge) * dir > 0) edge = u;
      else if (Math.abs(u - edge) > w * 0.3) { if (dir) turns++; dir = Math.sign(u - edge); edge = u; }
    }
    if (turns < least || turns * w * h / len ** 2 > 0.3) continue; // 往復が少ない、または波線のように隙間が広い。実機で消えにくければ0.3を上げる
    const r = w * h / len + 3, u = u0 + w / 2, v = v0 + h / 2;
    if (hits(pts, u * c - v * s, u * s + v * c, r)) return r; // 真ん中が空なら、塗りではなく丸囲み
  }
  return 0;
}

export const scribbling = pts => scribbleReach(pts, 1) > 0; // 書いている途中で、ぐちゃぐちゃ消しになりそうか
// ぐちゃぐちゃ書きで消える線の集まり。4割以上覆われた線だけ消す
export function scribbled(pts, strokes) {
  const gone = new Set(), r = scribbleReach(pts);
  if (!r) return gone;
  const xs = [], ys = [];
  for (let i = 0; i < pts.length; i += 3) { xs.push(pts[i]); ys.push(pts[i + 1]); }
  const x0 = Math.min(...xs) - 2, x1 = Math.max(...xs) + 2, y0 = Math.min(...ys) - 2, y1 = Math.max(...ys) + 2; // 隣の文字を巻き込まない
  for (const s of strokes) {
    let n = 0;
    for (let i = 0; i < s.pts.length; i += 3) {
      const x = s.pts[i], y = s.pts[i + 1];
      if (x > x0 && x < x1 && y > y0 && y < y1 && hits(pts, x, y, r)) n++;
    }
    if (n * 3 >= s.pts.length * 0.4) gone.add(s);
  }
  return gone;
}

// バックアップは外から来るファイルなので、形を確かめてから取り込む
export function parseBackup(text) {
  const d = JSON.parse(text);
  const bad = () => { throw new Error('トークンノートのバックアップではありません'); };
  if (d?.app !== 'token-note' || !Array.isArray(d.books) || !Array.isArray(d.pages)) bad();
  const num = v => (Number.isFinite(v) && v >= 0 ? v : 0);
  const pages = d.pages.map(p => {
    if (typeof p?.id !== 'string' || !Array.isArray(p.strokes)) bad();
    return {
      id: p.id, tokens: num(p.tokens), paper: Object.hasOwn(PAPERS, p.paper) ? p.paper : 'grid', ...(typeof p.bg === 'string' && { bg: p.bg }),
      strokes: p.strokes.map(s => {
        const photo = s?.pen === 'photo' && typeof s.img === 'string' && s.pts?.length === 6;
        if (!(photo || Object.hasOwn(PENS, s?.pen)) || !Array.isArray(s.pts) || !s.pts.length || s.pts.length % 3 || !s.pts.every(Number.isFinite)) bad();
        return { pen: s.pen, color: String(s.color), pts: Float32Array.from(s.pts), ...(photo ? { img: s.img } : s.w > 0 && s.w < 100 && { w: s.w }), ...(s.open === true && { open: true }) };
      }),
    };
  });
  const images = (Array.isArray(d.images) ? d.images : []).map(i => { // 写真とPDFの絵
    if (typeof i?.id !== 'string' || typeof i.data !== 'string') bad();
    return { id: i.id, buf: Uint8Array.from(atob(i.data), c => c.charCodeAt(0)).buffer };
  });
  const ids = new Set(pages.map(p => p.id));
  const books = d.books.map(b => {
    if (typeof b?.id !== 'string' || !Array.isArray(b.pages) || !b.pages.length || !b.pages.every(i => ids.has(i))) bad();
    const marks = Array.isArray(b.marks) ? b.marks.filter(i => b.pages.includes(i)) : []; // しおり
    return { id: b.id, title: String(b.title), updated: num(b.updated), tokens: num(b.tokens), pages: b.pages, ...(b.pages.includes(b.last) && { last: b.last }), ...(marks.length && { marks }), ...(b.star === true && { star: true }), ...(/^#[0-9a-f]{6}$/i.test(b.color) && { color: b.color }) };
  });
  const u = d.usage && typeof d.usage === 'object' ? renew(d.usage) : null, usage = newUsage();
  if (u) {
    if (u.rate >= 0.25 && u.rate <= 4) usage.rate = u.rate;
    for (const k of ['total', 'mm', 'extra', 'dp']) usage[k] = num(u[k]);
    for (const k of ['byPen', 'days'])
      for (const [n, v] of Object.entries(u[k] || {})) usage[k][n] = num(v);
    for (const k in WINDOWS) {
      usage.max[k] = num(u.max?.[k]) || usage.max[k];
      const used = Math.min(usage.max[k], num(u[k]?.used));
      usage[k] = { start: num(u[k]?.start), used, got: num(u[k]?.got), brew: num(u[k]?.brew) || (used >= usage.max[k] ? 1 : 0) };
    }
  }
  return { books, pages, images, usage };
}

// 演出が書いた線をなぞるための形。[x, y] の並びの終わり max 分を、等間隔の n 点にならす
export function resample(pts, max, n) {
  const out = [pts[pts.length - 1]], len = i => Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  let all = 0;
  for (let i = pts.length - 1; i > 0; i--) all += len(i);
  const gap = Math.min(all, max) / (n - 1);
  let need = gap;
  for (let i = pts.length - 1; i > 0 && gap && out.length < n; i--) {
    const l = len(i);
    for (; need <= l + 1e-6 && l && out.length < n; need += gap) out.push([0, 1].map(k => pts[i][k] + (pts[i - 1][k] - pts[i][k]) * Math.min(1, need / l)));
    need -= l;
  }
  while (out.length < n) out.push(out[out.length - 1]);
  return out.reverse();
}
// コンボの数字を置く所（画面の座標、左上）。いまの at が字にもペンにもかからなければ動かさない。かかるなら、空いていて、しばらく書きに来ない所を探す
// cover(x, y, w, h) = 字のある割合、pen = { x, y, flow }（flow = 書き進む向き）
// shortcut: 手が右下にある想定（右利き）。左利きで使うなら hand の左右を反転できるようにする
export function seat(cover, W, H, w, h, at, pen) {
  const gap = (x, y) => (pen ? Math.hypot(Math.max(0, x - pen.x, pen.x - x - w), Math.max(0, y - pen.y, pen.y - y - h)) : Infinity);
  at = [Math.max(0, Math.min(W - w, at[0])), Math.max(0, Math.min(H - h, at[1]))]; // 桁が増えたり、画面が回ったりしたら内側へ
  if (!cover(...at, w, h) && gap(...at) > 90) return at;
  const cost = (x, y) => {
    const c = cover(x, y, w, h);
    let n = (c && 3 + c * 30) + Math.max(0, 1 - gap(x, y) / 160) * 6 + 0.8 * Math.hypot(x - at[0], y - at[1]) / Math.hypot(W, H);
    if (!pen) return n;
    const ahead = pen.flow > 0 ? x + w > pen.x : x < pen.x, below = y + h - pen.y;
    if (ahead && y < pen.y + 110 && y + h > pen.y - 60) n += 1.5;                       // これから書く行
    if (below > 0) n += Math.max(0, 1 - Math.max(0, y - pen.y) / 600) * 1.2;            // そのうち書きに来る下の行
    if (x + w > pen.x && x < pen.x + 380 && below > 0 && y < pen.y + 420) n += 1;       // hand: 手に隠れる
    return n;
  };
  const steps = (max, n) => Array.from({ length: n + 1 }, (_, i) => Math.max(0, max) * i / n), xs = steps(W - w, Math.ceil(Math.max(1, W - w) / 40)), ys = steps(H - h, Math.ceil(Math.max(1, H - h) / 40));
  let best = at, low = cost(...at) - 1; // 少しましなだけなら動かない
  for (const y of ys) for (const x of xs) { const n = cost(x, y); if (n < low) { low = n; best = [x, y]; } }
  return best;
}
// 書き進む向き。marks = 直前の線 [中心x, 中心y, 大きさ]（古い順）。右へ進めば 1、左へ進めば -1。縦書きは行が右から左へ並ぶので -1。はっきりしなければ old のまま
export function flowOf(marks, old) {
  const z = marks.map(m => m[2]).sort((a, b) => a - b)[marks.length >> 1];
  let sx = 0, sy = 0;
  for (let i = 1; i < marks.length; i++) {
    const dx = marks[i][0] - marks[i - 1][0], dy = marks[i][1] - marks[i - 1][1];
    if (Math.hypot(dx, dy) > z * 7 || (Math.abs(dx) > z && Math.abs(dy) > z * 1.2)) continue; // 改行や、離れた所への移動
    sx += dx; sy += dy;
  }
  if (Math.abs(sx) > z * 2.5 && Math.abs(sx) > Math.abs(sy)) return Math.sign(sx);
  return sy > z * 5 && Math.abs(sx) < sy * 0.3 ? -1 : old;
}
// ---------- 指で動かしたあとの勢い ----------
// 本家の iPad の動き（UIScrollView）に合わせる。速さは1ミリ秒ごとに0.2%ずつ落ち、端を越えた分は0.55の割合で重くなる
const SLOW = 0.998, PULL = 0.55, BACK = 0.0126; // BACK = 端へ戻るばねの強さ（約0.5秒で戻る）
export const rubber = (d, size) => (1 - 1 / (d * PULL / size + 1)) * size;     // 端を越えて d だけ引いたときに、実際に動く量
export const unrubber = (b, size) => size / PULL * (1 / (1 - Math.min(0.95, b / size)) - 1);
// 位置 p と速さ v（1ミリ秒あたり）を dt ミリ秒進める。[lo, hi] の外では、行き過ぎずに端へ戻る
export function coast(p, v, [lo, hi], dt) {
  const edge = p < lo ? lo : p > hi ? hi : null;
  if (edge === null) { const k = SLOW ** dt; return [p + v * (k - 1) / Math.log(SLOW), v * k]; }
  const d = p - edge, c = v + BACK * d, e = Math.exp(-BACK * dt);
  return [edge + (d + c * dt) * e, (v - BACK * c * dt) * e];
}
// 指を離したときの速さ。track = [時刻, x, y] の並び。直前の0.1秒で測り、止めてから離したら0
export function speed(track, now) {
  const t = track.filter(p => now - p[0] < 100), a = t[0], b = t.at(-1);
  if (t.length < 2 || now - b[0] > 50 || b[0] - a[0] < 5) return [0, 0];
  return [1, 2].map(i => Math.max(-8, Math.min(8, (b[i] - a[i]) / (b[0] - a[0]))));
}

// 線を払った向き。丸く閉じた線（両端が tiny より近い）は、書き終わりの向き
export function heading(P, tiny) {
  const n = P.length - 1, q = Math.hypot(P[n][0] - P[0][0], P[n][1] - P[0][1]) < tiny ? Math.max(0, n - 3) : 0;
  return Math.atan2(P[n][1] - P[q][1], P[n][0] - P[q][0]);
}

// 演出を描くコマかどうか。画面が毎秒120回でも描くのは60回までにして、電池を守る。同じコマに呼んだ側は、そろって描くか休む
export const pace = () => { let last = -1e9; return at => { if (at !== last && at - last < 11) return false; last = at; return true; }; };
const tick = pace(), due = new Set();
let beat = 0, fast = false, drawn = 0; // fast = 毎秒60回より速い画面
function run(at) {
  beat = 0;
  if (!tick(at)) fast = true;
  else {
    drawn = at;
    const list = [...due];
    due.clear();
    for (const f of list) f(at);
  }
  if (due.size) ask();
}
function ask() { // 速い画面では、描かないコマのために起こされないよう、次に描くコマの手前まで眠る
  const nap = fast && drawn + 9 - performance.now();
  beat ||= nap > 1 ? setTimeout(() => requestAnimationFrame(run), nap) : requestAnimationFrame(run);
}
// 次に描くコマで f を1回呼ぶ。演出も数字も同じコマにまとめる
export const onFrame = f => { due.add(f); ask(); };
export const offFrame = f => due.delete(f);

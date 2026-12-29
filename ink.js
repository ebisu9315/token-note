// 紙・書いた線・写真を描く。画面、一覧の小さな絵、PDFの書き出しで同じものを使う
import { PAGE_W, PAGE_H, widthOf } from './core.js';

export function paper(c, kind = 'grid') {
  c.fillStyle = '#fff';
  c.fillRect(0, 0, PAGE_W, PAGE_H);
  const cell = PAGE_W / 42; // 5mm
  c.fillStyle = kind === 'dots' ? '#aab4c4' : '#d9dee6';
  if (kind === 'grid') {
    for (let x = cell; x < PAGE_W - 1; x += cell) c.fillRect(x - 0.4, 0, 0.8, PAGE_H);
    for (let y = cell; y < PAGE_H; y += cell) c.fillRect(0, y - 0.4, PAGE_W, 0.8);
  } else if (kind === 'ruled') {
    for (let y = cell * 3; y < PAGE_H - cell; y += cell * 1.4) c.fillRect(0, y - 0.5, PAGE_W, 1); // 7mm
  } else if (kind === 'dots') {
    c.beginPath();
    for (let x = cell; x < PAGE_W - 1; x += cell) for (let y = cell; y < PAGE_H; y += cell) c.rect(x - 0.9, y - 0.9, 1.8, 1.8);
    c.fill();
  }
}

// 点from〜toの区間を、中点をつなぐ曲線で描く
export function drawStroke(c, s, from = 0, to = s.pts.length / 3 - 1) {
  const { pen, color, pts, w: size } = s, last = pts.length / 3 - 1;
  if (pen === 'tape') return tape(c, s);
  c.strokeStyle = c.fillStyle = color;
  c.lineCap = c.lineJoin = 'round';
  if (last === 0) {
    c.beginPath();
    c.arc(pts[0], pts[1], widthOf(pen, pts[2], size) / 2, 0, 7);
    c.fill();
    return;
  }
  let w = 0;
  const use = (nw, x, y) => { // 太さが変わるところでだけ線を切る
    if (nw === w) return;
    if (w) c.stroke();
    c.beginPath();
    c.lineWidth = w = nw;
    c.moveTo(x, y);
  };
  for (let i = from; i <= to; i++) {
    const k = i * 3, a = i ? k - 3 : k, b = i < last ? k + 3 : k;
    const x = pts[k], y = pts[k + 1];
    const x0 = (pts[a] + x) / 2, y0 = (pts[a + 1] + y) / 2, x1 = (pts[b] + x) / 2, y1 = (pts[b + 1] + y) / 2;
    const p0 = (pts[a + 2] + pts[k + 2]) / 2, p1 = (pts[b + 2] + pts[k + 2]) / 2;
    const steps = Math.ceil(Math.abs(widthOf(pen, p1, size) - widthOf(pen, p0, size)) / 0.25);
    if (steps < 2) {
      use(widthOf(pen, p1, size), x0, y0);
      c.quadraticCurveTo(x, y, x1, y1);
      continue;
    }
    let px = x0, py = y0;
    for (let j = 1; j <= steps; j++) { // 太さを少しずつ変えて段差をなくす
      const t = j / steps, u = 1 - t;
      use(widthOf(pen, p0 + (p1 - p0) * t, size), px, py);
      px = u * u * x0 + 2 * u * t * x + t * t * x1;
      py = u * u * y0 + 2 * u * t * y + t * t * y1;
      c.lineTo(px, py);
    }
  }
  if (w) c.stroke();
}

// 答えを隠すテープ。めくると、下が読める薄い枠になる
function tape(c, { color, pts, w: size, open }) {
  if (pts.length < 6) return;
  const w = widthOf('tape', 0, size), l = Math.hypot(pts[3] - pts[0], pts[4] - pts[1]);
  c.save();
  c.translate(pts[0], pts[1]);
  c.rotate(Math.atan2(pts[4] - pts[1], pts[3] - pts[0]));
  c.fillStyle = c.strokeStyle = color;
  if (open) { c.globalAlpha = 0.14; c.fillRect(0, -w / 2, l, w); c.globalAlpha = 1; c.lineWidth = 1; c.setLineDash([5, 4]); c.strokeRect(0.5, -w / 2 + 0.5, l - 1, w - 1); }
  else {
    c.fillRect(0, -w / 2, l, w);
    c.beginPath(); c.rect(0, -w / 2, l, w); c.clip();
    c.beginPath(); for (let x = -w; x < l; x += 12) { c.moveTo(x, w / 2); c.lineTo(x + w, -w / 2); }
    c.lineWidth = 4; c.strokeStyle = '#ffffff40'; c.stroke();
  }
  c.restore();
}

const boxes = new WeakMap(); // 点は書き換えないので、囲む四角は一度だけ計算する
export function box(s) {
  let b = boxes.get(s);
  if (!b) {
    b = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < s.pts.length; i += 3) {
      b[0] = Math.min(b[0], s.pts[i]); b[1] = Math.min(b[1], s.pts[i + 1]);
      b[2] = Math.max(b[2], s.pts[i]); b[3] = Math.max(b[3], s.pts[i + 1]);
    }
    const pad = s.pen === 'photo' ? 0 : widthOf(s.pen, 1, s.w) / 2 + 1;
    b = [b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad];
    boxes.set(s, b);
  }
  return b;
}

// 紙と一緒に描くもの。蛍光ペンは文字を隠さないよう下に敷く
export const isUnder = s => s.pen === 'photo' || s.pen === 'marker';
export function photo(c, s, pics) {
  const [x0, y0, , x1, y1] = s.pts, img = pics.get(s.img);
  if (img) c.drawImage(img, x0, y0, x1 - x0, y1 - y0);
  else { c.fillStyle = '#e6e9ef'; c.fillRect(x0, y0, x1 - x0, y1 - y0); } // 絵が失われていても、場所は分かるように
}
// 紙 → PDF → 写真 → 蛍光ペン。pics = 絵の id と中身、skip = 描かない線
export function under(c, page, pics, skip) {
  paper(c, page.paper);
  c.save();
  c.beginPath(); c.rect(0, 0, PAGE_W, PAGE_H); c.clip();
  const img = pics.get(page.bg);
  if (img) { // 横長の資料は上に寄せ、下を書き込みに使えるようにする
    const k = Math.min(PAGE_W / img.width, PAGE_H / img.height);
    c.drawImage(img, (PAGE_W - img.width * k) / 2, 0, img.width * k, img.height * k);
  }
  for (const s of page.strokes) if (s.pen === 'photo' && !skip?.has(s)) photo(c, s, pics);
  c.globalCompositeOperation = 'multiply';
  for (const s of page.strokes) if (s.pen === 'marker' && !skip?.has(s)) drawStroke(c, s);
  c.restore();
}
export function drawPage(c, page, pics) {
  under(c, page, pics);
  for (const s of page.strokes) if (!isUnder(s)) drawStroke(c, s);
}

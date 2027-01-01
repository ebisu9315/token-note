import test from 'node:test';
import assert from 'node:assert/strict';
import { berth } from './cutin.js';

test('カットインは、どの画面のどこで書いていても、書いている行に重ならない', () => {
  for (const [W, H] of [[1194, 834], [834, 1194], [1366, 1024], [744, 1133], [1133, 744], [375, 812]]) for (const flow of [1, -1]) for (let y = 150; y < H - 20; y += 30) for (let x = 20; x < W; x += W / 5) {
    const x0 = Math.max(0, x - (flow > 0 ? 500 : 150)), x1 = Math.min(W, x + (flow > 0 ? 150 : 500)), pen = [x0, y - 80, x1 - x0, 140], { cy, h } = berth(W, H, flow, { pen, room: [110, H], ink: () => 0 });
    for (const X of [x0, x1]) { const mid = cy - Math.tan(0.085) * flow * (X - W / 2); assert.ok(mid + h * 0.64 <= y - 80 || mid - h * 0.64 >= y + 60, `${W}×${H} ペン${x},${y}: 帯${Math.round(mid - h * 0.64)}〜${Math.round(mid + h * 0.64)}`); }
    const tip = Math.tan(0.085) * W * 0.42; assert.ok(cy - h / 2 - tip > 90 && cy + h / 2 + tip < H + 20 && h >= 80, `${W}×${H} ペン${x},${y}: ${cy} ${h}`); // 名前が道具バーや画面の外に隠れない
  }
});
test('カットインは、空いているほうに出る。数字にも重ねない', () => {
  const at = o => berth(1194, 834, 1, { pen: [200, 360, 650, 140], room: [110, 834], ink: () => 0, ...o }).cy;
  assert.ok(at({ ink: (x, y) => (y < 400 ? 0.4 : 0) }) > 500); assert.ok(at({ ink: (x, y) => (y > 400 ? 0.4 : 0) }) < 360);
  assert.ok(at({ num: [800, 600, 300, 150] }) < 360); assert.ok(at({ num: [800, 150, 300, 150] }) > 500);
});

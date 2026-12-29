import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';

const read = f => readFileSync(new URL(f === './' ? 'index.html' : f, import.meta.url));
const sw = String(read('sw.js')), files = JSON.parse(sw.match(/FILES = (\[.*\])/)[1].replaceAll("'", '"'));

test('端末に保存する一覧に、使うファイルが全部ある', () => {
  const js = readdirSync(new URL('.', import.meta.url)).filter(f => f.endsWith('.js') && !f.endsWith('.test.js') && f !== 'sw.js');
  for (const f of js) assert.ok(files.includes(f), `sw.js の FILES に ${f} を足す`);
  for (const f of files) read(f);
});
test('sw.js の VERSION が、いまのファイルの中身と合っている', () => {
  const h = createHash('sha256');
  for (const f of files) h.update(/\.(js|json)$|^\.\/$/.test(f) ? String(read(f)).replaceAll('\r\n', '\n') : read(f)); // 改行の違いでは変わらない
  assert.equal(sw.match(/VERSION = '(.*)'/)[1], h.digest('hex').slice(0, 10), 'sw.js の VERSION を、この正しい値に直す');
});

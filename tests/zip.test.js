const test = require('node:test');
const assert = require('node:assert');
const { readZip } = require('../tiktokwrapped/js/zip.js');
const { makeZip } = require('./helpers.js');

test('reads stored and deflated entries with Cyrillic names', async () => {
  const buf = makeZip([
    { name: 'TikTok/Лайки/Список лайков.txt', text: 'Дата: 2026-01-01 00:00:00 UTC', method: 8 },
    { name: 'TikTok/a.txt', text: 'plain', method: 0 },
  ]);
  const files = await readZip(buf);
  assert.deepStrictEqual(files.map(f => f.name), ['TikTok/Лайки/Список лайков.txt', 'TikTok/a.txt']);
  assert.strictEqual(await files[0].text(), 'Дата: 2026-01-01 00:00:00 UTC');
  assert.strictEqual(await files[1].text(), 'plain');
});

test('skips directory entries and strips the BOM', async () => {
  const files = await readZip(makeZip([{ name: 'dir/', text: '', method: 0 }, { name: 'dir/b.txt', text: '﻿hi', method: 0 }]));
  assert.strictEqual(files.length, 1);
  assert.strictEqual(await files[0].text(), 'hi');
});

test('rejects a file that is not a zip', async () => {
  await assert.rejects(() => readZip(new TextEncoder().encode('definitely not a zip archive').buffer), /not-zip/);
});

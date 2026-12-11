process.env.TZ = 'UTC';
const test = require('node:test');
const assert = require('node:assert');
const { computeStats, periods } = require('../tiktokwrapped/js/stats.js');
const { parseFiles } = require('../tiktokwrapped/js/parse.js');

const utc = (s) => Date.parse(s.replace(' ', 'T') + 'Z');
const model = (over) => Object.assign(parseFiles([]), over);
// id TikTok: старшие 32 бита — unix-время публикации
const idAt = (s, n = 1) => ((BigInt(utc(s) / 1000) << 32n) + BigInt(n)).toString();
const view = (s, id = idAt('2026-01-01 00:00:00')) => ({ t: utc(s), id });

test('periods lists years with data, newest first, then all time', () => {
  const m = model({ watch: [view('2026-03-01 10:00:00')], comments: [{ t: utc('2021-05-05 00:00:00'), text: 'a', sticker: false }] });
  assert.deepStrictEqual(periods(m), [2026, 2021, 'all']);
});

test('time in feed sums short gaps and splits sessions on long ones', () => {
  const m = model({ watch: [
    view('2026-03-01 10:00:00'), view('2026-03-01 10:00:10'), view('2026-03-01 10:00:20'), view('2026-03-01 10:00:50'),
    view('2026-03-01 15:00:00'), view('2026-03-01 15:00:10'),
  ] });
  const w = computeStats(m, 2026).watch;
  assert.strictEqual(w.count, 6);
  assert.strictEqual(w.sessions, 2);
  assert.strictEqual(w.medianSec, 10);
  // 10+10+30+10 секунд пауз + по одной медианной паузе на последнее видео каждой сессии
  assert.strictEqual(w.seconds, 80);
  assert.deepStrictEqual([w.longestSession.count, w.longestSession.seconds], [4, 60]);
});

test('busiest day, hours, streak and night share', () => {
  const m = model({ watch: [
    view('2026-03-01 23:00:00'), view('2026-03-02 03:00:00'), view('2026-03-02 03:00:05'), view('2026-03-02 03:00:09'),
    view('2026-03-04 12:00:00'),
  ] });
  const w = computeStats(m, 2026).watch;
  assert.deepStrictEqual([w.busiestDay.date, w.busiestDay.count], ['2026-03-02', 3]);
  assert.strictEqual(w.peakHour, 3);
  assert.strictEqual(w.activeDays, 3);
  assert.strictEqual(w.streak.days, 2);
  assert.strictEqual(w.nightShare, 0.6);
  assert.strictEqual(w.nights, 1);
});

test('rewatched and oldest videos come from ids', () => {
  const old = idAt('2019-02-01 00:00:00'), fresh = idAt('2026-02-28 00:00:00');
  const m = model({ watch: [view('2026-03-01 10:00:00', fresh), view('2026-03-01 10:00:05', fresh), view('2026-03-01 10:00:09', old)] });
  const w = computeStats(m, 2026).watch;
  assert.deepStrictEqual(w.topRewatch, { id: fresh, times: 2 });
  assert.strictEqual(w.unique, 2);
  assert.strictEqual(w.oldest.id, old);
  assert.strictEqual(new Date(w.oldest.created).getUTCFullYear(), 2019);
  assert.ok(w.freshShare > 0.6 && w.freshShare < 0.7);
});

test('a period only counts its own year', () => {
  const m = model({ likes: [{ t: utc('2025-12-31 23:00:00'), id: '1' }, { t: utc('2026-01-01 01:00:00'), id: '2' }] });
  assert.strictEqual(computeStats(m, 2025).likes.count, 1);
  assert.strictEqual(computeStats(m, 'all').likes.count, 2);
  assert.strictEqual(computeStats(m, 2026).watch, null);
});

test('like rate only uses likes inside the watch-history window', () => {
  const m = model({
    watch: Array.from({ length: 10 }, (_, i) => view(`2026-06-1${i} 10:00:00`)),
    likes: [{ t: utc('2026-01-01 00:00:00'), id: '1' }, { t: utc('2026-06-12 00:00:00'), id: '2' }, { t: utc('2026-06-15 00:00:00'), id: '3' }],
  });
  const l = computeStats(m, 2026).likes;
  assert.strictEqual(l.count, 3);
  assert.strictEqual(l.videosPerLike, 5);
});

test('comments: emoji, laughter, longest and first', () => {
  const c = (s, text) => ({ t: utc(s), text, sticker: false });
  const m = model({ comments: [c('2026-01-01 00:00:00', 'ахахаха 😂😂'), c('2026-01-02 00:00:00', 'очень длинный комментарий про котиков и котиков 👨‍👩‍👧'), c('2026-01-03 00:00:00', 'ок 😂')] });
  const s = computeStats(m, 2026).comments;
  assert.strictEqual(s.count, 3);
  assert.deepStrictEqual(s.topEmoji[0], { e: '😂', n: 3 });
  assert.ok(s.topEmoji.some((x) => x.e === '👨‍👩‍👧'));
  assert.strictEqual(s.laughs, 1);
  assert.match(s.longest.text, /длинный/);
  assert.strictEqual(s.first.text, 'ахахаха 😂😂');
  assert.strictEqual(s.topWords[0].w, 'котиков');
});

test('direct messages: totals, videos and top chat', () => {
  const d = (s, chat, mine, text) => ({ t: utc(s), chat, mine, from: mine ? 'me' : chat, text });
  const link = 'https://www.tiktokv.com/share/video/7000000000000000001/';
  const m = model({ dms: [
    d('2026-01-01 10:00:00', 'ann', true, link), d('2026-01-02 10:00:00', 'ann', false, 'ха'),
    d('2026-01-03 10:00:00', 'ann', false, link), d('2026-01-09 10:00:00', 'bob', true, 'yo'),
  ] });
  const s = computeStats(m, 2026).dms;
  assert.deepStrictEqual([s.total, s.sent, s.received, s.chats, s.videosSent, s.videosReceived], [4, 2, 2, 2, 1, 1]);
  assert.deepStrictEqual([s.top[0].name, s.top[0].total, s.top[0].sent, s.top[0].received], ['ann', 3, 1, 2]);
  assert.deepStrictEqual([s.longestStreak.name, s.longestStreak.days], ['ann', 3]);
});

test('viewer type reflects the dominant habit', () => {
  const night = model({ watch: Array.from({ length: 200 }, (_, i) => ({ t: utc('2026-03-01 02:00:00') + i * 9000, id: idAt('2026-01-01 00:00:00', i) })) });
  assert.strictEqual(computeStats(night, 2026).type.main.key, 'owl');
});

test('an empty model produces no sections and does not throw', () => {
  const s = computeStats(model({}), 'all');
  assert.deepStrictEqual([s.watch, s.likes.count, s.comments, s.dms], [null, 0, null, null]);
  assert.ok(s.type.main.key);
});

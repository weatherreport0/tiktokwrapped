const test = require('node:test');
const assert = require('node:assert');
const { parseFiles } = require('../tiktokwrapped/js/parse.js');

const f = (name, text) => ({ name, text });
const utc = (s) => Date.parse(s.replace(' ', 'T') + 'Z');

test('Russian TXT: watch history is read and sorted by time', () => {
  const m = parseFiles([f('TikTok/Ваша активность/История просмотра.txt',
    'Дата: 2026-07-05 15:51:14 UTC\nСсылка: https://www.tiktokv.com/share/video/7000000000000000002/\n\n' +
    'Дата: 2026-06-11 19:02:19 UTC\nСсылка: https://www.tiktokv.com/share/video/7000000000000000001/\n\n')]);
  assert.deepStrictEqual(m.watch, [
    { t: utc('2026-06-11 19:02:19'), id: '7000000000000000001' },
    { t: utc('2026-07-05 15:51:14'), id: '7000000000000000002' },
  ]);
});

test('watch history and live watch history are not confused', () => {
  const m = parseFiles([
    f('Трансляции в TikTok/История просмотра трансляций.txt',
      'Дата и время: 2026-02-16 15:43:50\nСсылка: \nВаши комментарии в этом эфире:\n[2026-02-16 15:43:54] привет\n[2026-02-16 15:44:54] пока\n\nВаши вопросы в этом эфире:\nН/Д\n'),
  ]);
  assert.strictEqual(m.watch.length, 0);
  assert.deepStrictEqual(m.lives, [{ t: utc('2026-02-16 15:43:50'), comments: 2 }]);
});

test('comments keep multi-line text, even lines that look like keys', () => {
  const m = parseFiles([f('Комментарии/Комментарии.txt',
    'Дата: 2026-12-08 20:23:48 UTC\nКомментарий: первая строка\nя: вторая строка\n\nтретья\nСтикер: N/A\nСсылка на исходную публикацию: https://x\n\n' +
    'Дата: 2026-12-06 23:12:41 UTC\nСтикер: https://sticker\nСсылка на исходную публикацию: https://y\n')]);
  assert.strictEqual(m.comments.length, 2);
  assert.strictEqual(m.comments[1].text, 'первая строка\nя: вторая строка\n\nтретья');
  assert.strictEqual(m.comments[1].sticker, false);
  assert.strictEqual(m.comments[0].text, '');
  assert.strictEqual(m.comments[0].sticker, true);
});

test('direct messages: chats, authorship and continuation lines', () => {
  const m = parseFiles([
    f('Профиль и настройки/Данные профиля.txt', 'Имя пользователя: me.user\nНикнейм: Me\nНомер телефона: +79991112233\nАдрес электронной почты: a@b.c\nКоличество подписчиков: 12\nКоличество подписок: 34\nПолучено лайков: 56\n'),
    f('Личные сообщения/Личные сообщения.txt',
      '>>> Chat History with .friend::\n\n2026-12-08 13:00:00 UTC me.user: привет\nвторая строка\n2026-12-07 13:00:00 UTC .friend: https://www.tiktokv.com/share/video/7000000000000000001/\n\n>>> Chat History with other::\n\n2026-01-01 00:00:00 UTC other: йо: как дела\n'),
  ]);
  assert.strictEqual(m.dms.length, 3);
  assert.deepStrictEqual(m.dms.map(d => [d.chat, d.mine, d.text]), [
    ['other', false, 'йо: как дела'],
    ['.friend', false, 'https://www.tiktokv.com/share/video/7000000000000000001/'],
    ['.friend', true, 'привет\nвторая строка'],
  ]);
});

test('profile never carries phone number or email', () => {
  const m = parseFiles([f('Профиль и настройки/Данные профиля.txt',
    'Имя пользователя: me.user\nНикнейм: Me\nНомер телефона: +79991112233\nАдрес электронной почты: a@b.c\nКоличество подписчиков: 12\n')]);
  assert.strictEqual(m.profile.username, 'me.user');
  assert.strictEqual(m.profile.followers, 12);
  assert.doesNotMatch(JSON.stringify(m), /79991112233|a@b\.c/);
});

test('logins keep device and network but drop the IP address', () => {
  const m = parseFiles([f('Ваша активность/История входов.txt',
    'Дата: 2025-09-22 00:17:36 UTC\nIP-адрес: 10.1.2.3\nМодель устройства: iPhone12,1\nСистема устройства: iOS 18.5\nТип сети: Wi-Fi\nОператор: X\n')]);
  assert.deepStrictEqual(m.logins, [{ t: utc('2025-09-22 00:17:36'), device: 'iPhone12,1', net: 'Wi-Fi' }]);
  assert.doesNotMatch(JSON.stringify(m), /10\.1\.2\.3/);
});

test('likes, favorites, reposts, shares, searches, follows, posts and collections', () => {
  const v = (n) => `https://www.tiktokv.com/share/video/700000000000000000${n}/`;
  const m = parseFiles([
    f('Лайки и Избранное/Список лайков.txt', `Дата: 2026-01-01 00:00:00 UTC\nСсылка: ${v(1)}\n`),
    f('Лайки и Избранное/Избранные видео.txt', `Дата: 2026-01-02 00:00:00 UTC\nСсылка: ${v(2)}\n`),
    f('Ваша активность/Репосты.txt', `Время создания: 2026-01-03 00:00:00 UTC\nСсылка: ${v(3)}\n`),
    f('Ваша активность/История репостов.txt', `Дата: 2026-01-04 00:00:00 UTC\nПересланный контент: share_video\nСсылка: ${v(4)}\nМетод: chat_head\n`),
    f('Ваша активность/Поисковые запросы.txt', 'Дата: 2026-01-05 00:00:00 UTC\nПоисковый запрос: коты танцуют\n'),
    f('Профиль и настройки/Подписки.txt', 'Дата: 2026-01-06 00:00:00 UTC\nИмя пользователя: a\n'),
    f('Профиль и настройки/Подписчик.txt', 'Дата: 2026-01-07 00:00:00 UTC\nИмя пользователя: b\n'),
    f('Публикации/Публикации.txt', 'Дата: 2026-01-08 00:00:00 UTC\nСсылка: https://v\nЛайки: 41\nЗвук: песня - автор\n'),
    f('Лайки и Избранное/Избранные коллекции.txt', 'Дана: 2026-01-09 00:00:00 UTC\nНазвание: рецепты\n'),
  ]);
  assert.strictEqual(m.likes[0].id, '7000000000000000001');
  assert.strictEqual(m.favorites[0].id, '7000000000000000002');
  assert.strictEqual(m.reposts[0].id, '7000000000000000003');
  assert.deepStrictEqual([m.shares[0].id, m.shares[0].method], ['7000000000000000004', 'chat_head']);
  assert.strictEqual(m.searches[0].q, 'коты танцуют');
  assert.strictEqual(m.following[0].name, 'a');
  assert.strictEqual(m.followers[0].name, 'b');
  assert.deepStrictEqual([m.posts[0].likes, m.posts[0].sound], [41, 'песня - автор']);
  assert.strictEqual(m.collections[0].name, 'рецепты');
});

test('English TXT export is recognised', () => {
  const m = parseFiles([
    f('TikTok/Your Activity/Watch History.txt', 'Date: 2026-01-01 10:00:00 UTC\nLink: https://www.tiktokv.com/share/video/7000000000000000001/\n'),
    f('TikTok/Likes and Favorites/Like List.txt', 'Date: 2026-01-01 10:00:00 UTC\nLink: https://www.tiktokv.com/share/video/7000000000000000001/\n'),
    f('TikTok/Comment/Comments.txt', 'Date: 2026-01-01 10:00:00 UTC\nComment: nice\nSticker: N/A\n'),
  ]);
  assert.deepStrictEqual([m.watch.length, m.likes.length, m.comments[0].text], [1, 1, 'nice']);
});

test('JSON export is recognised', () => {
  const link = 'https://www.tiktokv.com/share/video/7000000000000000001/';
  const json = {
    'Profile': { 'Profile Information': { ProfileMap: { userName: 'me', telephoneNumber: '+79991112233', followerCount: 3 } } },
    'Your Activity': {
      'Watch History': { VideoList: [{ Date: '2026-01-01 10:00:00', Link: link }] },
      'Searches': { SearchList: [{ Date: '2026-01-01 10:00:00', SearchTerm: 'cats' }] },
      'Login History': { LoginHistoryList: [{ Date: '2026-01-01 10:00:00 UTC', IP: '10.1.2.3', DeviceModel: 'iPhone12,1', NetworkType: 'Wi-Fi' }] },
    },
    'Likes and Favorites': {
      'Like List': { ItemFavoriteList: [{ date: '2026-01-01 10:00:00', link }] },
      'Favorite Videos': { FavoriteVideoList: [{ Date: '2026-01-01 10:00:00', Link: link }] },
    },
    'Comment': { 'Comments': { CommentsList: [{ date: '2026-01-01 10:00:00', comment: 'hey' }] } },
    'Direct Message': { 'Direct Messages': { ChatHistory: { 'Chat History with bob:': [{ Date: '2026-01-01 10:00:00', From: 'me', Content: 'yo' }] } } },
    'Post': { 'Posts': { VideoList: [{ Date: '2026-01-01 10:00:00', Link: 'x', Likes: '7' }] } },
  };
  const m = parseFiles([f('user_data_tiktok.json', JSON.stringify(json))]);
  assert.strictEqual(m.profile.username, 'me');
  assert.deepStrictEqual([m.watch.length, m.likes.length, m.favorites.length, m.searches[0].q, m.comments[0].text, m.posts[0].likes], [1, 1, 1, 'cats', 'hey', 7]);
  assert.deepStrictEqual([m.dms[0].chat, m.dms[0].mine], ['bob', true]);
  assert.doesNotMatch(JSON.stringify(m), /10\.1\.2\.3|79991112233/);
});

test('unrelated files yield an empty model flagged as unrecognised', () => {
  const m = parseFiles([f('photos/readme.txt', 'hello')]);
  assert.strictEqual(m.recognised, 0);
});

test('messages from a chat whose account has no name are kept', () => {
  const m = parseFiles([f('Личные сообщения/Личные сообщения.txt', '>>> Chat History with ::\n\n2026-01-01 00:00:00 UTC me: hi\n')]);
  assert.deepStrictEqual(m.dms.map((d) => [d.chat, d.text]), [['Удалённый аккаунт', 'hi']]);
});

test('Cyrillic and mashed laughter are the same thing', () => {
  const { isLaugh } = require('../tiktokwrapped/js/stats.js');
  for (const t of ['ахах', 'АХАХАХ', 'ну хаха', 'пхпх ок', 'ахахвахах', 'лол', 'haha', 'хихи']) assert.ok(isLaugh(t), t);
  for (const t of ['ах как жаль', 'хата', 'привет', 'пах', 'хоккей']) assert.ok(!isLaugh(t), t);
});

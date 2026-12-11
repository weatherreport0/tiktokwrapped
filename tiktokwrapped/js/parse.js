/* Разбор экспорта TikTok (TXT на русском/английском и JSON) в одну общую модель.
   Телефон, почта, IP и рекламные идентификаторы сюда не попадают вовсе. */
(function (root) {
  'use strict';

  // Имя файла без расширения -> тип. Только точное совпадение.
  const FILES = {
    watch: ['история просмотра', 'watch history', 'browsing history', 'video browsing history', 'історія перегляду'],
    likes: ['список лайков', 'like list', 'likes'],
    favorites: ['избранные видео', 'favorite videos'],
    collections: ['избранные коллекции', 'favorite collection', 'favorite collections'],
    reposts: ['репосты', 'reposts', 'repost'],
    shares: ['история репостов', 'share history'],
    searches: ['поисковые запросы', 'searches', 'search history'],
    comments: ['комментарии', 'comments', 'comment'],
    dms: ['личные сообщения', 'direct messages', 'direct message', 'chat history'],
    following: ['подписки', 'following', 'following list'],
    followers: ['подписчик', 'follower', 'followers', 'follower list', 'fans list'],
    profile: ['данные профиля', 'profile info', 'profile information'],
    posts: ['публикации', 'posts', 'videos'],
    lives: ['история просмотра трансляций', 'watch live history', 'live watch history'],
    logins: ['история входов', 'login history'],
  };

  const DATE = ['Дата и время', 'Время создания', 'Дата', 'Дана', 'Date and time', 'Create time', 'Time', 'Date'];
  const LINK = ['Ссылка', 'Link'];
  const NAME = ['Имя пользователя', 'Username', 'User ?name'];
  const FIELDS = {
    watch: { link: LINK }, likes: { link: LINK }, favorites: { link: LINK }, reposts: { link: LINK },
    shares: { link: LINK, method: ['Метод', 'Method'], content: ['Пересланный контент', 'Shared Content'] },
    searches: { q: ['Поисковый запрос', 'Search ?Term'] },
    comments: {
      text: ['Комментарий', 'Comment'], photo: ['Фото', 'Photo'], sticker: ['Стикер', 'Sticker'],
      url: ['Ссылка на исходную публикацию', 'Url', 'Link to original post'],
    },
    following: { name: NAME }, followers: { name: NAME },
    collections: { name: ['Название', 'Name', 'Title'] },
    posts: { likes: ['Лайки', 'Like\\(s\\)', 'Likes'], sound: ['Звук', 'Sound'], link: LINK },
    logins: { device: ['Модель устройства', 'Device Model'], net: ['Тип сети', 'Network Type'] },
  };
  // Ключи, которые есть в записях, но нам не нужны: они закрывают предыдущее поле.
  const IGNORE = {
    logins: ['IP-адрес', 'IP', 'Система устройства', 'Device System', 'Оператор', 'Carrier'],
    posts: ['Обложка', 'Cover', 'Кто может просматривать', 'Who can view', 'Разрешить [^:]+', 'Allow [^:]+',
      'Название', 'Title', 'Количество коллекций', 'Добавить свой текст', 'Add yours[^:]*'],
  };

  function parseTime(s) {
    const m = /^\s*(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d):(\d\d)/.exec(s || '');
    return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : NaN;
  }

  const videoId = (link) => (/\/(?:video|photo)\/(\d{8,})/.exec(link || '') || [])[1] || null;

  const lines = (text) => text.replace(/^\ufeff/, '').split(/\r\n|\r|\n/);

  /** Записи начинаются со строки даты; всё нераспознанное считается продолжением поля. */
  function records(text, fields, ignore) {
    const keys = Object.entries(fields).map(([k, a]) => [k, a]);
    keys.push(['_skip', ignore || []]);
    const res = keys.filter(([, a]) => a.length).map(([k, a]) => [k, new RegExp('^(?:' + a.join('|') + '):[ \\t]?(.*)$', 'i')]);
    const dateRe = new RegExp('^(?:' + DATE.join('|') + '):[ \\t]?(\\d{4}-\\d\\d-\\d\\d.*)$', 'i');
    const out = [];
    let rec = null, field = null;
    for (const line of lines(text)) {
      const d = dateRe.exec(line);
      if (d) { rec = { t: parseTime(d[1]) }; out.push(rec); field = null; continue; }
      if (!rec) continue;
      let hit = false;
      for (const [k, re] of res) {
        const m = re.exec(line);
        if (m) { field = k; rec[k] = m[1]; hit = true; break; }
      }
      if (!hit && field) rec[field] += '\n' + line;
    }
    for (const r of out) for (const k in r) if (typeof r[k] === 'string') r[k] = r[k].trim();
    return out;
  }

  const blank = (v) => !v || /^(n\/a|н\/д)$/i.test(v);
  const clean = (v) => (blank(v) ? '' : v);
  const chatName = (h) => h.replace(/^\s*Chat History with\s*/i, '').replace(/\s*:+\s*$/, '').trim() || 'Удалённый аккаунт';

  function dmsFromText(text) {
    const out = [];
    let chat = null, msg = null;
    for (const line of lines(text)) {
      const head = /^>>>\s*(.+)$/.exec(line);
      if (head) { chat = chatName(head[1]); msg = null; continue; }
      const m = /^(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d)(?: UTC)? (.*?): (.*)$/.exec(line);
      if (m && chat) { msg = { chat, t: parseTime(m[1]), from: m[2], text: m[3] }; out.push(msg); continue; }
      if (msg && line.trim()) msg.text += '\n' + line;
    }
    return out;
  }

  function livesFromText(text) {
    const out = [];
    let rec = null;
    for (const line of lines(text)) {
      const d = /^(?:Дата и время|Дата|Date and time|Date|Watch ?Time):\s*(\d{4}-\d\d-\d\d .*)$/i.exec(line);
      if (d) { rec = { t: parseTime(d[1]), comments: 0 }; out.push(rec); }
      else if (rec && /^\[\d{4}-\d\d-\d\d /.test(line)) rec.comments++;
    }
    return out;
  }

  function profileFromText(text) {
    const get = (...keys) => {
      for (const k of keys) {
        const m = new RegExp('^(?:' + k + '):[ \\t]?(.*)$', 'im').exec(text);
        if (m) return clean(m[1].trim());
      }
      return '';
    };
    return profile(get('Имя пользователя', 'User ?name'), get('Никнейм', 'Nickname', 'Display Name'),
      get('Количество подписчиков', 'Follower Count', 'Followers'), get('Количество подписок', 'Following Count', 'Following'),
      get('Получено лайков', 'Likes Received'));
  }

  function profile(username, nickname, followers, following, likesReceived) {
    const num = (v) => (/^\d+$/.test(String(v)) ? Number(v) : null);
    return { username: username || '', nickname: nickname || '', followers: num(followers), following: num(following), likesReceived: num(likesReceived) };
  }

  /* ---------- общий приёмник записей ---------- */

  function emptyModel() {
    return {
      profile: profile(), watch: [], likes: [], favorites: [], reposts: [], shares: [], searches: [], comments: [],
      collections: [], dms: [], following: [], followers: [], posts: [], lives: [], logins: [], recognised: 0,
    };
  }

  function add(model, type, r) {
    if (!Number.isFinite(r.t)) return;
    const id = videoId(r.link);
    switch (type) {
      case 'watch': case 'likes': case 'favorites': case 'reposts': model[type].push({ t: r.t, id }); break;
      case 'shares': model.shares.push({ t: r.t, id, method: r.method || '' }); break;
      case 'searches': if (r.q) model.searches.push({ t: r.t, q: r.q }); break;
      case 'comments': model.comments.push({ t: r.t, text: clean(r.text), sticker: !blank(r.sticker) || !blank(r.photo) }); break;
      case 'following': case 'followers': case 'collections': model[type].push({ t: r.t, name: r.name || '' }); break;
      case 'posts': model.posts.push({ t: r.t, likes: Number(r.likes) || 0, sound: clean(r.sound) }); break;
      case 'logins': model.logins.push({ t: r.t, device: r.device || '', net: r.net || '' }); break;
    }
  }

  /* ---------- JSON ---------- */

  const pick = (o, ...names) => {
    const lower = {};
    for (const k in o) lower[k.toLowerCase().replace(/[\s_]/g, '')] = o[k];
    for (const n of names) if (lower[n] !== undefined) return lower[n];
    return undefined;
  };

  const jsonRecord = (o) => ({
    t: parseTime(pick(o, 'date', 'time', 'createtime', 'watchtime')),
    link: pick(o, 'link', 'url', 'videolink'),
    method: pick(o, 'method'),
    q: pick(o, 'searchterm', 'keyword'),
    text: pick(o, 'comment'),
    sticker: pick(o, 'sticker'),
    photo: pick(o, 'photo'),
    name: pick(o, 'username', 'name', 'favoritecollection', 'title'),
    likes: pick(o, 'likes', 'like(s)'),
    sound: pick(o, 'sound'),
    device: pick(o, 'devicemodel'),
    net: pick(o, 'networktype'),
  });

  // Тип по имени массива и по пути к нему.
  function jsonType(key, path, items) {
    const k = key.toLowerCase(), p = path.toLowerCase();
    if (k === 'itemfavoritelist') return 'likes';
    if (k === 'favoritevideolist') return 'favorites';
    if (k === 'favoritecollectionlist') return 'collections';
    if (k === 'searchlist') return 'searches';
    if (k === 'sharehistorylist') return 'shares';
    if (k === 'repostlist') return 'reposts';
    if (k === 'fanslist') return 'followers';
    if (k === 'following') return 'following';
    if (k === 'loginhistorylist') return 'logins';
    if (k === 'commentslist') return 'comments';
    if (k === 'videolist') {
      if (/watch|browsing/.test(p)) return 'watch';
      if (/repost/.test(p)) return 'reposts';
      if (items[0] && pick(items[0], 'likes', 'like(s)', 'whocanview') !== undefined) return 'posts';
      return /post|video/.test(p) ? 'posts' : null;
    }
    return null;
  }

  function walk(model, node, path, key) {
    if (Array.isArray(node)) {
      const type = jsonType(key, path, node);
      if (type) { model.recognised++; for (const item of node) add(model, type, jsonRecord(item)); }
      return;
    }
    if (!node || typeof node !== 'object') return;
    const k = key.toLowerCase();
    if (k === 'chathistory') {
      model.recognised++;
      for (const [head, msgs] of Object.entries(node)) {
        if (!Array.isArray(msgs)) continue;
        for (const m of msgs) {
          const t = parseTime(pick(m, 'date'));
          if (Number.isFinite(t)) model.dms.push({ chat: chatName(head), t, from: String(pick(m, 'from') || ''), text: String(pick(m, 'content') || '') });
        }
      }
      return;
    }
    if (k === 'profilemap') {
      model.recognised++;
      model.profile = profile(pick(node, 'username'), pick(node, 'displayname', 'nickname'),
        pick(node, 'followercount'), pick(node, 'followingcount'), pick(node, 'likesreceived'));
      return;
    }
    if (k === 'watchlivemap') {
      model.recognised++;
      for (const v of Object.values(node)) {
        const t = parseTime(pick(v, 'watchtime', 'date'));
        const c = pick(v, 'comments');
        if (Number.isFinite(t)) model.lives.push({ t, comments: Array.isArray(c) ? c.length : 0 });
      }
      return;
    }
    for (const [name, child] of Object.entries(node)) walk(model, child, path + '/' + name, name);
  }

  /* ---------- вход ---------- */

  /** @param {{name:string,text:string}[]} files */
  function parseFiles(files) {
    const model = emptyModel();
    for (const file of files) {
      const base = file.name.split(/[\\/]/).pop();
      if (/\.json$/i.test(base)) {
        let data;
        try { data = JSON.parse(file.text.replace(/^\ufeff/, '')); } catch (e) { continue; }
        walk(model, data, '', '');
        continue;
      }
      if (!/\.txt$/i.test(base)) continue;
      const stem = base.slice(0, -4).toLowerCase().normalize('NFC').trim();
      const type = Object.keys(FILES).find((t) => FILES[t].includes(stem));
      if (!type) continue;
      model.recognised++;
      if (type === 'dms') { for (const m of dmsFromText(file.text)) model.dms.push(m); }
      else if (type === 'lives') { for (const l of livesFromText(file.text)) model.lives.push(l); }
      else if (type === 'profile') model.profile = profileFromText(file.text);
      else for (const r of records(file.text, FIELDS[type], IGNORE[type])) add(model, type, r);
    }
    finish(model);
    return model;
  }

  function finish(model) {
    for (const k in model) if (Array.isArray(model[k])) model[k].sort((a, b) => a.t - b.t);
    let me = model.profile.username;
    if (!me || !model.dms.some((m) => m.from === me)) {
      // без профиля «я» — тот, кто пишет в наибольшем числе чатов
      const seen = new Map();
      for (const m of model.dms) (seen.get(m.from) || seen.set(m.from, new Set()).get(m.from)).add(m.chat);
      const best = [...seen].sort((a, b) => b[1].size - a[1].size)[0];
      if (best && (!me || best[1].size > 1)) me = best[0];
    }
    for (const m of model.dms) m.mine = m.from === me;
  }

  const api = { parseFiles };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.Zalip = root.Zalip || {}).parse = api;
})(typeof window !== 'undefined' ? window : globalThis);

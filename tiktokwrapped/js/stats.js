/* Вся статистика: чистые функции над моделью из parse.js. Время — в часовом поясе браузера. */
(function (root) {
  'use strict';

  const SESSION_GAP = 5 * 60; // секунд без новых видео — сессия закончилась
  const DAY = 864e5;
  const COLLECTIONS = ['watch', 'likes', 'favorites', 'reposts', 'shares', 'searches', 'comments', 'collections', 'dms', 'following', 'followers', 'posts', 'lives', 'logins'];

  const STOP = new Set(('это что как так все всё она они оно его её ему мне меня тебя тебе нас вас вам нам для чем уже еще ещё или даже если только очень просто тут там где когда потом был была было были есть быть будет будут надо нужно вот этот эта эти тот того этого том при под над без про кто чего чтобы почему зачем какой какая какие такой такая такие себя свой своя свои мой моя мои твой твоя твои наш ваш них ним ней нет бы же ли вообще блин типа щас сейчас можно нельзя тоже также из-за между после перед через около один одна одно два три раз кстати лучше the and for you that this with are was not have but they her his она́ как-то то-то кто-то что-то ничего никто всегда никогда http https www com').split(' '));
    const VIDEO_LINK = /tiktokv?\.com\//i;

  function laughWord(w) {
    if (/^(?:лол|кек|ору|ржу|ржака|lol|lmao)$/.test(w)) return true;
    if (/^(?:хи){2,}х?$/.test(w) || /^a?(?:ha){2,}h?$/.test(w)) return true;
    if (/^(?:ах|ха|пх){2,}[ахп]*$/.test(w)) return true;
    // «ахахвахах» и прочий смех по клавиатуре
    return w.length >= 5 && /ха|ах/.test(w) && w.replace(/[^ахпв]/g, '').length / w.length > 0.85;
  }
  const isLaugh = (text) => (text.toLowerCase().match(/[a-zа-яё]+/g) || []).some(laughWord);

  const pad = (n) => String(n).padStart(2, '0');
  const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const dayNum = (key) => Math.round(Date.parse(key + 'T00:00:00Z') / DAY);
  const yearOf = (t) => new Date(t).getFullYear();
  const share = (a, b) => (b ? a / b : 0);

  function top(map, n) {
    return [...map].sort((a, b) => b[1] - a[1]).slice(0, n);
  }
  const bump = (map, k, v = 1) => map.set(k, (map.get(k) || 0) + v);

  function created(id) {
    if (!id || id.length < 18) return null;
    const ms = Number(BigInt(id) >> 32n) * 1000;
    return ms > Date.UTC(2016, 0, 1) && ms < Date.UTC(2040, 0, 1) ? ms : null;
  }

  function streak(keys) {
    const days = [...keys].sort();
    let best = { days: 0, from: null, to: null }, start = 0;
    for (let i = 0; i < days.length; i++) {
      if (i && dayNum(days[i]) - dayNum(days[i - 1]) !== 1) start = i;
      if (i - start + 1 > best.days) best = { days: i - start + 1, from: days[start], to: days[i] };
    }
    return best;
  }

  const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('ru', { granularity: 'grapheme' }) : null;
  const PICTO = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;

  function emoji(texts, n) {
    const map = new Map();
    for (const text of texts) {
      if (!PICTO.test(text)) continue;
      const parts = segmenter ? Array.from(segmenter.segment(text), (s) => s.segment) : Array.from(text);
      for (const g of parts) if (PICTO.test(g) && !/^[©®™]/.test(g)) bump(map, g);
    }
    return top(map, n).map(([e, c]) => ({ e, n: c }));
  }

  function words(texts, n) {
    const map = new Map();
    for (const text of texts) {
      const plain = text.replace(/https?:\/\/\S+/g, ' ').replace(/\[[a-z]+\]/gi, ' ').toLowerCase();
      for (const w of plain.match(/[a-zа-яёіїєґ]{3,}/g) || []) if (!STOP.has(w) && !laughWord(w)) bump(map, w);
    }
    return top(map, n).map(([w, c]) => ({ w, n: c }));
  }

  const hours = (items) => {
    const h = new Array(24).fill(0);
    for (const x of items) h[new Date(x.t).getHours()]++;
    return h;
  };
  const peak = (arr) => arr.indexOf(Math.max(...arr));

  function months(items) {
    const map = new Map();
    for (const x of items) bump(map, dayKey(x.t).slice(0, 7));
    return [...map].sort().map(([key, count]) => ({ key, count }));
  }

  function median(sorted) {
    if (!sorted.length) return 0;
    const mid = sorted.length >> 1;
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  }

  function watchStats(list) {
    if (!list.length) return null;
    const gaps = [];
    for (let i = 1; i < list.length; i++) {
      const g = (list[i].t - list[i - 1].t) / 1000;
      if (g <= SESSION_GAP) gaps.push(g);
    }
    const sortedGaps = [...gaps].sort((a, b) => a - b);
    const medianSec = median(sortedGaps);

    const sessions = [];
    let s = null;
    const byDay = new Map(), seen = new Map();
    const byWeekday = new Array(7).fill(0), heat = Array.from({ length: 7 }, () => new Array(24).fill(0));
    const nights = new Set(), ages = [];
    let night = 0, fresh = 0, oldest = null;

    for (let i = 0; i < list.length; i++) {
      const v = list[i];
      const gap = i ? (v.t - list[i - 1].t) / 1000 : Infinity;
      if (gap > SESSION_GAP) { s = { start: v.t, end: v.t, count: 0, seconds: 0 }; sessions.push(s); }
      else s.seconds += gap;
      s.count++;
      s.end = v.t;

      const d = new Date(v.t), key = dayKey(v.t), wd = (d.getDay() + 6) % 7, hr = d.getHours();
      let day = byDay.get(key);
      if (!day) byDay.set(key, (day = { date: key, count: 0, seconds: 0 }));
      day.count++;
      day.seconds += gap <= SESSION_GAP ? gap : medianSec;
      byWeekday[wd]++;
      heat[wd][hr]++;
      if (hr < 6) night++;
      if (hr >= 2 && hr < 6) nights.add(key);
      if (v.id) {
        bump(seen, v.id);
        const born = created(v.id);
        if (born && born <= v.t) {
          const age = (v.t - born) / DAY;
          ages.push(age);
          if (age < 7) fresh++;
          if (!oldest || born < oldest.created) oldest = { id: v.id, created: born, watched: v.t };
        }
      }
    }
    // последнее видео сессии тоже смотрели — добавляем медианную паузу
    for (const x of sessions) x.seconds += medianSec;

    const seconds = Math.round(gaps.reduce((a, b) => a + b, 0) + medianSec * sessions.length);
    const longest = sessions.reduce((a, b) => (b.seconds > a.seconds ? b : a));
    const days = [...byDay.values()];
    const byHour = heat.reduce((acc, row) => acc.map((v, h) => v + row[h]), new Array(24).fill(0));
    const rewatched = top(seen, 1)[0];
    ages.sort((a, b) => a - b);
    const from = list[0].t, to = list[list.length - 1].t;
    const spanDays = dayNum(dayKey(to)) - dayNum(dayKey(from)) + 1;

    return {
      from, to, spanDays,
      count: list.length,
      unique: seen.size,
      seconds,
      activeDays: days.length,
      perDay: list.length / days.length,
      secondsPerDay: seconds / days.length,
      sessions: sessions.length,
      longestSession: { start: longest.start, end: longest.end, count: longest.count, seconds: Math.round(longest.seconds) },
      medianSec,
      fastShare: share(gaps.filter((g) => g < 3).length, gaps.length),
      longShare: share(gaps.filter((g) => g >= 30).length, gaps.length),
      byHour,
      byWeekday,
      heat,
      byMonth: months(list),
      byDay: days.sort((a, b) => (a.date < b.date ? -1 : 1)),
      busiestDay: days.reduce((a, b) => (b.count > a.count ? b : a)),
      peakHour: peak(byHour),
      streak: streak(byDay.keys()),
      nightShare: share(night, list.length),
      nights: nights.size,
      topRewatch: rewatched && rewatched[1] > 1 ? { id: rewatched[0], times: rewatched[1] } : null,
      oldest,
      medianAgeDays: median(ages),
      freshShare: share(fresh, ages.length),
      km: (list.length * 0.15) / 1000, // один свайп ≈ высота экрана, 15 см
      first: list[0],
    };
  }

  function commentStats(list) {
    if (!list.length) return null;
    const texts = list.map((c) => c.text).filter(Boolean);
    const longest = list.reduce((a, b) => (b.text.length > a.text.length ? b : a));
    const byHour = hours(list);
    const chars = texts.reduce((n, t) => n + t.length, 0);
    return {
      count: list.length,
      chars,
      avgLen: Math.round(share(chars, texts.length)),
      longest,
      first: list.find((c) => c.text) || list[0],
      topEmoji: emoji(texts, 8),
      topWords: words(texts, 14),
      laughs: texts.filter(isLaugh).length,
      stickers: list.filter((c) => c.sticker).length,
      byHour,
      peakHour: peak(byHour),
      byMonth: months(list),
    };
  }

  function dmStats(list) {
    if (!list.length) return null;
    const chats = new Map(), byDay = new Map();
    let sent = 0, videosSent = 0, videosReceived = 0;
    for (const m of list) {
      let c = chats.get(m.chat);
      if (!c) chats.set(m.chat, (c = { name: m.chat, total: 0, sent: 0, received: 0, videos: 0, days: new Set(), last: -Infinity, starts: 0, myStarts: 0 }));
      c.total++;
      c.days.add(dayKey(m.t));
      if (m.t - c.last > 6 * 36e5) { c.starts++; if (m.mine) c.myStarts++; }
      c.last = m.t;
      const video = VIDEO_LINK.test(m.text);
      if (video) c.videos++;
      if (m.mine) { sent++; c.sent++; if (video) videosSent++; }
      else { c.received++; if (video) videosReceived++; }
      bump(byDay, dayKey(m.t));
    }
    const ranked = [...chats.values()].sort((a, b) => b.total - a.total);
    let longestStreak = null;
    for (const c of ranked) {
      const s = streak(c.days);
      if (!longestStreak || s.days > longestStreak.days) longestStreak = Object.assign({ name: c.name }, s);
    }
    const busiest = top(byDay, 1)[0];
    const mineText = list.filter((m) => m.mine && !m.text.startsWith('http')).map((m) => m.text);
    const byHour = hours(list);
    return {
      total: list.length,
      sent,
      received: list.length - sent,
      chats: chats.size,
      videosSent,
      videosReceived,
      top: ranked.slice(0, 5).map((c) => ({ name: c.name, total: c.total, sent: c.sent, received: c.received, videos: c.videos, days: c.days.size, myStartShare: share(c.myStarts, c.starts) })),
      busiestDay: { date: busiest[0], count: busiest[1] },
      longestStreak,
      topEmoji: emoji(mineText, 6),
      byHour,
      peakHour: peak(byHour),
      byMonth: months(list),
    };
  }

  function viewerType(s) {
    const w = s.watch, days = s.spanDays;
    const list = [{ key: 'viewer', score: 0.5 }];
    if (w) {
      list.push({ key: 'owl', score: w.nightShare / 0.2 });
      list.push({ key: 'marathon', score: w.longestSession.seconds / 7200 });
      if (w.medianSec > 0) {
        list.push({ key: 'ninja', score: Math.max(0, (11 - w.medianSec) / 5) });
        list.push({ key: 'gourmet', score: w.medianSec / 20 });
      }
      if (s.likes.videosPerLike) {
        list.push({ key: 'heart', score: 12 / s.likes.videosPerLike });
        list.push({ key: 'stingy', score: Math.min(1.4, s.likes.videosPerLike / 300) });
      }
    }
    if (s.reposts.count) list.push({ key: 'reposter', score: s.reposts.count / days / 2 });
    if (s.comments) list.push({ key: 'critic', score: s.comments.count / days / 3 });
    const sentVideos = s.shares.count + (s.dms ? s.dms.videosSent : 0);
    if (sentVideos) list.push({ key: 'postman', score: sentVideos / days / 4 });
    if (s.dms) list.push({ key: 'chatter', score: s.dms.sent / days / 10 });
    if (s.searches.count) list.push({ key: 'scout', score: s.searches.count / days / 3 });
    list.sort((a, b) => b.score - a.score);
    return { main: list[0], badges: list.slice(1).filter((x) => x.score >= 0.7 && x.key !== 'viewer').slice(0, 3), scores: list };
  }

  function periods(model) {
    const years = new Set();
    for (const k of COLLECTIONS) for (const x of model[k]) years.add(yearOf(x.t));
    return [...years].sort((a, b) => b - a).concat('all');
  }

  function computeStats(model, period) {
    const m = { };
    let from = Infinity, to = -Infinity;
    for (const k of COLLECTIONS) {
      m[k] = period === 'all' ? model[k] : model[k].filter((x) => yearOf(x.t) === period);
      if (m[k].length) { from = Math.min(from, m[k][0].t); to = Math.max(to, m[k][m[k].length - 1].t); }
    }
    const spanDays = Number.isFinite(from) ? Math.max(1, Math.round((to - from) / DAY)) : 1;
    const watch = watchStats(m.watch);

    let videosPerLike = null;
    if (watch) {
      const inWindow = m.likes.filter((l) => l.t >= watch.from - DAY && l.t <= watch.to + DAY).length;
      if (inWindow) videosPerLike = Math.round(watch.count / inWindow);
    }

    const queries = new Map();
    for (const q of m.searches) bump(queries, q.q.toLowerCase());
    const logins = m.logins.length
      ? {
        count: m.logins.length,
        perDay: m.logins.length / new Set(m.logins.map((l) => dayKey(l.t))).size,
        devices: new Set(m.logins.map((l) => l.device).filter(Boolean)).size,
        wifiShare: share(m.logins.filter((l) => /wi-?fi/i.test(l.net)).length, m.logins.length),
      }
      : null;

    const years = [];
    if (period === 'all') {
      for (const y of periods(model).slice(0, -1).reverse()) {
        const count = (k) => model[k].reduce((n, x) => n + (yearOf(x.t) === y), 0);
        years.push({ year: y, comments: count('comments'), likes: count('likes'), dms: count('dms'), reposts: count('reposts'), favorites: count('favorites'), following: count('following') });
      }
    }

    const stats = {
      period,
      from: Number.isFinite(from) ? from : null,
      to: Number.isFinite(to) ? to : null,
      spanDays,
      profile: model.profile,
      watch,
      likes: { count: m.likes.length, first: m.likes[0] || null, videosPerLike, byMonth: months(m.likes), capped: model.likes.length === 2000 },
      favorites: { count: m.favorites.length, collections: m.collections.map((c) => c.name).filter(Boolean) },
      reposts: { count: m.reposts.length, byMonth: months(m.reposts) },
      shares: { count: m.shares.length },
      searches: {
        count: m.searches.length,
        topWords: words(m.searches.map((s) => s.q), 16),
        repeated: top(queries, 5).map(([q, n]) => ({ q, n })),
        latest: m.searches.slice(-8).reverse().map((s) => s.q),
      },
      comments: commentStats(m.comments),
      dms: dmStats(m.dms),
      social: { followed: m.following.length, gained: m.followers.length, firstFollow: m.following[0] || null },
      posts: { count: m.posts.length, likes: m.posts.reduce((n, p) => n + p.likes, 0), best: m.posts.reduce((a, p) => (!a || p.likes > a.likes ? p : a), null) },
      lives: { count: m.lives.length, comments: m.lives.reduce((n, l) => n + l.comments, 0) },
      logins,
      years,
    };
    stats.type = viewerType(stats);
    return stats;
  }

  const api = { computeStats, periods, created, isLaugh };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.Zalip = root.Zalip || {}).stats = api;
})(typeof window !== 'undefined' ? window : globalThis);

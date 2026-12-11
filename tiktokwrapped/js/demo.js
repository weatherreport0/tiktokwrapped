/* Выдуманный архив для витрины на главной: настоящие слайды на придуманных цифрах. */
(function (root) {
  'use strict';
  const Z = (root.Zalip = root.Zalip || {});

  function model() {
    let seed = 20261;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const pick = (list) => list[Math.floor(rnd() * list.length)];
    const DAY = 864e5;
    const end = new Date(new Date().getFullYear(), 10, 30, 23, 0, 0).getTime();
    const start = end - 168 * DAY;
    const id = (t) => ((BigInt(Math.floor(t / 1000)) << 32n) + BigInt(Math.floor(rnd() * 1e6))).toString();
    const m = { profile: { username: '', nickname: '' }, recognised: 1 };
    for (const k of ['watch', 'likes', 'favorites', 'reposts', 'shares', 'searches', 'comments', 'collections', 'dms', 'following', 'followers', 'posts', 'lives', 'logins']) m[k] = [];

    const hours = [7, 8, 12, 13, 17, 18, 19, 20, 21, 21, 22, 22, 22, 23, 23, 0, 1];
    for (let day = 0; day < 168; day++) {
      if (day < 60 ? rnd() < 0.16 : day > 140 && rnd() < 0.2) continue;
      for (let n = 3 + Math.floor(rnd() * 4); n > 0; n--) {
        let t = start + day * DAY + pick(hours) * 36e5 + rnd() * 36e5;
        for (let v = 20 + Math.floor(rnd() * rnd() * 280); v > 0; v--) {
          const age = rnd() < 0.62 ? rnd() * 6 : rnd() * rnd() * 900;
          m.watch.push({ t, id: id(t - age * DAY - 1000) });
          if (rnd() < 0.02) m.likes.push({ t, id: '' });
          if (rnd() < 0.004) m.reposts.push({ t, id: '' });
          t += (2 + rnd() * rnd() * 34) * 1000;
        }
      }
    }
    const friends = ['Саша', 'Ника', 'Тимур', 'Лена'];
    for (let i = 0; i < 900; i++) {
      const t = start + rnd() * 168 * DAY;
      m.dms.push({ t, chat: friends[Math.floor(rnd() * rnd() * 4)], mine: rnd() < 0.56, text: rnd() < 0.5 ? 'https://www.tiktokv.com/share/video/1/' : 'ахах' });
    }
    for (let i = 0; i < 140; i++) m.comments.push({ t: start + rnd() * 168 * DAY, text: pick(['это я', 'жиза 😂', 'ну нет 💀', 'как развидеть 😭', 'беру 🔥']), sticker: false });
    for (let i = 0; i < 30; i++) m.following.push({ t: start + rnd() * 168 * DAY, name: '' });
    for (let i = 0; i < 12; i++) m.followers.push({ t: start + rnd() * 168 * DAY, name: '' });
    for (const k in m) if (Array.isArray(m[k])) m[k].sort((a, b) => a.t - b.t);
    return m;
  }

  /** Слайды для витрины: только те, где нет чужих строк. */
  function slides() {
    const m = model();
    const year = new Date(m.watch[m.watch.length - 1].t).getFullYear();
    const all = Z.slides.build(Z.stats.computeStats(m, year));
    return ['time', 'videos', 'streak', 'clock', 'likes', 'day', 'speed', 'type'].map((id) => all.find((s) => s.id === id)).filter(Boolean);
  }

  Z.demo = { model, slides };
})(window);

/* «Все цифры»: крупные плашки и графики с подсказками и таблицами. */
(function (root) {
  'use strict';
  const Z = (root.Zalip = root.Zalip || {});
  const F = Z.fmt;
  const { esc, num, count, plural, date, dateY, duration, clip, pname, keyDate } = F;

  const table = (head, rows) =>
    `<details class="tbl"><summary>Показать таблицей</summary><div><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead>
     <tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;

  /** Столбики одной серии. items: {label, value, tip}. */
  function columns(items) {
    const max = Math.max(...items.map((x) => x.value), 1);
    const dense = items.length > 40, few = items.length <= 8;
    // в коротком ряду подписан каждый столбец, в длинном — четыре равномерные метки
    const marks = few ? items.map((x, i) => i) : [...new Set([0, 1, 2, 3].map((i) => Math.round((i * (items.length - 1)) / 3)))];
    const labels = marks.map((i) => {
      const at = few ? (i + 0.5) / items.length : i / (items.length - 1);
      const shift = few ? 0.5 : at;
      return `<b style="left:${(at * 100).toFixed(2)}%;transform:translateX(-${(shift * 100).toFixed(2)}%)">${esc(items[i].label)}</b>`;
    }).join('');
    return `<div class="cols"><span class="ymax">${num(max)}</span><div class="plot${dense ? ' dense' : ''}">${items.map((x) =>
      `<span class="col" data-tip="${esc(x.tip)}"${dense ? '' : ' tabindex="0"'}><i style="height:${x.value ? Math.max(1.5, (x.value / max) * 100) : 0}%"></i></span>`).join('')}</div>
      <div class="xlab">${labels}</div></div>`;
  }

  /* шесть ступеней насыщенности акцентного цвета полосы */
  const STEPS = [9, 26, 44, 62, 81, 100].map((p) => `color-mix(in srgb, var(--a1) ${p}%, transparent)`);
  function heatmap(heat) {
    const max = Math.max(...heat.flat(), 1);
    const color = (n) => (n ? STEPS[Math.min(5, 1 + Math.floor((n / max) * 4.999))] : STEPS[0]);
    return `<div class="heat">${heat.map((row, d) => `<b>${F.WEEKDAYS[d]}</b>${row.map((n, h) =>
      `<span style="background:${color(n)}" data-tip="${F.WEEKDAYS[d]}, ${h}:00 — ${esc(count(n, 'видео', 'видео', 'видео'))}"></span>`).join('')}`).join('')}
      <b></b>${Array.from({ length: 24 }, (_, h) => `<em>${h % 3 === 0 ? h : ''}</em>`).join('')}</div>
      <p class="scale">меньше ${STEPS.map((c) => `<i style="background:${c}"></i>`).join('')} больше</p>`;
  }

  /** Все дни периода подряд, включая пустые. */
  function days(w) {
    const map = new Map(w.byDay.map((d) => [d.date, d]));
    const out = [];
    for (let t = keyDate(w.byDay[0].date); ; ) {
      const d = new Date(t);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const item = map.get(key) || { count: 0, seconds: 0 };
      out.push({ key, t, count: item.count, seconds: item.seconds });
      if (key >= w.byDay[w.byDay.length - 1].date) break;
      d.setDate(d.getDate() + 1);
      t = d.getTime();
    }
    return out;
  }

  function band(theme, title, cells) {
    const list = cells.filter(Boolean);
    return list.length ? `<section class="band t-${theme}"><div class="inner"><h2>${title}</h2><div class="cells c${list.length}">${list.join('')}</div></div></section>` : '';
  }
  const cell = (cls, title, body, sub) => `<div class="cell ${cls}"><h3>${title}</h3>${sub ? `<p class="sub">${sub}</p>` : ''}${body}</div>`;
  const stat = (value, label, sub, cls = '') => `<div class="stat ${cls}"><b data-fit>${value}</b><span>${label}</span>${sub ? `<small>${sub}</small>` : ''}</div>`;
  const chips = (list) => `<div class="tags">${list.map(([text, n]) => `<span>${esc(text)}<small>${num(n)}</small></span>`).join('')}</div>`;
  const facts = (list) => `<dl>${list.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;

  function monthColumns(byMonth, one, few, many) {
    return columns(byMonth.map((m) => ({ label: F.monthLabel(m.key), value: m.count, tip: `${F.monthLabel(m.key)} — ${count(m.count, one, few, many)}` })));
  }

  function html(s, years) {
    const w = s.watch, c = s.comments, d = s.dms;
    const heroes = [], stats = [];
    if (w) {
      heroes.push(stat(num(w.seconds / 3600), `${plural(w.seconds / 3600, 'час', 'часа', 'часов')} в ленте`, `в среднем ${duration(w.secondsPerDay)} в день`));
      heroes.push(stat(num(w.count), 'видео', `из них разных: ${num(w.unique)}`));
      stats.push(stat(num(w.perDay), 'видео в активный день', `${count(w.sessions, 'заход', 'захода', 'заходов')} всего`));
      stats.push(stat(duration(w.longestSession.seconds), 'самый долгий заход', date(w.longestSession.start)));
    }
    const rest = [stat(num(s.likes.count), plural(s.likes.count, 'лайк', 'лайка', 'лайков'), s.likes.videosPerLike ? `1 на ${num(s.likes.videosPerLike)} видео` : '')];
    if (c) rest.push(stat(num(c.count), plural(c.count, 'комментарий', 'комментария', 'комментариев'), `${num(c.chars)} символов`));
    if (d) rest.push(stat(num(d.total), plural(d.total, 'сообщение', 'сообщения', 'сообщений'), `${num(d.sent)} от тебя`));
    rest.push(stat(num(s.reposts.count), plural(s.reposts.count, 'репост', 'репоста', 'репостов'), `в избранном ${num(s.favorites.count)}`));
    // без истории просмотров главными становятся первые из оставшихся цифр
    while (heroes.length < 2 && rest.length > 2) heroes.push(rest.shift());
    stats.push(...rest);
    const [typeName] = F.TYPES[s.type.main.key];

    const bands = [];
    if (w) {
      const list = days(w);
      bands.push(band('cobalt', 'Видео по дням', [cell('wide', 'Каждый столбик — один день',
        columns(list.map((x) => ({ label: date(x.t), value: x.count, tip: `${date(x.t)} — ${count(x.count, 'видео', 'видео', 'видео')}, ${duration(x.seconds)}` }))) +
        table(['День', 'Видео', 'Время'], list.filter((x) => x.count).reverse().map((x) => [dateY(x.t), num(x.count), duration(x.seconds)])),
        `История просмотров в архиве: с ${dateY(w.from)} по ${dateY(w.to)}`)]));

      bands.push(band('ink', 'Когда ты в ленте', [
        cell('span2', 'Дни недели и часы', heatmap(w.heat) +
          table(['Час', ...F.WEEKDAYS], Array.from({ length: 24 }, (_, h) => [h + ':00', ...w.heat.map((r) => num(r[h]))]))),
        cell('', 'Сутки по кругу', `<div class="dash-clock">${Z.art.clock(w.byHour, w.peakHour + ':00')}</div>`, `Час пик — ${F.hourName(w.peakHour)}`),
        cell('', 'Дни недели', columns(w.byWeekday.map((n, i) => ({ label: F.WEEKDAYS[i], value: n, tip: `${F.WEEKDAYS[i]} — ${count(n, 'видео', 'видео', 'видео')}` })))),
        cell('span2', 'Привычки', facts([
          ['Обычная пауза между видео', duration(w.medianSec)],
          ['Пролистано быстрее 3 секунд', num(w.fastShare * 100) + '%'],
          ['Видео младше недели', num(w.freshShare * 100) + '%'],
          ['Ночных просмотров (0–6)', num(w.nightShare * 100) + '%'],
          ['Дней подряд', num(w.streak.days)],
          ['Рекордный день', `${date(keyDate(w.busiestDay.date))}, ${num(w.busiestDay.count)}`],
          ['Прокручено пальцем', F.distance(w.km)],
        ])),
      ]));
    }

    if (d) {
      const max = d.top[0].total;
      bands.push(band('pink', 'Личка', [
        cell(d.byMonth.length > 1 ? 'span2' : 'wide', 'Кто чаще всего пишет',
          `<p class="legend"><span><i class="k1"></i>от тебя</span><span><i class="k2"></i>тебе</span></p>
           <div class="hbars">${d.top.map((x, i) => `<div><span class="who">${pname(x.name, 'Друг ' + (i + 1))}</span>
             <span class="track" style="--len:${x.total / max}">${x.sent ? `<i class="k1" style="flex:${x.sent}" data-tip="от тебя: ${num(x.sent)}" tabindex="0"></i>` : ''}${x.received ? `<i class="k2" style="flex:${x.received}" data-tip="тебе: ${num(x.received)}" tabindex="0"></i>` : ''}</span>
             <span class="val">${num(x.total)}</span></div>`).join('')}</div>` +
          table(['Чат', 'От тебя', 'Тебе', 'Видео', 'Дней с перепиской'], d.top.map((x, i) => [pname(x.name, 'Друг ' + (i + 1)), num(x.sent), num(x.received), num(x.videos), num(x.days)])),
          `Рекордный день переписки: ${dateY(keyDate(d.busiestDay.date))}, ${count(d.busiestDay.count, 'сообщение', 'сообщения', 'сообщений')}`),
        d.byMonth.length > 1 ? cell('', 'Сообщения по месяцам', monthColumns(d.byMonth, 'сообщение', 'сообщения', 'сообщений')) : '',
      ]));
    }

    if (c) {
      bands.push(band('violet', 'Комментарии', [
        c.byMonth.length > 1 ? cell('', 'По месяцам', monthColumns(c.byMonth, 'комментарий', 'комментария', 'комментариев')) : '',
        cell('', 'Как ты комментируешь',
          (c.topEmoji.length ? `<div class="tags emo">${c.topEmoji.map((x) => `<span>${esc(x.e)}<small>${num(x.n)}</small></span>`).join('')}</div>` : '') + (c.topWords.length ? chips(c.topWords.map((x) => [x.w, x.n])) : ''),
          `Любимый час: ${F.hourName(c.peakHour)}. Со смехом: ${num(c.laughs)}. Со стикером или фото: ${num(c.stickers)}`),
        c.longest.text ? cell('', 'Самый длинный', `<blockquote>${esc(clip(c.longest.text, 600))}</blockquote>`, dateY(c.longest.t)) : '',
      ]));
    }

    bands.push(band('mint', 'Поиск, лайки, репосты', [
      s.searches.count ? cell('', 'Поиск',
        chips(s.searches.topWords.map((x) => [x.w, x.n])) +
        `<ul class="plain">${s.searches.latest.map((q) => `<li>${esc(clip(q, 60))}</li>`).join('')}</ul>`,
        count(s.searches.count, 'запрос', 'запроса', 'запросов') + '. Ниже последние') : '',
      s.likes.byMonth.length > 1 ? cell('', 'Лайки по месяцам', monthColumns(s.likes.byMonth, 'лайк', 'лайка', 'лайков'), s.likes.capped ? 'TikTok, похоже, отдаёт только 2000 последних' : '') : '',
      s.reposts.byMonth.length > 1 ? cell('', 'Репосты по месяцам', monthColumns(s.reposts.byMonth, 'репост', 'репоста', 'репостов')) : '',
    ].filter(Boolean)));

    const other = [
      ['Новых подписок', num(s.social.followed)],
      ['Новых подписчиков', num(s.social.gained)],
      ['Твоих публикаций', num(s.posts.count)],
      ['Лайков на них', num(s.posts.likes)],
      ['Трансляций посмотрено', num(s.lives.count)],
      ['Сообщений в эфирах', num(s.lives.comments)],
      ['Отправлено из ленты', num(s.shares.count)],
      s.logins && ['Входов в приложение', num(s.logins.count)],
      s.logins && ['Устройств', num(s.logins.devices)],
      s.logins && ['Входы по Wi-Fi', num(s.logins.wifiShare * 100) + '%'],
    ].filter(Boolean);
    bands.push(band('sun', 'И ещё немного', [
      s.years.length > 1 ? cell('wide', 'Год за годом',
        `<div class="scroll"><table><thead><tr><th>Год</th><th>Лайки</th><th>Комментарии</th><th>Сообщения</th><th>Репосты</th><th>Избранное</th><th>Подписки</th></tr></thead>
         <tbody>${s.years.map((y) => `<tr><td>${y.year}</td>${[y.likes, y.comments, y.dms, y.reposts, y.favorites, y.following].map((v) => `<td>${v ? num(v) : '·'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`) : '',
      cell(s.favorites.collections.length ? 'span2' : 'wide', 'Остальное', facts(other)),
      s.favorites.collections.length ? cell('', 'Твои коллекции', `<div class="tags">${s.favorites.collections.map((n) => `<span>${esc(n)}</span>`).join('')}</div>`) : '',
    ].filter(Boolean)));

    return `
      <header class="dash-top">
        <span class="brand">залип</span>
        <nav class="periods" aria-label="Период">${years.map((p) => `<button data-period="${p}" aria-pressed="${p === s.period}">${F.periodShort(p)}</button>`).join('')}</nav>
        <div class="actions">
          <button class="btn" data-act="story">Смотреть истории</button>
          <button class="btn ghost" data-act="share">Сохранить картинку</button>
          <button class="btn ghost" data-act="names" aria-pressed="false">Скрыть имена</button>
          <button class="btn ghost" data-act="restart">Другой архив</button>
        </div>
      </header>
      <section class="band t-${w ? 'tomato' : 'violet'} d-hero"><div class="inner">
        <div class="d-title"><h1>Все цифры</h1><p>${esc(F.periodName(s.period))}</p></div>
        <div class="d-type">${Z.art.seal(s.type.main.key)}<p><small>Тип зрителя</small><b>${esc(typeName)}</b></p></div>
        <div class="heroes">${heroes.map((h) => h).join('')}</div>
        <div class="stats">${stats.join('')}</div>
      </div></section>
      ${bands.join('')}
      <p class="foot">Всё посчитано в этом браузере. Закроешь вкладку — и ничего не останется.</p>
      <div class="tip" hidden></div>`;
  }

  /** Подсказки для всех элементов с data-tip внутри host. */
  function tooltips(host) {
    const show = (target) => {
      const tip = host.querySelector('.tip');
      if (!tip) return;
      if (!target) { tip.hidden = true; return; }
      tip.textContent = target.dataset.tip;
      tip.hidden = false;
      const r = target.getBoundingClientRect();
      const left = Math.min(root.innerWidth - tip.offsetWidth - 8, Math.max(8, r.left + r.width / 2 - tip.offsetWidth / 2));
      tip.style.left = left + 'px';
      tip.style.top = Math.max(8, r.top - tip.offsetHeight - 8) + 'px';
    };
    host.addEventListener('pointerover', (e) => show(e.target.closest('[data-tip]')));
    host.addEventListener('focusin', (e) => show(e.target.closest('[data-tip]')));
    host.addEventListener('focusout', () => show(null));
    host.addEventListener('pointerleave', () => show(null));
    root.addEventListener('scroll', () => show(null), { passive: true });
  }

  Z.dashboard = { html, tooltips };
})(window);

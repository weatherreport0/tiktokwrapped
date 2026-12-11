/* Из статистики — список слайдов. Слайд показывается, только если для него есть данные.
   У каждого слайда своя композиция: html — готовая разметка внутри .slide. */
(function (root) {
  'use strict';
  const Z = (root.Zalip = root.Zalip || {});
  const F = Z.fmt, A = Z.art;
  const { esc, num, count, plural, date, dateY, duration, clip, pname } = F;

  const big = (value, suffix = '', cls = '') => `<p class="num ${cls}" data-fit data-count="${Math.round(value)}" data-suffix="${esc(suffix)}">${num(value)}${esc(suffix)}</p>`;
  const bigText = (text, cls = '') => `<p class="num ${cls}" data-fit>${esc(text)}</p>`;
  const word = (text, cls = '') => `<p class="word ${cls}" data-fit>${esc(text)}</p>`;
  const lead = (t) => `<p class="lead">${t}</p>`;
  const unit = (t, cls = '') => `<p class="unit ${cls}">${t}</p>`;
  const note = (t) => `<p class="note">${t}</p>`;
  const fig = (html, cls = '') => `<div class="fig ${cls}">${html}</div>`;
  const sp = '<i class="sp"></i>';
  const videoBtn = (id, label) => (id ? `<button class="chip" data-video="${esc(id)}">${esc(label)}</button>` : '');
  const nameHtml = (name, i) => pname(name, 'Друг ' + (i + 1));
  const WEEKDAY_FULL = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];

  function bars(items) {
    const max = Math.max(...items.map((x) => x.value), 1);
    return `<div class="vbars">${items.map((x, i) =>
      `<div class="vbar${x.value === max ? ' max' : ''}"><i style="--h:${Math.max(0.02, x.value / max).toFixed(3)};animation-delay:${i * 45}ms" title="${esc(x.title || '')}"></i><b>${esc(x.label)}</b></div>`).join('')}</div>`;
  }

  function coverageNote(s) {
    const w = s.watch;
    const partial = w.from - s.from > 20 * 864e5 || s.period === 'all' || w.spanDays < 330;
    return partial ? `<p class="fine">Просмотры с ${date(w.from)} по ${dateY(w.to)}: более старую историю TikTok в архив не кладёт.</p>` : '';
  }

  /* второе число слайда «сохранённое»: остальное показывают ленточки */

  function build(s) {
    const out = [];
    const slide = (id, theme, html, extra) => out.push(Object.assign({ id, theme, html }, extra));
    const w = s.watch, c = s.comments, d = s.dms, all = s.period === 'all';
    const user = s.profile.nickname || s.profile.username;

    slide('intro', 'lime',
      `${lead((user ? esc(user) + ', это' : 'Это') + (all ? '' : ' твой'))}
       <h2 class="num xl" data-fit>${all ? 'вся' : s.period}</h2>
       ${word(all ? 'твоя лента' : 'в ленте')}
       ${fig(A.feed(), 'bleed')}
       ${note(s.from ? `От ${dateY(s.from)} до ${dateY(s.to)}. Тапай, чтобы листать.` : 'Тапай, чтобы листать.')}`);

    if (w) {
      const eiffel = Math.round((w.km * 1000) / 330);
      const tiles = A.wall(w.count);
      slide('videos', 'cobalt',
        `${lead('Через твой экран пролетело')}${big(w.count)}${unit(plural(w.count, 'видео', 'видео', 'видео'))}
         ${fig(tiles.svg, 'gap')}
         ${tiles.unit > 1 ? `<p class="fine key">Один экранчик — ${count(tiles.unit, 'видео', 'видео', 'видео')}</p>` : ''}
         ${note(`Палец проскроллил около ${F.distance(w.km)}${eiffel >= 2 ? `. Это ${count(eiffel, 'Эйфелева башня', 'Эйфелевы башни', 'Эйфелевых башен')} друг на друге` : ''}.`)}${coverageNote(s)}`);

      const hrs = w.seconds / 3600;
      const trilogy = Math.floor(hrs / 11.4);
      slide('time', 'tomato',
        `${lead('Ты в ленте примерно')}
         <div class="row">${hrs >= 2 ? big(hrs, '', 'xl') + unit(plural(hrs, 'час', 'часа', 'часов')) : big(w.seconds / 60, '', 'xl') + unit(plural(w.seconds / 60, 'минуту', 'минуты', 'минут'))}</div>
         ${fig(A.dial(w.secondsPerDay / 86400, duration(w.secondsPerDay).trim(), 'в день'), 'gap')}
         ${note(`В среднем ${duration(w.secondsPerDay).trim()} в день.${trilogy >= 1 ? ` За это время режиссёрскую версию «Властелина колец» можно посмотреть ${count(trilogy, 'раз', 'раза', 'раз')}.` : ''}`)}`);

      if (w.streak.days > 2) {
        slide('streak', 'sun',
          `${lead('Дней подряд без единого пропуска')}
           <div class="row">${big(w.streak.days)}${unit(plural(w.streak.days, 'день', 'дня', 'дней'))}</div>
           ${fig(A.calendar(w.byDay, w.streak), 'gap')}
           ${note(w.streak.days >= w.spanDays ? 'Вообще ни одного выходного от ленты.' : `С ${date(F.keyDate(w.streak.from))} по ${date(F.keyDate(w.streak.to))}. Всего активных дней: ${num(w.activeDays)}.`)}`);
      }

      if (w.byMonth.length > 1) {
        const top = w.byMonth.reduce((a, b) => (b.count > a.count ? b : a));
        const monthName = new Date(F.keyDate(top.key + '-01')).toLocaleDateString('ru-RU', { month: 'long' });
        slide('months', 'mint',
          `${lead('Самый залипательный месяц')}${word(monthName)}
           ${note(`${count(top.count, 'видео', 'видео', 'видео')} за месяц.`)}
           ${bars(w.byMonth.slice(-12).map((m) => ({ value: m.count, label: F.MONTH_SHORT[Number(m.key.slice(5)) - 1], title: num(m.count) })))}`);
      }

      const bd = w.busiestDay, bdt = new Date(F.keyDate(bd.date));
      slide('day', 'pink',
        `${lead('Твой рекордный день')}${sp}
         <div class="leaf-wrap"><div class="leaf"><b>${F.MONTHS[bdt.getMonth()]}</b><span>${bdt.getDate()}</span><i>${WEEKDAY_FULL[bdt.getDay()]}</i></div>
           <p class="sticker">${count(bd.count, 'видео', 'видео', 'видео')}</p></div>${sp}
         ${note(`${duration(bd.seconds).trim()} в ленте за сутки. Что тогда вообще происходило?`)}`);

      const ls = w.longestSession;
      slide('session', 'violet',
        `${lead('Самый долгий заход без перерыва')}${bigText(duration(ls.seconds).trim())}
         ${unit(count(ls.count, 'видео', 'видео', 'видео') + ' подряд')}
         ${fig(A.track(F.time(ls.start), F.time(ls.end)), 'gap')}
         ${note(`${date(ls.start)}, с ${F.time(ls.start)} до ${F.time(ls.end)}.`)}`);

      slide('clock', 'ink',
        `${lead('Твой час пик')}
         ${fig(A.clock(w.byHour, w.peakHour + ':00'), 'gap')}
         ${note(`Ночью, с 0 до 6, — ${num(w.nightShare * 100)}% просмотров.${w.nights ? ` ${count(w.nights, 'ночь', 'ночи', 'ночей')} лента не гасла после двух.` : ''}`)}`, { center: true });

      if (w.medianSec > 0) {
        const fast = w.fastShare, long = w.longShare, mid = Math.max(0, 1 - fast - long);
        const band = (v, cls, text) => `<div class="${cls}" style="flex-grow:${Math.max(0.02, v).toFixed(3)}"><b>${num(v * 100)}%</b><span>${text}</span></div>`;
        slide('speed', 'mint',
          `${lead('Обычное видео держит тебя')}
           <div class="row">${big(w.medianSec)}${unit(plural(w.medianSec, 'секунду', 'секунды', 'секунд'))}</div>
           <div class="fig bands">${band(fast, 'b1', 'улетают быстрее чем за 3 секунды')}${band(mid, 'b2', 'держатся от 3 до 30 секунд')}${band(long, 'b3', 'задерживают дольше 30 секунд')}</div>`);
      }

      if (w.topRewatch) {
        slide('rewatch', 'cobalt',
          `${lead('Одно видео не отпускало')}${big(w.topRewatch.times, '', 'xl echo')}
           ${unit(plural(w.topRewatch.times, 'раз', 'раза', 'раз') + ' открывалось')}${sp}
           ${note(`Всего повторно открытых просмотров: ${num(w.count - w.unique)}.`)}${videoBtn(w.topRewatch.id, 'Показать это видео')}`);
      }

      if (w.oldest) {
        slide('fresh', 'sun',
          `${lead(w.freshShare >= 0.5 ? 'Ты за свежачком' : 'Ты не гонишься за новинками')}
           ${fig(A.pie(w.freshShare), 'gap')}
           <div class="row">${big(w.freshShare * 100, '%')}${unit('видео младше недели')}</div>
           ${note(`А самое древнее, что тебе попалось, выложили ${dateY(w.oldest.created)}.`)}${videoBtn(w.oldest.id, 'Показать древность')}`);
      }
    }

    if (s.likes.count) {
      const per = s.likes.videosPerLike;
      const strict = per && per >= 40;
      slide('likes', 'tomato',
        `${lead(strict ? 'Твой лайк ещё надо заслужить' : 'Сердечек от тебя улетело')}
         <div class="fig over gap">${A.heart()}${big(strict ? per : s.likes.count)}</div>
         <p class="sticker">${strict ? 'видео на один лайк' : plural(s.likes.count, 'лайк', 'лайка', 'лайков')}</p>
         ${note(strict ? `Всего ${count(s.likes.count, 'лайк', 'лайка', 'лайков')} за период.` : (per ? `Примерно один на каждые ${count(per, 'видео', 'видео', 'видео')}.` : `Первый в этом периоде — ${dateY(s.likes.first.t)}.`))}
         ${s.likes.capped && all ? '<p class="fine">Похоже, TikTok отдаёт не больше 2000 последних лайков.</p>' : ''}`, { center: true });
    }

    if (s.reposts.count + s.favorites.count > 4) {
      const useReposts = s.reposts.count >= s.favorites.count;
      const items = [
        [s.reposts.count, plural(s.reposts.count, 'репост', 'репоста', 'репостов')],
        [s.favorites.count, 'в избранном'],
        [s.shares.count, 'отправлено'],
      ].filter((x) => x[0]);
      const top = Math.max(...items.map((x) => x[0]));
      const hero = useReposts ? s.reposts.count : s.favorites.count;
      slide('keep', 'lime',
        `<div class="ribbons">${items.map(([v, l], i) => `<div style="--h:${(v / top).toFixed(3)};animation-delay:${i * 110}ms">${v === hero ? '' : `<b data-fit>${num(v)}</b>`}<span>${l}</span></div>`).join('')}</div>${sp}
         ${lead(useReposts ? 'Мимо этого пройти не вышло' : 'Отложено на потом')}${big(hero)}
         ${unit(useReposts ? plural(s.reposts.count, 'репост', 'репоста', 'репостов') : 'видео в избранном')}`);
    }

    if (s.searches.count > 3) {
      const ws = s.searches.topWords.slice(0, 9);
      const max = ws.length ? ws[0].n : 1;
      slide('search', 'mint',
        `${lead('Что тебе срочно понадобилось найти')}
         ${ws.length ? `<div class="sbar"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.500" cy="8.500" r="5.500"/><path d="M13 13l5 5"/></svg><span>${esc(ws[0].w)}</span><i></i></div>` : ''}
         <div class="fig cloud">${ws.slice(1).map((x, i) => `<span style="--w:${(x.n / max).toFixed(2)};--r:${((A.rnd(i + 3) - 0.5) * 7).toFixed(1)}deg;animation-delay:${i * 70}ms">${esc(x.w)}</span>`).join('')}</div>
         ${note(`${count(s.searches.count, 'запрос', 'запроса', 'запросов')} в поиске.`)}`);
    }

    if (c) {
      slide('comments', 'violet',
        `${lead('Молчать — не твоё')}
         <div class="chat">
           <div class="bubble main">${big(c.count)}${unit(plural(c.count, 'комментарий', 'комментария', 'комментариев'))}</div>
           <div class="bubble b">В среднем ${count(c.avgLen, 'символ', 'символа', 'символов')}</div>
           <div class="bubble c">Чаще всего пишешь около ${c.peakHour === 0 ? 'полуночи' : c.peakHour + ':00'}</div>
           ${c.laughs >= 5 ? `<div class="bubble d">Со смехом — ${num(c.laughs)}</div>` : ''}
         </div>${sp}`);

      if (c.topEmoji.length) {
        const [first, ...rest] = c.topEmoji;
        slide('emoji', 'pink',
          `${lead('Эмодзи, которое говорит за тебя')}
           <div class="fig over gap">${A.burst(14)}<div class="emoji-main">${esc(first.e)}</div></div>
           <p class="sticker">${count(first.n, 'раз', 'раза', 'раз')} в комментариях</p>
           ${rest.length ? `<div class="podium">${rest.slice(0, 5).map((x, i) => `<div style="--h:${(x.n / first.n).toFixed(3)};animation-delay:${i * 80}ms"><span>${esc(x.e)}</span><i></i><small>${num(x.n)}</small></div>`).join('')}</div>` : ''}`, { center: true });
      }

      if (c.longest.text.length > 60) {
        const text = clip(c.longest.text, 320);
        slide('essay', 'lime',
          `${lead(`Самое длинное высказывание, ${dateY(c.longest.t)}`)}${sp}
           <blockquote class="${text.length > 200 ? 'long' : ''}">${esc(text)}</blockquote>${sp}
           ${note(`${count(c.longest.text.length, 'символ', 'символа', 'символов')}. Это уже почти эссе.`)}`);
      }
    }

    if (d && d.total > 5) {
      const t = d.top[0];
      const mine = Math.round((t.sent / t.total) * 100);
      slide('friend', 'cobalt',
        `${lead('Твой главный собеседник')}<p class="word person" data-fit>${nameHtml(t.name, 0)}</p>
         ${unit(count(t.total, 'сообщение', 'сообщения', 'сообщений'))}
         ${fig(A.pair(mine, 'от тебя', 'тебе'), 'gap')}`);

      if (d.top.length > 1) {
        const max = d.top[0].total;
        slide('chats', 'sun',
          `${lead('С кем не умолкает личка')}
           <ol class="rank">${d.top.map((x, i) => `<li style="--w:${(x.total / max).toFixed(3)};animation-delay:${i * 90}ms"><span class="place">${i + 1}</span><span class="who">${nameHtml(x.name, i)}</span><span class="val">${num(x.total)}</span></li>`).join('')}</ol>${sp}
           ${note(`Всего ${count(d.total, 'сообщение', 'сообщения', 'сообщений')} в ${count(d.chats, 'чате', 'чатах', 'чатах')}.`)}`);
      }

      if (d.videosSent + d.videosReceived > 5) {
        const st = d.longestStreak;
        const idx = Math.max(0, d.top.findIndex((x) => x.name === st.name));
        slide('swap', 'tomato',
          `${lead('Видео в личке туда и обратно')}
           <div class="row">${big(d.videosSent + d.videosReceived)}${unit('переслано')}</div>
           ${fig(A.arrows(d.videosSent, d.videosReceived, 'от тебя', 'тебе'), 'gap')}
           ${st.days > 2 ? note(`Самая длинная серия без пропусков — ${count(st.days, 'день', 'дня', 'дней')}. Собеседник: ${nameHtml(st.name, idx)}.`) : ''}`);
      }
    }

    if (s.social.followed + s.social.gained > 0) {
      slide('social', 'mint',
        `${lead(all ? 'Твой круг' : 'За год твой круг вырос')}
         ${fig(A.orbits(s.social.followed, s.social.gained), 'gap')}
         <div class="row">${big(s.social.followed)}${unit(plural(s.social.followed, 'новая подписка', 'новые подписки', 'новых подписок'))}</div>
         ${note(`И ${count(s.social.gained, 'человек подписался', 'человека подписались', 'человек подписались')} на тебя.${s.posts.count ? ` Твоих публикаций: ${num(s.posts.count)}${s.posts.likes ? `, лайков на них: ${num(s.posts.likes)}` : ''}.` : ''}`)}`);
    }

    if (all && s.years.length > 1) {
      const firsts = [
        c && c.first.text ? `<li><b>Первый комментарий</b><span>${dateY(c.first.t)}: «${esc(clip(c.first.text, 70))}»</span></li>` : '',
        s.likes.first ? `<li><b>Первый лайк</b><span>${dateY(s.likes.first.t)} ${videoBtn(s.likes.first.id, 'Показать')}</span></li>` : '',
        s.social.firstFollow ? `<li><b>Первая подписка</b><span>${dateY(s.social.firstFollow.t)}${s.social.firstFollow.name ? ': ' + pname(s.social.firstFollow.name, 'кто-то') : ''}</span></li>` : '',
      ].join('');
      slide('history', 'ink',
        `${word('Как всё начиналось', 'wrap small')}<ul class="firsts">${firsts}</ul>
         ${lead('Твоя активность по годам')}${bars(s.years.map((y) => ({ value: y.comments + y.likes + y.dms + y.reposts + y.favorites, label: "'" + String(y.year).slice(2), title: String(y.year) })))}`);
    }

    const [typeName, typeText] = F.TYPES[s.type.main.key];
    slide('type', 'lime',
      `${fig(A.seal(s.type.main.key), 'gap')}
       ${lead('Твой тип зрителя')}${word(typeName, 'wrap')}${note(typeText)}
       ${s.type.badges.length ? `<div class="badges">${s.type.badges.map((b) => `<span>${esc(F.TYPES[b.key][0])}</span>`).join('')}</div>` : ''}`, { duration: 9000 });

    const tiles = [
      w && [num(w.count), 'видео'],
      w && [num(w.seconds / 3600), plural(w.seconds / 3600, 'час', 'часа', 'часов')],
      [num(s.likes.count), plural(s.likes.count, 'лайк', 'лайка', 'лайков')],
      c && [num(c.count), plural(c.count, 'комментарий', 'комментария', 'комментариев')],
      d && [num(d.total), plural(d.total, 'сообщение', 'сообщения', 'сообщений')],
      s.reposts.count && [num(s.reposts.count), plural(s.reposts.count, 'репост', 'репоста', 'репостов')],
    ].filter(Boolean).slice(0, 6);
    slide('final', 'cobalt',
      `<h2 class="word" data-fit>Залип ${all ? 'навсегда' : s.period}</h2>
       <div class="tiles n${tiles.length}">${tiles.map(([n, l]) => `<div><b data-fit>${n}</b><span>${l}</span></div>`).join('')}</div>
       <div class="final-type">${A.seal(s.type.main.key)}<p><small>Твой тип зрителя</small><b>${esc(typeName)}</b></p></div>${sp}
       <div class="actions"><button class="btn" data-act="share">Сохранить картинку</button><button class="btn ghost" data-act="dashboard">Все цифры</button><button class="btn ghost" data-act="replay">Сначала</button></div>`, { final: true });

    return out;
  }

  Z.slides = { build };
})(window);

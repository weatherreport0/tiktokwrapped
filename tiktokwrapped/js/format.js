/* Русские числа, склонения, даты и общие тексты. */
(function (root) {
  'use strict';
  const Z = (root.Zalip = root.Zalip || {});

  const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const MONTH_SHORT = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  const WEEKDAYS = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];

  const num = (n, digits = 0) => Number(n).toLocaleString('ru-RU', { maximumFractionDigits: digits });

  function plural(n, one, few, many) {
    const a = Math.abs(Math.round(n)) % 100, b = a % 10;
    if (a > 10 && a < 20) return many;
    if (b === 1) return one;
    return b >= 2 && b <= 4 ? few : many;
  }
  const count = (n, one, few, many) => num(n) + ' ' + plural(n, one, few, many);

  const date = (t) => { const d = new Date(t); return d.getDate() + ' ' + MONTHS[d.getMonth()]; };
  const dateY = (t) => date(t) + ' ' + new Date(t).getFullYear();
  const keyDate = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
  const time = (t) => new Date(t).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  const monthLabel = (key) => MONTH_SHORT[Number(key.slice(5, 7)) - 1] + ' ' + key.slice(2, 4);

  function duration(seconds) {
    const m = Math.round(seconds / 60);
    if (m < 1) return Math.round(seconds) + ' сек';
    if (m < 60) return m + ' мин';
    return Math.floor(m / 60) + ' ч ' + (m % 60 ? (m % 60) + ' мин' : '');
  }

  const hourName = (h) => (h === 0 ? 'полночь' : h + ':00');

  const distance = (km) => (km < 1 ? count(Math.round(km * 1000), 'метр', 'метра', 'метров') : num(km, 1) + ' км');

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clip = (s, n) => { const a = Array.from(s); return a.length > n ? a.slice(0, n).join('').trim() + '…' : s; };

  const TYPES = {
    stingy: ['Строгое жюри', 'Лента старается изо всех сил, а лайк достаётся единицам.'],
    reposter: ['Репост-машина', 'Увидеть и не репостнуть? Это не про тебя.'],
    gourmet: ['Вдумчивый зритель', 'Ты досматриваешь, а не пролистываешь. Алгоритм тихо плачет от счастья.'],
    marathon: ['Марафонец', '«Ещё одно видео» у тебя легко растягивается на часы.'],
    owl: ['Ночная сова', 'Всё самое интересное в ленте начинается после полуночи.'],
    ninja: ['Свайп-ниндзя', 'Пара секунд на приговор: остаться или дальше.'],
    heart: ['Щедрое сердце', 'Лайк для тебя как кивок знакомому: совсем не жалко.'],
    critic: ['Комментатор', 'Видео без твоего комментария считается непросмотренным.'],
    postman: ['Почтальон ленты', 'Всё лучшее немедленно уезжает друзьям.'],
    chatter: ['Душа переписки', 'Лента только повод. Главное происходит в личке.'],
    scout: ['Искатель', 'Ты не ждёшь, что подкинет лента, а идёшь и находишь.'],
    viewer: ['Спокойный зритель', 'Без крайностей. Редкий вид, берегите таких.'],
  };

  /* оба варианта сразу в разметке: «Скрыть имена» переключает их стилем */
  const pname = (name, alias) => `<span class="pname"><span class="real">${esc(name)}</span><span class="alias">${esc(alias)}</span></span>`;

  const periodName = (p) => (p === 'all' ? 'за всё время' : p + ' год');
  const periodShort = (p) => (p === 'all' ? 'Всё время' : String(p));

  Z.fmt = { num, plural, count, date, dateY, keyDate, time, hourName, distance, monthLabel, duration, esc, clip, pname, TYPES, periodName, periodShort, WEEKDAYS, MONTH_SHORT, MONTHS };
})(window);

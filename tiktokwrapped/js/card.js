/* Картинка 1080×1920 для сторис и чатов. Имён собеседников и текстов на ней нет. */
(function (root) {
  'use strict';
  const Z = (root.Zalip = root.Zalip || {});
  const F = Z.fmt;
  const DISPLAY = '400 SIZEpx "Dela Gothic One", "Arial Black", sans-serif';
  const BODY = '600 SIZEpx "Golos Text", "Segoe UI", sans-serif';
  const NUM = '900 SIZEpx "Sofia Sans Extra Condensed", "Arial Narrow", Impact, sans-serif';
  const C = { ink: '#14040f', white: '#ffffff', lime: '#d4ff2e', tomato: '#ff4b24', pink: '#ff7ad1', cobalt: '#2b35f0', sun: '#ffc21a', mint: '#12e3a1' };
  const TAU = Math.PI * 2;

  function shape(g, color, points) {
    g.fillStyle = color;
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fill();
  }
  const star = (cx, cy, r1, r2, n) => Z.art.star(cx, cy, r1, r2, n).split(' ').map((p) => p.split(',').map(Number));
  const circle = (g, color, x, y, r) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };

  /** Текст, ужатый до maxWidth. Возвращает итоговый кегль. */
  function text(g, value, x, y, size, font, color, maxWidth, align) {
    g.textAlign = align || 'left';
    for (;;) {
      g.font = font.replace('SIZE', size);
      if (g.measureText(value).width <= maxWidth || size <= 16) break;
      size = Math.floor(size * 0.95);
    }
    g.fillStyle = color;
    g.fillText(value, x, y);
    return size;
  }

  /** Печать типа зрителя: те же контуры, что и в SVG на слайдах. */
  function seal(g, key, cx, cy, r, rays, disc, glyph) {
    shape(g, rays, star(cx, cy, r, r * 0.84, 16));
    circle(g, disc, cx, cy, r * 0.66);
    g.save();
    g.translate(cx, cy);
    g.scale(r * 0.054, r * 0.054);
    g.fillStyle = g.strokeStyle = glyph;
    g.lineCap = g.lineJoin = 'round';
    for (const [d, mode] of Z.art.GLYPHS[key] || Z.art.GLYPHS.viewer) {
      const path = new Path2D(d);
      if (mode === 'f') g.fill(path);
      else { g.lineWidth = mode === 's thin' ? 1.3 : 2.2; g.stroke(path); }
    }
    g.restore();
  }

  /** Часы суток секторами — личный «отпечаток» ленты. */
  function clock(g, byHour, cx, cy, r) {
    const max = Math.max(...byHour, 1), r0 = r * 0.4;
    circle(g, C.ink, cx, cy, r);
    byHour.forEach((n, h) => {
      const a1 = (h / 24) * TAU - Math.PI / 2 + 0.022, a2 = ((h + 1) / 24) * TAU - Math.PI / 2 - 0.022;
      const rr = r0 + 6 + (r * 0.92 - r0 - 6) * (n / max);
      g.fillStyle = n === max ? C.sun : h < 6 ? C.pink : C.lime;
      g.beginPath();
      g.arc(cx, cy, rr, a1, a2);
      g.arc(cx, cy, r0, a2, a1, true);
      g.closePath();
      g.fill();
    });
  }

  async function draw(s) {
    if (document.fonts) {
      await Promise.all([
        document.fonts.load('400 80px "Dela Gothic One"', 'Залип 123'),
        document.fonts.load('600 40px "Golos Text"', 'Залип 123'),
        document.fonts.load('900 200px "Sofia Sans Extra Condensed"', '0123456789 ч мин'),
      ]).catch(() => {});
    }
    const cv = document.createElement('canvas');
    cv.width = 1080;
    cv.height = 1920;
    const g = cv.getContext('2d');
    g.textBaseline = 'alphabetic';
    g.fillStyle = C.lime;
    g.fillRect(0, 0, 1080, 1920);

    const w = s.watch, c = s.comments, d = s.dms;
    const n = F.num, pl = F.plural;
    const pool = [
      w && [n(w.seconds / 3600), pl(w.seconds / 3600, 'час', 'часа', 'часов') + ' в ленте', w.seconds / 3600 + 1e9],
      w && [n(w.count), 'видео', 0],
      w && w.streak.days > 1 && [n(w.streak.days), pl(w.streak.days, 'день', 'дня', 'дней') + ' подряд', 0],
      w && [F.duration(w.longestSession.seconds).trim(), 'самый долгий заход', 0],
      d && [n(d.total), pl(d.total, 'сообщение', 'сообщения', 'сообщений'), d.total],
      [n(s.likes.count), pl(s.likes.count, 'лайк', 'лайка', 'лайков'), s.likes.count],
      c && [n(c.count), pl(c.count, 'комментарий', 'комментария', 'комментариев'), c.count],
      [n(s.reposts.count), pl(s.reposts.count, 'репост', 'репоста', 'репостов'), s.reposts.count],
    ].filter((x) => x && x[0] !== '0');
    if (!pool.length) pool.push(['0', 'видео', 0]);
    // главная цифра: часы в ленте, а без истории просмотров — самое большое из остального
    const hero = pool.reduce((a, b) => (b[2] > a[2] ? b : a));
    const rest = pool.filter((x) => x !== hero).slice(0, 3);

    // шапка
    text(g, 'залип', 66, 176, 96, DISPLAY, C.ink, 520);
    const period = s.period === 'all' ? 'всё время' : String(s.period);
    g.font = DISPLAY.replace('SIZE', 46);
    const pw = g.measureText(period).width + 76;
    g.fillStyle = C.ink;
    g.beginPath();
    g.roundRect(1014 - pw, 96, pw, 104, 52);
    g.fill();
    text(g, period, 1014 - pw / 2, 165, 46, DISPLAY, C.lime, pw, 'center');

    // главная цифра с «эхом»
    g.font = NUM.replace('SIZE', 700);
    const size = Math.min(700, Math.floor(700 * 948 / g.measureText(hero[0]).width));
    const base = 318 + size * 0.71;
    text(g, hero[0], 58 + 18, base + 18, size, NUM, C.tomato, 2000);
    text(g, hero[0], 58, base, size, NUM, C.ink, 2000);
    text(g, hero[1], 66, base + 104, 68, DISPLAY, C.ink, 948);

    // косая полоса с тремя цифрами
    g.save();
    g.translate(540, 1105);
    g.rotate(-0.07);
    g.fillStyle = C.cobalt;
    g.fillRect(-760, -140, 1520, 280);
    rest.forEach(([value, label], i) => {
      const x = (i - (rest.length - 1) / 2) * 340;
      text(g, value, x, 32, 150, NUM, C.white, 310, 'center');
      text(g, label, x, 92, 36, BODY, C.white, 310, 'center');
    });
    g.restore();

    // тип зрителя
    const key = s.type.main.key, [typeName] = F.TYPES[key];
    text(g, 'мой тип зрителя', w ? 236 : 66, w ? 1352 : 1400, 42, BODY, C.ink, w ? 350 : 520);
    const lines = typeName.split(' ');
    g.font = DISPLAY.replace('SIZE', 92);
    const widest = Math.max(...lines.map((l) => g.measureText(l).width));
    const ts = Math.min(92, Math.floor(92 * 462 / widest));
    lines.forEach((l, i) => text(g, l, 62, 1432 + (i + 1) * ts * 1.14, ts, DISPLAY, C.ink, 2000));

    // справа: часы суток или, если просмотров нет, большая печать
    if (w) {
      clock(g, w.byHour, 800, 1520, 250);
      text(g, w.peakHour + ':00', 800, 1548, 112, NUM, C.white, 180, 'center');
      text(g, 'час пик', 800, 1586, 28, BODY, C.white, 180, 'center');
      seal(g, key, 142, 1336, 82, C.tomato, C.ink, C.lime);
    } else {
      seal(g, key, 826, 1530, 212, C.tomato, C.ink, C.lime);
    }

    g.fillStyle = C.ink;
    g.fillRect(0, 1808, 1080, 112);
    text(g, 'weatherreport.tech/tiktokwrapped', 66, 1880, 42, BODY, C.lime, 948);
    return cv;
  }

  /** Отдаёт картинку: на телефоне через «Поделиться», иначе скачиванием. */
  async function share(s) {
    const cv = await draw(s);
    const blob = await new Promise((res) => cv.toBlob(res, 'image/png'));
    const name = `zalip-${s.period}.png`;
    const file = new File([blob], name, { type: 'image/png' });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  Z.card = { draw, share };
})(window);

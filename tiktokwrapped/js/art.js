/* Плакатная графика: SVG, нарисованный из самих данных. Цвета берутся из темы слайда (--fg, --a1…--a3). */
(function (root) {
  'use strict';
  const Z = (root.Zalip = root.Zalip || {});
  const esc = (s) => Z.fmt.esc(s);
  const f = (n) => Math.round(n * 10) / 10;
  const TAU = Math.PI * 2;
  const DAY = 864e5;

  /** Предсказуемый «случайный» 0…1 по номеру: рисунок не прыгает между показами. */
  const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  function star(cx, cy, r1, r2, points) {
    const p = [];
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 ? r2 : r1, a = (Math.PI * i) / points - Math.PI / 2;
      p.push(f(cx + r * Math.cos(a)) + ',' + f(cy + r * Math.sin(a)));
    }
    return p.join(' ');
  }
  const polar = (r, a, cx = 50, cy = 50) => `${f(cx + r * Math.cos(a))} ${f(cy + r * Math.sin(a))}`;
  const svg = (cls, box, body, fit) => `<svg class="${cls}" viewBox="${box}" preserveAspectRatio="${fit || 'xMidYMid meet'}" aria-hidden="true">${body}</svg>`;

  /** Каскад экранов ленты для первого слайда и главной. */
  function feed() {
    const cards = [[-6, 30, -16, 'a1'], [17, 14, -7, 'fg'], [41, 6, 4, 'a2'], [64, 12, 13, 'a3'], [84, 30, 22, 'a1']];
    return svg('feed-art', '0 0 100 78', cards.map(([x, y, r, c], i) =>
      `<g class="bob d${i}"><g transform="rotate(${r} ${x + 13} ${y + 23})"><rect class="${c}" x="${x}" y="${y}" width="26" height="46" rx="4.5"/>
        <path class="hole" d="M${x + 9.5} ${y + 16}l10 7-10 7z"/><rect class="hole" x="${x + 4}" y="${y + 38}" width="${10 + (i % 3) * 3}" height="2.4" rx="1.2" opacity=".55"/></g></g>`).join(''), 'xMidYMax meet');
  }

  /** Стена из экранчиков: каждый — unit просмотренных видео. */
  function wall(count) {
    const unit = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000].find((u) => count / u <= 198) || 1e6;
    const n = Math.max(1, Math.round(count / unit));
    const cols = n <= 32 ? 8 : n <= 96 ? 12 : 18, rows = Math.ceil(n / cols);
    const cw = 90 / cols, w = cw * 0.8, h = w * 1.5, ch = h + cw * 0.2;
    let s = '';
    for (let i = 0; i < n; i++) {
      const x = i % cols, y = Math.floor(i / cols), r = rnd(i);
      const cls = r < 0.12 ? 'a1' : r < 0.21 ? 'a2' : r < 0.27 ? 'a3' : 'dim';
      s += `<rect class="pop ${cls}" style="animation-delay:${y * 40 + x * 14}ms" x="${f(x * cw)}" y="${f(y * ch)}" width="${f(w)}" height="${f(h)}" rx="${f(w * 0.2)}"/>`;
    }
    return { unit, svg: svg('wall', `0 0 ${f(cols * cw - cw * 0.2)} ${f(rows * ch - cw * 0.2)}`, s, 'xMidYMin meet') };
  }

  /** Сутки кольцом: закрашенная дуга — доля дня в ленте. */
  function dial(share, line1, line2) {
    const R = 39, C = TAU * R, len = Math.max(0.012, Math.min(1, share)) * C;
    const ticks = Array.from({ length: 24 }, (_, h) => {
      const a = (h / 24) * TAU - Math.PI / 2;
      return `<path d="M${polar(48.5, a)}L${polar(h % 6 ? 50.5 : 53, a)}"/>`;
    }).join('');
    return svg('dial', '-4 -4 108 108', `<g class="dial-ticks">${ticks}</g>
      <circle class="dial-bg" cx="50" cy="50" r="${R}"/>
      <path class="dial-arc" d="M50 ${50 - R}A${R} ${R} 0 1 1 49.99 ${50 - R}" stroke-dasharray="${f(len)} ${f(C)}"/>
      <circle class="dial-core" cx="50" cy="50" r="31"/>
      <text class="dial-n" x="50" y="53">${esc(line1)}</text><text class="dial-l" x="50" y="62">${esc(line2)}</text>`);
  }

  /** Дни точками: активные закрашены, рекордная серия связана лентой. */
  function calendar(byDay, streak) {
    const idx = (k) => { const [y, m, d] = k.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / DAY); };
    const active = new Set(byDay.map((d) => idx(d.date)));
    const MAX = 182, end = idx(byDay[byDay.length - 1].date), s0 = idx(streak.from), s1 = idx(streak.to);
    let first = idx(byDay[0].date), last = end;
    if (last - first + 1 > MAX) {
      first = last - MAX + 1;
      if (s0 < first) { first = Math.max(idx(byDay[0].date), s0 - 14); last = Math.min(end, first + MAX - 1); }
    }
    const n = last - first + 1, cols = n <= 35 ? 7 : 14, cell = 88 / cols, r = cell * 0.34, rows = Math.ceil(n / cols);
    const at = (i) => [f((i % cols + 0.5) * cell), f((Math.floor(i / cols) + 0.5) * cell)];
    let dots = '', lines = '';
    for (let i = 0; i < n; i++) {
      const day = first + i, [x, y] = at(i), on = active.has(day), hot = day >= s0 && day <= s1;
      dots += `<circle class="${hot ? 'hot' : on ? 'on' : 'off'}" cx="${x}" cy="${y}" r="${f(on ? r : r * 0.82)}"/>`;
    }
    for (let row = 0; row < rows; row++) {
      const a = Math.max(s0 - first, row * cols), b = Math.min(s1 - first, row * cols + cols - 1, n - 1);
      if (a > b) continue;
      const [x1, y] = at(a), [x2] = at(b);
      lines += `<path class="cal-line" style="animation-delay:${row * 60}ms" d="M${x1} ${y}H${x2 + 0.01}" stroke-width="${f(r * 2 + cell * 0.22)}"/>`;
    }
    return svg('cal', `0 0 88 ${f(rows * cell)}`, lines + dots, 'xMidYMin meet');
  }

  /** Извилистая дорожка самого долгого захода: сверху старт, снизу финиш. */
  function track(from, to) {
    const d = 'M12 10H78a11 11 0 0 1 0 22H22a11 11 0 0 0 0 22H78a11 11 0 0 1 0 22H44';
    return svg('track', '0 -12 100 100', `<text class="track-t" x="3" y="-4">${esc(from)}</text>
      <path class="track-road" pathLength="1" d="${d}"/><path class="track-mid" d="${d}"/>
      <circle class="track-start pop" cx="12" cy="10" r="8.5"/>
      <path class="track-end pop d4" d="M46 64 30 76 46 88z"/><text class="track-t end" x="26" y="80">${esc(to)}</text>`);
  }

  /** Часы суток секторами: чем дальше от центра, тем больше просмотров. */
  function clock(byHour, label) {
    const max = Math.max(...byHour, 1), r0 = 24, gap = 0.021;
    const wedges = byHour.map((n, h) => {
      const a1 = (h / 24) * TAU - Math.PI / 2 + gap, a2 = ((h + 1) / 24) * TAU - Math.PI / 2 - gap, r = r0 + 1.2 + 23.8 * (n / max);
      return `<path class="ray${h < 6 ? ' night' : ''}${n === max ? ' max' : ''}" style="animation-delay:${h * 28}ms" d="M${polar(r0, a1)}L${polar(r, a1)}A${f(r)} ${f(r)} 0 0 1 ${polar(r, a2)}L${polar(r0, a2)}A${r0} ${r0} 0 0 0 ${polar(r0, a1)}z"><title>${h}:00 — ${Z.fmt.num(n)}</title></path>`;
    }).join('');
    const marks = [0, 6, 12, 18].map((h) => {
      const a = (h / 24) * TAU - Math.PI / 2;
      return `<text class="clock-h" x="${f(50 + 54.5 * Math.cos(a))}" y="${f(50 + 54.5 * Math.sin(a) + 2)}">${h}</text>`;
    }).join('');
    const center = label ? `<text class="clock-n" x="50" y="55.5">${esc(label)}</text>` : '';
    return `<svg class="clock" viewBox="-9 -9 118 118" role="img" aria-label="Просмотры по часам суток"><circle class="clock-ring" cx="50" cy="50" r="49.5"/>${wedges}${marks}${center}</svg>`;
  }

  /** Диск с вырезанной долей и лучами. */
  function pie(share) {
    const s = Math.max(0, Math.min(1, share)), a = s * TAU - Math.PI / 2;
    const wedge = s >= 0.999 ? '<circle class="pie-part" cx="50" cy="50" r="35"/>'
      : s > 0.001 ? `<path class="pie-part" d="M50 50V15A35 35 0 ${s > 0.5 ? 1 : 0} 1 ${polar(35, a)}z"/>` : '';
    return svg('pie', '0 0 100 100', `<g class="spin"><polygon class="pie-rays" points="${star(50, 50, 50, 41, 20)}"/></g><circle class="pie-all" cx="50" cy="50" r="35"/>${wedge}`);
  }

  const HEART = 'M50 76C19 55 8 42 8 28 8 16 17 8 28 8c9 0 17 5 22 14 5-9 13-14 22-14 11 0 20 8 20 20 0 14-11 27-42 48z';
  function heart() {
    const small = [[6, 4, 0.16, 'a2'], [84, 60, 0.2, 'a3'], [80, -2, 0.11, 'a3'], [2, 62, 0.1, 'a2']];
    return svg('heart', '0 0 100 84', `<g class="beat"><path class="a1" d="${HEART}"/></g>` + small.map(([x, y, k, c], i) =>
      `<g class="pop d${i + 1}"><path class="${c}" transform="translate(${x} ${y}) scale(${k})" d="${HEART}"/></g>`).join(''));
  }

  /** Два круга переписки: площадь — доля сообщений. */
  function pair(mine, labelA, labelB) {
    const a = Math.max(0, Math.min(100, mine)), b = 100 - a, top = Math.max(a, b, 1);
    let ra = Math.max(0.36, Math.sqrt(a / top)), rb = Math.max(0.36, Math.sqrt(b / top));
    const k = Math.min(34, 100 / (2 * ra + 2 * rb - 0.2));
    ra *= k; rb *= k;
    const lap = 0.2 * k, R = Math.max(ra, rb), cy = R + 1, x1 = (100 - (2 * ra + 2 * rb - lap)) / 2 + ra, x2 = x1 + ra + rb - lap;
    const pct = (x, r, v) => `<text class="pair-n" x="${f(x)}" y="${f(cy + r * 0.24)}" font-size="${f(r * 0.78)}">${v}%</text>`;
    return svg('pair', `0 0 100 ${f(2 * R + 13)}`, `<circle class="pair-a pop" cx="${f(x1)}" cy="${f(cy)}" r="${f(ra)}"/><circle class="pair-b pop d2" cx="${f(x2)}" cy="${f(cy)}" r="${f(rb)}"/>
      ${pct(x1, ra, a)}${pct(x2, rb, b)}<text class="pair-l" x="${f(x1)}" y="${f(2 * R + 10)}">${esc(labelA)}</text><text class="pair-l" x="${f(x2)}" y="${f(2 * R + 10)}">${esc(labelB)}</text>`);
  }

  /** Две встречные стрелки: длина — сколько видео ушло и пришло. */
  function arrows(sent, received, labelA, labelB) {
    const max = Math.max(sent, received, 1);
    const L1 = 36 + 56 * (sent / max), L2 = 36 + 56 * (received / max);
    const n = Z.fmt.num;
    return svg('arrows', '0 0 100 72', `<text class="arr-l" x="4" y="5.5">${esc(labelA)}</text>
      <path class="a1 slide-in" d="M4 14H${f(L1 - 14)}V8L${f(L1 + 4)} 20 ${f(L1 - 14)} 32V26H4z"/><text class="arr-n" x="8" y="23.6">${n(sent)}</text>
      <text class="arr-l end" x="96" y="43.5">${esc(labelB)}</text>
      <path class="a2 slide-in back d2" d="M96 52H${f(100 - L2 + 14)}V46L${f(96 - L2)} 58 ${f(100 - L2 + 14)} 70V64H96z"/><text class="arr-n end" x="92" y="61.6">${n(received)}</text>`);
  }

  /** «Твой круг»: внутренняя орбита — подписки, внешняя — подписчики. */
  function orbits(inner, outer) {
    const k = Math.min(1, inner ? 16 / inner : 1, outer ? 28 / outer : 1);
    const ring = (count, r, cls, phase) => Array.from({ length: count }, (_, i) =>
      `<circle class="${cls}" cx="${polar(r, (i / count) * TAU + phase).replace(' ', '" cy="')}" r="3.4"/>`).join('');
    const n1 = inner ? Math.max(1, Math.round(inner * k)) : 0, n2 = outer ? Math.max(1, Math.round(outer * k)) : 0;
    return svg('orbits', '0 0 100 100', `<circle class="orbit" cx="50" cy="50" r="25"/><circle class="orbit" cx="50" cy="50" r="43"/>
      <g class="spin slow">${ring(n1, 25, 'a1', 0.3)}</g><g class="spin back">${ring(n2, 43, 'a2', 0)}</g>
      <circle class="orbit-me" cx="50" cy="50" r="11"/><text class="orbit-t" x="50" y="52.6">ты</text>`);
  }

  /* Значки типов зрителя: [path, 'f' — заливка | 's' — обводка], поле от −8 до 8. */
  const GLYPHS = {
    stingy: [['M0-8 2.2-2.6 8-2.4 3.5 1.3 5 7 0 3.8-5 7-3.5 1.3-8-2.4-2.2-2.6z', 'f']],
    reposter: [['M-6.5-.5v-2a2.5 2.5 0 0 1 2.5-2.5h8.5M2-7.5l2.5 2.5L2-2.5M6.5.5v2A2.5 2.5 0 0 1 4 5h-8.5M-2 7.5-4.5 5-2 2.5', 's']],
    gourmet: [['M-8 0Q0-7.5 8 0 0 7.5-8 0z', 's'], ['M0-2.6a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2z', 'f']],
    marathon: [['M0 0C-2.5-4.5-8-4-8 0s5.5 4.500 8 0C2.5-4.500 8-4 8 0S2.5 4.500 0 0z', 's']],
    owl: [['M1.5-7.5A7.6 7.6 0 1 0 7.500 1.500 6 6 0 0 1 1.500-7.500z', 'f']],
    ninja: [['M0-8.500 2 -2 8.500 0 2 2 0 8.500-2 2-8.500 0-2-2z', 'f']],
    heart: [['M0 7C-6 3-8 .5-8-2.500-8-5-6-6.800-3.800-6.800-2.200-6.800-.8-5.900 0-4.400 .8-5.900 2.200-6.800 3.800-6.800 6-6.800 8-5 8-2.500 8 .5 6 3 0 7z', 'f']],
    critic: [['M-7.500-6h15v10h-8l-4.500 4.200V4h-2.500z', 'f']],
    postman: [['M-8.500-.5 8.500-7.500 3 7.500-.5 2z', 'f'], ['M-.5 2 8.500-7.500', 's thin']],
    chatter: [['M-8-7h10.500v7H-3.500l-3 2.800V0H-8z', 'f'], ['M-1.500 2.500H8v-6', 's'], ['M5 2.500v3.800L1.500 2.500', 's']],
    scout: [['M-2-7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z', 's'], ['M2 2 7.500 7.500', 's']],
    viewer: [['M-4.500-7 7.500 0-4.500 7z', 'f']],
  };

  /** Печать-наклейка типа зрителя. */
  function seal(key) {
    const g = (GLYPHS[key] || GLYPHS.viewer).map(([d, m]) => `<path class="${m}" d="${d}"/>`).join('');
    return svg('seal', '0 0 100 100', `<g class="spin"><polygon class="seal-rays" points="${star(50, 50, 50, 42, 16)}"/></g>
      <circle class="seal-disc" cx="50" cy="50" r="33"/><g class="seal-glyph" transform="translate(50 50) scale(2.7)">${g}</g>`);
  }

  /** Просто лучистая звезда-подложка. */
  const burst = (points) => svg('burst', '0 0 100 100', `<g class="spin"><polygon class="a3" points="${star(50, 50, 50, 39, points || 14)}"/></g>`);

  Z.art = { star, rnd, feed, wall, dial, calendar, track, clock, pie, heart, pair, arrows, orbits, seal, burst, GLYPHS, HEART };
})(window);

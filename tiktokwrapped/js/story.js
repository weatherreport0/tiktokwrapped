/* Проигрыватель историй: слайды листаются вверх, как лента. */
(function (root) {
  'use strict';
  const Z = (root.Zalip = root.Zalip || {});
  const DEFAULT_MS = 7000;
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  function fit(scope) {
    for (const el of scope.querySelectorAll('[data-fit]')) {
      el.style.fontSize = '';
      let size = parseFloat(getComputedStyle(el).fontSize);
      // слова (имена, названия) не мельчим сильнее чем вдвое: дальше — многоточие; цифры ужимаем до конца
      const min = el.classList.contains('word') ? Math.max(14, size * 0.46) : 14;
      const full = size;
      while (el.scrollWidth > el.clientWidth + 1 && size > min) el.style.fontSize = (size *= 0.93) + 'px';
      // запас на доли пикселя, иначе в конце строки появляется лишнее многоточие
      if (size < full && size > min) el.style.fontSize = size * 0.97 + 'px';
    }
  }

  function countUp(el) {
    const target = Number(el.dataset.count), suffix = el.dataset.suffix || '';
    if (calm() || !(target > 1)) return;
    const start = performance.now();
    // пока цифры бегут, держим ширину конечного числа: иначе соседняя подпись прыгает и переносится
    el.style.minWidth = el.offsetWidth + 'px';
    const step = (now) => {
      const p = Math.min(1, (now - start) / 1100);
      el.textContent = Z.fmt.num(Math.round(target * (1 - Math.pow(1 - p, 3)))) + suffix;
      if (p < 1 && el.isConnected) requestAnimationFrame(step);
      else el.style.minWidth = '';
    };
    // конечное значение уже в разметке, так что при остановленных кадрах цифра остаётся верной
    requestAnimationFrame(step);
  }

  const ICON = {
    pause: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.500 2.500h3.200v11H3.500zM9.300 2.500h3.200v11H9.300z"/></svg>',
    play: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2l10 6-10 6z"/></svg>',
    close: '<svg viewBox="0 0 16 16" aria-hidden="true"><path class="line" d="M3 3l10 10M13 3 3 13"/></svg>',
    up: '<svg viewBox="0 0 16 16" aria-hidden="true"><path class="line" d="M8 13V3M3.500 7.500 8 3l4.500 4.500"/></svg>',
    down: '<svg viewBox="0 0 16 16" aria-hidden="true"><path class="line" d="M8 3v10M3.500 8.500 8 13l4.500-4.500"/></svg>',
  };

  /** Один слайд как элемент: им пользуются и истории, и витрина на главной. */
  function render(s) {
    const el = document.createElement('section');
    el.className = `slide t-${s.theme} s-${s.id}${s.center ? ' is-center' : ''}`;
    el.innerHTML = s.html;
    return el;
  }

  function play(host, slides, opts) {
    host.innerHTML = `
      <div class="phone" role="region" aria-label="Истории">
        <div class="feed" aria-live="polite"></div>
        <div class="bars">${slides.map(() => '<i><b></b></i>').join('')}</div>
        <div class="chrome">
          <span class="brand">залип</span>
          <button data-act="names" aria-pressed="false">Скрыть имена</button>
          <button class="ico" data-act="pause" aria-label="Пауза">${ICON.pause}</button>
          <button class="ico" data-act="close" aria-label="Закрыть истории">${ICON.close}</button>
        </div>
        <div class="player" hidden><button data-act="player-close">Закрыть видео</button><div></div></div>
      </div>
      <button class="side prev" data-act="prev" aria-label="Предыдущий слайд">${ICON.up}</button>
      <button class="side next" data-act="next" aria-label="Следующий слайд">${ICON.down}</button>`;

    const phone = host.querySelector('.phone'), feed = host.querySelector('.feed');
    const barEls = [...host.querySelectorAll('.bars b')];
    const player = host.querySelector('.player');
    let index = -1, elapsed = 0, last = 0, paused = false, held = false, raf = 0, dead = false;

    function go(i) {
      if (i < 0 || i >= slides.length || i === index) return;
      const back = i < index;
      const prev = feed.lastElementChild;
      const el = render(slides[i]);
      index = i;
      elapsed = 0;
      closePlayer();
      for (const old of feed.children) if (old !== prev) old.remove();
      if (prev) {
        el.classList.add(back ? 'from-top' : 'from-bottom');
        prev.classList.add(back ? 'to-bottom' : 'to-top');
        setTimeout(() => prev.remove(), 620);
      }
      feed.appendChild(el);
      phone.className = `phone t-${slides[i].theme}`;
      barEls.forEach((b, n) => { b.style.transform = `scaleX(${n < i ? 1 : 0})`; });
      fit(el);
      el.querySelectorAll('[data-count]').forEach(countUp);
    }

    function tick(now) {
      if (dead) return;
      const dt = last ? Math.min(100, now - last) : 0;
      last = now;
      const s = slides[index];
      if (!paused && !held && player.hidden && !s.final && !document.hidden) {
        elapsed += dt;
        const total = s.duration || DEFAULT_MS;
        barEls[index].style.transform = `scaleX(${Math.min(1, elapsed / total)})`;
        if (elapsed >= total) go(index + 1);
      }
      if (s.final) barEls[index].style.transform = 'scaleX(1)';
      raf = requestAnimationFrame(tick);
    }

    function closePlayer() {
      player.hidden = true;
      player.lastElementChild.innerHTML = '';
    }

    function setPaused(v) {
      paused = v;
      const b = host.querySelector('[data-act="pause"]');
      b.innerHTML = v ? ICON.play : ICON.pause;
      b.setAttribute('aria-label', v ? 'Продолжить' : 'Пауза');
      phone.classList.toggle('paused', v);
    }

    function click(e) {
      const video = e.target.closest('[data-video]');
      if (video) {
        // единственный сетевой запрос с данными: плеер TikTok получает номер этого видео
        player.lastElementChild.innerHTML = `<iframe src="https://www.tiktok.com/player/v1/${encodeURIComponent(video.dataset.video)}?rel=0&autoplay=1" allow="autoplay; fullscreen; encrypted-media" title="Видео из TikTok"></iframe><p>Если пусто — видео удалено или tiktok.com сейчас недоступен.</p>`;
        player.hidden = false;
        return;
      }
      const act = e.target.closest('[data-act]');
      if (act) {
        const a = act.dataset.act;
        if (a === 'prev') go(index - 1);
        else if (a === 'next') go(index + 1);
        else if (a === 'pause') setPaused(!paused);
        else if (a === 'player-close') closePlayer();
        else if (a === 'names') opts.onNames();
        else if (a === 'close' || a === 'dashboard') opts.onClose();
        else if (a === 'share') opts.onShare(act);
        else if (a === 'replay') { go(0); setPaused(false); }
        return;
      }
      if (swiped || longPress || !phone.contains(e.target) || !player.hidden) return;
      const r = phone.getBoundingClientRect();
      go(e.clientX - r.left < r.width * 0.3 ? index - 1 : index + 1);
    }

    let downY = null, downX = 0, downAt = 0, swiped = false, longPress = false;
    function down(e) {
      swiped = longPress = false;
      if (e.target.closest('button, .player')) return;
      downY = e.clientY; downX = e.clientX; downAt = performance.now(); held = true;
      phone.classList.add('held');
    }
    function up(e) {
      held = false;
      phone.classList.remove('held');
      if (downY === null) return;
      const dy = e.clientY - downY, dx = e.clientX - downX;
      downY = null;
      if (Math.abs(dy) > 45 && Math.abs(dy) > Math.abs(dx)) { swiped = true; go(dy < 0 ? index + 1 : index - 1); }
      else if (performance.now() - downAt > 350) longPress = true;
    }
    const cancel = () => { held = false; downY = null; phone.classList.remove('held'); };

    function key(e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); go(index + 1); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); go(index - 1); }
      else if (e.key === ' ' && !(e.target.closest && e.target.closest('button'))) { e.preventDefault(); setPaused(!paused); }
      else if (e.key === 'Escape') { if (player.hidden) opts.onClose(); else closePlayer(); }
    }
    const resize = () => feed.lastElementChild && fit(feed.lastElementChild);

    host.addEventListener('click', click);
    phone.addEventListener('pointerdown', down);
    phone.addEventListener('pointerup', up);
    phone.addEventListener('pointercancel', cancel);
    document.addEventListener('keydown', key);
    root.addEventListener('resize', resize);

    go(0);
    raf = requestAnimationFrame(tick);
    if (document.fonts) document.fonts.ready.then(resize);

    return {
      go,
      pause: setPaused,
      get index() { return index; },
      destroy() {
        dead = true;
        cancelAnimationFrame(raf);
        host.removeEventListener('click', click);
        document.removeEventListener('keydown', key);
        root.removeEventListener('resize', resize);
        host.innerHTML = '';
      },
    };
  }

  Z.story = { play, fit, render };
})(window);

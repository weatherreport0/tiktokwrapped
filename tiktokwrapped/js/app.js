/* Экраны: загрузка архива → выбор периода → истории → все цифры. */
(function (root) {
  'use strict';
  const Z = root.Zalip;
  const F = Z.fmt;
  const $ = (id) => document.getElementById(id);
  const MAX_FILE = 80e6;

  let model = null, years = [], period = null, stats = null, player = null;

  function show(view) {
    for (const el of document.querySelectorAll('.view')) el.hidden = el.id !== view;
    document.body.dataset.view = view;
    if (view !== 'story' && player) { player.destroy(); player = null; }
    root.scrollTo(0, 0);
  }

  function fail(message) {
    show('landing');
    const box = $('error');
    box.textContent = message;
    box.hidden = false;
    box.scrollIntoView({ block: 'nearest' });
  }

  /** Достаёт из выбранных файлов тексты экспорта (из zip или напрямую). */
  async function collect(list) {
    const out = [];
    for (const file of list) {
      if (/\.zip$/i.test(file.name) || file.type === 'application/zip') {
        for (const entry of await Z.zip.readZip(await file.arrayBuffer())) {
          if (/\.(txt|json)$/i.test(entry.name) && entry.size < MAX_FILE) out.push({ name: entry.name, text: await entry.text() });
        }
      } else if (/\.(txt|json)$/i.test(file.name) && file.size < MAX_FILE) {
        out.push({ name: file.name, text: await file.text() });
      }
    }
    return out;
  }

  async function load(list) {
    if (!list || !list.length) return;
    $('error').hidden = true;
    show('loading');
    try {
      const files = await collect(list);
      model = Z.parse.parseFiles(files);
      years = Z.stats.periods(model);
      if (!model.recognised || years.length < 2) {
        fail('В этом файле не нашлось данных TikTok. Нужен zip, который прислал сам TikTok, на русском или английском, в формате TXT или JSON.');
        return;
      }
      pick();
    } catch (e) {
      console.error(e);
      const why = {
        'not-zip': 'Это не похоже на zip-архив. Выбери файл, скачанный из TikTok, целиком.',
        encrypted: 'Архив защищён паролем, такой прочитать не получится.',
      }[e.message];
      fail(why || (typeof DecompressionStream === 'undefined'
        ? 'Этот браузер слишком старый, чтобы распаковать архив. Открой сайт в свежем Chrome, Safari или Firefox.'
        : 'Не получилось прочитать архив. Попробуй скачать его из TikTok ещё раз.'));
    }
  }

  function pick() {
    const name = model.profile.nickname || model.profile.username;
    $('hello').textContent = name ? `Готово, ${name}!` : 'Готово!';
    // по умолчанию — свежий год, за который есть история просмотров
    const main = model.watch.length ? new Date(model.watch[model.watch.length - 1].t).getFullYear() : years[0];
    $('choices').innerHTML = [main, ...years.filter((p) => p !== main)].map((p, i) =>
      `<button class="${i === 0 ? 'main' : ''}" data-period="${p}">${F.periodShort(p)}</button>`).join('');
    show('picker');
  }

  function compute(p) {
    period = p;
    stats = Z.stats.computeStats(model, p);
  }

  function story() {
    show('story');
    if (player) player.destroy();
    player = Z.story.play($('story'), Z.slides.build(stats), { onClose: dashboard, onNames: toggleNames, onShare: share });
    syncNames();
  }

  function dashboard() {
    show('dashboard');
    $('dashboard').innerHTML = Z.dashboard.html(stats, years);
    syncNames();
    Z.story.fit($('dashboard'));
  }

  function syncNames() {
    const hidden = document.body.classList.contains('hide-names');
    for (const b of document.querySelectorAll('[data-act="names"]')) {
      b.setAttribute('aria-pressed', String(hidden));
      b.textContent = hidden ? 'Показать имена' : 'Скрыть имена';
    }
  }

  function toggleNames() {
    document.body.classList.toggle('hide-names');
    syncNames();
    root.dispatchEvent(new Event('resize'));
  }

  async function share(button) {
    button.disabled = true;
    try { await Z.card.share(stats); } finally { button.disabled = false; }
  }

  function init() {
    const input = $('file'), drop = $('drop');
    input.addEventListener('change', () => { load([...input.files]); input.value = ''; });
    for (const type of ['dragenter', 'dragover']) {
      document.addEventListener(type, (e) => { e.preventDefault(); drop.classList.add('over'); });
    }
    document.addEventListener('dragleave', (e) => { if (!e.relatedTarget) drop.classList.remove('over'); });
    document.addEventListener('drop', (e) => {
      e.preventDefault();
      drop.classList.remove('over');
      load([...e.dataTransfer.files]);
    });

    $('choices').addEventListener('click', (e) => {
      const b = e.target.closest('[data-period]');
      if (!b) return;
      compute(b.dataset.period === 'all' ? 'all' : Number(b.dataset.period));
      story();
    });

    const dash = $('dashboard');
    Z.dashboard.tooltips(dash);
    dash.addEventListener('click', (e) => {
      const p = e.target.closest('[data-period]');
      if (p) { compute(p.dataset.period === 'all' ? 'all' : Number(p.dataset.period)); dashboard(); return; }
      const act = e.target.closest('[data-act]');
      if (!act) return;
      if (act.dataset.act === 'story') story();
      else if (act.dataset.act === 'share') share(act);
      else if (act.dataset.act === 'names') toggleNames();
      else if (act.dataset.act === 'restart') { model = null; dash.innerHTML = ''; document.body.classList.remove('hide-names'); show('landing'); }
    });

    $('demo-burst').innerHTML = Z.art.burst(18);
    show('landing');
    setTimeout(demo, 60);
  }

  /** Витрина на главной: телефон сам листает настоящие слайды на выдуманных цифрах. */
  function demo() {
    const host = $('demo');
    let list;
    try { list = Z.demo.slides(); } catch (e) { console.error(e); return; }
    if (!list.length) return;
    let i = 0;
    const put = (animate) => {
      const prev = host.lastElementChild, el = Z.story.render(list[i]);
      if (prev && animate) {
        el.classList.add('from-bottom');
        prev.classList.add('to-top');
        setTimeout(() => prev.remove(), 620);
      } else if (prev) prev.remove();
      host.appendChild(el);
      Z.story.fit(el);
    };
    put(false);
    root.addEventListener('resize', () => {
      if (host.lastElementChild) Z.story.fit(host.lastElementChild);
      if (document.body.dataset.view === 'dashboard') Z.story.fit($('dashboard'));
    });
    if (document.fonts) document.fonts.ready.then(() => host.lastElementChild && Z.story.fit(host.lastElementChild));
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setInterval(() => {
      if (document.hidden || document.body.dataset.view !== 'landing') return;
      i = (i + 1) % list.length;
      put(true);
    }, 3400);
  }

  /** Открывает уже разобранную модель (нужно для проверок вёрстки на придуманных данных). */
  function open(m) {
    model = m;
    years = Z.stats.periods(model);
    pick();
  }

  Z.app = { load, open };
  init();
})(window);

'use strict';
/* ============================================================
   ui.js — интерфейс: верхняя панель, карта, окна, штаб-диалог, ход.
   ============================================================ */

const $ = (s, r = document) => r.querySelector(s);
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };

let busy = false, debugOn = false, showTruth = false, dbgTab = 'truth';

/* сохранение в браузере: если место кончилось (у браузера около 5 МБ), старые сообщения и записи журнала укорачиваются; не вышло — одно предупреждение */
function save() {
  if (TroopsUI.playing()) return;   /* посреди хода партия не сохраняется: закрыли страницу — ход начнётся заново */
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); return; } catch (e) { }
  try {
    if (S.chat.length > 500) S.chat = S.chat.slice(-500);
    S.hidden_log = (S.hidden_log || []).slice(-200);
    Object.values((S.world_truth && S.world_truth.npcs) || {}).forEach(n => { if (n && n.log) n.log = n.log.slice(-12); });
    localStorage.setItem(SAVE_KEY, JSON.stringify(S));
  } catch (e) { if (!save.warned) { save.warned = true; try { pushMsg({ kind: 'sys', text: 'Не удаётся сохранить игру в браузере: кончилось место. Скачайте сохранение в настройках (режим разработчика).' }); } catch (e2) { } } }
}

/* ---------- флаг и портреты ---------- */
function flagSVG() {
  const star = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 4.3 : 1.75, a = (-90 + i * 36) * Math.PI / 180;
    star.push((15 + r * Math.cos(a)).toFixed(2) + ',' + (10 + r * Math.sin(a)).toFixed(2));
  }
  return '<svg viewBox="0 0 30 20" aria-hidden="true"><rect width="10" height="20" fill="#00853f"/><rect x="10" width="10" height="20" fill="#fdef42"/><rect x="20" width="10" height="20" fill="#e31b23"/><polygon points="' + star.join(' ') + '" fill="#00853f"/></svg>';
}
function portraitSVG(kind) {
  const common = '<rect width="104" height="138" fill="#1b1f22"/><path d="M8 138C8 112 28 101 52 101s44 11 44 37z" fill="#2b3237"/>';
  if (kind === 'sarr') {
    return '<svg viewBox="0 0 104 138" aria-label="Эскиз портрета">' + common +
      '<rect x="43" y="82" width="18" height="22" fill="#363d43"/><ellipse cx="52" cy="62" rx="21" ry="26" fill="#3d454b"/>' +
      '<path d="M31 56c1-17 10-24 21-24s20 7 21 24c-5-8-12-11-21-11s-16 3-21 11z" fill="#1f2326"/>' +
      '<g fill="none" stroke="#8c9499" stroke-width="1.2"><circle cx="43" cy="62" r="6"/><circle cx="61" cy="62" r="6"/><path d="M49 62h6"/></g>' +
      '<path d="M44 80c5 3 11 3 16 0" stroke="#252a2e" stroke-width="1.6" fill="none"/><path d="M42 101l10 14 10-14" fill="#d5d6d0" opacity=".75"/>' +
      '<path d="M52 115l-3 23h6z" fill="#7a3f38"/></svg>';
  }
  return '<svg viewBox="0 0 104 138" aria-label="Эскиз портрета">' + common +
    '<rect x="43" y="82" width="18" height="22" fill="#363d43"/><ellipse cx="52" cy="64" rx="22" ry="27" fill="#454b4f"/>' +
    '<path d="M28 50c2-16 12-24 24-24s22 8 24 24z" fill="#23282b"/><path d="M26 51h52v5H26z" fill="#2c3236"/>' +
    '<path d="M42 77c6-3 14-3 20 0" stroke="#a0a6a8" stroke-width="2.2" fill="none"/><path d="M36 62h10M58 62h10" stroke="#222729" stroke-width="2"/>' +
    '<path d="M42 101l10 14 10-14" fill="#c4c5bd" opacity=".6"/></svg>';
}

/* фото персонажа; если файл не загрузился — прежний эскиз */
function portraitImg(id, sketch) {
  const im = el('img'); im.alt = 'Портрет';
  im.onerror = () => { const b = el('div'); b.innerHTML = portraitSVG(sketch); im.replaceWith(b.firstChild); };
  im.src = portraitFor(id); return im;
}

/* ---------- верхняя панель ---------- */
const METRICS = [
  { k: 'treasury', l: 'Казна', u: ' млн', max: 60, full: 'млн франков КФА', tip: 'Деньги государства, млн франков КФА. Из них платят армии, чиновникам и за всё, что вы прикажете.' },
  { k: 'support', l: 'Поддержка', u: '%', max: 100, tip: 'Сколько людей за вас: улицы, деревни, профсоюзы.' },
  { k: 'stability', l: 'Стабильность', u: '%', max: 100, tip: 'Работают ли министерства, суды и полиция. Низкая — жди беспорядков.' },
  { k: 'army', l: 'Дух войск', u: '%', max: 100, tip: 'Верят ли солдаты в победу и в вас.' }   /* наверху виден, только когда правитель свергнут: «Верны вам» */
];
function buildTop() {
  const box = $('#metrics'); box.textContent = '';
  METRICS.forEach(m => {
    const d = el('div', 'metric'); d.id = 'm-' + m.k; d.hidden = m.k === 'army' && !rulerOut();
    const ic = el('span', 'mi'); ic.innerHTML = Ic(m.k);
    const bar = el('span', 'bar'); for (let i = 0; i < 10; i++) bar.append(document.createElement('i'));
    d.append(ic, el('span', 'ml', m.l), el('span', 'mv'), el('span', 'md'), bar);
    box.append(d);
  });
  $('#flagBtn').innerHTML = flagSVG();
  document.querySelectorAll('[data-ic]').forEach(b => { if (!$('.ic', b)) b.insertAdjacentHTML('afterbegin', Ic(b.dataset.ic)); });
}
/* ---------- движение: числа досчитываются, дни листаются ---------- */
const stillMode = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden;
/* прежнее значение, если оно изменилось; в новой партии отсчёт с начала */
function moveOld(k, v) {
  const turn = S.turn || 0; if (!moveOld.last || turn < moveOld.turn) moveOld.last = {}; moveOld.turn = turn;
  const L = moveOld.last, was = L[k]; L[k] = v; return was == null || was === v || stillMode() ? null : was;
}
function tween(a, b, ms, step, end) { const t0 = performance.now(), f = now => { const p = Math.min(1, (now - t0) / ms); if (p >= 1) return end(); step(a + (b - a) * (1 - Math.pow(1 - p, 3))); requestAnimationFrame(f); }; requestAnimationFrame(f); }
function floatUp(d, n, u) { n = Math.round(n * 10) / 10; if (!n) return; const f = el('span', 'mfl ' + (n > 0 ? 'up' : 'dn'), (n > 0 ? '+' : '−') + String(Math.abs(n)).replace('.', ',') + (u === '%' ? '' : u)); d.append(f); setTimeout(() => f.remove(), 1700); }
/* бумага улетает к кнопке раздела */
function flyPaper(from, to) {
  if (!from || !to || stillMode() || !from.animate) return; const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), c = from.cloneNode(true); c.querySelectorAll('[id]').forEach(x => x.removeAttribute('id'));
  const src = from.querySelector('textarea'), ta = c.querySelector('textarea'); if (src && ta) ta.value = src.value; c.classList.add('flying'); Object.assign(c.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px' }); document.body.append(c);
  const x = b.left + b.width / 2 - a.left - a.width / 2, y = b.top + b.height / 2 - a.top - a.height / 2;
  c.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-10px) rotate(-1deg)', opacity: 1, offset: .45 }, { transform: `translate(${x}px,${y}px) scale(.08) rotate(6deg)`, opacity: .2 }], { duration: 950, easing: 'cubic-bezier(.5,0,.3,1)' }).onfinish = () => { c.remove(); to.classList.remove('got'); void to.offsetWidth; to.classList.add('got'); };
}
/* ночь опускается на карту, пока идёт ход; с новым днём её сменяет рассвет */
function dayNight(k) { const m = $('#mapwrap'); m.classList.remove('dusk', 'dawn'); if (k && !stillMode()) { void m.offsetWidth; m.classList.add(k); if (k === 'dawn') setTimeout(() => m.classList.remove('dawn'), 2300); } }
function renderTop() {
  rulerUI(); renderStocks();
  const K = S.player_known;
  METRICS.forEach(m => {
    const d = $('#m-' + m.k), v = K.metrics[m.k], note = (K.metric_notes || {})[m.k];
    d.title = [m.tip, note].filter(Boolean).join(' ');
    const prev = S.ui.prevKnown && S.ui.prevKnown[m.k];
    const show = x => { $('.mv', d).textContent = (note ? '≈\u2009' : '') + Math.round(x) + m.u; }, was = moveOld(m.k, v);
    if (was == null) { if (!d.dataset.run) show(v); } else { d.dataset.run = 1; tween(was, v, 900, show, () => { delete d.dataset.run; show(S.player_known.metrics[m.k]); }); floatUp(d, v - was, m.u); }
    const md = $('.md', d), diff = prev == null ? 0 : Math.round(v - prev);
    md.textContent = diff ? (diff > 0 ? '▲' : '▼') + Math.abs(diff) : '';
    md.className = 'md' + (diff > 0 ? ' up' : diff < 0 ? ' dn' : '');
    const n = Math.round(clamp(v / m.max * 10, 0, 10)), lo = m.k === 'treasury' ? v < 15 : v < 35, hi = m.k === 'treasury' ? v >= 40 : v >= 65;
    d.querySelectorAll('.bar i').forEach((b, i) => b.classList.toggle('on', i < n));
    d.classList.toggle('lo', lo); d.classList.toggle('hi', hi);
  });
  const c = $('#cdate'), day = t => { const D = new Date(t); c.textContent = ''; c.append(el('b', '', String(D.getUTCDate())), el('span', '', fmtDate(new Date(t).toISOString()).replace(/^\d+\s*/, '')), el('small', '', ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'][D.getUTCDay()])); $('#ctime').textContent = fmtTime(new Date(t).toISOString()); };
  const now = Date.parse(S.clock), old = moveOld('clock', now);
  /* дни пролистываются, как на настольном календаре */
  if (old == null || old > now) { if (!c.dataset.run) day(now); } else { let last = ''; c.dataset.run = 1; tween(old, now, Math.min(1500, 500 + (now - old) / 864e5 * 90), t => { const k = new Date(t).toISOString().slice(0, 10); if (k === last) { $('#ctime').textContent = fmtTime(new Date(t).toISOString()); return; } last = k; day(t); c.classList.remove('leaf'); void c.offsetWidth; c.classList.add('leaf'); }, () => { delete c.dataset.run; day(Date.parse(S.clock)); }); }
}


/* карта, режимы и инспектор — см. inspector.js и map.js */

/* ---------- окна ---------- */
/* окно: по центру с затемнением, или (side) — выдвижная панель слева во всю высоту, карта рядом остаётся живой */
function openWin(build, opt) {
  const box = $('#winbox'), ov = $('#overlay'); box.textContent = ''; box.classList.remove('via-man', 'via-post', 'via-wire', 'via-hid', 'via-hand'); build(box);
  const side = !!(opt && opt.side);
  ov.classList.toggle('side', side); document.body.classList.toggle('lside-open', side);
  ov.hidden = false; ov.classList.remove('in'); void ov.offsetWidth; ov.classList.add('in');
}
function closeWin() {
  const ov = $('#overlay'); if (ov.hidden) return;
  ov.classList.remove('in'); document.body.classList.remove('lside-open');
  clearTimeout(closeWin.t); closeWin.t = setTimeout(() => { if (!ov.classList.contains('in')) ov.hidden = true; }, 260);
}
/* ---------- настройки: новая игра и режим разработчика ----------
   Режим разработчика хранится отдельно от партии и переживает новую игру. */
const DEV_KEY = 'senegal1961_dev';
const devOn = () => { try { return localStorage.getItem(DEV_KEY) === '1'; } catch (e) { return false; } };
function setDev(on) { try { localStorage.setItem(DEV_KEY, on ? '1' : '0'); } catch (e) { } document.body.classList.toggle('dev', on); if (!on) S.ui.step = 'event'; else if (S.ui.step === 'year') S.ui.step = 'month'; if (!on && debugOn) toggleDebug(); buildTime(); renderTime(); save(); }
async function devSkip(years) {
  if (busy) return; closeWin();
  const d = new Date(S.clock); d.setUTCFullYear(d.getUTCFullYear() + years);
  S.ui.prevStep = S.ui.step === 'to' ? S.ui.prevStep : S.ui.step; S.ui.step = 'to'; S.ui.target = d.toISOString(); renderTime();
  await advance();
}
/* новый ключ: вид «1961» стал основным, прежний выбор в браузере больше не держит старую карту */
const MST_KEY = 'senegal1961_mapstyle2';
const MAP_STYLES = ['Прежний (светлее)', 'Чуть темнее', 'Темнее', 'Ночь: вся карта темнее', 'Глубокий океан', 'Приглушённые цвета', 'Тёплый сумрак', 'Контраст: тёмная заливка, яркие реки', '1961 (основной)'];
const mapStyle = () => { let v = 8; try { const x = localStorage.getItem(MST_KEY); if (x != null && x !== '') v = +x; } catch (e) { } return v >= 0 && v < MAP_STYLES.length ? v : 8; };
function applyMapStyle() { const c = document.documentElement.classList; for (let i = 1; i < MAP_STYLES.length; i++) c.toggle('mst-' + i, mapStyle() === i); if (typeof applyMapFont === 'function') applyMapFont(); if (GEO_DATA) MapView.restyle(); }
function openSettings() {
  openWin(box => {
    box.append(winHead('Настройки', 'ход № ' + S.turn + ' · ' + fmtDT(S.clock)));
    const wb = el('div', 'wb'); box.append(wb);
    const sec = (t) => { const s = el('section', 'setsec'); s.append(el('h6', '', t)); wb.append(s); return s; };
    const g = sec('Игра');
    const row = el('div', 'setrow'); row.append(el('span', '', 'Начать с утра 12 июня 1961 года. Текущая партия сотрётся.'));
    const ng = el('button', 'btn danger', 'Новая игра'); ng.type = 'button'; let armed = false;
    ng.onclick = () => {
      if (!armed) { armed = true; ng.textContent = 'Точно? Нажмите ещё раз'; setTimeout(() => { armed = false; ng.textContent = 'Новая игра'; }, 3500); return; }
      S = newGame(); setTimeout(openingEvent, 1600); WorldSim.restore(); settleWars(); staffView = 'main'; closeWin(); closeInspector(); if (GEO_DATA) MapView.setMode(mapMode()); renderAll(); renderChat(); renderNewsBadge(); save();
    };
    row.append(ng); g.append(row);
    /* прежнее меню лежит рядом на сайте и открывает ту же партию */
    if (/github\.io$|^localhost$/.test(location.hostname)) { const ov = el('div', 'setrow'); ov.append(el('span', '', 'Партия продолжится с того же места.')); const o = el('button', 'btn', 'Прежнее меню'); o.type = 'button'; o.onclick = () => { save(); location.href = 'old/'; }; ov.append(o); g.append(ov); }
    /* ИИ-ведущий: подключение здесь, а не в штабе */
    const ai = sec('ИИ-ведущий');
    const ar = el('div', 'setrow'); ar.append(el('span', '', typeof aiBadgeText === 'function' ? aiBadgeText().replace(/ · (настройки|подключить ИИ)$/, '') : 'ведущий: локальный режим'));
    const ab = el('button', 'btn', 'Подключить / изменить'); ab.type = 'button'; ab.onclick = () => openAISettings();
    ar.append(ab); ai.append(ar);
    ai.append(el('p', 'dim', 'Ключ Gemini хранится только в этом браузере. Без ключа ход не делается.'));

    const mf = sec('Карта');
    const fs = document.createElement('select'); fs.className = 'setsel';
    let curF = 'cormorant'; try { curF = localStorage.getItem('senegal1961_mapfont') || curF; } catch (e) { }
    Object.keys(MAP_FONTS).forEach(k => { const o = document.createElement('option'); o.value = k; o.textContent = MAP_FONTS[k].name; fs.append(o); });
    fs.value = curF;
    const prev = el('div', 'fontprev', 'АЛЖИР · ЮГО-ЗАПАДНАЯ АФРИКА');
    const showPrev = () => { const f = MAP_FONTS[fs.value]; prev.style.fontFamily = f.css; prev.style.fontWeight = f.w; };
    fs.onchange = () => { try { localStorage.setItem('senegal1961_mapfont', fs.value); } catch (e) { } applyMapFont(); showPrev(); document.fonts && document.fonts.ready.then(() => renderMap(false)); renderMap(false); };
    showPrev();
    const fl = el('label', 'setrow'); fl.append(el('span', '', 'Шрифт названий стран'), fs); mf.append(fl, prev);
    const ms = document.createElement('select'); ms.className = 'setsel';
    MAP_STYLES.forEach((n, i) => { const o = document.createElement('option'); o.value = i; o.textContent = n; ms.append(o); });
    ms.value = mapStyle(); ms.onchange = () => { try { localStorage.setItem(MST_KEY, ms.value); } catch (e) { } applyMapStyle(); };
    const ml = el('label', 'setrow'); ml.append(el('span', '', 'Стиль карты'), ms); mf.append(ml);
    const lm = document.createElement('select'); lm.className = 'setsel';
    [['map', 'Привязаны к карте: место и размер не меняются (по умолчанию)'], ['same', 'Один размер для всех стран, место не меняется'], ['old', 'Как было: уступают значкам и сжимаются'], ['under', 'Под значками: всегда в центре, не сжимаются'], ['hide', 'Значки уступают: точка столицы под буквами прячется'], ['nudge', 'Небольшой сдвиг без сжатия']].forEach(([k, n]) => { const o = document.createElement('option'); o.value = k; o.textContent = n; lm.append(o); });
    try { lm.value = localStorage.getItem('senegal1961_lblmode') || 'map'; } catch (e) { lm.value = 'map'; }
    lm.onchange = () => { try { localStorage.setItem('senegal1961_lblmode', lm.value); } catch (e) { } renderMap(false); };
    const ll = el('label', 'setrow'); ll.append(el('span', '', 'Названия стран и значки'), lm); mf.append(ll);
    
    const kr = el('div', 'setrow'), kb = el('button', 'btn', 'Показать'); kb.type = 'button'; kb.onclick = e => { e.stopPropagation(); closeWin(); $('#mapkey').hidden = false; }; kr.append(el('span', '', 'Знаки на карте'), kb); mf.append(kr);
    const cr = sec('Фотографии');
    cr.append(el('p', 'dim', 'Архивные фотографии взяты с Викисклада (Wikimedia Commons). Мы выровняли тон и обрезали края; обработанные снимки распространяются по лицензии оригинала.'));
    /* снимки людей: и те, что уже на экране, и будущие главы стран, чья пачка ещё не загружена */
    const who = [...new Set(Object.values(REAL_PHOTO).map(x => x[1]).concat(LEADERS.map(l => l[6]).filter(Boolean)))], shots = Object.keys(PHOTOS).length + who.length + foundCredits().length;
    const cl = el('details', 'credits'); cl.append(el('summary', '', 'Авторы и лицензии: ' + shots + ' ' + plural(shots, 'снимок', 'снимка', 'снимков')));
    Object.keys(PHOTO_BY).forEach(k => { const L = Object.values(PHOTOS).filter(p => p[3] === k).map(p => p[0]); if (L.length) { const x = el('p', 'dim'); x.append(el('b', '', PHOTO_BY[k] + '. '), L.join('; ')); cl.append(x); } }); cl.append(el('p', 'dim', who.join('. ') + '.')); const fnd = foundCredits(); if (fnd.length) { const x = el('p', 'dim'); x.append(el('b', '', 'Найдены по ходу партии. ')); fnd.forEach((f, i) => { const l = el('a', '', findCredit(f)); l.href = /^https:\/\/commons\.wikimedia\.org\//.test(f.pg || '') ? f.pg : 'https://commons.wikimedia.org/'; l.target = '_blank'; l.rel = 'noopener noreferrer'; x.append(i ? '; ' : '', l); }); cl.append(x); } cr.append(cl);
    cr.append(el('p', 'dim', 'Портреты персонажей и рисунки сделаны для игры. Флаги: набор flag-icons (MIT) и Викисклад; флаги Испании, СССР, Малайи, Басутоленда, Болгарии и Танганьики 1960-х — CC BY-SA.'));
    const d = sec('Режим разработчика');
    const lab = el('label', 'setchk'); const cb = el('input'); cb.type = 'checkbox'; cb.checked = devOn();
    cb.onchange = () => { setDev(cb.checked); closeWin(); openSettings(); };
    lab.append(cb, el('span', '', 'Включить режим разработчика')); d.append(lab);
    d.append(el('p', 'dim', 'В режиме разработчика — инструменты для проверки: срок хода, отладка, истинная карта, сохранения, события, показатели.'));
    if (!devOn()) return;
    const tools = el('div', 'devgrid');
    const btn = (label, fn, title) => { const b = el('button', 'btn', label); b.type = 'button'; if (title) b.title = title; b.onclick = fn; tools.append(b); };
    btn(debugOn ? 'Скрыть панель отладки' : 'Панель отладки', () => { toggleDebug(); closeWin(); }, 'Истинное состояние мира, скрытый журнал, очередь приказов (то же, что Ctrl+Shift+G)');
    btn('За кулисами', () => openBackstage(), 'Что происходит за спиной игрока: скрытый журнал, поступки людей, ответы ведущего');
    btn(showTruth ? 'Выключить истинную карту' : 'Истинная карта', () => { setTruthMap(!showTruth); closeWin(); }, 'Показать на карте то, чего штаб не знает');
    btn('Скачать сохранение', () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })); a.download = 'senegal1961_' + S.clock.slice(0, 10) + '.json'; a.click(); });
    btn('Загрузить сохранение', () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = async () => { try { const st = migrateState(JSON.parse(await i.files[0].text())); if (!st) throw new Error('старая или чужая версия'); S = st; WorldSim.restore(); settleWars(); closeWin(); renderAll(); renderChat(); renderNewsBadge(); save(); } catch (e) { alertLine('Не удалось загрузить: ' + str(e && e.message, 80)); } }; i.click(); });
    d.append(tools);
    /* события: вызвать окно события вручную */
    d.append(el('h4', 'devh', 'События'));
    const evt = el('div', 'devgrid');
    const eb = (label, fn, title) => { const b = el('button', 'btn', label); b.type = 'button'; if (title) b.title = title; b.onclick = fn; evt.append(b); };
    eb('Конец войны', () => { closeWin(); queueEvent({ t: S.clock, title: 'Война окончена', text: 'Последние отряды сторонников Диа сложили оружие или ушли за границу. Сплошного фронта больше нет. Страна ждёт, что вы скажете дальше.', options: [{ label: 'Простить тех, кто сдался', x: 'Люди вернутся домой к семьям. Солдаты, потерявшие друзей, будут злиться.', fx: { support: 4, army: -3 } }, { label: 'Судить зачинщиков', x: 'Армия довольна. В деревнях, где их поддерживали, вас станут бояться.', fx: { army: 3, support: -3 } }, { label: 'Пока ничего не объявлять', x: 'Обе стороны будут ждать вашего слова.' }] }); showNextEvent(); }, 'Проба окна: как оно выглядит после окончания войны');
    eb('Событие от ведущего', async () => {
      closeWin(); if (!AI) { aiFail('Gemini не подключён: событие от ведущего не придумать.', true); return; }
      setBusy(true, 'Gemini придумывает событие…');
      try { const e = await aiEvent(); if (e && e.title) { queueEvent({ t: S.clock, title: str(e.title, 80), text: str(e.text, 1100), terms: normTerms(e.terms), options: normOpts(e.options) }); showNextEvent(); } }
      catch (er) { aiFail(str(er && er.message, 200), true); } finally { setBusy(false); save(); }
    }, 'Ведущий сам придумывает поворотное событие из текущей обстановки');
    d.append(evt);
    /* показатели: правка вручную, чтобы проверить поведение мира */
    const mt = el('div', 'devmet'), Wm = S.world_truth.metrics;
    [['treasury', 'Казна'], ['support', 'Поддержка'], ['stability', 'Порядок'], ['army', 'Дух войск']].forEach(([k, l]) => {
      const lb = el('label', ''); const i = el('input'); i.type = 'number'; i.value = Math.round(Wm[k]); i.min = 0; i.max = k === 'treasury' ? 999 : 100;
      i.onchange = () => { const v = Math.max(0, Math.min(+i.max, +i.value || 0)); Wm[k] = v; if (S.player_known.metrics) S.player_known.metrics[k] = v; renderTop(); save(); };
      lb.append(el('span', '', l), i); mt.append(lb);
    });
    d.append(el('h6', '', 'Показатели (истинные)'), mt);
    const ev = el('div', 'devgrid');
    const st = (S.world_truth.enemy || {});
    ev.append(el('p', 'dim', 'Противник: сила ' + (st.pyramid_level == null ? '—' : st.pyramid_level) + ', удача ' + (Math.round((st.fortune || 0) * 100) / 100) + (st.defeated ? ', разбит ' + fmtDate(st.defeated) : '') + (st.victorious ? ', победил ' + fmtDate(st.victorious) : '') + '. Новостей мира: ' + (S.news || []).length + '.'));
    d.append(ev);
  });
}
/* истинная карта: пока включена, над картой висит плашка с кнопкой «выключить» */
function setTruthMap(on) {
  showTruth = on; if (GEO_DATA) MapView.setTruth(on);
  let p = document.getElementById('truthPill');
  if (on && !p) { p = el('button', '', 'Истинная карта включена · выключить'); p.id = 'truthPill'; p.type = 'button'; p.onclick = () => setTruthMap(false); document.body.append(p); }
  if (!on && p) p.remove();
  if (debugOn) renderDebug();
}
function alertLine(t) { pushMsg({ kind: 'sys', text: t }); }
/* ---------- лента новостей: то, что известно всему миру ---------- */
const NEWS_KIND = { war: 'война', coup: 'переворот', crisis: 'кризис', milestone: 'веха', diplomacy: 'дипломатия' };
function renderNewsBadge() { if (S) renderStaffTabs(); }
function openNews() { openTab('world'); }
/* «За кулисами» (режим разработчика): читаемый вид того, что ведущий и люди делают за спиной игрока */
let bsTab = 'log';
function openBackstage() {
  const SEEN = { HIDDEN: ['скрыто', 'bs-h'], REPORT: ['дошло донесением', 'bs-r'], RUMOR: ['дошло слухом', 'bs-u'] };
  openWin(box => {
    box.append(winHead('За кулисами', 'режим разработчика: игроку это не видно'));
    const tabs = el('div', 'bs-tabs');
    [['log', 'Скрытый журнал'], ['npc', 'Люди'], ['chron', 'Летопись'], ['ai', 'Ответы ведущего']].forEach(([k, l]) => { const b = el('button', 'btn' + (bsTab === k ? ' on' : ''), l); b.type = 'button'; b.onclick = () => { bsTab = k; openBackstage(); }; tabs.append(b); });
    const wb = el('div', 'wb bs'); box.append(tabs, wb);
    if (bsTab === 'log') {
      const L = (S.hidden_log || []).slice().reverse();
      wb.append(el('p', 'dim', 'Всего записей: ' + L.length + ' (хранятся последние 400). Сюда пишут ведущий (hidden_log_add), поступки людей и механика фронта.'));
      let day = '';
      L.forEach(h => {
        const d = fmtDate(h.t); if (d !== day) { day = d; wb.append(el('h6', 'bs-day', d)); }
        const r = el('div', 'bs-row'); r.append(el('span', 'bs-t', fmtDT(h.t).replace(/^.*?(\d\d:\d\d)$/, '$1')));
        const src = h.who ? 'человек' : /^(Рубеж|Зона|Инвариант|Механика)/.test(h.what) ? 'механика' : 'ведущий';
        r.append(el('span', 'bs-src', src));
        if (h.seen && SEEN[h.seen]) r.append(el('span', 'bs-tag ' + SEEN[h.seen][1], SEEN[h.seen][0]));
        r.append(el('span', 'bs-w', h.what)); wb.append(r);
      });
      if (!L.length) wb.append(el('p', 'dim', 'Пока пусто: сделайте ход.'));
    } else if (bsTab === 'npc') {
      const N = S.world_truth.npcs || {};
      Object.keys(N).forEach(id => {
        const n = N[id], c = el('div', 'bs-card');
        c.append(el('h4', '', (n.name || id) + (n.alive === false || n.status === 'мёртв' ? ' — мёртв' : '')));
        const kv = (k, v) => { if (v == null || v === '' || (Array.isArray(v) && !v.length)) return; const d = el('div', 'bs-kv'); d.append(el('b', '', k + ': '), el('span', '', Array.isArray(v) ? v.join('; ') : typeof v === 'object' ? JSON.stringify(v) : String(v))); c.append(d); };
        kv('роль', n.role); kv('сторона', n.faction); kv('где', n.location); kv('отношение к Сарру', n.attitude_to_sarr); kv('готовность предать', n.betrayal_readiness); kv('цели', n.goals); kv('страхи', n.fears); kv('нити', n.threads); kv('план', n.plan ? n.plan.join(' → ') : null); kv('манера речи', n.voice); kv('давняя память', n.memory_old); kv('помнит', (n.memory || []).slice(-8).map(x => fmtDate(x.t) + ': ' + x.text));
        const lg = (n.log || []).slice(-6).reverse();
        if (lg.length) { c.append(el('div', 'bs-sub', 'Последние поступки')); lg.forEach(x => { const r = el('div', 'bs-row'); r.append(el('span', 'bs-t', fmtDate(x.t))); if (SEEN[x.seen_as]) r.append(el('span', 'bs-tag ' + SEEN[x.seen_as][1], SEEN[x.seen_as][0])); r.append(el('span', 'bs-w', x.what + (x.why ? ' — зачем: ' + x.why : ''))); c.append(r); }); }
        else c.append(el('div', 'dim', 'Поступков ещё нет.'));
        wb.append(c);
      });
    } else if (bsTab === 'chron') {
      const C = S.chronicle || { old: '', lines: [] };
      wb.append(el('p', 'dim', 'Память мира: строка за каждый ход; когда строк больше 40, ведущий сам сжимает старые в «давнее».'));
      if (C.old) { wb.append(el('h6', 'bs-day', 'Давнее (сжато)')); wb.append(el('p', '', C.old)); }
      (C.lines || []).slice().reverse().forEach(x => { const r = el('div', 'bs-row'); r.append(el('span', 'bs-t', fmtDate(x.t)), el('span', 'bs-w', x.text)); wb.append(r); });
      const M = S.motifs || {}; const ks = Object.keys(M).sort((a, b) => M[b].n - M[a].n);
      if (ks.length) { wb.append(el('h6', 'bs-day', 'Сыгранные сюжетные ходы')); wb.append(el('p', '', ks.map(k => k + ' ×' + M[k].n).join(', '))); }
      if (!C.old && !(C.lines || []).length) wb.append(el('p', 'dim', 'Пока пусто: сделайте ход с Gemini.'));
    } else {
      const A = (window.DEV_AI || []).slice().reverse();
      wb.append(el('p', 'dim', 'Последние ответы Gemini в этой вкладке (после перезагрузки страницы список пуст). Видно, сколько ведущий пишет за ход и что из этого игроку не показано.'));
      if (!A.length) wb.append(el('p', 'dim', 'Пока нет: сделайте ход с подключённым Gemini.'));
      A.forEach(a => {
        let obj = null; try { obj = extractJSON(a.text); } catch (e) { }
        const det = document.createElement('details'); det.className = 'bs-ai';
        const keys = obj && typeof obj === 'object' ? Object.keys(obj).map(k => k + (Array.isArray(obj[k]) ? ' ×' + obj[k].length : '')).join(', ') : '';
        det.append(el('summary', '', fmtDT(a.at) + ' · ' + a.role + ' · запрос ' + Math.round(a.plen / 1000) + ' тыс. знаков, ответ ' + Math.round(a.text.length / 100) / 10 + ' тыс.' + (keys ? ' · ' + keys : '')));
        det.append(el('pre', '', obj ? JSON.stringify(obj, null, 1) : a.text)); wb.append(det);
      });
    }
  });
}
function winHead(title, sub, flag, pic) {
  const h = el('div', 'wh' + (pic ? ' haspic' : '')); if (pic) h.append(picEl(pic));
  if (flag) { const f = el('div', 'flagsm'); f.innerHTML = flagSVG(); h.append(f); }
  const t = el('h3', '', title); if (sub) t.append(el('small', '', sub));
  const x = el('button', 'wx', '×'); x.onclick = closeWin; x.setAttribute('aria-label', 'Закрыть окно');
  h.append(t, x); return h;
}
function relLine(t, rel) { const d = el('div', 'ln'), m = /^([^:.]{3,24}):\s*/.exec(t); const p = el('span', 'lt'); if (m) { p.append(el('b', '', m[1])); t = t.slice(m[0].length); t = t.charAt(0).toUpperCase() + t.slice(1); } p.append(document.createTextNode(t)); d.append(p); if (rel) d.append(relMeter(rel)); return d; }

/* верх карточки: сцена, человек на цвете своей стороны, крупное имя */
function dossierHead(title, sub, o) {
  const h = el('div', 'dhead c-' + (o.col || 'indigo')); h.append(picEl(o.pic || 'desk'));
  if (o.cut) { const im = el('img', 'cut'); im.alt = ''; im.src = o.cut; im.onerror = () => im.remove(); h.append(im); }
  const t = el('div', 'plate'); t.append(el('b', '', title)); if (sub) t.append(el('small', '', sub));
  const x = el('button', 'wx', '×'); x.type = 'button'; x.onclick = closeWin; x.setAttribute('aria-label', 'Закрыть окно');
  h.append(t, x); return h;
}
function openCountry() { closeWin(); openLand(true); }

function openEnemy() {
  const E = S.player_known.enemy, M = S.player_known.map;
  openWin(box => {
    box.append(dossierHead(E.leader.name, E.leader.title + ' · ' + E.leader.age + ' · данные на ' + E.updated, { cut: cutoutFor('mamadou_dia'), col: 'lat', pic: 'savanna' }));
    const b = el('div', 'wb');
    const info = el('div', 'lead');
    E.leader.lines.forEach(l => { const p = el('p', '', l.t); if (l.rel) p.append(el('em', '', ' — ' + l.rel)); info.append(p); });
    b.append(info);

    const s1 = el('div', 'sec'); s1.append(el('h5', '', 'Оценки'));
    E.assessments.forEach(a => { const d = el('div', 'ln'); const k = el('span', 'k', a.k), v = el('span', '', a.v); d.append(k, v, el('span', 'rel', a.rel)); s1.append(d); });
    b.append(s1);

    const s2 = el('div', 'sec'); s2.append(el('h5', '', 'На карте'));
    const inote = el('p', '', (M.political || {}).intel_note || 'Линия известна только по докладам.');
    inote.style.cssText = 'font-size:13px;margin:4px 0;color:#bfc3be';
    s2.append(inote); b.append(s2);

    const row = el('div'); row.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin-top:16px';
    const a = el('button', 'btn', 'Запросить разведку по сектору'); a.onclick = () => prefill('Камара, что нового по юго-востоку и по окружению Диа? Отделите проверенное от слухов.');
    const c = el('button', 'btn', 'Предложить переговоры'); c.onclick = () => prefill('Конате, передайте парламентёру: я готов выслушать Диа; условия — только после проверки письма; огня первыми не открывать.');
    row.append(a, c); b.append(row); box.append(b);
  });
}

/* ---------- отладка (скрыто в игре) ---------- */
function toggleDebug() {
  debugOn = !debugOn; const d = $('#dbg'); d.hidden = !debugOn;
  if (debugOn) renderDebug(); else setTruthMap(false);
}
function renderDebug() {
  const d = $('#dbg'); d.textContent = '';
  d.append(el('div', 'dh', 'ВНУТРЕННЕЕ СОСТОЯНИЕ ВЕДУЩЕГО — в игре скрыто от игрока (Ctrl+Shift+G)'));
  const tabs = el('div', 'dt');
  [['truth', 'world_truth'], ['npcs', 'Карточки NPC'], ['log', 'hidden_log'], ['known', 'player_known'], ['q', 'Очередь'], ['inv', 'INVARIANT_CHECK']].forEach(([k, l]) => {
    const b = el('button', dbgTab === k ? 'on' : '', l); b.onclick = () => { dbgTab = k; renderDebug(); }; tabs.append(b);
  });
  const tg = el('button', showTruth ? 'on' : '', 'Истинная карта (поверх)'); tg.onclick = () => { setTruthMap(!showTruth); renderDebug(); };
  tabs.append(tg); d.append(tabs);
  let data;
  if (dbgTab === 'truth') { data = clone(S.world_truth); delete data.npcs; }
  else if (dbgTab === 'npcs') data = S.world_truth.npcs;
  else if (dbgTab === 'log') data = S.hidden_log.map(h => fmtDT(h.t) + ' — ' + h.what);
  else if (dbgTab === 'known') data = S.player_known;
  else if (dbgTab === 'inv') data = invariantCheck();
  else data = { orders: S.pending, delayed_reports: S.mapQueue || [] };
  d.append(el('pre', '', JSON.stringify(data, null, 1)));
}

/* ---------- штаб ----------
   Пять разделов: «Сводка» (итог хода, что ждёт решения, главное за ход, папка), «Донесения» (лента с отбором по
   отправителю и закладками), «Люди» (карточки и отдельный разговор с каждым), «Приказы» (запись по разделам,
   очередь и исполнение прошлых) и «Ведущий» (вне игры). Названия мест в тексте ведут на карту. */
const TAB_KINDS = { inbox: ['sum', 'disp', 'sys', 'ask'], talk: ['me', 'npc'], gm: ['meooc', 'gm'] };
const tabOf = m => m.tab || Object.keys(TAB_KINDS).find(t => TAB_KINDS[t].includes(m.kind)) || 'inbox';
/* места, известные карте: точки Сенегала и города Африки; ищем по основе слова, чтобы ловить падежи */
let placeRx = null, placeMap = null;
function places() {
  if (placeRx) return placeRx;
  placeMap = {};
  const add = (name, lon, lat) => {
    if (!name || !isFinite(lon) || !isFinite(lat) || name.length < 4) return;
    const base = String(name).replace(/\s*\(.*$/, '');
    const stem = base.length > 5 && /[аяеоы]$/i.test(base) ? base.slice(0, -1) : base;
    if (!placeMap[stem]) placeMap[stem] = [lon, lat, base];
  };
  try { const M = (S.player_known.map.political || {}).markers || {}; Object.keys(M).forEach(k => { const m = M[k]; if (m && m.kind !== 'outpost') add(m.name, m.lon, m.lat); }); } catch (e) { }
  if (typeof AFRICA_CITIES !== 'undefined') AFRICA_CITIES.forEach(c => add(c[0], c[1], c[2]));
  const keys = Object.keys(placeMap).sort((x, y) => y.length - x.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  placeRx = keys.length ? new RegExp('(' + keys.join('|') + ')[а-яё]{0,3}', 'g') : /$^/;
  return placeRx;
}
/* текст с местами-ссылками: щелчок показывает место на карте */
/* словарик: непонятные названия и сокращения в донесениях — при наведении короткое пояснение (только общеизвестное) */
const GLOSS_BASE = {
  'УПА': 'Союз народов Анголы (UPA): повстанческое движение на севере Анголы, восстание против португальцев с марта 1961.',
  'ФНО': 'Фронт национального освобождения Алжира: ведёт войну за независимость против Франции с 1954.',
  'ОАС': 'Организация секретной армии: подпольная организация французских сторонников «французского Алжира», создана в 1961.',
  'ООН': 'Организация Объединённых Наций.',
  'Касабланкская группа': 'Объединение «радикальных» африканских государств (Гана, Гвинея, Мали, Марокко, Египет и др.), 1961.',
  'Монровийская группа': 'Объединение «умеренных» африканских государств, сложилось на конференции в Монровии в мае 1961.'
};
function glossary() { return Object.assign({}, GLOSS_BASE, (typeof S !== 'undefined' && S && S.glossary) || {}); }
function glossText(node, t) {
  const G = glossary(), keys = Object.keys(G).filter(k => k.length > 1).sort((a, b) => b.length - a.length);
  if (!keys.length) { node.append(t); return; }
  const rx = new RegExp('(^|[^А-Яа-яЁёA-Za-z])(' + keys.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![А-Яа-яЁёA-Za-z])', 'g');
  let i = 0, m;
  while ((m = rx.exec(t))) {
    const st = m.index + m[1].length; if (st > i) node.append(t.slice(i, st));
    const sp = el('span', 'gl', m[2]); sp.title = G[m[2]]; sp.tabIndex = 0; node.append(sp); i = st + m[2].length;
  }
  if (i < t.length) node.append(t.slice(i));
}
function richText(tag, text) {
  const p = el(tag, ''); const t = String(text == null ? '' : text), rx = places();
  let i = 0, m; rx.lastIndex = 0;
  while ((m = rx.exec(t))) {
    const prev = m.index ? t[m.index - 1] : ' ';
    if (/[А-Яа-яЁё\-]/.test(prev)) continue;
    const pl = placeMap[m[1]]; if (!pl) continue;
    if (m.index > i) glossText(p, t.slice(i, m.index));
    const a = el('button', 'plink', m[0]); a.type = 'button'; a.title = 'Показать на карте: ' + pl[2];
    a.onclick = ev => { ev.stopPropagation(); MapView.focus(pl[0], pl[1], 160); if (window.innerWidth < 760) openChat(false); };
    p.append(a); i = m.index + m[0].length;
  }
  if (i < t.length) glossText(p, t.slice(i));
  return p;
}
/* «переслать»: как в мессенджере — сообщение уходит ведущему или одному из людей, с цитатой; кнопка видна при наведении */
function fwdQuote(m) {
  const src = m.from || m.who || (m.kind === 'sum' ? 'Итог хода' : ''), txt = String(m.headline ? m.headline + '. ' : '') + String(m.text || '');
  return '«' + (txt.length > 160 ? txt.slice(0, 160) + '…' : txt) + '»' + (src ? ' (' + src + ')' : '') + ' — ';
}
function closeFwd() { const o = document.getElementById('fwdmenu'); if (o) o.remove(); }
function askBtn(m) {
  const b = el('button', 'askgm'); b.type = 'button'; b.title = 'Переслать'; b.setAttribute('aria-label', 'Переслать');
  b.innerHTML = Ic('fwd');
  b.onclick = ev => {
    ev.stopPropagation(); closeFwd();
    const menu = el('div', 'fwdmenu'); menu.id = 'fwdmenu'; menu.append(el('div', 'fwh', 'Переслать'));
    const fill = () => { const inp = $('#chatin'); inp.value = fwdQuote(m); inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); };
    const open = id => { talkTo(id); fill(); };
    /* сетка лиц: все, кому можно переслать, — компактно, по группам */
    const tile = (grid, label, title, av, fn) => { const x = el('button', 'fwt'); x.type = 'button'; x.title = title || label; x.append(av, el('span', '', label)); x.onclick = e2 => { e2.stopPropagation(); closeFwd(); fn(); }; grid.append(x); };
    const sec = name => { if (name) menu.append(el('div', 'fws', name)); const g = el('div', 'fwg'); menu.append(g); return g; };
    const g0 = sec('');
    tile(g0, 'Ведущий', 'Ведущему — вопрос вне игры', icAv('gm'), () => { setStaffTab('gm'); fill(); });
    tile(g0, 'Весь штаб', 'Общее совещание', icAv('people', 'palm'), () => open(''));
    const GRN = [['own', 'Ваши люди'], ['net', "Сеть L'Unité"], ['enemy', 'Противник'], ['foreign', 'Иностранцы'], ['state', 'Страны']];
    const all = chatList();
    GRN.forEach(([gk, gn]) => {
      const items = all.filter(c => c.grp === gk); if (!items.length) return;
      const g = sec(gn);
      items.forEach(c => tile(g, c.p ? (/[()]/.test(surname(c.name)) ? (c.short || c.name.split(/\s+/)[0]) : surname(c.name)) : c.name, c.name + (c.sub ? ' — ' + c.sub : ''), chatAv(c), () => open(c.id)));
    });
    document.body.append(menu);
    const r = b.getBoundingClientRect(), H = Math.min(menu.scrollHeight, window.innerHeight * 0.6);
    menu.style.left = Math.max(8, Math.min(window.innerWidth - 348, r.right - 340)) + 'px';
    menu.style.top = (r.bottom + 4 + H > window.innerHeight ? Math.max(8, r.top - 4 - H) : r.bottom + 4) + 'px';
    setTimeout(() => document.addEventListener('click', closeFwd, { once: true }), 0);
  };
  return b;
}
function msgEl(m, opt) {
  opt = opt || {};
  const d = el('div', 'msg ' + (m.kind === 'disp' ? 'disp' : m.kind));
  if (m.kind === 'sum') {
    const h = el('div', 'mh'); h.append(el('span', '', 'Итог хода · ' + fmtDT(m.time)));
    h.append(askBtn(m));
    const pc = picEl(m.pic || pictureFor({ title: m.headline, text: m.text, topic: m.topic }));
    d.append(pc, h); if (m.headline) d.append(el('b', 'shl', m.headline)); d.append(richText('p', m.text));
  } else if (m.kind === 'disp') {
    const h = el('div', 'mh'); h.append(el('span', '', (m.channel ? m.channel + ' · ' : '') + m.from + ' · ' + (opt.date ? fmtDT(m.time) : fmtTime(m.time))));
    const r = el('span', 'mr'); if (m.rel) r.append(el('span', 'rel', m.rel)); r.append(askBtn(m)); h.append(r);
    d.append(h, richText('p', m.text));
  } else if (m.kind === 'npc') {
    const from = npcIdByName(m.who);
    if (from && portraitFor(from) && m.thr !== from) { d.classList.add('face'); const av = avatar({ id: from, name: m.who }); av.classList.add('click'); av.title = 'Профиль'; av.onclick = e => { e.stopPropagation(); miniProfile(from, av); }; d.append(av); }
    const h = el('div', 'mh', m.who || 'Штаб'), tg = sideTag(from), N = from && (S.world_truth.npcs || {})[from]; if (tg) h.append(tg); if (m.time) h.append(el('time', '', fmtTime(m.time))); h.append(askBtn(m));
    if (N && N.role && m.thr !== from) { d.append(h, el('small', 'mrole', N.role), richText('p', m.text)); return d; }
    d.append(h, richText('p', m.text));
  } else if (m.kind === 'me') {
    d.append(el('div', 'mh', 'Сарр' + (m.to && !opt.thread ? ' → ' + m.to : '') + ' · ' + fmtTime(m.time)), el('p', '', m.text));
  } else if (m.kind === 'meooc') {
    d.append(el('div', 'mh', 'Вы → ведущему'), el('p', '', m.text));
  } else if (m.kind === 'gm') {
    d.append(el('div', 'mh', 'Ведущий (вне игры)'), el('p', '', m.text));
  } else if (m.kind === 'ask') {
    d.append(el('div', 'mh', 'Ждёт вашего решения'), richText('p', m.text));
  } else d.append(richText('p', m.text));
  return d;
}
/* кто сейчас доступен для разговора: штаб и окружение, известные игроку */
function rosterList() {
  const N = (S.world_truth && S.world_truth.npcs) || {};
  const out = [{ id: '', name: 'Весь штаб', role: 'кто знает — тот и ответит' }];
  Object.keys(N).forEach(id => { const n = N[id]; if (!n || !n.name || n.hidden || n.alive === false || n.status === 'мёртв') return; out.push({ id, name: n.name, role: n.role || '', loc: n.location || '' }); });
  return out;
}
function talkName() { const p = rosterList().find(x => x.id === (S.ui.talkTo || '')); return p ? p.name : 'Весь штаб'; }
const surname = n => String(n || '').split(/\s+/).slice(-1)[0];
/* фамилия целым словом: «Ба» не должно находиться в «Бадиан» */
const hasSurname = (t, n) => { const w = surname(n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); return !!w && new RegExp('(^|[^А-Яа-яЁё])' + w + '(?![а-яё])').test(String(t || '')); };
/* разговор с одним человеком: его реплики и обращения к нему */
function threadOf(id) {
  const p = rosterList().find(x => x.id === id), nm = p ? p.name : '';
  return S.chat.filter(m => {
    if (m.kind !== 'me' && m.kind !== 'npc' && !(m.kind === 'sys' && m.tab === 'talk')) return false;
    if (m.thr != null) return m.thr === (id || '*');
    if (m.kind === 'me') return id ? m.to === nm : !m.to;
    if (m.kind === 'npc') return id ? hasSurname(m.who, nm) : !rosterList().some(x => x.id && hasSurname(m.who, x.name));
    return !id;
  });
}
const initials = n => n.split(/\s+/).map(w => w.replace(/[^А-ЯA-ZЁа-яa-zё]/g, '')[0] || '').slice(0, 2).join('').toUpperCase();
function avatar(p) {
  const nid = p.id && (S.world_truth.npcs || {})[p.id] ? p.id : npcIdByName(p.id) || p.id;
  const i = el('i', 'av c-' + (nid ? SIDE_COL[grpOf(nid)] || 'palm' : 'indigo'), p.id ? initials(p.name) : ''); if (!p.id) i.innerHTML = Ic('people');
  const real = REAL_PHOTO[nid], src = real ? real[0] || PACK_OF[nid] : cutoutFor(nid); if (real) i.classList.add('real');
  const fi = PERSON_ISO[nid], fl = fi && flagEl(fi); if (fl) { i.classList.add(src ? 'hasflag' : 'flagav'); if (!src) i.textContent = ''; i.append(fl); }
  if (src) { i.classList.add('cutav'); const im = el('img'); im.alt = ''; im.onerror = () => { im.remove(); i.classList.remove('cutav'); }; imgSrc(im, real ? nid : '', src); i.append(im); }
  return i;
}
const icAv = (n, col) => { const i = el('i', 'av ic-av c-' + (col || 'indigo')); i.innerHTML = Ic(n); return i; };
/* чем пришло донесение: телеграмма, радио, курьер, слух */
function channelIcon(ch) { const c = String(ch || '').toLowerCase(); return /радио|рация/.test(c) ? 'radio' : /слух|молв/.test(c) ? 'rumor' : /телегр|телеф|провод/.test(c) ? 'telegram' : /устн|лично|разговор/.test(c) ? 'talk' : 'courier'; }
/* насколько верить: три деления и слово. Три — видел сам или проверено, два — оценка, одно — слух */
function relMeter(rel) {
  const r = String(rel || ''), k = /слух|не провер|непровер|сомнит|противореч|предполож|мало/i.test(r) ? 1 : /подтвержд|^провер|лично|офиц|достовер|надёжн|первых рук|общеизв|доложено/i.test(r) ? 3 : 2;
  const e = el('span', 'rel3 r' + k); for (let i = 0; i < 3; i++) e.append(el('i', i < k ? 'on' : '')); e.append(el('span', '', r)); return e;
}
const pictureTopic = t => { let b = null, m = 0; Object.keys(PIC_TOPICS).forEach(k => { const n = (String(t).match(PIC_TOPICS[k][0]) || []).length; if (n > m) { m = n; b = k; } }); return b; };

/* верхняя доска: фронт, решения, приказы, новости — щелчок ведёт к нужному разделу */
function frontShare() {
  try { const L = S.player_known.map.political; if (!L || !L.ctl || typeof WarSim === 'undefined') return null; const g = WarSim.gridOf(L); return g ? WarSim.share(g) : null; } catch (e) { return null; }
}
/* ===== штаб: одна лента «что происходит» + поле ввода; справа — положение, очередь приказов, люди, кнопка хода ===== */
function enemyName() { return 'Сторонники Диа'; }
function plural(n, a, b, c) { const m = n % 100, k = n % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k > 1 && k < 5 ? b : c; }
function askText(a) { const t = String(a.text).replace(/^Жд[уё]т вашего решения:\s*/i, ''); return t.charAt(0).toUpperCase() + t.slice(1); }
function lastAsk() {
  for (let i = S.chat.length - 1; i >= 0; i--) { const m = S.chat[i]; if (m.kind === 'ask') return m.time === S.clock && !m.done ? m : null; if (m.kind === 'sum') return null; }
  return null;
}
/* ---------- что ещё не решено ----------
   Светящиеся значки на карте: каждый называет одну нерешённую вещь и открывает место, где её решают. Решили — значок гаснет */
function needsNow() {
  polState(); const L = [], add = (ic, t, x, go, red) => L.push({ ic, t, x, go, red }), K = S.player_known; if (rulerDead()) return L;
  const G = goalsNow(), P = purseNow(), out = rulerOut(), q = lastAsk(), late = addDays(S.clock, -10), post = allMail().filter(m => m.time > late && !m.answer), answered = allMail().filter(m => m.answer);
  const door = S.chat.concat(S.mail || []).filter(m => m.door === 'wait' && !doorOrder(m)).pop(); if (door) add('dip', 'Посланец ждёт ответа', doorText(door), () => doorEvent(door, true), true);
  if (q) add('order', 'Штаб ждёт решения', askText(q), () => askEvent(q, true), true);
  if (!out) {
    K.courses.map(c => [c, issueDef(c.id) || {}]).filter(([c, d]) => !issueWait(c.id) && (!c.done || c.again) && !post.concat(answered).some(m => m.letter.issue === c.id) && (c.hot || d.need && (!c.status || c.status === d.st) || dueOf(c, d) && dueLeft(dueOf(c, d)) < 11)).map(([c, d]) => { const due = dueOf(c, d); return [c, due ? dueLeft(due) : 99, issueOf(c), due]; }).sort((a, b) => a[1] - b[1]).slice(0, 3)
      .forEach(([c, n, x, due]) => add((POL_CATS.find(k => k[0] === x.c) || [])[2] || 'order', x.t + (due && n >= 0 ? (n ? ': ' + n + ' ' + daysWord(n) : ': сегодня') : ''), x.x, () => issueEvent(c, true), n < 4));
    if (!G.main) add('star', 'Нет главной цели', 'Выберите, ради чего вы правите. За каждый её этап страна получает пользу.', () => goCab('goals'));
    if (G.main && (G.picks || []).length) add('star', 'Выберите новую возможность', 'Вы прошли этап цели и можете взять одну из двух возможностей.', () => goCab('goals'));
    const foe = [G.main].concat(sideOn(G)).find(x => x && x.foe && !wayPicked(x)); if (foe) add('star', 'Вашей цели мешают', foe.foe.who + ' мешает цели «' + goalName(foe) + '». Решите, что с этим делать.', () => { goCab('goals'); goalGo(foe.id); }, true);
    if (P.dig && !digPicked(P)) add('treasury', 'Ищут ваши тайные деньги', P.dig.who + '. ' + P.dig.why, () => goCab('purse'), true);
    if (Troops.on() && Troops.armsOf(1) < 30 && !S.pending.some(p => p.trp && p.trp.k === 'arms') && !S.troops.ships.length) add('ammo', 'Армии нечем стрелять', 'Вооружения осталось на треть. Решите, где его взять.', () => { stockOpen = 't_arms'; renderStocks(); }, true);
    STOCKS.forEach(x => { const v = stockNow().v[x.id]; if (v <= x.low && !S.pending.some(p => p.stk === x.id)) add(x.ic, x.l + ': ' + Math.floor(v) + ' ' + daysWord(Math.floor(v)), x.end, () => { stockOpen = x.id; renderStocks(); }, v <= x.out); });
  }
  const mine = post.filter(m => m.door === 'in' || !m.door), say = waiting().filter(m => m.time > late);
  mine.slice(0, 2).forEach(m => add('courier', (viaOf(m) === 'hid' ? 'Записка: ' : viaOf(m) === 'wire' ? 'Телеграмма: ' : 'Письмо: ') + letName(m).split(',')[0], m.about || 'Ждёт вашего ответа.', () => { letterEvent(m, true); showNextEvent(); }));
  if (say.length) add('people', 'Вам пишут: ' + say.length, 'Люди ждут ответа в переписке.', () => say.length === 1 ? talkTo(say[0].thr) : openTab('main'));
  return L.sort((a, b) => (b.red ? 1 : 0) - (a.red ? 1 : 0)).slice(0, 7);
}
function renderNeeds() {
  const b = $('#needs'); if (!b) return; let L = []; try { L = busy ? [] : needsNow(); } catch (e) { L = []; } const was = renderNeeds.was || []; b.textContent = ''; b.hidden = !L.length;
  L.forEach(x => { const c = el('button', 'need' + (x.red ? ' red' : '') + (was.length && !was.includes(x.t) ? ' new' : '')), i = el('i'); c.type = 'button'; i.innerHTML = Ic(x.ic); c.title = x.x; c.append(i, el('span', '', x.t)); c.onclick = x.go; b.append(c); }); renderNeeds.was = L.map(x => x.t);
}
/* слева под страной — только то, что требует внимания: нет связи с ведущим, войны, вопрос без ответа */
function renderBoard() {
  const c = $('#askchip'), desk = document.body.classList.contains('chat-open') && curTab() === 'desk';
  c.hidden = true; renderNeeds();
  const n = S.pending.length, o = $('#stabs [data-t=orders] b'); if (o) o.textContent = n || '';
  renderTime();
}
/* ход не сделан: причина и что с этим делать */
function errCard() {
  const c = el('section', 'scard err'); c.append(el('h5', '', 'Ход не сделан'), el('p', 'sub', aiErr.text));
  const r = el('div', 'brow');
  if (aiErr.retry) { const a = el('button', 'act main', 'Повторить'); a.type = 'button'; a.onclick = () => advance(); r.append(a); }
  const s2 = el('button', 'act', 'Настройки ведущего'); s2.type = 'button'; s2.onclick = () => openAISettings(); r.append(s2);
  c.append(r); return c;
}
/* вопрос, который ждёт решения: ответить можно прямо здесь */
function askCard(ask) {
  const lm = letterFor(ask), c = el('section', 'askcard'), gate = lm && !lm.letterRead && lm.door !== 'in', L = answersFor(ask, lm); c.append(el('h5', '', 'Ждёт вашего решения'), richText('p', gate ? doorText(lm) : askAsks(ask, lm)));
  /* посланец ждёт: сначала принять его или нет. Письмо откроется отдельным событием */
  if (gate) {
    const w = el('div', 'evopts askopts'), no = el('p', 'ask-no'), cur = doorOrder(lm); doorOpts(lm).forEach((o, n) => { const b = choiceBtn(o, n + 1, () => { if (busy) return; if (!doorPick(lm, o.ok)) { no.textContent = 'В очереди уже 12 приказов.'; return; } renderStaff(true); renderPending(); renderBoard(); }); if (cur && !!cur.ok === !!o.ok) { b.classList.add('on'); b.setAttribute('aria-pressed', 'true'); } w.append(b); });
    c.append(w, no); if (cur) c.append(el('p', 'ask-on', cur.ok ? (roadH(lm) ? 'Посланец выедет к вам, когда вы сделаете ход.' : 'Посланец войдёт к вам, когда вы сделаете ход.') + ' Чтобы отменить, нажмите ещё раз.' : 'Посланец уедет, когда вы сделаете ход. Чтобы отменить, нажмите ещё раз.')); return c;
  }
  if (lm) { const w = el('div', 'brow ask-lt'); w.append(letterBtn(lm, 'act')); c.append(w); }
  if (L.length) { const w = el('div', 'evopts askopts'); L.forEach((o, n) => w.append(choiceBtn(o, n + 1, () => askTake(ask, o, lm)))); c.append(w); }
  const i = el('textarea'); i.rows = 2; i.id = 'askin'; i.placeholder = L.length ? 'Или решите по-своему…' : 'Ваше решение…'; i.value = askCard.draft && askCard.seq === ask.seq ? askCard.draft : '';
  i.oninput = () => { askCard.seq = ask.seq; askCard.draft = i.value; };
  const r = el('div', 'brow'), a = el('button', 'act main', 'Отдать приказ'), b = el('button', 'act', 'Обсудить со штабом'); a.type = b.type = 'button';
  a.onclick = () => { const t = i.value.trim(); if (!t) return i.focus(); addOrder(t); ask.done = true; askCard.draft = ''; save(); renderStaff(true); };
  b.onclick = () => { prefill(i.value.trim() || 'По вопросу «' + askText(ask).replace(/[?.]$/, '') + '»: что посоветуете?', ''); sendChat(); };
  r.append(a, b); c.append(i, r); return c;
}
function addOrder(t) { if (S.pending.length >= 12) return false; S.pending.push({ text: str(t, 240) }); return true; }

/* строки донесений и новостей */
/* чей человек: у своих ничего не пишем, у остальных — слово цветом стороны */
const SIDE_NAME = { was: 'служил вам', net: "сеть L'Unité", enemy: 'противник', foreign: 'иностранец' };
function sideTag(id) { const g = id && (S.world_truth.npcs || {})[id] ? grpOf(id) : ''; const k = g === 'own' ? (rulerOut() && S.world_truth.npcs[id].side !== 'own' ? 'was' : '') : g; return SIDE_NAME[k] ? el('i', 'side g-' + g, SIDE_NAME[k]) : null; }
const dispIssue = m => m.issue && !rulerOut() && polState().courses.find(c => c.id === m.issue) || null;
function dispRow(m) {
  const r = el('article', 'drow'), nid = npcIdByName(m.from), from = String(m.from || 'Штаб'), c = from.indexOf(','), g = nid ? grpOf(nid) : '';
  const f = framed(nid || '', c > 0 ? from.slice(0, c) : from), body = el('div', 'db'), h = el('div', 'dh'), w = el('div', 'dw');
  w.append(el('b', 'dfrom', c > 0 ? from.slice(0, c) : from)); const role = el('span', 'drole', c > 0 ? from.slice(c + 1).trim() : ''), sd = sideTag(nid); if (sd) { if (role.textContent) role.append(' · '); role.append(sd); } if (role.textContent) w.append(role);
  h.append(w); if (m.rel) h.append(relMeter(m.rel)); body.append(h, richText('p', m.text));
  const ft = el('div', 'dfoot'), ch = el('span', 'chn'); ch.innerHTML = Ic(channelIcon(m.channel)); ch.append(document.createTextNode(String(m.channel || 'донесение').replace(/,.*$/, '') + ', ' + (String(m.time).slice(0, 10) === String(S.clock).slice(0, 10) ? fmtTime(m.time) : fmtDT(m.time)))); ft.append(ch, askBtn(m)); if (!m.letter && !aboutFirst(m) && canRead(m)) ft.append(letterBtn(m));
  if (nid && rosterList().some(x => x.id === nid)) { const a = el('button', 'dreply', 'Ответить'); a.type = 'button'; a.onclick = () => talkTo(nid); ft.append(a); }
  if (dispIssue(m) && !issueWait(m.issue) && !busy) { const a = el('button', 'dreply'); a.type = 'button'; a.textContent = 'Решить'; a.onclick = () => issueEvent(dispIssue(m), true); ft.append(a); }
  body.append(ft); if (nid) { f.classList.add('click', 'g-' + g); f.onclick = e => { e.stopPropagation(); miniProfile(nid, f); }; }
  r.append(f, body); return r;
}
/* маленький профиль, как в мессенджере: по нажатию на аватарку; оттуда — в личную переписку */
function miniProfile(id, anchor) {
  document.querySelectorAll('.miniprof').forEach(x => x.remove());
  const n = (S.world_truth.npcs || {})[id]; if (!n) return;
  const pop = el('div', 'miniprof'), top = el('div', 'mpt');
  top.classList.add('c-' + SIDE_COL[grpOf(id)]); const src = cutoutFor(id); if (src) { const im = el('img'); im.alt = n.name; im.src = src; im.onerror = () => im.remove(); top.append(im); }
  const t = el('div', 'mpn'); t.append(el('b', '', n.name)); if (n.role) t.append(el('span', '', n.role)); if (n.location) t.append(el('em', '', n.location));
  top.append(t); pop.append(top);
  const kn = (n.log || []).filter(x => x.seen_as && x.seen_as !== 'HIDDEN').slice(-1)[0];
  if (kn) pop.append(el('p', 'dim', (kn.seen_as === 'RUMOR' ? 'Говорят: ' : 'Известно: ') + kn.what));
  const can = rosterList().some(x => x.id === id);
  const go = el('button', 'btn', can ? 'Написать' : 'Связи нет'); go.type = 'button'; go.disabled = !can;
  go.onclick = () => { pop.remove(); talkTo(id); };
  pop.append(go); document.body.append(pop);
  const r = anchor.getBoundingClientRect(), W = pop.offsetWidth, H = pop.offsetHeight;
  pop.style.left = Math.max(8, Math.min(innerWidth - W - 8, r.left)) + 'px';
  pop.style.top = (r.bottom + 6 + H > innerHeight ? Math.max(8, r.top - H - 6) : r.bottom + 6) + 'px';
  setTimeout(() => { const off = e => { if (!pop.contains(e.target)) { pop.remove(); document.removeEventListener('mousedown', off, true); } }; document.addEventListener('mousedown', off, true); }, 0);
}
function countryLabel(iso, nm) { try { return typeof countryNameNow === 'function' ? countryNameNow(iso, nm) : nm; } catch (e) { return nm; } }
function focusCountry(iso) {
  const g = MapView.countryGeom(STATE_ISO[iso] || iso); if (!g) return;
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; g.rings.forEach(r => r.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }));
  MapView.focus((x0 + x1) / 2, (y0 + y1) / 2, Math.max(6, 260 / Math.max(1, Math.max(x1 - x0, y1 - y0))));
}

/* ===== «Связь»: мессенджер. Чаты: донесения, весь штаб, люди, противник, иностранцы, страны ===== */
const STATES = [['MRT', 'через посольство в Нуакшоте'], ['GMB', 'британская администрация в Батерсте'], ['GNB', 'португальский губернатор в Бисау'], ['MAR', 'через посольство в Рабате'], ['GHA', 'через посольство в Аккре'], ['CIV', 'через посольство в Абиджане']];
const grpOf = id => { const n = (S.world_truth.npcs || {})[id] || {}; if (['own', 'net', 'enemy', 'foreign'].includes(n.side)) return n.side; return /внешний/.test(n.faction || '') ? 'foreign' : /сторонники Диа/.test(n.faction || '') ? 'enemy' : /L.Unit|сети|^молодые/i.test(n.faction || '') ? 'net' : 'own'; };
const shortName = p => !p.id ? 'Весь штаб' : /^Посланник\s+/.test(p.name) ? p.name.replace(/^Посланник\s+/, '') : /\(/.test(p.name) ? p.name.replace(/\s*\(.*$/, '') : surname(p.name);
function chatList() {
  const out = [{ id: 'disp', name: 'Донесения', sub: 'итог хода и сводки', grp: 'top', ic: 'telegram' }, { id: '', name: 'Весь штаб', sub: 'армия, чиновники и сеть', grp: 'top', ic: 'people' }];
  (S.ui.groups || []).forEach(G => out.push({ id: G.id, name: G.name, sub: G.members.map(m => { const p = rosterList().find(x => x.id === m); return p ? shortName(p) : null; }).filter(Boolean).join(', '), grp: 'group', ic: 'group', G }));
  rosterList().forEach(p => { if (!p.id) return; out.push({ id: p.id, name: p.name, short: shortName(p), sub: p.role || '', grp: grpOf(p.id), p }); });
  STATES.concat((S.ui.xstates || []).filter(i => !STATES.some(x => x[0] === i)).map(i => [i, 'через МИД'])).forEach(([iso, how]) => out.push({ id: 'c:' + iso, name: ctyName(iso), sub: how, grp: 'state', ic: iso.slice(0, 2) }));
  return out;
}
/* переписка с любой страной: она появляется в списке «Страны» */
function openCountryChat(iso) {
  if (!STATES.some(x => x[0] === iso)) { S.ui.xstates = (S.ui.xstates || []).filter(i => i !== iso).concat([iso]).slice(-12); }
  if (typeof closeInspector === 'function') closeInspector(); talkTo('c:' + iso);
}
function chatAv(c) {
  if (c.p) return avatar(c.p);
  if (c.grp === 'state') { const i = el('i', 'av flagav'), iso = c.id.slice(2); i.append(flagEl(iso) || el('b', '', c.name.slice(0, 1))); return i; }
  return icAv(c.ic, c.id === 'disp' ? 'lat' : 'palm');
}
function chatOf(id) { return chatList().find(c => c.id === id) || chatList()[0]; }
function curChat() { const id = S.ui.talkTo == null ? 'disp' : S.ui.talkTo; return chatOf(id); }
function chatMsgs(id) {
  if (id === 'disp') return S.chat.filter(m => m.kind === 'disp' || m.kind === 'sum');
  if (/^[cg]:/.test(id)) return S.chat.filter(m => m.thr === id);
  return threadOf(id);
}
function chatUnread(id) { const seen = ((S.ui.seen || {}).chats || {})[id] || 0; return chatMsgs(id).filter(m => m.kind !== 'me' && (m.seq || 0) > seen).length; }
function markChatSeen(id) { S.ui.seen = S.ui.seen || {}; S.ui.seen.chats = S.ui.seen.chats || {}; S.ui.seen.chats[id] = S.msgSeq || 0; }
/* открыть разговор с человеком, группой или страной */
function talkTo(id) { closeWin(); if (/^en_/.test(id)) envoyJoin(id.slice(3).toUpperCase()); S.ui.talkTo = id; staffView = 'main'; openChat(true); renderStaff(); save(); if (!document.documentElement.classList.contains('touch')) $('#chatin').focus(); }
/* групповые чаты: совещание с несколькими людьми сразу; создаёт игрок или ведущий (конференция по ходу событий) */
function groupOf(id) { return (S.ui.groups || []).find(G => G.id === id) || null; }
function makeGroup(name, members) {
  const ok = members.filter(m => rosterList().some(x => x.id === m)).slice(0, 8); if (ok.length < 2) return null;
  const G = { id: 'g:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: str(name || 'Совещание', 60), members: ok };
  S.ui.groups = (S.ui.groups || []).concat([G]).slice(-20); return G;
}
/* проверка ответа кодом: мёртвый или выбывший человек не пишет; явное противоречие с картой отмечается в «За кулисами» */
function deadName(who) {
  const N = (S.world_truth && S.world_truth.npcs) || {}, w = String(who || '');
  return Object.keys(N).some(id => { const n = N[id]; return n && n.name && (n.alive === false || n.status === 'мёртв') && hasSurname(w, n.name); });
}
function mapCheck(text, at) {
  try {
    const pol = (S.world_truth.map || {}).political || {}, t = String(text || '');
    Object.values(pol.markers || {}).forEach(m => {
      if (!m || !m.name) return; const key = t.includes(m.name) ? m.name : (m.name.split(/\s+/).pop() || ''); if (key.length < 4 || !t.includes(key)) return;
      const ctl = m.controller || m.status, i = t.indexOf(key), win = t.slice(Math.max(0, i - 60), i + key.length + 60).toLowerCase();
      if (ctl === 'enemy' && /(наш[аиеу]?|у нас|удерживаем|наши части в)/.test(win) && !/(отбить|взять|вернуть|захвач|у противника|потеря)/.test(win)) S.hidden_log.push({ t: at, what: 'Проверка: в тексте «' + m.name + '» выглядит нашим, а по карте у противника — «' + t.slice(0, 90) + '…»' });
    });
  } catch (e) { }
}
/* групповой чат из ответа ведущего: собирается по ходу событий или когда правитель сам созывает людей */
function applyGroupChat(r) {
  if (!(r && r.group_chat && Array.isArray(r.group_chat.members))) return null;
  const gc = r.group_chat, G = makeGroup(gc.name, gc.members.map(String)); if (!G) return null;
  (Array.isArray(gc.messages) ? gc.messages : []).slice(0, 6).forEach(x => { const p = rosterList().find(q => q.id === String(x && x.who) || hasSurname(x && x.who, q.name)); if (p && G.members.includes(p.id) && x.text) pushMsg({ kind: 'npc', thr: G.id, who: p.name, text: str(x.text, 700) }); });
  return G;
}
function openNewGroup() {
  openWin(box => {
    box.append(winHead('Созвать совещание'));
    const wb = el('div', 'wb'); box.append(wb);
    const nm = el('input', 'setsel gname'); nm.placeholder = 'Название, например «Военный совет»'; wb.append(nm);
    const picked = new Set(), g = el('div', 'picks'); wb.append(g);
    const go = el('button', 'act main', 'Созвать'); go.type = 'button';
    const cnt = el('p', 'dim', ''), upd = () => { go.disabled = picked.size < 2; cnt.textContent = picked.size ? 'Участников: ' + picked.size : ''; };
    rosterList().filter(p => p.id).sort((a, b) => ['own', 'net', 'foreign', 'enemy'].indexOf(grpOf(a.id)) - ['own', 'net', 'foreign', 'enemy'].indexOf(grpOf(b.id))).forEach(p => {
      const b = el('button', 'pick'); b.type = 'button'; const t = el('span'); t.append(el('b', '', p.name), el('small', '', p.role || '')); b.append(avatar(p), t);
      b.onclick = () => { if (picked.has(p.id)) picked.delete(p.id); else if (picked.size < 8) picked.add(p.id); b.classList.toggle('on', picked.has(p.id)); b.setAttribute('aria-pressed', picked.has(p.id)); upd(); }; g.append(b);
    });
    go.onclick = () => { const G = makeGroup(nm.value.trim(), [...picked]); if (G) talkTo(G.id); };
    const f = el('div', 'gfoot'); f.append(go, cnt); wb.append(f); upd();
  });
}
function factLine(ic, k, v) { const d = el('div', 'fact'); const i = el('span', 'fi'); i.innerHTML = Ic(ic); const t = el('div'); t.append(el('small', '', k), richText('p', v)); d.append(i, t); return d; }
/* карточка человека: крупное фото и то, что о нём знает штаб */
function openPerson(p) {
  openWin(box => {
    const g = grpOf(p.id); box.append(dossierHead(p.name, p.role || '', { cut: cutoutFor(p.id), col: SIDE_COL[g], pic: personPic(p, g) }));
    const b = el('div', 'wb person'), n = (S.world_truth.npcs || {})[p.id] || {};
    if (p.loc) b.append(factLine('front', 'Где сейчас', p.loc));
    const kn = (n.log || []).filter(x => x.seen_as && x.seen_as !== 'HIDDEN').slice(-3).reverse();
    kn.forEach(k => b.append(factLine(k.seen_as === 'RUMOR' ? 'rumor' : 'intel', k.seen_as === 'RUMOR' ? 'Говорят' : 'Известно', k.what)));
    const th = threadOf(p.id), last = th[th.length - 1]; b.append(factLine('talk', 'Последний разговор', last ? fmtDT(last.time) : 'ещё не говорили'));
    box.append(b);
  });
}
/* донесения: слева — что произошло и прежние итоги с картинками, справа — что решить и доклады столбиком: сверху новые, ниже прежние по дням */
function sumSheet(m) {
  const d = el('section', 'hero'), tx = el('div', 'htx');
  tx.append(el('b', 'shl', m.headline || 'Без перемен'), richText('p', m.text));
  const f = askBtn(m); d.append(picEl(m.pic || pictureFor({ title: m.headline, text: m.text, topic: m.topic })), tx, f); return d;
}
/* «Донесения» складываются из частей. На широком экране части расходятся по двум столбцам так, чтобы те кончались почти вровень;
   на узком идут подряд по важности. Прошлые ходы — внизу, во всю ширину, каждый со своими донесениями. */
function renderDesk(v) {
  const list = chatMsgs('disp').slice(-120), seq = m => m.seq || 0, sec = (t, cls) => { const s = el('section', cls || ''); if (t) s.append(el('h6', 'dkh', t)); return s; };
  let ti = -1; list.forEach((m, i) => { if (m.kind === 'sum') ti = i; });
  const top = list[ti], byTime = (x, y) => Date.parse(y.time) - Date.parse(x.time) || seq(x) - seq(y), fresh = list.slice(ti + 1).filter(m => m.kind === 'disp').sort(byTime);
  const g = el('div', 'desk'), a = el('div', 'dk-a'), b = el('div', 'dk-b'); g.append(a, b); v.append(g);
  const L = [], put = (s, side) => { if (s) L.push({ s, side }); };
  if (aiErr) put(errCard(), 'a');
  const h = sec(S.turn ? 'Что произошло' : 'Что происходит'); if (top) h.append(sumSheet(top)); put(h, 'a');
  put(mailBox(), 'b'); if (top && top.rep) repParts(top.rep, true).forEach(s => put(s));
  /* что пришло извне и что сдвинулось: списки открываются на карте */
  const mc = curChanges(), ini = Object.values(KP().initiatives || {}).filter(i => i.status !== 'expired'), nw = ini.filter(i => i.status === 'new').length;
  const K = el('div', 'dlinks'), lk = (ic, t, n, fn) => { const x = el('button', 'dlink'); x.type = 'button'; x.innerHTML = Ic(ic); x.append(el('span', '', t), el('b', '', String(n))); x.onclick = fn; K.append(x); };
  if (ini.length) lk('dip', 'Чего хотят другие страны', nw || ini.length, () => openInspector('inbox'));
  if (mc && mc.items.length) lk('front', 'Изменения на карте', mc.items.length, () => openInspector('diff'));
  if (K.children.length) put(K);
  const cut = fresh.length > 3 ? Math.ceil(fresh.length / 2) : fresh.length; [fresh.slice(0, cut), fresh.slice(cut)].forEach((F, i) => { if (!F.length && (i || S.turn === 0)) return; const s = sec(i ? 'Другие донесения' : 'Вам докладывают', 'disps'); if (!F.length) s.append(el('p', 'oempty', 'За этот ход никто не докладывал.')); F.forEach(m => s.append(dispRow(m))); put(s); });
  /* высоту меряем в столбце: оба одной ширины, поэтому она не зависит от стороны */
  L.forEach(x => a.append(x.s));
  if (!matchMedia('(max-width:1500px)').matches) {
    const H = L.map(x => x.s.offsetHeight + 26), M = L.map((x, i) => i).filter(i => !L[i].side); let best = null, bd = 1e9;
    for (let k = 0; k < 1 << M.length; k++) { let d = 0; L.forEach((x, i) => { const q = M.indexOf(i), B = x.side ? x.side === 'b' : !!(k >> q & 1); d += B ? H[i] : -H[i]; }); if (Math.abs(d) < bd - 12) { bd = Math.abs(d); best = k; } }
    L.forEach((x, i) => { const q = M.indexOf(i); if (x.side ? x.side === 'b' : best >> q & 1) b.append(x.s); });
  }
  b.hidden = !b.children.length;
  /* прошлые ходы: нажатие раскрывает полный итог и донесения того хода */
  const old = []; list.slice(0, Math.max(0, ti)).forEach(m => { if (m.kind === 'sum') old.push({ m, d: [] }); else if (old.length && m.kind === 'disp') old[old.length - 1].d.push(m); });
  if (!old.length) return; old.reverse(); const day = t => fmtDate(t).replace(/ \d{4}$/, ''), o = el('section', 'olddays'); o.append(el('h6', 'dkh', 'Прошлые ходы')); g.append(o);
  old.forEach(x => { const D = el('details'), s = el('summary'); s.append(picEl(x.m.pic || pictureFor({ title: x.m.headline, text: x.m.text, topic: x.m.topic })), el('time', '', day(x.m.time)), el('b', '', x.m.headline || 'Без перемен')); D.append(s);
    D.ontoggle = () => { D.classList.toggle('wide', D.open); if (!D.open || D.children.length > 1) return; const w = el('div', 'odin'); w.append(richText('p', x.m.text)); if (x.m.rep) w.append(repBox(x.m.rep)); if (x.d.length) { const q = sec('Донесения'); x.d.sort(byTime).forEach(m => q.append(dispRow(m))); w.append(q); } D.append(w); }; o.append(D); });
}
function renderMain(v) {
  const c = curChat(), H = $('#convhead'); H.textContent = ''; H.className = '';
  if (c.id === 'disp') return renderDesk(v);
  talkCard(H, c);
  const th = chatMsgs(c.id), conv = el('div', 'conv');
  if (!th.length) conv.append(el('p', 'cempty', c.p ? 'Вы ещё не говорили.' : 'Здесь пока тихо.'));
  th.slice(-60).forEach(m => conv.append(msgEl(m, { thread: true })));
  v.append(conv);
}
/* ===== «Страна»: выезжает слева из-под флага; содержимое в country.js ===== */
const landOpen = () => document.body.classList.contains('land-open');
/* landView: '' — страна, 'cab' — кабинет Сарра (personal.js) */
let landView = '';
/* выделение страны на карте живёт, пока открыта её карточка */
function closeStateMark() { if (GEO_DATA && !INSP) MapView.setSelected(null); }
function openLand(on, view) {
  if (on) { landView = view || ''; closeStateMark(); if (/^st:/.test(landView)) MapView.setSelected('country', landView.slice(3)); cabReset(); cabTab = 'goals'; closeWin(); if (!/^st:/.test(landView)) closeInspector(); else closeInspector(true); if (innerWidth < 1700 || view) openChat(false); renderLand(); }
  document.body.classList.toggle('land-open', !!on); document.body.classList.toggle('cab-open', !!on && landView === 'cab');
  if (!on) closeStateMark();
}
function renderLand() {
  const v = $('#landv'), top = v.scrollTop, cab = landView === 'cab', st = /^st:/.test(landView) ? landView.slice(3) : '', title = rulerOut() ? 'Страна без вас' : 'Страна', back = $('#landBack'); v.textContent = '';
  $('#land h2').textContent = cab ? 'Кабинет' : st ? landName(st) : title; back.hidden = !cab;
  if (st) renderState(v, st); else (cab ? renderCab : renderCountry)(v); v.className = cab ? 'sv-me' : ''; back.textContent = cabInside() || title;
  /* другая страница — сверху и с мягким въездом; перерисовка той же — без движения */
  const key = [landView, cab && cabTab, goalView, seatOpen, seatSwap, imageSwap, playLead].join('|'), same = renderLand.key === key; renderLand.key = key; v.scrollTop = same ? top : 0;
  if (!same && landOpen()) { v.classList.add('enter'); clearTimeout(renderLand.t); renderLand.t = setTimeout(() => v.classList.remove('enter'), 600); }
  goalMark(); renderNeeds();
}
/* ---- мир: лента по месяцам, фильтр по типу событий, страна — ссылка на карту ---- */
let worldKind = '', worldN = 40;
function renderWorld(v) {
  const unread = S.news_unread || 0, all = (S.news || []).map((n, i) => ({ n, fresh: i >= (S.news || []).length - unread })).reverse().sort((a, b) => Date.parse(b.n.t) - Date.parse(a.n.t) || 0);
  const list = all.filter(x => !worldKind || x.n.kind === worldKind);
  const P = el('section', 'paper'); v.append(P); pageShown = [];
  const hd = el('header', 'pmast'); hd.append(el('span', '', 'Дакар'), el('b', '', PAPER_NAME), el('span', '', fmtDate(S.clock))); P.append(hd);
  const f = el('nav', 'prub');
  [['', 'Все новости'], ['war', 'Войны'], ['coup', 'Перевороты'], ['diplomacy', 'Дипломатия'], ['crisis', 'Кризисы'], ['milestone', 'Независимость']].forEach(([k, l]) => {
    const b = el('button', k === worldKind ? 'on' : '', l); b.type = 'button'; b.onclick = () => { worldKind = k; worldN = 40; renderStaff(); }; f.append(b);
  });
  P.append(f);
  if (!list.length) P.append(el('p', 'pempty', worldKind ? 'В этой рубрике пока пусто.' : 'Из-за границы пока ничего заметного.'));
  else {
    /* первая полоса: главная новость со снимком, рядом ещё две; остальное — короткими заметками */
    const front = el('div', 'pfront'), side = el('div', 'pside'); front.append(newsItem(list[0], 'lead'), side);
    list.slice(1, 3).forEach(x => side.append(newsItem(x, 'mid'))); if (!side.children.length) front.classList.add('solo'); P.append(front);
    if (list.length > 3) { const cols = el('div', 'pcols'); list.slice(3, worldN).forEach(x => cols.append(newsItem(x, 'brief'))); P.append(el('h6', 'pmon', 'Коротко'), cols); }
    if (list.length > worldN) { const b = el('button', 'act wide', 'Показать ещё'); b.type = 'button'; b.onclick = () => { worldN += 60; renderStaff(true); }; P.append(b); }
  }
  S.news_unread = 0; renderNewsBadge(); save();
}
/* заголовок — первая мысль новости, остальное идёт текстом */
function splitNews(t) {
  t = String(t || '').trim(); const c = t.search(/:\s/), p = t.search(/[.!?]\s+[А-ЯЁA-Z«]/);
  const cut = c > 12 && c < 80 && (p < 0 || c < p) ? c : p > 12 && p < 110 ? p : -1;
  if (cut < 0) return [t.replace(/\.$/, ''), ''];
  const r = t.slice(cut + 1).trim(); return [t.slice(0, cut), r.charAt(0).toUpperCase() + r.slice(1)];
}
/* на одной полосе снимки не повторяются */
let pageShown = [];
function newsPic(n) { const p = pictureFor({ text: n.text, kind: n.kind, iso: n.iso || 'XXX', day: n.t, avoid: pageShown }); pageShown.push(p); return p; }
function newsItem(x, size) {
  const n = x.n, r = el('article', 'pn ' + size), h = el('div', 'pk'), [a, b] = splitNews(n.text);
  const cn = n.iso && typeof MapView !== 'undefined' && MapView.countryGeom && MapView.countryGeom(n.iso);
  if (cn) { const q = el('button', 'cn', countryLabel(n.iso, cn.name)); q.type = 'button'; q.title = 'Показать на карте'; q.onclick = () => focusCountry(n.iso); h.append(q); }
  h.append(el('span', '', String(n.t).slice(0, 4) === String(S.clock).slice(0, 4) ? fmtDate(n.t).replace(/ \d{4}$/, '') : fmtDate(n.t))); if (x.fresh) h.append(el('em', '', 'новое'));
  if (size !== 'brief') r.append(picEl(newsPic(n)));
  r.append(h, richText('h5', a)); if (b) r.append(richText('p', b));
  return r;
}
const MONTHS_NOM = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];

/* ---- ведущий ---- */
function renderGM(v) {
  const list = S.chat.filter(m => tabOf(m) === 'gm');
  if (!list.length) {
    const g = el('div', 'gmasks');
    [['key', 'Спросить о правилах', 'Как здесь работает…'], ['talk', 'Попросить совета', 'Посоветуй, с чего начать.'], ['rumor', 'Сообщить об ошибке', 'Мне кажется, здесь ошибка: ']]
      .forEach(([ic, a, q]) => { const x = el('button', 'gmask'); x.type = 'button'; x.innerHTML = Ic(ic); x.append(el('b', '', a)); x.onclick = () => { const n = $('#chatin'); n.value = q; n.focus(); n.setSelectionRange(q.length, q.length); }; g.append(x); });
    v.append(g);
  }
  list.forEach(m => v.append(msgEl(m)));
}

/* staffView: main — разговор (или донесения, если открыт поток 'disp'), people — все люди, orders, sit, world, gm */
let staffView = 'main';
const TAB_TITLE = { desk: 'Донесения', people: 'Люди', orders: 'Приказы', sit: 'Политика', world: 'Газета', gm: 'Ведущий игры' };
function unreadOf(t) {
  const seen = (S.ui.seen || {})[t] || 0;
  if (t === 'world') return S.news_unread || 0;
  if (t === 'desk') return chatUnread('disp');
  if (t === 'main') return chatList().reduce((a, c) => a + (c.id === 'disp' ? 0 : chatUnread(c.id)), 0);
  if (t === 'sit') return (S.ui.polNew || []).length;
  return S.chat.filter(m => tabOf(m) === t && m.kind !== 'me' && m.kind !== 'meooc' && (m.seq || 0) > seen).length;
}
function renderStaffTabs() {
  const open = document.body.classList.contains('chat-open');
  document.querySelectorAll('#stabs button').forEach(b => {
    const t = b.dataset.t, on = open && t === curTab(); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
    const n = t === 'orders' ? S.pending.length : on ? 0 : unreadOf(t);
    $('b', b).textContent = n ? String(n > 99 ? '99+' : n) : '';
  });
  goalMark();
}
const PLACEHOLDER = { talk: () => 'Сказать: ' + curChat().name + '…', gm: () => 'Вопрос ведущему вне игры…' };
function renderStaff(keepScroll) {
  const v = $('#sview'), top = v.scrollTop, tab = curTab(), key = staffView + '|' + (staffView === 'main' ? curChat().id : staffView === 'people' ? peopleTab : staffView === 'sit' ? polTab + polOpen : ''); v.textContent = ''; v.className = 'sv-' + (tab === 'desk' ? 'desk' : staffView);
  /* другой раздел — содержимое мягко въезжает; перерисовка того же — без движения */
  if (renderStaff.key !== key) { renderStaff.key = key; v.classList.add('enter'); clearTimeout(renderStaff.t); renderStaff.t = setTimeout(() => v.classList.remove('enter'), 600); }
  const conv = staffView === 'main' && tab !== 'desk'; if (conv) S.ui.lastTalk = curChat().id;
  $('#chat').dataset.view = conv ? 'talk' : tab === 'main' ? 'people' : tab;
  $('#convhead').hidden = !conv;
  $('#cback').hidden = !conv; $('#ctitle').hidden = conv; $('#ctitle').textContent = TAB_TITLE[tab === 'desk' ? 'desk' : staffView] || '';
  ({ main: renderMain, people: renderPeople, orders: renderOrders, sit: renderSit, world: renderWorld, gm: renderGM }[staffView] || renderMain)(v);
  /* разговор читают с конца, всё остальное — сверху: там самое свежее */
  if (keepScroll) v.scrollTop = top; else v.scrollTop = conv || tab === 'gm' ? v.scrollHeight : 0;
  const mode = staffView === 'gm' ? 'gm' : conv ? 'talk' : '';
  $('#compose').hidden = !mode;
  if (mode) { $('#chatin').placeholder = PLACEHOLDER[mode](); $('#chatsend').textContent = mode === 'gm' ? 'Спросить' : 'Сказать'; }
  renderChips();
  S.ui.seen = S.ui.seen || {}; S.ui.seen[staffView] = S.msgSeq || 0;
  if (staffView === 'main' && document.body.classList.contains('chat-open')) markChatSeen(curChat().id);
  renderClist(); renderBoard(); renderStaffTabs(); if (landOpen()) renderLand();
}
function setStaffTab(t) {
  if (t === 'desk') { staffView = 'main'; S.ui.talkTo = 'disp'; }
  /* «Люди» возвращают в начатый разговор; если он уже открыт — ко всем людям */
  else if (t === 'main') { if (curTab() === 'main' || S.ui.lastTalk == null) staffView = 'people'; else { staffView = 'main'; S.ui.talkTo = S.ui.lastTalk; } }
  else staffView = t;
  if (t === 'people') S.ui.lastTalk = null;
  renderStaff();
}
/* кнопка раздела: открывает окно; повторное нажатие закрывает его */
function openTab(t, toggle) {
  if (t === 'sit') polOpen = '';
  const open = document.body.classList.contains('chat-open');
  if (toggle && open && curTab() === t && !(t === 'main' && staffView === 'main')) return openChat(false);
  setStaffTab(t); openChat(true);
}
/* какой раздел штаба открыт: донесения — отдельный раздел, хотя хранятся как переписка */
function curTab() { return staffView === 'people' ? 'main' : staffView === 'main' && curChat().id === 'disp' ? 'desk' : staffView; }
function renderChat() { renderStaff(); }
function pushMsg(m) {
  m.time = m.time || S.clock; S.msgSeq = (S.msgSeq || 0) + 1; m.seq = S.msgSeq; S.chat.push(m);
  if (S.chat.length > 400) S.chat.splice(0, S.chat.length - 400);
  const t = tabOf(m);
  if (staffView === 'main' ? t !== 'gm' : t === staffView) renderStaff(staffView === 'main' && m.kind !== 'me' && !chatMsgs(curChat().id).includes(m));
  else { if (staffView === 'people') renderStaff(true); renderClist(); renderBoard(); renderStaffTabs(); }
}
function renderPending() { renderNeeds(); if (staffView === 'orders') renderStaff(true); else { renderBoard(); renderStaffTabs(); } }
function renderChips() {
  const c = $('#chips'); c.textContent = '';
  if (S.turn > 0 || staffView !== 'main' || curChat().id === 'disp') return;
  [['Доклад начальника штаба', 'diallo', 'Доложите состояние армии и что нужно в ближайшие трое суток.'],
   ['Что известно о юго-востоке', 'kamara', 'Всё, что вы знаете о юго-востоке и о том, кто вокруг Диа. Отделите проверенное от слухов.'],
   ['Встреча с Ндуром', 'mariam', 'Передайте Ндуру: сегодня я приеду в Медину. Чего он хочет от меня?']
  ].filter(x => (S.ui.talkTo || '') === '' || x[1] === S.ui.talkTo).forEach(([l, who, t]) => { const b = el('button', '', l); b.type = 'button'; b.onclick = () => prefill(t, (S.world_truth.npcs || {})[who] ? who : ''); c.append(b); });
}
function openChat(on) {
  const B = document.body; if (B.classList.contains('chat-open') === !!on) { if (on) renderStaff(); return; }
  B.classList.toggle('chat-open', !!on); if (on && (innerWidth < 1700 || B.classList.contains('cab-open'))) B.classList.remove('land-open', 'cab-open');
  /* содержимое готовится до выезда окна, чтобы во время движения ничего не перестраивалось */
  if (on) renderStaff(); else { renderBoard(); renderStaffTabs(); }
  /* карта меняет ширину не во время движения окна (это дёргало), а после выезда; при закрытии — сразу, под уезжающим окном */
  clearTimeout(openChat.t);
  if (on) openChat.t = setTimeout(() => B.classList.add('map-narrow'), 420); else B.classList.remove('map-narrow');
}
/* действия из карточек на карте: открыть совещание с готовой фразой */
/* кому адресована фраза: имя или должность в её начале («Камара, …», «Диалло и Конате: …») */
function addressee(text) { const head = String(text).split(/[,:]/)[0]; const p = head.length < 40 && rosterList().find(x => x.id && hasSurname(head, x.name)); return p ? p.id : ''; }
function prefill(text, to) {
  talkTo(to == null ? addressee(text) : to);
  const i = $('#chatin'); i.value = text; i.focus(); i.setSelectionRange(text.length, text.length);
}
function setBusy(on, label) {
  if (on !== busy && /ход|Gemini: /.test(label || dayNight.on || '')) { dayNight.on = on ? 'ход' : ''; dayNight(on ? 'dusk' : 'dawn'); }
  busy = on; setBusy.label = on ? (label || 'ведущий думает…') : '';
  $('#nextBtn').disabled = on; $('#chatsend').disabled = on;
  $('#tseg').classList.toggle('dis', on); $('#nextBtn').classList.toggle('busy', on); $('#nextBtn span').textContent = on ? 'Идёт ход' : 'Далее';
  renderTime();
}
/* связь с ведущим видна, только когда её нет */
function renderAIBadge() {
  const ab = $('#aibadge'), bad = /^не ответил/.test(AI_LAST), off = !AI && !localAllowed();
  ab.hidden = !(off || bad); ab.textContent = off ? 'Подключите Gemini' : 'Gemini не ответил'; renderAiWait();
}

function str(v, n) { if (v && typeof v === 'object') v = (Array.isArray(v) ? v : Object.values(v)).map(x => x && typeof x === 'object' ? JSON.stringify(x) : x).join(' '); return String(v == null ? '' : v).slice(0, n || 400); }

async function sendGM(text) {
  pushMsg({ kind: 'meooc', text });
  if (!AI) { pushMsg({ kind: 'gm', text: 'Без подключённого ИИ ведущий не может отвечать вне игры. Подключите Gemini в настройках.' }); save(); return; }
  setBusy(true, 'ведущий отвечает…');
  try {
    const r = await aiGM(text);
    pushMsg({ kind: 'gm', text: str(r && r.answer, 1500) || 'Ведущий не дал ответа.' });
    const note = r && typeof r.remember === 'string' && r.remember.trim();
    if (note) { S.gm_notes = (S.gm_notes || []).concat([{ t: S.clock, note: str(note, 240) }]).slice(-20); }
  } catch (e) { pushMsg({ kind: 'sys', tab: 'gm', text: 'Ведущий не ответил (' + str(e && e.message, 100) + ').' }); }
  finally { setBusy(false); save(); }
}
async function sendChat() {
  const inp = $('#chatin'), text = inp.value.trim();
  if (busy || !text) return;
  voiceStop();
  if (staffView === 'gm') { inp.value = ''; return sendGM(text); }
  const cc = curChat(), to = cc.id || '', toName = to ? cc.name : '', thr = to || '*';
  inp.value = ''; pushMsg({ kind: 'me', text, to: toName, thr });
  setBusy(true, 'штаб обдумывает…');
  let r;
  try {
    if (AI) {
      try { r = await aiChat(text, to); }
      catch (e) { const m = str(e && e.message, 120).replace(/^Gemini:\s*/, ''); AI_LAST = 'не ответил: ' + m; renderAIBadge(); pushMsg({ kind: 'sys', tab: 'talk', thr, text: 'Gemini не ответил: ' + m + '. Ответа нет — попробуйте ещё раз.' }); return; }
    } else if (localAllowed()) r = localChat(text, to);
    else { pushMsg({ kind: 'sys', tab: 'talk', thr, text: 'Gemini не подключён: люди не отвечают. Вставьте ключ в настройках.' }); return; }
    applyCommon(r, S.clock);
    let reps = (Array.isArray(r.replies) ? r.replies : typeof r.replies === 'string' ? [{ who: cc.name || 'Штаб', text: r.replies }] : []).map(x => typeof x === 'string' ? { who: cc.name || 'Штаб', text: x } : x).filter(x => x && x.text);
    /* личный чат: отвечает только собеседник */
    if (cc.p) { const own = reps.filter(x => hasSurname(x.who, cc.name)); reps = (own.length ? own : reps.slice(0, 1)).map(x => Object.assign({}, x, { who: cc.name })); }
    /* групповой чат: отвечают только участники */
    if (cc.G) { const ms = cc.G.members.map(m => rosterList().find(x => x.id === m)).filter(Boolean); reps = reps.map(x => { const p = ms.find(q => hasSurname(x.who, q.name) || x.who === q.id); return p ? Object.assign({}, x, { who: p.name }) : null; }).filter(Boolean); }
    reps = reps.filter(x => !deadName(x.who)); reps.forEach(x => mapCheck(x.text, S.clock));
    reps.slice(0, cc.G ? 4 : 3).forEach(x => pushMsg({ kind: 'npc', thr, who: str(x.who || 'Штаб', 80), text: str(x.text, 700) }));
    { const G = applyGroupChat(r); if (G) pushMsg({ kind: 'sys', tab: 'talk', thr, text: 'Создан групповой чат «' + G.name + '» — он в разделе «Люди».' }); }
    (Array.isArray(r.queued_orders) ? r.queued_orders : []).slice(0, 4).forEach(o => {
      const t = str(o && (o.text || o), 240); if (t && S.pending.length < 12) S.pending.push({ text: t });
    });
    renderPending(); renderTop(); renderMap(true); if (debugOn) renderDebug();
  } catch (e) {
    pushMsg({ kind: 'sys', text: 'Связь прервана: ' + str(e && e.message, 120) });
  } finally { setBusy(false); save(); }
}

/* ---------- ход «Далее» ---------- */
async function advance() {
  if (busy) return;
  if (rulerDead()) { if (!(S.ev_queue || []).length) rulerEvent(S.clock, null); showNextEvent(); return; }
  /* ход не длиннее месяца — нигде (годовых пропусков в игре нет) */
  if (S.ui.step === 'year') S.ui.step = 'month';
  /* без режима разработчика время всегда идёт до ближайшего события, но не дальше недели; проверка без Gemini — на день */
  if (S.ui.step === 'event' && !AI && localAllowed()) S.ui.step = 'day';
  const untilEv = S.ui.step === 'event';
  if (untilEv && !AI && !localAllowed()) { aiFail('Ход «до события» работает только с Gemini: подключите ключ в настройках.', true); return; }
  /* «до события» — не дальше недели: в своей стране что-то, требующее правителя, случается куда чаще */
  /* идёт война или Сарр кому-то не ответил — не дальше двух суток */
  /* ход уже отвоёван, а ведущий не ответил: война второй раз не идёт */
  const kept = S.sim && S.sim.from === S.clock ? S.sim : null, warLive = Troops.ensure() && !S.world_truth.enemy.defeated, ue = untilEv && !warLive && !kept;
  let newClock = kept ? kept.to : untilEv ? tenseNow() ? addStep(addStep(S.clock, 'day'), 'day') : addStep(S.clock, 'week') : addStep(S.clock, S.ui.step);
  if (!navigator.webdriver && Date.parse(newClock) > Date.parse(addStep(S.clock, 'month'))) newClock = addStep(S.clock, 'month');
  /* переход к дате — один ход нужной длины: механика считает всё время, ведущему сообщается ближайший по длине шаг */
  if (untilEv && warLive && !kept) newClock = addStep(addStep(S.clock, 'day'), 'day');
  const stepOf = () => { const jh = (Date.parse(newClock) - Date.parse(S.clock)) / 3.6e6; return S.ui.step !== 'to' && !untilEv ? S.ui.step : jh >= 24 * 25 ? 'month' : jh >= 24 * 6 ? 'week' : jh >= 20 ? 'day' : 'hour'; };
  let step = stepOf();
  if (!AI && !localAllowed()) { aiFail('Gemini не подключён. Вставьте ключ в настройках — без него ход не делается.', true); return; }
  aiErr = null;
  setBusy(true, 'Идут дни…');
  const snap0 = JSON.stringify(S); let snap = snap0;
  const prevKnown = clone(S.player_known.metrics);
  let r;
  try {
    /* механика мира идёт кодом до рассказа ведущего: фронт (десятки операций за долгий шаг), конфликты, страны, хозяйство */
    const orders = S.pending.map(o => o.text).join(' ; '), flags = {};
    (typeof LOCAL_ORDER_RULES !== 'undefined' ? LOCAL_ORDER_RULES : []).forEach(rule => { if (rule.re.test(orders)) { if (rule.attack) flags.attack = true; if (rule.defend) flags.defend = true; } });
    /* люди действуют сами: проход по персонажам до расчёта боёв, их решения идут в механику */
    let npcOut = null, pre = null;
    /* ход «до события»: сначала ведущий решает, где остановиться, — потом механика считает ровно это время */
    if (ue) {
      setBusy(true, 'Gemini: время идёт до следующего события…');
      try { pre = await aiUntil(newClock); } catch (e) { throw aiStop(e, 'ход до события'); }
      const maxC = newClock; newClock = stopAt(pre, S.clock, maxC);
      if (Date.parse(newClock) - Date.parse(S.clock) < 10 * 60e3) newClock = new Date(Date.parse(S.clock) + 10 * 60e3).toISOString();
      step = stepOf();
      if (S.npc_flags) { if (S.npc_flags.attack) flags.attack = true; if (S.npc_flags.defend) flags.defend = true; }
    }
    /* короткий ход с ИИ: решения людей придут вместе с итогом; на фронт сейчас действуют их решения прошлого хода */
    const merged = !ue && !!AI && Date.parse(newClock) - Date.parse(S.clock) <= 864e5 * (untilEv ? 2 : 1) + 1 && typeof aiAdvanceWithNPCs === 'function';
    if (merged && S.npc_flags) { if (S.npc_flags.attack) flags.attack = true; if (S.npc_flags.defend) flags.defend = true; }
    /* решения людей запрашиваются, пока на карте идут бои: ждать их отдельно не приходится */
    const people = AI && !merged && !ue && typeof aiNPCs === 'function' ? aiNPCs(S.clock, newClock).then(v => ({ v }), e => ({ e })) : null;
    let mech = null, wmech = null;
    if (!kept) S.ui.shareBefore = frontShare();
    /* война идёт на глазах: батальоны двигаются и дерутся, важное останавливает ход */
    if (kept) mech = kept.mech;
    else if (Troops.on()) {
      TroopsUI.pendingGo(); Troops.fromWords(S.pending); const from = S.clock;
      try { newClock = await TroopsUI.play(newClock, flags, untilEv && warLive); step = stepOf(); mech = withGovMetrics(() => Troops.finish()); } catch (e) { S.hidden_log.push({ t: newClock, what: 'Ход войск не сработал: ' + str(e && e.message, 160) }); if (navigator.webdriver) console.error(e); }
      delete S.sim_at; S.sim = { from, to: newClock, mech }; snap = JSON.stringify(S); renderMap();
    }
    if (AI) { dayNight.on = 'ход'; dayNight('dusk'); setBusy(true, 'Gemini считает ход…'); }
    if (people) {
      setBusy(true, 'Gemini: люди принимают решения…');
      const q = await people; if (q.e) throw aiStop(q.e, 'решения людей'); npcOut = applyNPCs(q.v, newClock, flags);
      setBusy(true, 'идёт ход…');
    }
    S.turn++;
    /* после разгрома Диа: остатки могут снова поднять восстание */
    if (!warLive || !mech) try { const m = withGovMetrics(() => WarSim.tick(step, newClock, flags)); if (m) { if (mech) m.бои_хода = mech.бои_хода; mech = m; } if (!S.world_truth.enemy.defeated) Troops.rise(); } catch (e) { S.hidden_log.push({ t: newClock, what: 'Механика фронта не сработала: ' + str(e && e.message, 120) }); }
    try { wmech = withGovMetrics(() => WorldSim.tick(step, S.clock, newClock, mech ? mech.share_enemy / 100 : 0, { ai: !!AI })); } catch (e) { S.hidden_log.push({ t: newClock, what: 'Механика мира не сработала: ' + str(e && e.message, 120) }); }
    S.turn--;
    /* режиссёр мира (ИИ): решения о странах, войнах и событиях — раз в месяц игрового времени или на долгом шаге */
    const n0 = (S.news || []).length;
    S.world_from = S.world_from || S.clock;
    if (AI && Date.parse(newClock) - Date.parse(S.world_from) >= 25 * 864e5) {
      /* долгий период режиссёр проходит по кускам примерно в квартал: каждый следующий кусок видит, что уже случилось */
      const t0 = Date.parse(S.world_from), t1 = Date.parse(newClock), parts = Math.max(1, Math.min(8, Math.round((t1 - t0) / (91 * 864e5))));
      for (let k = 0; k < parts; k++) {
        const a = new Date(t0 + (t1 - t0) * k / parts).toISOString(), b = k === parts - 1 ? newClock : new Date(t0 + (t1 - t0) * (k + 1) / parts).toISOString();
        setBusy(true, 'Gemini: мир живёт своей жизнью' + (parts > 1 ? ' (' + (k + 1) + ' из ' + parts + ')' : '') + '…');
        try { const wr = await aiWorld(a, b); WorldSim.applyDirector(wr, a, b); }
        catch (e) { throw aiStop(e, 'события в мире'); }
      }
      S.world_from = newClock;
      setBusy(true, 'идёт ход…');
    } else if (!AI) S.world_from = newClock;
    const nNew = (S.news || []).length - n0 + ((wmech && wmech.news) || 0);
    S.mech = { fronts: mech, news: (S.news || []).slice(-Math.min(15, nNew)).map(n => n.text) };
    let src = 'local';
    if (AI) {
      setBusy(true, 'Gemini: итог хода и донесения…');
      try {
        if (pre) { r = pre; const nf = {}; npcOut = applyNPCs({ npcs: r && r.npcs }, newClock, nf); S.npc_flags = nf; }
        else if (merged) { r = await aiAdvanceWithNPCs(step, newClock); const nf = {}; npcOut = applyNPCs({ npcs: r && r.npcs }, newClock, nf); S.npc_flags = nf; }
        else { r = await aiAdvance(step, newClock); S.npc_flags = null; }
        src = 'gemini'; AI_LAST = 'работает';
      }
      catch (e) { throw aiStop(e, 'итог хода'); }
      renderAIBadge();
    } else r = localAdvance(step, newClock);
    const prevClock = S.clock, warsBefore = ourWars();
    delete S.sim; S.clock = newClock; S.turn++; S.ui.prevKnown = prevKnown;
    S.lastStep = step;
    const before = { truth: clone(S.world_truth.metrics) };
    applyCommon(r, newClock); Troops.fromGM(r.troops, newClock);
    /* свержение, гибель или возвращение Сарра */
    const turned = applyRuler(r.ruler, newClock, before, r);
    bonusLed = {}; ledger('цели', () => applyGoals(r.goals, prevClock, newClock));
    if (!rulerDead()) ledger('запасы', () => applyStocks(r.stock, S.pending, Array.isArray(r.orders_status) ? r.orders_status : [], prevClock, newClock));
    if (!rulerDead()) { ledger('ближний круг', () => applyCircle(r.circle, prevClock, newClock)); ledger('тайные деньги', () => applyPurse(r.purse, prevClock, newClock)); ledger('ваш характер', () => applyCharacter(r.character, r.nickname, newClock)); if (!rulerOut()) ledger('ваш образ', () => applySelf(r.image, newClock)); }
    if (typeof applyChronicle === 'function') applyChronicle(r, newClock);
    try { WarSim.reconcile(); } catch (e) { S.hidden_log.push({ t: newClock, what: 'Перестройка фронта не удалась: ' + str(e && e.message, 120) }); }
    S.lastStep = null;
    /* журнал приказов: что стало с каждым приказом этого хода */
    const ost = Array.isArray(r.orders_status) ? r.orders_status : [];
    const ord = ordersReport(ost, r.orders_update, newClock);
    countryFromOrders(S.pending, ost, newClock); politicsFromOrders(S.pending, ost, newClock);
    const doors = S.pending.filter(p => p.door); ledger('ваши решения', pendingFx); S.pending = [];
    if (Array.isArray(r.glossary)) { S.glossary = S.glossary || {}; r.glossary.slice(0, 12).forEach(g => { const k = str(g && g.term, 40).trim(), v = str(g && g.note, 220).trim(); if (k.length > 1 && v && !/[<>]/.test(k)) S.glossary[k] = v; }); const ks = Object.keys(S.glossary); if (ks.length > 300) ks.slice(0, ks.length - 300).forEach(k => delete S.glossary[k]); }
    const sm = { kind: 'sum', src, time: newClock, headline: str(r.headline, 80), topic: str(r.picture, 20), text: str(r.summary, 1200) || 'Существенных событий не отмечено.' };
    /* картинка запоминается за итогом и не повторяет картинки восьми прошлых */
    sm.pic = wantPic(r.find, pictureId(r.picture) || pictureFor({ title: sm.headline, text: sm.text, topic: sm.topic, day: newClock, avoid: recentPics() })); pushMsg(sm);
    /* повторы: одно и то же донесение может прийти дважды — от ведущего и в поступке человека, или ведущий перепишет
       прошлое донесение. Почти совпадающий текст (по словам) с донесениями этого хода и последними 40 не добавляется. */
    const wset = t => new Set(String(t || '').toLowerCase().replace(/ё/g, 'е').split(/[^a-zа-я0-9]+/).filter(w => w.length > 2));
    const seenD = S.chat.filter(m => m.kind === 'disp').slice(-40).map(m => wset(m.text));
    const dupD = t => { const a = wset(t); if (a.size < 4) return false; return seenD.some(b => { let k = 0; a.forEach(w => { if (b.has(w)) k++; }); return k / Math.min(a.size, b.size) >= 0.85; }); };
    const pushD = m => { if (deadName(m.from)) { S.hidden_log.push({ t: newClock, what: 'Проверка: донесение от выбывшего человека не показано (' + str(m.from, 60) + ')' }); return; } mapCheck(m.text, newClock); if (dupD(m.text)) { S.hidden_log.push({ t: newClock, what: 'Повтор донесения не показан: ' + str(m.text, 120) }); return; } seenD.push(wset(m.text)); pushMsg(m); };
    (Array.isArray(r.dispatches) ? r.dispatches : []).slice(0, (() => { const dd = (Date.parse(newClock) - Date.parse(prevClock)) / 864e5; return dd > 8 ? 32 : dd > 1.5 ? 16 : 8; })()).forEach(d => {   /* за месяц донесений больше, чем за день */
      if (d && d.text) pushD({ kind: 'disp', time: inPeriod(d.time, prevClock, newClock), from: str(d.from || 'Донесение', 80), channel: str(d.channel, 24), rel: str(d.reliability, 48), text: str(d.text, 600), letter: normLetter(d.letter) || undefined, issue: d.issue && S.player_known.courses.some(c => c.id === d.issue) ? d.issue : undefined });
    });
    (mech && mech.dispatches || []).forEach(d => pushD({ kind: 'disp', time: newClock, from: d.from, channel: d.channel, rel: d.reliability, text: d.text }));
    (npcOut && npcOut.dispatches || []).forEach(d => pushD({ kind: 'disp', time: inPeriod(d.time, prevClock, newClock), from: d.from, channel: d.channel, rel: d.rel, text: d.text, npc: d.npc }));
    /* люди сами пишут Сарру: сообщение ложится в личную переписку */
    (npcOut && npcOut.says || []).forEach(x => { const n = npcOf(x.id); if (n && aliveNpc(x.id) && !threadOf(x.id).some(m => m.text === x.text)) pushMsg({ kind: 'npc', thr: x.id, who: n.name, text: x.text, first: 1, time: inPeriod(x.time, prevClock, newClock) }); });
    /* войны Сенегала со странами: куда бьют наши и противник в следующий ход (замысел ведущего по приказам игрока) */
    (Array.isArray(r.our_war_ops) ? r.our_war_ops : []).forEach(o => {
      const iw = o && S.world_truth.iwars && S.world_truth.iwars[o.war]; if (!iw || iw.ended || (iw.a !== 'SEN' && iw.b !== 'SEN')) return;
      const pt = v => Array.isArray(v) && v.length === 2 && isFinite(v[0]) && isFinite(v[1]) ? [+v[0], +v[1]] : null;
      const eff = v => ['main', 'limited', 'hold'].includes(v) ? v : 'limited';
      const us = iw.a === 'SEN' ? 'A' : 'B', them = us === 'A' ? 'B' : 'A';
      iw.orders = { [us]: { aim: pt(o.our_aim), effort: eff(o.our_effort) }, [them]: { aim: pt(o.enemy_aim), effort: eff(o.enemy_effort) }, note: str(o.note, 200), at: newClock };
      /* окопы: глубина обороны каждой стороны (решение её штаба, если есть деньги и люди) */
      const DIG = { none: 0, light: 0.4, deep: 1 };
      iw.dig = iw.dig || { A: 0, B: 0 };
      if (o.our_dig in DIG) iw.dig[us] = DIG[o.our_dig];
      if (o.enemy_dig in DIG) iw.dig[them] = DIG[o.enemy_dig];
      /* мобилизация и потери: численность сторон меняет силу ударов */
      const add = (side, v) => { v = +v; if (!isFinite(v) || !v) return; const i = side === 'A' ? 0 : 1; iw.men = iw.men || [null, null]; const base = iw.men[i] || Math.pow(iw.str[i], 2); iw.men[i] = Math.max(100, base + v); iw.str[i] = Math.sqrt(iw.men[i]); };
      add(us, o.our_men_change); add(them, o.enemy_men_change);
    });
    /* переправы: ИИ может взорвать или восстановить (свои у Сенегала и найденные в зоне войны со страной) */
    (Array.isArray(r.crossings) ? r.crossings : []).forEach(c => {
      const x = c && allCrossings().find(q => q.id === c.id); if (!x) return;
      const X = S.world_truth.xing = S.world_truth.xing || {};
      X[x.id] = { state: c.state === 'repaired' ? 'ok' : 'destroyed', at: newClock, by: str(c.by, 60) };
    });
    /* конференция по ходу событий: ведущий собрал людей — в штабе появляется групповой чат */
    applyGroupChat(r); mailTake(r.letters, prevClock, newClock);
    if (r.prompt && str(r.prompt, 200)) pushMsg({ kind: 'ask', text: str(r.prompt, 200), terms: normTerms(r.prompt_terms), options: normOpts(r.prompt_options) });
    const fromMail = S.chat.slice(-60).concat(S.mail || []).filter(m => m.letter && !m.door && !m.letterRead && m.time > prevClock && m.time <= newClock);
    /* война кончилась — событие на экране */
    try {
      const now = ourWars().map(w => w.id);
      warsBefore.filter(w => !now.includes(w.id)).forEach(w => {
        const E = S.world_truth.enemy, won = w.kind === 'civil' ? !!(E && E.defeated) : null;
        queueEvent({ t: newClock, title: w.kind === 'civil' ? (won ? 'Война окончена' : 'Боёв больше нет') : 'Конец войны: ' + w.enemy,
          text: (r.war_end_text && str(r.war_end_text, 600)) || (w.kind === 'civil' ? (won ? 'Последние отряды ' + w.enemy.toLowerCase() + ' сложили оружие или ушли за границу. Сплошного фронта больше нет. Страна ждёт, что вы скажете дальше.' : 'Фронт затих. Что будет дальше — решать вам.') : 'Боевые действия с ' + w.enemy + ' прекращены.'),
          options: Array.isArray(r.war_end_options) && r.war_end_options.length ? normOpts(r.war_end_options) : [{ label: 'Простить тех, кто сдался', x: 'Люди вернутся домой к семьям. Солдаты, потерявшие друзей, будут злиться.', fx: { support: 4, army: -3 } }, { label: 'Судить зачинщиков', x: 'Армия довольна. В деревнях, где их поддерживали, вас станут бояться.', fx: { army: 3, support: -3 } }, { label: 'Пока ничего не объявлять', x: 'Обе стороны будут ждать вашего слова.' }] });
      });
    } catch (e) { }
    if (turned) rulerEvent(newClock, r.event);
    else if (r.event && r.event.title) queueEvent({ t: newClock, pic: wantPic(r.event.find, pictureId(r.event.picture) || pictureFor({ title: str(r.event.title, 80), text: str(r.event.text, 900), topic: str(r.event.picture, 20) })), picture: str(r.event.picture, 20), title: str(r.event.title, 80), text: str(r.event.text, 1100), terms: normTerms(r.event.terms), options: normOpts(r.event.options) });
    { const q = lastAsk(); fromMail.slice(0, 4).forEach(m => letterArrive(m, q)); if (lastAsk()) askEvent(lastAsk()); } await doorsRun(doors, prevClock, newClock);
    try { sm.rep = turnReport(JSON.parse(snap0), r, ord, newClock, mech); } catch (e) { sm.rep = { from: prevClock, orders: ord.now, old: ord.old, met: [], items: [] }; S.hidden_log.push({ t: newClock, what: 'Полный итог не собрался: ' + str(e && e.message, 160) }); } bonusLed = null;
    renderNewsBadge();
    /* после хода открыты донесения: там итог */
    staffView = 'main'; S.ui.talkTo = 'disp';
    hideCard(); renderAll(true); openChat(true); renderStaff(); renderPending(); renderChips(); setTimeout(showNextEvent, stillMode() ? 0 : 1300);   /* сначала видно, как наступил новый день и что изменилось */
    if (debugOn) renderDebug();
  } catch (e) {
    /* ход не состоялся: всё возвращается как было до нажатия «Далее» */
    S = JSON.parse(snap); WorldSim.restore();
    if (e && e.aiStop) aiFail(e.message);
    else aiFail('Ход не удался: ' + str(e && e.message, 120) + '. Всё осталось как до хода.');
    setBusy(false); renderAll(true); renderChat(); return;
  } finally { if (busy) setBusy(false); save(); }
}

/* время донесения от ведущего: внутри периода хода; непонятное — конец хода */
/* где остановился ход «до события». Если ведущий дал негодное время, берём время последнего донесения этого хода, а не самый дальний предел */
function stopAt(p, a, b) {
  const A = Date.parse(a), B = Date.parse(b), at = t => Date.parse(String(t || '').trim().replace(' ', 'T') + 'Z'), x = at(p && p.stop_at); if (x > A && x <= B) return new Date(x).toISOString(); if (x > B) return b;
  const L = ((p && p.dispatches) || []).map(d => at(d && d.time)).filter(t => t > A && t <= B); return new Date(L.length ? Math.max(...L) : Math.min(B, A + 3 * 36e5)).toISOString();
}
const tenseNow = () => ourWars().length > 0 || openAsks().some(q => q.ходов_назад < 4);
/* вопросы, на которые Сарр так и не ответил, от новых к старым */
function openAsks() {
  const L = []; let n = 0; for (let i = S.chat.length - 1; i >= 0 && n < 6; i--) { const m = S.chat[i]; if (m.kind === 'sum') n++; else if (m.kind === 'ask' && !m.done) L.push({ вопрос: m.text, задан: fmtDT(m.time), ходов_назад: n }); } return L.slice(0, 5);
}
function inPeriod(t, a, b) {
  const A = Date.parse(a), B = Date.parse(b); if (!t) return b;
  let x = Date.parse(String(t).trim().replace(' ', 'T') + (/[zZ]|[+-]\d\d:?\d\d$/.test(String(t)) ? '' : 'Z'));
  if (!isFinite(x)) { const m = /^(\d{1,2}):(\d{2})$/.exec(String(t).trim()); if (m) { x = Date.parse(b.slice(0, 11) + m[1].padStart(2, '0') + ':' + m[2] + ':00Z'); if (x > B) x -= 864e5; } }
  return isFinite(x) && x > A && x <= B ? new Date(x).toISOString() : b;
}
/* ---------- ошибка ИИ: ход не делается, причина видна, можно повторить ---------- */
let aiErr = null;
function localAllowed() { return !!navigator.webdriver; }
function aiStop(e, what) {
  const m = str(e && e.message, 260).replace(/^Gemini:\s*/, '');
  AI_LAST = 'не ответил: ' + m;
  const x = new Error('Gemini не ответил (' + what + '): ' + m + '. Ход не сделан, всё осталось как было.'); x.aiStop = true; return x;
}
function aiFail(text, noRetry) {
  aiErr = { text, retry: !noRetry };
  renderAIBadge(); openTab('desk');
}

/* ---------- время ---------- */
function buildTime() {
  const seg = $('#tseg'); seg.textContent = '';
  Object.keys(STEP_LABEL).filter(k => k !== 'year').forEach(k => {
    const b = el('button', '', STEP_LABEL[k]); b.type = 'button'; b.dataset.k = k; b.setAttribute('role', 'radio');
    b.onclick = () => { if (busy) return; S.ui.step = k; renderTime(); save(); };
    seg.append(b);
  });
  if (buildTime.done) return; buildTime.done = true;
  $('#nextBtn').onclick = advance;
  /* свой календарь: системный выбор даты внутри страницы-артефакта не открывается */
  $('#calBtn').onclick = e => { e.stopPropagation(); if (busy) return; const p = $('#calpop'); if (!p.hidden) { p.hidden = true; return; } const base = new Date(S.ui.step === 'to' && S.ui.target ? S.ui.target : addStep(S.clock, 'month')); calView = [base.getUTCFullYear(), base.getUTCMonth()]; renderCal(); p.hidden = false; };
  document.addEventListener('click', e => { const p = $('#calpop'); if (!p.hidden && !p.contains(e.target) && !$('#calBtn').contains(e.target)) p.hidden = true; });
}
let calView = null;
const MON_NOM = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
function renderCal() {
  const p = $('#calpop'); p.textContent = '';
  const [y, m] = calView, now = Date.parse(S.clock), hm = S.clock.slice(11);
  const head = el('div', 'calh');
  const nav = (lbl, dy, dm, title) => { const b = el('button', '', lbl); b.type = 'button'; b.title = title; b.onclick = e => { e.stopPropagation(); let yy = calView[0] + dy, mm = calView[1] + dm; if (mm < 0) { mm = 11; yy--; } if (mm > 11) { mm = 0; yy++; } calView = [yy, mm]; renderCal(); }; return b; };
  head.append(nav('«', -1, 0, 'на год назад'), nav('‹', 0, -1, 'на месяц назад'), el('span', '', MON_NOM[m] + ' ' + y), nav('›', 0, 1, 'на месяц вперёд'), nav('»', 1, 0, 'на год вперёд'));
  const grid = el('div', 'calg');
  ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'].forEach(d => grid.append(el('i', '', d)));
  const first = new Date(Date.UTC(y, m, 1)), off = (first.getUTCDay() + 6) % 7, days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  for (let k = 0; k < off; k++) grid.append(el('span'));
  const sel = S.ui.step === 'to' && S.ui.target ? S.ui.target.slice(0, 10) : '';
  for (let d = 1; d <= days; d++) {
    const iso = y + '-' + pad2(m + 1) + '-' + pad2(d), t = Date.parse(iso + 'T' + hm);
    const b = el('button', iso === sel ? 'on' : '', String(d)); b.type = 'button';
    if (!(t > now) || t > Date.parse(addStep(S.clock, 'month'))) b.disabled = true;
    b.onclick = e => { e.stopPropagation(); if (S.ui.step !== 'to') S.ui.prevStep = S.ui.step; S.ui.step = 'to'; S.ui.target = new Date(t).toISOString(); $('#calpop').hidden = true; renderTime(); save(); };
    grid.append(b);
  }
  p.append(head, grid);
}
/* когда Gemini, по оценке, примет следующий ход (минутный лимит бесплатного ключа): срок виден на самой кнопке хода */
function renderAiWait() {
  const s = typeof AI_SOURCE !== 'undefined' && AI_SOURCE === 'gemini' && typeof gqReadyIn === 'function' ? gqReadyIn() : 0;
  if (s !== renderAiWait.s) { renderAiWait.s = s; if (S) renderTime(); }
}
setInterval(renderAiWait, 1000);
function renderTime() {
  document.querySelectorAll('#tseg button').forEach(b => b.setAttribute('aria-checked', b.dataset.k === S.ui.step ? 'true' : 'false'));
  if (S.ui.step === 'to' && !(S.ui.target && Date.parse(S.ui.target) > Date.parse(S.clock))) S.ui.step = S.ui.prevStep || 'day';
  $('#calBtn').classList.toggle('on', S.ui.step === 'to');
  if (busy) { $('#tnext').textContent = setBusy.label; return; }
  const w = renderAiWait.s || 0, n = S.pending.length;
  const to = S.ui.step === 'event' || !devOn() ? '' : 'до ' + fmtDate(addStep(S.clock, S.ui.step)).replace(/ \d{4}$/, '') + (S.ui.step === 'hour' || S.ui.step === 'day' ? ', ' + fmtTime(addStep(S.clock, S.ui.step)) : '');
  $('#tnext').textContent = [to, w > 0 ? 'лимит Gemini ' + Math.floor(w / 60) + ':' + String(w % 60).padStart(2, '0') : n ? n + ' ' + plural(n, 'приказ', 'приказа', 'приказов') : ''].filter(Boolean).join(' · ');
}

/* голосовой ввод: речь браузера (Chrome, Edge), по-русски; текст появляется в поле, отправляете вы сами.
   Браузер не ставит знаков препинания — каждую фразу (между паузами) оформляем сами: заглавная буква, запятые перед союзами,
   точка или вопрос в конце; продиктованные «запятая», «точка», «вопросительный знак» становятся знаками. */
function punctRu(t) {
  t = String(t || '').replace(/\s+/g, ' ').trim(); if (!t) return '';
  /* \b в JS не понимает кириллицу: границы слова задаём сами */
  const L = '(?<![а-яё])', R = '(?![а-яё])', rx = (w, f) => new RegExp(L + w + R, f || 'gi');
  t = t.replace(rx('\\s*(?:вопросительный знак|знак вопроса)'), '?').replace(rx('\\s*восклицательный знак'), '!')
       .replace(rx('\\s*точка с запятой'), ';').replace(rx('\\s*запятая'), ',').replace(rx('\\s*двоеточие'), ':').replace(rx('\\s*точка'), '.');
  t = t.replace(/\s*(вопросительный знак|знак вопроса)/gi, '?');
  /* запятая перед союзами и союзными словами внутри фразы */
  t = t.replace(new RegExp('([^\\s,.;:!?—-])\\s+(а|но|однако|зато|чтобы|потому что|так как|если|хотя|который|которая|которое|которые|которого|которой|которым|которых|где|куда|откуда|почему|зачем)' + R, 'gi'), '$1, $2');
  t = t.replace(new RegExp('([а-яё]+)\\s+(что)' + R + '(?!\\s*(?:-то|то|ли)' + R + ')', 'gi'), (m, a, b) => /^(потому|так|то|не|ни|вот|ну|а|и|но|за|при|про)$/i.test(a) ? m : a + ', ' + b);
  t = t.replace(/\s+([,.;:!?])/g, '$1').replace(/([,.;:!?])(?=[^\s,.;:!?])/g, '$1 ').replace(/,\s*,/g, ',').replace(/,\s*([.!?])/g, '$1');
  t = t.charAt(0).toUpperCase() + t.slice(1);
  t = t.replace(/([.!?]\s+)([а-яёa-z])/gi, (m, a, b) => a + b.toUpperCase());
  if (!/[.!?…]$/.test(t)) {
    const last = t.split(/[.!?]\s+/).pop();
    const q = rx('^(?:почему|зачем|как|что|где|когда|кто|куда|откуда|сколько|какой|какая|какие|какое|чей|можно ли|разве|неужели)', 'i').test(last) || rx('ли', 'i').test(last.split(' ').slice(0, 4).join(' '));
    t += q ? '?' : '.';
  }
  return t;
}
let voiceStop = () => {};   /* закрыть голосовой ввод; задаёт initVoice */
function initVoice() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition, mic = $('#chatmic'); if (!SR || !mic) return;
  mic.hidden = false;
  /* rec — живая запись; старую, которую закрыли, больше не слушаем: её поздние слова и события не попадают в новую */
  let rec = null, base = '', done = [], want = false, closing = null, watch = 0;
  const inp = () => $('#chatin');
  const show = tmp => { const i = inp(); i.value = base + done.join(' ') + (tmp ? (done.length ? ' ' : '') + tmp : ''); i.scrollTop = i.scrollHeight; };
  const off = () => { want = false; rec = null; clearTimeout(watch); mic.classList.remove('rec'); };
  const say = text => { pushMsg({ kind: 'sys', tab: 'talk', thr: S.ui.talkTo || '', text }); renderStaff(); };
  const start = again => {
    const r = new SR(); let seen = 0, live = false; rec = r;
    r.lang = 'ru-RU'; r.continuous = true; r.interimResults = true; r.maxAlternatives = 1;
    r.onstart = () => { live = true; if (rec === r) clearTimeout(watch); };
    r.onresult = e => {
      if (rec !== r) return;
      let tmp = '';
      for (let k = e.resultIndex; k < e.results.length; k++) {
        const x = e.results[k], t = x[0].transcript;
        if (x.isFinal) { if (k >= seen) { const f = punctRu(t); if (f) done.push(f); seen = k + 1; } }
        else tmp += t;
      }
      show(tmp.trim());
    };
    r.onerror = e => {
      if (rec !== r) return;
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { const first = !again; off(); if (first) say('Браузер не дал доступ к микрофону. Разрешите микрофон для этой страницы и нажмите ещё раз.'); }
    };
    /* браузер сам обрывает запись после паузы — пока вы не нажали «стоп», запись продолжается */
    r.onend = () => {
      if (closing === r) closing = null;
      if (rec !== r) return;
      show('');
      if (want && live) { try { start(true); return; } catch (e) { } }
      off(); if (!document.documentElement.classList.contains('touch')) inp().focus({ preventScroll: true });
    };
    r.start(); mic.classList.add('rec');
    /* браузер промолчал и запись не началась — кнопка не остаётся «нажатой» впустую */
    clearTimeout(watch); watch = setTimeout(() => { if (rec === r && !live) { try { r.abort(); } catch (e) { } off(); if (!again) say('Микрофон не включился. Нажмите на него ещё раз.'); } }, 6000);
  };
  const begin = () => { const i = inp(); base = i.value ? i.value.replace(/\s*$/, ' ') : ''; done = []; try { start(); } catch (e) { off(); say('Микрофон не включился. Нажмите на него ещё раз.'); } };
  /* сообщение ушло — запись закрывается сразу, следующее нажатие начинает новую */
  voiceStop = () => { const r = rec; if (!r) return; off(); closing = r; try { r.abort(); } catch (e) { closing = null; } };
  mic.onclick = () => {
    if (want) { want = false; mic.classList.remove('rec'); if (rec) { try { rec.stop(); } catch (e) { off(); } } return; }
    if (rec) { const r = rec; rec = null; closing = r; try { r.abort(); } catch (e) { closing = null; } }
    want = true; mic.classList.add('rec');
    if (!closing) { begin(); return; }
    /* прошлая запись ещё закрывается: ждём её конца, но не дольше 0,7 с */
    const t0 = Date.now(), tick = () => { if (!want || rec) return; if (closing && Date.now() - t0 < 700) { setTimeout(tick, 40); return; } closing = null; begin(); }; tick();
  };
}
function renderAll(animate) { renderTop(); renderMap(animate); renderTime(); renderAIBadge(); renderWarBar(); }

/* ===== наши войны: значки в левом нижнем углу карты; война кончилась — значок пропадает ===== */
function ourWars() {
  const out = [], E = S.world_truth && S.world_truth.enemy, sh = frontShare();
  if (E && !E.defeated && !E.victorious && (sh == null || sh >= 0.005)) out.push({ id: 'civil', kind: 'civil', title: 'Гражданская война', enemy: enemyName(), share: sh });
  const iw = (S.world_truth && S.world_truth.iwars) || {};
  Object.values(iw).forEach(w => { if (!w || w.ended || (w.a !== 'SEN' && w.b !== 'SEN')) return; const o = w.a === 'SEN' ? w.b : w.a; out.push({ id: 'iw' + o, kind: 'inter', iso: o, title: 'Война: ' + ctyName(o), enemy: ctyName(o), w }); });
  return out;
}
function ctyName(iso) { if (LAND_NAME[iso]) return LAND_NAME[iso]; const g = MapView.countryGeom && MapView.countryGeom(iso); return countryLabel(iso, g ? g.name : iso); }
const SWORDS = '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 4l10 10M4 5l1-1M15 14l-2 2M14 15l4 4M18 19l1.5-1.5"/><path d="M19 4L9 14M20 5l-1-1M9 14l2 2M10 15l-4 4M6 19l-1.5-1.5"/></g></svg>';
const FLAME = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-3 2-4 2-7 2 1 3 3 3 5 1-2 1-5 0-9z" fill="currentColor"/></svg>';
function renderWarBar() {
  const b = $('#warbar'); if (!b) return; b.textContent = '';
  ourWars().forEach(w => {
    const c = el('button', 'warb ' + w.kind); c.type = 'button'; 
    const ic = el('span', 'wic'); ic.innerHTML = Ic('war');
    c.append(ic, el('span', '', w.kind === 'civil' ? 'Гражданская война' : w.title)); c.onclick = () => openWarInfo(w.id); b.append(c);
  });
}
function openWarInfo(id) {
  openLand(false);
  const w = ourWars().find(x => x.id === id); if (!w) return;
  openWin(box => {
    box.append(w.kind === 'civil' ? dossierHead(w.title, 'Положение на ' + fmtDT(S.clock) + ' · по докладам', { cut: cutoutFor('mamadou_dia'), col: 'lat', pic: '161' }) : dossierHead(w.title, 'Положение на ' + fmtDT(S.clock) + ' · по докладам', { col: 'lat', pic: countryPic(w.iso) }));
    const b = el('div', 'wb');
    const sec = (t) => { const d = el('div', 'wsec'); d.append(el('h3', '', t)); b.append(d); return d; };
    const s1 = sec('Противник');
    s1.append(el('p', '', w.enemy));
    if (w.kind === 'civil' && w.share == null) s1.append(el('p', 'dim', 'Линия фронта уточняется: доля занятой земли будет видна после первого хода.'));
    if (w.kind === 'civil' && w.share != null) {
      const prev = S.ui.shareBefore, pct = Math.round(w.share * 1000) / 10, d = prev != null ? Math.round((w.share - prev) * 1000) / 10 : null;
      const e = pct > 0 ? Math.max(1, Math.round(pct)) : 0, bar = el('div', 'landbar'), fill = el('i'), k = el('div', 'landkey'); fill.style.width = e + '%'; bar.append(fill);
      k.append(el('span', 'o', (rulerOut() ? 'Правительство ' : 'За вами ') + (100 - e) + '%'), el('span', 'f', 'За Диа ' + e + '%')); s1.append(bar, k);
      if (d) s1.append(el('p', 'dim', d > 0 ? 'За последний ход они заняли ещё ' + d + '% страны.' : 'За последний ход ваши войска вернули ' + (-d) + '% страны.'));
    }
    const s2 = sec('Последние донесения с фронта');
    const ds = S.chat.filter(m => m.kind === 'disp' && /фронт|армии|бригад|отряд|наступ|отход|котёл|окруж|бой|(?<![а-яё])Диа(?![а-яё])/i.test(m.text + ' ' + m.from)).slice(-5).reverse();
    if (!ds.length) s2.append(el('p', 'dim', 'Пока нет.'));
    ds.forEach(m => s2.append(dispRow(m)));
    const r = el('div', 'brow');
    const a1 = el('button', 'act', 'Показать на карте'); a1.type = 'button'; a1.onclick = () => { closeWin(); if (w.kind === 'civil') MapView.focus(-14.4, 14.4, 60); else focusCountry(w.iso); };
    const a2 = el('button', 'act main', 'Приказ по войне'); a2.type = 'button'; a2.onclick = () => writeOrder('Армии: ');
    r.append(a1, a2); b.append(r); box.append(b);
  }, { side: true });
}

/* ===== события: окно посреди экрана с текстом и, если есть, выбором ===== */
function queueEvent(ev) { S.ev_queue = (S.ev_queue || []).concat([ev]).slice(-6); }
function showNextEvent() {
  const q = S.ev_queue || []; if (!q.length || !$('#evwin').hidden) return;
  const ev = q[0], box = $('#evbox'); box.textContent = '';
  const pc = picEl(ev.pic || pictureFor({ title: ev.title, text: ev.text, topic: ev.picture, iso: ev.iso }));
  const bd = el('div', 'evbody'); box.classList.toggle('evlt', !!ev.lt); ['man', 'post', 'wire', 'hid', 'hand'].forEach(k => box.classList.toggle('via-' + k, !!ev.lt && !!letBy(ev.lk) && viaOf(letBy(ev.lk)) === k)); if (ev.lt) { const m = letBy(ev.lk); if (m && !m.letterRead) m.letterRead = S.clock; }
  bd.append(el('div', 'evdate', (ev.lt ? (letBy(ev.lk) ? viaName(letBy(ev.lk)) : 'Письмо') + ', ' : '') + fmtDT(ev.t || S.clock)), el('h2', '', ev.title || 'Событие')); { const m = ev.lt && letBy(ev.lk); if (m && m.letter.by) bd.append(el('p', 'lt-by', m.letter.by)); } String(ev.text || '').split(/\n+/).filter(Boolean).forEach(t => bd.append(richText('p', t))); if (ev.npc && (REAL_PHOTO[ev.npc] || portraitFor(ev.npc))) { const h = el('div', 'evwho'), t = el('div'); t.append(...[...bd.children].slice(0, 2)); h.append(framed(ev.npc, ev.title || '', 'sm'), t); bd.prepend(h); } if (ev.terms) bd.append(termsBox(ev.terms)); if (ev.lt) box.append(bd); else box.append(pc, bd);
  const opts = Array.isArray(ev.options) && ev.options.length ? ev.options : [{ label: 'Понятно' }];
  const r = el('div', 'evopts');
  opts.slice(0, 5).forEach(o => {
    if (o.act === 'image') o = imageOpt(o.i) || o;
    const bt = choiceBtn(o, opts.length > 1 ? r.children.length + 1 : 0);
    bt.onclick = () => {
      if (box.classList.contains('done')) return; box.classList.add('done'); bt.classList.add('picked');
      S.ev_queue.shift();
      if (o.act === 'new') { S = newGame(); setTimeout(openingEvent, 1600); WorldSim.restore(); settleWars(); staffView = 'main'; closeInspector(); if (GEO_DATA) MapView.setMode(mapMode()); renderAll(); renderChat(); renderNewsBadge(); }
      else if (o.act === 'image') { imageAnswer(o.i); renderTop(); }
      else if (choiceAct(o)) { }
      else if (!o.act && (opts.length > 1 || o.order)) addChoice('Решение по событию «' + (ev.title || '') + '»: ' + (o.order || o.label), o);
      if (o.act !== 'new') (S.ev_log = S.ev_log || []).push({ t: S.clock, title: ev.title, choice: o.label }); S.ev_log = (S.ev_log || []).slice(-40); renderNeeds();
      closeEv(o);
    };
    r.append(bt);
  });
  bd.append(r);
  /* поступить по-своему можно почти всегда: ответ оценит ведущий */
  const free = opts.length > 1 && !rulerDead() && !opts.some(o => ['new', 'door', 'tool'].includes(o.act));
  if (free) bd.append(ownBox(ev.lt ? 'Или ответьте своими словами…' : 'Или поступите по-своему…', ev.lt ? 'Ответить' : 'Приказать', t => {
    if (box.classList.contains('done')) return; const m = ev.lt && letBy(ev.lk), cs = ev.issue && S.player_known.courses.find(c => c.id === ev.issue), q = ev.ask != null && S.chat.find(x => x.kind === 'ask' && x.seq === ev.ask), ok = m ? !m.answer && addOrder(letPre(m) + t) : cs ? (S.pending = S.pending.filter(p => p.issue !== cs.id), decide('issue', cs.id, issueOf(cs).t, polTxt(t, 60), t), true) : q ? askTake(q, { label: t }, letterFor(q)) : addOrder('Решение по событию «' + str(ev.title, 60) + '»: ' + t); if (!ok) return;
    if (m) m.answer = t; if (opts.some(o => o.act === 'image')) imageNow().ask = null; box.classList.add('done'); S.ev_queue.shift(); S.ev_log = (S.ev_log || []).concat([{ t: S.clock, title: ev.title, choice: t }]).slice(-40); renderNeeds(); closeEv({});
  }, S.pending.length >= 12));
  function closeEv(o) {
      const w = $('#evwin'); setTimeout(() => w.classList.remove('in'), 240); setTimeout(() => { w.hidden = true; box.classList.remove('done'); save(); renderBoard(); renderStaffTabs(); if (/^(goals|circle|char|self|purse)$/.test(o.act || '')) { openLand(true, 'cab'); if (o.act !== 'goals') { cabTab = o.act; if (o.seat) seatOpen = o.seat; renderLand(); } else if (o.goal != null) openGoal(o.goal); } showNextEvent(); }, 500);
  }
  const w = $('#evwin'); w.hidden = false; void w.offsetWidth; w.classList.add('in');
}


/* новая игра начинается с первого вопроса на экране. Кто уже видел его и отложил, найдёт его среди значков на карте */
function openingEvent() { if (S.turn || S.opened || S.pending.length) return; S.opened = 1; const m = S.chat.find(q => q.door === 'wait'); if (m) doorEvent(m, true); save(); }
/* ---------- запуск ---------- */
async function initAI() {
  try { AI = await resolveAI(); } catch (e) { AI = null; }
  renderAIBadge();
  /* встроенный ИИ может подключиться позже: пробуем ещё раз */
  if (!AI) [20000, 70000].forEach(ms => setTimeout(async () => { if (AI) return; try { AI = await resolveAI(); } catch (e) { } renderAIBadge(); }, ms));
}

function boot(data) {
  let st = data && data.state;
  if (!st) { try { const raw = localStorage.getItem(SAVE_KEY); if (raw) st = JSON.parse(raw); } catch (e) { } }
  S = migrateState(st) || newGame();
  /* партия прежнего сюжета не продолжается, но её копия остаётся в браузере */
  if (st && st.v && st.v < STATE_VERSION) { try { localStorage.setItem(SAVE_KEY + '_old_v' + st.v, JSON.stringify(st)); } catch (e) { } }
  /* убранная метка «Подор: дружины и гарнизон…» — удаляется и из старых сохранений */
  [S.world_truth && S.world_truth.map, S.player_known && S.player_known.map].forEach(m => { if (m && m.friction) delete m.friction.podor; });
  WorldSim.restore(); mailMigrate();

  buildTop(); buildTime(); initMap();
  /* игра открывается на донесениях */
  staffView = 'main'; S.ui.talkTo = 'disp';
  renderAll(); renderChat(); setTimeout(openingEvent, 1400);

  $('#ctryBtn').onclick = () => openLand(!landOpen() || /^st:/.test(landView)); $('#landClose').onclick = () => openLand(false);
  $('#landBack').onclick = () => { if (cabInside()) { goalView = ''; } else { landView = ''; document.body.classList.remove('cab-open'); } renderLand(); };
  $('#ctryBtn').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLand(!landOpen()); } };
  $('#aibadge').onclick = openAISettings;
  $('#askchip').onclick = () => { openTab('desk'); const i = $('#askin'); if (i) { i.scrollIntoView({ block: 'center' }); i.focus(); } };
  $('#cback').onclick = () => setStaffTab('people');
  applyMapStyle(); applyMapFont(); if (document.fonts) document.fonts.ready.then(() => renderMap(false));
  /* страница не должна прокручиваться: если браузер сдвинул её (фокус в панели за краем экрана) — возвращаем на место */
  const unscroll = () => { [document.documentElement, document.body].forEach(e => { if (e.scrollLeft || e.scrollTop) { e.scrollLeft = 0; e.scrollTop = 0; } }); if (window.scrollX || window.scrollY) window.scrollTo(0, 0); };
  window.addEventListener('scroll', unscroll, true); document.addEventListener('focusin', () => requestAnimationFrame(unscroll));
  $('#setBtn').onclick = openSettings; document.body.classList.toggle('dev', devOn()); if (!devOn()) S.ui.step = 'event'; else if (S.ui.step === 'year') S.ui.step = 'month'; renderTime();
  document.querySelectorAll('#stabs button').forEach(b => { b.onclick = () => openTab(b.dataset.t, true); });
  $('#overlay').addEventListener('click', e => { if (e.target.id === 'overlay') closeWin(); });
  $('#chatClose').onclick = () => openChat(false);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('chat-open') && $('#overlay').hidden && document.activeElement !== $('#chatin')) openChat(false); });
  $('#chatform').addEventListener('submit', e => { e.preventDefault(); sendChat(); });
  initVoice();
  $('#chatin').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChat(); } });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (!$('#overlay').hidden) closeWin(); else if (landOpen()) openLand(false); else closeInspector(); }
    if (e.ctrlKey && e.shiftKey && (e.key === 'G' || e.key === 'g')) { e.preventDefault(); toggleDebug(); }
  });
  openChat(true);
  if (location.hash === '#gm') toggleDebug();
  initAI();
}

(function start() {
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => ({ state: S }));
  if (hot && hot.ready) hot.ready(d => boot(d || {})); else boot((hot && hot.data) || {});
})();

/* все известные переправы: театр Сенегала и зоны идущих войн Сенегала со странами */
function allCrossings() {
  const out = FrontModel.CROSSINGS.slice();
  Object.values((S.world_truth && S.world_truth.iwars) || {}).forEach(iw => { if (!iw.ended && (iw.a === 'SEN' || iw.b === 'SEN')) (iw.xings || []).forEach(x => out.push(x)); });
  return out;
}

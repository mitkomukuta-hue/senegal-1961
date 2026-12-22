'use strict';
/* ============================================================
   world.js — скрытая жизнь мира вне игрока.
   S.hidden_world: L'Unité (глава, совет, филиалы, якорь убийства главы),
   правители и ключевые фигуры с планами, историческая хронология.
   Хранится отдельно от world_truth: в ход ИИ уходит только нужная часть,
   чтобы не тратить лимиты модели.
   ============================================================ */

const NEAR_COUNTRIES = ['Мали', 'Гвинея', 'Мавритания', 'Гамбия', 'Португальская Гвинея', 'Франция'];

/* «1961-06-17/21», «1962-01», «1963-05-22» → мс начала периода */
function hwDateMs(s) {
  const m = String(s || '').match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/);
  if (!m) return NaN;
  return Date.UTC(+m[1], m[2] ? +m[2] - 1 : 0, m[3] ? +m[3] : 1);
}

/* детерминированный генератор по зерну, чтобы выбор не зависел от перезагрузки */
function hwRand(seed) { let x = (seed >>> 0) || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 100000) / 100000; }; }

function initHiddenWorld(seed) {
  if (typeof HIDDEN_WORLD === 'undefined') return null;
  const hw = JSON.parse(JSON.stringify(HIDDEN_WORLD));
  const rnd = hwRand(seed || Date.now());
  /* правители — словарём по id, у каждого журнал действий */
  const rulers = {};
  (hw.rulers.npcs || []).forEach(n => { n.log = n.log || []; rulers[n.id] = n; });
  hw.rulers = { as_of: hw.rulers.as_of, notes: hw.rulers.historical_notes_for_code, npcs: rulers };
  hw.timeline = (hw.timeline.events || []).map((e, i) => Object.assign({ id: 'tl' + i, status: 'pending' }, e));
  /* якорь убийства главы: ветка и момент выбираются тайно при старте и больше не меняются */
  const A = hw.lunite.assassination;
  if (A && Array.isArray(A.branches) && A.branches.length) {
    const b = A.branches[Math.floor(rnd() * A.branches.length)];
    const day = 17 + Math.floor(rnd() * 5), hour = Math.floor(rnd() * 24);
    const chosen = { branch: b.id, at: new Date(Date.UTC(1961, 5, day, hour, 0)).toISOString(), done: false };
    if (b.id === 'foreign_service') chosen.service = ['Франция (SDECE)', 'США (ЦРУ)', 'Гана (служба Нкрумы)', 'Гвинея', 'Португалия (PIDE)'][Math.floor(rnd() * 5)];
    if (b.id === 'ai_own') chosen.note = 'ветку придумывает ведущий в момент события и записывает в world_patch.assassination';
    A.chosen = chosen;
  }
  hw.lunite.head.alive = true;
  return hw;
}

/* выборка для хода: ближнее окружение, упомянутые, недавно действовавшие и несколько случайных */
function hiddenWorldCtx(fromISO, toISO, mentionText) {
  const hw = S.hidden_world; if (!hw) return null;
  const t0 = Date.parse(fromISO), t1 = Date.parse(toISO), txt = String(mentionText || '').toLowerCase();
  const all = Object.values(hw.rulers.npcs);
  const stem = s => String(s).toLowerCase().split(/[\s,()«»"-]+/).filter(w => w.length > 3).map(w => w.slice(0, Math.max(4, w.length - 2)));
  const pick = new Map();
  const add = (n, why) => { if (!pick.has(n.id)) pick.set(n.id, why); };
  /* сначала те, чьим веткам нужно продолжение (недавно действовали), затем упомянутые и ближайшие соседи, затем несколько случайных */
  all.forEach(n => { if ((n.log || []).some(l => Date.parse(l.t) > t0 - 60 * 864e5)) add(n, 'продолжение начатой ветки'); });
  all.forEach(n => { if (stem(n.name).some(w => txt.includes(w))) add(n, 'упомянут игроком или штабом'); });
  all.forEach(n => { if (NEAR_COUNTRIES.includes(n.country)) add(n, 'сосед или метрополия'); });
  const rest = all.filter(n => !pick.has(n.id)), rnd = hwRand((S.turn + 1) * 7919);
  for (let i = 0; i < 5 && rest.length; i++) add(rest.splice(Math.floor(rnd() * rest.length), 1)[0], 'случайная выборка');
  const horizon = t1 + 45 * 864e5;
  const tl = hw.timeline.filter(e => e.status === 'pending' && hwDateMs(e.date) <= horizon);
  const done = hw.timeline.filter(e => e.status !== 'pending').slice(-5);
  return {
    правила: 'Скрытая база мира. Двигай планы NPC только при выполненном if, бросок по chance_week с пересчётом на шаг времени; ход в час почти никогда не двигает планы. Действия не обязаны быть значимыми: чаще это мелкие шаги (встреча, письмо, кадровая перестановка, поездка, слух, ссора), крупные — редко. Мир реагирует сам: другие страны и NPC отвечают на действия друг друга и игрока. Меняй, отменяй и добавляй планы при смене обстановки, каждое действие пиши в log с причиной. Хронология — только исторический фон, а не обязательный сценарий: событие случается, лишь если его причины в нашем мире налицо; если причины изменились, сдвинь, измени или отмени его. Реальные правители по умолчанию не члены сети. Тяжёлые повороты — 2–4 за партию.',
    l_unite: hw.lunite,
    npcs_в_ходе: [...pick.entries()].map(([id, why]) => Object.assign({ почему_в_выборке: why }, hw.rulers.npcs[id])),
    остальные_npc: all.filter(n => !pick.has(n.id)).map(n => n.id + ' · ' + n.name + ' · ' + n.title),
    хронология_впереди: tl,
    хронология_прошедшее: done,
    исторические_заметки: hw.rulers.notes,
    статусы_стран: (() => { const o = {}; Object.keys(typeof AFRICA_1961 !== 'undefined' ? AFRICA_1961 : {}).forEach(iso => { const s = countryStatus(iso); if (s) o[iso] = s[0] + (s[1] ? ' · ' + s[1] : ''); }); return o; })(),
    коды_статусов: typeof AFRICA_STATUS_TXT !== 'undefined' ? AFRICA_STATUS_TXT : null
  };
}

/* применение world_patch из ответа ведущего */
function hwFindNpc(id) {
  const hw = S.hidden_world; if (!hw) return null;
  if (hw.rulers.npcs[id]) return hw.rulers.npcs[id];
  const L = hw.lunite;
  if (L.head && L.head.id === id) return L.head;
  const m = (L.council && L.council.members || []).find(x => x.id === id);
  return m || null;
}
function applyWorldPatch(wp, stampISO) {
  const hw = S.hidden_world; if (!hw || !wp || typeof wp !== 'object') return;
  const str = (v, n) => String(v == null ? '' : v).slice(0, n);
  if (wp.npcs && typeof wp.npcs === 'object') {
    for (const id of Object.keys(wp.npcs)) {
      if (!safeKey(id)) continue;
      const u = wp.npcs[id]; if (!u || typeof u !== 'object') continue;
      let n = hwFindNpc(id);
      if (!n) { if (!u.name) continue; n = hw.rulers.npcs[id] = { id, name: str(u.name, 80), title: str(u.title, 120), country: str(u.country, 60), log: [] }; }
      n.log = n.log || [];
      (Array.isArray(u.log_add) ? u.log_add : []).forEach(l => { if (l && l.what) n.log.push({ t: stampISO || S.clock, what: str(l.what, 400), why: str(l.why, 240), seen_as: str(l.seen_as, 80) }); });
      if (n.log.length > 40) n.log = n.log.slice(-40);
      if (Array.isArray(u.agenda)) n.agenda = u.agenda.slice(0, 12);
      ['goals', 'fears'].forEach(k => { if (Array.isArray(u[k])) n[k] = u[k].slice(0, 8).map(x => str(x, 200)); });
      if (u.attitude && typeof u.attitude === 'object') n.attitude = Object.assign(n.attitude || {}, u.attitude);
      ['status', 'location', 'title'].forEach(k => { if (typeof u[k] === 'string') n[k] = str(u[k], 160); });
    }
  }
  if (Array.isArray(wp.timeline)) {
    wp.timeline.forEach(x => {
      if (!x || typeof x !== 'object') return;
      const e = hw.timeline.find(q => q.id === x.id);
      if (e) {
        if (['done', 'moved', 'cancelled', 'changed', 'pending'].includes(x.status)) e.status = x.status === 'moved' || x.status === 'changed' ? 'pending' : x.status;
        if (x.new_date) e.date = str(x.new_date, 20);
        if (x.what) e.what = str(x.what, 300);
        if (x.note) e.note = str(x.note, 300);
      } else if (x.what && x.date) hw.timeline.push({ id: 'tl' + hw.timeline.length, status: 'pending', date: str(x.date, 20), where: str(x.where, 80), what: str(x.what, 300), added: true });
    });
  }
  /* смена статуса стран (независимость, переворот, аннексия, распад) — общеизвестный факт: в правду и в известное штабу */
  if (wp.countries && typeof wp.countries === 'object') {
    const W = S.world_truth, K = S.player_known; W.countries = W.countries || {}; K.countries = K.countries || {};
    for (const iso of Object.keys(wp.countries)) {
      if (!/^[A-Z]{3}$/.test(iso)) continue;
      const u = wp.countries[iso]; if (!u || typeof u !== 'object') continue;
      if (u.status && !(typeof AFRICA_STATUS_TXT !== 'undefined' && AFRICA_STATUS_TXT[u.status])) continue;
      const v = { status: u.status || (countryStatus(iso) || [])[0] || 'independent', metropole: u.metropole ? str(u.metropole, 60) : null, note: str(u.note, 200), name: u.name ? str(u.name, 60) : undefined, since: stampISO || S.clock };
      W.countries[iso] = v; K.countries[iso] = Object.assign({}, v);
    }
  }
  if (wp.lunite && typeof wp.lunite === 'object') {
    const lp = clone(wp.lunite); delete lp.assassination; delete lp.secrecy;
    deepMerge(hw.lunite, lp);
  }
  if (wp.assassination && typeof wp.assassination === 'object' && hw.lunite.assassination && hw.lunite.assassination.chosen) {
    const c = hw.lunite.assassination.chosen;
    if (wp.assassination.done === true) { c.done = true; hw.lunite.head.alive = false; }
    if (wp.assassination.detail) c.detail = str(wp.assassination.detail, 600);
  }
}

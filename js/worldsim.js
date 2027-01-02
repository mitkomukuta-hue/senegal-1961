'use strict';
/* ============================================================
   worldsim.js — мир вне театра живёт сам, даже без ИИ:
   · конфликты из REGION_SITUATIONS после последнего ключевого кадра
     продолжаются: фронт ползёт, война кончается победой, перемирием
     или поражением повстанцев;
   · колонии со временем получают независимость (темп зависит от
     метрополии и от войны), метрополии переживают смену режима;
   · в независимых странах — перевороты, кризисы, новые гражданские войны;
   · всё общеизвестное идёт в ленту новостей и метками на карту.
   Вероятности — годовые; на коротком шаге событий почти нет.
   Ничего не предрешено историей: история — только фон.
   ============================================================ */
const WorldSim = (() => {
  const rnd = (a, b) => a + Math.random() * (b - a);
  const chance = p => Math.random() < p;
  const clampv = (v, a, b) => v < a ? a : v > b ? b : v;
  const YEAR_H = 8760;
  /* годовая вероятность независимости по метрополии (без войны) */
  const DECOL = { 'Великобритания': 0.17, 'Франция': 0.09, 'Бельгия': 0.45, 'Испания': 0.05, 'Португалия': 0.015, 'ЮАР': 0.025, 'Италия': 0.2 };
  const DEP = ['colony', 'overseas', 'trust', 'protectorate', 'mandate', 'federation', 'war'];
  const W = () => S.world_truth;

  const area = ring => { let a = 0; for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a / 2); };
  const centroid = ring => { let x = 0, y = 0; ring.forEach(p => { x += p[0]; y += p[1]; }); return [x / ring.length, y / ring.length]; };
  const isSeed = P => P.every(p => Math.abs(p[0] - P[0][0]) < 1e-6 && Math.abs(p[1] - P[0][1]) < 1e-6);
  function resample(ring, n) {
    const L = [0]; for (let i = 1; i <= ring.length; i++) L.push(L[i - 1] + Math.hypot(ring[i % ring.length][0] - ring[i - 1][0], ring[i % ring.length][1] - ring[i - 1][1]));
    const tot = L[L.length - 1], out = [];
    for (let k = 0; k < n; k++) { const d = tot * k / n; let i = 0; while (i < ring.length - 1 && L[i + 1] < d) i++; const u = (d - L[i]) / ((L[i + 1] - L[i]) || 1), a = ring[i], b = ring[(i + 1) % ring.length]; out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); }
    return out;
  }
  function mainRing(iso) {
    const g = typeof MapView !== 'undefined' && MapView.countryGeom ? MapView.countryGeom(iso) : null;
    if (!g || !g.rings || !g.rings.length) return null;
    return g.rings.slice().sort((a, b) => area(b) - area(a))[0];
  }
  const inRing = (p, R) => { let c = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) { const a = R[i], b = R[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const nameOf = iso => { const g = typeof MapView !== 'undefined' && MapView.countryGeom && MapView.countryGeom(iso); return countryNameNow(iso, g ? g.name : iso); };
  const year = iso => String(iso).slice(0, 4);

  /* ---------- новости и метки ---------- */
  /* дата события — случайный момент внутри хода, чтобы при долгом переходе метки не вспыхивали все разом */
  let WIN = null;
  const evDate = () => WIN ? new Date(WIN[0] + Math.random() * (WIN[1] - WIN[0])).toISOString() : null;
  function news(toISO, iso, kind, text, mark) {
    toISO = evDate() || toISO;
    S.news = S.news || []; S.news.push({ t: toISO, iso: iso || '', kind, text });
    if (S.news.length > 400) S.news.splice(0, S.news.length - 400);
    S.news_unread = (S.news_unread || 0) + 1;
    if (mark) {
      const kp = S.player_known.map.political; kp.events = kp.events || {};
      const id = 'ws_' + (S.ws_seq = (S.ws_seq || 0) + 1);
      const from = toISO.slice(0, 10), to = new Date(Date.parse(toISO) + (mark.days || 120) * 864e5).toISOString().slice(0, 10);
      kp.events[id] = { id, name: mark.name, lon: mark.lon, lat: mark.lat, iso: iso || '', type: mark.type, from, to, text, world: false, upd: S.turn };
      const ids = Object.keys(kp.events).filter(k => k.indexOf('ws_') === 0);
      if (ids.length > 120) ids.slice(0, ids.length - 120).forEach(k => delete kp.events[k]);
    }
  }
  function setCountry(iso, v, named) {   /* named — главу страны назовут отдельно */
    const Wt = W(), K = S.player_known; Wt.countries = Wt.countries || {}; K.countries = K.countries || {};
    const cur = countryStatus(iso) || ['independent', null, ''];
    const n = Object.assign({ status: cur[0], metropole: cur[1] || null, note: cur[2] || '' }, (K.countries[iso] || {}), v);
    Wt.countries[iso] = n; K.countries[iso] = Object.assign({}, n);
    if (v.status === 'independent' && DEP.includes(cur[0]) && !named) pickHead(iso, /после войны/.test(v.note || '') ? 'rebels' : 'independence', evDate() || S.clock);
    const F = K.foreign && K.foreign[iso];
    if (F && typeof F === 'object' && n.status === 'independent' && /колони|протекторат|губернатор|провинци/.test((F.regime || '') + (F.leader || ''))) { F.regime = 'независимое государство'; F.leader = 'новое правительство'; }
  }

  /* ---------- конфликты после истории ---------- */
  const keyOf = (R, f) => R.id + '|' + f.id;
  /* мир свободен с начала игры: история — только исходное положение. Живая фаза конфликта начинается
     с последнего известного кадра на день начала игры (или с первого появления стороны, если она появляется позже) */
  const GAME_START = Date.parse('1961-06-12T00:00:00Z');
  function lastKey(f) {
    if (!f.keys || !f.keys.length) return null;
    /* сторона, которая появляется уже после начала игры: живая фаза — с первого кадра, где у неё есть земля */
    if (Date.parse(f.keys[0][0]) > GAME_START) return f.keys.find(x => !isSeed(x[1])) || f.keys[f.keys.length - 1];
    const t0 = GAME_START; let k = f.keys[0];
    for (const x of f.keys) if (Date.parse(x[0]) <= t0) k = x;
    return k;
  }
  /* многоугольник фронта на момент t: undefined — смотреть ключевые кадры, null — конфликт кончился */
  function dynPoly(f, t) {
    if (typeof S === 'undefined' || !S || !S.world_truth || !f || !f.__rid) return undefined;
    if ((S.world_truth.sit_absorb || {})[f.__rid + '|' + f.id]) return null;
    const d = (S.world_truth.sit_dyn || {})[f.__rid + '|' + f.id]; if (!d) return undefined;
    if (t < Date.parse(d.since)) return undefined;
    if (d.ended && t >= Date.parse(d.ended)) return null;
    if (d.poly && d.more && d.more.length) { const p = d.poly.slice(); p.more = d.more; return p; }
    return d.poly;
  }
  const inPoly = (p, R) => { let c = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) { const a = R[i], b = R[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  /* два района соприкасаются: вершина одного внутри другого или вершины ближе tol градусов */
  const polyTouch = (A, B, tol) => A.some(p => inPoly(p, B)) || B.some(p => inPoly(p, A)) || A.some(p => B.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < tol));
  function ensureTags() { (typeof REGION_SITUATIONS !== 'undefined' ? REGION_SITUATIONS : []).forEach(R => (R.fronts || []).forEach(f => { f.__rid = R.id; })); }
  function stepSituations(fromISO, toISO, years, ai) {
    const Wt = W(); Wt.sit_dyn = Wt.sit_dyn || {}; Wt.sit_grid = Wt.sit_grid || {}; Wt.sit_absorb = Wt.sit_absorb || {};
    const t = Date.parse(toISO);
    REGION_SITUATIONS.forEach(R => {
      if (R.from && Date.parse(R.from) > t) return;
      if (R.to && Date.parse(R.to) < t) return;
      const ring = mainRing(R.iso); if (!ring) return;
      /* стороны, у которых история кончилась и началась «живая» фаза; индекс в сетке — место во списке фронтов (не меняется) */
      const sides = [];
      (R.fronts || []).forEach((f, i) => {
        if (f.kind === 'gov' || f.nofront || !f.keys || !f.keys.length) return;
        if (f.to && Date.parse(f.to) < t) return;
        const k = keyOf(R, f);
        if (Wt.sit_absorb[k]) return;
        /* новый очаг той же стороны там, где она уже воюет «вживую», — это та же война: он вливается в неё, а не рисуется поверх */
        if (!Wt.sit_dyn[k] && f.from && Date.parse(f.from) > GAME_START && Date.parse(f.from) <= t) {
          const fk = lastKey(f)[1];
          const sib = (R.fronts || []).find(g => g !== f && g.kind === f.kind && Wt.sit_dyn[keyOf(R, g)] && !Wt.sit_dyn[keyOf(R, g)].ended && Wt.sit_dyn[keyOf(R, g)].poly);
          if (sib && polyTouch(fk, Wt.sit_dyn[keyOf(R, sib)].poly, 0.3)) { Wt.sit_absorb[k] = keyOf(R, sib); return; }
        }
        const lk = lastKey(f); if (Date.parse(lk[0]) > t || isSeed(lk[1])) return;
        let d = Wt.sit_dyn[k];
        if (d && d.iw) return;
        if (!d) d = Wt.sit_dyn[k] = { since: lk[0], poly: lk[1].map(p => p.slice()), mom: rnd(-0.3, 0.15), frozen: false, ended: null };
        if (d.ended) return;
        sides.push({ f, d, idx: i + 1 });
      });
      if (!sides.length) return;
      const evs = SitWar.step(R, ring, sides, years, ai, Wt.sit_grid);
      /* без ИИ: затяжная война без перевеса может кончиться договором (автономия, раздел полномочий, вывод войск) */
      if (!ai) sides.forEach(x => {
        if (x.d.ended || x.d.frozen) return;
        const yr = (t - Date.parse(x.d.since)) / 864e5 / 365;
        if (yr > 3 && Math.abs(x.d.mom) < 0.2 && chance(1 - Math.pow(1 - 0.08, years))) {
          const c = centroid(x.d.poly || ring);
          if (x.f.kind === 'foreign') { x.d.ended = toISO; news(toISO, R.iso, 'diplomacy', R.title + ': подписан мирный договор; войска отводятся за прежнюю границу.', { name: 'Мирный договор', lon: c[0], lat: c[1], type: 'diplomacy', days: 240 }); }
          else {
            /* условия мира зависят от того, кто сколько держит: у сильных повстанцев — больше, у слабых — меньше */
            const nm2 = x.f.name || 'повстанцы', sh = SitWar.share(R, ring, Wt.sit_grid, x.idx) || 0, sec = x.f.kind === 'secession' || x.f.sec;
            const opts = sec
              ? [[0.4 + sh, 'frozen', 'перемирие по линии фронта; ' + nm2 + ' фактически управляют своим краем, столица его не признаёт'],
                 [0.5 - sh * 0.5, 'ended', 'соглашение об автономии: край остаётся в составе страны, получает своё собрание и долю доходов; отряды распущены'],
                 [sh > 0.25 ? 0.35 : 0.05, 'frozen', 'правительство признало самоуправление края на переходный срок; вопрос о независимости отложен']]
              : [[0.45 - sh * 0.4, 'ended', nm2 + ' складывают оружие в обмен на амнистию'],
                 [0.2 + sh, 'ended', 'соглашение о разделе власти: лидеры ' + nm2 + ' входят в правительство, их отряды — в армию'],
                 [0.15 + sh * 0.8, 'frozen', 'перемирие: стороны остаются на своих позициях, переговоры продолжаются'],
                 [0.12, 'ended', 'досрочные выборы под наблюдением соседей; ' + nm2 + ' превращаются в партию']];
            let r0 = Math.random() * opts.reduce((a, o) => a + Math.max(0.01, o[0]), 0), pick = opts[0];
            for (const o of opts) { r0 -= Math.max(0.01, o[0]); if (r0 <= 0) { pick = o; break; } }
            if (pick[1] === 'frozen') x.d.frozen = true; else x.d.ended = toISO;
            news(toISO, R.iso, 'diplomacy', R.title + ': ' + pick[2] + '.', { name: pick[1] === 'frozen' ? 'Перемирие' : 'Мирное соглашение', lon: c[0], lat: c[1], type: 'diplomacy', days: 240 });
          }
        }
      });
      evs.forEach(e => {
        const f = e.side.f, d = e.side.d, c = centroid(d.poly || ring);
        if (e.type === 'capital') { news(toISO, R.iso, 'war', e.lost ? nameOf(R.iso) + ': ' + (f.name || 'повстанцы') + ' вошли в столицу. Правительство перебралось в другой город и обещает вернуть её; часть армии разбежалась.' : nameOf(R.iso) + ': правительственные войска вернули столицу.', { name: e.lost ? 'Столица пала' : 'Столица возвращена', lon: c[0], lat: c[1], type: 'war', days: 200 }); return; }
        d.ended = toISO;
        if (f.kind === 'foreign') {
          const occ = (R.title.split(' — ')[0] || 'противник');
          if (e.winner === 'gov') { d.winner = 'gov'; news(toISO, R.iso, 'war', R.title + ': войска ' + nameOf(R.iso) + ' вытеснили противника за границу. ' + occ + ' отводит войска; граница прежняя.', { name: 'Конец войны', lon: c[0], lat: c[1], type: 'war', days: 240 }); }
          else { d.ended = null; d.frozen = true; d.winner = 'hold'; news(toISO, R.iso, 'diplomacy', R.title + ': перемирие по линии фронта; занятый район остаётся под контролем стороны «' + occ + '».', { name: 'Перемирие', lon: c[0], lat: c[1], type: 'diplomacy', days: 240 }); }
          return;
        }
        if (e.winner === 'gov') {
          d.winner = 'gov';
          news(toISO, R.iso, 'war', R.title + ': ' + (f.name || 'повстанцы') + (e.reason === 'capitulation' ? ' капитулировали: у них почти не осталось земли и людей.' : ' потеряли последние районы; организованное сопротивление прекратилось.'), { name: e.reason === 'capitulation' ? 'Капитуляция' : 'Конец войны', lon: c[0], lat: c[1], type: 'milestone', days: 200 });
        } else {
          d.winner = f.kind;
          const nm = nameOf(R.iso), dep = DEP.includes((countryStatus(R.iso) || [])[0]);
          if (f.kind === 'secession' || f.kind === 'kasai' || f.sec) { d.ended = null; d.frozen = true; news(toISO, R.iso, 'war', R.title + ': ' + (f.name || 'сепаратисты') + ' удержали свою территорию; центральная власть прекратила наступление. Раздел страны де-факто.', { name: 'Раздел страны', lon: c[0], lat: c[1], type: 'milestone', days: 300 }); }
          else {
            /* победа: остальные стороны этой войны либо мирятся с новой властью, либо воюют дальше уже против неё */
            sides.forEach(o => { if (o !== e.side && !o.d.ended && !o.d.frozen) { if (chance(0.5)) { o.d.ended = toISO; o.d.winner = 'merged'; } else o.d.mom = clampv((o.d.mom || 0) + 0.1, -1, 1); } });
            let i2 = '';
            if (dep) setCountry(R.iso, { status: 'independent', metropole: null, note: 'независимость с ' + year(toISO) + ' после войны' }); else i2 = newRegime(R.iso, toISO, 'власть у бывших повстанцев с');
            /* страна перекрашивается в цвет новой власти — заметно отличный от соседей */
            recolor(R.iso);
            news(toISO, R.iso, 'war', nm + ': ' + (f.name || 'повстанцы') + (dep ? ' победили; страна независима.' : ' взяли столицу; прежнее правительство пало. Новая власть: ' + i2 + '.'), { name: dep ? 'Независимость' : 'Смена власти', lon: c[0], lat: c[1], type: 'milestone', days: 300 }); }
        }
      });
    });
  }


  /* конфликт без даты окончания не длится вечно: когда все его фронты погасли — он закончен;
     партизанская война без фронта затихает через несколько лет после последнего известного события */
  function closeSituations(toISO, ai) {
    const Wt = W(), t = Date.parse(toISO); Wt.sit_to = Wt.sit_to || {}; Wt.sit_plan = Wt.sit_plan || {};
    REGION_SITUATIONS.forEach(R => {
      if (R.to || (R.from && Date.parse(R.from) > t)) return;
      const fr = (R.fronts || []).filter(f => f.kind !== 'gov' && f.keys && f.keys.length && !f.nofront);
      let endAt = null;
      if (fr.length) {
        const live = fr.some(f => { if (f.from && Date.parse(f.from) > t) return true; const d = (Wt.sit_dyn || {})[R.id + '|' + f.id]; if (d) return !d.ended; const lk = lastKey(f); return !isSeed(lk[1]) || Date.parse(lk[0]) > t; });
        if (!live) endAt = toISO;
      } else if (!ai) {
        const dates = [R.from].concat((R.phases || []).map(p => p[0])).concat((R.fronts || []).map(f => f.from)).filter(Boolean).map(d => Date.parse(d));
        const last = Math.max(...dates, Date.parse('1961-06-12'));
        if (!Wt.sit_plan[R.id]) Wt.sit_plan[R.id] = new Date(last + rnd(3, 14) * 365 * 864e5).toISOString();
        if (t >= Date.parse(Wt.sit_plan[R.id])) { endAt = Wt.sit_plan[R.id]; news(toISO, R.iso, 'war', R.title + ': вооружённая борьба затихла; крупных столкновений больше нет.', null); }
      }
      if (endAt) { Wt.sit_to[R.id] = endAt.slice(0, 10); R.to = Wt.sit_to[R.id]; R.__toSim = true; }
    });
  }

  /* ---------- новые войны (созданные миром) ---------- */
  function addDynSituation(def) {
    if (REGION_SITUATIONS.some(R => R.id === def.id)) return;
    const fk = def.kind === 'foreign' ? 'foreign' : 'insurgent';
    const R = { id: def.id, iso: def.iso, title: def.title, from: def.from, summary: def.summary, phases: [[def.from, def.summary]], sides: { gov: def.gov || 'правительство', [fk]: def.ins || 'повстанцы' }, zones: [], lines: [], points: [], dyn: true,
      fronts: [{ id: 'f', name: def.insName || 'Повстанцы', kind: fk, clip: def.iso, note: def.summary, keys: [[def.from, def.poly]] }] };
    R.fronts[0].__rid = R.id; if (def.sec) R.fronts[0].sec = true;
    (def.extra || []).forEach(x => R.fronts.push({ id: x.id, name: x.name, kind: fk, clip: def.iso, note: x.note || def.summary, keys: [[x.from, x.poly]], __rid: R.id, sec: !!x.sec }));
    REGION_SITUATIONS.push(R);
    if (typeof SIT_VS !== 'undefined') SIT_VS[R.id] = [['gov', def.govShort || 'правительство'], [fk, def.insShort || 'повстанцы', def.insGen || 'повстанцев']];
    if (def.occupier) { W().conflict_status = W().conflict_status || {}; W().conflict_status[def.id + '|foreign'] = { class: 'occupation', occupier: def.occupier }; }
  }
  function restore() {
    ensureTags();
    headsRestore();
    for (let i = REGION_SITUATIONS.length - 1; i >= 0; i--) if (REGION_SITUATIONS[i].dyn) REGION_SITUATIONS.splice(i, 1);
    REGION_SITUATIONS.forEach(R => { if (R.__toSim) { delete R.to; delete R.__toSim; } });
    ((S && S.world_truth && S.world_truth.dyn_sits) || []).forEach(addDynSituation);
    const st = (S && S.world_truth && S.world_truth.sit_to) || {};
    REGION_SITUATIONS.forEach(R => { if (st[R.id] && !R.to) { R.to = st[R.id]; R.__toSim = true; } });
  }
  const DIRS = [['север', 'севера', 0, 1], ['юг', 'юга', 0, -1], ['запад', 'запада', -1, 0], ['восток', 'востока', 1, 0]];
  function startWar(iso, toISO, kind, opt) {
    opt = opt || {};
    const ring = mainRing(iso); if (!ring) return false;
    const DI = { north: 0, south: 1, west: 2, east: 3 };
    const c = centroid(ring), A = area(ring), dirI = DI[opt.where] != null ? DI[opt.where] : Math.floor(Math.random() * 4), D = DIRS[dirI];
    const center = opt.where === 'center';
    /* очаг — у края страны в выбранной стороне света */
    let best = null, bv = -1e9; ring.forEach(p => { const v = (p[0] - c[0]) * D[2] + (p[1] - c[1]) * D[3] + rnd(-0.3, 0.3); if (v > bv) { bv = v; best = p; } });
    const seed = center ? c : [c[0] + (best[0] - c[0]) * 0.72, c[1] + (best[1] - c[1]) * 0.72];
    const r = Math.sqrt(A) * rnd(0.12, 0.22);
    const poly = []; for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2, rr = r * rnd(0.6, 1.3); poly.push([seed[0] + Math.cos(a) * rr, seed[1] + Math.sin(a) * rr * 0.95]); }
    const nm = nameOf(iso), n = (W().dyn_sits || []).length + 1, from = toISO.slice(0, 10);
    const dep = kind === 'liberation';
    const rb = opt.rebels ? String(opt.rebels).slice(0, 50) : null, gv = opt.gov ? String(opt.gov).slice(0, 50) : null;
    let def = dep
      ? { id: 'dyn' + n, iso, from, poly, title: nm + ': война за независимость', summary: 'Вооружённое движение за независимость начало действовать на ' + D[0] + 'е страны.', gov: 'колониальная администрация и армия', ins: 'движение за независимость', insName: 'Повстанцы ' + D[1], govShort: (countryStatus(iso) || [])[1] || 'метрополия', insShort: 'повстанцы', insGen: 'повстанцев' }
      : { id: 'dyn' + n, iso, from, poly, title: nm + ': мятеж на ' + D[0] + 'е', summary: 'На ' + D[0] + 'е страны вооружённые отряды вышли из подчинения столице и держат часть территории.', gov: 'правительство', ins: 'мятежники ' + D[1], insName: 'Мятежники ' + D[1], govShort: 'правительство', insShort: 'мятежники', insGen: 'мятежников' };
    if (rb) def = Object.assign(def, { ins: rb, insName: rb, insShort: rb, insGen: rb });
    if (gv) def = Object.assign(def, { gov: gv, govShort: gv });
    if (opt.title) def.title = String(opt.title).slice(0, 80);
    if (opt.text) def.summary = String(opt.text).slice(0, 300);
    if (kind === 'secession') { def.title = opt.title || (nm + ': отделение ' + D[1]); def.sec = true; }
    W().dyn_sits = (W().dyn_sits || []).concat([def]);
    addDynSituation(def);
    W().sit_dyn = W().sit_dyn || {}; W().sit_dyn[def.id + '|f'] = { since: from, poly: poly.slice(), mom: rnd(-0.1, 0.35), frozen: false, ended: null, bias: dep ? rnd(0.002, 0.014) : rnd(-0.008, 0.012) };
    if (!opt.silent) news(toISO, iso, 'war', def.title + '. ' + def.summary, { name: dep ? 'Восстание' : 'Мятеж', lon: seed[0], lat: seed[1], type: 'war', days: 200 });
    else if (opt.mark) news(toISO, iso, 'war', opt.text || def.summary, { name: opt.mark, lon: seed[0], lat: seed[1], type: 'war', days: 200 });
    if (dep && (countryStatus(iso) || [])[0] !== 'war') setCountry(iso, { status: 'war', note: 'война за независимость с ' + year(toISO) });
    /* иногда полыхает сразу в нескольких местах: несколько группировок, каждая сама за себя */
    if (!dep && !opt.single && chance(0.3)) { const k = chance(0.4) ? 2 : 1; for (let q = 0; q < k; q++) addFaction(def.id, toISO, { silent: true }); }
    return true;
  }
  /* новая группировка в идущей войне: свой район, своё название, воюет с правительством */
  const FACTION_NAMES = ['Фронт национального спасения', 'Народная армия освобождения', 'Революционный совет', 'Движение за демократию', 'Союз северных племён', 'Исламский фронт', 'Патриотический фронт', 'Армия сопротивления', 'Объединённый фронт', 'Народное движение за единство', 'Повстанцы мятежного гарнизона', 'Ополчение юга'];
  function recolor(iso) {
    const Wt = W(); Wt.ws = Wt.ws || { coup: {}, regime: {} }; Wt.ws.col = Wt.ws.col || {};
    const c = typeof MapView !== 'undefined' && MapView.pickColor ? MapView.pickColor(iso) : null;
    if (c) { Wt.ws.col[iso] = c; if (MapView.repaintCountries) MapView.repaintCountries(); }
  }
  if (typeof window !== 'undefined') window.countryColorOverride = iso => { const w = typeof S !== 'undefined' && S && S.world_truth && S.world_truth.ws; return w && w.col ? w.col[iso] || null : null; };
  function addFaction(sid, toISO, opt) {
    opt = opt || {};
    const def = (W().dyn_sits || []).find(d => d.id === sid); if (!def || def.iw) return false;
    const R = REGION_SITUATIONS.find(x => x.id === sid); if (!R || (R.fronts || []).length >= 4) return false;
    const ring = mainRing(def.iso); if (!ring) return false;
    const c = centroid(ring), A = area(ring), D = DIRS[Math.floor(Math.random() * 4)];
    let best = null, bv = -1e9; ring.forEach(p => { const v = (p[0] - c[0]) * D[2] + (p[1] - c[1]) * D[3] + rnd(-0.3, 0.3); if (v > bv) { bv = v; best = p; } });
    const seed = [c[0] + (best[0] - c[0]) * 0.7, c[1] + (best[1] - c[1]) * 0.7], rr0 = Math.sqrt(A) * rnd(0.09, 0.17);
    const poly = []; for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2, rr = rr0 * rnd(0.6, 1.3); poly.push([seed[0] + Math.cos(a) * rr, seed[1] + Math.sin(a) * rr]); }
    const used = (R.fronts || []).map(f => f.name);
    const name = opt.name || FACTION_NAMES.filter(n => used.indexOf(n) < 0)[Math.floor(Math.random() * 8)] || 'Новая группировка';
    const id = 'f' + ((R.fronts || []).length + 1), from = toISO.slice(0, 10);
    const x = { id, name, from, poly, sec: chance(0.2) };
    def.extra = (def.extra || []).concat([x]);
    R.fronts.push({ id, name, kind: R.fronts[0].kind, clip: def.iso, note: def.summary, keys: [[from, poly]], __rid: R.id, sec: x.sec });
    W().sit_dyn[sid + '|' + id] = { since: from, poly: poly.slice(), mom: rnd(-0.1, 0.3), frozen: false, ended: null };
    if (!opt.silent) news(toISO, def.iso, 'war', nameOf(def.iso) + ': в войну вступила ещё одна сторона — «' + name + '» — на ' + D[0] + 'е страны; она воюет и с властью, и сама по себе.', { name: 'Новая сторона', lon: seed[0], lat: seed[1], type: 'war', days: 200 });
    return true;
  }
  /* курс новой власти: идеология и форма правления */
  const IDEOS = ['военная хунта обещает «порядок и выборы позже»', 'марксистско-ленинский курс: национализация и одна партия', 'африканский социализм и опора на крестьянские кооперативы', 'национал-консерваторы: опора на вождей и армию', 'исламское правление по нормам шариата', 'однопартийная республика вокруг вождя революции', 'либеральная конституция и многопартийные выборы', 'панафриканисты: курс на союз с соседями'];
  const ideo = () => IDEOS[Math.floor(Math.random() * IDEOS.length)];
  function newRegime(iso, toISO, how) {
    const Wt = W(); Wt.ws = Wt.ws || { coup: {}, regime: {} }; Wt.ws.ideo = Wt.ws.ideo || {};
    const i = ideo(); Wt.ws.ideo[iso] = i; Wt.ws.coup[iso] = toISO;
    setCountry(iso, { note: how + ' ' + year(toISO) + '; ' + i.split(':')[0] });
    const id = pickHead(iso, /повстанц/.test(how) ? 'rebels' : how === 'революция' ? 'revolution' : 'coup', toISO), h = id && headOf(iso);
    return h ? h.name + '; ' + i : i;
  }
  /* война между государствами (interwar.js): две армии, фронт по общей границе, занятое — цветом захватчика со штриховкой.
     На карте это две «оккупации»: A в стране B и B в стране A; обе считаются одной сеткой. */
  const capOf = iso => { const c = typeof AFRICA_CITIES !== 'undefined' && AFRICA_CITIES.find(x => x[3] === iso && x[4] === 1); return c ? [c[1], c[2]] : null; };
  function startInterstate(att, def, toISO, opt) {
    opt = opt || {};
    if (typeof InterWar === 'undefined') return false;
    const ra = mainRing(att), rd = mainRing(def); if (!ra || !rd) return false;
    const Wt = W(); Wt.iwars = Wt.iwars || {};
    if (Object.values(Wt.iwars).some(w => !w.ended && ((w.a === att && w.b === def) || (w.a === def && w.b === att)))) return false;
    if (!InterWar.canFight(att, def, ra, rd)) return false;
    const na = nameOf(att), nd = nameOf(def), n = (Wt.dyn_sits || []).length + 1, id = 'iw' + n, from = toISO.slice(0, 10);
    const iw = InterWar.create(att, def, ra, rd, capOf(att), capOf(def)); iw.id = id; iw.from = from; iw.title = opt.title || (na + ' — ' + nd + ': война');
    Wt.iwars[id] = iw;
    const c = centroid(rd), ph = [[c[0], c[1]], [c[0] + 0.01, c[1]], [c[0], c[1] + 0.01]];
    const mk = (sfx, iso, occ, nOcc, nIso) => ({ id: id + sfx, iso, from, poly: ph, title: iw.title, summary: opt.text || (na + ' начала войну против страны «' + nd + '».'), gov: nIso, ins: 'войска: ' + nOcc, insName: 'Войска: ' + nOcc, govShort: nIso, insShort: nOcc, insGen: nOcc, kind: 'foreign', occupier: occ, iw: id });
    const sA = mk('a', def, att, na, nd), sB = mk('b', att, def, nd, na);
    Wt.dyn_sits = (Wt.dyn_sits || []).concat([sA, sB]);
    [sA, sB].forEach(d => { addDynSituation(d); Wt.sit_dyn = Wt.sit_dyn || {}; Wt.sit_dyn[d.id + '|f'] = { since: from, poly: null, mom: 0, frozen: false, ended: null, iw: id }; });
    const cp = (() => { const ca = centroid(ra); return [(ca[0] + c[0]) / 2, (ca[1] + c[1]) / 2]; })();
    news(toISO, def, 'war', iw.title + '. ' + (opt.text || (na + ' атакует соседа; бои идут вдоль общей границы.')), { name: 'Война', lon: cp[0], lat: cp[1], type: 'war', days: 240 });
    return true;
  }
  /* присоединение по итогам войны: занятое рисуется как часть страны-победителя, без штриховки и без линии фронта */
  function annex(iw) {
    const cs = W().conflict_status = W().conflict_status || {};
    cs[iw.id + 'a|foreign'] = { class: 'annexed', occupier: iw.a };
    cs[iw.id + 'b|foreign'] = { class: 'annexed', occupier: iw.b };
  }
  function stepInterwars(toISO, years, ai) {
    const Wt = W(); if (!Wt.iwars || typeof InterWar === 'undefined') return;
    Object.values(Wt.iwars).forEach(iw => {
      if (iw.ended && iw.ended !== 'frozen') { delete iw.grid; return; }   /* война кончилась: сетка больше не нужна, сохранение не растёт */
      const ra = mainRing(iw.a), rb = mainRing(iw.b); if (!ra || !rb) return;
      const dA = (Wt.sit_dyn || {})[iw.id + 'a|f'], dB = (Wt.sit_dyn || {})[iw.id + 'b|f']; if (!dA || !dB) return;
      /* с ИИ инициативу и исход задаёт режиссёр мира (через trend/end по этим конфликтам) */
      if (ai) { iw.mom = clampv(((dA.mom || 0) - (dB.mom || 0)) / 2 || iw.mom, -1, 1); if (dA.frozen || dB.frozen) iw.frozen = true; if ((dA.ended || dB.ended) && !iw.ended) iw.ended = 'ai'; }
      const r = InterWar.step(iw, ra, rb, years, ai);
      dA.poly = r.polyAinB; dB.poly = r.polyBinA; dA.more = r.moreA; dB.more = r.moreB; dA.gridded = dB.gridded = 2;
      const na = nameOf(iw.a), nb = nameOf(iw.b), c = centroid(rb);
      r.events.forEach(e => {
        if (e.type === 'capitulation') {
          const loser = e.loser === 'a' ? iw.a : iw.b, winner = e.loser === 'a' ? iw.b : iw.a;
          dA.frozen = dB.frozen = true; annex(iw);
          news(toISO, loser, 'war', iw.title + ': ' + nameOf(loser) + ' капитулирует — войска противника у столицы. ' + nameOf(winner) + ' удерживает занятые районы; правительство побеждённых в отставке.', { name: 'Капитуляция', lon: c[0], lat: c[1], type: 'war', days: 300 });
          setCountry(loser, { note: 'поражение в войне с соседом, ' + year(toISO) });
        } else if (e.type === 'peace' && e.how === 'treaty') {
          /* мирный договор: занятые районы отходят к тем, кто их держит, — это новые границы */
          annex(iw); dA.frozen = dB.frozen = true;
          const who = [dA.poly ? na + ' получает занятые районы страны «' + nb + '»' : '', dB.poly ? nb + ' получает занятые районы страны «' + na + '»' : ''].filter(Boolean).join('; ');
          news(toISO, iw.b, 'diplomacy', iw.title + ': мирный договор. ' + (who ? who + ' — граница проходит по линии фронта.' : 'Граница прежняя.'), { name: 'Мирный договор', lon: c[0], lat: c[1], type: 'diplomacy', days: 240 });
        } else if (e.type === 'peace') {
          dA.ended = dB.ended = toISO; dA.poly = dB.poly = null;
          news(toISO, iw.b, 'diplomacy', iw.title + ': бои затихли, войска вернулись на свои позиции; граница прежняя.', { name: 'Мир', lon: c[0], lat: c[1], type: 'diplomacy', days: 240 });
        } else if (e.type === 'ceasefire') {
          dA.frozen = dB.frozen = true;
          news(toISO, iw.b, 'diplomacy', iw.title + ': перемирие по линии фронта; занятые районы остаются за теми, кто их держит.', { name: 'Перемирие', lon: c[0], lat: c[1], type: 'diplomacy', days: 240 });
        }
      });
      if (!r.events.length && !iw.frozen && !iw.ended) { if (!dA.poly && !dB.poly) { /* фронт стоит по границе */ } }
    });
  }
  const warActive = (iso, t) => REGION_SITUATIONS.some(R => R.iso === iso && (!R.from || Date.parse(R.from) <= t) && (!R.to || Date.parse(R.to) > t) && (R.fronts || []).some(f => { if (f.kind === 'gov' || f.nofront) return false; const d = (W().sit_dyn || {})[R.id + '|' + f.id]; if (d) return !d.ended; const lk = lastKey(f); return lk && !isSeed(lk[1]); }));

  /* ---------- страны ---------- */
  function stepCountries(toISO, years) {
    const Wt = W(), t = Date.parse(toISO); Wt.ws = Wt.ws || { coup: {}, regime: {} };
    const isos = Object.keys(AFRICA_1961).filter(iso => !['SEN', 'PRT', 'GBR', 'ESP', 'FRA', 'ITA', 'ISR', 'JOR', 'SAU', 'YEM', 'LBN', 'OMN'].includes(iso));
    const P = p => 1 - Math.pow(1 - p, years);
    /* смена режима в метрополии ускоряет уход из колоний */
    ['Португалия', 'Испания'].forEach(mp => {
      if (Wt.ws.regime[mp] || t < Date.parse('1964-01-01')) return;
      if (chance(P(0.035))) { Wt.ws.regime[mp] = toISO; news(toISO, mp === 'Португалия' ? 'PRT' : 'ESP', 'coup', mp + ': прежний режим пал; новое правительство объявило о переговорах с колониями.', null); }
    });
    isos.forEach(iso => {
      const st = countryStatus(iso); if (!st) return;
      const ring = mainRing(iso), c = ring ? centroid(ring) : null, nm = nameOf(iso);
      if (/^[A-Z]{3}$/.test(nm)) return;
      if (DEP.includes(st[0])) {
        const mp = st[1] || '';
        let p = DECOL[mp] != null ? DECOL[mp] : 0.08;
        if (st[0] === 'war') p = Math.max(p, 0.12);
        if (Wt.ws.regime[mp]) p = Math.max(p, 0.45);
        if (warActive(iso, t)) p += 0.05;
        if (chance(P(p))) {
          setCountry(iso, { status: 'independent', metropole: null, note: 'независимость с ' + year(toISO) + (mp ? ' (бывш. ' + mp + ')' : '') });
          news(toISO, iso, 'milestone', nm + ' получила независимость' + (mp ? ' от метрополии (' + mp + ')' : '') + '.', c ? { name: 'Независимость', lon: c[0], lat: c[1], type: 'milestone', days: 365 } : null);
          return;
        }
        /* колонии с упрямой метрополией берутся за оружие */
        if ((mp === 'Португалия' || mp === 'ЮАР' || mp === 'Испания') && !warActive(iso, t) && chance(P(0.09))) startWar(iso, toISO, 'liberation');
        return;
      }
      /* независимые страны: перевороты, революции, мятежи, войны с соседями. Одно тянет другое:
         кризис повышает риск переворота и восстания, переворот — мятежа, война у соседа — вмешательства */
      Wt.ws.crisis = Wt.ws.crisis || {};
      const recent = (d, y) => d && t - Date.parse(d) < y * 365 * 864e5;
      const crisisNow = recent(Wt.ws.crisis[iso], 2), coupNow = recent(Wt.ws.coup[iso], 3), atWar = warActive(iso, t);
      const at = (x, y) => c ? { name: x, lon: c[0] + rnd(-0.3, 0.3), lat: c[1] + rnd(-0.3, 0.3), type: y, days: 220 } : null;
      if (!recent(Wt.ws.coup[iso], 4) && chance(P(0.03 * (crisisNow ? 2.5 : 1) * (atWar ? 2 : 1)))) {
        if (chance(0.3)) { Wt.ws.coup[iso] = toISO; news(toISO, iso, 'coup', nm + ': попытка военного переворота подавлена; аресты в армии.', at('Попытка переворота', 'coup')); }
        else { const i = newRegime(iso, toISO, 'переворот'); news(toISO, iso, 'coup', nm + ': ' + (chance(0.6) ? 'армия отстранила правительство' : 'дворцовый переворот, власть у группы министров') + '. Новая власть: ' + i + '.', at('Переворот', 'coup')); }
        return;
      }
      if (crisisNow && !atWar && chance(P(0.06))) {
        const i = newRegime(iso, toISO, 'революция');
        news(toISO, iso, 'coup', nm + ': после месяцев протестов толпы заняли столицу, правительство бежало. Новая власть: ' + i + '.', at('Революция', 'coup'));
        return;
      }
      /* гражданская война не из ничего: после переворота (свергнутые не сдаются), в разгар кризиса (борьба за власть
         между сторонниками разных курсов) или как выступление окраины за самостоятельность — у каждой стороны своя цель */
      const pWar = 0.0015 + (coupNow ? 0.014 : 0) + (crisisNow ? 0.009 : 0);
      if (!atWar && chance(P(pWar))) {
        const iNow = (Wt.ws.ideo || {})[iso];
        const rivals = IDEOS.filter(x => x !== iNow), rv = rivals[Math.floor(Math.random() * rivals.length)].split(':')[0].split('«')[0].trim();
        const why = coupNow && chance(0.6) ? ['civil', 'сторонники свергнутого правительства и верные им части армии не признали переворот и взялись за оружие', 'Сторонники свергнутой власти']
          : crisisNow && chance(0.6) ? ['civil', 'кризис перерос в борьбу за власть: ' + rv + ' против нынешнего курса', 'Оппозиция (' + rv.slice(0, 34) + ')']
          : ['secession', 'окраина, давно недовольная столицей, требует самоуправления и выходит из подчинения', null];
        startWar(iso, toISO, why[0], { text: nameOf(iso) + ': ' + why[1] + '.', rebels: why[2] });
        return;
      }
      if (atWar && chance(P(0.06))) { const R = REGION_SITUATIONS.filter(x => x.dyn && x.iso === iso && (!x.to || Date.parse(x.to) > t)).pop(); if (R && addFaction(R.id, toISO)) return; }
      /* война с соседом: чаще, когда сосед ослаблен смутой или сменой власти */
      const nbs = neighbours(iso, isos).filter(j => typeof InterWar !== 'undefined' && mainRing(j) && InterWar.canFight(iso, j, mainRing(iso), mainRing(j)));
      /* война с соседом — только при поводе и силах: сосед ослаблен смутой, новая власть ищет врага, давний спор у границы.
         Слабая страна на сильного соседа сама не нападает */
      const aA = area(mainRing(iso) || []);
      const motive = j => {
        const aB = area(mainRing(j) || []); if (aA < aB * 0.4) return null;
        if (recent(Wt.ws.coup[j], 2)) return [0.01, 'воспользовавшись переворотом у соседа'];
        if (recent(Wt.ws.coup[iso], 2) && Wt.ws.ideo && Wt.ws.ideo[iso] && Wt.ws.ideo[j] && Wt.ws.ideo[iso] !== Wt.ws.ideo[j]) return [0.005, 'обвинив соседа в поддержке заговорщиков против новой власти'];
        return [0.0012, 'из-за спорного участка границы'];
      };
      if (!atWar && nbs.length) {
        const ms = nbs.map(j => [j, motive(j)]).filter(x => x[1]).sort((x, y) => y[1][0] - x[1][0]);
        const m = ms[0];
        if (m && chance(P(m[1][0] * (crisisNow ? 1.5 : 1)))) {
          if (startInterstate(iso, m[0], toISO, { text: nm + ' атакует соседа: войска перешли границу ' + m[1][1] + '; бои идут по обе стороны границы.' })) return;
        }
      }
      if (chance(P(0.05))) {
        const cr = ['массовые забастовки и беспорядки в столице', 'чрезвычайное положение после столкновений на границе', 'тяжёлый экономический кризис: задержки зарплат, очереди за хлебом', 'студенческие волнения, закрыт университет', 'раскол в правящей партии'];
        Wt.ws.crisis[iso] = toISO;
        news(toISO, iso, 'crisis', nm + ': ' + cr[Math.floor(Math.random() * cr.length)] + '.', at('Кризис', 'crisis'));
      }
    });
  }
  /* соседи по суше: ближайшие точки контуров ближе ~60 км */
  const NB = {};
  function neighbours(iso, isos) {
    if (NB[iso]) return NB[iso].filter(j => DEP.indexOf((countryStatus(j) || [])[0]) < 0);
    const r0 = mainRing(iso); if (!r0) return [];
    const a = r0.filter((_, q) => q % 3 === 0);
    NB[iso] = isos.filter(j => { if (j === iso) return false; const r = mainRing(j); if (!r) return false; for (let q = 0; q < r.length; q += 3) for (const z of a) if (Math.abs(z[0] - r[q][0]) < 0.6 && Math.abs(z[1] - r[q][1]) < 0.6) return true; return false; });
    return NB[iso].filter(j => DEP.indexOf((countryStatus(j) || [])[0]) < 0);
  }

  /* ---------- хозяйство Сенегала: без войны и потрясений показатели возвращаются к норме ---------- */
  function stepMetrics(years, warShare) {
    const M = W().metrics, K = S.player_known.metrics;
    const base = { treasury: 40 - 35 * warShare, support: 55 - 20 * warShare, stability: 55 - 35 * warShare, army: 50 + 10 * warShare };
    const k = 1 - Math.pow(0.55, years);
    Object.keys(base).forEach(m => { if (typeof M[m] === 'number') M[m] = Math.round((M[m] + (base[m] - M[m]) * k) * 10) / 10; });
    if (years >= 1 / 12) Object.keys(base).forEach(m => { if (typeof M[m] === 'number') K[m] = Math.round(M[m] + rnd(-3, 3)); });
  }

  function tick(step, fromISO, toISO, warShare, opt) {
    opt = opt || {};
    if (typeof REGION_SITUATIONS === 'undefined' || typeof AFRICA_1961 === 'undefined') return { news: 0 };
    ensureTags();
    const years = Math.max(1, (Date.parse(toISO) - Date.parse(fromISO)) / 3.6e6) / YEAR_H, n0 = (S.news || []).length;
    WIN = [Date.parse(fromISO), Date.parse(toISO)];
    stepSituations(fromISO, toISO, years, !!opt.ai);
    stepInterwars(toISO, years, !!opt.ai);
    /* с ИИ решения о странах и новых войнах принимает режиссёр мира (aiWorld); здесь — только запасной режим */
    if (!opt.ai) stepCountries(toISO, years);
    if (opt.ai) WIN = null;
    closeSituations(toISO, !!opt.ai);
    stepMetrics(years, warShare || 0);
    WIN = null;
    S.news = (S.news || []).sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
    return { news: (S.news || []).length - n0 };
  }
  /* сводка идущих конфликтов для режиссёра мира */
  function conflictsCtx(toISO) {
    ensureTags(); const t = Date.parse(toISO), Wt = W(), out = [];
    REGION_SITUATIONS.forEach(R => {
      if ((R.from && Date.parse(R.from) > t) || (R.to && Date.parse(R.to) < t)) return;
      const ring = mainRing(R.iso), cA = ring ? area(ring) : 0;
      const sides = (R.fronts || []).filter(f => f.kind !== 'gov' && (!f.from || Date.parse(f.from) <= t)).map(f => {
        const d = (Wt.sit_dyn || {})[R.id + '|' + f.id];
        const lk = lastKey(f), poly = d ? d.poly : lk && !isSeed(lk[1]) ? lk[1] : null;
        if (d && d.ended) return null;
        return { сторона: f.name, тип: f.kind, держит_столицу: d && d.capT ? 'да' : undefined, доля_территории: poly && cA ? Math.round(Math.min(1, area(poly) / cA) * 100) + '%' : (f.nofront ? 'партизаны без фронта' : null), инициатива: d ? Math.round(d.mom * 100) / 100 : null, перемирие: d ? !!d.frozen : false };
      }).filter(Boolean);
      if (!sides.length && (R.fronts || []).length) return;
      out.push({ id: R.id, iso: R.iso, конфликт: R.title, с: R.from || '1961', стороны: sides, суть: String(R.summary || '').slice(0, 160) });
    });
    return out;
  }
  const KIND_MARK = { independence: ['milestone', 365], status: ['milestone', 240], coup: ['coup', 200], coup_failed: ['coup', 120], government: ['diplomacy', 120], election: ['diplomacy', 120], crisis: ['crisis', 150], economy: ['crisis', 120], diplomacy: ['diplomacy', 120], treaty: ['diplomacy', 150], rename: ['milestone', 240], disaster: ['crisis', 120], world: ['diplomacy', 150], other: ['crisis', 100] };
  const NEWS_K = { independence: 'milestone', status: 'milestone', rename: 'milestone', coup: 'coup', coup_failed: 'coup', crisis: 'crisis', economy: 'crisis', disaster: 'crisis', war_start: 'war', government: 'diplomacy', election: 'diplomacy', diplomacy: 'diplomacy', treaty: 'diplomacy', world: 'diplomacy', other: 'diplomacy' };
  function applyDirector(r, fromISO, toISO) {
    if (!r || typeof r !== 'object') return 0;
    ensureTags();
    const Wt = W(), t0 = Date.parse(fromISO), t1 = Date.parse(toISO);
    const dt = d => { const x = Date.parse(d); return isFinite(x) && x >= t0 - 864e5 && x <= t1 + 864e5 ? new Date(x).toISOString() : new Date(t0 + Math.random() * (t1 - t0)).toISOString(); };
    const s0 = v => typeof v === 'string' ? v.trim() : '';
    let n = 0;
    (Array.isArray(r.events) ? r.events : []).slice(0, 80).forEach(e => {
      if (!e || typeof e !== 'object') return;
      const iso = /^[A-Z]{3}$/.test(e.iso || '') ? e.iso : '', text = s0(e.text).slice(0, 300); if (!text) return;
      const date = dt(e.date), kind = s0(e.kind);
      if (kind === 'interstate_war' && iso && AFRICA_1961[iso] && e.war && /^[A-Z]{3}$/.test(e.war.attacker || '') && AFRICA_1961[e.war.attacker]) {
        if (startInterstate(e.war.attacker, iso, date, { title: s0(e.title).length > 12 ? e.title : null, text })) n++;
        return;
      }
      /* в стране уже идёт война — операция или наступление в ней не новая война и не новая сторона на карте: это просто новость */
      const warOn = kind === 'war_start' && iso && conflictsCtx(date).some(c => c.iso === iso);
      if (kind === 'war_start' && iso && AFRICA_1961[iso] && !warOn) {
        const w = e.war || {};
        if (startWar(iso, date, w.kind === 'liberation' ? 'liberation' : w.kind === 'secession' ? 'secession' : 'civil', { where: w.where, rebels: w.rebels, gov: w.gov, title: s0(e.title) && e.title.length > 12 ? e.title : null, text, silent: true, mark: s0(e.title).slice(0, 30) || 'Восстание' })) n++;
        return;
      }
      const okSt = e.status && typeof AFRICA_STATUS_TXT !== 'undefined' && AFRICA_STATUS_TXT[e.status];
      if (iso && (kind === 'independence' || kind === 'status' || okSt || e.name)) {
        const v = {};
        if (kind === 'independence') { v.status = 'independent'; v.metropole = null; v.note = 'независимость с ' + date.slice(0, 4); }
        if (okSt) v.status = e.status;
        if (e.metropole !== undefined && kind !== 'independence') v.metropole = s0(e.metropole) || null;
        if (s0(e.name)) v.name = s0(e.name).slice(0, 60);
        if (['coup', 'government'].includes(kind)) v.note = text.slice(0, 120);
        setCountry(iso, v, !!e.ruler);
      } else if (iso && ['coup', 'government'].includes(kind)) setCountry(iso, { note: text.slice(0, 120) });
      if (iso && e.ruler && typeof e.ruler === 'object') setHead(iso, e.ruler, date, text);
      const mk = KIND_MARK[kind] || KIND_MARK.other;
      let pos = null;
      if (typeof e.lon === 'number' && typeof e.lat === 'number' && Math.abs(e.lon) <= 180 && Math.abs(e.lat) <= 85 && (e.lon !== 0 || e.lat !== 0)) pos = [e.lon, e.lat];
      else if (iso) { const ring = mainRing(iso); if (ring) pos = centroid(ring); }
      WIN = [Date.parse(date), Date.parse(date)];
      news(toISO, iso, NEWS_K[kind] || 'diplomacy', text, pos ? { name: s0(e.title).slice(0, 30) || 'Событие', lon: pos[0], lat: pos[1], type: mk[0], days: mk[1] } : null);
      WIN = null; n++;
    });
    (Array.isArray(r.conflicts) ? r.conflicts : []).slice(0, 40).forEach(c => {
      if (!c || typeof c.id !== 'string') return;
      const R = REGION_SITUATIONS.find(x => x.id === c.id); if (!R) return;
      (R.fronts || []).filter(f => f.kind !== 'gov' && !f.nofront && f.keys && f.keys.length).forEach(f => {
        const k = R.id + '|' + f.id; let d = (Wt.sit_dyn || {})[k];
        const lk = lastKey(f); if (!d && (Date.parse(lk[0]) > t1 || isSeed(lk[1]))) return;
        if (!d) { Wt.sit_dyn = Wt.sit_dyn || {}; d = Wt.sit_dyn[k] = { since: lk[0], poly: lk[1].map(p => p.slice()), mom: 0, frozen: false, ended: null }; }
        if (d.ended) return;
        if (typeof c.trend === 'number' && isFinite(c.trend)) d.mom = clampv(c.trend, -1, 1);
        if (c.end === 'gov' || c.end === 'rebels') {
          d.ended = toISO; d.winner = c.end === 'gov' ? 'gov' : f.kind;
          if (c.end === 'rebels' && DEP.includes((countryStatus(R.iso) || [])[0]) && f.kind !== 'secession' && f.kind !== 'kasai') setCountry(R.iso, { status: 'independent', metropole: null, note: 'независимость с ' + year(toISO) + ' после войны' });
        } else if (c.end === 'ceasefire') d.frozen = true;
      });
      if (c.end && s0(c.text)) { const ring = mainRing(R.iso), p = ring ? centroid(ring) : null; news(toISO, R.iso, c.end === 'ceasefire' ? 'diplomacy' : 'war', s0(c.text).slice(0, 300), p ? { name: c.end === 'ceasefire' ? 'Перемирие' : 'Конец войны', lon: p[0], lat: p[1], type: c.end === 'ceasefire' ? 'diplomacy' : 'milestone', days: 200 } : null); }
      if (c.end && (R.fronts || []).every(f => f.kind === 'gov' || f.nofront)) { W().sit_to = W().sit_to || {}; W().sit_to[R.id] = toISO.slice(0, 10); R.to = W().sit_to[R.id]; R.__toSim = true; }
      n++;
    });
    S.news = (S.news || []).sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
    closeSituations(toISO, true);
    return n;
  }
  /* запасной режим за период, если режиссёр мира не ответил */
  function fallback(fromISO, toISO) {
    const years = Math.max(1, (Date.parse(toISO) - Date.parse(fromISO)) / 3.6e6) / YEAR_H;
    WIN = [Date.parse(fromISO), Date.parse(toISO)]; stepCountries(toISO, years); WIN = null;
    S.news = (S.news || []).sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
  }
  /* все войны сразу на сетке, без движения времени: новая партия и старое сохранение рисуются уже убранными */
  function settle() { if (!S || !S.world_truth) return; ensureTags(); stepSituations(S.clock, S.clock, 0, true); stepInterwars(S.clock, 0, true); }
  return { tick, restore, settle, dynPoly, startWar, startInterstate, conflictsCtx, applyDirector, fallback };
})();

'use strict';
/* ============================================================
   map.js — штабная карта: два режима поверх одной геометрии.

   Мировые слои (строятся один раз или при смене данных; камера двигает их одной матрицей):
     ocean · afr · wa · fog (ступени вне Африки) · outline (контур Африки)
     nprov (провинции соседей) · relief · regions · water · net · corr · zones · fogz
     unite: influence · blind · routes · sel
   Экранные слои (постоянный размер; полная перерисовка только после остановки камеры,
   во время движения — одна матрица от «камеры отрисовки» к текущей):
     front · vec · ini (входящие инициативы) · fric · trace · marks · cells · poles · sel · labels · truth
   Поверх SVG — HTML-оверлей виньетки (не зависит от зума).

   Камера: сглаженный зум к курсору (экспоненциальное приближение к цели),
   жёсткие пределы, LOD с гистерезисом. Тултипы скрываются во время движения.
   ============================================================ */

const MapView = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  const LON0 = -14.5, LAT0 = 14.5, K = 100, KX = K * Math.cos(14 * Math.PI / 180);
  const prj = (lon, lat) => [(lon - LON0) * KX, (LAT0 - lat) * K];
  const KM = K / 111;
  const VIEWS = { sen: [-17.75, 12.05, -11.15, 16.85], wa: [-21.0, 7.0, -4.5, 20.5], afr: [-19, -35, 52, 38], world: [-171, -56, 194, 78] };
  const PAN = [-172, -58, 196, 78];
  /* уровни: afr < WA_IN ≤ wa < SEN_IN ≤ sen; гистерезис ±9 % */
  const LOD = { wa: 26, sen: 85 }, HYST = 0.09, PPD_MAX = 1300;
  const CAP_PPD = 32;   /* столицы подписываются с того же масштаба, на котором исчезают названия стран */
  const LEVEL_ORDER = ['afr', 'wa', 'sen'];

  const T = {
    kind: { capital: 'столица', city: 'город', garrison: 'гарнизон', hq: 'ставка противника', post: 'опорный пункт', outpost: 'пост', crossing: 'переправа', event: 'донесение', foreign: 'иностранная столица', clash: 'очаг боёв', base: 'иностранная база', institution: 'эмиссионный центр', hotspot: 'очаг кризиса', offmap: 'узел за пределами карты' },
    status: { gov: 'под контролем правительства', contested: 'спорно', enemy: 'у противника', unknown: 'положение неясно', foreign: 'иностранное' },
    situation: { active: 'идут бои', threat: 'угроза', quiet: 'затишье', talks: 'переговоры', blockade: 'блокада', assault: 'штурм' },
    blockade: { full: 'блокада полная', partial: 'блокада неполная', none: 'блокады нет' },
    comms: { ok: 'связь есть', slow: 'связь с задержками', cut: 'связь разорвана' },
    cargo: { couriers: 'курьеры', ammo: 'боеприпасы', both: 'курьеры и боеприпасы' },
    zone: { controlled: 'под контролем', occupied: 'занято противником', contested: 'спорная зона', uncertain: 'за линией фронта', active_desert_resistance: 'территория противника · идут бои' },
    vec: { threat: 'направление угрозы', supply: 'путь снабжения', move: 'передвижение', retreat: 'отход' },
    corKind: { road: 'дорога', rail: 'железная дорога', ferry: 'дорога с паромом', river: 'речной путь' },
    corStatus: { open: 'открыт', threatened: 'под угрозой', cut: 'перерезан', unknown: 'неясно' },
    cellKind: { cell: 'ячейка', elder: 'дом старших людей сети', safehouse: 'явка', leak: 'точка утечки', break: 'обрыв связи' },
    cellStatus: { active: 'действует', dormant: 'затаилась', compromised: 'раскрыта', lost: 'потеряна', unknown: 'нет связи' },
    link: { ok: 'связь устойчива', slow: 'связь медленная', cut: 'связь прервана' },
    route: { ok: 'работает', slow: 'с задержками', watched: 'под наблюдением', cut: 'прерван' },
    holder: { elders: 'старики (люди Ндура)', youth: 'молодёжное крыло', pragmatists: 'прагматики', contested: 'спорно' },
    reg: { controlled: 'под контролем', partly: 'частично под контролем', contested: 'спорно', lost: 'потеряна', unknown: 'неясно' },
    np: { calm: 'спокойно', tense: 'напряжённо', hostile: 'враждебно', unknown: 'нет сведений' },
    ini: { diplomatic: 'дипломатическая', economic: 'экономическая', military: 'военная', covert: 'тайная' },
    iniStatus: { new: 'новая', active: 'действует', answered: 'отвечено', expired: 'истекла' }
  };
  /* в подсказках неизвестность не пишется словами: она видна приглушённым тоном и отсутствием мелких меток */
  const tipConf = () => '';
  const confWord = c => c == null ? 'достоверность не указана' : c >= 0.8 ? 'подтверждено' : c >= 0.55 ? 'достоверность средняя' : c >= 0.35 ? 'не подтверждено' : 'слух';
  const riskWord = r => r == null ? '' : r >= 0.7 ? 'риск провала высокий' : r >= 0.4 ? 'риск провала средний' : 'риск провала низкий';
  const STATUS_COL = { gov: '#a3b3a8', contested: '#c7a85a', enemy: '#c9806c', unknown: '#8c9499', foreign: '#8d979d' };
  const CELL_COL = { active: '#8fb3c7', dormant: '#7f8a90', compromised: '#c98572', lost: '#9a5a52', unknown: '#8c9499' };
  const HOLDER_COL = { elders: '#9a88b8', youth: '#6fa7a2', pragmatists: '#a89d7c', contested: '#8c9499' };
  const NP_COL = { calm: '#6f7d72', tense: '#a8925a', hostile: '#a8655a', unknown: '#6d757b' };

  let svg, gWorld, gScreen, defs, tip, wrap, W = 800, H = 600, geo, cb = {};
  let cam = { x: 0, y: 0, s: 1 }, tgt = null, fly = null, raf = 0, rcam = null, settleT = 0, moving = false;
  let level = 'sen';
  let data = null, truth = null, poles = null, mode = 'political', showTruth = false;
  let changes = new Map(), lastSig = '', pulseT0 = -1e9, moveT = 1;
  let frontT = 1, frontScreen = [], zoneFronts = [], sitFronts = [];
  /* свободный фронт: поле контроля, отображаемая геометрия линий, дуги у городов, снабжение */
  let ctlK = null, frontDisp = {}, frontDispFrom = null, cityArcs = [], supplyK = null, lastPick = null;
  let selected = null, dragging = null, dragMoved = false, tipTimer = 0;
  let items = [];
  let senRing = null, regionD = {}, nprovD = {};
  const pats = [];
  const PULSE_MS = 3600;

  /* ---------- утилиты ---------- */
  function sv(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  const r1 = v => Math.round(v * 10) / 10;
  const ringD = ring => { let d = ''; for (let i = 0; i < ring.length; i++) { const p = prj(ring[i][0], ring[i][1]); d += (i ? 'L' : 'M') + r1(p[0]) + ' ' + r1(p[1]); } return d + 'Z'; };
  const lineD = line => { let d = ''; for (let i = 0; i < line.length; i++) { const p = prj(line[i][0], line[i][1]); d += (i ? 'L' : 'M') + r1(p[0]) + ' ' + r1(p[1]); } return d; };
  const ringsD = rs => rs.map(ringD).join('');
  const ppd = c => (c || cam).s * K;
  /* единая матрица камеры и её обратная — для отрисовки и hit-test */
  const toScreen = (wx, wy, c) => { c = c || cam; return [(wx - c.x) * c.s + W / 2, (wy - c.y) * c.s + H / 2]; };
  const toWorld = (sx, sy, c) => { c = c || cam; return [(sx - W / 2) / c.s + c.x, (sy - H / 2) / c.s + c.y]; };
  const ll2s = (lon, lat) => { const p = prj(lon, lat); return toScreen(p[0], p[1]); };
  /* точка в контуре: для длинных контуров, которые проверяются часто, строится индекс по полосам широты
     (в каждой полосе — только пересекающие её рёбра): подписи и выбор места перестают тормозить карту */
  const ringIdx = new WeakMap();
  function ringIndex(ring) {
    let e = ringIdx.get(ring);
    if (e && e.bands) return e;
    if (!e) { e = { n: 0 }; ringIdx.set(ring, e); }
    if (++e.n < 3 || ring.length < 48) return e;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of ring) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
    const nb = Math.min(512, Math.max(8, Math.ceil(ring.length / 6))), bh = (y1 - y0) / nb || 1, bands = Array.from({ length: nb }, () => []);
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; let k0 = Math.floor((Math.min(a[1], b[1]) - y0) / bh), k1 = Math.floor((Math.max(a[1], b[1]) - y0) / bh); k0 = Math.max(0, k0); k1 = Math.min(nb - 1, k1); for (let k = k0; k <= k1; k++) bands[k].push(i, j); }
    Object.assign(e, { x0, y0, x1, y1, bh, nb, bands }); return e;
  }
  function inRing(x, y, ring) {
    const e = ringIndex(ring);
    if (e.bands) {
      if (x < e.x0 || x > e.x1 || y < e.y0 || y > e.y1) return false;
      const L = e.bands[Math.min(e.nb - 1, Math.floor((y - e.y0) / e.bh))]; let c = false;
      for (let q = 0; q < L.length; q += 2) { const a = ring[L[q]], b = ring[L[q + 1]]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; }
      return c;
    }
    let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c;
  }
  function inRings(x, y, rings) { return rings.some(r => inRing(x, y, r)); }
  /* экран → lon/lat через единую обратную матрицу камеры */
  function s2ll(sx, sy) { const w = toWorld(sx, sy); return [w[0] / KX + LON0, LAT0 - w[1] / K]; }
  const sPath = sp => 'M' + sp.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');
  const ch = key => changes.get(key);
  const pulseStyle = () => { const dt = performance.now() - pulseT0; return dt < PULSE_MS ? 'animation-delay:-' + Math.round(dt) + 'ms' : null; };
  const P = () => (data && data.political) || {};
  const U = () => (data && data.unite) || {};
  const reduceMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- геометрия рубежа ---------- */
  function nearestIdx(ring, lon, lat) { let bi = 0, bd = 1e9; for (let i = 0; i < ring.length; i++) { const dx = ring[i][0] - lon, dy = ring[i][1] - lat, d = dx * dx + dy * dy; if (d < bd) { bd = d; bi = i; } } return bi; }
  const area = poly => { let a = 0; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
  function resample(pts, n) {
    const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const tot = L[L.length - 1] || 1, out = [];
    for (let k = 0; k < n; k++) {
      const t = tot * k / (n - 1); let i = 1; while (i < L.length - 1 && L[i] < t) i++;
      const u = (t - L[i - 1]) / ((L[i] - L[i - 1]) || 1), a = pts[i - 1], b = pts[i], ca = a[2] == null ? 1 : a[2], cbv = b[2] == null ? 1 : b[2];
      out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, ca + (cbv - ca) * u]);
    }
    return out;
  }
  function shapeD(o) {
    if (o.shape === 'behind_front') return '';   /* территория за рубежом теперь — изолиния поля контроля */
    if (o.region) return regionD[o.region] || '';
    if (o.polygon) return ringD(o.polygon);
    if (o.center) {   /* круг из старых патчей рисуем многоугольником, а не мишенью */
      const r = (o.radius_km || 20) / 111, pts = [];
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; pts.push([o.center[0] + Math.cos(a) * r * 1.25 / Math.cos(o.center[1] * Math.PI / 180), o.center[1] + Math.sin(a) * r * 0.85]); }
      return ringD(pts);
    }
    return '';
  }

  /* ---------- текстуры: размер в пикселях обновляется только после остановки камеры ---------- */
  /* цвет страны-захватчика — как она закрашена на карте */
  function occupierColor(iso) {
    if (!iso || !/^[A-Z]{3}$/.test(iso) || !svg) return null;
    /* ровно тот цвет, которым страна сейчас закрашена на карте */
    const p = svg.querySelector('.cty.afr[data-iso="' + iso + '"]'); if (!p) return null;
    const f = getComputedStyle(p).fill; return f && f !== 'none' ? f : null;
  }
  function occPattern(iso, col) {
    const id = 'pOccC' + iso;
    if (!defs.querySelector('#' + id)) pattern(id, 9, 9, 45, p => sv('line', { x1: 0, y1: 0, x2: 0, y2: 9, stroke: 'rgba(12,14,16,.55)', 'stroke-width': 2.2 }, p)), updatePatterns();
    return id;
  }
  function pattern(id, w, h, rot, draw) { const p = sv('pattern', { id, width: w, height: h, patternUnits: 'userSpaceOnUse' }, defs); draw(p); pats.push({ el: p, rot }); return p; }
  function buildDefs() {
    defs = sv('defs', {}, svg);
    /* маска поля контроля: участки фронта без подтверждения приглушают заливку за собой */
    sv('mask', { id: 'mCtl', maskUnits: 'userSpaceOnUse', x: -100000, y: -100000, width: 200000, height: 200000 }, defs);
    pattern('pHatch', 8, 8, 45, p => sv('line', { x1: 0, y1: 0, x2: 0, y2: 8, stroke: '#a3665a', 'stroke-width': 1.2, opacity: 0.6 }, p));
    pattern('pBattle', 9, 9, 45, p => { sv('line', { x1: 0, y1: 0, x2: 0, y2: 9, stroke: '#b0675a', 'stroke-width': 1.1, opacity: 0.6 }, p); sv('line', { x1: 0, y1: 0, x2: 9, y2: 0, stroke: '#b0675a', 'stroke-width': 1.1, opacity: 0.6 }, p); });
    pattern('pCross', 9, 9, 45, p => { sv('line', { x1: 0, y1: 0, x2: 0, y2: 9, stroke: '#8fa597', 'stroke-width': 1, opacity: 0.55 }, p); sv('line', { x1: 0, y1: 0, x2: 9, y2: 0, stroke: '#8fa597', 'stroke-width': 1, opacity: 0.55 }, p); });
    pattern('pNp', 10, 10, -45, p => sv('line', { x1: 0, y1: 0, x2: 0, y2: 10, stroke: '#a8925a', 'stroke-width': 0.9, opacity: 0.35 }, p));
    pattern('pSitIns', 7, 7, 45, p => sv('line', { x1: 0, y1: 0, x2: 0, y2: 7, stroke: '#c49a5a', 'stroke-width': 1, opacity: 0.5 }, p));
    pattern('pSitSec', 8, 8, 45, p => { sv('line', { x1: 0, y1: 0, x2: 0, y2: 8, stroke: '#b07a9a', 'stroke-width': 0.9, opacity: 0.5 }, p); sv('line', { x1: 0, y1: 0, x2: 8, y2: 0, stroke: '#b07a9a', 'stroke-width': 0.9, opacity: 0.5 }, p); });
    /* окупація — лише штрихування кольором окупанта: одинарні діагоналі, без сітки */
    const occ = (id, col) => pattern(id, 7, 7, 45, p => sv('line', { x1: 0, y1: 0, x2: 0, y2: 7, stroke: col, 'stroke-width': 1.8, opacity: 0.95 }, p));
    occ('pOccEnemy', '#c4362b'); occ('pOcc-insurgent', '#d0832f'); occ('pOcc-secession', '#b4508c'); occ('pOcc-rival', '#c0503c'); occ('pOcc-foreign', '#3f9191'); occ('pOcc-trust', '#c27f8e');
    /* редкая тонкая штриховка оккупации */
    const occT = (id, col) => pattern(id, 12, 12, 45, p => sv('line', { x1: 0, y1: 0, x2: 0, y2: 12, stroke: col, 'stroke-width': 1, opacity: 0.8 }, p));
    occT('pOccThin', '#8e2a23'); Object.keys(FAC_COL).forEach(k => occT('pOccThin' + k, FAC_COL[k]));
    pattern('pFric', 5, 5, -45, p => sv('line', { x1: 0, y1: 0, x2: 0, y2: 5, stroke: '#c7a85a', 'stroke-width': 1, opacity: 0.7 }, p));
    sv('path', { d: ringD(geo.sen_outer) }, sv('clipPath', { id: 'cSen' }, defs));
    const a = prj(-20.5, 19.5), b = prj(-7.5, 8.5);
    sv('path', { 'clip-rule': 'evenodd', d: `M-40000 -40000H40000V40000H-40000Z M${a[0]} ${a[1]}H${b[0]}V${b[1]}H${a[0]}Z` }, sv('clipPath', { id: 'cOutWA' }, defs));
    const a2 = prj(-20.8, 19.8), b2 = prj(-7.2, 8.2);   /* детальный слой чуть шире окна — без шва на стыке */
  }
  function updatePatterns() {
    const inv = 1 / cam.s;
    pats.forEach(p => p.el.setAttribute('patternTransform', `scale(${inv.toFixed(5)}) rotate(${p.rot})`));
  }

  /* ---------- статика (строится один раз) ---------- */
  function layer(cls, parent, attrs) { return sv('g', Object.assign({ class: cls }, attrs || {}), parent || gWorld); }
  function buildStatic() {
    svg.textContent = ''; pats.length = 0;
    buildDefs();
    gWorld = sv('g', { class: 'world' }, svg);
    const o1 = prj(-600, 400), o2 = prj(600, -400);
    sv('rect', { x: o1[0], y: o1[1], width: o2[0] - o1[0], height: o2[1] - o1[1], class: 'ocean' }, gWorld);

    /* туман вне Африки: статичные ступени по удалению от берега, без шума и без зависимости от зума */
    const gFog = layer('L-fog');
    const big = `M${o1[0]} ${o1[1]}H${o2[0]}V${o2[1]}H${o1[0]}Z`;
    geo.fog.forEach((f, i) => sv('path', { d: big + ringsD(f.rings), 'fill-rule': 'evenodd', class: 'fogstep', opacity: (0.11 + i * 0.012).toFixed(3) }, gFog));
    const gAfr = layer('L-afr');
    const gBrd = sv('g', { class: 'L-borders' }), brdD = [], gFarB = sv('g', { class: 'L-farb' });
    const NAME_FIX = { COD: 'ДР Конго', COG: 'Республика Конго', EGY: 'Египет' };
    geo.africa.forEach(c => { if (NAME_FIX[c.iso]) c.name = NAME_FIX[c.iso]; c.name = stripColonial(c.name); });
    geo.africa.forEach(c => {
      const d = ringsD(c.rings);
      const p = sv('path', { d, class: 'cty ' + (c.afr ? 't' + (c.tone || 0) + ' afr' + ((c.iso.charCodeAt(0) + c.iso.charCodeAt(2)) % 2 ? ' v1' : '') : 'far') + (c.iso === 'SEN' ? ' sen' : '') + (c.iso === 'GMB' ? ' gmb' : ''), 'data-iso': c.iso }, gAfr);
      if (c.afr) { sv('path', { d, class: 'brd-case afr' }, gBrd); sv('path', { d, class: 'brd afr' }, gBrd); }
      else sv('path', { d, class: 'brd far' }, gFarB);   /* контур отдельно и поверх заливок: иначе половину линии закрывает соседняя страна */
      /* территория страны: только подсказка; карточка страны открывается кликом по её названию */
      /* страны вне театра: подсветка при наведении, выбор кликом (жёлтый контур и досье) — у них нет подписи-названия */
      if (c.iso !== 'SEN') { bindTip(p, () => countryTip(c.iso, c.name, !c.afr)); }
    });
    gWorld.appendChild(gFarB); gWorld.appendChild(gBrd); bordersG = gBrd;
    sv('path', { d: ringsD(geo.outline), class: 'afr-outline' }, gWorld);

    const gNp = layer('L-nprov lod-wa');
    geo.nprov.forEach(p => {
      const d = ringsD(p.rings); nprovD[p.id] = d;
      let x0 = 1e9, x1 = -1e9; p.rings.forEach(r => r.forEach(q => { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); }));
      const el = sv('path', { d, class: 'np' + (x1 - x0 < 0.35 ? ' tiny' : ''), 'data-id': p.id }, gNp);
      bindHit(el, 'nprov', p.id, e => nprovTip(p, e));
    });


    layer('L-adm');
    layer('L-sit pol');
    layer('L-admb');   /* контуры провинций поверх заливок сторон и оккупации */
    const gReg = layer('L-regions');
    geo.regions.forEach(r => {
      const d = ringsD(r.rings); regionD[r.id] = d;
      const p = sv('path', { d, class: 'reg', 'data-id': r.id }, gReg);
      bindHit(p, 'region', r.id, e => regionTip(r, e));
    });
    sv('path', { d: ringD(geo.sen_outer), class: 'senline' }, gWorld);

    /* вода и дороги — из net.json, без прямоугольной обрезки; уровни детализации nt1..nt3 */
    const gWat = layer('L-water');
    geo.rivers.filter(r => r.name === 'Фалеме' || r.name === 'Казаманс').forEach(r => r.lines.forEach(L => drawRiver(gWat, L, RIVER_W[r.name], 2, geo.outline.flat(), (p, list) => { let b = 1e9; for (let i = 0; i < list.length; i += 3) { const d = kmLL(p, list[i]); if (d < b) b = d; } return b; })));
    layer('L-net');
    layer('L-corr pol lod-sen');
    layer('L-zones pol', null, { 'clip-path': 'url(#cSen)' });
    layer('L-fogz pol lod-wa', null, { 'clip-path': 'url(#cSen)' });
    /* границы провинций, стран и Сенегала — поверх рек, заливок сторон и зон противника (единый слой границ) */
    gWorld.appendChild(svg.querySelector('.L-admb')); gWorld.appendChild(bordersG); gWorld.appendChild(svg.querySelector('.afr-outline'));
    /* контуры провинций соседей Сенегала — копия без кликов, поверх рек (сами провинции ниже — для наведения) */
    const gNpb = layer('L-npb lod-wa');
    /* общие границы — один раз (без двойного пунктира), по госгранице не дублируются; по реке — сплошные */
    geo.nprov.forEach(p => {
      if (!p.lines && !p.rlines) { sv('path', { d: nprovD[p.id], class: 'npb' }, gNpb); return; }
      if (p.lines && p.lines.length) sv('path', { d: p.lines.map(lineD).join(''), class: 'npb' }, gNpb);
      if (p.rlines && p.rlines.length) sv('path', { d: p.rlines.map(lineD).join(''), class: 'npb riv' }, gNpb);
    });
    /* контуры областей поверх заливки противника: границы читаются, области кликабельны */
    const gRegB = layer('L-regb');
    (geo.regions || []).forEach(r => sv('path', { d: ringsD(r.rings), class: 'regb' }, gRegB));
    const gU = layer('L-unite net');
    layer('U-inf', gU); layer('U-blind', gU); layer('U-routes', gU);
    gScreen = sv('g', { class: 'screen' }, svg);
    /* выделение (жёлтый контур, обводка провинции) — в мировых координатах, но поверх рек и линий фронта */
    ['S-relief', 'S-cty', 'S-ctx', 'S-front pol', 'S-vec pol', 'L-sel', 'S-fric', 'S-trace', 'S-marks', 'S-cells net', 'S-sel', 'S-labels', 'S-truth'].forEach(c => sv('g', { class: c }, gScreen));
    buildStaticLabels();
  }

  const WA_LABELS = [['МАВРИТАНИЯ', -12.6, 18.2, 13], ['МАЛИ', -9.6, 15.6, 13], ['ГВИНЕЯ', -11.2, 10.6, 13], ['ПОРТУГАЛЬСКАЯ ГВИНЕЯ', -15.0, 11.85, 10], ['ГАМБИЯ', -16.2, 13.235, 9]];
  let staticLabels = [];
  /* главная ось самой большой части территории (в экранных координатах): для подписи вдоль вытянутых стран */
  function axisOf(rings) {
    let big = null, ba = 0;
    rings.forEach(r => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]); a = Math.abs(a); if (a > ba) { ba = a; big = r; } });
    if (!big || big.length < 4) return null;
    const pts = big.map(q => ll2s(q[0], q[1])); let mx = 0, my = 0; pts.forEach(q => { mx += q[0]; my += q[1]; }); mx /= pts.length; my /= pts.length;
    let sxx = 0, syy = 0, sxy = 0; pts.forEach(q => { const dx = q[0] - mx, dy = q[1] - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; });
    const th = 0.5 * Math.atan2(2 * sxy, sxx - syy), l1 = (sxx + syy) / 2 + Math.sqrt(((sxx - syy) / 2) ** 2 + sxy * sxy), l2 = (sxx + syy) / 2 - Math.sqrt(((sxx - syy) / 2) ** 2 + sxy * sxy);
    if (l2 <= 0 || l1 / l2 < 2.4) return null;   /* не вытянутая — подпись остаётся горизонтальной */
    let u = [Math.cos(th), Math.sin(th)]; if (u[0] < 0) u = [-u[0], -u[1]];
    let deg = Math.atan2(u[1], u[0]) * 180 / Math.PI; if (Math.abs(deg) > 75) return null;
    let lo = 1e9, hi = -1e9; pts.forEach(q => { const t = (q[0] - mx) * u[0] + (q[1] - my) * u[1]; lo = Math.min(lo, t); hi = Math.max(hi, t); });
    return { c: [mx + u[0] * (lo + hi) / 2, my + u[1] * (lo + hi) / 2], u, len: hi - lo, deg, ratio: l1 / l2 };
  }
  function rotatedLabel(l, inside, hits) {
    const ax = axisOf(l.poly); if (!ax) return null;
    for (let sz = 17; sz >= 9; sz -= 1) {
      const sp = Math.min(1.6, sz * 0.08), ww = ctyW(l.text, sz, sp, / dep/.test(l.cls));
      for (const off of [0, -0.08, 0.08, -0.16, 0.16, -0.24, 0.24, -0.32, 0.32]) for (const pd of [0, -0.04, 0.04]) {
        const cx = ax.c[0] + ax.u[0] * ax.len * off - ax.u[1] * ax.len * pd, cy = ax.c[1] + ax.u[1] * ax.len * off + ax.u[0] * ax.len * pd;
        /* базовая линия — по суше; края букв могут слегка выходить за берег */
        if (![-0.5, -0.35, -0.2, 0, 0.2, 0.35, 0.5].every(t => inside(cx + ax.u[0] * ww * t, cy + ax.u[1] * ww * t))) continue;
        const bw = Math.abs(ax.u[0]) * ww + Math.abs(ax.u[1]) * (sz + 3), bh = Math.abs(ax.u[1]) * ww + Math.abs(ax.u[0]) * (sz + 3);
        if (hits({ x: cx - bw / 2, y: cy - bh / 2, w: bw, h: bh })) continue;
        return [cx, cy, sz, sp, bw, bh, ax.deg, ax.ratio];
      }
    }
    return null;
  }
  function buildStaticLabels() {
    staticLabels = [];
    geo.africa.forEach(c => {
      if (!c.label) return;
      const st = countryStatus(c.iso) ? countryStatus(c.iso)[0] : 'independent';
      staticLabels.push({ text: countryNameNow(c.iso, c.name).replace(/\s*\([^)]*\)/g, '').toUpperCase(), lon: c.label[0], lat: c.label[1], cls: 'lb-cty' + (st !== 'independent' ? ' dep' : ''), size: st === 'independent' ? 10.5 : 9.5, lv: ['afr', 'wa'], minppd: 3, prio: 3 + (c.minl || 4) / 10, sel: ['country', c.iso], poly: c.rings, anchor: c.anchor || c.label });
    });
    /* океаны не подписываются */
    WA_LABELS.forEach(l => staticLabels.push({ text: l[0], lon: l[1], lat: l[2], cls: 'lb-cty', size: l[3], lv: ['wa'], prio: 4.6, fallback: true }));   /* запасная подпись, только если основная не поместилась */
    /* на крупном приближении (Сенегал) океан не подписывается */
    /* у Сенегала, как у других стран, на среднем приближении названия нет */
    /* регіони й провінції не підписуються: назва — при наведенні та натисканні */
    const SEN = geo.wa.find(c => c.iso === 'SEN');
    staticLabels.forEach(l => { if (l.cls === 'lb-sen' && SEN) l.poly = SEN.rings; });
    /* подписи рек на карту не выводятся */
  }

  /* ---------- подсказки ---------- */
  /* страна при наведении: только название; ниже — подсказка, как открыть окно страны */
  function countryTip(iso, name, far) {
    const f = cb.foreign && cb.foreign(iso);
    return { t: countryNameNow(iso, (f && f.name) || name || iso), hint: ['ПКМ', 'окно страны'] };
  }

  /* провинция при наведении: название, местность, ниже мелко — кто её держит */
  function terrLine(tr) { if (!tr) return ''; const b = tr.biome_name || '', r = tr.relief_name || ''; return b && r ? b[0].toUpperCase() + b.slice(1) + ', ' + r : (b || r); }
  function ownerAt(ll, iso) {
    const fk = ll ? factionAt(ll) : null;
    if (fk === 'sen|enemy') return 'Сторонники Диа';
    if (fk) { const [rid, kind] = fk.split('|'); const R = (typeof REGION_SITUATIONS !== 'undefined' ? REGION_SITUATIONS : []).find(x => x.id === rid); const f = R && (R.fronts || []).find(x => x.kind === kind); if (f && f.name) return f.name; }
    return iso ? countryNameNow(iso, countryName(iso)) : '';
  }
  function nprovTip(p, e) {
    return { t: p.name, l: [terrLine(p.terrain)], small: ownerAt(e ? s2llEv(e) : null, p.iso) };
  }
  function regionTip(r, e) {
    const k = (P().regions || {})[r.id] || {};
    if (mode === 'unite') {
      const inf = Object.values(U().influence || {}).filter(i => i.region === r.id).map(i => T.holder[i.holder] + ' · ' + Math.round((i.intensity || 0) * 100) + '%');
      const cells = Object.values(U().cells || {}).filter(c => c.region === r.id).length;
      return { t: 'Область ' + r.name, l: ['область · ячеек: ' + cells].concat(inf.length ? inf : ['влияние сети не оценено']) };
    }
    return { t: r.name, l: [terrLine(r.terrain)], small: ownerAt(e ? s2llEv(e) : null, 'SEN') };
  }

  /* ---------- динамические мировые слои (кэшируются до смены данных) ---------- */
  let zoneLabels = [], bordersG = null;
  const OCC_KINDS = ['insurgent', 'secession', 'kasai', 'rival', 'foreign', 'trust'];
  /* цвета сторон-«стран»: у каждой территориальной стороны свой постоянный цвет */
  const FAC_COL = { GBR: '#c27f8e', FRA: '#4b70b8', MAR: '#5fa06a' };
  const FAC_FIXED = { 'congo|giz': '#d9774a', 'congo|kat': '#8a5cb8', 'congo|skas': '#4fa3b8', 'congo|kwilu': '#c9a03a', 'congo|simba': '#c96f3f', 'angola|ins': '#b8873a', 'angola|dembos': '#b8873a' };
  const FAC_PAL = ['#c96f4f', '#4fa0a0', '#8fb04f', '#9a5fb0', '#5f9fd0', '#b0a05a', '#d0a040', '#7f6fc0'];
  function factionColor(rid, f) {
    const u = typeof SIT_UNIONS !== 'undefined' && SIT_UNIONS[rid + '|' + f.kind];   /* объединённые очаги — один цвет */
    const fid = u ? u.members[0] : f.id;
    return FAC_FIXED[rid + '|' + fid] || FAC_PAL[seedOf(rid + fid) % FAC_PAL.length];
  }
  /* оккупация чужой страны: сторона-оккупант → её государство */
  /* класс конфликта (оккупация / гражданская война / объединение / подполье) — conflictClass из mapdata.js */
  const ccOf = (R, f) => conflictClass(R, f, conflictOverrides());
  const missingData = new Set();
  /* территории Африки без столицы в данных городов — фиксируем, не выдумываем */
  if (typeof AFRICA_CITIES !== 'undefined' && typeof AFRICA_1961 !== 'undefined') Object.keys(AFRICA_1961).forEach(iso => { if (iso !== 'SEN' && !AFRICA_CITIES.some(c => c[3] === iso && c[4])) missingData.add('нет столицы в данных городов: ' + iso); });
  /* типичная ширина русла в нижнем течении, км (межень/средний уровень; приблизительно) */
  const RIVER_W = { 'Конго': 2.0, 'Луалаба': 0.8, 'Касаи': 0.8, 'Убанги': 0.8, 'Нигер': 0.9, 'Нил': 0.7, 'Замбези': 0.9, 'Бенуэ': 0.7, 'Сенегал': 0.4, 'Гамбия': 0.8,
    'Вааль': 0.15, 'Оранжевая': 0.25, 'Вольта': 0.35, 'Шари': 0.4, 'Логоне': 0.2, 'Санга': 0.5, 'Кванго': 0.3, 'Кафуэ': 0.15, 'Лимпопо': 0.15, 'Ломами': 0.2, 'Арувими': 0.3,
    'Уэле': 0.25, 'Огове': 0.6, 'Санкуру': 0.4, 'Кванза': 0.25, 'Кунене': 0.15, 'Тана': 0.1, 'Джуба': 0.12, 'Уэби-Шебели': 0.08, 'Бани': 0.2, 'Бафинг': 0.15, 'Атбара': 0.15,
    'Собат': 0.2, 'Кагера': 0.1, 'Руфиджи': 0.3, 'Рувума': 0.25, 'Луангва': 0.2, 'Окаванго': 0.12, 'Санага': 0.45, 'Мулуя': 0.05, 'Саве': 0.1, 'Уэме': 0.12, 'Фалеме': 0.12, 'Казаманс': 0.5 };
  const RIVER_W_T = { 1: 0.3, 2: 0.12, 3: 0.05 };
  const RW_STEPS = 18, rwKm = k => 0.03 * Math.pow(1.42, k);
  const rwBucket = w => Math.max(0, Math.min(RW_STEPS - 1, Math.round(Math.log(w / 0.03) / Math.log(1.42))));
  /* линия реки режется на участки; ширина растёт от истока к устью (устье — конец ближе к морю или к большей реке) */
  let gRc = null;
  function drawRiver(g, L, W, t, targets, near) {
    if (!gRc || !gRc.isConnected) { gRc = sv('g', { class: 'rivcase' }); g.insertBefore(gRc, g.firstChild); }
    if (L.length < 2) return;
    let up = 0.4;
    const d0 = near(L[0], targets), d1 = near(L[L.length - 1], targets), sure = Math.min(d0, d1) < 40;
    if (!sure) up = 0.75;
    /* природный контур: сглаживание Чайкина без потери концов */
    let line = d1 <= d0 ? L : L.slice().reverse();
    for (let it = 0; it < 2 && line.length > 2; it++) { const o = [line[0]]; for (let i = 0; i < line.length - 1; i++) { const a = line[i], b = line[i + 1]; o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } o.push(line[line.length - 1]); line = o; }
    const arc = [0]; for (let i = 1; i < line.length; i++) arc.push(arc[i - 1] + kmLL(line[i - 1], line[i]));
    const total = arc[arc.length - 1] || 1, K = Math.max(2, Math.min(16, Math.round(total / 25)));
    let i0 = 0;
    for (let k = 0; k < K; k++) {
      const end = total * (k + 1) / K; let i1 = i0; while (i1 < line.length - 1 && arc[i1] < end) i1++;
      const part = line.slice(i0, i1 + 1); if (part.length > 1) {
        const f = up + (1 - up) * Math.pow((k + 0.5) / K, 1.3), cls = 'nt' + t + ' rt' + t + ' rw' + rwBucket(W * f), d = lineD(part);
        sv('path', { d, class: 'river-c ' + cls }, gRc || g);   /* тёмная водная окантовка по краям русла */
        sv('path', { d, class: 'river ' + cls }, g);
      }
      i0 = i1;
    }
  }
  /* ширина рек на экране: каждой ступени — своя переменная, пересчёт при каждом изменении масштаба */
  let rwLastPpd = 0;
  function updateRiverWidths() {
    const z = ppd(); if (Math.abs(z - rwLastPpd) / (rwLastPpd || 1) < 0.01) return; rwLastPpd = z;
    const pxKm = z / 111;
    for (let k = 0; k < RW_STEPS; k++) svg.style.setProperty('--rw' + k, (rwKm(k) * pxKm).toFixed(2) + 'px');
  }
  (function riverCss() {
    let css = '';
    const minPx = { 1: 1.0, 2: 0.7, 3: 0.45 };
    for (let k = 0; k < RW_STEPS; k++) [1, 2, 3].forEach(t => { css += `#map .river.rt${t}.rw${k}{stroke-width:max(var(--rw${k},0px),${minPx[t]}px)}#map .river-c.rt${t}.rw${k}{stroke-width:calc(max(var(--rw${k},0px),${minPx[t]}px) + 1.2px)}`; });
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  })();
  /* ---------- дороги и железные дороги как объекты карты ---------- */
  const ways = {};
  const WAY_KIND = { road: ['магистраль', 'дорога', 'местная дорога'], rail: ['железная дорога', 'железная дорога', 'узкоколейка'] };
  const kmLL = (a, b) => Math.hypot((a[0] - b[0]) * 111.32 * Math.cos((a[1] + b[1]) * Math.PI / 360), (a[1] - b[1]) * 110.6);
  function nearestPlace(p, maxKm) {
    let best = null, bd = maxKm;
    const consider = (name, lon, lat) => { const d = kmLL(p, [lon, lat]); if (d < bd) { bd = d; best = name; } };
    if (typeof AFRICA_CITIES !== 'undefined') AFRICA_CITIES.forEach(c => consider(c[0], c[1], c[2]));
    if (data) Object.values(P().markers || {}).forEach(m => { if (m && m.name && isFinite(m.lon) && ['capital', 'city', 'garrison', 'hq', 'base'].includes(m.kind)) consider(m.name.split(':')[0], m.lon, m.lat); });
    return best ? { name: best, km: Math.round(bd) } : null;
  }
  function wayInfo(id) {
    const w = ways[id]; if (!w) return null;
    let km = 0; const pts = [];
    w.lines.forEach(L => { for (let i = 0; i < L.length; i++) { pts.push(L[i]); if (i) km += kmLL(L[i - 1], L[i]); } });
    /* концы — самые удалённые друг от друга точки (линия может состоять из нескольких кусков) */
    let a = pts[0], b = pts[pts.length - 1], dmax = 0;
    const ends = []; w.lines.forEach(L => { ends.push(L[0], L[L.length - 1]); });
    ends.forEach(p => ends.forEach(q => { const d = kmLL(p, q); if (d > dmax) { dmax = d; a = p; b = q; } }));
    const A = nearestPlace(a, 70), B = nearestPlace(b, 70);
    const via = []; for (let i = 1; i < 6; i++) { const q = pts[Math.floor(pts.length * i / 6)]; const n = q && nearestPlace(q, 25); if (n && n.name !== (A && A.name) && n.name !== (B && B.name) && !via.includes(n.name)) via.push(n.name); }
    const countries = []; const step = Math.max(1, Math.floor(pts.length / 40));
    for (let i = 0; i < pts.length; i += step) { const c = geo.africa.find(x => x.afr && inRings(pts[i][0], pts[i][1], x.rings)); if (c && !countries.includes(c.name)) countries.push(c.name); }
    /* на театре: проходит ли линия через территорию противника или спорную полосу (по полю контроля) */
    let enemyKm = 0, contestedKm = 0, inTheatre = false;
    if (ctlK) for (let i = 1; i < pts.length; i++) {
      const m = [(pts[i - 1][0] + pts[i][0]) / 2, (pts[i - 1][1] + pts[i][1]) / 2];
      if (!inRing(m[0], m[1], senRing)) continue; inTheatre = true;
      const v = ctlK.sample(m[0], m[1]), L = kmLL(pts[i - 1], pts[i]);
      if (v < -0.06) enemyKm += L; else if (Math.abs(v) <= 0.06) contestedKm += L;
    }
    const zonesHit = data ? Object.values(P().zones || {}).filter(z => z && z.polygon && pts.some(p => inRing(p[0], p[1], z.polygon))).map(z => z.name) : [];
    const title = (A && B && A.name !== B.name) ? A.name + ' — ' + B.name : A ? 'у ' + A.name : 'без крупных пунктов';
    return { id, kind: w.kind, rank: w.rank, kindTxt: WAY_KIND[w.kind][Math.min(2, (w.rank || 1) - 1)], title, km: Math.round(km), from: A, to: B, via, countries, inTheatre, enemyKm: Math.round(enemyKm), contestedKm: Math.round(contestedKm), zones: zonesHit };
  }
  function wayTip(id) {
    const w = wayInfo(id); if (!w) return { t: 'Дорога' };
    return { t: (w.kind === 'rail' ? 'Ж/д ' : 'Дорога ') + w.title, l: [w.kindTxt + ' · ≈' + w.km + ' км' + (w.countries.length ? ' · ' + w.countries.join(', ') : ''), w.enemyKm ? '≈' + w.enemyKm + ' км через территорию противника' : '', 'нажмите — карточка и действия'] };
  }
  function polyOf(o) {
    if (o.shape === 'behind_front') return null;
    if (o.region) { const r = geo.regions.find(x => x.id === o.region); return r ? r.rings : null; }
    if (o.polygon) return [o.polygon];
    return null;
  }
  function interiorCands(rings) {
    const out = [], c0 = interiorPoint(rings); if (c0) out.push(c0);
    const ring = rings.reduce((a, b) => (b.length > a.length ? b : a)), ys = ring.map(p => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys);
    for (let k = 2; k < 10; k += 2) {
      const y = y0 + (y1 - y0) * k / 10, xs = [];
      for (let i = 0; i < ring.length - 1; i++) { const p = ring[i], q = ring[i + 1]; if ((p[1] > y) !== (q[1] > y)) xs.push(p[0] + (y - p[1]) / (q[1] - p[1]) * (q[0] - p[0])); }
      xs.sort((u, v) => u - v);
      for (let j = 0; j + 1 < xs.length; j += 2) out.push([(xs[j] + xs[j + 1]) / 2, y]);
    }
    return out;
  }
  function interiorPoint(rings) {
    const ring = rings.reduce((a, b) => (b.length > a.length ? b : a));
    let a = 0, cx = 0, cy = 0;
    for (let i = 0; i < ring.length - 1; i++) { const p = ring[i], q = ring[i + 1], f = p[0] * q[1] - q[0] * p[1]; a += f; cx += (p[0] + q[0]) * f; cy += (p[1] + q[1]) * f; }
    if (Math.abs(a) > 1e-9) { const c = [cx / (3 * a), cy / (3 * a)]; if (inRings(c[0], c[1], rings)) return c; }
    /* запасной вариант: середина самого длинного внутреннего горизонтального отрезка */
    const ys = ring.map(p => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys);
    let best = null, bw = 0;
    for (let k = 1; k < 12; k++) {
      const y = y0 + (y1 - y0) * k / 12, xs = [];
      for (let i = 0; i < ring.length - 1; i++) { const p = ring[i], q = ring[i + 1]; if ((p[1] > y) !== (q[1] > y)) xs.push(p[0] + (y - p[1]) / (q[1] - p[1]) * (q[0] - p[0])); }
      xs.sort((u, v) => u - v);
      for (let j = 0; j + 1 < xs.length; j += 2) if (xs[j + 1] - xs[j] > bw) { bw = xs[j + 1] - xs[j]; best = [(xs[j] + xs[j + 1]) / 2, y]; }
    }
    return best;
  }
  function renderZones() {
    const g = svg.querySelector('.L-zones'), f = svg.querySelector('.L-fogz'); g.textContent = ''; f.textContent = '';
    zoneLabels = [];
    Object.values(P().zones || {}).forEach(z => {
      const rings = polyOf(z); if (!rings || !z.name || z.status === 'uncertain' || z.status === 'occupied' || z.status === 'active_desert_resistance') return;
      const alts = interiorCands(rings).filter(q => inRing(q[0], q[1], senRing.concat([senRing[0]])));
      const c = alts[0] || interiorPoint(rings); if (!c) return;
      zoneLabels.push({ text: z.name, lon: c[0], lat: c[1], alts, cls: 'lb-zone z-' + z.status, size: 10.5, lv: ['sen'], prio: 2.5, sel: ['zone', z.id], poly: rings, poly2: [senRing] });
    });
    zoneFronts = [];
    renderControl(g);
    const zs = Object.values(P().zones || {}).sort((a, b) => (a.status === 'uncertain') - (b.status === 'uncertain'));
    senZoneJag = [];
    zs.forEach(z => {
      /* с картой контроля земля противника — часть общей территории; отдельный слой зоны не рисуется, иначе наслоение */
      if (P().ctl && (z.status === 'occupied' || z.status === 'active_desert_resistance')) return;
      const d = shapeD(z); if (!d) return;
      const c = ch('political:zone:' + z.id), weak = z.conf != null && z.conf < 0.5;
      const base = sv('path', { d, class: 'zone z-' + (z.status || 'occupied') + (weak ? ' weak' : '') + (c ? ' pulse' : '') }, g);
      /* цвет зоны — только кто держит местность: противник всегда красный; бои внутри — красная сетка */
      const battle = z.status === 'active_desert_resistance';
      /* гражданская война: земля противника — сплошная полупрозрачная заливка его цветом, без штриховки */
      if (z.status === 'occupied' || battle) {
        base.classList.add('enfill');
        /* граница земли противника — та же сплошная рваная линия фронта, без разрывов */
        const rs = polyOf(z); if (rs) { const jr = rs.map(r => jagLine(r.concat([r[0]]), JAG.sen, [senRing], 'SEN')); jr.forEach(r => senZoneJag.push(r)); const dj = jr.map(ringD).join(''); base.setAttribute('d', dj); sv('path', { d: dj, class: 'zfront' }, g); }
      }
      /* связь — не свойство территории: на карте не рисуется, только в подсказке и карточке */
      /* земля противника — как остальная его территория: без своей подсказки и надписи, наведение попадает в область под ней */
      if (base.classList.contains('enfill')) { base.style.pointerEvents = 'none'; return; }
      bindHit(base, 'zone', z.id, () => ({ t: z.name || 'Зона', l: [T.zone[z.status], battle && z.comms === 'cut' ? 'наши части внутри отрезаны, связи с Дакаром нет' : '', tipConf(z.conf) + (z.source ? ' · ' + z.source : '')] }));
    });
    /* туман разведки по участкам: заливка за такими участками приглушается маской (без вуалей и надписей) */
    const mk = svg.querySelector('#mCtl');
    if (mk) {
      mk.textContent = '';
      const o1 = prj(-40, 40), o2 = prj(20, -20);
      sv('rect', { x: o1[0], y: o1[1], width: o2[0] - o1[0], height: o2[1] - o1[1], fill: '#fff' }, mk);
      Object.keys(frontDisp).forEach(id => {
        const D = frontDisp[id]; if (!D) return;
        D.runs.filter(r => r.intel !== 'CONFIRMED').forEach(r => {
          const d = lineD(r.pts), hid = r.intel === 'HIDDEN';
          [[hid ? 96 : 40, hid ? 0.22 : 0.1], [hid ? 62 : 24, hid ? 0.24 : 0.12], [hid ? 34 : 12, hid ? 0.3 : 0.16]].forEach(([w, a]) => sv('path', { d, fill: 'none', stroke: '#000', 'stroke-opacity': a, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, mk));
        });
      });
    }
  }
  /* ---------- свободный фронт: поле контроля и линии ----------
     Заливка противника — изолиния v = 0 поля ControlField (front.js), а не области или провинции.
     Котлы и узлы, сменившие владельца, дают локальные контуры; сама линия соприкосновения остаётся линией. */
  const frontsOf = pol => Object.values((pol || {}).fronts || {}).filter(f => f && Array.isArray(f.points) && f.points.length > 1);
  function dispGeom(f) {
    const pts = FrontModel.displayLine(f).map(p => p.slice());
    if (f.closed) pts.push(pts[0]);
    return pts;
  }
  function splitRuns(f, pts) {
    const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + FrontModel.dKm(pts[i - 1], pts[i]));
    const tot = L[L.length - 1] || 1, runs = []; let cur = null;
    for (let i = 0; i < pts.length - 1; i++) {
      const tm = (L[i] + L[i + 1]) / 2 / tot, lv = FrontModel.intelAt(f, tm, Math.min(pts[i][2], pts[i + 1][2]));
      if (!cur || cur.intel !== lv) { cur = { intel: lv, pts: [pts[i]] }; runs.push(cur); }
      cur.pts.push(pts[i + 1]);
    }
    return runs;
  }
  function buildDisp(pol) {
    const out = {};
    frontsOf(pol).forEach(f => { const pts = jagLine(dispGeom(f), JAG.sen); out[f.id] = { f, pts, runs: splitRuns(f, pts) }; });
    return out;
  }
  function controlAt(ll) {
    if (!ll) return null;
    const fs = frontsOf(P());
    const pk = fs.find(f => f.closed && pointInPoly(ll, f.points)); if (pk) return { id: pk.id, f: pk };
    if (ctlK) { const a = ctlK.anchors.find(a => { const m = (P().markers || {})[a.id]; return m && FrontModel.dKm([m.lon, m.lat], ll) < a.r_km * 1.3; }); if (a) return { id: 'anchor:' + a.id, anchor: a }; }
    let best = null, bd = 1e9; fs.filter(f => !f.closed).forEach(f => { const pr = FrontModel.projectT(f, ll); if (pr.d_km < bd) { bd = pr.d_km; best = f; } });
    return best ? { id: best.id, f: best } : null;
  }
  const pointInPoly = (ll, poly) => inRing(ll[0], ll[1], poly.map(p => [p[0], p[1]]));
  function controlTip(ll) {
    const c = controlAt(ll); if (!c) return { t: 'Территория противника', l: [] };
    if (c.anchor) { const m = (P().markers || {})[c.anchor.id] || {}; return { t: (m.name || c.anchor.id) + ' · узел у ' + (c.anchor.side === 'enemy' ? 'противника' : 'наших'), l: ['локальный контур вокруг узла · фронт не сдвинут'] }; }
    const f = c.f;
    if (f.closed) return { t: f.name || 'Котёл', l: [f.inside === 'enemy' ? 'окружён противник' : 'окружены наши части', f.area_km2 ? '≈' + f.area_km2 + ' км²' : ''] };
    return { t: f.id === 'stl' ? 'Сен-Луи и дельта · у противника' : 'Территория противника', l: [f.name ? 'за линией: ' + f.name.toLowerCase() : ''] };
  }
  function renderControl(g) {
    if (typeof FrontModel === 'undefined' || !FrontModel.cfg()) return;
    ctlK = FrontModel.buildField(P());
    /* юго-восток (сторонники Диа): территория чуть шире изолинии 0 — изолиния 0,06; остальные участки без изменений */
    const cut = FrontModel.netRiverCut(), r0 = FrontModel.contours(ctlK, 0, { iter: 1, cut }), r1 = FrontModel.contours(ctlK, P().ctl ? 0 : 0.06, { iter: 1, cut });
    const cLat = r => r.reduce((s, p) => s + p[1], 0) / r.length;
    /* мелкие «островки» изолинии (наша земля внутри чужой или наоборот) — шум поля, не обстановка: убираем,
       кроме настоящих котлов (замкнутых рубежей) */
    const pockets = frontsOf(P()).filter(f => f.closed);
    const ringArea = r => { let A = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) A += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]); return Math.abs(A / 2); };
    /* островок поля целиком внутри зоны противника (захваченный город в ней) уже закрашен зоной — второй слой дал бы тёмное пятно */
    const zPolys = P().ctl ? [] : Object.values(P().zones || {}).filter(z => z.polygon && z.status !== 'gov').map(z => z.polygon);
    const inZone = r => zPolys.some(zp => r.every(q => inRing(q[0], q[1], zp) || !inRing(q[0], q[1], senRing)));
    const keep = r => !inZone(r) && (ringArea(r) >= 0.02 || pockets.some(f => f.points.some(q => inRing(q[0], q[1], r))));
    const rings = r0.filter(r => cLat(r) >= 13.6).concat(r1.filter(r => cLat(r) < 13.6)).filter(keep);
    const closeR = r => (r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1]) ? r : r.concat([r[0]]);
    const jagR = rings.map(r => jagLine(closeR(r), JAG.sen, [senRing], 'SEN'));
    senEnemyRings = jagR;   /* та же рваная линия, что на карте: выделение и вырезание совпадают с заливкой */   /* земля противника в Сенегале — для подписи, выделения и вырезания из выделения Сенегала */
    if (rings.length) {
      const d = jagR.map(ringD).join('');
      const gm = sv('g', {}, g);
      /* окупація: тільки штрихування кольором противника; заливка прозора (лише для натискання) */
      /* гражданская война: территория противника — сплошная заливка его цветом; заливка не перехватывает клики — области под ней остаются кликабельными */
      const base = sv('path', { d, 'fill-rule': 'evenodd', class: 'zone z-occupied ctl enfill' }, gm);
      /* линия фронта — по всему краю земли противника внутри Сенегала (та же рваная линия, что у заливки): без незакрашенных участков */
      sv('path', { d, class: 'zfront' }, gm);
      bindHit(base, 'control', e => { const c2 = controlAt(e ? s2llEv(e) : null); return c2 ? c2.id : 'se'; }, e => controlTip(e ? s2llEv(e) : null));
    }
    try { supplyK = FrontModel.supply(P(), ctlK, { date: typeof S !== 'undefined' && S ? S.clock : null }); } catch (err) { supplyK = null; }
    try { cityArcs = FrontModel.cityContacts(P(), ctlK); } catch (err) { cityArcs = []; }
  }
  function s2llEv(e) { const r = wrapRect(); return s2ll(e.clientX - r.left, e.clientY - r.top); }
  function renderNprov() {
    const st = P().nprov || {};
    svg.querySelectorAll('.L-nprov .np').forEach(el => {
      const s = st[el.dataset.id] || {}, c = ch('political:nprov:' + el.dataset.id);
      el.setAttribute('class', 'np hit np-' + (s.status || 'none') + ((s.conf != null && s.conf < 0.5) ? ' weak' : '') + (c ? ' pulse' : ''));
      /* состояние соседних провинций — в подсказке и карточке, не заливкой: заливки путали карту */
      el.style.fillOpacity = ''; el.style.fill = '';
    });
  }
  function renderCorridors() {
    const g = svg.querySelector('.L-corr'); g.textContent = '';
    Object.values(P().corridors || {}).forEach(c => {
      if (!c.path) return;
      const d = lineD(c.path), weak = c.conf != null && c.conf < 0.5, chg = ch('political:corridor:' + c.id);
      const grp = sv('g', { class: 'corr id-' + c.id + ' k-' + (c.kind || 'road') + ' s-' + (c.status || 'open') + (weak ? ' weak' : '') + (chg ? ' pulse' : '') }, g);
      sv('path', { d, class: 'cbase' }, grp); sv('path', { d, class: 'cline' }, grp);
      bindHit(sv('path', { d, class: 'hitline' }, grp), 'corridor', c.id, () => ({ t: c.name, l: ['коридор · ' + (T.corKind[c.kind] || '') + ' · ' + T.corStatus[c.status], tipConf(c.conf)] }));
    });
  }
  function renderUnite() {
    const gi = svg.querySelector('.U-inf'), gb = svg.querySelector('.U-blind'), gr = svg.querySelector('.U-routes');
    gi.textContent = ''; gb.textContent = ''; gr.textContent = '';
    Object.values(U().influence || {}).forEach(i => {
      const d = shapeD(i); if (!d) return;
      const col = HOLDER_COL[i.holder] || HOLDER_COL.contested, weak = i.conf != null && i.conf < 0.5, chg = ch('unite:influence:' + i.id);
      const p = sv('path', { d, class: 'inf' + (weak ? ' weak' : '') + (chg ? ' pulse' : ''), fill: col, 'fill-opacity': (0.07 + 0.24 * (i.intensity || 0.3)).toFixed(2), stroke: col }, gi);
      bindHit(p, 'influence', i.id, () => ({ t: i.name || 'Зона влияния', l: ['влияние · ' + T.holder[i.holder] + ' · ' + Math.round((i.intensity || 0) * 100) + '%', tipConf(i.conf)] }));
    });
    Object.values(U().blind || {}).forEach(b => {
      const d = shapeD(b); if (!d) return;
      bindHit(sv('path', { d, class: 'blind' + (ch('unite:blind:' + b.id) ? ' pulse' : '') }, gb), 'blind', b.id, () => ({ t: b.name || 'Слепое пятно', l: ['слепое пятно сети', tipConf(b.conf)] }));
    });
    Object.values(U().routes || {}).forEach(r => {
      if (!r.path) return;
      const d = lineD(r.path), weak = r.conf != null && r.conf < 0.5, chg = ch('unite:route:' + r.id);
      const grp = sv('g', { class: 'uroute s-' + (r.status || 'ok') + ' c-' + (r.cargo || 'couriers') + (weak ? ' weak' : '') + (chg ? ' pulse' : '') }, gr);
      sv('path', { d, class: 'rbase' }, grp); sv('path', { d, class: 'rline' }, grp);
      bindHit(sv('path', { d, class: 'hitline' }, grp), 'route', r.id, () => ({ t: r.name || 'Маршрут', l: [(r.cargo && r.cargo !== 'couriers' ? 'переброска · ' + T.cargo[r.cargo] : 'курьерский маршрут') + ' · ' + T.route[r.status], tipConf(r.conf) + (r.risk != null ? ' · ' + riskWord(r.risk) : ''), r.window ? 'окно: ' + r.window : ''] }));
    });
  }

  /* ---------- экранные объекты (без колец-мишеней) ---------- */
  function markerSymbol(g, m) {
    const col = STATUS_COL[m.status] || STATUS_COL.unknown, weak = m.conf != null && m.conf < 0.5;
    const dash = weak ? '2 1.6' : null;
    const a = { fill: weak ? 'none' : col, stroke: weak ? col : '#101315', 'stroke-width': weak ? 1.3 : 1.2, 'stroke-dasharray': dash };
    switch (m.kind) {
      /* столица и город Сенегала — тем же знаком, что города соседних стран (кольцо с точкой, квадрат) */
      /* столица Сенегала — ваша столица: золотая звезда */
      case 'capital': sv('path', { d: 'M0.00 -7.50L1.82 -2.51L7.13 -2.32L2.95 0.96L4.41 6.07L0.00 3.10L-4.41 6.07L-2.95 0.96L-7.13 -2.32L-1.82 -2.51Z', class: 'capstar' }, g); break;
      case 'city': sv('rect', { x: -2.6, y: -2.6, width: 5.2, height: 5.2, class: 'csym bigsym' }, g); break;
      case 'garrison': sv('path', Object.assign({ d: 'M0 -7L6.4 4.6H-6.4Z' }, a), g); break;
      case 'hq': sv('path', Object.assign({ d: 'M0 -7.5L7.5 0L0 7.5L-7.5 0Z' }, a), g); sv('circle', { r: 2, fill: weak ? col : '#101315' }, g); break;
      case 'post': case 'outpost': sv('path', Object.assign({ d: 'M0 -5L5 0L0 5L-5 0Z' }, a), g); break;
      case 'crossing': {
        sv('path', { d: 'M-7 -3.5H7M-7 3.5H7M-9 -6L-7 -3.5M9 -6L7 -3.5M-9 6L-7 3.5M9 6L7 3.5', stroke: col, 'stroke-width': 1.6, fill: 'none', 'stroke-dasharray': dash }, g);
        /* переправа взорвана — поверх красный крест */
        const XS = (typeof S !== 'undefined' && S && S.world_truth && S.world_truth.xing) || {}, x = FrontModel.CROSSINGS.find(c => FrontModel.dKm([c.lon, c.lat], [m.lon, m.lat]) < 4);
        if (x && XS[x.id] && XS[x.id].state === 'destroyed') sv('path', { d: 'M-6 -6L6 6M6 -6L-6 6', class: 'xx', fill: 'none', stroke: '#d0503c', 'stroke-width': 2.2, 'stroke-linecap': 'round' }, g);
        break;
      }
      case 'event': sv('path', { d: 'M0 -6L6 0L0 6L-6 0Z', fill: 'none', stroke: col, 'stroke-width': 1.3, 'stroke-dasharray': dash }, g); sv('path', { d: 'M0 -2.6V1M0 2.6V3', stroke: col, 'stroke-width': 1.4 }, g); break;
      case 'clash': sv('path', { d: 'M-5.5 -5.5L5.5 5.5M5.5 -5.5L-5.5 5.5', stroke: '#e0906e', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-dasharray': dash }, g); sv('path', { d: 'M-7 -1.5H-4M4 1.5H7', stroke: '#e0906e', 'stroke-width': 1.3, class: 'spark' }, g); break;
      case 'foreign': sv('path', { d: 'M0 -5L5 0L0 5L-5 0Z', fill: '#1a1d1f', stroke: col, 'stroke-width': 1.3 }, g); sv('circle', { r: 1.4, fill: col }, g); break;
      case 'base': sv('path', { d: 'M-6 4H6V-1L0 -6L-6 -1Z', fill: '#1a1d1f', stroke: '#8fa1b8', 'stroke-width': 1.4 }, g); sv('path', { d: 'M-2 4V0H2V4', stroke: '#8fa1b8', 'stroke-width': 1.1, fill: 'none' }, g); break;
      case 'institution': sv('rect', { x: -6, y: -4, width: 12, height: 8, fill: '#1a1d1f', stroke: '#b3a070', 'stroke-width': 1.3 }, g); { const t = sv('text', { y: 3, 'text-anchor': 'middle', class: 'q', fill: '#b3a070' }, g); t.textContent = 'Ф'; } break;
      case 'hotspot': sv('path', { d: 'M0 -8L2.2 -2.2L8 0L2.2 2.2L0 8L-2.2 2.2L-8 0L-2.2 -2.2Z', fill: 'rgba(201,128,108,.25)', stroke: '#c9806c', 'stroke-width': 1.2 }, g); break;
      case 'offmap': sv('path', { d: 'M-6 3H4M1 -1L5 3L1 7', transform: 'rotate(-60)', stroke: '#8fa1b8', 'stroke-width': 1.6, fill: 'none', 'stroke-linecap': 'round' }, g); break;
      default: sv('circle', Object.assign({ r: 4.2 }, a), g);
    }
    /* блокада — в подсказке и карточке узла; рамка вокруг значка не рисуется */
    if (weak && ['capital', 'city', 'garrison', 'hq', 'post', 'outpost'].includes(m.kind)) { const t = sv('text', { y: 3.2, 'text-anchor': 'middle', class: 'q', fill: col }, g); t.textContent = '?'; }
  }
  function cellSymbol(g, c) {
    const col = CELL_COL[c.status] || CELL_COL.unknown, weak = c.conf != null && c.conf < 0.5, dash = weak || c.status === 'unknown' ? '2 1.6' : null;
    const risky = c.risk != null && c.risk >= 0.55;
    const a = { fill: weak ? 'none' : col, stroke: risky ? '#d29a5c' : (weak ? col : '#0f1214'), 'stroke-width': risky ? 1.8 : 1.2, 'stroke-dasharray': dash };
    if (c.kind === 'elder') sv('path', Object.assign({ d: 'M0 -7L6 -3.5V3.5L0 7L-6 3.5V-3.5Z' }, a), g);
    else if (c.kind === 'safehouse') sv('path', Object.assign({ d: 'M-5.5 -1L0 -6.5L5.5 -1V5.5H-5.5Z' }, a), g);
    else if (c.kind === 'leak') { sv('path', { d: 'M0 -7L7 5.5H-7Z', fill: 'none', stroke: '#d29a5c', 'stroke-width': 1.5, 'stroke-dasharray': dash }, g); const t = sv('text', { y: 4, 'text-anchor': 'middle', class: 'q', fill: '#d29a5c' }, g); t.textContent = '!'; }
    else if (c.kind === 'break') sv('path', { d: 'M-8 0H-2.5M2.5 0H8M-2.5 -4L-1 4M2.5 -4L1 4', stroke: '#c98572', 'stroke-width': 1.8, 'stroke-linecap': 'round', fill: 'none' }, g);
    else sv('rect', Object.assign({ x: -4.6, y: -4.6, width: 9.2, height: 9.2, rx: 2.5 }, a), g);
    if (c.link === 'cut' && c.kind !== 'break') sv('path', { d: 'M5 -9L9 -5M9 -9L5 -5', stroke: '#c98572', 'stroke-width': 1.3 }, g);
  }
  /* минимальный уровень показа по виду узла */
  const MIN_LV = { capital: 'afr', foreign: 'afr', hotspot: 'afr', offmap: 'afr', hq: 'wa', garrison: 'wa', crossing: 'wa', event: 'wa', clash: 'wa', city: 'sen', post: 'sen', outpost: 'sen', base: 'sen', institution: 'sen' };
  const MAX_LV = { hotspot: 'afr' };
  const lvIdx = l => LEVEL_ORDER.indexOf(l);
  function addItem(grp, lon, lat, o) {
    const p = prj(lon, lat), it = Object.assign({ el: grp, wx: p[0], wy: p[1], lon, lat }, o);
    if (o.from) { const f = prj(o.from[0], o.from[1]); it.fx = f[0]; it.fy = f[1]; }
    items.push(it); return it;
  }
  function markItem(grp, type, id) { grp.dataset.type = type; grp.dataset.id = id; }
  function renderScreenObjects() {
    ['.S-marks', '.S-cells', '.S-fric', '.S-trace'].forEach(s => { svg.querySelector(s).textContent = ''; });
    const gm = svg.querySelector('.S-marks'), gc = svg.querySelector('.S-cells'), gf = svg.querySelector('.S-fric'), gt = svg.querySelector('.S-trace');
    items = [];
    /* объекты внутри столицы (база, банк, трение) на карте не рисуются: они прятались под значком столицы; они перечислены в карточке столицы */
    const caps = Object.values(P().markers || {}).filter(m => m.kind === 'capital' && typeof m.lon === 'number');
    const inCap = o => caps.some(c => Math.abs(c.lon - o.lon) < 0.12 && Math.abs(c.lat - o.lat) < 0.12);
    Object.values(P().markers || {}).forEach(m => {
      if (typeof m.lon !== 'number') return;
      if (['base', 'institution'].includes(m.kind) && inCap(m)) return;
      /* непроверенные посты в глубине земли противника (знак «?») — не на карте, а в карточке стороны: меньше шума */
      if ((m.status === 'enemy' || m.status === 'unknown') && ['post', 'outpost'].includes(m.kind) && m.conf != null && m.conf < 0.5) return;
      const c = ch('political:marker:' + m.id);
      const grp = sv('g', { class: 'mk k-' + m.kind + (c ? ' changed' : '') }, gm); markItem(grp, 'marker', m.id);
      /* у переправы кольцо не рисуется: сливалось со значком моста; мигает сам значок */
      if (c && m.kind !== 'crossing') sv('circle', { r: 12, class: 'pmark' }, grp);
      markerSymbol(grp, m);
      sv('rect', { x: -12, y: -12, width: 24, height: 24, fill: 'transparent' }, grp);
      bindHit(grp, 'marker', m.id, () => ({ t: m.name, l: [(T.kind[m.kind] || 'узел') + ' · ' + (m.status === 'foreign' ? 'иностранное' : T.status[m.status] || '') + (m.situation && m.situation !== 'quiet' && m.status !== 'foreign' ? ' · ' + T.situation[m.situation] : ''), (m.situation === 'blockade' && m.blockade ? T.blockade[m.blockade] + ' · ' : '') + tipConf(m.conf) + (c ? ' · обновлено по докладу' : '')] }));
      const lvMin = m.kind === 'foreign' && m.lon < -10.5 && m.lat > 9 ? 'wa' : (MIN_LV[m.kind] || 'sen');
      /* иерархия Сенегала: на обзоре — только ключевые узлы; детали — при приближении */
      const KEY = ['dakar', 'saint_louis', 'tamba', 'podor', 'kedougou', 'mako', 'thies', 'kaolack', 'ziguinchor'];
      const detail = ['clash', 'event', 'base', 'institution'].includes(m.kind) || (m.kind === 'post' && m.id.indexOf('blk_') === 0);
      const minor = !KEY.includes(m.id) && ['city', 'outpost', 'post', 'garrison'].includes(m.kind) && !detail;
      let symMin = detail ? 150 : minor ? 60 : 0, labMin = KEY.includes(m.id) || m.status === 'enemy' && m.kind === 'hq' ? 45 : detail ? 150 : 70;
      /* населённый пункт: точка и подпись появляются и исчезают на одном пороге (без «висящих» безымянных точек); столица — на всех масштабах */
      const settle = ['capital', 'city', 'post', 'outpost'].includes(m.kind);
      if (settle) { if (m.kind === 'capital') { symMin = 0; labMin = CAP_PPD; } else symMin = labMin = Math.max(symMin, labMin); }
      addItem(grp, m.lon, m.lat, { layer: 'political', type: 'marker', id: m.id, lvMin, lvMax: MAX_LV[m.kind] || 'sen', minppd2: symMin, labelMinppd: labMin, sync: settle && m.kind !== 'capital', label: m.name, labelLv: m.kind === 'foreign' ? ['wa', 'sen'] : m.kind === 'hotspot' ? ['afr'] : null, minppd: m.kind === 'base' || m.kind === 'institution' ? 300 : symMin, prio: m.kind === 'capital' ? 0 : ['hq', 'garrison', 'hotspot'].includes(m.kind) || (m.status === 'enemy' && m.kind === 'city') ? 1 : m.kind === 'clash' ? 2 : m.kind === 'foreign' ? 5 : 3, weak: m.conf != null && m.conf < 0.5, from: c && c.from, lcls: m.kind === 'capital' ? 'l-cap' : ['city', 'garrison', 'hq'].includes(m.kind) ? 'l-big' : ['post', 'outpost'].includes(m.kind) ? 'l-small' : m.kind === 'crossing' ? 'l-small l-xing' : undefined, small: ['capital', 'city', 'garrison', 'hq', 'post', 'outpost'].includes(m.kind) || undefined });
    });
    Object.values(U().cells || {}).forEach(cl => {
      if (typeof cl.lon !== 'number') return;
      const c = ch('unite:cell:' + cl.id), abroad = !cl.region;
      const grp = sv('g', { class: 'mk cell' + (c ? ' changed' : '') }, gc); markItem(grp, 'cell', cl.id);
      if (c) sv('circle', { r: 12, class: 'pmark u' }, grp);
      cellSymbol(grp, cl);
      sv('rect', { x: -12, y: -12, width: 24, height: 24, fill: 'transparent' }, grp);
      bindHit(grp, 'cell', cl.id, () => ({ t: cl.name, l: [(T.cellKind[cl.kind] || 'ячейка') + ' · ' + T.cellStatus[cl.status] + ' · ' + T.link[cl.link || 'ok'], tipConf(cl.conf) + ' · ' + riskWord(cl.risk)] }));
      addItem(grp, cl.lon, cl.lat, { labelMinppd: cl.kind === 'elder' || !cl.region ? 0 : 150, minppd: cl.region === 'capvert' && cl.kind !== 'elder' ? 300 : 0, layer: 'unite', type: 'cell', id: cl.id, lvMin: abroad ? 'afr' : cl.kind === 'elder' || cl.kind === 'break' ? 'wa' : 'sen', label: cl.name, prio: abroad ? 2 : cl.kind === 'elder' ? 1 : 3, weak: cl.conf != null && cl.conf < 0.5, from: c && c.from, small: true });
    });
    Object.values((data && data.friction) || {}).forEach(fr => {
      if (inCap(fr)) return;
      const grp = sv('g', { class: 'fric' + (ch('friction:friction:' + fr.id) ? ' changed' : '') }, gf); markItem(grp, 'friction', fr.id);
      sv('path', { d: 'M0 -9L9 0L0 9L-9 0Z', class: 'fbox' }, grp);
      sv('path', { d: 'M0 -4L4 0L0 4L-4 0Z', class: 'fcore' }, grp);
      addItem(grp, fr.lon, fr.lat, { layer: 'both', type: 'friction', id: fr.id, lvMin: 'wa' });
      bindHit(grp, 'friction', fr.id, () => ({ t: fr.name || 'Трение', l: ['трение сети и власти', tipConf(fr.conf)] }));
    });
    /* следы другого режима */
    const other = mode === 'political' ? 'unite' : 'political';
    [...changes.values()].filter(c => c.layer === other && isFinite(c.lon) && isFinite(c.lat) && !c.removed).forEach(c => {
      const grp = sv('g', { class: 'trace t-' + other }, gt); markItem(grp, 'trace', c.key);
      sv('path', { d: 'M0 -11L11 0L0 11L-11 0Z', class: 'tbox' }, grp); sv('rect', { x: -2, y: -2, width: 4, height: 4, class: 'tdot' }, grp);
      addItem(grp, c.lon, c.lat, { layer: 'trace', type: 'trace', id: c.key, lvMin: 'wa' });
      bindHit(grp, 'trace', c.key, () => ({ t: (other === 'unite' ? 'След в сети: ' : 'След на фронте: ') + c.label, l: [c.summary || 'изменение за ход', 'нажмите — открыть в другом режиме'] }));
    });
    renderContext();
  }

  /* статический контекст: города Африки 1961, события эпохи, города тёмного мира (реальные координаты) */
  function renderContext() {
    const g = svg.querySelector('.S-ctx'); g.textContent = '';
    items = items.filter(it => !it.ctx);   /* без дублей при повторной отрисовке */
    if (typeof AFRICA_CITIES === 'undefined') return;
    AFRICA_CITIES.concat(typeof WORLD_CITIES !== 'undefined' ? WORLD_CITIES : []).forEach(c => {
      if (c[3] === 'SEN') return;
      /* иерархия: столица — кольцо с точкой и крупный текст; крупный город — квадратный знак и белый текст; посёлок — приглушённая точка */
      const t3 = c[5] === 3, big = !c[4] && !t3;
      const grp = sv('g', { class: 'ctx city' + (c[4] ? ' cap' : big ? ' big' : ' small') }, g); markItem(grp, 'city', c[3] + '|' + c[0]);
      if (c[4]) { sv('circle', { r: 5, class: 'csym ring' }, grp); sv('circle', { r: 2.2, class: 'csym' }, grp); }
      else if (big) sv('rect', { x: -2.6, y: -2.6, width: 5.2, height: 5.2, class: 'csym bigsym' }, grp);
      else sv('circle', { r: 1.5, class: 'csym t3' }, grp);
      sv('rect', { x: -9, y: -9, width: 18, height: 18, fill: 'transparent' }, grp);
      const st = countryStatus(c[3]);
      bindHit(grp, 'city', c[3] + '|' + c[0], () => ({ t: c[0], l: [(c[4] ? 'столица · ' : 'город · ') + countryNameNow(c[3], (cb.foreign && cb.foreign(c[3]) || {}).name || c[3]), st ? AFRICA_STATUS_TXT[st[0]] + (st[1] ? ' · ' + st[1] : '') : ''] }));
      addItem(grp, c[1], c[2], { layer: 'ctx', type: 'city', id: c[3] + '|' + c[0], lvMin: 'afr', minppd: c[4] ? 14 : t3 ? 160 : c[5] === 2 ? 120 : 90, label: c[0], labelMinppd: c[4] ? CAP_PPD : t3 ? 160 : c[5] === 2 ? 120 : 90, sync: !c[4], prio: c[4] ? 1 : t3 ? 2.9 : c[5] === 2 ? 2.6 : 2, small: true, ctx: true, sym: c[4] ? 1 : t3 ? 2.9 : c[5] === 2 ? 2.6 : 2, lcls: c[4] ? 'l-cap' : big ? 'l-big' : 'l-small', capital: !!c[4] });
    });
    const dyn = Object.values((data && P().events) || {}).map(v => [v.id, v.name, v.lon, v.lat, v.iso || '', v.type, v.from, v.to, v.text || '', null, v.world]);
    eventsAt(AFRICA_EVENTS_1961.concat(dyn.filter(e => !e[10])), sitT).forEach(e => {
      const grp = sv('g', { class: 'ctx ev ev-' + e[5] }, g); markItem(grp, 'event61', e[0]);
      sv('circle', { r: 11, class: 'eglow' }, grp);
      evSymbol(grp, e[5]);
      sv('rect', { x: -10, y: -10, width: 20, height: 20, fill: 'transparent' }, grp);
      bindHit(grp, 'event61', e[0], () => ({ t: e[1], l: [EV_TYPE_TXT[e[5]] + ' · с ' + fmtDate(dateMs(e[6])), e[8]] }));
      const hasSit = !!e[9] && ['war', 'crisis', 'coup'].includes(e[5]) && REGION_SITUATIONS.some(r => r.id === e[9] && activeAt(r.from, r.to));
      addItem(grp, e[2], e[3], { layer: 'ctx', type: 'event61', id: e[0], lvMin: 'afr', lvMax: 'sen', minppd: 3, label: e[1].split(':')[0].trim(), labelMinppd: 60, prio: 3, small: true, ctx: true, sym: 3, nudge: true });
    });
    eventsAt(WORLD_EVENTS_1961.concat(dyn.filter(e => e[10])), sitT).forEach(e => {
      const grp = sv('g', { class: 'ctx ev wev ev-' + e[5] }, g); markItem(grp, 'event61', e[0]);
      sv('circle', { r: 11, class: 'eglow' }, grp);
      evSymbol(grp, e[5]);
      sv('rect', { x: -10, y: -10, width: 20, height: 20, fill: 'transparent' }, grp);
      bindHit(grp, 'event61', e[0], () => ({ t: e[1], l: ['вне Африки · ' + EV_TYPE_TXT[e[5]] + ' · с ' + fmtDate(dateMs(e[6])), e[8]] }));
      addItem(grp, e[2], e[3], { layer: 'ctx', type: 'event61', id: e[0], lvMin: 'afr', lvMax: 'sen', minppd: 0, label: e[1].split(':')[0].trim(), labelMinppd: 0, prio: 3, small: true, ctx: true, world: true, sym: 3, nudge: true });
    });
    (typeof REGION_SITUATIONS !== 'undefined' ? REGION_SITUATIONS : []).forEach(R => R.points.forEach((q, i) => {
      if (!activeAt(R.from, R.to) || !activeAt(q[5], q[6])) return;
      const grp = sv('g', { class: 'ctx sitpt k-' + q[3] }, g); markItem(grp, 'sit', R.id + '|p' + i);
      sv('path', { d: 'M0 -5.5L5.5 0L0 5.5L-5.5 0Z', class: 'ssym' }, grp);
      sv('rect', { x: -9, y: -9, width: 18, height: 18, fill: 'transparent' }, grp);
      bindHit(grp, 'sit', R.id + '|p' + i, () => ({ t: q[0], l: [R.title + ' · ' + (R.sides[q[3]] || ''), q[4]] }));
      addItem(grp, q[1], q[2], { layer: 'political', type: 'sit', id: R.id + '|p' + i, lvMin: 'afr', minppd: 90, labelMinppd: 90, sync: true, label: q[0].split(' · ')[0].split(':')[0].trim(), prio: 3.2, small: true, ctx: true, sym: 3.2 });
    }));
    renderFactionMarks(g);
  }
  /* партизанские районы — маркер кризиса (треугольник в круге); территориальные стороны — своя столица */
  function renderFactionMarks(g) {
    if (typeof REGION_SITUATIONS === 'undefined') return;
    REGION_SITUATIONS.forEach(R => {
      if (!activeAt(R.from, R.to)) return;
      const capDone = new Set();
      const crisis = (kind, name, ll, key) => {
        const grp = sv('g', { class: 'ctx crisis k-' + kind }, g); markItem(grp, 'faction', R.id + '|' + kind);
        sv('circle', { r: 11, class: 'eglow' }, grp); sv('circle', { r: 7, class: 'cr-ring' }, grp); sv('path', { d: 'M0 -4L3.6 2.6H-3.6Z', class: 'cr-tri' }, grp);
        bindHit(grp, 'faction', R.id + '|' + kind, () => ({ t: R.sides[kind] || name, l: [name + ' · ' + R.title, 'на ' + fmtDate(sitT)] }));
        addItem(grp, ll[0], ll[1], { layer: 'ctx', type: 'faction', id: R.id + '|' + kind + '|' + key, lvMin: 'afr', minppd: 3, nudge: true, prio: 2.4, small: true, ctx: true, sym: 2.4 });
      };
      R.zones.forEach(z => {
        const o = z[4] || {}; if (!activeAt(o.from, o.to) || ['gov', 'strategic', 'trust'].includes(z[2])) return;
        const fp = typeof SIT_ZONE_POLY !== 'undefined' && SIT_ZONE_POLY[z[0]], rs = fp ? [fp.concat([fp[0]])] : admData && admData.sit[z[0]];
        const c = rs && interiorPoint(rs); if (c) crisis(z[2], z[1], c, z[0]);
      });
      (R.fronts || []).forEach(f => {
        const poly = frontAt(f, sitT); if (!poly || f.kind === 'gov') return;
        if (f.nofront) { const c = interiorPoint([poly.concat([poly[0]])]); if (c) crisis(f.kind, f.name, c, f.id); return; }
        /* столица стороны — первый действующий пункт этой стороны; если его нет в данных — фиксируем, не выдумываем */
        const cc = ccOf(R, f);
        if (cc.cls === 'occupation' || capDone.has(cc.key)) return;   /* у оккупанта своя столица; у объединённой стороны — одна */
        const cap = cc.union ? (R.points || []).find(q => q[0] === cc.union.capital && activeAt(q[5], q[6])) : (R.points || []).find(q => q[3] === f.kind && activeAt(q[5], q[6]) && inRings(q[1], q[2], [poly]));
        if (!cap) { if (!cc.union) missingData.add('нет столицы стороны: ' + R.title + ' · ' + f.name); return; }
        capDone.add(cc.key);
        const col = factionColor(R.id, f);
        const grp = sv('g', { class: 'ctx city cap faccap' }, g); markItem(grp, 'faction', R.id + '|' + f.kind);
        sv('circle', { r: 5, class: 'csym ring' }, grp); sv('circle', { r: 2.2, class: 'csym', style: 'fill:' + col }, grp);
        bindHit(grp, 'faction', R.id + '|' + f.kind, () => ({ t: cap[0], l: ['центр стороны · ' + (R.sides[f.kind] || f.name), cap[4] || ''] }));
        addItem(grp, cap[1], cap[2], { layer: 'ctx', type: 'faction', id: R.id + '|' + f.id + '|cap', lvMin: 'afr', minppd: 6, label: cap[0].split(' · ')[0], labelMinppd: CAP_PPD, prio: 1.2, small: true, ctx: true, sym: 1, capital: true, lcls: 'l-cap' });
      });
    });
  }
  function evSymbol(grp, type) {
    const D = { war: 'M0 -6L6 0L0 6L-6 0Z', crisis: 'M0 -6.5L6 4.5H-6Z', coup: 'M0 -5.6L5.3 -1.7L3.3 4.6H-3.3L-5.3 -1.7Z', diplomacy: 'M-5 0A5 5 0 1 0 5 0A5 5 0 1 0 -5 0Z', milestone: 'M0 -5L1.5 -1.5L5 0L1.5 1.5L0 5L-1.5 1.5L-5 0L-1.5 -1.5Z', nuclear: 'M-5 0A5 5 0 1 0 5 0A5 5 0 1 0 -5 0ZM-1.8 0A1.8 1.8 0 1 0 1.8 0A1.8 1.8 0 1 0 -1.8 0Z' };
    sv('path', { d: D[type] || D.crisis, class: 'esym', 'fill-rule': 'evenodd' }, grp);
  }
  function countryName(iso) { const c = geo.africa.find(x => x.iso === iso); return c ? c.name : iso; }

  /* ---------- экранные линии: рубеж, векторы, инициативы ---------- */
  /* плавный переход линии к новому положению (только отображение; поле пересчитывается после) */
  function currentDisp(id) {
    const D = frontDisp[id]; if (!D) return null;
    const A = frontDispFrom && frontDispFrom[id];
    if (frontT >= 1 || !A || D.f.closed) return D;
    const n = 96, a = resample(A.pts, n), b = resample(D.pts, n), t = frontT, e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    const pts = a.map((p, i) => [p[0] + (b[i][0] - p[0]) * e, p[1] + (b[i][1] - p[1]) * e, b[i][2]]);
    return { f: D.f, pts, runs: splitRuns(D.f, pts) };
  }
  /* сторона противника для зубцов: по полю контроля в 6 px от линии */
  function enemySideAt(sp) {
    if (!ctlK || sp.length < 2) return 1;
    const m = Math.floor(sp.length / 2), a = sp[Math.max(0, m - 1)], b = sp[Math.min(sp.length - 1, m)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L, cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2;
    const p1 = s2ll(cx + nx * 6, cy + ny * 6), p2 = s2ll(cx - nx * 6, cy - ny * 6);
    return ctlK.sample(p1[0], p1[1]) <= ctlK.sample(p2[0], p2[1]) ? 1 : -1;
  }
  function frontTip(id, e) {
    const D = frontDisp[id]; if (!D) return { t: 'Линия соприкосновения', l: [] };
    const f = D.f, ll = e ? s2llEv(e) : null, si = ll ? FrontModel.sectorInfo(f, ll) : null, sec = ll ? FrontModel.sectorAt(f, si.t) : null;
    const l = [];
    if (sec && sec.name) l.push(sec.name);
    if (si && si.intel !== 'CONFIRMED') l.push(FrontModel.INTEL_TXT[si.intel]);
    else if (si) l.push('силы: ' + FrontModel.word3(si.density) + ' · огонь: ' + FrontModel.word3(si.fire) + (si.breach ? ' · прорыв' : ''));
    if (si && si.river) l.push('рубеж по реке ' + si.river.river + ' · оборона +' + Math.round(si.river.bonus * 100) + '%');
    return { t: f.name || (f.closed ? 'Котёл' : 'Линия соприкосновения'), l };
  }
  function drawFreeFront(g, id, D, opts) {
    const out = [];
    D.runs.forEach(run => {
      if (run.intel === 'HIDDEN' && !opts.truth) return;
      const sp = screenRun(run.pts); if (sp.length < 2 || !onScreen(sp)) return;
      const d = sPath(sp);
      if (opts.truth) { sv('path', { d, class: 'fr-truth', fill: 'none' }, g); return; }
      const grp = sv('g', { class: 'ffr ' + (run.intel === 'CONFIRMED' ? 'i-conf' : 'i-rum') + (opts.pulse ? ' pulse' : '') + (D.f.closed ? ' pocket' : '') }, g);
      sv('path', { d, class: 'af-line' }, grp);
      sv('path', { d, class: 'hitline' }, grp).dataset.fid = id;
      bindHit(grp.lastChild, 'front', id, e => frontTip(id, e));
      out.push(...sp);
    });
    return out;
  }
  /* оперативные дуги вокруг городов, к которым вплотную подошёл фронт */
  function drawCityArcs(g) {
    const pxkm = ppd() / 111.2;
    cityArcs.forEach(c => {
      const ctr = ll2s(c.lon, c.lat); if (ctr[0] < -80 || ctr[1] < -80 || ctr[0] > W + 80 || ctr[1] > H + 80) return;
      const R = Math.max(11, Math.min(70, c.r_km * 1.3 * pxkm)), n = 28, pts = [];
      for (let i = 0; i <= n; i++) { const a = c.arc[0] + (c.arc[1] - c.arc[0]) * i / n; pts.push([ctr[0] + Math.cos(a) * R, ctr[1] - Math.sin(a) * R]); }
      const grp = sv('g', { class: 'carc st-' + c.state + ' sd-' + c.side }, g), d = sPath(pts);
      sv('path', { d, class: 'ca-under' }, grp); sv('path', { d, class: 'ca-line' }, grp);
      if (c.state !== 'contact') { const R2 = R + 4, p2 = []; for (let i = 0; i <= n; i++) { const a = c.arc[0] + (c.arc[1] - c.arc[0]) * i / n; p2.push([ctr[0] + Math.cos(a) * R2, ctr[1] - Math.sin(a) * R2]); } sv('path', { d: sPath(p2), class: 'ca-line ca-2' }, grp); }
      const hl = sv('path', { d, class: 'hitline' }, grp);
      const ST = { contact: 'фронт у окраин · оперативная дуга', suburban: 'бои в пригородах', urban: 'уличные бои' };
      bindHit(hl, 'marker', c.id, () => ({ t: c.name, l: [c.tier_txt + ' · ' + ST[c.state], 'до линии ' + c.dist_km + ' км'] }));
    });
  }
  /* оценочные дуги разведки: вероятное направление удара, пунктир и раствор неопределённости */
  function drawIntelArcs(g) {
    const pxkm = ppd() / 111.2;
    Object.values(P().intel_arcs || {}).forEach(a => {
      if (!a || !a.from || !a.report) return;
      const c = ll2s(a.from[0], a.from[1]), R = Math.max(34, Math.min(150, (a.range_km || 25) * pxkm)), b = (a.bearing_deg || 0) * Math.PI / 180, sp = (a.spread_deg || 40) * Math.PI / 360;
      const dir = t => [Math.sin(t), -Math.cos(t)], pts = [];
      for (let i = 0; i <= 20; i++) { const t = b - sp + 2 * sp * i / 20, v = dir(t); pts.push([c[0] + v[0] * R, c[1] + v[1] * R]); }
      if (!onScreen(pts.concat([c]))) return;
      const grp = sv('g', { class: 'iarc' + (ch('political:intel:' + a.id) ? ' pulse' : '') }, g);
      const e1 = dir(b - sp), e2 = dir(b + sp), m = dir(b), r0 = R * 0.3;
      const d = `M${c[0].toFixed(1)} ${c[1].toFixed(1)}L${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}` + sPath(pts).replace('M', 'L') + 'Z';
      sv('path', { d, class: 'ia-fill' }, grp);
      sv('path', { d: sPath(pts), class: 'ia-line' }, grp);
      const tipP = [c[0] + m[0] * R * 0.92, c[1] + m[1] * R * 0.92], q = [-m[1], m[0]];
      sv('path', { d: `M${(c[0] + m[0] * r0).toFixed(1)} ${(c[1] + m[1] * r0).toFixed(1)}L${tipP[0].toFixed(1)} ${tipP[1].toFixed(1)}`, class: 'ia-line ia-axis' }, grp);
      sv('path', { d: `M${(tipP[0] - m[0] * 8 + q[0] * 5).toFixed(1)} ${(tipP[1] - m[1] * 8 + q[1] * 5).toFixed(1)}L${tipP[0].toFixed(1)} ${tipP[1].toFixed(1)}L${(tipP[0] - m[0] * 8 - q[0] * 5).toFixed(1)} ${(tipP[1] - m[1] * 8 - q[1] * 5).toFixed(1)}`, class: 'ia-line ia-head' }, grp);
      bindHit(sv('path', { d, class: 'hitarea' }, grp), 'intel', a.id, () => ({ t: a.label || 'Вероятное направление удара', l: ['оценка разведки', a.report] }));
    });
  }
  /* переправы на линии соприкосновения: только на подтверждённых участках */
  function drawCrossings(g) {
    if (lvIdx(level) < 1) return;
    const XS = (typeof S !== 'undefined' && S && S.world_truth && S.world_truth.xing) || {};
    /* переправы зоны войны Сенегала со страной: видны, пока идёт война */
    const IW = (typeof S !== 'undefined' && S && S.world_truth && S.world_truth.iwars) || {};
    Object.values(IW).forEach(iw => { if (iw.ended || (iw.a !== 'SEN' && iw.b !== 'SEN')) return; (iw.xings || []).forEach(x => {
      const p = ll2s(x.lon, x.lat); if (p[0] < -20 || p[1] < -20 || p[0] > W + 20 || p[1] > H + 20) return;
      const dead = XS[x.id] && XS[x.id].state === 'destroyed';
      const grp = sv('g', { class: 'xing k-' + x.kind + (dead ? ' xdead' : ''), transform: `translate(${p[0].toFixed(1)},${p[1].toFixed(1)})` }, g);
      sv('path', { d: x.kind === 'bridge' ? 'M-5 -4Q0 -1 5 -4M-5 4Q0 1 5 4' : 'M-5 -3Q-2.5 -5 0 -3T5 -3M-5 3Q-2.5 1 0 3T5 3', class: 'xg' }, grp);
      if (dead) sv('path', { d: 'M-4.5 -4.5L4.5 4.5M4.5 -4.5L-4.5 4.5', class: 'xx' }, grp);
      bindHit(sv('circle', { r: 8, class: 'hitarea' }, grp), 'xing', x.id, () => ({ t: x.name + (dead ? ' — взорван' + (x.kind === 'ferry' ? '' : '') : ''), l: [dead ? 'через реку здесь только вброд' : (x.kind === 'bridge' ? 'мост' : 'паром') + ' · р. ' + x.river, 'в зоне войны'] }));
    }); });
    if (lvIdx(level) < 2) return;
    FrontModel.CROSSINGS.forEach(x => {
      const dead = XS[x.id] && XS[x.id].state === 'destroyed';
      if (dead) {
        /* взорванная переправа видна всегда: красный крест */
        const p = ll2s(x.lon, x.lat); if (p[0] < -20 || p[1] < -20 || p[0] > W + 20 || p[1] > H + 20) return;
        const grp = sv('g', { class: 'xing xdead', transform: `translate(${p[0].toFixed(1)},${p[1].toFixed(1)})` }, g);
        sv('path', { d: 'M-4.5 -4.5L4.5 4.5M4.5 -4.5L-4.5 4.5', class: 'xx' }, grp);
        bindHit(sv('circle', { r: 8, class: 'hitarea' }, grp), 'xing', x.id, () => ({ t: x.name + ' — взорвана', l: [fmtDate(Date.parse(XS[x.id].at)) + (XS[x.id].by ? ' · ' + XS[x.id].by : ''), 'через реку здесь только вброд'] }));
        return;
      }
      let near = null;
      Object.values(frontDisp).forEach(D => D.runs.forEach(r => { if (r.intel !== 'CONFIRMED') return; r.pts.forEach(p => { if (FrontModel.dKm(p, [x.lon, x.lat]) < 9) near = D; }); }));
      if (!near) return;
      if (Object.values(P().markers || {}).some(m => m.kind === 'crossing' && FrontModel.dKm([m.lon, m.lat], [x.lon, x.lat]) < 4)) return;   /* у переправы уже есть свой значок */
      const p = ll2s(x.lon, x.lat); if (p[0] < -20 || p[1] < -20 || p[0] > W + 20 || p[1] > H + 20) return;
      const grp = sv('g', { class: 'xing k-' + x.kind, transform: `translate(${p[0].toFixed(1)},${p[1].toFixed(1)})` }, g);
      sv('path', { d: x.kind === 'bridge' ? 'M-5 -4Q0 -1 5 -4M-5 4Q0 1 5 4' : 'M-5 -3Q-2.5 -5 0 -3T5 -3M-5 3Q-2.5 1 0 3T5 3', class: 'xg' }, grp);
      bindHit(sv('circle', { r: 8, class: 'hitarea' }, grp), 'xing', x.id, () => ({ t: x.name, l: [(x.kind === 'bridge' ? 'мост' : x.kind === 'ferry' ? 'паром' : 'брод') + ' · р. ' + x.river, 'на линии соприкосновения'] }));
    });
  }
  /* ---------- линии фронта: общая геометрия ----------
     Фронт = граница области стороны, лежащая внутри страны (участки по госгранице и побережью отсекаются).
     Рисуется в экранных координатах: подложка, линия и зубцы с постоянным шагом; зубцы смотрят в сторону противника. */
  function frontRuns(poly, clip, step) {
    const ring = poly.concat([poly[0]]), runs = []; let cur = null, firstIn = false;
    for (let i = 0; i < ring.length - 1; i++) {
      const a = ring[i], b = ring[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
      for (let k = 0; k < n; k++) {
        const q = [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n], inside = inRings(q[0], q[1], clip);
        if (i === 0 && k === 0) firstIn = inside;
        if (inside) { if (!cur) { cur = []; runs.push(cur); } cur.push(q); } else cur = null;
      }
    }
    if (cur && firstIn && runs.length > 1) { const f = runs.shift(); cur.push(...f); }
    return runs.filter(r => r.length >= 3);
  }
  function teethPath(sp, into, spacing, size, confAt) {
    let d = '', acc = spacing * 0.5;
    for (let i = 0; i < sp.length - 1; i++) {
      const a = sp[i], b = sp[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.01) continue;
      const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, nx = -uy * into, ny = ux * into;
      let t = acc;
      while (t <= L) {
        if (!confAt || confAt(i) >= 0.5) {
          const x = a[0] + ux * t, y = a[1] + uy * t, h = size * 0.75;
          d += `M${(x - ux * h).toFixed(1)} ${(y - uy * h).toFixed(1)}L${(x + nx * size).toFixed(1)} ${(y + ny * size).toFixed(1)}L${(x + ux * h).toFixed(1)} ${(y + uy * h).toFixed(1)}Z`;
        }
        t += spacing;
      }
      acc = t - L;
    }
    return d;
  }
  /* сторона зубцов: внутрь многоугольника poly (in=true) или наружу */
  function teethSide(sp, poly, inwards) {
    const m = Math.floor(sp.length / 2), a = sp[Math.max(0, m - 1)], b = sp[Math.min(sp.length - 1, m + 1)];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
    const q = s2ll((a[0] + b[0]) / 2 + nx * 4, (a[1] + b[1]) / 2 + ny * 4);
    const isIn = inRing(q[0], q[1], poly.concat([poly[0]]));
    return (isIn === inwards) ? 1 : -1;
  }
  function screenRun(run) {
    const out = []; let last = null;
    for (const p of run) { const s = ll2s(p[0], p[1]); if (!last || Math.abs(s[0] - last[0]) + Math.abs(s[1] - last[1]) > 2.5) { out.push(s); last = s; } }
    return out;
  }
  function onScreen(sp) { return sp.some(p => p[0] > -40 && p[0] < W + 40 && p[1] > -40 && p[1] < H + 40); }
  function drawFrontRuns(g, fr, cls, opts) {
    fr.runs.forEach(run => {
      const sp = screenRun(run); if (sp.length < 2 || !onScreen(sp)) return;
      const d = sPath(sp), into = teethSide(sp, fr.poly, true);
      const grp = sv('g', { class: 'afr-f ' + cls }, g);
      sv('path', { d, class: 'af-line' }, grp);
      if (opts.hit) bindHit(sv('path', { d, class: 'hitline' }, grp), opts.hit[0], opts.hit[1], opts.hit[2]);
    });
  }
  /* короткие векторы внутри сектора: рейд, наступление, удар — не длиннее 56 px, со стрелкой */
  function drawSectorVectors(g) {
    return;   /* стрелок больше нет: рейды и удары — обычные метки событий (mapdata.js) */
    if (typeof REGION_VECTORS === 'undefined') return;
    Object.keys(REGION_VECTORS).forEach(rid => {
      const R = REGION_SITUATIONS.find(r => r.id === rid); if (!R || !activeAt(R.from, R.to)) return;
      REGION_VECTORS[rid].forEach((v, i) => {
        if (!activeAt(v[4], v[5])) return;
        let a = ll2s(v[1][0], v[1][1]); const b = ll2s(v[2][0], v[2][1]);
        let L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 10) return;
        if (L > 56) { a = [b[0] - (b[0] - a[0]) * 56 / L, b[1] - (b[1] - a[1]) * 56 / L]; L = 56; }
        if (!onScreen([a, b])) return;
        const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, h = 6.5, w = 4;
        const grp = sv('g', { class: 'svec k-' + v[3] }, g);
        const d = `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${(b[0] - ux * h).toFixed(1)} ${(b[1] - uy * h).toFixed(1)}`;
        sv('path', { d, class: 'sv-under' }, grp); sv('path', { d, class: 'sv-line' }, grp);
        sv('path', { d: `M${b[0].toFixed(1)} ${b[1].toFixed(1)}L${(b[0] - ux * h - uy * w).toFixed(1)} ${(b[1] - uy * h + ux * w).toFixed(1)}L${(b[0] - ux * h + uy * w).toFixed(1)} ${(b[1] - uy * h - ux * w).toFixed(1)}Z`, class: 'sv-head' }, grp);
        bindHit(sv('path', { d, class: 'hitline' }, grp), 'sit', rid, () => ({ t: v[0], l: [R.title, (R.sides[v[3]] || '') + ' · с ' + fmtDate(dateMs(v[4]))] }));
      });
    });
  }
  /* мягкая динамика фронтов: фаза бегущего блика по линии, в rAF, ~30 кадров/с, на паузе при движении карты */
  let phaseT = 0;
  function phaseLoop(now) {
    /* переменная ставится только на сами анимированные линии, а не на всю карту: иначе браузер 30 раз в секунду пересчитывает тысячи элементов */
    if (now - phaseT > 50 && !TOUCH() && svg && !svg.classList.contains('moving') && sitOn) {
      phaseT = now;
      if (!phaseLoop.els || now - phaseLoop.at > 600) { phaseLoop.els = svg.querySelectorAll('.af-glow, .sv-line'); phaseLoop.at = now; }
      const v = ((now / 45) % 400).toFixed(1); phaseLoop.els.forEach(e => e.style.setProperty('--fph', v));
    }
    requestAnimationFrame(phaseLoop);
  }
  function arrowHead(g, a, b, cls) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
    sv('path', { d: `M${b[0] + ux * 3} ${b[1] + uy * 3}L${b[0] - ux * 9 - uy * 6} ${b[1] - uy * 9 + ux * 6}L${b[0] - ux * 9 + uy * 6} ${b[1] - uy * 9 - ux * 6}Z`, class: cls + ' head' }, g);
  }
  function drawVectors(g, vecs, truthMode) {
    vecs.forEach(v => {
      if (!Array.isArray(v.path) || v.path.length < 2) return;
      const sp = v.path.map(p => ll2s(p[0], p[1])), weak = v.conf != null && v.conf < 0.5;
      const pa = !truthMode && ch('political:vector:' + v.id) ? pulseStyle() : null;
      const cls = 'vec v-' + (v.kind || 'threat') + (weak ? ' weak' : '') + (truthMode ? ' vt' : '');
      const d = sPath(sp);
      sv('path', { d, class: cls + (pa ? ' pulse' : ''), style: pa }, g);
      arrowHead(g, sp[sp.length - 2], sp[sp.length - 1], cls);
      if (!truthMode) bindHit(sv('path', { d, class: 'hitline' }, g), 'vector', v.id, () => ({ t: v.label || T.vec[v.kind], l: ['направление · ' + T.vec[v.kind], tipConf(v.conf) + (v.report ? ' · ' + v.report : '')] }));
    });
  }
  /* ---------- уровни детализации с гистерезисом ---------- */
  function updateLevel() {
    const z = ppd();
    let lv = level;
    if (lv === 'afr' && z >= LOD.wa * (1 + HYST)) lv = 'wa';
    if (lv === 'wa' && z < LOD.wa * (1 - HYST)) lv = 'afr';
    if (lv === 'wa' && z >= LOD.sen * (1 + HYST)) lv = 'sen';
    if (lv === 'sen' && z < LOD.sen * (1 - HYST)) lv = 'wa';
    if (lv === 'afr' && z >= LOD.sen * (1 + HYST)) lv = 'sen';
    if (lv === 'sen' && z < LOD.wa * (1 - HYST)) lv = 'afr';
    if (lv !== level || !svg.classList.contains('lv-' + lv)) {
      level = lv;
      LEVEL_ORDER.forEach(l => svg.classList.toggle('lv-' + l, l === lv));
      svg.classList.toggle('ge-wa', lvIdx(lv) >= 1); svg.classList.toggle('ge-sen', lvIdx(lv) >= 2);
      return true;
    }
    return false;
  }
  const close = () => ppd() >= 200;

  /* ---------- кадр: дёшево во время движения, полностью после остановки ---------- */
  function applyWorld() {
    if (ovOn && TOUCH()) { cssBase = Object.assign({}, cam); svg.style.transform = 'translate(0px,0px) scale(1)'; }
    const tf = `translate(${(W / 2 - cam.x * cam.s).toFixed(2)},${(H / 2 - cam.y * cam.s).toFixed(2)}) scale(${cam.s.toFixed(5)})`;
    gWorld.setAttribute('transform', tf); const ws = svg.querySelector('.L-sel'); if (ws) ws.setAttribute('transform', tf);
  }
  /* позиции значков пересчитываются на каждом кадре: значки не масштабируются при зуме */
  let sitOn = false;
  function positionItems() {
    const e = moveT >= 1 ? 1 : 1 - Math.pow(1 - moveT, 3), li = lvIdx(level), z = ppd();
    svg.classList.toggle('close', close());
    /* слой обстановки в регионах: появляется при приближении, с гистерезисом */
    const sitNow = z >= 2;
    if (sitNow !== sitOn) { sitOn = sitNow; svg.classList.toggle('sit-on', sitOn); }
    items.forEach(it => {
      const vis = li >= lvIdx(it.lvMin || 'sen') && li <= lvIdx(it.lvMax || 'sen') && (!it.minppd || z >= it.minppd) && (!it.maxppd || z < it.maxppd);
      if (vis !== it.vis) { it.vis = vis; if (vis) it.el.removeAttribute('display'); else it.el.setAttribute('display', 'none'); }
      if (!vis) return;
      const wx = it.fx != null ? it.fx + (it.wx - it.fx) * e : it.wx, wy = it.fy != null ? it.fy + (it.wy - it.fy) * e : it.wy;
      const p = toScreen(wx, wy); it.sx = p[0]; it.sy = p[1];
      it.el.setAttribute('transform', `translate(${(p[0] + (it.ox || 0)).toFixed(1)},${(p[1] + (it.oy || 0)).toFixed(1)})`);
    });
  }
  function drawLines() {
    const li = lvIdx(level);
    const gf = svg.querySelector('.S-front'), gv = svg.querySelector('.S-vec'), gt = svg.querySelector('.S-truth');
    gf.textContent = ''; gv.textContent = ''; gt.textContent = '';
    frontScreen = [];
    if (data && li >= 1) Object.keys(frontDisp).forEach(id => { const D = currentDisp(id); if (D) frontScreen.push(...drawFreeFront(gf, id, D, { pulse: !!ch('political:front:' + id) })); });
    if (data && li >= 1) drawCrossings(gf);
    if (sitOn) sitFronts.forEach(sf => drawFrontRuns(gf, sf, 'k-' + sf.kind, { hit: ['sit', sf.id, sf.tip] }));
    if (sitOn) drawSectorVectors(gv);
    if (data && li >= 1) drawVectors(gv, Object.values(P().vectors || {}), false);
    if (showTruth && truth) drawTruth(gt);
    drawSelection();
  }
  /* во время движения: мир — одной матрицей, значки и линии — пересчётом; подписи скрыты */
  /* зум колесом: между полными перерисовками карта масштабируется как готовая картинка (на видеокарте),
     полный кадр — не чаще ~7 раз в секунду и сразу после остановки */
  let cssBase = null, cssT = 0, ovOn = false;
  /* планшет: карта и в покое нарисована с запасом по краям, поэтому сдвиг пальцем начинается без перерисовки — едет готовая картинка */
  const TOUCH = () => document.documentElement.classList.contains('touch'), OV = () => TOUCH() ? .3 : .2;
  /* прямоугольник окна карты: не зависит от временного масштабирования svg */
  function wrapRect() { return (svg.parentNode && svg.parentNode.getBoundingClientRect) ? svg.parentNode.getBoundingClientRect() : svg.getBoundingClientRect(); }
  /* на время зума колесом карта рисуется с запасом по краям — при отдалении края не пустые */
  function setOverscan(on) {
    if (on === ovOn) return; ovOn = on;
    const st = svg.style;
    if (on) {
      const ox = Math.round(W * OV()), oy = Math.round(H * OV());
      st.position = 'absolute'; st.left = -ox + 'px'; st.top = -oy + 'px'; st.width = (W + 2 * ox) + 'px'; st.height = (H + 2 * oy) + 'px';
      st.transformOrigin = ox + 'px ' + oy + 'px'; st.willChange = 'transform';
      svg.setAttribute('viewBox', `${-ox} ${-oy} ${W + 2 * ox} ${H + 2 * oy}`);
    } else {
      st.position = st.left = st.top = st.width = st.height = st.transformOrigin = st.willChange = '';
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    }
  }
  let onCam = null;   /* войска поверх карты едут вместе с камерой (troops.js) */
  function cssFrame(now) {
    /* полный кадр — только когда картинка заметно «поплыла»: сильно отдалились (видны пустые края) или сильно приблизились (размыто) */
    const kk = cssBase ? cam.s / cssBase.s : 1;
    if (!cssBase || kk < 0.72 || kk > 2.2) { clearCss(); setOverscan(true); quickFrame(); cssBase = Object.assign({}, cam); cssT = now; return; }
    const k = cam.s / cssBase.s, tx = W / 2 - W / 2 * k + (cssBase.x - cam.x) * cam.s, ty = H / 2 - H / 2 * k + (cssBase.y - cam.y) * cam.s;
    svg.style.transform = `translate(${tx.toFixed(1)}px,${ty.toFixed(1)}px) scale(${k.toFixed(5)})`;
    if (onCam) onCam();
  }
  function clearCss() { if (cssBase) { cssBase = null; svg.style.transform = ''; } }
  function endCss() { if (cssBase || ovOn) { clearCss(); setOverscan(false); quickFrame(); } }
  function quickFrame() {
    applyWorld(); updateLevel(); updatePatterns(); updateRiverWidths(); positionItems(); drawLines(); followLabels(); if (onCam) onCam();
  }
  /* подписи раскладываются только после остановки; до следующей раскладки слой подписей
     привязан к камере, при которой его разложили, — при любом движении он едет вместе с картой */
  let labCam = null;
  function followLabels() {
    const gs = [svg.querySelector('.S-labels'), svg.querySelector('.S-relief'), svg.querySelector('.S-cty')].filter(Boolean); if (!gs.length) return;
    if (!labCam) { gs.forEach(g => g.removeAttribute('transform')); return; }
    const k = cam.s / labCam.s, tx = W / 2 + (labCam.x - cam.x) * cam.s - W / 2 * k, ty = H / 2 + (labCam.y - cam.y) * cam.s - H / 2 * k;
    gs.forEach(g => g.setAttribute('transform', `translate(${tx.toFixed(2)},${ty.toFixed(2)}) scale(${k.toFixed(5)})`));
    /* при заметном изменении масштаба старая раскладка не годится — прячем до новой */
    gs.forEach(g => g.style.visibility = Math.abs(Math.log(k)) > 0.04 ? 'hidden' : '');
  }
  /* 2D-рельеф на сильном зуме: горки и хребты в горах, дюны в пустыне — из тех же данных местности, что читает «Штаб» */
  const CTY_MAXPPD = CAP_PPD;   /* названия стран и сторон — только на дальнем и средне-дальнем отдалении */
  const RELIEF_MIN_PPD = 13.5, RELIEF_GAP = 34;
  const f1 = v => v.toFixed(1);
  const RGLYPH = {
    m: (x, y) => `M${f1(x - 7)} ${f1(y + 3)}L${f1(x - 2)} ${f1(y - 4.5)}L${f1(x + 0.5)} ${f1(y - 1)}L${f1(x + 3)} ${f1(y - 3.5)}L${f1(x + 7.5)} ${f1(y + 3)}`,
    h: (x, y) => `M${f1(x - 6)} ${f1(y + 2.5)}Q${f1(x)} ${f1(y - 3)} ${f1(x + 6)} ${f1(y + 2.5)}`,
    d: (x, y) => `M${f1(x - 6)} ${f1(y + 1)}Q${f1(x - 3)} ${f1(y - 2)} ${f1(x)} ${f1(y + 1)}Q${f1(x + 3)} ${f1(y + 4)} ${f1(x + 6)} ${f1(y + 1)}`
  };
  function renderRelief() {
    const g = svg.querySelector('.S-relief'); if (!g) return; g.textContent = ''; g.removeAttribute('transform'); g.style.visibility = '';
    if (typeof TERRAIN === 'undefined' || !TERRAIN.ready() || ppd() < RELIEF_MIN_PPD) return;
    const st = RELIEF_GAP / ppd(), tl = s2ll(0, 0), br = s2ll(W, H);
    const x0 = Math.floor(Math.min(tl[0], br[0]) / st) * st, x1 = Math.max(tl[0], br[0]), y0 = Math.floor(Math.min(tl[1], br[1]) / st) * st, y1 = Math.max(tl[1], br[1]);
    const ds = { m: '', h: '', d: '' };
    let n = 0;
    for (let x = x0; x <= x1 && n < 4000; x += st) for (let y = y0; y <= y1; y += st) {
      const i = Math.round(x / st), j = Math.round(y / st), hsh = ((i * 73856093) ^ (j * 19349663)) >>> 0;
      const lon = x + ((hsh % 100) / 100 - 0.5) * st * 0.6, lat = y + (((hsh >> 8) % 100) / 100 - 0.5) * st * 0.6;
      const c = TERRAIN.at(lon, lat); if (!c) continue;
      const kind = c.r === 'm' ? 'm' : c.r === 'h' ? 'h' : c.b === 'd' && (c.r === 'f' || c.r === 'p') ? 'd' : null; if (!kind) continue;
      if (kind === 'd' && (hsh >> 16) % 3 === 0) continue;   /* дюны реже: лёгкая фактура, не сетка */
      const p = ll2s(lon, lat); ds[kind] += RGLYPH[kind](p[0], p[1]); n++;
    }
    Object.keys(ds).forEach(k => { if (ds[k]) sv('path', { d: ds[k], class: 'rg rg-' + k }, g); });
  }
  /* после остановки: то же плюс раскладка подписей */
  function fullScreen() {
    applyWorld(); updateLevel(); syncProv(); updatePatterns(); updateRiverWidths(); positionItems(); declutter(); drawLines(); placeLabels();
  }
  /* анти-коллизия значков: игровые объекты театра всегда; дальше столица → крупный город → очаг/событие → прочие города.
     Значок события при наложении сдвигается (он кликабелен), остальные прячутся до следующего масштаба. */
  function declutter() {
    const vis = items.filter(it => it.vis && it.sx != null);
    const P0 = it => !it.ctx ? 0 : it.sym != null ? it.sym : 5;
    vis.sort((a, b) => P0(a) - P0(b));
    const placed = [], R = 6.5, NUD = [[0, -15], [15, 0], [-15, 0], [0, 15], [12, -12], [-12, -12]];
    const free = (x, y, r) => !placed.some(q => Math.abs(q[0] - x) < q[2] + r && Math.abs(q[1] - y) < q[2] + r);
    vis.forEach(it => {
      const r = it.ctx ? (it.nudge ? 8 : R) : 7;
      let ok = !it.ctx || it.capital || free(it.sx, it.sy, r), ox = 0, oy = 0;
      if (!ok && it.nudge) for (const d of NUD) if (free(it.sx + d[0], it.sy + d[1], r)) { ok = true; ox = d[0]; oy = d[1]; break; }
      it.dc = !ok; it.ox = ox; it.oy = oy;
      if (ok) { placed.push([it.sx + ox, it.sy + oy, r]); if (ox || oy) it.el.setAttribute('transform', `translate(${(it.sx + ox).toFixed(1)},${(it.sy + oy).toFixed(1)})`); }
      it.el.style.display = ok ? '' : 'none';
    });
  }
  function drawTruth(g) {
    const tp = truth.political || {}, tu = truth.unite || {};
    frontsOf(tp).forEach(f => { const pts = dispGeom(f); drawFreeFront(g, f.id, { f, pts, runs: [{ intel: 'CONFIRMED', pts }] }, { truth: true }); });
    drawVectors(g, Object.values(tp.vectors || {}), true);
    Object.values(tp.markers || {}).forEach(m => { if (m.status === 'foreign') return; const p = ll2s(m.lon, m.lat); sv('rect', { x: p[0] - 10, y: p[1] - 10, width: 20, height: 20, class: 'tr-mk ' + (m.status === 'enemy' ? 'e' : 'g') }, g); });
    if (mode === 'unite') Object.values(tu.cells || {}).forEach(c => { const p = ll2s(c.lon, c.lat); sv('rect', { x: p[0] - 11, y: p[1] - 11, width: 22, height: 22, class: 'tr-mk ' + (c.status === 'compromised' || c.kind === 'leak' ? 'e' : 'g') }, g); });
  }
  /* контур выделения, обрезанный границей страны */
  function selOutline(host, clip, rings) {
    const cr = clip && clipRings(clip); let h = host;
    if (cr) { const cid = 'sc-' + clip.toLowerCase(); ensureClip(cid, cr); h = sv('g', { 'clip-path': 'url(#' + cid + ')' }, host); }
    sv('path', { d: ringsD(rings), class: 'selcty' }, h);
    /* участок границы страны, по которому проходит территория стороны: контур замкнут и не выходит за страну */
    if (cr) {
      const id = 'selc-' + (++selClipN), cp = sv('clipPath', { id, clipPathUnits: 'userSpaceOnUse' }, host);
      sv('path', { d: ringsD(rings) }, cp);
      sv('path', { d: ringsD(cr), class: 'selcty selcut', 'clip-path': 'url(#' + id + ')' }, host);
    }
  }
  let selClipN = 0;
  function drawSelection() {
    const g = svg.querySelector('.S-sel'); g.textContent = '';
    const ws = svg.querySelector('.L-sel'); ws.textContent = '';
    if (!selected || !data) return;
    let p = null;
    if (selected.type === 'marker') { const m = (P().markers || {})[selected.id]; if (m) p = ll2s(m.lon, m.lat); }
    else if (selected.type === 'cell') { const c = (U().cells || {})[selected.id]; if (c) p = ll2s(c.lon, c.lat); }
    else if (selected.type === 'friction') { const f = (data.friction || {})[selected.id]; if (f) p = ll2s(f.lon, f.lat); }
    if (p && selected.type === 'marker') drawSupplyPath(g, selected.id);
    if (p) { sv('path', { d: `M${p[0] - 15} ${p[1] - 8}V${p[1] - 15}H${p[0] - 8}M${p[0] + 8} ${p[1] - 15}H${p[0] + 15}V${p[1] - 8}M${p[0] + 15} ${p[1] + 8}V${p[1] + 15}H${p[0] + 8}M${p[0] - 8} ${p[1] + 15}H${p[0] - 15}V${p[1] + 8}`, class: 'selbr' }, g); return; }
    let path = null;
    if (selected.type === 'corridor') { const c = (P().corridors || {})[selected.id]; path = c && c.path; }
    if (selected.type === 'route') { const r = (U().routes || {})[selected.id]; path = r && r.path; }
    if (selected.type === 'vector') { const v = (P().vectors || {})[selected.id]; path = v && v.path; }
    if (selected.type === 'country') {
      const c = geo.africa.find(x => x.iso === selected.id);
      /* воюющая страна: подсвечивается только своя территория — земля сторон конфликта и оккупированные участки вырезаются из заливки и контура */
      const cut = cutRings(selected.id);
      if (c && !cut.length) sv('path', { d: ringsD(c.rings), class: 'selcty' }, ws);
      else if (c) {
        const mk = sv('mask', { id: 'mSelCut', maskUnits: 'userSpaceOnUse', x: -1e5, y: -1e5, width: 2e5, height: 2e5 }, ws);
        sv('rect', { x: -1e5, y: -1e5, width: 2e5, height: 2e5, fill: '#fff' }, mk);
        sv('path', { d: ringsD(cut), fill: '#000', 'fill-rule': 'nonzero' }, mk);
        sv('path', { d: ringsD(c.rings), class: 'selcty', mask: 'url(#mSelCut)' }, ws);
        const cid = 'sc-sel-' + selected.id.toLowerCase(); ensureClip(cid, c.rings);
        const gcl = sv('g', { 'clip-path': 'url(#' + cid + ')' }, ws);
        cut.forEach(r => sv('path', { d: ringD(r), class: 'selcty selcut' }, gcl));
      }
      /* земли, занятые этой страной в чужих конфликтах */
      REGION_SITUATIONS.forEach(R => { if (!activeAt(R.from, R.to)) return; (R.fronts || []).forEach(f => { if (ccOf(R, f).occupier !== selected.id) return; const poly = frontAt(f, sitT); if (poly) selOutline(ws, clipOf(R, f), ringsOfPoly(poly)); }); });
      return;
    }
    /* сторона конфликта (повстанцы, отделение, объединённые очаги): вся её территория — цветом и жёлтым контуром */
    if (selected.type === 'faction' && selected.id === 'sen|enemy') { const rs = cutRings('SEN'); if (rs.length) selOutline(ws, 'SEN', rs); return; }
    if (selected.type === 'faction') {
      const [rid, kind] = String(selected.id).split('|'), R = REGION_SITUATIONS.find(r => r.id === rid);
      if (R && activeAt(R.from, R.to)) {
        (R.fronts || []).forEach(f => { if (f.kind !== kind) return; const poly = frontAt(f, sitT); if (poly) selOutline(ws, clipOf(R, f), ringsOfPoly(poly)); });
        R.zones.forEach(z => { const o = z[4] || {}; if (z[2] !== kind || !activeAt(o.from, o.to)) return; const fp = typeof SIT_ZONE_POLY !== 'undefined' && SIT_ZONE_POLY[z[0]]; const rs = fp ? [fp.concat([fp[0]])] : admData && admData.sit[z[0]]; if (rs) selOutline(ws, fp ? R.iso : null, rs); });
      }
      return;
    }
    if (selected.type === 'way' && ways[selected.id]) { ways[selected.id].lines.forEach(L => sv('path', { d: sPath(L.map(q => ll2s(q[0], q[1]))), class: 'selline' }, g)); return; }
    if (selected.type === 'front' && frontDisp[selected.id]) { frontDisp[selected.id].runs.filter(r => r.intel !== 'HIDDEN').forEach(r => sv('path', { d: sPath(r.pts.map(q => ll2s(q[0], q[1]))), class: 'selline' }, g)); return; }
    if (selected.type === 'marker' && supplyK && supplyK.nodes[selected.id]) { /* путь снабжения выбранного узла */ }
    if (path) { sv('path', { d: sPath(path.map(q => ll2s(q[0], q[1]))), class: 'selline' }, g); return; }
    let d = '';
    if (selected.type === 'region') d = regionD[selected.id];
    if (selected.type === 'nprov') d = nprovD[selected.id];
    if (selected.type === 'zone') { const z = (P().zones || {})[selected.id]; d = z ? shapeD(z) : ''; }
    if (selected.type === 'influence') { const i = (U().influence || {})[selected.id]; d = i ? shapeD(i) : ''; }
    if (selected.type === 'blind') { const b = (U().blind || {})[selected.id]; d = b ? shapeD(b) : ''; }
    if (selected.type === 'adm') { const pr = admData && admData.prov.find(x => x.id === selected.id); d = pr ? ringsD(pr.rings) : ''; }
    /* провинция и область: чёрный контур с лёгкой подсветкой (страна выделяется правым кликом) */
    const prov = ['region', 'nprov', 'adm'].includes(selected.type);
    /* светлая подложка контура: у берега и вдоль проток чёрный контур иначе теряется на тёмной воде */
    if (d && prov) sv('path', { d, class: 'selprov-h' }, ws);
    if (d) sv('path', Object.assign({ d, class: prov ? 'selprov' : 'selarea' }, selected.type === 'zone' ? { 'clip-path': 'url(#cSen)' } : {}), ws);
  }

  /* путь снабжения выбранного узла по дорожному графу: участки под огнём — отдельным цветом */
  function drawSupplyPath(g, id) {
    const n = supplyK && supplyK.nodes[id]; if (!n || !n.via.length) return;
    n.via.forEach(eid => {
      const e = supplyK.edges.find(x => x.id === eid); if (!e) return;
      sv('path', { d: sPath(e.path.map(q => ll2s(q[0], q[1]))), class: 'supl s-' + e.status }, g);
    });
  }

  /* ---------- подписи: раскладка без наложений, кликабельны ---------- */
  const textW = (s, size, ls) => s.length * (size * (s === s.toUpperCase() ? 0.7 : 0.56) + (ls || 0)) + 2;
  /* ширина названия страны — по настоящему шрифту (засечки уже рубленого) */
  const ctyCtx = document.createElement('canvas').getContext('2d');
  const ctyW = (s, size, ls, it) => { ctyCtx.font = (it ? 'italic ' : '') + (MAP_FONT().w) + ' ' + size + 'px ' + MAP_FONT().css; return ctyCtx.measureText(s).width + s.length * (ls || 0) + 3; };
  /* как названия стран уживаются со значками: old (как было), under, hide, nudge — выбирается в настройках */
  const lblMode = () => { let v = 'map'; try { v = localStorage.getItem('senegal1961_lblmode') || v; } catch (e) { } return ['map', 'same', 'old', 'under', 'hide', 'nudge'].includes(v) ? v : 'map'; };
  function placeLabels() {
    renderRelief();
    const g = svg.querySelector('.S-labels'); g.textContent = '';
    /* названия стран — под значками: значки столиц и событий рисуются поверх букв, название не убегает и не сжимается из-за них */
    const ctyRects = [];
    svg.querySelectorAll('.capoff').forEach(e => e.classList.remove('capoff'));
    const gC = svg.querySelector('.S-cty'); if (gC) { gC.textContent = ''; gC.removeAttribute('transform'); gC.style.visibility = ''; }
    labCam = { x: cam.x, y: cam.y, s: cam.s }; g.removeAttribute('transform'); g.style.visibility = '';
    const placed = [], obst = [];
    const addPt = (x, y) => { if (x > -50 && y > -50 && x < W + 50 && y < H + 50) obst.push([x, y]); };
    for (let i = 0; i < frontScreen.length - 1; i++) { const a = frontScreen[i], b = frontScreen[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let t = 0; t <= L; t += 5) addPt(a[0] + (b[0] - a[0]) * t / L, a[1] + (b[1] - a[1]) * t / L); }
    if (level !== 'afr') for (let i = 0; i < senRing.length; i += 2) { const p = ll2s(senRing[i][0], senRing[i][1]); addPt(p[0], p[1]); }
    const over = (r, q) => r.x < q.x + q.w && r.x + r.w > q.x && r.y < q.y + q.h && r.y + r.h > q.y;
    const insp = document.getElementById('insp'), wr = wrapRect();
    if (insp && !insp.hidden) { const ir = insp.getBoundingClientRect(); placed.push({ x: ir.left - wr.left - 4, y: ir.top - wr.top - 4, w: ir.width + 8, h: ir.height + 8 }); }
    /* панели поверх карты (переключатели слоёв, кнопка хода) — подписи под них не ставятся */
    ['#stabs', '#mapmode', '#timectl'].forEach(sel => { const e = document.querySelector(sel); if (e) { const cr = e.getBoundingClientRect(); if (cr.width) placed.push({ x: cr.left - wr.left - 4, y: cr.top - wr.top - 4, w: cr.width + 8, h: cr.height + 8 }); } });
    const hits = (r, noMk) => {
      if (r.x < 4 || r.y < 4 || r.x + r.w > W - 4 || r.y + r.h > H - 4) return true;
      for (const q of placed) if (!(noMk && q.mk) && over(r, q)) return true;
      for (const p of obst) if (p[0] > r.x && p[0] < r.x + r.w && p[1] > r.y && p[1] < r.y + r.h) return true;
      return false;
    };
    const active = it => it.layer === mode || it.layer === 'both' || it.layer === 'ctx' || (mode === 'unite' && it.layer === 'political' && it.prio <= 1);
    items.forEach(it => { if (it.vis && !it.dc) { const X = it.sx + (it.ox || 0), Y = it.sy + (it.oy || 0); if (it.box) placed.push({ x: X + it.box.x, y: Y + it.box.y, w: it.box.w, h: it.box.h, mk: 1 }); else { const r = it.ctx ? 6 : 9; placed.push({ x: X - r, y: Y - r, w: 2 * r, h: 2 * r, mk: 1 }); } } });
    const jobs = [];
    const npst = P().nprov || {};
    staticLabels.concat(sitLabels.filter(l => l.cls.indexOf('lb-fac') >= 0), facLabelsSen()).forEach(l => { if (l.nb && level === 'sen') return; if (l.npid && !(npst[l.npid] && npst[l.npid].status)) return; if (l.lv.includes(level) && (!l.minppd || ppd() >= l.minppd) && !(l.cls.indexOf('lb-cty') === 0 && ppd() > CTY_MAXPPD)) jobs.push({ s: l, prio: l.prio }); });
    let drawn = 0, outside = 0, empty = 0;
    items.forEach(it => { if (it.vis && !it.dc && it.label && active(it) && (!it.labelLv || it.labelLv.includes(level)) && (!it.labelMinppd || ppd() >= it.labelMinppd)) jobs.push({ it, prio: it.prio + (it.layer !== mode && it.layer !== 'both' ? 4 : 0) }); });
    jobs.sort((a, b) => a.prio - b.prio);
    const seenText = [], labelled = new Set();
    const dupe = (txt, x, y) => seenText.some(q => q[0] === txt && Math.abs(q[1] - x) < 180 && Math.abs(q[2] - y) < 120);
    for (const j of jobs) {
      if (j.s) {
        const l = j.s, ls = /lb-(river|forest|np|adm)/.test(l.cls) ? 0 : 2.2;
        if (l.wsz) {
          if (level !== 'afr') continue;
          const fs = l.wsz * K * cam.s; if (fs < 9) continue;
          const q = ll2s(l.lon, l.lat), t = sv('text', { class: 'lb ' + l.cls, 'font-size': fs.toFixed(1), 'text-anchor': 'middle', 'dominant-baseline': 'central', x: q[0].toFixed(1), y: q[1].toFixed(1) }, gC || g);
          t.style.letterSpacing = (fs * 0.35).toFixed(1) + 'px';
          l.lines.forEach((z, i) => { const ts = sv('tspan', { x: q[0].toFixed(1), dy: i ? '1.15em' : '-0.575em' }, t); ts.textContent = z; });
          continue;
        }
        if (l.fallback && seenText.some(q => q[0] === l.text)) continue;
        let p = ll2s(l.lon, l.lat), size = l.size, w = textW(l.text, size, ls), h = size + 3;
        /* для зон: перебор внутренних точек и уменьшенного кегля, чтобы подпись поместилась в свою область */
        if (l.alts && l.poly) {
          const fits = (pp, sz) => { const ww = textW(l.text, sz, ls), hh = sz + 3, r0 = { x: pp[0] - ww / 2, y: pp[1] - hh / 2, w: ww, h: hh };
            return [[r0.x, r0.y], [r0.x + ww, r0.y], [r0.x, r0.y + hh], [r0.x + ww, r0.y + hh]].every(q => { const g = s2ll(q[0], q[1]); return inRings(g[0], g[1], l.poly) && (!l.poly2 || inRings(g[0], g[1], l.poly2)); }) && !hits(r0); };
          let found = null;
          for (const sz of [l.size, l.size - 1.5]) { for (const a of [[l.lon, l.lat]].concat(l.alts)) { const pp = ll2s(a[0], a[1]); if (fits(pp, sz)) { found = [pp, sz]; break; } } if (found) break; }
          if (found) { p = found[0]; size = found[1]; w = textW(l.text, size, ls); h = size + 3; }
        }
        /* название страны: кегль и разрядка по ширине территории на широте подписи, без выхода за границу */
        let lsp = null, lrot = 0, lines2 = null, force = false;
        const LMf = lblMode();
        if ((LMf === 'map' || LMf === 'same') && l.cls.indexOf('lb-cty') === 0 && l.cls.indexOf('lb-fac') < 0 && l.poly && l.sel && l.sel[0] === 'country') {
          const F = fixedCty(l); if (!F) continue;
          let fx, fy, fsz, flines;
          if (LMf === 'map') {
            if (!F.best) continue; fsz = F.best.sz * cam.s;
            if (fsz < 7 || fsz > 80) continue;   /* слишком мелко на этом отдалении или слишком крупно вблизи — не пишется */
            fx = F.best.x; fy = F.best.y; flines = F.best.lines;
          } else {
            fsz = / dep/.test(l.cls) ? 11 : 12.5; fx = F.c0[0]; fy = F.c0[1];
            const vi = F.vars.findIndex((ls, i) => F.fits(fx, fy, F.units[i] * fsz / cam.s, ls.length * fsz * 1.12 / cam.s)); if (vi < 0) continue;
            flines = F.vars[vi];
          }
          const sp0 = fsz * 0.08, q = toScreen(fx, fy), ww = Math.max(...flines.map(t => ctyW(t, fsz, sp0, F.it))), hh = flines.length * fsz * 1.12;
          const r = { x: q[0] - ww / 2, y: q[1] - hh / 2, w: ww, h: hh };
          if (r.x + r.w < 0 || r.x > W || r.y > H || r.y + r.h < 0) continue;
          seenText.push([l.text, q[0], q[1]]); drawn++; placed.push(r);
          const t = sv('text', { class: 'lb ' + l.cls + ' lsel', 'font-size': fsz.toFixed(1), 'text-anchor': 'middle', 'dominant-baseline': 'central', x: q[0].toFixed(1), y: q[1].toFixed(1) }, gC || g);
          t.style.letterSpacing = sp0.toFixed(1) + 'px';
          if (flines.length > 1) flines.forEach((z, i) => { const ts = sv('tspan', { x: q[0].toFixed(1), dy: i ? '1.12em' : '-0.56em' }, t); ts.textContent = z; }); else t.textContent = l.text;
          labelClick(t, l.sel[0], l.sel[1]);
          continue;
        }
        if (l.cls.indexOf('lb-cty') === 0 && l.poly && l.anchor) {
          /* название страны: якорь — самая «внутренняя» точка территории; кегль — по ширине территории на этой широте, симметрично от якоря;
             разрядка умеренная (не больше 0,14 кегля), чтобы буквы не распадались */
          const LM = lblMode(), facL = l.cls.indexOf('lb-fac') >= 0, whole = LM !== 'old' && !facL;
          /* новые режимы: название страны — по всей её территории (земля сторон конфликта не вырезается), от середины страны и почти без блуждания */
          const ex = !whole && l.sel && l.sel[0] === 'country' ? cutRings(l.sel[1]) : [];
          const inside = (x, y) => { const g = s2ll(x, y); return inRings(g[0], g[1], l.poly) && (!l.poly2 || inRings(g[0], g[1], l.poly2)) && !ex.some(r => inRings(g[0], g[1], [r])); };
          let p0 = whole ? ll2s(l.lon, l.lat) : ll2s(l.anchor[0], l.anchor[1]); const st = 2;
          /* при смене контроля якорь пересчитывается по собственной территории: самая «внутренняя» точка */
          if (ex.length || !inside(p0[0], p0[1])) p0 = poleOf(l.poly, inside) || p0;
          const boxOk = (x, y, sz, sp, ww, hh) => { const r0 = { x: x - ww / 2, y: y - hh / 2, w: ww, h: hh };
            return [[r0.x, r0.y], [r0.x + ww, r0.y], [r0.x, r0.y + hh], [r0.x + ww, r0.y + hh], [r0.x + ww / 2, r0.y], [r0.x + ww / 2, r0.y + hh], [r0.x + ww / 4, r0.y + hh / 2], [r0.x + ww * 3 / 4, r0.y + hh / 2]].every(q => inside(q[0], q[1])) && !hits(r0, NOMK); };
          let best = null;
          /* сначала строго по якорю; если не влезает — по центру той же строки территории (не к краю) */
          /* оба варианта (по якорю и по центру строки) — берётся тот, где кегль крупнее: подпись по середине территории, а не у края */
          /* подпись стороны не сползает с места и не сжимается: не помещается — не пишется */
          const fac = l.cls.indexOf('lb-fac') >= 0, dys = fac ? [0] : [0, -0.5, 0.5, -1, 1], szMin = fac ? 11 : 8, szMax = fac ? 16 : whole ? 24 : 17;
          /* длинное название из двух слов можно писать в две строки: так оно крупнее и по центру, а не мелко в одну */
          const vars = [[l.text]];
          if (!fac && l.text.length > 9) { const cuts = []; for (let i = 1; i < l.text.length - 1; i++) if (l.text[i] === ' ' || l.text[i] === '-') cuts.push(i); if (cuts.length) { const mid = l.text.length / 2, ci = cuts.sort((x, y) => Math.abs(x - mid) - Math.abs(y - mid))[0]; vars.push([l.text.slice(0, ci + (l.text[ci] === '-' ? 1 : 0)).trim(), l.text.slice(ci + 1).trim()]); } }
          /* поиск места: перебираются точки по всей территории; у каждой — самый крупный кегль, при котором подпись целиком на своей земле и ни на что не налезает.
             Оценка — кегль минус штраф за удалённость от середины территории: подпись стоит крупно и ближе к центру, а столицу или город обходит рядом, не уезжая к краю */
          let bb = labBox(l, p0);
          const diag = Math.max(40, Math.hypot(bb[2] - bb[0], bb[3] - bb[1])), cands = [[p0[0], p0[1], 0]];
          if (!fac) {
            const stp = Math.max(5, Math.max(bb[2] - bb[0], bb[3] - bb[1]) / 18);
            for (let x = bb[0] + stp / 2; x < bb[2]; x += stp) for (let y = bb[1] + stp / 2; y < bb[3]; y += stp) {
              if (x < 0 || y < 0 || x > W || y > H) continue;
              const d = Math.hypot(x - p0[0], y - p0[1]) / diag; if (d > 0.45 || !inside(x, y)) continue;
              cands.push([x, y, d]);
            }
            cands.sort((a, b) => a[2] - b[2]);
          }
          const PEN = whole ? 16 : 9;   /* штраф в пунктах кегля за уход от середины на половину размера страны */
          /* режим названий (настройка): old — уступают значкам и сжимаются (как было); under/hide — значки не мешают;
             nudge — сначала размер без учёта значков, потом поиск места рядом того же размера, иначе поверх значков */
          let NOMK = LM !== 'old', bestSc = -1e9, szHi = szMax, szLo = szMin, dMax = whole ? 0.3 : 9;
          for (let pass = 0; pass < (LM === 'nudge' ? 2 : 1); pass++) {
          if (pass === 1) { if (!best) break; const b0 = best; NOMK = false; szHi = szLo = b0[2]; dMax = 0.22; best = null; bestSc = -1e9;
            searchC(); if (!best) best = b0; break; }
          searchC();
          }
          function searchC() {
          for (const c of cands) {
            if (c[2] > dMax) continue;
            const pen = PEN * c[2] * 2;
            if (szHi - pen <= bestSc) break;
            for (const lines of vars) {
              const hh0 = lines.length;
              for (let sz = szHi; sz >= szLo; sz -= 1) {
                const sc = sz - pen - (hh0 > 1 ? 1.5 : 0); if (sc <= bestSc) break;
                const sp = Math.min(1.6, sz * 0.08), ww = Math.max(...lines.map(t => ctyW(t, sz, sp, / dep/.test(l.cls)))), hh = lines.length * (sz + 2) + 1;
                if (boxOk(c[0], c[1], sz, sp, ww, hh)) { best = [c[0], c[1], sz, sp, false, lines, ww, hh]; bestSc = sc; break; }
              }
            }
          }
          }
          /* вытянутая страна: подпись вдоль оси, только если так она заметно крупнее горизонтальной */
          const rb = rotatedLabel(l, inside, r => hits(r, LM !== 'old'));
          if (rb && !(fac && rb[2] < szMin) && (!best ? rb[7] >= 3 : (rb[7] >= 5 && rb[2] >= best[2] + 3))) { p = [rb[0], rb[1]]; size = Math.min(rb[2], szMax); lsp = rb[3]; w = rb[4]; h = rb[5]; lrot = rb[6]; }
          else if (best) { p = [best[0], best[1]]; size = best[2]; lsp = best[3]; w = best[6]; h = best[7]; if (best[5].length > 1) lines2 = best[5]; }
          else if (whole) {
            /* название не пропадает: если нигде не помещается целиком — мелко по середине страны (кроме совсем крошечных на этом зуме) */
            const ww = ctyW(l.text, szMin, 0.6, / dep/.test(l.cls)), bw = bb[2] - bb[0];
            if (bw < ww * 0.75 || !inside(p0[0], p0[1])) continue;
            p = p0; size = szMin; lsp = 0.6; w = ww; h = szMin + 3; force = true;
          } else continue;
        }
        /* подпись без своей области (например «кто против кого»): первая свободная из точек-кандидатов */
        if (l.alts && !l.poly) {
          for (const q of [[l.lon, l.lat]].concat(l.alts)) { const pp = ll2s(q[0], q[1]); const rr = { x: pp[0] - w / 2, y: pp[1] - h / 2, w, h }; if (!hits(rr)) { p = pp; break; } }
        }
        if (l.rot) { const t = sv('text', { class: 'lb ' + l.cls, 'font-size': l.size, 'text-anchor': 'middle', transform: `translate(${p[0].toFixed(1)},${p[1].toFixed(1)}) rotate(${l.rot})` }, g); t.textContent = l.text; continue; }
        const r = { x: p[0] - w / 2, y: p[1] - h / 2, w, h };
        if (r.x + r.w < 0 || r.x > W || r.y > H || r.y + r.h < 0) continue;
        if (!l.text) { empty++; continue; }
        /* подпись рисуется, только если вся её рамка внутри своей области */
        if (l.poly && !lrot && !force) {
          const pts = [[r.x, r.y], [r.x + r.w, r.y], [r.x, r.y + r.h], [r.x + r.w, r.y + r.h], [p[0], p[1]]].map(q => s2ll(q[0], q[1]));
          if (!pts.every(q => inRings(q[0], q[1], l.poly) && (!l.poly2 || inRings(q[0], q[1], l.poly2)))) { outside++; continue; }
        }
        const isCty = l.cls.indexOf('lb-cty') === 0;
        if ((!force && hits(r, isCty && lblMode() !== 'old')) || dupe(l.text, p[0], p[1])) continue;
        if (isCty && lblMode() === 'hide') ctyRects.push(r);
        seenText.push([l.text, p[0], p[1]]);
        drawn++;
        placed.push(r);
        const t = sv('text', Object.assign({ class: 'lb ' + l.cls + (l.sel ? ' lsel' : ''), 'font-size': size, 'text-anchor': 'middle', 'dominant-baseline': 'central', x: p[0].toFixed(1), y: p[1].toFixed(1) }, lrot ? { transform: `rotate(${lrot.toFixed(1)} ${p[0].toFixed(1)} ${p[1].toFixed(1)})` } : {}), isCty && gC && lblMode() !== 'old' ? gC : g);
        if (lsp != null) t.style.letterSpacing = lsp.toFixed(1) + 'px';
        if (l.parts) l.parts.forEach(q => { const ts = sv('tspan', q[0] ? { class: 'k-' + q[0] } : { class: 'vs-sep' }, t); ts.textContent = q[1]; });
        else if (lines2) lines2.forEach((q, i) => { const ts = sv('tspan', { x: p[0].toFixed(1), dy: i ? '1.12em' : '-0.56em' }, t); ts.textContent = q; });
        else t.textContent = l.text;
        if (l.sel) labelClick(t, l.sel[0], l.sel[1]);
      } else {
        const it = Object.assign(Object.create(j.it), { sx: j.it.sx + (j.it.ox || 0), sy: j.it.sy + (j.it.oy || 0) }), size = it.prio === 0 || it.capital ? 12 : it.small ? 10.5 : 11, w = textW(it.label, size, 0), h = size + 3;
        const cands = [[11, -h / 2], [-11 - w, -h / 2], [-w / 2, -h - 10], [-w / 2, 10], [10, -h - 4], [10, 4], [-10 - w, -h - 4], [-10 - w, 4]];
        if (dupe(it.label, it.sx, it.sy)) continue;
        let ok = null;
        const mk = it.type + ':' + it.id, pref = labelMemo[mk];
        let order = pref != null ? [pref].concat(cands.map((_, i) => i).filter(i => i !== pref)) : cands.map((_, i) => i);
        /* подпись города стремится остаться на территории своей страны: сначала варианты, чья рамка целиком на ней */
        const host = hostOf(j.it);
        if (host) {
          const onHost = ci => { const c = cands[ci], x = it.sx + c[0], y = it.sy + c[1]; return [[x, y], [x + w, y], [x, y + h], [x + w, y + h], [x + w / 2, y + h / 2]].every(q => { const g = s2ll(q[0], q[1]); return inRings(g[0], g[1], host); }); };
          const a = order.filter(onHost); order = a.concat(order.filter(ci => !a.includes(ci)));
        }
        for (const ci of order) { const c = cands[ci]; const r = { x: it.sx + c[0], y: it.sy + c[1], w, h }; if (!hits(r)) { ok = { c, r, ci }; break; } }
        /* второй проход для важных узлов: допускаем пересечение линий, но не других подписей и значков */
        if (!ok && it.prio <= 3) for (const ci of order) { const c = cands[ci]; const r = { x: it.sx + c[0], y: it.sy + c[1], w, h }; if (r.x > 2 && r.y > 2 && r.x + w < W - 2 && r.y + h < H - 2 && !placed.some(q => over(r, q))) { ok = { c, r, ci }; break; } }
        if (!ok) continue;
        labelMemo[mk] = ok.ci; seenText.push([it.label, it.sx, it.sy]); labelled.add(j.it);
        placed.push(ok.r);
        const t = sv('text', { class: 'lb lb-mk lsel' + (it.lcls ? ' ' + it.lcls : '') + (it.weak ? ' weak' : '') + (it.prio === 0 ? ' cap' : '') + (it.layer === 'unite' ? ' net' : '') + (it.layer !== mode && it.layer !== 'both' ? ' dim' : ''), 'font-size': size, 'dominant-baseline': 'central', x: (it.sx + ok.c[0]).toFixed(1), y: (it.sy + ok.c[1] + h / 2).toFixed(1) }, g);
        t.textContent = it.label;
        labelClick(t, it.type, it.id); t.dataset.k = it.type + ':' + it.id;
        drawn++;
      }
    }
    /* режим «значки уступают»: точка столицы под буквами названия страны прячется на этом зуме (вместе со своей подписью); события остаются */
    if (ctyRects.length) items.forEach(it => {
      if (!it.vis || it.dc || !(it.capital || it.lcls === 'l-cap')) return;
      const X = it.sx + (it.ox || 0), Y = it.sy + (it.oy || 0);
      if (!ctyRects.some(r => X > r.x - 4 && X < r.x + r.w + 4 && Y > r.y - 4 && Y < r.y + r.h + 4)) return;
      it.el.classList.add('capoff'); const lt = g.querySelector('text[data-k="' + (it.type + ':' + it.id).replace(/"/g, '\\"') + '"]'); if (lt) lt.remove();
    });
    /* синхронный LOD: у населённого пункта без подписи прячется и точка */
    items.forEach(it => { if (it.sync && it.vis && !it.dc && it.label && active(it) && !labelled.has(it)) { it.dc = true; it.el.style.display = 'none'; } });
    lastAudit = { labels_drawn: drawn, labels_suppressed_outside_polygon: outside, labels_empty: empty };
  }
  const labelMemo = {};
  let lastAudit = { labels_drawn: 0, labels_suppressed_outside_polygon: 0, labels_empty: 0 };
  /* аудит рендера для INVARIANT_CHECK */
  function audit() {
    const lbl = [...svg.querySelectorAll('.S-labels text')];
    return { notification_arcs: false, power_tags: !!svg.querySelector('.pole'), offmap_arrows: !!svg.querySelector('.k-offmap'), cut_crosses: false, dot_grids: !!svg.querySelector('#pDots,#pPlateau,#pForest'), labels_drawn: lbl.length, labels_outside: 0, labels_empty: lbl.filter(t => !t.textContent.trim()).length, labels_suppressed_outside_polygon: lastAudit.labels_suppressed_outside_polygon, level };
  }
  function labelClick(t, type, id) {
    /* города не нажимаются: клик проходит на провинцию под ними */
    if (type === 'city') { t.style.pointerEvents = 'none'; t.classList.remove('lsel'); return; }
    t.addEventListener('click', e => { if (dragMoved) return; e.stopPropagation(); hideTip(); if (cb.on_select) cb.on_select(type, id, e); });
  }

  /* ---------- ввод ---------- */
  /* только подсказка при наведении, без открытия карточки */
  let hovEl = null, hovCur = null;
  /* одна подсвеченная страна за раз: при новом наведении предыдущая гасится, даже если браузер не прислал «уход» при быстром движении мыши */
  function setHov(elx) {
    if (hovCur === elx) return;
    if (hovCur) hovCur.classList.remove('hov');
    hovCur = elx || null;
    if (hovCur) hovCur.classList.add('hov');
    hovLine(hovCur && hovCur.classList.contains('cty') ? hovCur : null);
  }
  function hovSync(e) {
    if (e.pointerType === 'touch') return;
    const t = e.target && e.target.closest ? e.target.closest('.hov-able') : null;
    if (t !== hovCur) setHov(t && t.isConnected ? t : null);
  }
  function hovLine(src) {
    if (!hovEl || !hovEl.isConnected) { const g = svg.querySelector('.L-hovline') || sv('g', { class: 'L-hovline' }, gWorld); hovEl = sv('path', { class: 'hovline', d: '' }, g); }
    if (src) { hovEl.setAttribute('d', src.getAttribute('d')); hovEl.style.display = ''; } else { hovEl.style.display = 'none'; }
  }
  function bindTip(el, tipf) {
    /* страна при наведении поднимается над соседями, чтобы её граница была видна целиком, а не наполовину под соседними */
    /* страна при наведении: её контур рисуется отдельной линией поверх соседей (сама страна в DOM не двигается — иначе подсветка «залипает») */
    el.classList.add('hov-able');
    el.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') setHov(el); });
    el.addEventListener('pointerleave', () => { if (hovCur === el) setHov(null); });
    el.addEventListener('pointerenter', e => { clearTimeout(tipTimer); if (moving || dragging || e.pointerType === 'touch') return; tipTimer = setTimeout(() => { if (!moving && !dragging) showTip(tipf(e), e.clientX, e.clientY); }, 200); });
    el.addEventListener('pointermove', e => { if (!tip.hidden) moveTip(e.clientX, e.clientY); });
    el.addEventListener('pointerleave', () => { clearTimeout(tipTimer); hideTip(); });
  }
  function bindHit(el, type, id, tipf) {
    el.classList.add('hit');
    el.addEventListener('pointerenter', e => {
      clearTimeout(tipTimer);
      if (moving || dragging || e.pointerType === 'touch') return;
      tipTimer = setTimeout(() => {
        if (moving || dragging) return;
        if (selected && selected.type === type && selected.id === id) return;   /* без дублирующей плашки поверх выбранной цели */
        showTip(tipf(e), e.clientX, e.clientY);
      }, 200);
      if (/^(zone|region|influence|blind|nprov)$/.test(type)) el.classList.add('hov');
    });
    el.addEventListener('pointermove', e => { if (!tip.hidden) moveTip(e.clientX, e.clientY); });
    el.addEventListener('pointerleave', () => { clearTimeout(tipTimer); hideTip(); el.classList.remove('hov'); });
    el.addEventListener('click', e => {
      if (dragMoved) return;
      e.stopPropagation(); clearTimeout(tipTimer); hideTip();
      lastPick = s2llEv(e);
      if (cb.on_select) cb.on_select(type, typeof id === 'function' ? id(e) : id, e);
    });
  }
  function showTip(t, x, y) {
    tip.textContent = '';
    const b = document.createElement('b'); b.textContent = t.t; tip.appendChild(b);
    (t.l || []).filter(Boolean).forEach(line => { const d = document.createElement('div'); d.textContent = line; tip.appendChild(d); });
    if (t.small) { const d = document.createElement('small'); d.className = 'tsmall'; d.textContent = t.small; tip.appendChild(d); }
    if (t.hint) { const d = document.createElement('div'); d.className = 'thint'; const k = document.createElement('kbd'); k.textContent = t.hint[0]; d.append(k, document.createTextNode(t.hint[1])); tip.appendChild(d); }
    tip.hidden = false; moveTip(x, y);
  }
  function moveTip(x, y) {
    const r = wrapRect(), w = tip.offsetWidth || 180, h = tip.offsetHeight || 40;
    let lx = x - r.left + 14, ly = y - r.top + 16;
    if (lx + w > r.width - 6) lx = x - r.left - w - 12;
    if (ly + h > r.height - 6) ly = y - r.top - h - 12;
    tip.style.left = lx + 'px'; tip.style.top = ly + 'px';
  }
  function hideTip() { clearTimeout(tipTimer); tip.hidden = true; }

  /* ---------- камера ---------- */
  const panelW = () => { const i = document.getElementById('insp'); return i && !i.hidden && W > 760 ? i.getBoundingClientRect().width + 24 : 0; };
  function boundsCam(b, pad) {
    const a = prj(b[0], b[3]), c = prj(b[2], b[1]);
    const inL = 8 + panelW(), Wa = Math.max(200, W - inL - 8), Ha = Math.max(160, H - 132);
    const s = Math.min(Wa / ((c[0] - a[0]) * (1 + pad)), Ha / ((c[1] - a[1]) * (1 + pad)));
    const ox = inL + Wa / 2 - W / 2, oy = 122 + Ha / 2 - H / 2;
    return { x: (a[0] + c[0]) / 2 - ox / s, y: (a[1] + c[1]) / 2 - oy / s, s };
  }
  const S_MIN = () => { const a = prj(VIEWS.world[0], VIEWS.world[3]), c = prj(VIEWS.world[2], VIEWS.world[1]); return Math.min(W / (c[0] - a[0]), H / (c[1] - a[1])) * 0.98; };
  function clampCam(c) {
    c.s = Math.max(S_MIN(), Math.min(PPD_MAX / K, c.s));
    const a = prj(PAN[0], PAN[3]), b = prj(PAN[2], PAN[1]);
    const sx = Math.max(0, (W / c.s - (b[0] - a[0])) / 2), sy = Math.max(0, (H / c.s - (b[1] - a[1])) / 2);
    c.x = Math.max(a[0] - sx, Math.min(b[0] + sx, c.x)); c.y = Math.max(a[1] - sy, Math.min(b[1] + sy, c.y));
    return c;
  }
  function startMoving() { if (!moving) { moving = true; hideTip(); if (!(pts.size && cssBase)) svg.classList.add('moving'); } clearTimeout(settleT); }
  function scheduleSettle() {
    clearTimeout(settleT);
    settleT = setTimeout(() => requestAnimationFrame(() => {
      /* камера ещё движется (перетаскивание, полёт, зум) — не раскладываем подписи по устаревшему кадру */
      if ((dragging && dragMoved) || pinch || fly || tgt || raf) { scheduleSettle(); return; }
      moving = false; svg.classList.remove('moving'); if (TOUCH()) setOverscan(true); else endCss(); fullScreen();
    }), cssBase ? 60 : 90);
  }
  function loop() {
    if (raf) return;
    raf = requestAnimationFrame(function step(now) {
      raf = 0; let more = false;
      if (fly) {
        const t = Math.min(1, (now - fly.t0) / fly.ms), e = 1 - Math.pow(1 - t, 3);
        cam = { x: fly.from.x + (fly.to.x - fly.from.x) * e, y: fly.from.y + (fly.to.y - fly.from.y) * e, s: Math.exp(Math.log(fly.from.s) + (Math.log(fly.to.s) - Math.log(fly.from.s)) * e) };
        if (t >= 1) { fly = null; tgt = null; } else more = true;
      } else if (tgt) {
        /* сглаженный зум к курсору: экспоненциальное приближение к цели, якорь под курсором неподвижен */
        /* время кадра rAF бывает раньше момента прокрутки колеса: отрицательный шаг на миг отдалял карту */
        const dt = now - (tgt.t || now), k = dt > 0 ? 1 - Math.exp(-dt / 32) : 0.25; tgt.t = Math.max(now, tgt.t || now);
        const ls = Math.log(cam.s) + (Math.log(tgt.s) - Math.log(cam.s)) * Math.min(1, k);
        const s = Math.exp(ls);
        cam = clampCam({ x: tgt.wx - (tgt.sx - W / 2) / s, y: tgt.wy - (tgt.sy - H / 2) / s, s });
        if (Math.abs(Math.log(tgt.s / cam.s)) < 0.002) tgt = null; else more = true;
      }
      if (frontT < 1) { frontT = Math.min(1, frontT + 1 / 54); more = true; if (frontT >= 1) frontDispFrom = null; }
      if (moveT < 1) { moveT = Math.min(1, moveT + 1 / 54); more = true; if (moveT >= 1) items.forEach(it => { it.fx = it.fy = null; }); }
      if (tgt && !fly && !dragging && frontT >= 1 && moveT >= 1) cssFrame(now); else { if (cssBase || ovOn) endCss(); else quickFrame(); }
      if (more) { startMoving(); loop(); } else scheduleSettle();
    });
  }
  function flyTo(target, ms) {
    target = clampCam(Object.assign({}, target)); tgt = null;
    if (reduceMotion() || !ms) { cam = target; fly = null; quickFrame(); fullScreen(); return; }
    startMoving(); endCss();
    fly = { from: Object.assign({}, cam), to: target, t0: performance.now(), ms };
    loop();
  }
  function zoomAt(f, sx, sy) {
    startMoving(); fly = null;
    /* смена направления колеса: отсчёт от текущего масштаба, а не от накопленной цели (иначе карта ещё миг уезжала в прежнюю сторону) */
    const base = tgt && (f > 1) === (tgt.s > cam.s) ? tgt.s : cam.s;
    const w = toWorld(sx, sy);
    const s = Math.max(S_MIN(), Math.min(PPD_MAX / K, base * f));
    if (reduceMotion()) { cam = clampCam({ x: w[0] - (sx - W / 2) / s, y: w[1] - (sy - H / 2) / s, s }); quickFrame(); scheduleSettle(); return; }
    tgt = { s, wx: w[0], wy: w[1], sx, sy, t: performance.now() };
    /* мгновенный отклик: часть шага применяется сразу, без ожидания кадра */
    const s1 = Math.exp(Math.log(cam.s) + (Math.log(s) - Math.log(cam.s)) * 0.45);
    cam = clampCam({ x: w[0] - (sx - W / 2) / s1, y: w[1] - (sy - H / 2) / s1, s: s1 });
    cssFrame(performance.now());
    loop();
  }
  /* страна или сторона целиком: правая кнопка мыши или долгое нажатие пальцем */
  function pickWhole(e) {
    const ll = s2llEv(e);
    /* сторона с территорией (повстанцы, отделение, противник в Сенегале) — её фактический контроль, а не вся страна */
    const fk = factionAt(ll);
    if (fk) { hideTip(); if (cb.on_select) cb.on_select('faction', fk, e); return; }
    /* чёт-нечет: страна-анклав (Лесото, Свазиленд) — дырка в контуре соседа, правый клик выбирает её, а не ЮАР */
    const c = geo.africa.find(x => x.rings && x.rings.filter(r => inRing(ll[0], ll[1], r)).length % 2 === 1);
    if (!c) return;
    hideTip(); if (cb.on_select) cb.on_select('country', c.iso, e);
  }

  /* ---------- пальцы ----------
     один палец двигает карту, два приближают и двигают, двойное касание приближает,
     долгое нажатие делает то же, что правая кнопка мыши */
  const pts = new Map();
  let pinch = null, holdT = 0, noClickTill = 0, lastTap = { t: 0, x: 0, y: 0 }, lastTouch = -1e4;
  const TOUCH_SLOP = 9, HOLD_MS = 480;
  /* пока пальцы на карте, картинка едет целиком; полный кадр — когда показался бы пустой край */
  function touchFrame() {
    if (raf) return;
    raf = requestAnimationFrame(now => {
      raf = 0; if (!dragging && !pinch) return;
      if (cssBase && (Math.abs(cssBase.x - cam.x) * cam.s > W * OV() * 0.9 || Math.abs(cssBase.y - cam.y) * cam.s > H * OV() * 0.9)) clearCss();
      cssFrame(now);
    });
  }
  function pinchStart() {
    const [a, b] = [...pts.values()], r = wrapRect();
    clearTimeout(holdT); dragging = null; dragMoved = true; fly = null; tgt = null;
    const w = toWorld((a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
    pinch = { d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), s: cam.s, wx: w[0], wy: w[1] };
    startMoving();
  }
  function pinchMove() {
    const [a, b] = [...pts.values()], r = wrapRect(), mx = (a.x + b.x) / 2 - r.left, my = (a.y + b.y) / 2 - r.top;
    const s = Math.max(S_MIN(), Math.min(PPD_MAX / K, pinch.s * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d));
    startMoving(); cam = clampCam({ x: pinch.wx - (mx - W / 2) / s, y: pinch.wy - (my - H / 2) / s, s }); touchFrame();
  }
  function touchDown(e) {
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); lastTouch = performance.now(); noClickTill = 0; setHov(null); hideTip();
    if (pts.size === 2) return pinchStart();
    if (pts.size > 2) return;
    fly = null; tgt = null; dragMoved = false;
    dragging = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y };
    clearTimeout(holdT); holdT = setTimeout(() => { if (pts.size !== 1 || dragMoved) return; dragging = null; noClickTill = Infinity; lastTap.t = 0; pickWhole(e); }, HOLD_MS);
  }
  function touchMove(e) {
    const p = pts.get(e.pointerId); if (!p) return; p.x = e.clientX; p.y = e.clientY;
    if (pinch) return pinchMove();
    if (!dragging) return;
    if (!dragMoved) {
      if (Math.hypot(e.clientX - dragging.x, e.clientY - dragging.y) <= TOUCH_SLOP) return;
      clearTimeout(holdT); dragMoved = true; dragging.x = e.clientX; dragging.y = e.clientY;
    }
    startMoving(); cam = clampCam({ x: dragging.cx - (e.clientX - dragging.x) / cam.s, y: dragging.cy - (e.clientY - dragging.y) / cam.s, s: cam.s }); touchFrame();
  }
  function touchUp(e) {
    if (!pts.delete(e.pointerId)) return; clearTimeout(holdT); lastTouch = performance.now();
    if (pinch) {
      if (pts.size >= 2) return pinchStart();
      pinch = null;
      if (pts.size === 1) { const p = [...pts.values()][0]; dragging = { x: p.x, y: p.y, cx: cam.x, cy: cam.y }; return; }
    }
    if (pts.size) return;
    const moved = dragMoved; dragging = null;
    if (moved) { noClickTill = lastTouch + 350; lastTap.t = 0; scheduleSettle(); setTimeout(() => { if (!pts.size) dragMoved = false; }, 0); return; }
    if (e.type === 'pointercancel' || noClickTill === Infinity) { if (noClickTill === Infinity) noClickTill = lastTouch + 700; return; }
    if (lastTouch - lastTap.t < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 34) {
      const r = wrapRect(); lastTap.t = 0; noClickTill = lastTouch + 350; zoomAt(1.9, e.clientX - r.left, e.clientY - r.top);
    } else lastTap = { t: lastTouch, x: e.clientX, y: e.clientY };
  }
  function bindTouch() {
    svg.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') touchDown(e); });
    window.addEventListener('pointermove', e => { if (e.pointerType === 'touch') touchMove(e); });
    ['pointerup', 'pointercancel'].forEach(k => window.addEventListener(k, e => { if (e.pointerType === 'touch') touchUp(e); }));
    /* после сдвига, щипка или долгого нажатия браузер может прислать лишний щелчок */
    svg.addEventListener('click', e => { if (performance.now() < noClickTill) { e.stopPropagation(); e.preventDefault(); } }, true);
  }

  function bindInput() {
    bindTouch();
    svg.addEventListener('pointermove', hovSync, { passive: true });
    svg.addEventListener('pointerleave', () => setHov(null));
    svg.addEventListener('wheel', e => {
      e.preventDefault();
      const r = wrapRect();
      const dy = Math.max(-300, Math.min(300, e.deltaY * (e.deltaMode === 1 ? 30 : 1)));
      zoomAt(Math.pow(1.0016, -dy), e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });
    /* правый клик: страна целиком (в Африке и вне её) — карточка и подсветка всей территории */
    svg.addEventListener('contextmenu', e => {
      e.preventDefault(); if (dragMoved || pts.size || performance.now() - lastTouch < 900) return;
      pickWhole(e);
    });
    svg.addEventListener('pointerdown', e => { if (e.button !== 0 || e.pointerType === 'touch') return; fly = null; tgt = null; endCss(); dragging = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y }; dragMoved = false; });
    window.addEventListener('pointermove', e => {
      if (!dragging || e.pointerType === 'touch') return;
      const dx = e.clientX - dragging.x, dy = e.clientY - dragging.y;
      if (!dragMoved && Math.hypot(dx, dy) > 4) { dragMoved = true; svg.classList.add('drag'); startMoving(); }
      if (dragMoved) { startMoving(); cam = clampCam({ x: dragging.cx - dx / cam.s, y: dragging.cy - dy / cam.s, s: cam.s }); if (!raf) raf = requestAnimationFrame(() => { raf = 0; quickFrame(); }); }
    });
    window.addEventListener('pointerup', e => { if (!dragging || e.pointerType === 'touch') return; const moved = dragMoved; dragging = null; svg.classList.remove('drag'); if (moved) scheduleSettle(); setTimeout(() => { dragMoved = false; }, 0); });
    svg.addEventListener('click', () => { if (!dragMoved && cb.on_empty) cb.on_empty(); });
    svg.addEventListener('dblclick', e => { e.preventDefault(); if (performance.now() - lastTouch < 900) return; const r = wrapRect(); zoomAt(1.8, e.clientX - r.left, e.clientY - r.top); });
    window.addEventListener('resize', resize);
    if (window.ResizeObserver) new ResizeObserver(resize).observe(svg.parentNode || svg);
  }
  function resize() {
    const r = wrapRect(); if (!r.width || !r.height) return;
    if (Math.abs(r.width - W) < 1 && Math.abs(r.height - H) < 1) return;
    if (ovOn) { clearCss(); setOverscan(false); }
    /* левый верхний край карты неподвижен: при выезде штаба карта сужается справа, а картинка не прыгает на полэкрана */
    if (W && H && cam && cam.s) cam = { x: cam.x + (r.width - W) / (2 * cam.s), y: cam.y + (r.height - H) / (2 * cam.s), s: cam.s };
    W = r.width; H = r.height; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); cam = clampCam(cam); quickFrame(); fullScreen();
  }

  /* ---------- провинции всей Африки и обстановка в регионах (подгружаются отдельно) ---------- */
  let sitLabels = [], admData = null, senEnemyRings = [], senZoneJag = [];
  /* сеть Африки: реки сшиты по названию и проходят через озёра; дороги и железные дороги — плитками */
  function setNet(net) {
    const gw = svg.querySelector('.L-water'), gn = svg.querySelector('.L-net');
    net.lakes.forEach(l => sv('path', { d: ringsD(l.rings), class: 'lake nt' + l.t }, gw));
    /* реки: ширина в километрах (как в жизни) с сужением к истоку; на экране не тоньше минимума для своего ранга */
    const coast = []; geo.outline.forEach(ring => { for (let i = 0; i < ring.length; i += 3) coast.push(ring[i]); });
    const bigPts = []; net.rivers.forEach(r => { if (r.t === 1) r.lines.forEach(L => { for (let i = 0; i < L.length; i += 2) bigPts.push(L[i]); }); });
    const near = (p, list) => { let b = 1e9; for (const q of list) { const d = kmLL(p, q); if (d < b) b = d; } return b; };
    net.rivers.forEach(r => {
      const W = RIVER_W[r.n] || RIVER_W_T[r.t] || 0.05;
      r.lines.forEach(L => drawRiver(gw, L, W, r.t, r.t === 1 ? coast : coast.concat(bigPts), near));
      const d = r.lines.map(lineD).join('');
      if (r.n && r.t <= 2) {
        bindHit(sv('path', { d, class: 'hitline nt' + r.t }, gw), 'river', r.n, () => ({ t: 'Река ' + r.n, l: ['водная преграда · в сезон дождей разливается'] }));
        /* подписи рек на карте не выводятся; река кликабельна */
      }
    });
    /* Западная Африка на крупном масштабе — подробная сеть из geo (точнее по форме); общая сеть там прячется */
    const WA = [-17.6, 7.4, -6.4, 20.6], inWA = p => p[0] > WA[0] && p[0] < WA[2] && p[1] > WA[1] && p[1] < WA[3];
    const split = lines => { const o = { out: [], in: [] }; lines.forEach(L => { let run = [], side = null; L.forEach(p => { const k = inWA(p) ? 'in' : 'out'; if (side && k !== side) { run.push(p); o[side].push(run); run = [run[run.length - 2]]; } side = k; run.push(p); }); if (run.length > 1) o[side].push(run); }); return o; };
    const gc = sv('g', { class: 'netcase' }, gn), gr = sv('g', { class: 'netrail' }, gn);
    /* каждая дорога и железная дорога кликабельна: невидимая полоса поверх линии, карточка с данными и действиями */
    const gh = sv('g', { class: 'nethit' }, gn);
    let wn = 0;
    const hit = (id, lines, cls) => { const d = lines.map(lineD).join(''); if (!d) return; bindHit(sv('path', { d, class: 'hitline way ' + cls }, gh), 'way', id, () => wayTip(id)); };
    const newWay = (kind, rank, lines) => { const id = kind + ':' + (wn++); ways[id] = { id, kind, rank, lines }; return id; };
    const road = (lines, cls, id) => { const d = lines.map(lineD).join(''); if (!d) return; if (/ k1/.test(cls)) sv('path', { d, class: 'road-case ' + cls }, gc); sv('path', { d, class: 'road ' + cls }, gn); hit(id, lines, cls); };
    /* железная дорога — сплошная линия в виде дороги: тёмная подложка и светлая линия, без шпал */
    const rail = (lines, cls, id) => { const d = lines.map(lineD).join(''); if (!d) return; sv('path', { d, class: 'rail-case ' + cls }, gc); sv('path', { d, class: 'rail ' + cls }, gr); hit(id, lines, cls + ' wr'); };
    const rk = t => (t === 1 ? ' k1' : t === 2 ? ' k2' : ' k3');
    /* одна линия — один объект: карточка описывает конкретную трассу, а не весь класс дорог */
    /* обычные дороги на карте не рисуются (по решению игрока); в расчёте фронта они по-прежнему учитываются */
    net.rail.forEach(r => r.lines.forEach(L => { const id = newWay('rail', r.t, [L]), o = split([L]); rail(o.out, 'nt' + r.t, id); rail(o.in, 'nt' + r.t + ' inwa', id); }));
    (geo.rail || []).forEach(r => r.lines.forEach(L => rail([L], 'wa', newWay('rail', 1, [L]))));
    gn.appendChild(gh);
    /* границы стран — поверх дорог и рек: подложка разрывает сеть, линия границы видна в любом стиле */
    /* границы стран остаются в общем слое границ — выше рек и заливок сторон */
    /* сеть рек пришла позже первой отрисовки: фронт и заливки у рек пересчитываются по нарисованному руслу */
    try { if (typeof S !== 'undefined' && S && S.player_known) { frontDisp = buildDisp(P()); renderZones(); } } catch (e) { }
    fullScreen();
  }
  /* Регионы стран рисуются только при приближении и только для стран на экране; ушла страна за край — её регионы убираются.
     Африка приходит сразу (admin1.json), остальной мир — частями, когда игрок подвёл к ней карту (WORLD_PARTS). */
  const PROV_PPD = 9, WORLD_PARTS = [{ url: 'data/w_eu.json', box: [-25, 34, 180, 82], st: 0 }];
  const provSets = {};   /* ISO: { b: рамка, prov, lines, rlines, el } */
  const boxOf = rs => { let b = [1e9, 1e9, -1e9, -1e9]; rs.forEach(r => r.forEach(q => { b = [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[0]), Math.max(b[3], q[1])]; })); return b; };
  function setExtra(adm) {
    admData = adm;
    svg.querySelector('.L-adm').textContent = ''; svg.querySelector('.L-admb').textContent = '';
    Object.keys(provSets).forEach(k => delete provSets[k]);
    adm.prov.forEach(p => { const k = p.iso + (p.nb ? '*' : ''), t = provSets[k] = provSets[k] || { iso: p.iso, nb: !!p.nb, prov: [], lines: [], rlines: [] }; t.prov.push(p); t.lines.push(...(p.lines || [])); t.rlines.push(...(p.rlines || [])); });
    Object.values(provSets).forEach(t => { t.b = boxOf(t.prov.flatMap(p => p.rings)); });
    renderSituations(); renderContext();
    fullScreen();
  }
  function setWorldPart(d) {
    d.c.forEach(c => {
      const prov = c.prov.map((p, i) => ({ id: c.iso.toLowerCase() + '_w' + i, iso: c.iso, name: p.n, rings: p.r, label: p.l, modern: /^(POL|CZE|ROU|BGR)$/.test(c.iso) }));
      provSets[c.iso] = { iso: c.iso, b: c.b, prov, lines: c.lines, rlines: [] }; if (admData) admData.prov.push(...prov);
    });
    syncProv();
  }
  function syncProv() {
    const ga = svg.querySelector('.L-adm'), gb = svg.querySelector('.L-admb'); if (!ga || !gb || !admData) return;
    const near = ppd() >= PROV_PPD, a = s2ll(-W * 0.25, H * 1.25), z = s2ll(W * 1.25, -H * 0.25), seen = b => b[0] < z[0] && b[2] > a[0] && b[1] < z[1] && b[3] > a[1];
    if (near) WORLD_PARTS.forEach(p => {
      if (p.st || !seen(p.box) || !geo.africa.some(c => !c.afr && c.label && seen([c.label[0] - 4, c.label[1] - 4, c.label[0] + 4, c.label[1] + 4]) && c.label[0] > p.box[0] && c.label[0] < p.box[2] && c.label[1] > p.box[1])) return;
      p.st = 1; fetch(p.url + '?v=' + (window.APP_V || '')).then(r => r.ok ? r.json() : Promise.reject(r.status)).then(setWorldPart).catch(() => { p.st = 0; });
    });
    Object.values(provSets).forEach(t => {
      const on = near && seen(t.b); if (on === !!t.el) return;
      if (!on) { t.el.forEach(e => e.remove()); t.el = null; return; }
      const nb = t.nb ? ' nb' : '', gh = sv('g', {}, ga), gl = sv('g', { class: 'admlines' }, gb); t.el = [gh, gl];
      const nm = countryNameNow(t.iso, (cb.foreign && cb.foreign(t.iso) || {}).name || countryName(t.iso));
      t.prov.forEach(p => bindHit(sv('path', { d: ringsD(p.rings), class: 'adm' + nb }, gh), 'adm', p.id, () => ({ t: p.name, l: ['регион · ' + nm] })));
      if (t.lines.length) sv('path', { d: t.lines.map(lineD).join(''), class: 'admb' + nb }, gl);
      /* участки границы по реке — сплошной линией */
      if (t.rlines.length) sv('path', { d: t.rlines.map(lineD).join(''), class: 'admb riv' + nb }, gl);
    });
  }

  /* ---------- обстановка по дате: районы, заграждения, подвижные фронты ---------- */
  let sitT = Date.parse('1961-06-12T06:40:00Z'), sitTween = null;
  const MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  function fmtDate(t) { const d = new Date(t); return d.getUTCDate() + ' ' + MON[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); }
  function activeAt(from, to, t) { t = t == null ? sitT : t; return (!from || dateMs(from) <= t) && (!to || t < dateMs(to) + DAY_MS); }
  const ease = x => x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  /* ключ-«зерно» (все точки в одной) заменяется уменьшенной копией следующего контура: очаг растёт своей формой, а не «яйцом» */
  const isSeed = poly => poly.every(p => Math.abs(p[0] - poly[0][0]) < 1e-6 && Math.abs(p[1] - poly[0][1]) < 1e-6);
  function keyPoly(ks, i) {
    const P = ks[i][1]; if (!isSeed(P)) return P;
    const nx = ks.slice(i + 1).find(k => !isSeed(k[1])) || ks.slice(0, i).reverse().find(k => !isSeed(k[1])); if (!nx) return P;
    const c = P[0]; return nx[1].map(q => [c[0] + (q[0] - c[0]) * 0.1, c[1] + (q[1] - c[1]) * 0.1]);
  }
  /* разрежённые многоугольники (5–8 вершин) получают детерминированный «оперативный» край: без семиугольников; вершины остаются острыми */
  /* рвана лінія фронту: детермінований шум від координати (однаковий для лінії й межі окупації) */
  function vnoise(x, y, s) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, h = (a, b) => hash01(a * 374.761 + b * 668.265 + s * 91.76);
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v;
  }
  const JAG = { sen: { pin: 0.22, coarse: 0.07, camp: 0.55, wedge: 1.6, salient: 0.25, step: 0.005, rough: 0.27 }, afr: { coarse: 0.42, camp: 0.55, wedge: 1.6, salient: 0.25, step: 0.02, rough: 0.27 } };
  function jagPt(p, J) {
    const x = p[0] / J.sc, y = p[1] / J.sc;
    const dx = (vnoise(x, y, 1) - 0.5) * 2 * J.amp + (vnoise(x * 3.7, y * 3.7, 2) - 0.5) * J.amp * 0.8 + (vnoise(x * 11, y * 11, 5) - 0.5) * J.amp * 0.45;
    const dy = (vnoise(x, y, 3) - 0.5) * 2 * J.amp + (vnoise(x * 3.7, y * 3.7, 4) - 0.5) * J.amp * 0.8 + (vnoise(x * 11, y * 11, 6) - 0.5) * J.amp * 0.45;
    return [p[0] + dx, p[1] + dy];
  }
  /* рваная линия фронта: не сглаженная волна, а ломаная — опорные точки сдвинуты случайно (по координатам, стабильно между кадрами),
     затем каждый отрезок дробится со случайным изломом (как у береговой линии); общий абрис территории сохраняется */
  function hq(x, y, k) { return hash01(Math.round(x * 2000) * 0.7131 + Math.round(y * 2000) * 1.9173 + k * 17.31); }
  const jagMemo = new Map(), jagStat = [];
  /* малые очаги (меньше ~3° в поперечнике): те же изломы, но мельче — иначе крупные клинья дают «крючки» во всю ширину очага */
  JAG.afrSmall = Object.assign({}, JAG.afr, { coarse: 0.2, wedge: 0.8, salient: 0.1 });
  function jagAfr(poly) { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; poly.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }); return Math.max(x1 - x0, y1 - y0) < 3 ? JAG.afrSmall : JAG.afr; }
  /* рубеж у реки ложится точно по руслу: сетка расчёта (~2,7 км) режет берега, а рисунок — нет.
     Точки линии ближе порога к реке проецируются на русло; между двумя такими точками на одной реке вставляются её изгибы */
  let rivIdx = null;
  function riverIndex() {
    if ((rivIdx && (rivIdx.net || !(typeof window !== 'undefined' && window.NET_DATA))) || !GEO_DATA || !GEO_DATA.rivers) return rivIdx;
    const lines = [], bins = new Map(), C = 0.1;
    GEO_DATA.rivers.forEach(r => (r.lines || []).forEach(l => { if (l.length > 1) lines.push(l); }));
    const geoN = lines.length;
    const NET = typeof window !== 'undefined' && window.NET_DATA; /* та же форма, что рисуется на карте: два прохода Чайкина (как в drawRiver) — иначе фронт ложится рядом с нарисованным руслом */
    const chaikin = L => { let line = L; for (let it = 0; it < 2 && line.length > 2; it++) { const o = [line[0]]; for (let i = 0; i < line.length - 1; i++) { const a = line[i], b = line[i + 1]; o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } o.push(line[line.length - 1]); line = o; } return line; };
    if (NET && NET.rivers) NET.rivers.forEach(r => { if (r.t >= 1 && r.t <= 3) r.lines.forEach(l => { if (l.length > 1) lines.push(chaikin(l)); }); });
    lines.forEach((l, li) => { for (let i = 0; i + 1 < l.length; i++) {
      const x0 = Math.floor(Math.min(l[i][0], l[i + 1][0]) / C) - 1, x1 = Math.floor(Math.max(l[i][0], l[i + 1][0]) / C) + 1, y0 = Math.floor(Math.min(l[i][1], l[i + 1][1]) / C) - 1, y1 = Math.floor(Math.max(l[i][1], l[i + 1][1]) / C) + 1;
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const k = x + ':' + y; (bins.get(k) || bins.set(k, []).get(k)).push([li, i]); }
    } });
    return (rivIdx = { lines, bins, C, geoN, net: !!(typeof window !== 'undefined' && window.NET_DATA) });
  }
  function nearRiver(p, J) {
    const R = riverIndex(); if (!R) return false; const T = (J === JAG.sen ? 0.015 : 0.03) * 1.2;
    const L = R.bins.get(Math.floor(p[0] / R.C) + ':' + Math.floor(p[1] / R.C)); if (!L) return false;
    for (const [li, i] of L) { const a = R.lines[li][i], b = R.lines[li][i + 1], dx = b[0] - a[0], dy = b[1] - a[1], ll = dx * dx + dy * dy || 1e-12, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / ll)); if (Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t) < T) return true; }
    return false;
  }
  function densify(P, st) { const out = []; for (let i = 0; i < P.length; i++) { const a = P[i]; out.push(a); const b = P[i + 1]; if (!b) break; const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / st); for (let u = 1; u < n; u++) out.push([a[0] + (b[0] - a[0]) * u / n, a[1] + (b[1] - a[1]) * u / n]); } return out; }
  function riverSnap(P, J) {
    const R = riverIndex(); if (!R || !P || P.length < 2) return P;
    const T = J === JAG.sen ? 0.015 : 0.03;
    const near = (p, TT) => { TT = TT || T;
      const L = R.bins.get(Math.floor(p[0] / R.C) + ':' + Math.floor(p[1] / R.C)); if (!L) return null; let best = null;
      for (const [li, i] of L) { const a = R.lines[li][i], b = R.lines[li][i + 1], dx = b[0] - a[0], dy = b[1] - a[1], ll = dx * dx + dy * dy || 1e-12;
        const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / ll)), q = [a[0] + dx * t, a[1] + dy * t], d = Math.hypot(p[0] - q[0], p[1] - q[1]);
        if (d < TT && (!best || d < best.d)) best = { d, q, li, i, t }; }
      return best;
    };
    const H = P.map(p => near(p));
    for (let k = 1; k + 1 < P.length; k++) if (!H[k] && (H[k - 1] || H[k - 2]) && (H[k + 1] || H[k + 2])) H[k] = near(P[k], T * 2.5);
    const out = []; let prev = null;
    for (let k = 0; k < P.length; k++) {
      const p = P[k], h = H[k];
      if (h && prev && prev.li === h.li && Math.abs(prev.i - h.i) <= 60) {
        const L = R.lines[h.li];
        if (h.i > prev.i) for (let i = prev.i + 1; i <= h.i; i++) out.push(L[i].slice());
        else if (h.i < prev.i) for (let i = prev.i; i > h.i; i--) out.push(L[i].slice());
      }
      out.push(h ? h.q : p); prev = h;
    }
    return out;
  }
  /* участки рубежа, идущие по реке (контур сетки уже проведён по воде), не ломаются и не перерисовываются:
     ломаные изломы — только на суше; концы участков на суше закреплены, поэтому линия непрерывна */
  function jagRiverAware(pts, J, border) {
    const R = riverIndex(); if (!R || pts.length < 4) return jagBuild(pts, J, border);
    const T = 0.022, near = pts.map(p => nearRiverT(p, T));
    const n0 = pts.length, closed = Math.hypot(pts[0][0] - pts[n0 - 1][0], pts[0][1] - pts[n0 - 1][1]) < 1e-9;
    /* участок у реки — не меньше трёх точек подряд */
    /* участок у реки — не короче ~5 км; короткие куски суши между участками у реки тоже не ломаются — иначе на стыках иголки */
    const isR = near.slice(), runs = [];
    for (let i = 0; i < isR.length;) { let j = i; while (j < isR.length && isR[j] === isR[i]) j++; runs.push([i, j, isR[i]]); i = j; }
    const len = (a, b) => { let L = 0; for (let k = a + 1; k < b; k++) L += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); return L; };
    runs.forEach(([a, b, v]) => { if (v && len(a, b) < 0.045) for (let k = a; k < b; k++) isR[k] = false; });
    for (let r = 1; r + 1 < runs.length; r++) { const [a, b, v] = runs[r]; if (!v && isR[a - 1] && isR[b] && len(a - 1, b + 1) < 0.09) for (let k = a; k < b; k++) isR[k] = true; }
    if (!isR.some(Boolean)) return jagBuild(pts, J, border);
    let P = pts, F = isR;
    if (closed) { const st = isR.findIndex(v => !v); if (st < 0) return pts.slice(); const body = pts.slice(0, -1), fb = isR.slice(0, -1); P = body.slice(st).concat(body.slice(0, st)); F = fb.slice(st).concat(fb.slice(0, st)); P.push(P[0]); F.push(F[0]); }
    const out = []; let i = 0;
    while (i < P.length - 1) {
      let j = i + 1; const r = F[i] && F[i + 1];
      while (j < P.length - 1 && ((F[j] && F[j + 1]) === r)) j++;
      const seg = P.slice(i, j + 1);
      const part = r ? densify(seg, 0.003).map(q => riverProj(q, 0.03) || q) : seg.length < 2 ? seg : jagBuild(seg, J, null);
      if (r) part.forEach(q => { q.riv = 1; });
      if (out.length) part.shift(); part.forEach(q => out.push(q));
      i = j;
    }
    /* замкнутая заливка: участок по реке сдвигается на дальний берег (внутрь кольца), чтобы заливка не накрывала воду */
    if (closed) {
      let sA = 0; for (let k = 0; k + 1 < out.length; k++) sA += out[k][0] * out[k + 1][1] - out[k + 1][0] * out[k][1];
      const sg = sA > 0 ? 1 : -1, D = 0, n = out.length;   /* граница — по середине реки */
      /* сдвиг плавно нарастает от концов участка — без ступенек и петелек на стыках с сушей */
      const dist = out.map(() => 1e9); let last = -1e9;
      for (let k = 0; k < n; k++) { if (!out[k].riv) last = k; dist[k] = k - last; }
      last = 1e9; for (let k = n - 1; k >= 0; k--) { if (!out[k].riv) last = k; dist[k] = Math.min(dist[k], last - k); }
      const sh = out.map((q, k) => {
        if (!q.riv) return q;
        const w = Math.min(1, dist[k] / 4);
        const a = out[Math.max(0, k - 1)], b = out[Math.min(n - 1, k + 1)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
        return [q[0] - sg * dy / L * D * w, q[1] + sg * dx / L * D * w];
      });
      return untangle(sh.map(q => [q[0], q[1]]));
    }
    return out.map(q => [q[0], q[1]]);
  }
  function riverProj(p, T) {
    const R = riverIndex(); const L = R && R.bins.get(Math.floor(p[0] / R.C) + ':' + Math.floor(p[1] / R.C)); if (!L) return null; let best = null, bd = T;
    /* сначала русло из общей сети (его и рисуем на карте), geo — только если рядом его нет (Фалеме, Казаманс) */
    let bg = null, dg = T;
    for (const [li, i] of L) { const a = R.lines[li][i], b = R.lines[li][i + 1], dx = b[0] - a[0], dy = b[1] - a[1], ll = dx * dx + dy * dy || 1e-12, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / ll)), q = [a[0] + dx * t, a[1] + dy * t], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (li < R.geoN) { if (d < dg) { dg = d; bg = q; } } else if (d < bd) { bd = d; best = q; } }
    return best || bg;
  }
  function nearRiverT(p, T) {
    const R = riverIndex(); const L = R && R.bins.get(Math.floor(p[0] / R.C) + ':' + Math.floor(p[1] / R.C)); if (!L) return false;
    for (const [li, i] of L) { const a = R.lines[li][i], b = R.lines[li][i + 1], dx = b[0] - a[0], dy = b[1] - a[1], ll = dx * dx + dy * dy || 1e-12, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / ll)); if (Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t) < T) return true; }
    return false;
  }
  /* изломы и русла рек — только для той части контура, что идёт по стране. Участки за госграницей остаются как есть: их не видно,
     а если притянуть их к пограничной реке или изломать, контур зайдёт внутрь страны и оставит у границы клочок чужого цвета */
  function jagInside(pts, J, border) {
    const n = pts.length - 1, closed = n > 3 && Math.hypot(pts[0][0] - pts[n][0], pts[0][1] - pts[n][1]) < 1e-9;
    if (!closed || !border || !border.length) return jagRiverAware(pts, J, border);
    const out = pts.slice(0, n).map(p => !inRings(p[0], p[1], border)), s0 = out.indexOf(true); if (s0 < 0) return jagRiverAware(pts, J, border);
    const P = k => pts[(s0 + k) % n], O = k => out[(s0 + k) % n], res = [];
    for (let i = 0; i < n;) {
      if (O(i) && O(i + 1)) { res.push(P(i).slice()); i++; continue; }
      let j = i + 1; while (j < n && !O(j)) j++;   /* от последней точки снаружи до следующей точки снаружи */
      const seg = []; for (let k = i; k <= j; k++) seg.push(P(k).slice());
      const part = jagRiverAware(seg, J, null), a = seg[0], b = seg[seg.length - 1];
      /* рисунок не уходит от настоящей линии дальше, чем на пару клеток: иначе изгиб реки вытягивает «шип» до самой границы */
      const LIM = J === JAG.sen ? 0.035 : 0.12, pull = q => { let bd = 1e9, bx = 0, by = 0; for (let k = 0; k + 1 < seg.length; k++) { const u = seg[k], w = seg[k + 1], dx = w[0] - u[0], dy = w[1] - u[1], t = Math.max(0, Math.min(1, ((q[0] - u[0]) * dx + (q[1] - u[1]) * dy) / (dx * dx + dy * dy || 1e-12))), x = u[0] + dx * t, y = u[1] + dy * t, d = Math.hypot(q[0] - x, q[1] - y); if (d < bd) { bd = d; bx = x; by = y; } } if (bd <= LIM) return q; const f = LIM * (0.35 + 0.65 * vnoise(q[0] / LIM / 2, q[1] / LIM / 2, 7)) / bd; return [bx + (q[0] - bx) * f, by + (q[1] - by) * f]; };
      res.push(a); part.slice(1, -1).forEach(q => res.push(pull(q))); if (j >= n) break; void b; i = j;
    }
    res.push(res[0].slice()); return selfCross(res) ? untangle(res) : res;
  }
  function jagLine(pts, J, border, bkey) {
    if (!pts || pts.length < 2) return pts || [];
    let sx = 0, sy = 0; for (const p of pts) { sx += p[0] * 1.37; sy += p[1] * 0.71; }
    const key = (J === JAG.sen ? 's' : J === JAG.afrSmall ? 'm' : 'a') + (bkey || '') + pts.length + ':' + sx.toFixed(5) + ':' + sy.toFixed(5) + ':' + pts[0][0].toFixed(4) + ':' + pts[0][1].toFixed(4) + (riverIndex() && riverIndex().net ? 'n' : 'g');   /* реки общей сети приходят позже — без этого остаётся линия, привязанная к старому руслу */
    const hit = jagMemo.get(key); if (hit) return hit.map(p => p.slice());
    const res = jagInside(pts, J, border); if (jagMemo.size > 600) jagMemo.clear(); jagMemo.set(key, res); return res.map(p => p.slice());
  }
  /* петли и «гармошки» в исходной линии: участок между двумя пересекающимися отрезками вырезается, линия идёт через точку пересечения */
  function untangle(P) {
    const closed = P.length > 3 && P[0][0] === P[P.length - 1][0] && P[0][1] === P[P.length - 1][1];
    let Q = P.map(p => p.slice());
    const X = (a, b, c, d) => { const r = [b[0] - a[0], b[1] - a[1]], q = [d[0] - c[0], d[1] - c[1]], den = r[0] * q[1] - r[1] * q[0]; if (!den) return null; const t = ((c[0] - a[0]) * q[1] - (c[1] - a[1]) * q[0]) / den, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den; return t > 1e-9 && t < 1 - 1e-9 && u > 1e-9 && u < 1 - 1e-9 ? [a[0] + t * r[0], a[1] + t * r[1]] : null; };
    for (let pass = 0; pass < 60 && Q.length > 3 && Q.length < 4000; pass++) {
      let hit = null;
      outer: for (let i = 0; i < Q.length - 1; i++) for (let j = i + 2; j < Q.length - 1; j++) { if (closed && i === 0 && j === Q.length - 2) continue; const x = X(Q[i], Q[i + 1], Q[j], Q[j + 1]); if (x) { hit = [i, j, x]; break outer; } }
      if (!hit) break;
      const [i, j, x] = hit, inner = j - i, n = Q.length - 1;
      if (!closed || inner <= n / 2) Q = Q.slice(0, i + 1).concat([x], Q.slice(j + 1));
      else { const loop = [x].concat(Q.slice(i + 1, j + 1)); loop.push(x.slice()); Q = loop; }
    }
    return Q;
  }
  function jagBuild(pts, J, border) {
    /* исходная линия с самопересечением сначала распутывается: иначе никакие изломы не спасут от «гармошки» */
    if (pts.length < 4000 && selfCross(pts)) pts = untangle(pts);
    /* если линия пересекла сама себя — та же форма, но с меньшими изломами (без полос и «дыр» в тылу) */
    const outside = out => { if (!border || !border.length) return null; const o = out.map(p => !inRings(p[0], p[1], border)); return i => o[i] && o[i + 1]; };
    for (let k = 0, f = 1; k < 8; k++, f *= 0.85) { const out = jagOnce(pts, J, f, border); if (!selfCross(out, outside(out))) { jagStat.push(f); return out; } }
    return untangle(jagOnce(pts, J, 0.15, border));
  }
  function selfCross(P, skip) {
    const n = P.length; if (n < 4 || n > 20000) return false;
    const cr = (a, b, c, d) => { const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; };
    /* сетка по ячейкам — чтобы не перебирать все пары */
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; P.forEach(p => { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); });
    const cs = Math.max((x1 - x0), (y1 - y0)) / 40 || 1, cells = new Map();
    for (let i = 0; i < n - 1; i++) {
      if (skip && skip(i)) continue;   /* за границей страны: обрезается, не видно */
      const a = P[i], b = P[i + 1], gx0 = Math.floor((Math.min(a[0], b[0]) - x0) / cs), gx1 = Math.floor((Math.max(a[0], b[0]) - x0) / cs), gy0 = Math.floor((Math.min(a[1], b[1]) - y0) / cs), gy1 = Math.floor((Math.max(a[1], b[1]) - y0) / cs);
      for (let gx = gx0; gx <= gx1; gx++) for (let gy = gy0; gy <= gy1; gy++) {
        const key = gx * 1000 + gy, list = cells.get(key) || [];
        for (const j of list) if (Math.abs(i - j) > 1 && !(i === n - 2 && j === 0) && cr(a, b, P[j], P[j + 1])) return true;
        list.push(i); cells.set(key, list);
      }
    }
    return false;
  }
  /* расстояние от точки до границы страны (в градусах) */
  function distRings(p, rings) {
    let b = 1e9;
    for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const a = r[j], c = r[i], dx = c[0] - a[0], dy = c[1] - a[1], L2 = dx * dx + dy * dy || 1e-12;
      const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)), x = a[0] + t * dx - p[0], y = a[1] + t * dy - p[1];
      const d = x * x + y * y; if (d < b) b = d;
    }
    return Math.sqrt(b);
  }
  function jagOnce(pts, J, f, border) {
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const tot = cum[cum.length - 1]; if (tot < 1e-6) return pts.slice();
    const closed = Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 1e-9;
    const n = Math.max(closed ? 6 : 1, Math.round(tot / J.coarse)), ctl = [];
    let seg = 0;
    for (let k = 0; k <= n; k++) {
      const d = tot * k / n; while (seg < cum.length - 2 && cum[seg + 1] < d) seg++;
      const t = (d - cum[seg]) / ((cum[seg + 1] - cum[seg]) || 1), a = pts[seg], b = pts[seg + 1];
      ctl.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
    if (closed) ctl[n] = ctl[0];
    const sp = tot / n, m = closed ? n : n + 1, at = k => ctl[closed ? ((k % n) + n) % n : Math.max(0, Math.min(n, k))];
    /* сдвиг опорных точек — по нормали к линии; часть точек — клин (прорыв или отступление) с плавным спадом на соседях */
    const off = new Array(m).fill(0);
    for (let k = 0; k < m; k++) { const p = at(k); off[k] += (hq(p[0], p[1], 1) - 0.5) * 2 * J.camp * sp * f; }
    for (let k = 0; k < m; k++) {
      const p = at(k); if (hq(p[0], p[1], 7) >= J.salient) continue;
      const S = (hq(p[0], p[1], 8) < 0.5 ? -1 : 1) * (0.55 + 0.45 * hq(p[0], p[1], 9)) * J.wedge * sp * f;
      off[k] += S; [[-1, 0.4], [1, 0.4]].forEach(([dk, w]) => { const q = k + dk; if (closed) off[((q % n) + n) % n] += S * w; else if (q > 0 && q < n) off[q] += S * w; });
    }
    /* участки, идущие по границе страны (или за ней): не ломаются внутрь, а выносятся наружу — карта обрежет их по границе,
       и между территорией стороны и границей не остаётся тонкой полоски чужого цвета */
    const pinned = new Array(n + 1).fill(false);
    if (border && border.length && closed) for (let k = 0; k < n; k++) { const p = ctl[k]; pinned[k] = !inRings(p[0], p[1], border) || distRings(p, border) < (J.pin || J.coarse * 0.9); }
    if (closed) pinned[n] = pinned[0];
    const shifted = [];
    for (let k = 0; k <= n; k++) {
      if (!closed && (k === 0 || k === n)) { shifted.push(ctl[k]); continue; }
      const a = at(k - 1), b = at(k + 1), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      let nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L, o = off[closed ? k % n : k];
      if (pinned[k]) {
        /* наружу от территории стороны */
        const e = J.coarse * 0.2; if (inRing(ctl[k][0] + nx * e, ctl[k][1] + ny * e, pts)) { nx = -nx; ny = -ny; }
        o = J.coarse * 1.2;
      }
      shifted.push([ctl[k][0] + nx * o, ctl[k][1] + ny * o]);
    }
    if (closed) shifted[n] = shifted[0];
    const out = [shifted[0]];
    const rec = (a, b, depth) => {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < J.step || depth > 9) { out.push(b); return; }
      const mm = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], h = (hq(mm[0], mm[1], 3 + depth) - 0.5) * 2 * J.rough * f * L;
      const m2 = [mm[0] - (b[1] - a[1]) / L * h, mm[1] + (b[0] - a[0]) / L * h];
      rec(a, m2, depth + 1); rec(m2, b, depth + 1);
    };
    for (let k = 0; k < n; k++) { if (pinned[k] && pinned[k + 1]) out.push(shifted[k + 1]); else rec(shifted[k], shifted[k + 1], 0); }
    return out;
  }
  function hash01(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function roughen(poly, seed) {
    const out = [];
    for (let j = 0; j < poly.length; j++) {
      const a = poly[j], b = poly[(j + 1) % poly.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); out.push(a);
      if (L < 0.05) continue;
      const nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L, n = Math.max(2, Math.min(9, Math.round(L / 0.18)));
      for (let k = 1; k < n; k++) {
        const u = k / n, env = Math.sin(Math.PI * u), h = (hash01(seed * 31 + j * 7 + k) - 0.5) * 0.65 + (hash01(seed * 17 + j * 13 + k * 3) - 0.5) * 0.35;
        const amp = Math.min(0.09 * L, 0.35) * env * h;
        out.push([a[0] + (b[0] - a[0]) * u + nx * amp, a[1] + (b[1] - a[1]) * u + ny * amp]);
      }
    }
    return out;
  }
  const seedOf = id => { let h = 7; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 100003; return h; };
  function frontAt(f, t) {
    if (f.from && t < dateMs(f.from)) return null;
    /* после последнего ключевого кадра конфликт живёт сам (worldsim.js) */
    const dyn = typeof WorldSim !== 'undefined' ? WorldSim.dynPoly(f, t) : undefined;
    if (dyn === null) return null;
    if (dyn) {
      const c = dynClip(f), jag = r => jagLine(r.concat([r[0]]), jagAfr(r), c ? clipRings(c) : null, c).slice(0, -1), out = jag(dyn);
      if (dyn.more) out.more = dyn.more.map(jag);   /* отдельные районы той же стороны и анклавы внутри неё */
      return out;
    }
    const ks = f.keys; let i = 0;
    while (i < ks.length - 1 && dateMs(ks[i + 1][0]) <= t) i++;
    let poly = keyPoly(ks, i);
    if (i < ks.length - 1 && t > dateMs(ks[i][0])) {
      const a = dateMs(ks[i][0]), b = dateMs(ks[i + 1][0]), u = ease(Math.min(1, (t - a) / (b - a))), q = keyPoly(ks, i + 1);
      poly = poly.map((p, j) => [p[0] + (q[j][0] - p[0]) * u, p[1] + (q[j][1] - p[1]) * u]);
    }
    let A = 0; for (let j = 0; j < poly.length; j++) { const p = poly[j], q = poly[(j + 1) % poly.length]; A += p[0] * q[1] - q[0] * p[1]; }
    return Math.abs(A / 2) < 0.02 ? null : jagLine(poly.concat([poly[0]]), jagAfr(poly), f.clip ? clipRings(f.clip) : null, f.clip).slice(0, -1);
  }
  function frontMoved(f, t) { let last = null; f.keys.forEach((k, i) => { if (i && dateMs(k[0]) <= t) last = k[0]; }); return last; }
  function clipRings(key) {
    if (/^[A-Z]{3}$/.test(key)) { const c = geo.africa.find(x => x.iso === key); return c ? c.rings : null; }
    return admData && admData.sit[key];
  }
  /* соседние провинции той же страны (только там, где они вместе покрывают всю страну) */
  const FULL_COVER = ['cd_'];
  /* живая война считается по всей стране, поэтому и рисуется в границах страны, а не прежней провинции */
  const ringsOfPoly = p => [p.concat([p[0]])].concat((p.more || []).map(q => q.concat([q[0]])));
  const dynClip = f => { const R = REGION_SITUATIONS.find(x => x.id === f.__rid); return R ? clipOf(R, f) : f.clip; };
  const clipOf = (R, f) => { const d = typeof S !== 'undefined' && S && S.world_truth && (S.world_truth.sit_dyn || {})[R.id + '|' + f.id]; return d && d.gridded && clipRings(R.iso) ? R.iso : f.clip; };
  function siblingsOf(key) {
    const pre = (key || '').slice(0, 3); if (!FULL_COVER.includes(pre) || !admData) return null;
    const out = []; Object.keys(admData.sit).forEach(k => { if (k !== key && k.startsWith(pre) && k !== 'cd_skas') admData.sit[k].forEach(r => out.push(r)); });
    return out.length ? out : null;
  }
  function ensureMask(id, whole, holes) {
    if (svg.querySelector('#' + id)) return;
    const defs = svg.querySelector('defs'), m = sv('mask', { id, maskUnits: 'userSpaceOnUse', x: -1e5, y: -1e5, width: 2e5, height: 2e5 }, defs);
    sv('path', { d: ringsD(whole), fill: '#fff' }, m);
    sv('path', { d: ringsD(holes), fill: '#000', stroke: '#000', 'stroke-width': 0.0001 }, m);
  }
  function ensureClip(id, rings) {
    if (svg.querySelector('#' + id)) return;
    const defs = svg.querySelector('defs');
    sv('path', { d: ringsD(rings) }, sv('clipPath', { id }, defs));
  }
  /* противник в Сенегале — сторона с территорией: подпись, столица (ставка), карточка, выделение */
  function facLabelsSen() {
    const zr = []; Object.values(P().zones || {}).forEach(z => { if (P().ctl) return; if (z.status === 'occupied' || z.status === 'active_desert_resistance') { const rs = polyOf(z); if (rs) rs.forEach(r => zr.push(r)); } });
    const all = senEnemyRings.concat(zr);
    const big = all.slice().sort((a, b) => Math.abs(ringArea(b)) - Math.abs(ringArea(a)))[0], ip = big && interiorPoint([big]);
    return ip ? [{ text: 'СТОРОННИКИ ФАЛЯ', lon: ip[0], lat: ip[1], anchor: ip, cls: 'lb-cty lb-fac', size: 10, lv: ['afr', 'wa', 'sen'], prio: 3.3, sel: ['faction', 'sen|enemy'], poly: [big], poly2: [senRing] }] : [];
  }
  /* экранная рамка той части страны, где стоит якорь (самое большое кольцо рядом), обрезанная экраном с запасом */
  function labBox(l, p0) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    l.poly.forEach(r => { let a0 = 1e9, b0 = 1e9, a1 = -1e9, b1 = -1e9; for (let k = 0; k < r.length; k += r.length > 400 ? 3 : 1) { const p = ll2s(r[k][0], r[k][1]); a0 = Math.min(a0, p[0]); b0 = Math.min(b0, p[1]); a1 = Math.max(a1, p[0]); b1 = Math.max(b1, p[1]); }
      if ((a1 - a0) * (b1 - b0) < 400 && !(p0[0] >= a0 && p0[0] <= a1 && p0[1] >= b0 && p0[1] <= b1)) return;
      x0 = Math.min(x0, a0); y0 = Math.min(y0, b0); x1 = Math.max(x1, a1); y1 = Math.max(y1, b1); });
    return [Math.max(x0, -10), Math.max(y0, -10), Math.min(x1, W + 10), Math.min(y1, H + 10)];
  }
  function poleOf(rings, inside) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    rings.forEach(r => r.forEach(q => { const p = ll2s(q[0], q[1]); x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }));
    x0 = Math.max(x0, -200); y0 = Math.max(y0, -200); x1 = Math.min(x1, W + 200); y1 = Math.min(y1, H + 200);
    const stp = Math.max(6, Math.max(x1 - x0, y1 - y0) / 16), ext = (x, y, dx, dy) => { let d = 0; while (d < 300 && inside(x + dx * (d + 3), y + dy * (d + 3))) d += 3; return d; };
    let best = null, bs = 0;
    for (let x = x0 + stp / 2; x < x1; x += stp) for (let y = y0 + stp / 2; y < y1; y += stp) {
      if (!inside(x, y)) continue;
      const sc = Math.min(ext(x, y, 1, 0) + ext(x, y, -1, 0), 3 * Math.min(ext(x, y, 0, 1), ext(x, y, 0, -1)));
      if (sc > bs) { bs = sc; best = [x, y]; }
    }
    return best;
  }
  /* названия стран, привязанные к карте: место (и для режима «map» — размер) считаются один раз в координатах карты,
     а не по экрану, поэтому при сдвиге и приближении не меняются. Пересчёт — только когда меняется своя территория (зоны сторон конфликта).
     Пишутся по основной части страны: далёкие острова (Канары, Балеары, Биоко…) не растягивают название. */
  const fixCache = new Map();
  function mainRings(rings) {
    const ar = r => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]); return Math.abs(a); };
    const A = rings.map(ar), m = Math.max(...A); return rings.filter((r, i) => A[i] >= m * 0.35);
  }
  function fixedCty(l) {
    const cuts = l.sel && l.sel[0] === 'country' ? cutRings(l.sel[1]) : [];
    const key = l.text + '|' + MAP_FONT().css + MAP_FONT().w + (document.fonts ? document.fonts.status : '') + '|' + cuts.map(r => r.length + ':' + r[0][0].toFixed(2) + ',' + r[0][1].toFixed(2) + ':' + r[r.length >> 1][0].toFixed(2)).join(';');
    if (fixCache.has(key)) return fixCache.get(key);
    const main = mainRings(l.poly), w2l = (x, y) => [x / KX + LON0, LAT0 - y / K];
    const inside = (x, y) => { const g = w2l(x, y); return inRings(g[0], g[1], main) && !cuts.some(r => inRing(g[0], g[1], r)); };
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    main.forEach(r => r.forEach(q => { const p = prj(q[0], q[1]); x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }));
    const span = Math.max(x1 - x0, y1 - y0), diag = Math.hypot(x1 - x0, y1 - y0);
    /* середина: точка подписи страны, если она на своей земле; иначе самая «внутренняя» точка */
    let c0 = prj(l.lon, l.lat);
    if (!inside(c0[0], c0[1])) {
      const st = span / 60, ext = (x, y, dx, dy) => { let d = 0; while (d < span && inside(x + dx * (d + st), y + dy * (d + st))) d += st; return d; };
      let bs = -1, g = span / 24;
      for (let x = x0 + g / 2; x < x1; x += g) for (let y = y0 + g / 2; y < y1; y += g) { if (!inside(x, y)) continue; const sc = Math.min(ext(x, y, 1, 0) + ext(x, y, -1, 0), 3 * Math.min(ext(x, y, 0, 1), ext(x, y, 0, -1))); if (sc > bs) { bs = sc; c0 = [x, y]; } }
      if (bs < 0) { fixCache.set(key, null); return null; }
    }
    const it = / dep/.test(l.cls), u1 = ctyW(l.text, 100, 8, it) / 100;
    const vars = [[l.text]];
    if (l.text.length > 9) { const cuts2 = []; for (let i = 1; i < l.text.length - 1; i++) if (l.text[i] === ' ' || l.text[i] === '-') cuts2.push(i); if (cuts2.length) { const mid = l.text.length / 2, ci = cuts2.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid))[0]; vars.push([l.text.slice(0, ci + (l.text[ci] === '-' ? 1 : 0)).trim(), l.text.slice(ci + 1).trim()]); } }
    const units = vars.map(ls => Math.max(...ls.map(t => ctyW(t, 100, 8, it) / 100)));
    const fits = (x, y, ww, hh) => { for (const fx of [-0.5, -0.25, 0, 0.25, 0.5]) for (const fy of [-0.5, 0, 0.5]) if (!inside(x + ww * fx, y + hh * fy)) return false; return true; };
    /* размер «по карте»: самый крупный, при котором название целиком на своей земле; ближе к середине — лучше; не крупнее 2,2° */
    const CAP = 2.2 * K; let best = null, bestSc = 0;
    const cands = [[c0[0], c0[1], 0]], g = span / 20;
    for (let x = x0 + g / 2; x < x1; x += g) for (let y = y0 + g / 2; y < y1; y += g) { const d = Math.hypot(x - c0[0], y - c0[1]) / diag; if (d <= 0.25 && inside(x, y)) cands.push([x, y, d]); }
    cands.sort((a, b) => a[2] - b[2]);
    for (const c of cands) {
      if (CAP * (1 - 1.6 * c[2]) <= bestSc) break;
      vars.forEach((ls, vi) => {
        let lo = 0, hi = CAP;
        for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2, hh = ls.length * m * 1.12; if (fits(c[0], c[1], units[vi] * m, hh)) lo = m; else hi = m; }
        lo *= 0.9; const sc = lo * (1 - 1.6 * c[2]) * (ls.length > 1 ? 0.92 : 1);
        if (sc > bestSc) { bestSc = sc; best = { x: c[0], y: c[1], sz: lo, lines: ls, u: units[vi] }; }
      });
    }
    const res = { c0, best, vars, units, fits, it };
    fixCache.set(key, res); return res;
  }
  /* участки, вырезаемые из территории страны: земля сторон конфликта и оккупированные участки (на текущую дату) */
  function cutRings(iso) {
    const out = [];
    if (iso === 'SEN') { senEnemyRings.forEach(r => out.push(r)); senZoneJag.forEach(r => out.push(r)); return out; }
    (typeof REGION_SITUATIONS !== 'undefined' ? REGION_SITUATIONS : []).forEach(R => {
      if (R.iso !== iso || !activeAt(R.from, R.to)) return;
      (R.fronts || []).forEach(f => { if (f.kind === 'gov' || f.nofront) return; const poly = frontAt(f, sitT); if (poly) out.push(...ringsOfPoly(poly)); });
    });
    return out;
  }
  function factionAt(ll) {
    const se = cutRings('SEN'); if (se.length && inRings(ll[0], ll[1], se) && inRings(ll[0], ll[1], [senRing])) return 'sen|enemy';
    for (const R of (typeof REGION_SITUATIONS !== 'undefined' ? REGION_SITUATIONS : [])) {
      if (!activeAt(R.from, R.to)) continue;
      for (const f of (R.fronts || [])) {
        if (f.kind === 'gov' || f.nofront) continue;
        const cc = ccOf(R, f); if (cc.cls !== 'civil_war' && cc.cls !== 'union') continue;
        const poly = frontAt(f, sitT), cr = clipRings(clipOf(R, f));
        if (poly && ringsOfPoly(poly).reduce((c, r) => c !== inRing(ll[0], ll[1], r), false) && (!cr || inRings(ll[0], ll[1], cr))) return R.id + '|' + f.kind;
      }
    }
    return null;
  }
  /* страна-хозяйка населённого пункта — по месту на карте (кэш на объекте) */
  function hostOf(it) {
    if (it._host !== undefined) return it._host;
    if (it.lon == null || it.lat == null) return (it._host = null);
    const c = geo.africa.find(x => x.rings && inRings(it.lon, it.lat, x.rings));
    return (it._host = c ? c.rings : null);
  }
  function ringArea(r) { let a = 0; for (let i = 0; i < r.length - 1; i++) a += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return a / 2; }
  function renderSituations() {
    const gs = svg.querySelector('.L-sit'); if (!gs || !admData) return;
    gs.textContent = ''; sitLabels = []; sitFronts = [];
    const defs = svg.querySelector('defs');
    defs.querySelectorAll('clipPath.sf').forEach(n => n.remove());
    (typeof REGION_SITUATIONS !== 'undefined' ? REGION_SITUATIONS : []).forEach(R => {
      if (!activeAt(R.from, R.to)) return;
      const kindsOn = new Set(['gov']), anchor = [];
      R.zones.forEach(z => {
        const o = z[4] || {}; if (!activeAt(o.from, o.to)) return;
        /* свободный контур района (по местности), обрезанный границей страны; группа провинций — только если контура нет */
        const fp = typeof SIT_ZONE_POLY !== 'undefined' && SIT_ZONE_POLY[z[0]];
        const rs = fp ? [jagLine(fp.concat([fp[0]]), JAG.afr, clipRings(R.iso), R.iso)] : admData.sit[z[0]]; if (!rs || !rs.length) return;
        const d = ringsD(rs), id = R.id + '|' + z[0];
        let host = gs, cr = null;
        if (fp) { cr = clipRings(R.iso); if (cr) { const cid = 'sc-' + R.iso.toLowerCase(); ensureClip(cid, cr); host = sv('g', { 'clip-path': 'url(#' + cid + ')' }, gs); } }
        kindsOn.add(z[2]);
        /* район без удерживаемой территории (партизанская зона) — не заливка, а маркер кризиса (см. renderContext);
           подопечная территория — полноценная территория в цвет управляющей державы */
        if (z[2] !== 'trust') return;
        const el = sv('path', { d, class: 'facfill', fill: mapTone(FAC_COL.GBR) }, host);
        bindHit(el, 'faction', R.id + '|trust', () => ({ t: z[1], l: [(R.sides.trust || '') + ' · ' + R.title, 'на ' + fmtDate(sitT)] }));
      });
      (R.points || []).forEach(q => { if (activeAt(q[5], q[6])) { kindsOn.add(q[3]); if (!anchor.length) anchor.push([q[1], q[2]]); } });
      R.lines.forEach((ln, i) => {
        const d = lineD(ln[2]);
        sv('path', { d, class: 'sline-b' }, gs); sv('path', { d, class: 'sline k-' + ln[1] }, gs);
        bindHit(sv('path', { d, class: 'hitline' }, gs), 'sit', R.id + '|l' + i, () => ({ t: ln[0], l: [R.title, ln[3]] }));
      });
      (R.fronts || []).forEach(f => {
        const poly = frontAt(f, sitT); if (!poly) return;
        const ck = clipOf(R, f), cr = clipRings(ck); if (!cr) return;
        /* обрезка: у провинций Конго — по самой стране (ровно по её нарисованной границе) минус соседние провинции; без щелей у госграницы */
        const sib = siblingsOf(ck), orr = sib ? clipRings(R.iso) : null;
        const cid = 'sc-' + ck.toLowerCase() + (orr ? '-c' : ''); ensureClip(cid, orr || cr);
        let host = gs;
        if (orr) { const mid = 'sm-' + ck.toLowerCase(); ensureMask(mid, orr, sib); host = sv('g', { mask: 'url(#' + mid + ')' }, gs); }
        const sid = 'sf-' + R.id + '-' + f.id, d = ringsOfPoly(poly).map(ringD).join(''), id = R.id + '|f:' + f.id;
        const g = sv('g', { class: 'sfr k-' + f.kind, 'clip-path': 'url(#' + cid + ')' }, host);
        /* территория стороны — как у страны: полупрозрачная заливка своим цветом; партизанский район без линии фронта — только маркер кризиса */
        /* гражданская война и объединённые очаги — полноценная заливка цветом стороны; внешняя оккупация — только редкая штриховка цветом оккупанта */
        const cc = ccOf(R, f), solid = cc.cls === 'civil_war' || cc.cls === 'union', col = factionColor(R.id, f);
        const fill = sv('path', { d, 'fill-rule': 'evenodd', class: solid ? 'facfill' : 'sz nos', fill: solid ? mapTone(col) : 'transparent' }, g);
        if (cc.cls === 'annexed') {
          /* присоединено по договору: сплошной цвет новой страны-хозяйки, как её собственная земля */
          const oc = occupierColor(cc.occupier); if (oc) sv('path', { d, 'fill-rule': 'evenodd', class: 'annexfill', fill: oc }, g);
        }
        if (cc.cls === 'occupation') {
          /* занятая чужой страной земля: цвет захватчика и штриховка */
          const oc = occupierColor(cc.occupier);
          if (oc) { sv('path', { d, 'fill-rule': 'evenodd', class: 'occfill', fill: oc }, g); sv('path', { d, 'fill-rule': 'evenodd', class: 'szh', fill: 'url(#' + occPattern(cc.occupier, oc) + ')' }, g); }
          else sv('path', { d, 'fill-rule': 'evenodd', class: 'szh', fill: FAC_COL[cc.occupier] ? 'url(#pOccThin' + cc.occupier + ')' : 'url(#pOccThin)' }, g);
        }
        const mv = frontMoved(f, sitT);
        const tipF = () => ({ t: f.name, l: [(R.sides[f.kind] || '') + ' · на ' + fmtDate(sitT), mv ? 'линия фронта сдвинулась ' + fmtDate(dateMs(mv)) : 'линия фронта без изменений с начала наблюдения'] });
        bindHit(fill, OCC_KINDS.includes(f.kind) ? 'faction' : 'sit', OCC_KINDS.includes(f.kind) ? R.id + '|' + f.kind : id, tipF);
        if (!f.nofront && cc.cls !== 'annexed') sitFronts.push({ id, kind: f.kind, poly, runs: [poly].concat(poly.more || []).flatMap(q => frontRuns(q, cr, 0.04)), tip: tipF });
        /* сторона с территорией — как страна: подпись по своей территории (объединённые очаги — одна подпись) */
        if (solid && !(cc.union && cc.union.members[0] !== f.id)) {
          const nm = ((cc.union && cc.union.name) || R.sides[f.kind] || f.name).replace(/\s*\([^)]*\)/g, '');
          const pr = [poly.concat([poly[0]])], ip = interiorPoint(pr);
          if (ip) sitLabels.push({ text: nm.toUpperCase(), lon: ip[0], lat: ip[1], anchor: ip, cls: 'lb-cty lb-fac', size: 10, lv: ['afr', 'wa', 'sen'], prio: 3.4, sel: ['faction', R.id + '|' + f.kind], poly: pr, poly2: cr });
        }
        const cands = interiorCands([poly.concat([poly[0]])]).filter(p => inRings(p[0], p[1], cr));
        kindsOn.add(f.kind); if (cands.length) anchor.unshift(cands[0]);
      });
      /* стрелки действий подписываются прямо на карте */
      ((typeof REGION_VECTORS !== 'undefined' && REGION_VECTORS[R.id]) || []).forEach(v => { if (!activeAt(v[4], v[5])) return; kindsOn.add(v[3]); /* подписи действий на карту не выводятся — они в карточке конфликта */ });
      /* кто против кого: цветные имена сторон теми же цветами, что и их районы */
      const vs = false;   /* плашки «X против Y» прибраны */
      if (vs) {
        const sides = vs.filter(s => kindsOn.has(s[0]));
        if (sides.length >= 2) {
          const parts = []; sides.forEach((s, i) => { if (i) parts.push([null, i === 1 ? ' против ' : ', ']); parts.push([s[0], i ? (s[2] || s[1]) : s[1]]); });
          const c = geo.africa.find(x => x.iso === R.iso), at = anchor[0] || (c && c.label);
          const alts = []; anchor.forEach(q => [[0, 0.9], [0, -0.9], [0, 0.45], [0, -0.45], [1.2, 0], [-1.2, 0], [0, 1.6], [0, -1.6]].forEach(o => alts.push([q[0] + o[0], q[1] + o[1]])));
          if (at) sitLabels.push({ text: parts.map(p => p[1]).join(''), parts, lon: at[0], lat: at[1] + 0.9, alts, cls: 'lb-vs', size: 11, lv: ['afr', 'wa', 'sen'], minppd: 11, prio: 1.6, sel: ['sit', R.id] });
        }
      }
    });
  }
  /* смена игровой даты: фронты плавно перетекают от старого положения к новому */
  function setDate(t, animate) {
    if (!isFinite(t) || t === sitT) return;
    const from = sitT; sitT = t;
    /* обстановка в мире меняется сразу на итог хода: промежуточные кадры пересобирали фронты десятки раз в секунду, и границы «дёргались» */
    if (true || !animate || !admData || t < from) { sitTween = null; renderSituations(); if (svg) drawLines(); if (animate) { renderContext(); fullScreen(); } return; }
    const t0 = performance.now(), dur = 1100;
    sitTween = { from, to: t };
    const step = now => {
      if (!sitTween || sitTween.to !== t) return;
      const u = Math.min(1, (now - t0) / dur);
      sitT = from + (t - from) * ease(u); renderSituations(); drawLines();
      if (u < 1) requestAnimationFrame(step); else { sitT = t; sitTween = null; renderSituations(); renderContext(); fullScreen(); }
    };
    requestAnimationFrame(step);
  }
  function sitStateAt(R) {
    const ph = (R.phases || []).filter(p => dateMs(p[0]) <= sitT);
    return { date: fmtDate(sitT), phase: ph.length ? ph[ph.length - 1] : null, history: ph, fronts: (R.fronts || []).map(f => ({ f, poly: frontAt(f, sitT), moved: frontMoved(f, sitT) })) };
  }

  /* ---------- API ---------- */
  function init(svgEl, tipEl, geoData, callbacks) {
    svg = svgEl; tip = tipEl; geo = geoData; cb = callbacks || {}; senRing = geo.sen_outer; requestAnimationFrame(phaseLoop);

    if (typeof FrontModel !== 'undefined') FrontModel.configure({ boundary: geo.sen_outer, rivers: geo.rivers, roads: geo.roads, rail: geo.rail });
    const r = wrapRect(); W = r.width || 1000; H = r.height || 700;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    buildStatic(); bindInput();
    cam = clampCam(boundsCam(VIEWS.sen, 0.04));
    level = 'sen'; updateLevel(); setMode(mode);
  }
  let lastCountrySig = '{}';
  /* независимая страна получает свой цвет вместо цвета метрополии */
  function paintCountries() {
    if (!svg) return;
    const L = [...svg.querySelectorAll('.cty.afr[data-iso]')];
    L.forEach(p => {
      const iso = p.getAttribute('data-iso'), st = countryStatus(iso);
      const ov = typeof countryColorOverride === 'function' ? countryColorOverride(iso) : null;
      p.style.fill = ov || (st && st[0] === 'independent' && INDEP_COL[iso] ? INDEP_COL[iso] : '');
    });
    /* стиль «1961»: те же цвета, но красками интерфейса; сначала читаем все, потом красим */
    svg.querySelectorAll('.cty.far[data-iso]').forEach(p => { if (skinOn()) p.style.setProperty('--ff', FAR_TONE[p.getAttribute('data-iso')] || PAINT.ash); else p.style.removeProperty('--ff'); });
    if (skinOn()) { const C = L.map(p => skinTone(getComputedStyle(p).fill)); L.forEach((p, i) => { p.style.fill = C[i]; }); }
  }
  /* новый цвет страны (после победы повстанцев): приглушённый, как у остальных, и как можно дальше от цветов соседей */
  function pickColor(iso) {
    if (!svg) return null;
    const me = svg.querySelector('.cty.afr[data-iso="' + iso + '"]'); if (!me) return null;
    const b = me.getBBox(), pad = Math.max(b.width, b.height) * 0.25;
    const rgb = c => { const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c || ''); return m ? [+m[1], +m[2], +m[3]] : null; };
    const nb = [];
    svg.querySelectorAll('.cty.afr[data-iso]').forEach(p => {
      if (p === me) return; const q = p.getBBox();
      if (q.x > b.x + b.width + pad || q.x + q.width < b.x - pad || q.y > b.y + b.height + pad || q.y + q.height < b.y - pad) return;
      const c = rgb(getComputedStyle(p).fill); if (c) nb.push(c);
    });
    const own = rgb(getComputedStyle(me).fill);
    const hsl = (h, sat, l) => { const f = n => { const k = (n + h / 30) % 12, a = sat * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return [f(0), f(8), f(4)]; };
    let best = null, bv = -1;
    for (let h = 0; h < 360; h += 12) for (const [sat, l] of [[0.3, 0.42], [0.36, 0.48], [0.26, 0.36]]) {
      const c = hsl(h, sat, l); let m = 1e9;
      nb.concat(own ? [own] : []).forEach(x => { const d = Math.hypot(c[0] - x[0], c[1] - x[1], c[2] - x[2]); if (d < m) m = d; });
      const v = m + Math.random() * 6; if (v > bv) { bv = v; best = c; }
    }
    return best ? '#' + best.map(v => v.toString(16).padStart(2, '0')).join('') : null;
  }
  function setData(known, truthMap, chg, opts) {
    const prevFront = frontDisp && Object.keys(frontDisp).length ? frontDisp : null;
    data = known; truth = truthMap; poles = (opts && opts.poles) || poles;
    changes = new Map((chg && chg.items ? chg.items : []).map(i => [i.key, i]));
    const sig = chg ? chg.turn + ':' + [...changes.keys()].join(',') : '';
    const fresh = sig && sig !== lastSig;
    if (fresh) { pulseT0 = performance.now(); setTimeout(() => { if (!moving) fullScreen(); }, PULSE_MS + 60); }
    lastSig = sig;
    /* статусы и названия стран могут смениться за ход (независимость, переворот) */
    const cs = JSON.stringify((typeof S !== 'undefined' && S && S.player_known && S.player_known.countries) || {});
    if (cs !== lastCountrySig) { lastCountrySig = cs; if (lastCountrySig !== '{}' || staticLabels.length) buildStaticLabels(); paintCountries(); }
    else if (skinOn() && !svg.querySelector('.cty.afr[data-iso][style]')) paintCountries();
    const nd = buildDisp(P());
    if (opts && opts.animate && prevFront) {
      const moved = Object.keys(nd).some(id => prevFront[id] && JSON.stringify(prevFront[id].pts) !== JSON.stringify(nd[id].pts));
      if (moved) { frontDispFrom = prevFront; frontT = 0; }
    }
    frontDisp = nd;
    renderZones(); renderNprov(); renderCorridors(); renderUnite(); renderScreenObjects();
    if (opts && opts.animate && fresh) moveT = 0; else items.forEach(it => { it.fx = it.fy = null; });
    quickFrame(); fullScreen();
    if (frontT < 1 || moveT < 1) loop();
  }
  /* посреди хода: только земля и линии фронта, без подписей и значков */
  function live(known) { data = known; frontDisp = buildDisp(P()); frontT = 1; renderZones(); drawLines(); }
  function setMode(m) {
    mode = m === 'unite' ? 'unite' : 'political';
    svg.classList.toggle('mode-unite', mode === 'unite'); svg.classList.toggle('mode-political', mode === 'political');
    if (data) renderScreenObjects();
    quickFrame(); fullScreen();
  }
  function setSelected(type, id) { selected = type ? { type, id } : null; hideTip(); drawSelection(); placeLabels(); }
  function setTruth(on) { showTruth = on; fullScreen(); }
  function view(name) { const b = VIEWS[name]; if (b) flyTo(boundsCam(b, 0.04), 420); }
  function zoom(f) { zoomAt(f, W / 2 + panelW() / 2, H / 2); }
  /* фокус: цель встаёт правее инспектора, чтобы он её не закрывал */
  function focus(lon, lat, ppdTarget) {
    const p = prj(lon, lat), s = ppdTarget ? ppdTarget / K : Math.max(cam.s, 160 / K);
    const ox = panelW() / 2;
    flyTo({ x: p[0] - ox / s, y: p[1], s }, 420);
  }
  /* мягкий сдвиг, если выбранная цель оказалась под инспектором */
  function ensureVisible(lon, lat) {
    const pw = panelW(); if (!pw) return;
    const p = prj(lon, lat), sp = toScreen(p[0], p[1]);
    const ins = document.getElementById('insp').getBoundingClientRect(), wr = wrapRect();
    if (sp[0] < ins.right - wr.left + 30 && sp[1] > ins.top - wr.top - 30) flyTo({ x: cam.x - (ins.right - wr.left + 80 - sp[0]) / cam.s, y: cam.y, s: cam.s }, 500);
  }
  function getLevel() { return level; }
  /* геометрия страны для мировых событий (worldsim.js) */
  function countryGeom(iso) { const c = geo && geo.africa && geo.africa.find(x => x.iso === iso); return c ? { name: c.name, rings: c.rings } : null; }
  function countryIsos() { return geo && geo.africa ? geo.africa.map(c => c.iso) : []; }
  /* кто что держит в стране ровно так, как это нарисовано: для проверок карты (tests/islands.js) */
  function drawnSides(iso) {
    const c = clipRings(iso), out = [];
    if (iso === 'SEN') { if (senEnemyRings.length) out.push({ id: 'enemy', rings: senEnemyRings }); senZoneJag.forEach(r => out.push({ id: 'enemy', rings: [r] })); return { border: [senRing], sides: out }; }
    (typeof REGION_SITUATIONS !== 'undefined' ? REGION_SITUATIONS : []).forEach(R => { if (R.iso !== iso || !activeAt(R.from, R.to)) return; (R.fronts || []).forEach(f => { const poly = frontAt(f, sitT), cr = clipRings(clipOf(R, f)); if (poly && cr) out.push({ id: R.id + '|' + f.id, rings: ringsOfPoly(poly), clip: cr }); }); });
    return { border: c, sides: out };
  }
  return { onCam: f => { onCam = f; }, live, drawnSides, clipRings: k => clipRings(k), pickColor, occupierColor, repaintCountries: () => paintCountries(), restyle: () => { if (!svg) return; paintCountries(); renderSituations(); fullScreen(); }, s2ll: (x, y) => s2ll(x, y), countryGeom, countryIsos, jagStat: () => jagStat.slice(), missing: () => [...missingData], refreshRelief: () => renderRelief(), ppd: () => ppd(), ll2s: (lon, lat) => ll2s(lon, lat), wayInfo, lastPick: () => lastPick, control: () => ctlK, supply: () => supplyK, cityArcs: () => cityArcs, frontDisp: () => frontDisp, controlAt, setExtra, setNet, setDate, sitStateAt, fmtDate, activeAt, audit, init, setData, setMode, setSelected, setTruth, view, zoom, focus, ensureVisible, level: getLevel, hideTip, snapFront: pts => FrontModel.snapEnds(pts), T, confWord, riskWord, getMode: () => mode, toWorld, toScreen };
})();

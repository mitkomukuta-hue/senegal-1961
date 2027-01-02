'use strict';
/* ============================================================
   front.js — свободный (непровинциальный) фронт и тактическая геометрия.

   Сущности
     FrontLine     — упорядоченная полилиния соприкосновения (с субдивайдом), у каждой точки есть
                     достоверность, у участков (sectors, доли длины t0..t1) — плотность сил,
                     интенсивность огня, устойчивость, прорыв и уровень разведки.
                     open: концы лежат на границе театра; closed: котёл (кольцо) с указанием, кто внутри.
     ControlField  — непрерывное поле удержания на сетке (~1,7 км): знак = сторона, модуль = удаление
                     от линии соприкосновения. Строится от линий фронта, котлов и опорных узлов,
                     а не от списка областей. Заливка контроля — изолиния v = 0 этого поля.
   Города и узлы — якоря четырёх уровней (столица, крупный хаб, региональный центр, опорный пункт):
     смена владельца узла даёт локальный котёл вокруг узла, линия фронта при этом не «телепортируется».
   Реки — полилинии с категорией; пересечения считаются геометрически, переправы — точками.
   Снабжение — граф дорог с проверкой пересечений рек и огневого контроля от выступов фронта.
   Туман — участки фронта CONFIRMED / RUMOR_OR_INTEL / HIDDEN.

   Работает и в браузере (глобальный FrontModel), и в Node (module.exports) — для тестов.
   ============================================================ */

const FrontModel = (() => {
  /* ---------- проекция: локальная плоскость в км (равнопромежуточная у 14.5° с. ш.) ---------- */
  const KM_LAT = 111.2, LAT_REF = 14.5, KX = KM_LAT * Math.cos(LAT_REF * Math.PI / 180);
  const toKm = p => [p[0] * KX, p[1] * KM_LAT];
  const toLL = q => [q[0] / KX, q[1] / KM_LAT];
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const dKm = (a, b) => dist(toKm(a), toKm(b));
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const r3 = v => Math.round(v * 1000) / 1000;

  /* ---------- справочники ---------- */
  const INTEL = ['CONFIRMED', 'RUMOR_OR_INTEL', 'HIDDEN'];
  const INTEL_TXT = { CONFIRMED: 'подтверждено', RUMOR_OR_INTEL: 'оценка разведки', HIDDEN: 'вне разведки' };
  const intelOfConf = c => c == null || c >= 0.72 ? 'CONFIRMED' : c >= 0.38 ? 'RUMOR_OR_INTEL' : 'HIDDEN';
  const TIER_TXT = { 1: 'столица', 2: 'крупный хаб', 3: 'региональный центр', 4: 'опорный пункт' };
  /* радиус городской застройки и пригородов, км */
  const TIER_R = { 1: 16, 2: 10, 3: 7, 4: 4 };
  const NODE_TIER = {
    dakar: 1,
    thies: 2, kaolack: 2, tamba: 2, saint_louis: 2, ziguinchor: 2,
    louga: 3, diourbel: 3, kaffrine: 3, kolda: 3, matam: 3, bakel: 3, podor: 3, kedougou: 3,
    velingara: 4, kidira: 4, niokolo: 4, mako: 4, saraya: 4, salemata: 4, blk_rao: 4, blk_ross: 4
  };
  function tierOf(m) {
    if (!m) return 4;
    if (m.tier >= 1 && m.tier <= 4) return m.tier | 0;
    if (NODE_TIER[m.id]) return NODE_TIER[m.id];
    return m.kind === 'capital' ? 1 : (m.kind === 'city' || m.kind === 'garrison' || m.kind === 'hq') ? 3 : 4;
  }
  const LEVEL_DENS = ['низкая', 'средняя', 'высокая'];
  const word3 = v => v == null ? '—' : LEVEL_DENS[v < 0.34 ? 0 : v < 0.67 ? 1 : 2];

  /* ---------- гидрография театра ----------
     Категории: 1 — крупная река (Сенегал, нижняя Гамбия), 2 — средняя (верхняя Гамбия, Фалеме, Казаманс, Салум),
     3 — притоки 2–3 порядка и сезонные русла. Притоки нанесены приблизительно (по картам 1950-х, точность ±3–5 км). */
  const RIVER_CAT = { 'Сенегал': 1, 'Гамбия': 2, 'Фалеме': 2, 'Казаманс': 2 };
  const RIVER_EXTRA = [
    { id: 'niokolo_koba', name: 'Ниоколо-Коба', cat: 3, order: 2, line: [[-12.70, 12.50], [-12.86, 12.70], [-13.02, 12.86], [-13.16, 12.96], [-13.24, 13.01]] },
    { id: 'koulountou', name: 'Кулунту', cat: 3, order: 2, line: [[-13.62, 12.40], [-13.66, 12.70], [-13.70, 13.00], [-13.74, 13.28], [-13.77, 13.47]] },
    { id: 'nieriko', name: 'Нериеко', cat: 3, order: 2, line: [[-12.80, 13.70], [-13.00, 13.55], [-13.20, 13.42], [-13.40, 13.33]] },
    { id: 'sandougou', name: 'Сандугу', cat: 3, order: 2, line: [[-13.50, 13.95], [-13.90, 13.85], [-14.30, 13.75], [-14.60, 13.62]] },
    { id: 'diarha', name: 'Диарха', cat: 3, order: 3, line: [[-12.55, 12.38], [-12.45, 12.47], [-12.30, 12.55], [-12.21, 12.60]] },
    { id: 'saloum', name: 'Салум', cat: 2, order: 1, line: [[-16.06, 14.16], [-16.25, 14.05], [-16.45, 13.94], [-16.62, 13.85], [-16.75, 13.80]] },
    { id: 'ferlo', name: 'долина Ферло (сухое русло)', cat: 3, order: 2, seasonal: true, line: [[-13.90, 15.30], [-14.60, 15.40], [-15.20, 15.60], [-15.70, 15.85], [-15.90, 16.20]] }
  ];
  /* переправы: мост, паром, брод */
  const CROSSINGS = [
    { id: 'x_mako', name: 'брод и паром у Мако', kind: 'ferry', river: 'Гамбия', lon: -12.356, lat: 12.845 },
    { id: 'x_goul', name: 'паром Гулумбу', kind: 'ferry', river: 'Гамбия', lon: -13.72, lat: 13.46 },
    { id: 'x_kedou', name: 'паром у Кедугу', kind: 'ferry', river: 'Гамбия', lon: -12.20, lat: 12.60 },
    { id: 'x_kidira', name: 'ж/д мост Кидира', kind: 'bridge', river: 'Фалеме', lon: -12.22, lat: 14.46 },
    { id: 'x_faid', name: 'мост Федерба (Сен-Луи)', kind: 'bridge', river: 'Сенегал', lon: -16.50, lat: 16.03 },
    { id: 'x_rosso', name: 'паром Росо', kind: 'ferry', river: 'Сенегал', lon: -15.81, lat: 16.50 },
    { id: 'x_kaolack', name: 'мост Каолак', kind: 'bridge', river: 'Салум', lon: -16.07, lat: 14.14 },
    { id: 'x_farafenni', name: 'паром Фарафенни (Гамбия, брит.)', kind: 'ferry', river: 'Гамбия', lon: -15.60, lat: 13.57 },
    { id: 'x_zig', name: 'паром Зигиншор', kind: 'ferry', river: 'Казаманс', lon: -16.27, lat: 12.60 },
    { id: 'x_kolda', name: 'мост Колда', kind: 'bridge', river: 'Казаманс', lon: -14.95, lat: 12.89 }
  ];
  const XING_PEN = { bridge: 0.12, ferry: 0.55 };
  const FORD_PEN = { 1: 3.0, 2: 1.5, 3: 0.45 };
  const DEF_BONUS = { 1: 0.6, 2: 0.35, 3: 0.15 };
  const CAT_TXT = { 1: 'крупная река', 2: 'река', 3: 'приток' };
  const rainy = t => { if (!t) return true; const d = new Date(t), m = d.getUTCMonth(), day = d.getUTCDate(); return (m > 5 || (m === 5 && day >= 10)) && (m < 9 || (m === 9 && day <= 20)); };

  /* ---------- дорожный граф ---------- */
  const WAYPOINTS = {
    linguere: [-15.11, 15.39], dahra: [-15.48, 15.35], richard_toll: [-15.70, 16.46], dagana: [-15.50, 16.52],
    koungheul: [-14.80, 13.98], gouloumbou: [-13.72, 13.46], farafenni: [-15.60, 13.57], bignona: [-16.23, 12.81],
    podor_e1: [-14.55, 16.52], podor_e2: [-14.20, 16.40], podor_e3: [-13.75, 16.02], kanel: [-13.18, 15.49], dagana_e: [-15.25, 16.50], tanaff: [-15.17, 12.68], adeane: [-15.95, 12.52], ranerou: [-13.96, 15.30],
    goudiry: [-12.72, 14.18], gossas: [-16.06, 14.49], tivaouane: [-16.82, 14.95]
  };
  const ROADS = [
    ['dakar', 'thies', 'rail'], ['thies', 'diourbel', 'road'], ['diourbel', 'gossas', 'road'], ['gossas', 'kaolack', 'road'],
    ['thies', 'tivaouane', 'rail'], ['tivaouane', 'louga', 'rail'], ['louga', 'blk_rao', 'road'], ['blk_rao', 'saint_louis', 'road'],
    ['saint_louis', 'blk_ross', 'road'], ['blk_ross', 'richard_toll', 'road'], ['richard_toll', 'dagana', 'road'], ['dagana', 'dagana_e', 'road'], ['dagana_e', 'podor', 'road'],
    ['podor', 'podor_e1', 'track'], ['podor_e1', 'podor_e2', 'track'], ['podor_e2', 'podor_e3', 'track'], ['podor_e3', 'matam', 'track'],
    ['matam', 'kanel', 'track'], ['kanel', 'bakel', 'track'], ['bakel', 'kidira', 'road'], ['kidira', 'goudiry', 'rail'], ['goudiry', 'tamba', 'rail'],
    ['louga', 'dahra', 'road'], ['dahra', 'linguere', 'road'], ['linguere', 'ranerou', 'track'], ['ranerou', 'matam', 'track'],
    ['kaolack', 'kaffrine', 'rail'], ['kaffrine', 'koungheul', 'rail'], ['koungheul', 'tamba', 'rail'],
    ['tamba', 'gouloumbou', 'road'], ['gouloumbou', 'velingara', 'road'], ['velingara', 'kolda', 'road'], ['kolda', 'tanaff', 'road'], ['tanaff', 'adeane', 'road'], ['adeane', 'ziguinchor', 'road'],
    ['kaolack', 'farafenni', 'road'], ['farafenni', 'bignona', 'road'], ['bignona', 'ziguinchor', 'road'],
    ['tamba', 'niokolo', 'road'], ['niokolo', 'mako', 'road'], ['mako', 'kedougou', 'road'], ['kedougou', 'saraya', 'track'], ['kedougou', 'salemata', 'track']
  ];
  const ROAD_W = { rail: 0.8, road: 1, track: 1.5 };

  /* ---------- конфигурация театра ---------- */
  let CFG = null;
  function configure(opts) {
    const bnd = opts.boundary;
    const ringKm = bnd.map(toKm);
    const bbox = opts.bbox || [-17.62, 12.25, -11.30, 16.75];
    const rivers = [];
    (opts.rivers || []).forEach(r => {
      const cat = RIVER_CAT[r.name]; if (!cat) return;
      r.lines.forEach(l => {
        const pts = l.filter(p => p[0] > bbox[0] - 0.5 && p[0] < bbox[2] + 0.5 && p[1] > bbox[1] - 0.5 && p[1] < bbox[3] + 0.5);
        if (pts.length > 1) rivers.push({ id: r.name, name: r.name, cat, line: pts });
      });
    });
    RIVER_EXTRA.forEach(r => rivers.push(Object.assign({}, r)));
    /* нижняя Гамбия (ниже Гулумбу) — крупная река */
    rivers.forEach(r => { if (r.name === 'Гамбия') r.catAt = p => p[0] < -13.75 ? 1 : 2; });
    const segs = [];
    rivers.forEach((r, ri) => { const L = r.line.map(toKm); for (let i = 0; i < L.length - 1; i++) segs.push({ ri, a: L[i], b: L[i + 1], ll: r.line[i] }); });
    /* дороги и железные дороги театра: по ним наступление идёт быстрее, удар вытягивается «языком» вдоль трассы */
    const wsegs = [];
    const addWays = (list, kind) => (list || []).forEach(w => { const rank = kind === 'rail' ? 1 : (w.r <= 4 ? 1 : w.r === 5 ? 2 : 3); (w.lines || []).forEach(l => {
      for (let i = 0; i < l.length - 1; i++) { const p = l[i], q = l[i + 1]; if (Math.max(p[0], q[0]) < bbox[0] - 0.3 || Math.min(p[0], q[0]) > bbox[2] + 0.3 || Math.max(p[1], q[1]) < bbox[1] - 0.3 || Math.min(p[1], q[1]) > bbox[3] + 0.3) continue; wsegs.push({ a: toKm(p), b: toKm(q), kind, rank }); }
    }); });
    addWays(opts.roads, 'road'); addWays(opts.rail, 'rail');
    CFG = { boundary: bnd, ringKm, bbox, rivers, rsegs: segs, wsegs, dx: opts.dx || 0.016, B: opts.B || 24 };
    return CFG;
  }

  /* ---------- базовая геометрия ---------- */
  function segX(p, q, a, b) {
    const r0 = q[0] - p[0], r1 = q[1] - p[1], s0 = b[0] - a[0], s1 = b[1] - a[1];
    const den = r0 * s1 - r1 * s0; if (Math.abs(den) < 1e-12) return null;
    const t = ((a[0] - p[0]) * s1 - (a[1] - p[1]) * s0) / den, u = ((a[0] - p[0]) * r1 - (a[1] - p[1]) * r0) / den;
    if (t <= 0 || t >= 1 || u <= 0 || u >= 1) return null;
    return { t, u, pt: [p[0] + r0 * t, p[1] + r1 * t] };
  }
  function segDist(p, a, b) {
    const vx = b[0] - a[0], vy = b[1] - a[1], L2 = vx * vx + vy * vy;
    let t = L2 ? ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / L2 : 0; t = clamp(t, 0, 1);
    return Math.hypot(p[0] - a[0] - vx * t, p[1] - a[1] - vy * t);
  }
  function inRing(x, y, ring) { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
  const sArea = poly => { let A = 0; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; A += p[0] * q[1] - q[0] * p[1]; } return A / 2; };
  const lenKm = ptsKm => { let L = 0; for (let i = 1; i < ptsKm.length; i++) L += dist(ptsKm[i - 1], ptsKm[i]); return L; };
  function turnDeg(a, b, c) {
    const u0 = b[0] - a[0], u1 = b[1] - a[1], v0 = c[0] - b[0], v1 = c[1] - b[1];
    const lu = Math.hypot(u0, u1), lv = Math.hypot(v0, v1); if (!lu || !lv) return 0;
    return Math.acos(clamp((u0 * v0 + u1 * v1) / (lu * lv), -1, 1)) * 180 / Math.PI;
  }

  /* субдивайд: все исходные вершины сохраняются (форма не меняется), длинные отрезки дробятся */
  function subdivide(ptsKm, stepKm) {
    const out = [ptsKm[0]];
    for (let i = 1; i < ptsKm.length; i++) {
      const a = ptsKm[i - 1], b = ptsKm[i], n = Math.max(1, Math.ceil(dist(a, b) / stepKm));
      for (let k = 1; k <= n; k++) {
        const u = k / n, q = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
        if (a.length > 2) q[2] = (a[2] == null ? 1 : a[2]) + ((b[2] == null ? 1 : b[2]) - (a[2] == null ? 1 : a[2])) * u;
        if (k === n && b.sharp) q.sharp = true;
        out.push(q);
      }
    }
    return out;
  }
  /* сглаживание Чайкина с сохранением острых углов: вклинения и котлы не превращаются в «пузырь» */
  function smoothKeep(ptsKm, opts) {
    opts = opts || {};
    const iter = opts.iter == null ? 2 : opts.iter, corner = opts.cornerDeg || 48, closed = !!opts.closed;
    let P = ptsKm.map(p => { const q = p.slice(); if (p.sharp) q.sharp = true; return q; });
    const n0 = P.length;
    for (let i = 0; i < n0; i++) {
      const a = P[(i - 1 + n0) % n0], c = P[(i + 1) % n0];
      if ((closed || (i > 0 && i < n0 - 1)) && turnDeg(a, P[i], c) >= corner) P[i].sharp = true;
    }
    for (let it = 0; it < iter; it++) {
      const n = P.length, out = [];
      if (!closed) out.push(P[0]);
      for (let i = closed ? 0 : 1; i < (closed ? n : n - 1); i++) {
        const p = P[i], a = P[(i - 1 + n) % n], c = P[(i + 1) % n];
        if (p.sharp) { out.push(p); continue; }
        const q1 = [p[0] + (a[0] - p[0]) * 0.25, p[1] + (a[1] - p[1]) * 0.25], q2 = [p[0] + (c[0] - p[0]) * 0.25, p[1] + (c[1] - p[1]) * 0.25];
        if (p.length > 2) { q1[2] = p[2]; q2[2] = p[2]; }
        out.push(q1, q2);
      }
      if (!closed) out.push(P[n - 1]);
      P = out;
    }
    return P;
  }

  /* ---------- санация: «бабочки» → котлы ---------- */
  const MIN_POCKET_KM2 = 25;
  function firstCrossing(P, closed) {
    const n = P.length, m = closed ? n : n - 1;
    for (let i = 0; i < m; i++) {
      const a = P[i], b = P[(i + 1) % n];
      for (let j = i + 2; j < m; j++) {
        if (closed && i === 0 && j === m - 1) continue;
        const c = P[j], d = P[(j + 1) % n];
        const x = segX(a, b, c, d); if (x) return { i, j, pt: x.pt };
      }
    }
    return null;
  }
  /* открытая линия; enemySide: 'left' | 'right' относительно направления обхода (север вверх) */
  function sanitizeOpen(ptsKm, enemySide) {
    let P = dedupe(ptsKm, 0.25);
    P = despike(P);
    const pockets = []; let removed = 0, guard = 0;
    for (;;) {
      if (++guard > 40) break;
      const x = firstCrossing(P, false); if (!x) break;
      const X = x.pt.slice(); X.sharp = true; if (P[x.i].length > 2) X[2] = Math.min(P[x.i][2] == null ? 1 : P[x.i][2], P[x.j][2] == null ? 1 : P[x.j][2]);
      const loop = [X].concat(P.slice(x.i + 1, x.j + 1));
      P = P.slice(0, x.i + 1).concat([X], P.slice(x.j + 1));
      const A = sArea(loop);
      if (Math.abs(A) < MIN_POCKET_KM2) { removed++; continue; }
      /* внутренность петли лежит слева от обхода, если петля против часовой стрелки */
      const interiorLeft = A > 0;
      const inside = (interiorLeft === (enemySide === 'left')) ? 'enemy' : 'gov';
      pockets.push({ ring: loop, inside, area_km2: Math.round(Math.abs(A)) });
    }
    return { pts: P, pockets, removed };
  }
  function sanitizeRing(ringKm) {
    let P = dedupe(ringKm, 0.25), guard = 0;
    for (;;) {
      if (++guard > 40) break;
      const x = firstCrossing(P, true); if (!x) break;
      const X = x.pt.slice();
      const a = [X].concat(P.slice(x.i + 1, x.j + 1)), b = P.slice(0, x.i + 1).concat([X], P.slice(x.j + 1));
      P = Math.abs(sArea(a)) > Math.abs(sArea(b)) ? a : b;
    }
    return P;
  }
  function dedupe(P, eps) { const out = [P[0]]; for (let i = 1; i < P.length; i++) if (dist(P[i], out[out.length - 1]) > eps || i === P.length - 1) out.push(P[i]); return out; }
  /* иглы (разворот почти на 180° на коротком плече) — шум данных, не тактическая форма */
  function despike(P) {
    let changed = true, guard = 0;
    while (changed && guard++ < 6) {
      changed = false;
      for (let i = 1; i < P.length - 1; i++) {
        if (turnDeg(P[i - 1], P[i], P[i + 1]) > 172 && Math.min(dist(P[i - 1], P[i]), dist(P[i], P[i + 1])) < 3) { P.splice(i, 1); changed = true; break; }
      }
    }
    return P;
  }
  function selfIntersects(ptsLL, closed) { return !!firstCrossing(ptsLL.map(toKm), closed); }

  /* ---------- реки: пересечения, стоимость форсирования, рубежи ---------- */
  function riverCrossings(pathLL, opts) {
    opts = opts || {};
    const P = pathLL.map(toKm), out = [], skip = opts.skipEndsKm || 0;
    let acc = 0;
    for (let i = 0; i < P.length - 1; i++) {
      const p = P[i], q = P[i + 1], L = dist(p, q);
      CFG.rsegs.forEach(s => {
        const x = segX(p, q, s.a, s.b); if (!x) return;
        const along = acc + L * x.t, total = opts.total || null;
        if (skip && (along < skip || (opts.totalKm && opts.totalKm - along < skip))) return;
        const r = CFG.rivers[s.ri], ll = toLL(x.pt), cat = r.catAt ? r.catAt(ll) : r.cat;
        let via = null, bd = 4.5;
        const XS = (typeof S !== 'undefined' && S && S.world_truth && S.world_truth.xing) || {};
        CROSSINGS.forEach(c => { if (c.river !== r.name || (XS[c.id] && XS[c.id].state === 'destroyed')) return; const d = dKm([c.lon, c.lat], ll); if (d < bd) { bd = d; via = c; } });
        out.push({ river: r.name, cat, order: r.order || 1, seasonal: !!r.seasonal, at: [r3(ll[0]), r3(ll[1])], along_km: Math.round(along * 10) / 10, via });
      });
      acc += L;
    }
    out.sort((a, b) => a.along_km - b.along_km);
    /* одна река, пересечённая дважды на 1 км, — это меандр: считаем один раз */
    let res = out.filter((c, i) => !out.slice(0, i).some(d => d.river === c.river && Math.abs(d.along_km - c.along_km) < 1.2));
    /* дорога вдоль реки: чётное число пересечений одной реки — концы на одном берегу, переправы нет; нечётное — одна переправа */
    if (opts.net) {
      const by = {}; res.forEach(c => { (by[c.river] = by[c.river] || []).push(c); });
      res = []; Object.values(by).forEach(list => { if (list.length % 2 === 0) return; res.push(list.find(c => c.via) || list[0]); });
      res.sort((a, b) => a.along_km - b.along_km);
    }
    return res;
  }
  function crossingPenalty(c, t) {
    if (c.seasonal && !rainy(t)) return 0;
    if (c.via) return XING_PEN[c.via.kind] == null ? 0.3 : XING_PEN[c.via.kind];
    return FORD_PEN[c.cat] * (rainy(t) ? 1.6 : 1);
  }
  /* стоимость удара/наступления по вектору a→b (lon/lat): длина, реки, переправы */
  /* доля вектора удара, идущая вдоль дороги или железной дороги (≤ 3 км от трассы, угол ≤ 35°) */
  function roadAlong(aLL, bLL) {
    if (!CFG || !CFG.wsegs || !CFG.wsegs.length) return { share: 0, kind: null, rank: null };
    const a = toKm(aLL), b = toKm(bLL), L = dist(a, b); if (L < 0.5) return { share: 0, kind: null, rank: null };
    const n = Math.max(3, Math.ceil(L / 1.5)), dir = Math.atan2(b[1] - a[1], b[0] - a[0]);
    let hits = 0, best = null;
    for (let i = 0; i <= n; i++) {
      const u = i / n, p = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
      let got = null;
      for (const s of CFG.wsegs) {
        if (segDist(p, s.a, s.b) > 3) continue;
        const ang = Math.abs(dir - Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0])) * 180 / Math.PI, dev = Math.min(ang % 180, 180 - (ang % 180));
        if (dev > 35) continue;
        if (!got || s.rank < got.rank) got = s;
      }
      if (got) { hits++; if (!best || got.rank < best.rank) best = got; }
    }
    return { share: Math.round(hits / (n + 1) * 100) / 100, kind: best ? best.kind : null, rank: best ? best.rank : null };
  }
  function attackCost(a, b, opts) {
    opts = opts || {};
    const km = dKm(a, b), cr = riverCrossings([a, b]), t = opts.date;
    let pen = 0, forced = false;
    const items = cr.map(c => { const p = crossingPenalty(c, t); pen += p; if (!c.via && c.cat <= 2) forced = true; return Object.assign({}, c, { penalty: Math.round(p * 100) / 100 }); });
    /* дорога ускоряет и усиливает удар: магистраль/ж-д — до +30 %, грунтовка — до +15 % */
    const rd = roadAlong(a, b), rb = rd.share * (rd.rank === 1 ? 0.3 : rd.rank === 2 ? 0.2 : 0.12);
    /* местность (data/terrain.json): проходимость пути, атака по местности цели, оборона на ней; по дороге проходимость не хуже 0,85 */
    const tr = typeof TERRAIN !== 'undefined' && TERRAIN.ready() ? TERRAIN.along(a, b) : null;
    const mv = tr ? Math.max(tr.move, rd.share >= 0.5 ? 0.85 : 0) : 1, ta = tr && tr.target ? tr.target.atk : 0, td = tr && tr.target ? tr.target.def : 0;
    return { km: Math.round(km * 10) / 10, crossings: items, penalty: Math.round(pen * 100) / 100, forced, road: rd, road_bonus: Math.round(rb * 100) / 100,
      terrain: tr ? { move: Math.round(mv * 100) / 100, atk: ta, def: td, start: tr.start, target: tr.target, path_biome: tr.path_biome, path_relief: tr.path_relief } : null,
      strength: Math.round(Math.max(0.05, Math.min(1, (1 + rb + ta) / ((1 + pen) * (1 + td)))) * 100) / 100, cost_km: Math.round(km * (1 + pen) / (1 + rb * 1.6) / mv * 10) / 10 };
  }
  /* участок линии идёт вдоль реки (≤ 4 км, угол ≤ 35°) — бонус обороны */
  function riverLine(aLL, bLL) {
    const a = toKm(aLL), b = toKm(bLL), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    let best = null;
    CFG.rsegs.forEach(s => {
      const d = segDist(m, s.a, s.b); if (d > 4) return;
      const ang = Math.abs(Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0])) * 180 / Math.PI;
      const dev = Math.min(ang % 180, 180 - (ang % 180)); if (dev > 35) return;
      const r = CFG.rivers[s.ri], cat = r.catAt ? r.catAt(toLL(m)) : r.cat;
      if (!best || cat < best.cat) best = { river: r.name, cat, bonus: DEF_BONUS[cat] };
    });
    return best;
  }

  /* ---------- линии фронта: нормализация, участки, вклинения ---------- */
  /* f: { id, kind:'open'|'closed', enemy_side, inside, points:[[lon,lat,conf]], sectors:[{t0,t1,...}] } */
  function lineKm(f, step) { const P = f.points.map(p => { const q = toKm(p); q[2] = p[2] == null ? 1 : p[2]; if (p[3] === 1) q.sharp = true; return q; }); return step ? subdivide(P, step) : P; }
  function sectorAt(f, t) {
    const s = (f.sectors || []).find(x => t >= x.t0 && t <= x.t1);
    return s || null;
  }
  function intelAt(f, t, conf) { const s = sectorAt(f, t); return (s && s.intel) || intelOfConf(conf); }
  /* позиция вдоль линии (доля длины) ближайшей к точке */
  function projectT(f, ll) {
    const P = lineKm(f), q = toKm(ll); let best = 1e9, bt = 0, acc = 0; const L = lenKm(P) || 1;
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[i], b = P[i + 1], vx = b[0] - a[0], vy = b[1] - a[1], L2 = vx * vx + vy * vy, sl = Math.sqrt(L2);
      const u = L2 ? clamp(((q[0] - a[0]) * vx + (q[1] - a[1]) * vy) / L2, 0, 1) : 0;
      const d = Math.hypot(q[0] - a[0] - vx * u, q[1] - a[1] - vy * u);
      if (d < best) { best = d; bt = (acc + sl * u) / L; }
      acc += sl;
    }
    return { t: bt, d_km: best };
  }
  /* «язык» прорыва: локальная деформация линии с острым концом.
     op: { at:[lon,lat]?, to:[lon,lat], width_km?, profile:'tongue'|'broad', date }
     Если вектор удара пересекает реку без переправы, глубина обрезается плацдармом за рекой (стоимость форсирования). */
  function pushSalient(f, op) {
    const P = lineKm(f, 1.5), to = op.to, at = op.at || to;
    let k = 0, bd = 1e9; const qa = toKm(at);
    P.forEach((p, i) => { const d = dist(p, qa); if (d < bd) { bd = d; k = i; } });
    if (!f.closed && (k === 0 || k === P.length - 1)) k = clamp(k, 1, P.length - 2);
    const from = toLL(P[k]);
    const cost = attackCost(from, to, { date: op.date });
    let target = toKm(to), limited = null;
    if (cost.forced && !op.bridgehead_ok) {
      const c = cost.crossings.find(x => !x.via && x.cat <= 2);
      const cx = toKm(c.at), dir = [target[0] - P[k][0], target[1] - P[k][1]], L = Math.hypot(dir[0], dir[1]) || 1;
      const depth = 2.5 / (1 + c.penalty);   /* плацдарм за рекой, км */
      const capped = Math.min(L, c.along_km + depth);
      target = [P[k][0] + dir[0] / L * capped, P[k][1] + dir[1] / L * capped];
      limited = { river: c.river, cat: c.cat, at: c.at, depth_km: Math.round(depth * 10) / 10, penalty: c.penalty };
    }
    /* пески, горы, лес, болота: жёсткое замедление — глубина удара режется проходимостью, но не меньше минимального шага; особые условия — op.terrain_ok */
    if (cost.terrain && cost.terrain.move < 0.6 && !op.terrain_ok) {
      const dir = [target[0] - P[k][0], target[1] - P[k][1]], L = Math.hypot(dir[0], dir[1]) || 1;
      const capped = Math.min(L, Math.max(3, L * cost.terrain.move));
      if (capped < L) { target = [P[k][0] + dir[0] / L * capped, P[k][1] + dir[1] / L * capped]; limited = Object.assign(limited || {}, { terrain_move: cost.terrain.move, terrain_depth_km: Math.round(capped * 10) / 10 }); }
    }
    const D = [target[0] - P[k][0], target[1] - P[k][1]], depth = Math.hypot(D[0], D[1]);
    /* вдоль дороги удар вытягивается узким языком; по бездорожью — шире и мельче */
    const onRoad = cost.road && cost.road.share >= 0.5;
    const W = Math.max(op.width_km ? op.width_km * (onRoad ? 0.8 : 1) : Math.max(onRoad ? 6 : 8, depth * (onRoad ? 0.8 : 1.1)), 4);
    const arc = [0]; for (let i = 1; i < P.length; i++) arc.push(arc[i - 1] + dist(P[i - 1], P[i]));
    const s0 = arc[k], prof = op.profile === 'broad' ? (w => w * w * (3 - 2 * w)) : (w => Math.pow(w, 1.6));
    const Q = P.map((p, i) => {
      const w = Math.max(0, 1 - Math.abs(arc[i] - s0) / W); if (!w || (!f.closed && (i === 0 || i === P.length - 1))) return p;
      const e = prof(w), q = [p[0] + D[0] * e, p[1] + D[1] * e, p[2]]; return q;
    });
    Q[k] = [target[0], target[1], Q[k][2]]; Q[k].sharp = op.profile !== 'broad';
    return { ptsKm: Q, cost, limited, depth_km: Math.round(depth * 10) / 10 };
  }
  /* нормализация линии из патча/данных: субдивайд, санация, котлы; вершины — в lon/lat */
  function normalize(f) {
    if (!f || !Array.isArray(f.points) || f.points.length < 2) return { line: f, pockets: [], removed: 0 };
    if (f.closed) {
      const R = sanitizeRing(lineKm(f));
      return { line: Object.assign({}, f, { points: safeSimplify(R, true).map(q => packPt(q)) }), pockets: [], removed: 0 };
    }
    const r = sanitizeOpen(lineKm(f, 3), f.enemy_side || 'right');
    return {
      line: Object.assign({}, f, { points: safeSimplify(r.pts, false).map(q => packPt(q)) }),
      pockets: r.pockets.map((p, i) => ({ id: f.id + '_pocket' + (i + 1), kind: 'closed', closed: true, inside: p.inside, area_km2: p.area_km2, name: p.inside === 'enemy' ? 'Котёл: окружён противник' : 'Котёл: окружены наши части', points: safeSimplify(sanitizeRing(p.ring), true).map(q => packPt(q)), sectors: [{ t0: 0, t1: 1, intel: 'CONFIRMED', density: 0.5, fire: 0.6, stability: 0.3 }] })),
      removed: r.removed
    };
  }
  /* упрощение Дугласа — Пекера (км): острые вершины сохраняются, чтобы котлы и вклинения не размывались */
  function simplify(P, tol) {
    if (P.length < 3) return P;
    const keep = new Uint8Array(P.length); keep[0] = keep[P.length - 1] = 1;
    P.forEach((p, i) => { if (p.sharp) keep[i] = 1; });
    const st = [[0, P.length - 1]];
    while (st.length) {
      const [a, b] = st.pop(); let md = 0, mi = -1;
      for (let i = a + 1; i < b; i++) { const d = segDist(P[i], P[a], P[b]); if (d > md) { md = d; mi = i; } }
      if (md > tol && mi > 0) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
    }
    for (let i = 1; i < P.length - 1; i++) if (P[i].sharp) { /* разбить отрезки по острым вершинам уже учтено keep */ }
    return P.filter((p, i) => keep[i]);
  }
  /* упрощение не должно создавать новых пересечений: иначе остаётся исходная линия */
  function safeSimplify(P, closed) { const S2 = simplify(P, 0.35); return firstCrossing(S2, closed) ? P : S2; }
  function packPt(q) { const ll = toLL(q), o = [r3(ll[0]), r3(ll[1]), q[2] == null ? 1 : Math.round(q[2] * 100) / 100]; if (q.sharp) o.push(1); return o; }

  /* единая геометрия линии для поля и для отрисовки: концы на границе, сглаживание по исходным вершинам
     (острые вершины и вершины с поворотом ≥ 48° сохраняются), затем субдивайд 2 км */
  const DISP_CACHE = new Map();
  function displayLine(f) {
    const key = (f.closed ? 'c' : 'o') + JSON.stringify(f.points);
    if (DISP_CACHE.has(key)) return DISP_CACHE.get(key);
    const base = f.closed ? f.points : snapEnds(f.points);
    const K = base.map(p => { const q = toKm(p); q[2] = p[2] == null ? 1 : p[2]; if (p[3] === 1) q.sharp = true; return q; });
    const S2 = subdivide(smoothKeep(K, { iter: 3, closed: !!f.closed, cornerDeg: 48 }), 2);
    const out = S2.map(q => { const ll = toLL(q); return [ll[0], ll[1], q[2] == null ? 1 : q[2]]; });
    if (!f.closed) { const e = snapEnds([out[0], out[out.length - 1]]); out[0][0] = e[0][0]; out[0][1] = e[0][1]; out[out.length - 1][0] = e[1][0]; out[out.length - 1][1] = e[1][1]; }
    if (DISP_CACHE.size > 200) DISP_CACHE.clear();
    DISP_CACHE.set(key, out);
    return out;
  }
  /* концы открытой линии — на границе театра */
  function nearestIdx(ring, p) { let bi = 0, bd = 1e18; for (let i = 0; i < ring.length; i++) { const d = (ring[i][0] - p[0]) ** 2 + (ring[i][1] - p[1]) ** 2; if (d < bd) { bd = d; bi = i; } } return bi; }
  function snapEnds(ptsLL) {
    if (!CFG || ptsLL.length < 2) return ptsLL;
    const R = CFG.boundary, out = ptsLL.map(p => p.slice()), L = out.length - 1;
    const a = R[nearestIdx(R, out[0])], b = R[nearestIdx(R, out[L])];
    out[0][0] = a[0]; out[0][1] = a[1]; out[L][0] = b[0]; out[L][1] = b[1];
    return out;
  }
  /* многоугольник стороны противника: линия + дуга границы театра с нужной стороны */
  function enemyPolygon(f) {
    const R = CFG.boundary, n = R.length - (dist(R[0], R[R.length - 1]) < 1e-9 ? 1 : 0);
    const pts = displayLine(f);
    const i0 = nearestIdx(R, pts[0]), i1 = nearestIdx(R, pts[pts.length - 1]);
    const arc = (from, to, dir) => { const o = []; let i = from; for (let k = 0; k <= n; k++) { o.push(R[i]); if (i === to) break; i = (i + dir + n) % n; } return o; };
    const line = pts.map(p => [p[0], p[1]]);
    const A = line.concat(arc(i1, i0, 1)), B = line.concat(arc(i1, i0, -1));
    /* пробная точка в 1,5 км от середины линии на стороне противника */
    const K = line.map(toKm), m = Math.floor(K.length / 2), a = K[Math.max(0, m - 1)], b = K[Math.min(K.length - 1, m)];
    const L = dist(a, b) || 1, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L, sgn = f.enemy_side === 'left' ? 1 : -1;
    const probe = toLL([(a[0] + b[0]) / 2 + nx * 1.5 * sgn, (a[1] + b[1]) / 2 + ny * 1.5 * sgn]);
    const inA = inRing(probe[0], probe[1], A), inB = inRing(probe[0], probe[1], B);
    if (inA && !inB) return A; if (inB && !inA) return B;
    return Math.abs(sArea(A)) < Math.abs(sArea(B)) ? A : B;
  }

  /* сторона противника по узлам: какая сторона линии содержит узлы противника, а не наши (столица весит больше всего).
     Нужна, когда ведущий прислал линию в обратном направлении, не поменяв enemy_side, — иначе карта «выворачивается». */
  const NODE_W = { capital: 6, hq: 3, garrison: 2, city: 1, post: 1, outpost: 1, crossing: 1 };
  function ringHas(ring, p) { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
  function sideVote(ring, markers) {
    let s = 0;
    Object.values(markers || {}).forEach(m => {
      if (!m || typeof m.lon !== 'number' || (m.status !== 'gov' && m.status !== 'enemy')) return;
      const w = NODE_W[m.kind]; if (!w || !ringHas(ring, [m.lon, m.lat])) return;
      s += m.status === 'enemy' ? w : -w;
    });
    return s;
  }
  function orient(f, markers) {
    if (!f || f.closed || !f.points || f.points.length < 2 || !markers) return f;
    const vote = sideVote(enemyPolygon(f), markers);
    if (vote >= -1) return f;
    const g = Object.assign({}, f, { enemy_side: f.enemy_side === 'left' ? 'right' : 'left' });
    return sideVote(enemyPolygon(g), markers) > vote ? g : f;
  }

  /* ---------- ControlField ---------- */
  /* layer: { fronts:{id:FrontLine}, markers, zones }; возвращает поле v ∈ [-1, 1]: >0 — правительство, <0 — противник */
  function buildField(layer) {
    const c = CFG, bb = c.bbox, dx = c.dx, nx = Math.ceil((bb[2] - bb[0]) / dx) + 1, ny = Math.ceil((bb[3] - bb[1]) / dx) + 1;
    const v = new Float32Array(nx * ny).fill(1), inside = new Uint8Array(nx * ny), dline = new Float32Array(nx * ny).fill(1e9);
    const lon = i => bb[0] + i * dx, lat = j => bb[1] + j * dx;
    const fillPoly = (ring, val, mask) => {
      for (let j = 0; j < ny; j++) {
        const y = lat(j), xs = [];
        for (let k = 0, m = ring.length - 1; k < ring.length; m = k++) { const a = ring[k], b = ring[m]; if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
        xs.sort((p, q) => p - q);
        for (let k = 0; k + 1 < xs.length; k += 2) {
          const i0 = Math.max(0, Math.ceil((xs[k] - bb[0]) / dx)), i1 = Math.min(nx - 1, Math.floor((xs[k + 1] - bb[0]) / dx));
          for (let i = i0; i <= i1; i++) { if (mask) mask[j * nx + i] = 1; else v[j * nx + i] = val; }
        }
      }
    };
    fillPoly(c.boundary, 0, inside);
    const fronts = Object.values(layer.fronts || {}).filter(f => f && f.points && f.points.length > 1);
    /* 1) знак: стороны открытых линий, затем котлы */
    /* территория — из карты контроля по клеткам (war.js), если она есть; иначе из линий */
    const grid = layer.ctl && typeof WarSim !== 'undefined' ? WarSim.sampler(layer) : null;
    if (grid) { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[j * nx + i] = clamp(grid(lon(i), lat(j)), -1, 1); }
    else {
      fronts.filter(f => !f.closed).forEach(f => fillPoly(enemyPolygon(orient(f, layer.markers)), -1));
      fronts.filter(f => f.closed).forEach(f => fillPoly(displayLine(f), f.inside === 'enemy' ? -1 : 1));
    }
    /* 2) модуль: расстояние до ближайшей линии соприкосновения (км) */
    const segs = [];
    fronts.forEach(f => { const D = displayLine(f), P = (f.closed ? D.concat([D[0]]) : D).map(toKm); for (let i = 0; i < P.length - 1; i++) segs.push([P[i], P[i + 1]]); });
    const B = c.B;
    /* корзины по 24 км: каждая клетка проверяет только отрезки рядом (дальше B модуль всё равно 1) */
    const bx0 = bb[0] * KX, by0 = bb[1] * KM_LAT, BS = B, bnx = Math.ceil((bb[2] - bb[0]) * KX / BS) + 1, bny = Math.ceil((bb[3] - bb[1]) * KM_LAT / BS) + 1;
    const buckets = Array.from({ length: bnx * bny }, () => []);
    segs.forEach(sg => {
      const x0 = Math.floor((Math.min(sg[0][0], sg[1][0]) - B - bx0) / BS), x1 = Math.floor((Math.max(sg[0][0], sg[1][0]) + B - bx0) / BS);
      const y0 = Math.floor((Math.min(sg[0][1], sg[1][1]) - B - by0) / BS), y1 = Math.floor((Math.max(sg[0][1], sg[1][1]) + B - by0) / BS);
      for (let y = Math.max(0, y0); y <= Math.min(bny - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(bnx - 1, x1); x++) buckets[y * bnx + x].push(sg);
    });
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const q = toKm([lon(i), lat(j)]); let d = B;
      const bk = buckets[Math.floor((q[1] - by0) / BS) * bnx + Math.floor((q[0] - bx0) / BS)] || [];
      for (let s = 0; s < bk.length; s++) { const dd = segDist(q, bk[s][0], bk[s][1]); if (dd < d) d = dd; }
      const k = j * nx + i; dline[k] = d;
      /* с сеткой граница только одна — по самой сетке. Раньше знак брался с сетки, а высота поля — от упрощённой линии: там, где они
         расходились на пару километров, выходили две границы, и между ними у рубежа появлялись клочки и полоски */
      v[k] = grid ? v[k] * (0.2 + 0.8 * d / B) : v[k] * d / B;
    }
    /* 3) спорные секторы и очаги сопротивления: поле прижимается к нулю (обе стороны) */
    Object.values(layer.zones || {}).forEach(z => {
      if (!z || !z.polygon || !(z.status === 'contested' || z.status === 'active_desert_resistance')) return;
      const tmp = new Uint8Array(nx * ny); fillPoly(z.polygon, 0, tmp);
      for (let k = 0; k < tmp.length; k++) if (tmp[k]) v[k] *= 0.12;
    });
    /* 4) узлы-якоря: если владелец узла не совпадает с полем вокруг — локальный котёл (не перекраска области) */
    const anchors = [];
    /* с картой контроля хозяина земли решает только она: знак города не рисует вокруг себя чужой клочок */
    if (!grid) Object.values(layer.markers || {}).forEach(m => {
      if (!m || (m.status !== 'gov' && m.status !== 'enemy') || m.kind === 'event' || m.kind === 'clash') return;
      const i = Math.round((m.lon - bb[0]) / dx), j = Math.round((m.lat - bb[1]) / dx); if (i < 0 || j < 0 || i >= nx || j >= ny) return;
      const here = v[j * nx + i], want = m.status === 'gov' ? 1 : -1;
      if (here * want > 0.02) return;
      anchors.push({ m, want, r: TIER_R[tierOf(m)] * 1.9 });
    });
    /* спорные узлы (переправа на рубеже) — поле в радиусе узла прижимается к нулю */
    Object.values(layer.markers || {}).forEach(m => {
      if (!m || m.status !== 'contested') return;
      const ck = toKm([m.lon, m.lat]), R = TIER_R[tierOf(m)] * 1.2, span = Math.ceil(R / (dx * KX)) + 1;
      const ci = Math.round((m.lon - bb[0]) / dx), cj = Math.round((m.lat - bb[1]) / dx);
      for (let j = Math.max(0, cj - span); j <= Math.min(ny - 1, cj + span); j++) for (let i = Math.max(0, ci - span); i <= Math.min(nx - 1, ci + span); i++) {
        const d = dist(toKm([lon(i), lat(j)]), ck); if (d < R) v[j * nx + i] *= 0.25 + 0.75 * d / R;
      }
    });
    anchors.forEach(A => {
      const ck = toKm([A.m.lon, A.m.lat]), R = A.r, span = Math.ceil(R / (dx * KX)) + 1;
      const ci = Math.round((A.m.lon - bb[0]) / dx), cj = Math.round((A.m.lat - bb[1]) / dx);
      const near = c.rsegs.filter(s => segDist(ck, s.a, s.b) < R);
      for (let j = Math.max(0, cj - span); j <= Math.min(ny - 1, cj + span); j++) for (let i = Math.max(0, ci - span); i <= Math.min(nx - 1, ci + span); i++) {
        const q = toKm([lon(i), lat(j)]); let d = dist(q, ck); if (d > R) continue;
        /* за рекой котёл не растёт: вода — естественный край */
        if (near.some(s => segX(ck, q, s.a, s.b))) d *= 2.6; if (d > R) continue;
        const k = j * nx + i; v[k] = clamp(v[k] + A.want * 2 * (1 - d / R), -1, 1);
      }
    });
    /* клочки мельче ~75 км² без своего города — не обстановка, а дрожь контура у границы: цвет соседей */
    if (grid) {
      const seen = new Uint8Array(nx * ny), own = new Set(); Object.values(layer.markers || {}).forEach(m => { if (!m || (m.status !== 'gov' && m.status !== 'enemy')) return; const i = Math.round((m.lon - bb[0]) / dx), j = Math.round((m.lat - bb[1]) / dx); for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) own.add(((j + b) * nx + i + a) + m.status); });
      for (let k0 = 0; k0 < v.length; k0++) {
        if (inside[k0] !== 1 || seen[k0]) continue; const sg = v[k0] < 0, c = [k0]; seen[k0] = 1; let town = false, opp = false;
        for (let h = 0; h < c.length; h++) { const k = c[h]; if (own.has(k + (sg ? 'enemy' : 'gov'))) town = true; for (const q of [k - 1, k + 1, k - nx, k + nx]) { if (q < 0 || q >= v.length || inside[q] !== 1) continue; if ((v[q] < 0) !== sg) opp = true; else if (!seen[q]) { seen[q] = 1; c.push(q); } } }
        if (c.length < 26 && !town) { let near = opp ? -v[k0] : 0; if (!opp) { /* кусочек, не связанный со страной: хозяин — ближайшая земля */ const i0 = k0 % nx, j0 = (k0 - i0) / nx, me = new Set(c); let bd = 1e9; for (let b = -8; b <= 8; b++) for (let a = -8; a <= 8; a++) { const i = i0 + a, j = j0 + b; if (i < 0 || j < 0 || i >= nx || j >= ny) continue; const q = j * nx + i; if (inside[q] !== 1 || me.has(q) || a * a + b * b >= bd) continue; bd = a * a + b * b; near = v[q]; } } if (near) c.forEach(k => { v[k] = (near < 0 ? -1 : 1) * 0.5; }); }
      }
    }
    /* 5) продолжение значений за границу театра (без «щелей» вдоль границы под маской) */
    for (let pass = 0; pass < 9; pass++) {
      const src = v.slice(), ins = inside.slice();
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const k = j * nx + i; if (ins[k]) continue;
        let s = 0, n = 0;
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= ny) continue; const kk = b * nx + a; if (ins[kk]) { s += src[kk]; n++; } }
        if (n) { v[k] = s / n; inside[k] = 2; }
      }
    }
    const F = { nx, ny, x0: bb[0], y0: bb[1], dx, v, inside, dline, anchors: anchors.map(a => ({ id: a.m.id, side: a.want > 0 ? 'gov' : 'enemy', r_km: Math.round(a.r / 2) })) };
    F.sample = (lo, la) => {
      const fx = (lo - bb[0]) / dx, fy = (la - bb[1]) / dx, i = Math.floor(fx), j = Math.floor(fy);
      if (i < 0 || j < 0 || i >= nx - 1 || j >= ny - 1) return 1;
      const u = fx - i, w = fy - j, k = j * nx + i;
      return v[k] * (1 - u) * (1 - w) + v[k + 1] * u * (1 - w) + v[k + nx] * (1 - u) * w + v[k + nx + 1] * u * w;
    };
    F.owner = (lo, la) => { const s = F.sample(lo, la); return s > 0.06 ? 'gov' : s < -0.06 ? 'enemy' : 'contested'; };
    F.frontDist = (lo, la) => { let d = 1e9; const q = toKm([lo, la]); segs.forEach(sg => { const dd = segDist(q, sg[0], sg[1]); if (dd < d) d = dd; }); return d; };
    return F;
  }
  /* изолиния v = level (marching squares) → кольца lon/lat; сглаживание с сохранением углов */
  /* точка пересечения отрезка a–b с рекой из сети рек Африки (net.json): контуры войн проходят по воде */
  let NETCUT = null;
  function netRiverCut() {
    const NET = typeof window !== 'undefined' && window.NET_DATA; if (!NET || !NET.rivers) return null;
    if (!NETCUT) {
      const bins = new Map(), C = 0.25, segs = [];
      NET.rivers.forEach(r => { if (!(r.t >= 1 && r.t <= 3)) return; r.lines.forEach(l => { for (let i = 0; i + 1 < l.length; i++) segs.push([l[i], l[i + 1]]); }); });
      segs.forEach((sg, n) => { const x0 = Math.floor(Math.min(sg[0][0], sg[1][0]) / C), x1 = Math.floor(Math.max(sg[0][0], sg[1][0]) / C), y0 = Math.floor(Math.min(sg[0][1], sg[1][1]) / C), y1 = Math.floor(Math.max(sg[0][1], sg[1][1]) / C);
        for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const k = x + ':' + y; (bins.get(k) || bins.set(k, []).get(k)).push(n); } });
      NETCUT = { bins, segs, C };
    }
    const R = NETCUT;
    return (a, b) => {
      const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], L = R.bins.get(Math.floor(m[0] / R.C) + ':' + Math.floor(m[1] / R.C)); if (!L) return null;
      let best = null, bd = 9;
      for (const n of L) { const [c0, d0] = R.segs[n], r0 = b[0] - a[0], r1 = b[1] - a[1], q0 = d0[0] - c0[0], q1 = d0[1] - c0[1], den = r0 * q1 - r1 * q0; if (!den) continue;
        const t = ((c0[0] - a[0]) * q1 - (c0[1] - a[1]) * q0) / den, u = ((c0[0] - a[0]) * r1 - (c0[1] - a[1]) * r0) / den;
        if (t >= 0 && t <= 1 && u >= 0 && u <= 1 && Math.abs(t - 0.5) < bd) { bd = Math.abs(t - 0.5); best = [a[0] + t * r0, a[1] + t * r1]; } }
      return best;
    };
  }
  function contours(F, level, opts) {
    level = level || 0; opts = opts || {};
    const { nx, ny, v, x0, y0, dx } = F;
    const val = (i, j) => (i < 0 || j < 0 || i >= nx || j >= ny) ? 1 : v[j * nx + i];
    const segs = [];
    const P = (i, j) => [x0 + i * dx, y0 + j * dx];
    /* opts.cut(a, b): точка, где ребро сетки пересекает реку — граница сторон проходит по воде, а не посередине клетки */
    /* у края театра (клетки за маской) к реке не прижимаем: иначе между рекой и госграницей остаётся полоска чужого цвета */
    const insAt = p => { if (!F.inside) return true; const i = Math.round((p[0] - x0) / dx), j = Math.round((p[1] - y0) / dx); if (i < 1 || j < 1 || i >= nx - 1 || j >= ny - 1) return false; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (F.inside[(j + b) * nx + i + a] !== 1) return false; return true; };
    const lerp = (a, b, va, vb) => { if (opts.cut && (va < level) !== (vb < level) && insAt(a) && insAt(b)) { const x = opts.cut(a, b); if (x) return x; } const t = (level - va) / ((vb - va) || 1e-9); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
    for (let j = -1; j < ny; j++) for (let i = -1; i < nx; i++) {
      const a = val(i, j), b = val(i + 1, j), c = val(i + 1, j + 1), d = val(i, j + 1);
      const idx = (a < level ? 1 : 0) | (b < level ? 2 : 0) | (c < level ? 4 : 0) | (d < level ? 8 : 0);
      if (idx === 0 || idx === 15) continue;
      const pa = P(i, j), pb = P(i + 1, j), pc = P(i + 1, j + 1), pd = P(i, j + 1);
      const e = { b: lerp(pa, pb, a, b), r: lerp(pb, pc, b, c), t: lerp(pd, pc, d, c), l: lerp(pa, pd, a, d) };
      const add = (u, w) => segs.push([e[u], e[w]]);
      const ctr = (a + b + c + d) / 4;
      switch (idx) {
        case 1: case 14: add('l', 'b'); break;
        case 2: case 13: add('b', 'r'); break;
        case 3: case 12: add('l', 'r'); break;
        case 4: case 11: add('r', 't'); break;
        case 6: case 9: add('b', 't'); break;
        case 7: case 8: add('l', 't'); break;
        case 5: if (ctr < level) { add('l', 't'); add('b', 'r'); } else { add('l', 'b'); add('r', 't'); } break;
        case 10: if (ctr < level) { add('l', 'b'); add('r', 't'); } else { add('l', 't'); add('b', 'r'); } break;
      }
    }
    /* сшивка отрезков в кольца */
    const key = p => Math.round(p[0] * 1e5) + ',' + Math.round(p[1] * 1e5);
    const adj = new Map();
    segs.forEach((s, n) => { [0, 1].forEach(e => { const k = key(s[e]); if (!adj.has(k)) adj.set(k, []); adj.get(k).push(n); }); });
    const used = new Uint8Array(segs.length), rings = [];
    for (let n = 0; n < segs.length; n++) {
      if (used[n]) continue; used[n] = 1;
      const ring = [segs[n][0], segs[n][1]]; let tail = segs[n][1], guard = 0;
      while (guard++ < 200000) {
        const cand = (adj.get(key(tail)) || []).find(m => !used[m]); if (cand == null) break;
        used[cand] = 1; const s = segs[cand]; tail = key(s[0]) === key(tail) ? s[1] : s[0]; ring.push(tail);
        if (key(tail) === key(ring[0])) break;
      }
      if (ring.length > 3) rings.push(ring);
    }
    const out = rings.map(r => {
      const K = r.map(toKm); K.pop();
      if (K.length < 4) return null;
      if (Math.abs(sArea(K)) < (opts.minKm2 || 3)) return null;
      const S = smoothKeep(K, { closed: true, iter: opts.iter == null ? 1 : opts.iter, cornerDeg: 50 });
      return S.map(q => { const ll = toLL(q); return [r3(ll[0]), r3(ll[1])]; });
    }).filter(Boolean);
    return out;
  }

  /* ---------- снабжение по дорожному графу ---------- */
  function supply(layer, F, opts) {
    opts = opts || {};
    const M = layer.markers || {}, nodes = {};
    Object.values(M).forEach(m => { if (m && m.lon != null) nodes[m.id] = [m.lon, m.lat]; });
    Object.keys(WAYPOINTS).forEach(k => { if (!nodes[k]) nodes[k] = WAYPOINTS[k]; });
    const fronts = Object.values(layer.fronts || {}).filter(f => f && f.points && f.points.length > 1);
    /* выступы противника (точки линии, выпирающие в сторону правительства) — откуда бьёт огонь */
    const fire = [];
    fronts.forEach(f => {
      const P = (f.closed ? f.points : snapEnds(f.points)).map(toKm);
      for (let i = 0; i < P.length; i++) {
        const a = P[Math.max(0, i - 3)], b = P[Math.min(P.length - 1, i + 3)], p = P[i];
        let bulge = 0;
        if (a !== b) { const L = dist(a, b) || 1, nxv = -(b[1] - a[1]) / L, nyv = (b[0] - a[0]) / L; const off = (p[0] - a[0]) * nxv + (p[1] - a[1]) * nyv; const sgn = f.enemy_side === 'left' ? -1 : 1; bulge = Math.max(0, off * sgn); }
        fire.push({ p, bulge });
      }
    });
    const FIRE_R = 12;
    /* очаги сопротивления: через них ходят подвижные отряды противника — дорога под огнём, но не отрезана */
    const hot = Object.values(layer.zones || {}).filter(z => z && z.polygon && (z.status === 'active_desert_resistance' || z.status === 'contested'));
    const exposureAt = q => { let e = 0; fire.forEach(f => { const d = dist(q, f.p); if (d < FIRE_R * 1.6) e = Math.max(e, (1 - d / (FIRE_R * (1 + Math.min(f.bulge, 8) / 10))) * (1 + Math.min(f.bulge, 8) / 8)); }); return clamp(e, 0, 1.5); };
    const edges = ROADS.map(([a, b, kind]) => {
      if (!nodes[a] || !nodes[b]) return null;
      const path = [nodes[a], nodes[b]], km = dKm(path[0], path[1]);
      const cr = riverCrossings(path, { skipEndsKm: 2.5, totalKm: km, net: true });
      let worst = 1, exp = 0, enemy = false;
      const n = Math.max(2, Math.ceil(km / 3));
      for (let k = 1; k < n; k++) {
        const u = k / n, ll = [path[0][0] + (path[1][0] - path[0][0]) * u, path[0][1] + (path[1][1] - path[0][1]) * u];
        const s = F.sample(ll[0], ll[1]); worst = Math.min(worst, s); if (s < -0.06) enemy = true;
        exp = Math.max(exp, exposureAt(toKm(ll)), Math.abs(s) < 0.06 || hot.some(z => inRing(ll[0], ll[1], z.polygon)) ? 0.6 : 0);   /* спорная полоса — под огнём, но не отрезана */
      }
      let pen = 0, ford = false;
      cr.forEach(c => { const p = crossingPenalty(c, opts.date); pen += p; if (!c.via && c.cat <= 2) ford = true; });
      const status = enemy ? 'cut' : (ford ? 'cut' : exp > 0.55 ? 'under_fire' : exp > 0.25 ? 'exposed' : 'open');
      const cost = km * ROAD_W[kind] * (1 + pen) * (1 + 2 * exp);
      return { id: a + '—' + b, a, b, kind, path, km: Math.round(km), crossings: cr.map(c => ({ river: c.river, cat: c.cat, via: c.via ? c.via.name : 'вброд', at: c.at })), exposure: Math.round(exp * 100) / 100, status, cost };
    }).filter(Boolean);
    /* Дейкстра от баз снабжения */
    const run = (srcs, sideOk) => {
      const D = {}, prev = {}, maxExp = {}, Q = new Set(Object.keys(nodes));
      Object.keys(nodes).forEach(k => { D[k] = Infinity; maxExp[k] = 0; });
      srcs.forEach(s => { if (nodes[s]) D[s] = 0; });
      while (Q.size) {
        let u = null, best = Infinity; Q.forEach(k => { if (D[k] < best) { best = D[k]; u = k; } });
        if (u == null) break; Q.delete(u);
        edges.forEach(e => {
          if (e.status === 'cut' || !sideOk(e)) return;
          const w = e.a === u ? e.b : e.b === u ? e.a : null; if (!w || !Q.has(w)) return;
          const nd = D[u] + e.cost; if (nd < D[w]) { D[w] = nd; prev[w] = e; maxExp[w] = Math.max(maxExp[u], e.exposure); }
        });
      }
      return { D, prev, maxExp };
    };
    const gov = run(['dakar'], () => true);
    const out = {};
    Object.values(M).forEach(m => {
      if (!m || m.status !== 'gov' || m.kind === 'base' || m.kind === 'institution' || m.kind === 'foreign' || m.kind === 'offmap' || m.kind === 'event' || m.kind === 'clash') return;
      const reach = isFinite(gov.D[m.id]);
      const via = []; let k = m.id, g = 0; while (gov.prev[k] && g++ < 60) { const e = gov.prev[k]; via.unshift(e.id); k = e.a === k ? e.b : e.a; }
      const exp = gov.maxExp[m.id] || 0;
      out[m.id] = { status: !reach ? 'cut' : exp > 0.55 ? 'under_fire' : exp > 0.25 ? 'threatened' : 'ok', via, exposure: Math.round(exp * 100) / 100, cost: reach ? Math.round(gov.D[m.id]) : null };
    });
    return { edges, nodes: out };
  }

  /* ---------- города: оперативные дуги и бои в застройке ---------- */
  function cityContacts(layer, F) {
    const M = layer.markers || {}, fronts = Object.values(layer.fronts || {}).filter(f => f && f.points && f.points.length > 1), out = [];
    Object.values(M).forEach(m => {
      if (!m || m.lon == null || m.kind === 'event' || m.kind === 'clash' || m.kind === 'base' || m.kind === 'institution' || m.status === 'foreign') return;
      const t = tierOf(m); if (t > 3) return;
      const R = TIER_R[t], c = toKm([m.lon, m.lat]);
      let dmin = 1e9; const angs = [];
      fronts.forEach(f => {
        const D = displayLine(f), S = subdivide((f.closed ? D.concat([D[0]]) : D).map(toKm), 1);
        S.forEach(q => { const d = dist(q, c); if (d < dmin) dmin = d; if (d < R * 2.2) angs.push(Math.atan2(q[1] - c[1], q[0] - c[0])); });
      });
      if (dmin > R * 1.8 || !angs.length) return;
      /* угловой сектор, где проходит линия */
      angs.sort((a, b) => a - b); let gap = 0, gi = 0;
      for (let i = 0; i < angs.length; i++) { const g = (i === angs.length - 1 ? angs[0] + 2 * Math.PI : angs[i + 1]) - angs[i]; if (g > gap) { gap = g; gi = i; } }
      let a0 = angs[(gi + 1) % angs.length], a1 = angs[gi]; if (a1 < a0) a1 += 2 * Math.PI;
      const pad = 0.22; a0 -= pad; a1 += pad; if (a1 - a0 > 2 * Math.PI * 0.85) { a0 = 0; a1 = 2 * Math.PI * 0.85; }
      /* уличные бои — только при штурме или когда линия прошла через ядро города; пригородные — при активных боях у окраин */
      const fighting = m.situation === 'active' || m.situation === 'assault';
      const state = (m.situation === 'assault' || (dmin < R * 0.3 && fighting)) ? 'urban' : (fighting && dmin < R) ? 'suburban' : 'contact';
      out.push({ id: m.id, name: m.name, tier: t, tier_txt: TIER_TXT[t], dist_km: Math.round(dmin * 10) / 10, r_km: R, state, arc: [a0, a1], lon: m.lon, lat: m.lat, side: m.status });
    });
    return out;
  }

  /* ---------- участки линии: статус в точке ---------- */
  function sectorInfo(f, ll) {
    const pr = projectT(f, ll), s = sectorAt(f, pr.t) || {};
    const P = f.points; let ci = 0, bd = 1e9; P.forEach((p, i) => { const d = dKm(p, ll); if (d < bd) { bd = d; ci = i; } });
    const a = P[Math.max(0, ci - 1)], b = P[Math.min(P.length - 1, ci + 1)];
    return { t: pr.t, intel: s.intel || intelOfConf(P[ci][2]), density: s.density, fire: s.fire, stability: s.stability, breach: !!s.breach, note: s.note || '', river: a && b ? riverLine(a, b) : null };
  }

  /* ---------- проверка цветов: противник и потеря связи — не жёлтые ---------- */
  function hue(hex) {
    const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(hex) || /rgba?\((\d+),\s*(\d+),\s*(\d+)/i.exec(hex); if (!m) return null;
    const [r, g, b] = (m[1].length === 2 && /^#/.test(hex) ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [+m[1], +m[2], +m[3]]).map(x => x / 255);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (d < 0.04) return { h: null, s: 0 };
    let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360;
    return { h, s: d / (1 - Math.abs(mx + mn - 1) || 1) };
  }
  const isYellow = col => { const x = hue(col); return !!(x && x.h != null && x.s > 0.18 && x.h >= 38 && x.h <= 70); };

  return {
    configure, cfg: () => CFG, toKm, toLL, dKm,
    INTEL, INTEL_TXT, intelOfConf, TIER_TXT, TIER_R, tierOf, word3, CROSSINGS, RIVER_EXTRA, CAT_TXT, rainy,
    subdivide, smoothKeep, sanitizeOpen, sanitizeRing, selfIntersects, normalize, pushSalient, projectT, sectorAt, intelAt, sectorInfo,
    snapEnds, displayLine, enemyPolygon, orient, sideVote, ringHas, simplify, buildField, contours, netRiverCut, riverCrossings, attackCost, roadAlong, riverLine, supply, cityContacts, isYellow, hue, lineKm, packPt
  };
})();
if (typeof module !== 'undefined') module.exports = FrontModel;

'use strict';
/* ============================================================
   mappatch.js — контракт map_patch: валидация, применение, diff хода.

   map_patch = {
     truth: { political: <P>, unite: <U>, friction: [...] },   // как есть (видит только ведущий)
     known: { political: <P>, unite: <U>, friction: [...] }    // что дошло до штаба
   }
   (также принимается map_patch.political.{truth,known} / map_patch.unite.{truth,known},
    плоский патч в truth/known — считается political, и старые truth_map/known_map)

   <P> political:
     fronts:             [{ id, op, name, points:[[lon,lat,conf]], enemy_side:'left'|'right', closed, inside:'enemy'|'gov',
                            sectors:[{ t0,t1, name, intel:'CONFIRMED'|'RUMOR_OR_INTEL'|'HIDDEN', density, fire, stability, breach, note }], note }]
                         свободные линии соприкосновения (front.js); после применения — санация, «бабочки» → котлы (<id>_pocketN)
     front_ops:          [{ line, op:'push', at:[lon,lat], to:[lon,lat], width_km, profile:'tongue'|'broad', breach }]
                         локальное вклинение/отход; глубина ограничена шагом времени; реки без переправы → плацдарм
     intel_arcs (known): [{ id, op, from:[lon,lat], bearing_deg, spread_deg, range_km, conf ≤ 0.7, report (обязателен), label }]
     frontline:          { points:[[lon,lat,conf]], note } — старый формат, = fronts[id='se']
     occupied_zones:     [{ id, op, name, status(+active_desert_resistance), forces_own, forces_enemy, clashes, comms, shape:'behind_front'|'polygon'|'circle', polygon|center+radius_km, hatch, conf, source }]
     markers:            [{ id, op, name, lon, lat, kind(+clash), status, situation(+blockade|assault), conf, report, note,
                            forces_own, forces_enemy, blockade:'full'|'partial'|'none', clashes, comms:'ok'|'slow'|'cut' }]
     routes_or_vectors:  [{ id, op, kind, path, conf, label, report }]
     corridors:          [{ id, op, name, kind, path, status, conf, note }]
     regions:            [{ id, status, status_text, conf, power:{prefect,garrison,notables,unite}, supply, mood, summary }]
     intel_note
   <U> unite:
     cells:     [{ id, op, name, kind:'cell'|'elder'|'safehouse'|'leak'|'break', lon, lat, region, status, link, risk, conf, faction, politics, note, report }]
     routes:    [{ id, op, name, path, status, cargo:'couriers'|'ammo'|'both', window, risk, conf, note }]
     influence: [{ id, op, name, holder, region|center+radius_km|polygon, intensity, conf, note }]
     blind:     [{ id, op, name, region|center+radius_km|polygon, conf, note }]
   friction:    [{ id, op, name, lon, lat, radius_km, conf, note }]
   op: 'upsert' (по умолчанию) | 'remove'.  conf — 0..1 (достоверность), risk — 0..1.
   ============================================================ */

const MP_ENUM = {
  mkKind: ['capital', 'city', 'garrison', 'hq', 'post', 'outpost', 'crossing', 'event', 'foreign', 'clash', 'base', 'institution', 'hotspot', 'offmap'],
  iniKind: ['diplomatic', 'economic', 'military', 'covert'],
  iniStatus: ['new', 'active', 'answered', 'expired'],
  npStatus: ['calm', 'tense', 'hostile', 'unknown'],
  channel: ['none', 'embassy', 'trade', 'covert'],
  mkStatus: ['gov', 'contested', 'enemy', 'unknown', 'foreign'],
  situation: ['active', 'threat', 'quiet', 'talks', 'blockade', 'assault'],
  blockade: ['full', 'partial', 'none'],
  comms: ['ok', 'slow', 'cut'],
  cargo: ['couriers', 'ammo', 'both'],
  zStatus: ['controlled', 'occupied', 'contested', 'uncertain', 'active_desert_resistance'],
  zHatch: ['diag', 'cross', 'dots', 'none'],
  vKind: ['threat', 'supply', 'move', 'retreat'],
  corKind: ['road', 'rail', 'ferry', 'river'],
  corStatus: ['open', 'threatened', 'cut', 'unknown'],
  cellKind: ['cell', 'elder', 'safehouse', 'leak', 'break'],
  cellStatus: ['active', 'dormant', 'compromised', 'lost', 'unknown'],
  link: ['ok', 'slow', 'cut'],
  routeStatus: ['ok', 'slow', 'watched', 'cut'],
  holder: ['elders', 'youth', 'pragmatists', 'contested'],
  regStatus: ['controlled', 'partly', 'contested', 'lost', 'unknown']
};
const MP_CONTROLLER = { gov: 'gov', government: 'gov', enemy: 'enemy', contested: 'contested', unknown: 'unknown' };
const MP_REGIONS = ['capvert', 'thies', 'diourbel', 'fleuve', 'sinesaloum', 'casamance', 'oriental'];
const MP_WORD = {
  gov: 'правительство', contested: 'спорно', enemy: 'противник', unknown: 'неясно', foreign: 'иностранное',
  active: 'активна', dormant: 'спит', compromised: 'раскрыта', lost: 'потеряна',
  ok: 'норма', slow: 'медленно', watched: 'под наблюдением', cut: 'прервано',
  open: 'открыт', threatened: 'под угрозой', controlled: 'под контролем', occupied: 'занято', uncertain: 'неясно', partly: 'частично',
  quiet: 'затишье', threat: 'угроза', talks: 'переговоры', blockade: 'блокада', assault: 'штурм', full: 'полная', none: 'нет',
  active_desert_resistance: 'бои в пустыне', calm: 'спокойно', tense: 'напряжённо', hostile: 'враждебно', new: 'новая', answered: 'отвечено', expired: 'истекла'
};
const mpOkLL = (lon, lat) => isNum(lon) && isNum(lat) && lon >= -30 && lon <= 62 && lat >= -40 && lat <= 42;
const mpConf = c => isNum(c) ? Math.round(clamp(c, 0, 1) * 100) / 100 : undefined;
const mpStr = (v, n) => String(v == null ? '' : v).slice(0, n || 60);
function mpPath(arr, min, max, withConf) {
  if (!Array.isArray(arr) || arr.length < min || arr.length > max) return null;
  const out = [];
  for (const p of arr) {
    if (!Array.isArray(p) || !mpOkLL(p[0], p[1])) return null;
    const q = [Math.round(p[0] * 1000) / 1000, Math.round(p[1] * 1000) / 1000];
    if (withConf) q.push(isNum(p[2]) ? mpConf(p[2]) : 0.8);
    out.push(q);
  }
  return out;
}
function mpMid(path) { if (!path || !path.length) return null; const p = path[Math.floor(path.length / 2)]; return [p[0], p[1]]; }
function mpCentroid(poly) { if (!poly || !poly.length) return null; let x = 0, y = 0; poly.forEach(p => { x += p[0]; y += p[1]; }); return [x / poly.length, y / poly.length]; }

/* общие поля формы: region | center+radius_km | polygon */
function mpShape(t, s) {
  if (MP_REGIONS.includes(s.region)) { t.region = s.region; delete t.center; delete t.polygon; }
  if (Array.isArray(s.center) && mpOkLL(s.center[0], s.center[1])) { t.center = [s.center[0], s.center[1]]; t.radius_km = isNum(s.radius_km) ? clamp(s.radius_km, 1, 400) : (t.radius_km || 20); delete t.region; delete t.polygon; }
  else if (isNum(s.radius_km) && t.center) t.radius_km = clamp(s.radius_km, 1, 400);
  if (s.polygon) { const p = mpPath(s.polygon, 3, 60, false); if (p) { t.polygon = p; delete t.region; delete t.center; } }
}
function mpHasShape(t) { return !!(t.region || t.center || t.polygon); }

/* описание коллекций: поля, проверка, позиция для diff */
const MP_SPEC = {
  zone: {
    fields: { forces_own: ['str', 160], forces_enemy: ['str', 160], blockade: ['enum', 'blockade'], clashes: ['num', 0, 99], comms: ['enum', 'comms'], name: ['str', 60], status: ['enum', 'zStatus'], hatch: ['enum', 'zHatch'], conf: ['conf'], source: ['str', 80], note: ['str', 300] },
    extra(t, s) {
      /* зоны — только свободные контуры: «за рубежом» считает поле контроля, круги и области не принимаются */
      if (s.shape === 'behind_front' || s.center || s.region) { S.hidden_log.push({ t: S.clock, what: 'Зона «' + t.id + '»: форма ' + (s.region ? 'по области' : s.center ? 'круг' : 'behind_front') + ' не принимается — контроль задаётся линиями фронта (fronts/front_ops) или контуром polygon.' }); }
      if (s.polygon) { const p = mpPath(s.polygon, 3, 80, false); if (p) { t.polygon = p; t.shape = 'polygon'; } }
      delete t.center; delete t.region;
      return !!t.polygon;
    },
    base: { status: 'occupied', hatch: 'diag' },
    pos: t => t.center || mpCentroid(t.polygon)
  },
  marker: {
    fields: { forces_own: ['str', 160], forces_enemy: ['str', 160], blockade: ['enum', 'blockade'], clashes: ['num', 0, 99], comms: ['enum', 'comms'], name: ['str', 60], kind: ['enum', 'mkKind'], status: ['enum', 'mkStatus'], situation: ['enum', 'situation'], conf: ['conf'], report: ['str', 140], note: ['str', 300], iso: ['iso'] },
    needLL: true, base: { kind: 'event', status: 'unknown', situation: 'quiet' }, pos: t => [t.lon, t.lat]
  },
  vector: {
    fields: { kind: ['enum', 'vKind'], conf: ['conf'], label: ['str', 80], report: ['str', 140] },
    path: [2, 12], base: { kind: 'threat' }, pos: t => mpMid(t.path)
  },
  corridor: {
    fields: { name: ['str', 80], kind: ['enum', 'corKind'], status: ['enum', 'corStatus'], conf: ['conf'], note: ['str', 300] },
    path: [2, 24], base: { kind: 'road', status: 'open' }, pos: t => mpMid(t.path)
  },
  cell: {
    fields: { name: ['str', 60], kind: ['enum', 'cellKind'], status: ['enum', 'cellStatus'], link: ['enum', 'link'], risk: ['conf'], conf: ['conf'], faction: ['str', 60], politics: ['str', 300], note: ['str', 300], report: ['str', 140], region: ['region'] },
    needLL: true, base: { kind: 'cell', status: 'unknown', link: 'ok', risk: 0.3 }, pos: t => [t.lon, t.lat]
  },
  route: {
    fields: { name: ['str', 80], status: ['enum', 'routeStatus'], cargo: ['enum', 'cargo'], window: ['str', 120], risk: ['conf'], conf: ['conf'], note: ['str', 300] },
    path: [2, 16], base: { status: 'ok', risk: 0.2 }, pos: t => mpMid(t.path)
  },
  influence: {
    fields: { name: ['str', 80], holder: ['enum', 'holder'], intensity: ['conf'], conf: ['conf'], note: ['str', 300] },
    shape: true, base: { holder: 'contested', intensity: 0.4 }, pos: t => t.center || mpCentroid(t.polygon)
  },
  blind: {
    fields: { name: ['str', 80], conf: ['conf'], note: ['str', 300] },
    shape: true, base: {}, pos: t => t.center || mpCentroid(t.polygon)
  },
  initiative: {
    fields: { title: ['str', 120], text: ['str', 400], kind: ['enum', 'iniKind'], status: ['enum', 'iniStatus'], conf: ['conf'], from: ['iso'], report: ['str', 140] },
    base: { kind: 'diplomatic', status: 'new' },
    extra(t, s) { if (Array.isArray(s.origin) && mpOkLL(s.origin[0], s.origin[1])) t.origin = [s.origin[0], s.origin[1]]; if (!t.turn) t.turn = S.turn; return !!(t.origin && t.title); },
    pos: t => t.origin
  },
  nprov: {
    fields: { status: ['enum', 'npStatus'], pressure: ['conf'], note: ['str', 300], conf: ['conf'] },
    base: { status: 'unknown', pressure: 0.2 }, pos: () => null
  },
  friction: {
    fields: { name: ['str', 80], conf: ['conf'], note: ['str', 300], radius_km: ['num', 1, 200] },
    needLL: true, base: { radius_km: 10 }, pos: t => [t.lon, t.lat]
  }
};

function mpSetFields(t, s, fields) {
  for (const k of Object.keys(fields)) {
    if (s[k] === undefined) continue;
    const f = fields[k], v = s[k];
    if (f[0] === 'str') { if (typeof v === 'string') t[k] = v.slice(0, f[1]); }
    else if (f[0] === 'enum') { if (MP_ENUM[f[1]].includes(v)) t[k] = v; }
    else if (f[0] === 'conf') { if (isNum(v)) t[k] = mpConf(v); }
    else if (f[0] === 'num') { if (isNum(v)) t[k] = clamp(v, f[1], f[2]); }
    else if (f[0] === 'region') { if (MP_REGIONS.includes(v)) t[k] = v; }
    else if (f[0] === 'iso') { if (/^[A-Z]{3}$/.test(v)) t[k] = v; }
  }
}
function mpSummary(before, after) {
  if (!before) return 'новое';
  const parts = [];
  ['status', 'situation', 'link', 'holder', 'blockade', 'comms', 'pressure_word'].forEach(k => {
    if (after[k] !== undefined && before[k] !== after[k]) parts.push((MP_WORD[before[k]] || before[k] || '—') + ' → ' + (MP_WORD[after[k]] || after[k]));
  });
  ['conf', 'risk', 'intensity'].forEach(k => {
    if (isNum(after[k]) && isNum(before[k]) && Math.abs(after[k] - before[k]) >= 0.1) {
      const w = { conf: 'достоверность', risk: 'риск', intensity: 'влияние' }[k];
      parts.push(w + ' ' + (after[k] > before[k] ? '↑' : '↓'));
    }
  });
  if (before.lon !== undefined && (before.lon !== after.lon || before.lat !== after.lat)) parts.push('сдвиг на карте');
  if (before.path && after.path && JSON.stringify(before.path) !== JSON.stringify(after.path)) parts.push('маршрут изменён');
  return parts.join('; ') || 'уточнено';
}

/* применение одной коллекции */
function mpApplyColl(store, items, type, layer, ch, limit) {
  const spec = MP_SPEC[type];
  (Array.isArray(items) ? items : []).slice(0, limit || 30).forEach(s => {
    if (!s || !safeKey(String(s.id || ''))) return;
    const id = s.id, key = layer + ':' + type + ':' + id;
    if (s.op === 'remove') {
      const old = store[id];
      if (old) { delete store[id]; const pos = spec.pos(old); ch.push({ key, layer, type, id, label: old.name || old.label || id, summary: 'снято с карты', lon: pos && pos[0], lat: pos && pos[1], removed: true }); }
      return;
    }
    if (s.controller && MP_CONTROLLER[s.controller] && !s.status) s = Object.assign({}, s, { status: MP_CONTROLLER[s.controller] });
    s = mpLockFilter(layer, type, id, s);
    if (MP_DEFER && isNum(s.delay_h) && s.delay_h > 0) { mpDefer(layer, type, s); return; }
    const before = store[id] ? clone(store[id]) : null;
    const t = store[id] ? store[id] : Object.assign({ id }, clone(spec.base));
    if (spec.needLL) {
      if (mpOkLL(s.lon, s.lat)) { t.lon = s.lon; t.lat = s.lat; }
      if (!mpOkLL(t.lon, t.lat)) return;
    }
    if (spec.path && s.path) { const p = mpPath(s.path, spec.path[0], spec.path[1], false); if (p) t.path = p; }
    if (spec.path && !t.path) return;
    mpSetFields(t, s, spec.fields);
    if (spec.shape) { mpShape(t, s); if (!mpHasShape(t)) return; }
    if (spec.extra && !spec.extra(t, s)) return;
    if (!t.name && s.name) t.name = mpStr(s.name);
    if (t.status && (type === 'marker')) t.controller = t.status === 'foreign' ? 'foreign' : t.status;
    t.upd = S.turn;
    store[id] = t;
    const pos = spec.pos(t);
    ch.push({ key, layer, type, id, label: t.name || t.label || t.title || id, summary: mpSummary(before, t), lon: pos && pos[0], lat: pos && pos[1], from: before && before.lon !== undefined ? [before.lon, before.lat] : null });
  });
}

/* ---------- свободный фронт ---------- */
const MP_STEP_KM = { hour: 6, day: 25, week: 60, month: 140, year: 600 };
const mpMaxShiftKm = () => MP_STEP_KM[(S && S.lastStep) || 'day'] || 25;
const mpFrontReady = () => typeof FrontModel !== 'undefined' && !!FrontModel.cfg();
const mpAssault = () => { const tm = ((S.world_truth.map.political || {}).markers || {}).saint_louis; return !!(tm && tm.situation === 'assault'); };
function mpSector(x) {
  if (!x || typeof x !== 'object' || !isNum(x.t0) || !isNum(x.t1)) return null;
  const o = { t0: clamp(Math.min(x.t0, x.t1), 0, 1), t1: clamp(Math.max(x.t0, x.t1), 0, 1) };
  if (typeof x.name === 'string') o.name = x.name.slice(0, 60);
  if (FrontModel.INTEL.includes(x.intel)) o.intel = x.intel;
  ['density', 'fire', 'stability'].forEach(k => { if (isNum(x[k])) o[k] = mpConf(x[k]); });
  if (x.breach != null) o.breach = !!x.breach;
  if (typeof x.note === 'string') o.note = x.note.slice(0, 140);
  return o;
}
/* запрет «телепортации»: точка новой линии не уходит от старой дальше, чем позволяет шаг времени */
function mpCapShift(oldPts, pts, maxKm) {
  /* несколько проходов: после ограничения соседние точки могут разойтись у угла старой линии */
  let r = mpCapShift1(oldPts, pts, maxKm), total = r.capped;
  for (let k = 0; k < 8 && r.capped; k++) { r = mpCapShift1(oldPts, r.pts, maxKm); }
  return { pts: r.pts, capped: total };
}
function mpCapShift1(oldPts, pts, maxKm) {
  const O = oldPts.map(FrontModel.toKm); let capped = 0;
  /* сначала субдивайд: иначе отрезок между двумя ограниченными вершинами может срезать угол старой линии */
  const dense = FrontModel.subdivide(pts.map(p => { const q = FrontModel.toKm(p); q[2] = p[2] == null ? 1 : p[2]; if (p[3] === 1) q.sharp = true; return q; }), 1.5).map(FrontModel.packPt);
  const out = dense.map(p => {
    const q = FrontModel.toKm(p); let best = null, bd = 1e9;
    for (let i = 0; i < O.length - 1; i++) {
      const a = O[i], b = O[i + 1], vx = b[0] - a[0], vy = b[1] - a[1], L2 = vx * vx + vy * vy, u = L2 ? clamp(((q[0] - a[0]) * vx + (q[1] - a[1]) * vy) / L2, 0, 1) : 0;
      const c = [a[0] + vx * u, a[1] + vy * u], d = Math.hypot(q[0] - c[0], q[1] - c[1]); if (d < bd) { bd = d; best = c; }
    }
    if (!best || bd <= maxKm) return p;
    capped++; const k = maxKm / bd, ll = FrontModel.toLL([best[0] + (q[0] - best[0]) * k, best[1] + (q[1] - best[1]) * k]);
    const o = [Math.round(ll[0] * 1000) / 1000, Math.round(ll[1] * 1000) / 1000]; if (p.length > 2) o.push(p[2]); if (p[3]) o.push(p[3]); return o;
  });
  return { pts: out, capped };
}
function mpCommitFront(pol, id, old, t, ch, summary) {
  const notes = [];
  if (old && old.points && !t.closed && !old.closed) {
    const c = mpCapShift(old.points, t.points, mpMaxShiftKm()); t.points = c.pts;
    if (c.capped) { notes.push('сдвиг ограничен ' + mpMaxShiftKm() + ' км за ход'); S.hidden_log.push({ t: S.clock, what: 'Рубеж «' + id + '»: ' + c.capped + ' точек сдвинуты дальше ' + mpMaxShiftKm() + ' км за ход — ограничено (запрет «телепортации» границы).' }); }
  }
  /* сторона противника сверяется с узлами: линия в обратном направлении не должна «выворачивать» карту */
  if (mpFrontReady() && !t.closed) { const o = FrontModel.orient(t, pol.markers); if (o !== t) { notes.push('сторона противника исправлена по узлам'); S.hidden_log.push({ t: S.clock, what: 'Рубеж «' + id + '»: направление линии не совпадало со стороной противника — исправлено по узлам.' }); t = o; } }
  const n = mpFrontReady() ? FrontModel.normalize(t) : { line: t, pockets: [], removed: 0 };
  /* петля считается котлом, только если внутри есть узел окружённой стороны или ведущий прямо объявил окружение; иначе это складка линии */
  if (n.pockets.length) n.pockets = n.pockets.filter(pk => {
    const ring = pk.points.map(q => [q[0], q[1]]), want = pk.inside === 'enemy' ? 'enemy' : 'gov';
    const real = t.encircle === true || Object.values(pol.markers || {}).some(m => m && m.status === want && typeof m.lon === 'number' && FrontModel.ringHas(ring, [m.lon, m.lat]));
    if (!real) { n.removed++; S.hidden_log.push({ t: S.clock, what: 'Рубеж «' + id + '»: складка линии без окружённых узлов убрана (не котёл).' }); }
    return real;
  });
  /* канон: Сен-Луи остаётся на стороне противника, пока штурм не начат */
  if (id === 'stl' && mpFrontReady() && !mpAssault()) {
    const ring = FrontModel.enemyPolygon(n.line), c = SCENARIO_PACK.north_node;
    let inside = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > c.lat) !== (b[1] > c.lat) && c.lon < (b[0] - a[0]) * (c.lat - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside; }
    if (!inside) { S.hidden_log.push({ t: S.clock, what: 'Инвариант сценария: блокадный рубеж «stl» перенесён за Сен-Луи без штурма — отклонено.' }); return; }
  }
  if (n.removed) notes.push('санация: убрано петель ' + n.removed);
  n.line.upd = S.turn; n.line.by_grid = false;   /* линию меняли — после хода она строится заново по карте контроля */
  pol.fronts[id] = n.line;
  Object.keys(pol.fronts).filter(k => k.indexOf(id + '_pocket') === 0).forEach(k => delete pol.fronts[k]);
  n.pockets.forEach(pk => {
    pk.upd = S.turn; pol.fronts[pk.id] = pk;
    const m = pk.points[Math.floor(pk.points.length / 2)];
    ch.push({ key: 'political:front:' + pk.id, layer: 'political', type: 'front', id: pk.id, label: pk.name, summary: 'образовался котёл ≈' + pk.area_km2 + ' км²', lon: m[0], lat: m[1] });
    S.hidden_log.push({ t: S.clock, what: 'Рубеж «' + id + '»: петля при вклинении разрешена как котёл (' + (pk.inside === 'enemy' ? 'окружён противник' : 'окружены наши') + ', ≈' + pk.area_km2 + ' км²).' });
  });
  const prev = old && JSON.stringify(old.points);
  if (prev !== JSON.stringify(n.line.points) || summary) {
    const m = mpMid(n.line.points);
    ch.push({ key: 'political:front:' + id, layer: 'political', type: 'front', id, label: n.line.name || 'Линия соприкосновения', summary: [summary || (old ? 'рубеж сдвинут или уточнён' : 'новая линия')].concat(notes).join(' · '), lon: m && m[0], lat: m && m[1] });
  }
}
function mpGmOp(o) { o.max_km = mpMaxShiftKm(); S.gm_ops = (S.gm_ops || []).concat([o]).slice(-24); }
function mpApplyFronts(pol, p, known, ch) {
  pol.fronts = pol.fronts || {};
  const list = [];
  if (p.frontline && typeof p.frontline === 'object') list.push(Object.assign({ id: 'se' }, p.frontline));
  if (Array.isArray(p.fronts)) list.push(...p.fronts.slice(0, 6));
  else if (p.fronts && typeof p.fronts === 'object') Object.keys(p.fronts).slice(0, 6).forEach(k => list.push(Object.assign({ id: k }, p.fronts[k])));
  list.forEach(s => {
    if (!s || typeof s.id !== 'string' || !/^[a-z0-9_]{1,32}$/i.test(s.id)) return;
    const id = s.id, old = pol.fronts[id];
    if (s.op === 'remove') {
      if (!old) return;
      if (id === 'stl' && !mpAssault()) { S.hidden_log.push({ t: S.clock, what: 'Инвариант сценария: снятие блокадного рубежа Сен-Луи без штурма отклонено.' }); return; }
      delete pol.fronts[id]; ch.push({ key: 'political:front:' + id, layer: 'political', type: 'front', id, label: old.name || id, summary: 'линия снята', removed: true }); return;
    }
    const t = old ? clone(old) : { id, enemy_side: 'right', sectors: [] };
    if (s.points) { const pts = mpPath(s.points, 2, 120, true); if (!pts) return; t.points = pts; }
    if (s.enemy_side === 'left' || s.enemy_side === 'right') t.enemy_side = s.enemy_side;
    if (typeof s.closed === 'boolean') t.closed = s.closed;
    if (s.inside === 'enemy' || s.inside === 'gov') t.inside = s.inside;
    if (typeof s.name === 'string') t.name = s.name.slice(0, 60);
    if (typeof s.note === 'string') t.note = s.note.slice(0, 200);
    if (Array.isArray(s.sectors)) t.sectors = s.sectors.map(mpSector).filter(Boolean).slice(0, 12);
    if (!t.points) return;
    if (!known && s.points && !t.closed && !(old && JSON.stringify(old.points) === JSON.stringify(t.points))) mpGmOp({ kind: 'line', points: t.points.map(q => [q[0], q[1]]) });
    mpCommitFront(pol, id, old, t, ch, null);
  });
  /* локальные операции: вклинение, отход, прорыв */
  (Array.isArray(p.front_ops) ? p.front_ops.slice(0, 6) : []).forEach(op => {
    if (!op || !mpFrontReady()) return;
    if (!Array.isArray(op.to) || !mpOkLL(op.to[0], op.to[1])) return;
    /* имена линий после ходов меняются (их строит карта): если такой нет — берём ближайшую к месту удара */
    const f = pol.fronts[op.line] || Object.values(pol.fronts).filter(x => x && !x.closed && x.points && x.points.length > 1).map(x => [x, FrontModel.projectT(x, op.at || op.to).d_km]).sort((x, y) => x[1] - y[1]).map(x => x[0])[0]; if (!f) return;
    if (op.line === 'stl' && !mpAssault() && FrontModel.dKm(op.to, [SCENARIO_PACK.north_node.lon, SCENARIO_PACK.north_node.lat]) < 6) { S.hidden_log.push({ t: S.clock, what: 'Инвариант сценария: вклинение в Сен-Луи без штурма отклонено.' }); return; }
    const at = Array.isArray(op.at) && mpOkLL(op.at[0], op.at[1]) ? op.at : null;
    /* глубина за ход ограничена */
    let to = op.to; const from = at || to, maxKm = mpMaxShiftKm();
    const pr = FrontModel.projectT(f, from);
    const cur = (() => { const P = FrontModel.lineKm(f, 1.5), q = FrontModel.toKm(from); let b = P[0], bd = 1e9; P.forEach(x => { const d = Math.hypot(x[0] - q[0], x[1] - q[1]); if (d < bd) { bd = d; b = x; } }); return FrontModel.toLL(b); })();
    const dd = FrontModel.dKm(cur, to); if (dd > maxKm) { const k = maxKm / dd; to = [cur[0] + (to[0] - cur[0]) * k, cur[1] + (to[1] - cur[1]) * k]; }
    const r = FrontModel.pushSalient(f, { at, to, width_km: isNum(op.width_km) ? clamp(op.width_km, 3, 80) : null, profile: op.profile === 'broad' ? 'broad' : 'tongue', date: S.clock, bridgehead_ok: !!op.bridgehead_ok, terrain_ok: !!op.terrain_ok });
    if (!known) { const D = Math.max(0.1, FrontModel.dKm(cur, to)), k = isNum(r.depth_km) && r.depth_km > 0 ? Math.min(1, r.depth_km / D) : 1; mpGmOp({ kind: 'push', at: cur, to: [cur[0] + (to[0] - cur[0]) * k, cur[1] + (to[1] - cur[1]) * k], width_km: op.width_km, profile: op.profile }); }
    const t = clone(f); t.points = r.ptsKm.map(FrontModel.packPt);
    if (op.breach) { const sec = FrontModel.sectorAt(t, pr.t); if (sec) { sec.breach = true; sec.fire = Math.max(sec.fire || 0, 0.7); sec.stability = Math.min(sec.stability == null ? 0.5 : sec.stability, 0.25); } }
    const rv = r.cost.crossings.map(c => 'р. ' + c.river + ' (' + (c.via ? c.via.name : 'вброд') + ', штраф ' + c.penalty + ')').join(', ');
    const summary = 'вклинение ' + r.depth_km + ' км' + (rv ? ' · ' + rv : '') + (r.limited && r.limited.river ? ' · форсирование: плацдарм ' + r.limited.depth_km + ' км за рекой' : '') + (r.limited && r.limited.terrain_move ? ' · местность: проходимость ×' + r.limited.terrain_move + ', шаг ' + r.limited.terrain_depth_km + ' км' : '');
    if (r.cost.road && r.cost.road.share >= 0.5) S.hidden_log.push({ t: S.clock, what: 'Рубеж «' + f.id + '»: удар вдоль ' + (r.cost.road.kind === 'rail' ? 'железной дороги' : 'дороги') + ' (' + Math.round(r.cost.road.share * 100) + '% пути); сила ×' + r.cost.strength + '.' });
    if (r.cost.crossings.length) S.hidden_log.push({ t: S.clock, what: 'Рубеж «' + f.id + '»: удар через ' + rv + '; сила удара ×' + r.cost.strength + (r.limited && r.limited.river ? '; без переправы продвижение остановлено на плацдарме' : '') + '.' });
    if (r.cost.terrain && r.cost.terrain.target) S.hidden_log.push({ t: S.clock, what: 'Рубеж «' + f.id + '»: местность цели — ' + r.cost.terrain.target.biome + ', ' + r.cost.terrain.target.relief + '; проходимость ×' + r.cost.terrain.move + ', атака ' + r.cost.terrain.atk + ', оборона +' + r.cost.terrain.def + (r.limited && r.limited.terrain_move ? '; шаг ограничен местностью до ' + r.limited.terrain_depth_km + ' км' : '') });
    mpCommitFront(pol, f.id, f, t, ch, summary);
    S.lastFrontOps = (S.lastFrontOps || []).concat([{ line: f.id, depth_km: r.depth_km, cost: r.cost, limited: r.limited }]).slice(-12);
  });
  /* оценочные дуги разведки — только с триггером-донесением */
  if (known && Array.isArray(p.intel_arcs)) {
    pol.intel_arcs = pol.intel_arcs || {};
    p.intel_arcs.slice(0, 6).forEach(a => {
      if (!a || typeof a.id !== 'string' || !/^[a-z0-9_]{1,32}$/i.test(a.id)) return;
      if (a.op === 'remove') { if (pol.intel_arcs[a.id]) { delete pol.intel_arcs[a.id]; ch.push({ key: 'political:intel:' + a.id, layer: 'political', type: 'intel', id: a.id, label: 'оценка разведки', summary: 'снята', removed: true }); } return; }
      const o = Object.assign({}, pol.intel_arcs[a.id] || { id: a.id });
      if (Array.isArray(a.from) && mpOkLL(a.from[0], a.from[1])) o.from = [a.from[0], a.from[1]];
      if (isNum(a.bearing_deg)) o.bearing_deg = ((a.bearing_deg % 360) + 360) % 360;
      if (isNum(a.spread_deg)) o.spread_deg = clamp(a.spread_deg, 10, 120);
      if (isNum(a.range_km)) o.range_km = clamp(a.range_km, 5, 120);
      if (isNum(a.conf)) o.conf = Math.min(0.7, mpConf(a.conf));
      if (typeof a.label === 'string') o.label = a.label.slice(0, 80);
      if (typeof a.report === 'string') o.report = a.report.slice(0, 160);
      if (!o.from || !o.report || o.report.length < 4) { S.hidden_log.push({ t: S.clock, what: 'Оценочная дуга «' + a.id + '» без донесения-триггера отклонена.' }); return; }
      o.upd = S.turn; pol.intel_arcs[a.id] = o;
      ch.push({ key: 'political:intel:' + a.id, layer: 'political', type: 'intel', id: a.id, label: o.label || 'вероятное направление удара', summary: 'оценка разведки', lon: o.from[0], lat: o.from[1] });
    });
  }
}

function mpApplyPolitical(pol, p, known, ch) {
  if (!p || typeof p !== 'object') return;
  ['zones', 'markers', 'vectors', 'corridors'].forEach(k => { pol[k] = pol[k] || {}; });
  /* зона «занято/под контролем» с контуром — это котёл (замкнутая линия фронта), а не заливка области */
  const zl = p.occupied_zones || p.zones;
  if (Array.isArray(zl)) {
    const conv = zl.filter(z => z && (z.status === 'occupied' || z.status === 'controlled') && Array.isArray(z.polygon) && z.op !== 'remove');
    if (conv.length) {
      p = Object.assign({}, p, { fronts: (Array.isArray(p.fronts) ? p.fronts : []).concat(conv.map(z => ({ id: 'z_' + String(z.id).replace(/[^a-z0-9_]/gi, '').slice(0, 28), name: z.name || 'Котёл', closed: true, inside: z.status === 'occupied' ? 'enemy' : 'gov', points: z.polygon.map(q => [q[0], q[1], isNum(z.conf) ? z.conf : 0.8]) }))) });
      p.occupied_zones = zl.filter(z => conv.indexOf(z) < 0); delete p.zones;
    }
  }
  mpApplyFronts(pol, p, known, ch);
  mpApplyColl(pol.zones, p.occupied_zones || p.zones, 'zone', 'political', ch, 12);
  const was = {}; Object.values(pol.markers).forEach(m => { if (m) was[m.id] = m.status; });
  mpApplyColl(pol.markers, p.markers, 'marker', 'political', ch, 30);
  /* город сменил хозяина — карта контроля должна это показать (war.js) */
  if (!known) Object.values(pol.markers).forEach(m => { if (m && was[m.id] !== undefined && m.status !== was[m.id] && (m.status === 'gov' || m.status === 'enemy') && isNum(m.lon) && ['capital', 'city', 'garrison', 'hq', 'post', 'outpost'].includes(m.kind)) mpGmOp({ kind: 'town', at: [m.lon, m.lat], side: m.status === 'gov' ? 1 : -1, name: m.name || m.id }); });
  mpApplyColl(pol.vectors, p.routes_or_vectors || p.vectors, 'vector', 'political', ch, 12);
  mpApplyColl(pol.corridors, p.corridors, 'corridor', 'political', ch, 12);
  pol.initiatives = pol.initiatives || {}; pol.nprov = pol.nprov || {};
  mpApplyColl(pol.initiatives, p.initiatives, 'initiative', 'political', ch, 8);
  mpApplyColl(pol.nprov, p.nprov || p.neighbor_provinces, 'nprov', 'political', ch, 20);
  /* события-кризисы, которые добавляет ведущий (видит игрок): значок на карте с датами начала и конца */
  if (known && Array.isArray(p.events)) {
    pol.events = pol.events || {};
    const DT = /^\d{4}-\d{2}-\d{2}$/, today = String(S.clock).slice(0, 10);
    p.events.slice(0, 6).forEach(e => {
      if (!e || typeof e.id !== 'string') return;
      const id = 'gm_' + e.id.replace(/[^a-z0-9_]/gi, '').slice(0, 30);
      if (e.op === 'remove') { if (pol.events[id]) { pol.events[id].to = today; ch.push({ key: 'political:event:' + id, layer: 'political', type: 'event61', id, label: pol.events[id].name, summary: 'событие завершено' }); } return; }
      if (!isNum(e.lon) || !isNum(e.lat) || Math.abs(e.lon) > 180 || e.lat < -60 || e.lat > 85 || !['war', 'crisis', 'coup', 'diplomacy', 'milestone', 'nuclear'].includes(e.type)) return;
      const from = DT.test(e.from) ? e.from : today;
      const to = DT.test(e.to) ? e.to : new Date(Date.parse(from) + 90 * 864e5).toISOString().slice(0, 10);
      pol.events[id] = { id, name: mpStr(e.name, 60) || 'Событие', lon: e.lon, lat: e.lat, iso: typeof e.iso === 'string' ? e.iso.slice(0, 3).toUpperCase() : '', type: e.type, from, to, text: mpStr(e.text, 300), world: !!e.world, upd: S.turn };
      ch.push({ key: 'political:event:' + id, layer: 'political', type: 'event61', id, label: pol.events[id].name, summary: 'новое событие', lon: e.lon, lat: e.lat });
    });
  }
  if (known) {
    pol.regions = pol.regions || {};
    (Array.isArray(p.regions) ? p.regions : []).forEach(r => {
      if (!r || !MP_REGIONS.includes(r.id)) return;
      const before = pol.regions[r.id] ? clone(pol.regions[r.id]) : null;
      const t = pol.regions[r.id] = pol.regions[r.id] || {};
      if (MP_ENUM.regStatus.includes(r.status)) t.status = r.status;
      ['status_text', 'supply', 'mood'].forEach(k => { if (typeof r[k] === 'string') t[k] = r[k].slice(0, 160); });
      if (typeof r.summary === 'string') t.summary = r.summary.slice(0, 400);
      if (isNum(r.conf)) t.conf = mpConf(r.conf);
      if (r.power && typeof r.power === 'object') { t.power = t.power || {}; ['prefect', 'garrison', 'notables', 'unite'].forEach(k => { if (typeof r.power[k] === 'string') t.power[k] = r.power[k].slice(0, 160); }); }
      t.upd = S.turn;
      ch.push({ key: 'political:region:' + r.id, layer: 'political', type: 'region', id: r.id, label: r.id, summary: mpSummary(before, t) });
    });
    if (typeof p.intel_note === 'string') pol.intel_note = p.intel_note.slice(0, 300);
  }
}
function mpApplyUnite(un, p, ch) {
  if (!p || typeof p !== 'object') return;
  ['cells', 'routes', 'influence', 'blind'].forEach(k => { un[k] = un[k] || {}; });
  mpApplyColl(un.cells, p.cells, 'cell', 'unite', ch, 30);
  mpApplyColl(un.routes, p.routes, 'route', 'unite', ch, 12);
  mpApplyColl(un.influence, p.influence, 'influence', 'unite', ch, 12);
  mpApplyColl(un.blind, p.blind || p.blind_spots, 'blind', 'unite', ch, 8);
}

/* старый формат truth_map / known_map */
function mpLegacy(m, known) {
  if (!m || typeof m !== 'object') return null;
  const p = {};
  if (Array.isArray(m.front)) p.frontline = { points: m.front };
  p.markers = (m.nodes_upsert || []).map(u => Object.assign({}, u, { status: known ? u.status : u.held_by }));
  (m.nodes_remove || []).forEach(id => p.markers.push({ id, op: 'remove' }));
  if (m.intel_note) p.intel_note = m.intel_note;
  return p;
}
/* приводит любой допустимый вариант к { truth:{political,unite,friction}, known:{...} } */
function mpNormalize(r) {
  const mp = r && r.map_patch && typeof r.map_patch === 'object' ? r.map_patch : {};
  const side = w => {
    const o = mp[w] && typeof mp[w] === 'object' ? mp[w] : {};
    const poles = o.poles || (mp.poles && mp.poles[w]) || null;
    const flatPol = ['frontline', 'fronts', 'front_ops', 'intel_arcs', 'occupied_zones', 'markers', 'routes_or_vectors', 'corridors', 'regions', 'intel_note', 'events'].some(k => o[k] !== undefined);
    const out = {
      political: o.political || (flatPol ? o : null) || (mp.political && mp.political[w]) || mpLegacy(r && r[w + '_map'], w === 'known'),
      unite: o.unite || (mp.unite && mp.unite[w]) || null,
      friction: o.friction || (mp.friction && mp.friction[w]) || null,
      poles
    };
    return out;
  };
  return { truth: side('truth'), known: side('known') };
}

/* применяет нормализованный патч к одному слою состояния; возвращает изменения */
/* полюса холодной войны: резерв под будущую вкладку */
function mpApplyPoles(target, p, ch) {
  if (!p || typeof p !== 'object' || !target || !target.poles) return;
  ['usa', 'ussr', 'china'].forEach(k => {
    const v = p[k]; if (!v || typeof v !== 'object') return;
    const t = target.poles[k], before = clone(t);
    if (typeof v.stance === 'string') t.stance = v.stance.slice(0, 160);
    if (MP_ENUM.channel.includes(v.channel_to_dakar)) t.channel_to_dakar = v.channel_to_dakar;
    if (Array.isArray(v.presence)) t.presence = v.presence.filter(x => /^[A-Z]{3}$/.test(x)).slice(0, 12);
    if (isNum(v.conf)) t.conf = mpConf(v.conf);
    if (JSON.stringify(before) !== JSON.stringify(t)) ch.push({ key: 'poles:pole:' + k, layer: 'poles', type: 'pole', id: k, label: t.name, summary: 'фон изменился' });
  });
}

/* замки сценария: канон не переворачивается патчем */
function mpLockFilter(layer, type, id, s) {
  if (typeof SCENARIO_PACK === 'undefined') return s;
  for (const L of SCENARIO_PACK.locks) {
    if (L.layer !== layer || L.type !== type || L.id !== id || s[L.field] === undefined) continue;
    if (L.forbid ? s[L.field] !== L.forbid : s[L.field] === L.value) continue;
    let open = false;
    if (L.unlock.indexOf('order:') === 0) { const w = L.unlock.slice(6); open = (S.pending || []).some(o => String(o.text || '').toLowerCase().indexOf(w) >= 0); }
    else if (L.unlock === 'assault') { const tm = ((S.world_truth.map.political || {}).markers || {}).saint_louis; open = !!(tm && tm.situation === 'assault'); }
    else open = typeof s.report === 'string' && s.report.length > 3;
    if (!open) {
      s = Object.assign({}, s); delete s[L.field]; delete s.controller;
      S.hidden_log.push({ t: S.clock, what: 'Инвариант сценария: попытка сменить «' + id + '.' + L.field + '» без условия «' + L.unlock + '» отклонена.' });
    }
  }
  return s;
}

/* задержанные донесения: элемент known с delay_h придёт позже */
let MP_DEFER = false;
function mpDefer(layer, type, s) {
  S.mapQueue = S.mapQueue || [];
  const due = new Date(new Date(S.clock).getTime() + s.delay_h * 3600e3).toISOString();
  const item = Object.assign({}, s); delete item.delay_h;
  S.mapQueue.push({ due, layer, type, item });
  S.hidden_log.push({ t: S.clock, what: 'Донесение о «' + (s.name || s.title || s.id) + '» задерживается примерно на ' + Math.round(s.delay_h) + ' ч.' });
}
const MP_COLL = { political: { zone: 'zones', marker: 'markers', vector: 'vectors', corridor: 'corridors', initiative: 'initiatives', nprov: 'nprov' }, unite: { cell: 'cells', route: 'routes', influence: 'influence', blind: 'blind' }, friction: { friction: null } };
function mpProcessQueue() {
  const q = S.mapQueue || [], now = new Date(S.clock).getTime(), ch = [], rest = [];
  q.forEach(e => {
    if (new Date(e.due).getTime() > now) { rest.push(e); return; }
    const K = S.player_known.map, coll = MP_COLL[e.layer] && MP_COLL[e.layer][e.type];
    const store = e.layer === 'friction' ? (K.friction = K.friction || {}) : coll ? ((K[e.layer] = K[e.layer] || {})[coll] = K[e.layer][coll] || {}) : null;
    if (store) mpApplyColl(store, [e.item], e.type, e.layer, ch, 1);
  });
  S.mapQueue = rest;
  ch.forEach(c => { c.summary = (c.summary || '') + ' · донесение с задержкой'; });
  return ch;
}

function mpApplySide(map, side, known) {
  const ch = [];
  map.political = map.political || {}; map.unite = map.unite || {}; map.friction = map.friction || {};
  mpApplyPolitical(map.political, side.political, known, ch);
  mpApplyUnite(map.unite, side.unite, ch);
  mpApplyColl(map.friction, side.friction, 'friction', 'friction', ch, 8);
  return ch;
}

function applyMapPatchAll(r) {
  const n = mpNormalize(r);
  const queued = mpProcessQueue();
  MP_DEFER = false;
  mpApplySide(S.world_truth.map, n.truth, false);
  mpApplyPoles(S.world_truth.poles_state, n.truth.poles, []);
  MP_DEFER = true;
  const ch = mpApplySide(S.player_known.map, n.known, true);
  MP_DEFER = false;
  mpApplyPoles(S.player_known.poles_state, n.known.poles, ch);
  recordMapChanges(queued.concat(ch));
}

/* ---------- INVARIANT_CHECK: перевёрнутые статусы и канон сценария ---------- */
function invariantCheck() {
  const TM = ((S.world_truth.map || {}).political || {}).markers || {}, KMk = ((S.player_known.map || {}).political || {}).markers || {};
  const TZ = ((S.world_truth.map || {}).political || {}).zones || {}, KZ = ((S.player_known.map || {}).political || {}).zones || {};
  const P = typeof SCENARIO_PACK !== 'undefined' ? SCENARIO_PACK : null, errors = [], warnings = [];
  const t = TM.saint_louis, k = KMk.saint_louis;
  const north = {
    id: 'saint_louis', name: t && t.name,
    'saint_louis.controller': t && t.controller, truth_controller: t && t.status, known_controller: k && k.status,
    assault_started: !!(t && t.situation === 'assault'),
    assault: t && t.situation === 'assault' ? 'started' : 'not_started',
    comms_to_desert: (TZ.ferlo && TZ.ferlo.comms) || 'unknown',
    desert_resistance: TZ.ferlo ? TZ.ferlo.status : 'missing'
  };
  if (!t) errors.push('saint_louis отсутствует в world_truth');
  if (t && t.name !== 'Сен-Луи') errors.push('saint_louis: неверное название «' + t.name + '»');
  if (t && t.status !== 'enemy' && north.assault === 'not_started') errors.push('saint_louis: инверсия владельца без штурма (' + t.status + ')');
  if (k && k.status !== 'enemy' && north.assault === 'not_started') errors.push('saint_louis: в player_known владелец ' + k.status);
  if (north.desert_resistance !== 'active_desert_resistance') errors.push('ferlo: сопротивление не активно (' + north.desert_resistance + ')');
  if (north.comms_to_desert !== 'cut') warnings.push('ferlo: связь с городом не разорвана (' + north.comms_to_desert + ')');
  const forb = P ? P.forbidden_names : [];
  const scan = JSON.stringify(S.world_truth) + JSON.stringify(S.player_known) + JSON.stringify(S.mapQueue || []);
  const foundNames = forb.filter(n => scan.toLowerCase().indexOf(n.toLowerCase()) >= 0);
  if (foundNames.length) errors.push('старые подписи: ' + foundNames.join(', '));
  const nodes = [];
  Object.values(TM).forEach(m => {
    if (m.status === 'foreign') return;
    const kk = KMk[m.id], exp = P ? (P.expected.enemy.includes(m.id) ? 'enemy' : P.expected.gov.includes(m.id) ? 'gov' : P.expected.contested.includes(m.id) ? 'contested' : null) : null;
    const inverted = kk && ((m.status === 'gov' && kk.status === 'enemy') || (m.status === 'enemy' && kk.status === 'gov')) && (kk.conf == null || kk.conf >= 0.5);
    if (inverted) errors.push(m.id + ': truth=' + m.status + ', known=' + kk.status + ' (уверенно перевёрнуто)');
    if (m.controller && m.controller !== m.status) errors.push(m.id + ': controller≠status');
    nodes.push({ id: m.id, name: m.name, truth: m.status, known: kk ? kk.status : '—', known_conf: kk ? kk.conf : null, canon_start: exp, ok: !inverted });
  });
  /* фантомные ключи и недопустимые значения */
  const phantoms = [];
  Object.values(KMk).forEach(m => { if (!TM[m.id] && m.kind !== 'event') phantoms.push('known.marker.' + m.id); if (!MP_ENUM.mkStatus.includes(m.status)) errors.push('known.' + m.id + ': статус «' + m.status + '»'); if (m.controller && m.controller !== m.status) errors.push('known.' + m.id + ': controller≠status'); });
  Object.values(TM).forEach(m => { if (!MP_ENUM.mkStatus.includes(m.status)) errors.push('truth.' + m.id + ': статус «' + m.status + '»'); if (!MP_ENUM.mkKind.includes(m.kind)) errors.push('truth.' + m.id + ': вид «' + m.kind + '»'); });
  Object.values(KZ).forEach(z => { if (!MP_ENUM.zStatus.includes(z.status)) errors.push('known.zone.' + z.id + ': статус «' + z.status + '»'); });
  Object.entries(S.player_known.foreign || {}).forEach(([iso, f]) => { if (!/^[A-Z]{3}$/.test(iso) || typeof f !== 'object') phantoms.push('foreign.' + iso); });
  phantoms.forEach(p => errors.push('фантомный ключ: ' + p));
  Object.keys(TZ).forEach(id => { const kz = KZ[id]; if (kz && ((TZ[id].status === 'occupied' && kz.status === 'controlled') || (TZ[id].status === 'controlled' && kz.status === 'occupied'))) errors.push('зона ' + id + ': перевёрнутый статус'); });
  /* статический слой: запрещённые названия только вне театра и только на реальном месте */
  const statics = { tskhinvali_real_location: null, theatre_forbidden: [] };
  if (typeof WORLD_CITIES_1961 !== 'undefined') {
    WORLD_CITIES_1961.concat(AFRICA_CITIES).forEach(c => {
      if (!forb.some(n => c[0].toLowerCase() === n.toLowerCase())) return;
      const real = Math.abs(c[1] - 43.97) < 0.3 && Math.abs(c[2] - 42.23) < 0.3;
      if (c[0] === 'Цхинвали' && real) statics.tskhinvali_real_location = 'Грузинская ССР (СССР), 42.23° с. ш. 43.97° в. д. — вне театра';
      else statics.theatre_forbidden.push(c[0]);
    });
    AFRICA_EVENTS_1961.forEach(e => { if (forb.some(n => (e[1] + e[8]).toLowerCase().indexOf(n.toLowerCase()) >= 0)) statics.theatre_forbidden.push(e[0]); });
    if (statics.theatre_forbidden.length) errors.push('запрещённые названия в театре: ' + statics.theatre_forbidden.join(', '));
  }
  /* свободный фронт */
  const fr = { lines: {}, self_intersections: [], saint_louis_enemy_side: null, zones_bound_to_regions: [], yellow_faction_colors: [] };
  if (typeof FrontModel !== 'undefined' && FrontModel.cfg()) {
    ['world_truth', 'player_known'].forEach(L => {
      const fs = ((S[L].map || {}).political || {}).fronts || {};
      Object.values(fs).forEach(f => {
        if (!f || !f.points) return;
        if (FrontModel.selfIntersects(f.points, !!f.closed)) fr.self_intersections.push(L + '.' + f.id);
        if (L === 'player_known') fr.lines[f.id] = { points: f.points.length, closed: !!f.closed, inside: f.inside || null, sectors: (f.sectors || []).map(x => x.intel || FrontModel.intelOfConf(null)).join('/') };
      });
      const stl = fs.stl, c = SCENARIO_PACK.north_node;
      if (stl) {
        const F = FrontModel.buildField({ fronts: { stl } });
        const ok = F.owner(c.lon, c.lat) === 'enemy';
        if (!ok && !(t && t.situation === 'assault')) errors.push(L + ': Сен-Луи вне зоны противника блокадного рубежа');
        fr.saint_louis_enemy_side = fr.saint_louis_enemy_side === false ? false : ok;
      }
      Object.values(((S[L].map || {}).political || {}).zones || {}).forEach(z => { if (z.region || z.center || z.shape === 'behind_front') fr.zones_bound_to_regions.push(L + '.' + z.id); });
    });
    if (fr.self_intersections.length) errors.push('самопересечения линий фронта: ' + fr.self_intersections.join(', '));
    if (fr.zones_bound_to_regions.length) errors.push('зоны контроля привязаны к областям или кругам: ' + fr.zones_bound_to_regions.join(', '));
    if (typeof document !== 'undefined' && typeof getComputedStyle === 'function') {
      const probe = (sel, props) => { const el = [...document.querySelectorAll(sel)].find(e => !(e.getAnimations && e.getAnimations().length)); if (!el) return; const cs = getComputedStyle(el); props.forEach(pr => { const v = cs[pr]; if (v && FrontModel.isYellow(v)) fr.yellow_faction_colors.push(sel + ' ' + pr + ' ' + v); }); };
      probe('#map .zone.ctl', ['fill']); probe('#map .ffr .af-line', ['stroke']); probe('#map .ffr .af-teeth', ['fill']);
      probe('#map path.z-active_desert_resistance', ['fill', 'stroke']); probe('#map .comms-cut', ['stroke']);
      if (fr.yellow_faction_colors.length) errors.push('жёлтый как цвет стороны или связи: ' + fr.yellow_faction_colors.join('; '));
    }
  }
  const render = typeof MapView !== 'undefined' && MapView.audit ? MapView.audit() : null;
  if (render) {
    if (render.notification_arcs) errors.push('стрелки уведомлений через карту включены');
    if (render.power_tags || render.offmap_arrows) errors.push('плашки держав или стрелки-заглушки на карте');
    if (render.labels_outside) errors.push('подписи вне своих полигонов: ' + render.labels_outside);
    if (render.labels_empty) errors.push('пустые подписи: ' + render.labels_empty);
  }
  return { INVARIANT_CHECK: errors.length ? 'FAIL' : 'PASS', turn: S.turn, north, front: fr, render, statics, forbidden_names_found: foundNames, errors, warnings, nodes };
}
if (typeof window !== 'undefined') window.INVARIANT_CHECK = invariantCheck;

function recordMapChanges(items) {
  if (!items || !items.length) return;
  const mc = S.ui.mapChanges && S.ui.mapChanges.turn === S.turn ? S.ui.mapChanges : { turn: S.turn, items: [], seen: {} };
  items.forEach(i => {
    const j = mc.items.findIndex(x => x.key === i.key);
    if (j >= 0) { i.from = mc.items[j].from || i.from; mc.items[j] = i; } else mc.items.push(i);
  });
  mc.seen = {};
  S.ui.mapChanges = mc;
}

/* дополнения сюжета внутри одной версии: в идущую партию добавляется то, чего в ней ещё нет */
function storyUpdate(st) {
  if ((st.story || 1) >= 6) return st;
  const F = newGame(), W = st.world_truth, A = st.hidden_world && st.hidden_world.lunite, FA = F.hidden_world && F.hidden_world.lunite;
  if (W.npcs) ['awa', 'aunt', 'comrade'].concat(Object.keys(secondCast())).forEach(id => { if (!W.npcs[id]) W.npcs[id] = F.world_truth.npcs[id]; });
  ['bamako', 'conakry'].forEach(id => { const n = W.npcs && W.npcs[id], f = F.world_truth.npcs[id]; if (n && n.role === 'внешний игрок') { n.name = f.name; n.role = f.role; } });
  initPosts(W);
  if ((st.story || 1) < 3) W['история'] = Object.assign({}, W['история'], F.world_truth['история']);
  if ((st.story || 1) < 2 && A && FA) {
    A.exposure = FA.exposure;
    const c = A.assassination && A.assassination.chosen;
    if (c && !c.done) { const at = c.at; A.assassination = FA.assassination; A.assassination.chosen.at = at; }
  }
  /* съёмка на телевидении попадала к итогам, где о ней ни слова */
  (st.chat || []).forEach(m => { if (m.pic === 'unesco2') { delete m.pic; m.topic = ''; } });
  /* «главного дела правительства» больше нет: вместо него главная цель Сарра (personal.js) */
  if (W.state && W.state.country) { delete W.state.country.focus; delete W.state.country.traits; }
  st.story = F.story; return st;
}

/* миграция сохранений: карта прежних версий заменяется стартовой */
function migrateState(st) {
  if (!st || !st.world_truth || !st.player_known) return null;
  try { if (typeof npcCleanup === 'function') { npcCleanup(st.world_truth.npcs); npcCleanup(st.player_known.npcs); } } catch (e) { }
  if (st.v === STATE_VERSION) return storyUpdate(st);
  /* с версии 10 изменён канон старта (глава L'Unité жив, нет выдуманного съезда): старые партии начинаются заново */
  if (st.v < 12) return null;   /* v11: карта контроля по клеткам и живой мир; v12: новый сюжет (Сенгор, Диа, Секу Ба во главе сети) — старые партии несовместимы */
  if (st.v >= 1 && st.v < STATE_VERSION) {
    const M = initialMaps();
    st.world_truth.map = M.truth;
    st.player_known.map = M.known;
    st.player_known.foreign = M.foreign;
    st.world_truth.scenario = { north_node: Object.assign({}, SCENARIO_PACK.north_node), desert_resistance: Object.assign({}, SCENARIO_PACK.desert_resistance) };
    const P = initialPoles(Date.now()); st.world_truth.poles_state = P; st.player_known.poles_state = JSON.parse(JSON.stringify(P));
    st.mapQueue = [];
    st.ui = Object.assign({}, st.ui || {}, { mapChanges: null, mapMode: 'political' });
    st.v = STATE_VERSION;
    return st;
  }
  return null;
}

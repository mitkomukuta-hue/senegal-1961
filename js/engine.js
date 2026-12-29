'use strict';
/* ============================================================
   engine.js — применение результатов хода к трём слоям состояния.
   Без обращений к DOM. Один и тот же формат ответа приходит
   и от ИИ-ведущего, и от локального упрощённого движка.
   ============================================================ */

let S = null;      // всё состояние игры
let AI = null;     // функция sample() или null

const clone = o => JSON.parse(JSON.stringify(o));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const isNum = v => typeof v === 'number' && isFinite(v);
const safeKey = k => /^[a-z0-9_]{1,40}$/i.test(k);

function deepMerge(t, s) {
  for (const k of Object.keys(s)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    const v = s[k];
    if (v === null) { delete t[k]; }
    else if (Array.isArray(v)) { t[k] = v; }
    else if (typeof v === 'object') {
      if (typeof t[k] !== 'object' || t[k] === null || Array.isArray(t[k])) t[k] = {};
      deepMerge(t[k], v);
    } else t[k] = v;
  }
}

const METRIC_RANGE = { treasury: [0, 999], support: [0, 100], stability: [0, 100], army: [0, 100] };
function mergeMetrics(target, src) {
  if (!src || typeof src !== 'object') return;
  for (const k of Object.keys(METRIC_RANGE)) {
    if (isNum(src[k])) target[k] = Math.round(clamp(src[k], METRIC_RANGE[k][0], METRIC_RANGE[k][1]) * 10) / 10;
  }
}

/* карта: см. mappatch.js (map_patch, diff, миграция) */

function applyKnownPatch(p) {
  if (!p || typeof p !== 'object') return;
  const K = S.player_known;
  if (Array.isArray(p.situation)) {
    const lines = p.situation.filter(x => x && typeof x.t === 'string').slice(0, 10)
      .map(x => ({ t: x.t.slice(0, 320), rel: String(x.rel || '').slice(0, 60) }));
    if (lines.length) K.situation = lines;
  }
  if (Array.isArray(p.courses)) applyCourses(p.courses, S.clock);
  if (p.enemy && typeof p.enemy === 'object') {
    const E = K.enemy, e = p.enemy;
    if (e.leader && typeof e.leader === 'object') {
      if (e.leader.title) E.leader.title = String(e.leader.title).slice(0, 80);
      if (Array.isArray(e.leader.lines)) E.leader.lines = e.leader.lines.filter(x => x && x.t).slice(0, 8).map(x => ({ t: String(x.t).slice(0, 280), rel: String(x.rel || '').slice(0, 60) }));
    }
    if (Array.isArray(e.assessments)) E.assessments = e.assessments.filter(x => x && x.k && x.v).slice(0, 10).map(x => ({ k: String(x.k).slice(0, 40), v: String(x.v).slice(0, 240), rel: String(x.rel || '').slice(0, 60) }));
    E.updated = fmtDT(S.clock);
  }
  if (p.foreign && typeof p.foreign === 'object') {
    K.foreign = K.foreign || {};
    for (const k of Object.keys(p.foreign)) {
      if (!/^[A-Z]{3}$/.test(k)) continue;
      const v = p.foreign[k], t = K.foreign[k] = (K.foreign[k] && typeof K.foreign[k] === 'object') ? K.foreign[k] : { name: k };
      if (typeof v === 'string') { t.note = v.slice(0, 300); continue; }
      if (!v || typeof v !== 'object') continue;
      ['name', 'regime', 'leader', 'attitude', 'congress', 'note'].forEach(f => { if (typeof v[f] === 'string') t[f] = v[f].slice(0, 200); });
      if (Array.isArray(v.levers)) t.levers = v.levers.filter(x => typeof x === 'string').slice(0, 6).map(x => x.slice(0, 120));
      if (isNum(v.conf)) t.conf = clamp(v.conf, 0, 1);
      ['support', 'stability'].forEach(f => { if (isNum(v[f])) t[f] = Math.round(clamp(v[f], 0, 100)); });
      if (Array.isArray(v.parties) && v.parties.length) t.parties = v.parties.filter(x => x && typeof x.name === 'string').slice(0, 7).map(x => ({ name: x.name.slice(0, 70), leader: String(x.leader || '').slice(0, 60), share: isNum(x.share) ? Math.round(clamp(x.share, 0, 100)) : 0, role: /^[gcox]$/.test(x.role || '') ? x.role : 'o' }));
    }
  }
}

/* общее применение: метрики, карточки, журнал, карта, известное */
function applyCommon(r, stampISO) {
  if (typeof envoyScan === 'function') envoyScan(r);
  if (!r || typeof r !== 'object') return;
  const W = S.world_truth, K = S.player_known;

  mergeMetrics(W.metrics, r.truth_metrics);
  if (r.truth_patch && typeof r.truth_patch === 'object') {
    const tp = clone(r.truth_patch);
    delete tp.npcs; delete tp.map; delete tp.metrics;
    deepMerge(W, tp);
  }
  if (r.npc_updates && typeof r.npc_updates === 'object') {
    for (const id of Object.keys(r.npc_updates)) {
      if (!safeKey(id)) continue;
      const u = r.npc_updates[id];
      if (!u || typeof u !== 'object') continue;
      /* ведущий иногда пишет id с ошибкой (fatouma_sei вместо fatouma) — ищем, о ком речь, а не заводим пустого человека */
      const rid = npcResolve(W.npcs, id, u);
      if (!rid) { S.hidden_log.push({ t: stampISO || S.clock, what: 'Правка карточки «' + id + '» пропущена: такого человека нет, а имени и должности ведущий не дал.' }); continue; }
      W.npcs[rid] = W.npcs[rid] || {};
      deepMerge(W.npcs[rid], clone(u));
    }
  }
  if (r.new_npcs && typeof r.new_npcs === 'object') {
    for (const id of Object.keys(r.new_npcs)) {
      if (!safeKey(id) || W.npcs[id]) continue;
      const u = r.new_npcs[id]; if (!u || typeof u !== 'object') continue;
      const same = npcResolve(W.npcs, id, Object.assign({}, u, { role: null }));
      if (same && same !== id) { deepMerge(W.npcs[same], clone(u)); continue; }
      if (typeof u.name !== 'string' || !u.name.trim() || u.name === id) { S.hidden_log.push({ t: stampISO || S.clock, what: 'Новое лицо «' + id + '» без имени не добавлено.' }); continue; }
      W.npcs[id] = clone(u);
    }
  }
  if (r.appointments) applyAppointments(r.appointments, stampISO || S.clock);
  if (r.country && typeof applyCountry === 'function') applyCountry(r.country, stampISO || S.clock);
  if (r.politics && typeof r.politics === 'object') { applyBlocs(r.politics.blocs, stampISO || S.clock); applyCapitals(r.politics.capitals, stampISO || S.clock); applyPromises(r.politics.promises, stampISO || S.clock); applySpecial(r.politics.orders, stampISO || S.clock); }
  if (Array.isArray(r.hidden_log_add)) {
    r.hidden_log_add.forEach(x => {
      const what = typeof x === 'string' ? x : (x && x.what);
      if (what) S.hidden_log.push({ t: stampISO || S.clock, what: String(what).slice(0, 500) });
    });
    if (S.hidden_log.length > 400) S.hidden_log = S.hidden_log.slice(-400);
  }


  if (r.known_metrics) mergeMetrics(K.metrics, r.known_metrics);
  if (r.known_metric_notes && typeof r.known_metric_notes === 'object') {
    for (const k of Object.keys(METRIC_RANGE)) {
      if (typeof r.known_metric_notes[k] === 'string') K.metric_notes[k] = r.known_metric_notes[k].slice(0, 120);
    }
  }
  applyKnownPatch(r.known_patch);
  if (typeof applyWorldPatch === 'function') applyWorldPatch(r.world_patch, stampISO);
  applyMapPatchAll(r);
}

/* извлечение JSON из ответа модели */
/* к какому человеку относится id: точное совпадение, тот же человек под похожим id или по имени; новый — только с именем и должностью */
function npcResolve(N, id, u) {
  if (N[id] && !(N[id].name === id && !N[id].role)) return id;
  const nm = u && typeof u.name === 'string' ? u.name.trim().toLowerCase() : '';
  const real = Object.keys(N).filter(k => k !== id && N[k] && N[k].name && N[k].name !== k);
  let hit = nm && real.find(k => N[k].name.trim().toLowerCase() === nm);
  if (!hit) hit = real.find(k => id.indexOf(k + '_') === 0 || (id.length > k.length + 1 && id.slice(-k.length - 1) === '_' + k));
  if (hit) return hit;
  if (N[id]) return id;
  return nm && typeof u.role === 'string' && u.role.trim() ? id : null;
}
/* старые сохранения: пустые «люди» вида {name: id}, заведённые по ошибочному id, сливаются с настоящими */
function npcCleanup(N) {
  Object.keys(N || {}).forEach(id => {
    const n = N[id]; if (!n || n.name !== id || n.role) return;
    const rid = npcResolve(Object.assign({}, N, { [id]: undefined }), id, {});
    if (rid && rid !== id && N[rid]) { const c = clone(n); delete c.name; deepMerge(N[rid], c); }
    delete N[id];
  });
}
function extractJSON(t) {
  t = String(t || '').trim().replace(/^```(?:json)?/i, '').replace(/```\s*$/, '');
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('в ответе нет JSON');
  return JSON.parse(t.slice(a, b + 1));
}

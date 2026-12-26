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
  if (Array.isArray(p.courses)) {
    for (const c of p.courses) {
      if (!c || !c.id) continue;
      const t = K.courses.find(x => x.id === c.id);
      if (t) { if (c.status) t.status = String(c.status).slice(0, 60); if (c.note) t.note = String(c.note).slice(0, 240); }
      else if (c.title && safeKey(String(c.id))) K.courses.push({ id: c.id, title: String(c.title).slice(0, 60), status: String(c.status || 'новое').slice(0, 60), note: String(c.note || '').slice(0, 240), order: String(c.order || c.title) });
    }
  }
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
    }
  }
}

/* общее применение: метрики, карточки, журнал, карта, известное */
function applyCommon(r, stampISO) {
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
      W.npcs[id] = W.npcs[id] || { name: id };
      deepMerge(W.npcs[id], clone(u));
    }
  }
  if (r.new_npcs && typeof r.new_npcs === 'object') {
    for (const id of Object.keys(r.new_npcs)) {
      if (!safeKey(id) || W.npcs[id]) continue;
      if (r.new_npcs[id] && typeof r.new_npcs[id] === 'object') W.npcs[id] = clone(r.new_npcs[id]);
    }
  }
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
function extractJSON(t) {
  t = String(t || '').trim().replace(/^```(?:json)?/i, '').replace(/```\s*$/, '');
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a < 0) throw new Error('в ответе нет JSON');
  if (b <= a) { try { const o = JSON.parse(closeJSON(repairJSON(t.slice(a)))); if (o && Object.keys(o).length) return o; } catch (e) {} throw new Error('в ответе нет JSON'); }
  const raw = t.slice(a, b + 1);
  try { return JSON.parse(raw); } catch (e) {
    /* модель иногда пишет «почти JSON»: комментарии //, лишние запятые, переводы строк внутри строк — чиним и пробуем ещё раз */
    try { return JSON.parse(repairJSON(raw)); } catch (e2) {
      /* ответ оборвался — закрываем открытые строки и скобки и берём то, что успело прийти */
      try { return JSON.parse(closeJSON(repairJSON(t.slice(a)))); } catch (e3) { throw e; }
    }
  }
}
function closeJSON(s) {
  const st = []; let inS = false, esc = false, lastOk = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inS) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inS = false; continue; }
    if (c === '"') inS = true; else if (c === '{' || c === '[') st.push(c); else if (c === '}' || c === ']') { st.pop(); lastOk = i + 1; } else if (c === ',') lastOk = i;
  }
  /* обрезаем до последнего целого элемента и закрываем скобки */
  let cut = s.slice(0, lastOk).replace(/,\s*$/, ''); const st2 = [];
  inS = false; esc = false;
  for (const c of cut) { if (inS) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inS = false; continue; } if (c === '"') inS = true; else if (c === '{' || c === '[') st2.push(c); else if (c === '}' || c === ']') st2.pop(); }
  while (st2.length) cut += st2.pop() === '{' ? '}' : ']';
  return cut.replace(/,\s*([}\]])/g, '$1');
}
function repairJSON(s) {
  let out = '', inS = false, esc = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inS) {
      if (esc) { out += c; esc = false; continue; }
      if (c === '\\') { out += c; esc = true; continue; }
      if (c === '"') {
        /* кавычка внутри текста без «\» (частая ошибка: «он сказал "нет"») — если за ней не идёт , : } ] или конец, это часть текста */
        let j = i + 1; while (j < s.length && /\s/.test(s[j])) j++;
        if (j < s.length && !/[,:}\]]/.test(s[j]) && !(s[j] === '"' && /\n/.test(s.slice(i + 1, j)))) { out += '\\"'; continue; }
        inS = false; out += c; continue;
      }
      if (c === '\n') { out += '\\n'; continue; }
      if (c === '\r' || c === '\t') { out += ' '; continue; }
      out += c; continue;
    }
    if (c === '"') { inS = true; out += c; continue; }
    if (c === '/' && s[i + 1] === '/') { while (i < s.length && s[i] !== '\n') i++; out += '\n'; continue; }
    if (c === '/' && s[i + 1] === '*') { i += 2; while (i < s.length && !(s[i] === '*' && s[i + 1] === '/')) i++; i++; continue; }
    out += c;
  }
  return out.replace(/,\s*([}\]])/g, '$1').replace(/}\s*{/g, '},{').replace(/]\s*\[/g, '],[').replace(/"\s*\n\s*"/g, '",\n"');
}

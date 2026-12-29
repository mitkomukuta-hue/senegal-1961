'use strict';
/* ============================================================
   llm.js — выбор ведущего и подключение Gemini API.
   Ключ хранится только в этом браузере (localStorage), отдельно
   от сохранения партии, и уходит только на generativelanguage.googleapis.com.
   ============================================================ */

const AI_CFG_KEY = 'senegal61_ai_cfg';
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';
let AI_SOURCE = 'local', BUILTIN_STATE = 'не проверен', AI_LAST = '';   // gemini | claude | local — кто сейчас ведёт

function aiCfg() {
  try { return Object.assign({ provider: 'auto', key: '', model: '' }, JSON.parse(localStorage.getItem(AI_CFG_KEY) || '{}')); }
  catch (e) { return { provider: 'auto', key: '', model: '' }; }
}
function saveAiCfg(c) { try { localStorage.setItem(AI_CFG_KEY, JSON.stringify({ provider: c.provider, key: c.key, model: c.model, models: c.models || {} })); } catch (e) { } }

/* понятное сообщение об ошибке запроса к Gemini */
function geminiError(e, status, body) {
  if (status === 429) return isDailyQuota(body) ? 'Gemini: исчерпан дневной лимит бесплатного ключа. Он сбросится около 10:00 по Киеву, либо создайте ключ в новом проекте на aistudio.google.com' : 'Gemini: лимит запросов в минуту, повторите через минуту';
  if (status === 400 && /API key/i.test(body || '')) return 'Gemini: ключ не принят';
  if (status === 403) return 'Gemini: доступ запрещён для этого ключа';
  if (status === 404) return 'Gemini: модель ' + GEMINI_MODEL + ' недоступна для этого ключа';
  if (status === 503 || status === 500) return 'Gemini: сервер Google перегружен, повторите через минуту';
  if (status) return 'Gemini: ошибка ' + status;
  return 'Gemini: браузер не пропустил запрос (на странице артефакта внешние запросы могут быть закрыты; на своём сайте это заработает)';
}

/* одна постоянная модель: игра всегда работает на ней, выбирать ничего не нужно */
const GEMINI_MODEL = 'gemini-3.8-flash', GEMINI_LABEL = 'Gemini 3.8 Flash';
/* запасные бесплатные модели Gemini: у каждой свой дневной лимит. Основная — первая; когда её лимит на сегодня кончился, ход идёт на следующей */
const GEMINI_CHAIN = [['gemini-3.8-flash', 'Gemini 3.8 Flash'], ['gemini-3.6-flash', 'Gemini 3.6 Flash'], ['gemini-3.5-flash-lite', 'Gemini 3.5 Flash-Lite'], ['gemini-3.1-flash-lite', 'Gemini 3.1 Flash-Lite']];
let GEMINI_CUR = GEMINI_CHAIN[0];
/* разговор с людьми — быстрая лёгкая модель; ход — умнее */
const GEMINI_CHAT_DEF = 'gemini-3.5-flash-lite', GEMINI_TURN_DEF = 'gemini-3.8-flash';
/* виды запросов и что выбирает «Адаптивный» */
/* три настройки: разговоры (штаб и ведущий), короткие ходы, длинные ходы (с миром и ходом «до события»); «Адаптивный» — только у длинных */
const AI_ROLES = [['chat', 'Разговоры', GEMINI_CHAT_DEF], ['long', 'Ходы', 'auto']];
const ROLE_OF = { chat: 'chat', gm: 'chat', short: 'long', long: 'long', world: 'long', until: 'long' };
function modelFor(role) { const k = ROLE_OF[role] || 'long', R = AI_ROLES.find(r => r[0] === k), v = (aiCfg().models || {})[k]; return v && v !== 'auto' && GEMINI_CHAIN.some(m => m[0] === v) ? v : (R[2] === 'auto' ? GEMINI_TURN_DEF : R[2]); }
/* примерные бесплатные лимиты (замеры осени 2026; точные — в AI Studio, у каждого проекта свои) */
const GEMINI_LIM = { 'gemini-3.8-flash': '≈20 запросов в день', 'gemini-3.6-flash': '≈20 запросов в день', 'gemini-3.5-flash-lite': '≈500 запросов в день' };
/* сутки лимита Google — по тихоокеанскому времени (сброс около 10:00 по Киеву) */
const quotaDay = () => new Date(Date.now() - 8 * 3600e3).toISOString().slice(0, 10);
/* модель, у которой Google сообщил о дневном лимите, пропускается полчаса; потом основная пробуется снова — если сообщение было ошибочным, она сама вернётся */
const SPENT_MS = 30 * 60e3;
function spentModels() { try { const o = JSON.parse(localStorage.getItem('senegal61_ai_spent') || '{}'), now = Date.now(), out = {}; if (o.day !== quotaDay()) return {}; Object.keys(o.m || {}).forEach(k => { if (now - (+o.m[k] || 0) < SPENT_MS) out[k] = o.m[k]; }); return out; } catch (e) { return {}; } }
function markSpent(id) { const m = spentModels(); m[id] = Date.now(); try { localStorage.setItem('senegal61_ai_spent', JSON.stringify({ day: quotaDay(), m })); } catch (e) { } }
/* дневной ли это лимит: только по идентификатору нарушенной квоты в ответе Google, а не по любому слову в тексте */
function isDailyQuota(body) {
  try { const j = JSON.parse(body); const ids = []; ((j.error && j.error.details) || []).forEach(d => (d.violations || []).forEach(v => ids.push(String(v.quotaId || v.quotaMetric || '')))); if (ids.length) return ids.some(x => /PerDay/i.test(x)); } catch (e) { }
  const m = /"retryDelay"\s*:\s*"(\d+)/.exec(body || '');   /* просят ждать часами — это тоже дневной */
  return /PerDay/.test(body || '') || !!m && +m[1] > 600;
}
/* какой именно минутный лимит сработал: число запросов или объём текста */
function minuteQuota(body) { return /token/i.test(String(body || '').replace(/[\s\S]*?"violations"/, '')) && /TokenCount|InputToken|input_token/i.test(body) ? 'объём текста в минуту' : 'число запросов в минуту'; }
/* проверка ключа — один короткий запрос к этой модели */
async function geminiCheck(key) {
  let r;
  try {
    r = await fetch(GEMINI_BASE + '/models/' + GEMINI_MODEL + ':generateContent', { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'ok' }] }], generationConfig: { maxOutputTokens: 4 } }) });
  } catch (e) { throw new Error(geminiError(e)); }
  if (!r.ok) throw new Error(geminiError(null, r.status, await r.text()));
  return true;
}

/* учёт расхода Gemini за последнюю минуту (только в этом браузере): сколько текста ушло, когда Google сказал «лимит в минуту»
   и сколько обычно тратит ход. Из этого — таймер «следующий ход лучше через …» у кнопки «Далее». Токены — оценка по длине текста. */
const GQ_KEY = 'senegal61_gq', TURN_ROLES = ['long', 'world', 'until', 'short', 'turn'];
function gqGet() { try { const o = JSON.parse(localStorage.getItem(GQ_KEY) || '{}'); o.log = (o.log || []).filter(x => Date.now() - x[0] < 60000); return o; } catch (e) { return { log: [] }; } }
function gqPut(o) { try { localStorage.setItem(GQ_KEY, JSON.stringify(o)); } catch (e) { } }
function gqLog(chars, role) {
  const o = gqGet(), now = Date.now(), tok = Math.round(chars / 3.5);
  o.log.push([now, tok]);
  if (TURN_ROLES.includes(role || 'long')) { if (!o.tAt || now - o.tAt > 45000) { if (o.tAcc) o.turnTok = o.tAcc; o.tAcc = 0; } o.tAcc += tok; o.tAt = now; if (!o.turnTok || o.tAcc > o.turnTok) o.turnTok = o.tAcc; }
  gqPut(o);
}
function gqHit(waitS) {
  const o = gqGet(), used = o.log.reduce((a, x) => a + x[1], 0);
  o.until = Date.now() + waitS * 1000;
  if (used > 0) o.limit = o.limit ? Math.min(o.limit, used) : used;
  gqPut(o);
}
/* через сколько секунд Gemini, по оценке, примет ход; 0 — можно сейчас */
function gqReadyIn() {
  const o = gqGet(), now = Date.now();
  let t = o.until && o.until > now ? (o.until - now) / 1000 : 0;
  if (o.limit && o.turnTok) {
    const used = o.log.reduce((a, x) => a + x[1], 0); let need = used + o.turnTok - o.limit;
    for (const x of o.log) { if (need <= 0) break; need -= x[1]; t = Math.max(t, (x[0] + 60000 - now) / 1000); }
  }
  return Math.max(0, Math.ceil(t));
}

/* та же сигнатура, что у встроенного sample(): (prompt, {signal}) → {text, truncated} */
const GEMINI_NO_THINK = new Set();   // модель|уровень, которые Google не принял   // если модель не принимает настройку «глубины размышления», больше её не шлём
function makeGemini(key, model) {
  const once = async (prompt, opts, think) => {
    const gc = { responseMimeType: 'application/json', temperature: 1 };
    if (think && !GEMINI_NO_THINK.has(model + '|' + think)) gc.thinkingConfig = { thinkingLevel: think };
    let res; gqLog(prompt.length, opts && opts.role);
    try {
      res = await fetch(GEMINI_BASE + '/models/' + encodeURIComponent(model) + ':generateContent', {
        method: 'POST', signal: opts && opts.signal,
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: gc })
      });
    } catch (e) { if (e && e.name === 'AbortError') throw new Error('Gemini: нет ответа слишком долго'); throw new Error(geminiError(e)); }
    const body = await res.text();
    return { res, body };
  };
  const single = async function (prompt, opts) {
    const think = opts && opts.think;
    let { res, body } = await once(prompt, opts, think);
    if (res.status === 400 && think && /thinking/i.test(body)) { GEMINI_NO_THINK.add(model + '|' + think); ({ res, body } = await once(prompt, opts)); }
    /* перегрузка на стороне Google — одна повторная попытка через пару секунд */
    if (res.status === 503 || res.status === 500) { await new Promise(r => setTimeout(r, 2500)); ({ res, body } = await once(prompt, opts, GEMINI_NO_THINK.has(model + '|' + think) ? null : think)); }
    if (res.status === 429 && !isDailyQuota(body)) {
      /* лимит в минуту: у каждой модели он свой, поэтому решает цепочка — взять другую модель или подождать */
      const m = /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/.exec(body), x = new Error('Gemini: сработал лимит на ' + minuteQuota(body) + ' (' + model + ')');
      x.wait = Math.min(65, m ? +m[1] + 1 : 30); throw x;
    }
    if (res.status === 503 || res.status === 500) { const x = new Error(geminiError(null, res.status, body)); x.over = true; throw x; }
    if (!res.ok) throw new Error(geminiError(null, res.status, body));
    const j = JSON.parse(body), c = (j.candidates || [])[0];
    if (!c) throw new Error('Gemini: пустой ответ' + (j.promptFeedback && j.promptFeedback.blockReason ? ' (' + j.promptFeedback.blockReason + ')' : ''));
    const text = ((c.content && c.content.parts) || []).filter(p => !p.thought).map(p => p.text || '').join('');
    return { text, truncated: c.finishReason === 'MAX_TOKENS' };
  };
  if (model) return single;
  /* цепочка: первая модель, у которой сегодня ещё есть лимит */
  return async function (prompt, opts) {
    let last = null;
    /* своя модель для ходов и для разговоров (настройка); остальные — запасные */
    const want = modelFor((opts && opts.role) || 'long');
    const order = [GEMINI_CHAIN.find(m => m[0] === want) || GEMINI_CHAIN[0]].concat(GEMINI_CHAIN.filter(m => m[0] !== want));
    /* у каждой модели свои лимиты: упёрлись в одной — сразу пробуем следующую. Ждём, только если заняты все */
    for (let round = 0; round < 2; round++) {
      let wait = 0;
      for (const m of order) {
        if (spentModels()[m[0]]) continue;
        GEMINI_CUR = m; model = m[0];
        try { return await single(prompt, opts); }
        catch (e) {
          last = e;
          if (/дневной лимит|недоступна/.test(e.message)) markSpent(m[0]);
          else if (e.wait) wait = wait ? Math.min(wait, e.wait) : e.wait;
          else if (!e.over) throw e;
        } finally { model = null; }
      }
      if (!wait || round) break;
      gqHit(wait);
      for (let left = Math.ceil(wait); left > 0; left--) { if (typeof setBusy === 'function') setBusy(true, 'Gemini: лимит в минуту, жду ' + left + ' с…'); await new Promise(r => setTimeout(r, 1000)); }
    }
    throw last || new Error('Gemini: исчерпан дневной лимит у всех бесплатных моделей. Он сбросится около 10:00 по Киеву, либо создайте ключ в новом проекте на aistudio.google.com');
  };
}

/* выбор ведущего по настройкам: Gemini → встроенный ИИ страницы → локальный движок */
async function resolveAI() {
  const c = aiCfg();
  if (c.key) { AI_SOURCE = 'gemini'; return makeGemini(c.key, null); }
  AI_SOURCE = 'local'; return null;
}
function aiBadgeText() {
  const c = aiCfg();
  if (AI_SOURCE === 'gemini') { const w = modelFor('long'), m = !spentModels()[w] ? GEMINI_CHAIN.find(x => x[0] === w) : GEMINI_CUR; return 'ведущий: ' + (m || GEMINI_CUR)[1] + (AI_LAST ? ' · ' + AI_LAST : ''); }
  return 'Gemini не подключён — ходы не делаются';
}

/* окно настроек ведущего */
function openAISettings() {
  openWin(box => {
    const c = aiCfg();
    box.append(winHead('Ведущий: Gemini', 'считает ходы, ведёт людей и мир; без него ход не делается'));
    const f = el('div', 'aiset');
    const row = (label, ctl, hint) => { const r = el('label', 'airow'); r.append(el('span', 'ail', label), ctl); if (hint) r.append(el('small', 'aih', hint)); f.append(r); return ctl; };
    const key = document.createElement('input'); key.type = 'password'; key.value = c.key; key.placeholder = 'AIza…'; key.autocomplete = 'off'; key.spellcheck = false;
    row('Ключ Gemini API', key, 'Хранится только в этом браузере и не попадает в сохранение партии. Получить ключ: aistudio.google.com/apikey');
    const mg = el('div', 'aimodels'), sels = {};
    AI_ROLES.forEach(([role, label, rec]) => {
      const r = el('div', 'aimrow'); r.append(el('span', '', label));
      const seg = el('div', 'aiseg'), cur = ((aiCfg().models || {})[role]) || rec;
      const opts = (role === 'long' ? [['auto', 'Адаптивный']] : []).concat(GEMINI_CHAIN.slice(0, 3).map(m => [m[0], m[1].replace('Gemini ', '')]));
      opts.forEach(([v, t]) => {
        const b = el('button', (v === rec ? 'rec' : '') + (v === cur ? ' on' : ''), t); b.type = 'button';
        b.onclick = () => { sels[role] = v; seg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); };
        seg.append(b);
      });
      sels[role] = cur; r.append(seg); mg.append(r);
    });
    f.append(el('div', 'ail', 'Модели'), mg);
    const st = el('p', 'aist', '');
    const bar = el('div', 'aibar');
    const check = el('button', 'aibtn', 'Проверить ключ'); check.type = 'button';
    check.onclick = async () => {
      st.textContent = 'Проверяю…';
      try { await geminiCheck(key.value.trim()); st.textContent = 'Ключ работает: ' + GEMINI_LABEL + ' отвечает.'; }
      catch (e) { st.textContent = e.message; }
    };
    const ok = el('button', 'aibtn main', 'Сохранить'); ok.type = 'button';
    ok.onclick = async () => {
      saveAiCfg({ provider: 'gemini', key: key.value.trim(), model: GEMINI_MODEL, models: sels }); AI_LAST = ''; try { if (key.value.trim() !== c.key) localStorage.removeItem('senegal61_ai_spent'); } catch (e) { }
      AI = await resolveAI(); renderAIBadge(); closeWin();
    };
    bar.append(check, ok);
    f.append(st, bar);
    box.append(f);
  });
}

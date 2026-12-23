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
function saveAiCfg(c) { try { localStorage.setItem(AI_CFG_KEY, JSON.stringify({ provider: c.provider, key: c.key, model: c.model })); } catch (e) { } }

/* понятное сообщение об ошибке запроса к Gemini */
function geminiError(e, status, body) {
  if (status === 429) return /PerDay|per day|daily/i.test(body || '') ? 'Gemini: исчерпан дневной лимит бесплатного ключа. Он сбросится около 10:00 по Киеву, либо создайте ключ в новом проекте на aistudio.google.com' : 'Gemini: лимит запросов в минуту, повторите через минуту';
  if (status === 400 && /API key/i.test(body || '')) return 'Gemini: ключ не принят';
  if (status === 403) return 'Gemini: доступ запрещён для этого ключа';
  if (status === 404) return 'Gemini: модель ' + GEMINI_MODEL + ' недоступна для этого ключа';
  if (status === 503 || status === 500) return 'Gemini: сервер Google перегружен, повторите через минуту';
  if (status) return 'Gemini: ошибка ' + status;
  return 'Gemini: браузер не пропустил запрос (на странице артефакта внешние запросы могут быть закрыты; на своём сайте это заработает)';
}

/* одна постоянная модель: игра всегда работает на ней, выбирать ничего не нужно */
const GEMINI_MODEL = 'gemini-3.8-flash', GEMINI_LABEL = 'Gemini 3.8 Flash';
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

/* та же сигнатура, что у встроенного sample(): (prompt, {signal}) → {text, truncated} */
let GEMINI_NO_THINKCFG = false;   // если модель не принимает настройку «глубины размышления», больше её не шлём
function makeGemini(key, model) {
  const once = async (prompt, opts, think) => {
    const gc = { responseMimeType: 'application/json', temperature: 1 };
    if (think && !GEMINI_NO_THINKCFG) gc.thinkingConfig = { thinkingLevel: think };
    let res;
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
  return async function (prompt, opts) {
    const think = opts && opts.think;
    let { res, body } = await once(prompt, opts, think);
    if (res.status === 400 && think && /thinking/i.test(body)) { GEMINI_NO_THINKCFG = true; ({ res, body } = await once(prompt, opts)); }
    /* перегрузка на стороне Google — одна повторная попытка через пару секунд */
    if (res.status === 503 || res.status === 500) { await new Promise(r => setTimeout(r, 2500)); ({ res, body } = await once(prompt, opts, GEMINI_NO_THINKCFG ? null : think)); }
    /* лимит в минуту: Google сам говорит, сколько подождать — ждём и повторяем; дневной лимит — сразу честная ошибка */
    for (let tries = 0; res.status === 429 && tries < 2; tries++) {
      if (/PerDay|per day|daily/i.test(body)) throw new Error('Gemini: исчерпан дневной лимит бесплатного ключа. Он сбросится около 10:00 по Киеву, либо создайте ключ в новом проекте на aistudio.google.com');
      const m = /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/.exec(body), wait = Math.min(65, m ? +m[1] + 1 : 30);
      for (let left = Math.ceil(wait); left > 0; left--) { if (typeof setBusy === 'function') setBusy(true, 'Gemini: лимит запросов в минуту, жду ' + left + ' с…'); await new Promise(r => setTimeout(r, 1000)); }
      ({ res, body } = await once(prompt, opts, GEMINI_NO_THINKCFG ? null : think));
    }
    if (!res.ok) throw new Error(geminiError(null, res.status, body));
    const j = JSON.parse(body), c = (j.candidates || [])[0];
    if (!c) throw new Error('Gemini: пустой ответ' + (j.promptFeedback && j.promptFeedback.blockReason ? ' (' + j.promptFeedback.blockReason + ')' : ''));
    const text = ((c.content && c.content.parts) || []).filter(p => !p.thought).map(p => p.text || '').join('');
    return { text, truncated: c.finishReason === 'MAX_TOKENS' };
  };
}

/* выбор ведущего по настройкам: Gemini → встроенный ИИ страницы → локальный движок */
async function resolveAI() {
  const c = aiCfg();
  if (c.key) { AI_SOURCE = 'gemini'; return makeGemini(c.key, GEMINI_MODEL); }
  AI_SOURCE = 'local'; return null;
}
function aiBadgeText() {
  const c = aiCfg();
  if (AI_SOURCE === 'gemini') return 'ведущий: ' + GEMINI_LABEL + (AI_LAST ? ' · ' + AI_LAST : '');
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
    const st = el('p', 'aist', 'Модель всегда одна: ' + GEMINI_LABEL + '. Проверка — один короткий запрос.');
    const bar = el('div', 'aibar');
    const check = el('button', 'aibtn', 'Проверить ключ'); check.type = 'button';
    check.onclick = async () => {
      st.textContent = 'Проверяю…';
      try { await geminiCheck(key.value.trim()); st.textContent = 'Ключ работает: ' + GEMINI_LABEL + ' отвечает.'; }
      catch (e) { st.textContent = e.message; }
    };
    const ok = el('button', 'aibtn main', 'Сохранить'); ok.type = 'button';
    ok.onclick = async () => {
      saveAiCfg({ provider: 'gemini', key: key.value.trim(), model: GEMINI_MODEL }); AI_LAST = '';
      AI = await resolveAI(); renderAIBadge(); closeWin();
    };
    bar.append(check, ok);
    f.append(st, bar);
    box.append(f);
  });
}

'use strict';
/* ============================================================
   llm.js — выбор ведущего и подключение Gemini API.
   Ключ хранится только в этом браузере (localStorage), отдельно
   от сохранения партии, и уходит только на generativelanguage.googleapis.com.
   ============================================================ */

const AI_CFG_KEY = 'senegal61_ai_cfg';
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';
let AI_SOURCE = 'local', BUILTIN_STATE = 'не проверен';   // gemini | claude | local — кто сейчас ведёт

function aiCfg() {
  try { return Object.assign({ provider: 'auto', key: '', model: '' }, JSON.parse(localStorage.getItem(AI_CFG_KEY) || '{}')); }
  catch (e) { return { provider: 'auto', key: '', model: '' }; }
}
function saveAiCfg(c) { try { localStorage.setItem(AI_CFG_KEY, JSON.stringify({ provider: c.provider, key: c.key, model: c.model })); } catch (e) { } }

/* понятное сообщение об ошибке запроса к Gemini */
function geminiError(e, status, body) {
  if (status === 429) return 'Gemini: исчерпан лимит запросов, подождите минуту или до завтра';
  if (status === 400 && /API key/i.test(body || '')) return 'Gemini: ключ не принят';
  if (status === 403) return 'Gemini: доступ запрещён для этого ключа';
  if (status === 404) return 'Gemini: модель не найдена, выберите другую в настройках';
  if (status) return 'Gemini: ошибка ' + status;
  return 'Gemini: браузер не пропустил запрос (на странице артефакта внешние запросы могут быть закрыты; на своём сайте это заработает)';
}

async function geminiModels(key) {
  let res;
  try { res = await fetch(GEMINI_BASE + '/models?pageSize=200', { headers: { 'x-goog-api-key': key } }); }
  catch (e) { throw new Error(geminiError(e)); }
  const body = await res.text();
  if (!res.ok) throw new Error(geminiError(null, res.status, body));
  const j = JSON.parse(body);
  return (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent') && /gemini/i.test(m.name))
    .map(m => ({ id: m.name.replace(/^models\//, ''), label: m.displayName || m.name }));
}

/* та же сигнатура, что у встроенного sample(): (prompt, {signal}) → {text, truncated} */
function makeGemini(key, model) {
  return async function (prompt, opts) {
    let res;
    try {
      res = await fetch(GEMINI_BASE + '/models/' + encodeURIComponent(model) + ':generateContent', {
        method: 'POST', signal: opts && opts.signal,
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.9 } })
      });
    } catch (e) { if (e && e.name === 'AbortError') throw new Error('Gemini: нет ответа слишком долго'); throw new Error(geminiError(e)); }
    const body = await res.text();
    if (!res.ok) throw new Error(geminiError(null, res.status, body));
    const j = JSON.parse(body), c = (j.candidates || [])[0];
    if (!c) throw new Error('Gemini: пустой ответ' + (j.promptFeedback && j.promptFeedback.blockReason ? ' (' + j.promptFeedback.blockReason + ')' : ''));
    const text = ((c.content && c.content.parts) || []).map(p => p.text || '').join('');
    return { text, truncated: c.finishReason === 'MAX_TOKENS' };
  };
}

/* выбор ведущего по настройкам: Gemini → встроенный ИИ страницы → локальный движок */
async function resolveAI() {
  const c = aiCfg();
  let claudeSample = null;
  if (c.provider !== 'gemini' && c.provider !== 'local') {
    /* встроенный ИИ страницы появляется не сразу: ждём, пока окно его подключит */
    for (let i = 0; i < 25 && !(window.claude && window.claude.use); i++) await new Promise(r => setTimeout(r, 200));
    try { if (window.claude && window.claude.use) { const s = await window.claude.use('sample'); claudeSample = typeof s === 'function' ? s : null; } } catch (e) { }
    BUILTIN_STATE = claudeSample ? 'есть' : (window.claude && window.claude.use ? 'это окно его не даёт' : 'не найден в этом окне');
  }
  if ((c.provider === 'gemini' || c.provider === 'auto') && c.key && c.model) { AI_SOURCE = 'gemini'; return makeGemini(c.key, c.model); }
  if ((c.provider === 'claude' || c.provider === 'auto') && claudeSample) { AI_SOURCE = 'claude'; return claudeSample; }
  AI_SOURCE = 'local'; return null;
}
function aiBadgeText() {
  const c = aiCfg();
  if (AI_SOURCE === 'gemini') return 'ведущий: Gemini · ' + c.model + ' · настройки';
  if (AI_SOURCE === 'claude') return 'ведущий: встроенный ИИ · настройки';
  return 'ведущий: локальный режим · подключить ИИ';
}

/* окно настроек ведущего */
function openAISettings() {
  openWin(box => {
    const c = aiCfg();
    box.append(winHead('Ведущий', 'кто считает ходы и отвечает в штабе'));
    const f = el('div', 'aiset');
    const row = (label, ctl, hint) => { const r = el('label', 'airow'); r.append(el('span', 'ail', label), ctl); if (hint) r.append(el('small', 'aih', hint)); f.append(r); return ctl; };
    const prov = document.createElement('select');
    [['auto', 'Авто: Gemini, если указан ключ, иначе встроенный ИИ, иначе локальный'], ['gemini', 'Gemini'], ['claude', 'Встроенный ИИ страницы'], ['local', 'Локальный движок (без ИИ)']]
      .forEach(([v, t]) => { const o = document.createElement('option'); o.value = v; o.textContent = t; prov.append(o); });
    prov.value = c.provider;
    row('Ведущий', prov, 'Встроенный ИИ страницы: ' + BUILTIN_STATE + '. Если его нет — нужен ключ Gemini.');
    const key = document.createElement('input'); key.type = 'password'; key.value = c.key; key.placeholder = 'AIza…'; key.autocomplete = 'off'; key.spellcheck = false;
    row('Ключ Gemini API', key, 'Хранится только в этом браузере и не попадает в сохранение партии. Получить ключ: aistudio.google.com/apikey');
    const model = document.createElement('select');
    const setModels = (list, cur) => { model.textContent = ''; if (!list.length) { const o = document.createElement('option'); o.value = ''; o.textContent = '— сначала проверьте ключ —'; model.append(o); } list.forEach(m => { const o = document.createElement('option'); o.value = m.id; o.textContent = m.label + ' (' + m.id + ')'; model.append(o); }); if (cur && list.some(m => m.id === cur)) model.value = cur; };
    setModels(c.model ? [{ id: c.model, label: c.model }] : [], c.model);
    row('Модель', model, 'Список приходит от Google по вашему ключу: нажмите «Проверить ключ».');
    const st = el('p', 'aist', '');
    const bar = el('div', 'aibar');
    const check = el('button', 'aibtn', 'Проверить ключ'); check.type = 'button';
    check.onclick = async () => {
      st.textContent = 'Проверяю…';
      try {
        const list = await geminiModels(key.value.trim());
        if (!list.length) { st.textContent = 'Ключ принят, но моделей Gemini для генерации текста нет.'; return; }
        const flash = list.find(m => /flash/i.test(m.id) && !/lite|image|tts|live|exp|preview/i.test(m.id)) || list[0];
        setModels(list, c.model && list.some(m => m.id === c.model) ? c.model : flash.id);
        st.textContent = 'Ключ работает. Моделей: ' + list.length + '.';
      } catch (e) { st.textContent = e.message; }
    };
    const ok = el('button', 'aibtn main', 'Сохранить'); ok.type = 'button';
    ok.onclick = async () => {
      saveAiCfg({ provider: prov.value, key: key.value.trim(), model: model.value || '' });
      AI = await resolveAI(); renderAIBadge(); closeWin();
    };
    bar.append(check, ok);
    f.append(st, bar);
    box.append(f);
  });
}

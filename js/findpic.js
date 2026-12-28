/* =====================================================================
   findpic.js — новая картинка к каждому событию. Ведущий вместе с
   текстом даёт короткий запрос по-английски, а игра ищет по нему
   настоящий снимок тех лет на Викискладе (Wikimedia Commons) прямо из
   браузера игрока. Ход от этого не дольше: сначала виден снимок из
   библиотеки, найденный встаёт на его место, когда загрузится.
   Не нашлось, нет сети или чужие адреса закрыты — остаётся библиотечный.

   S.found[id] = { q: [запросы], fb: id из PHOTOS или рисунка, st: 'wait' | 'ok' | 'no', n: попытки,
                   u: адрес, t: что на снимке, y: год, by: автор, lic: лицензия, pg: страница файла }
   id вида «f:12» хранится там же, где обычный id картинки, и его понимает picEl.
   ===================================================================== */
'use strict';
const FIND_API = 'https://commons.wikimedia.org/w/api.php', FIND_KEEP = 400, FIND_TRIES = 3, FIND_BUSY = 10;
const isFound = id => /^f:\d+$/.test(id || '') && typeof S !== 'undefined' && !!S && !!(S.found || {})[id];
/* настоящий снимок: из библиотеки или найденный */
const isShot = id => !!PHOTOS[id] || isFound(id) && (S.found[id].st === 'ok' || !!PHOTOS[S.found[id].fb]);
const libPic = id => isFound(id) ? S.found[id].fb : id;

/* запрос ведущего: только латинские слова, от точного к широкому */
function findWords(find) {
  return (Array.isArray(find) ? find : [find]).map(q => typeof q === 'string' ? q.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 -]/g, ' ').replace(/(^|\s)-+/g, ' ').replace(/\b(AND|OR|NOT)\b/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 70) : '')
    .filter(q => q.split(' ').length > 1).slice(0, 3);
}
/* место, куда встанет найденный снимок: сразу даёт id, поиск идёт в фоне */
function wantPic(find, fb) {
  const q = findWords(find); if (!q.length || typeof fetch !== 'function') return fb;
  S.found = S.found || {}; S.found_seq = (S.found_seq || 0) + 1;
  const id = 'f:' + S.found_seq; S.found[id] = { q, fb: libPic(fb), st: 'wait', n: 0 };
  findNext(); return id;
}

/* ---------- отбор ---------- */
const FIND_FREE = /^(CC0|CC BY(-SA)? \d|Public domain|PDM|No restrictions|Attribution$)/i;
const FIND_BAD = /\b(maps?|plans?|stamps?|coins?|banknotes?|logos?|emblem|coat of arms|flags?|diagram|chart|poster|cartoon|caricature|drawings?|paintings?|engraving|lithograph|sketch|signature|autograph|graves?|tombs?|cemetery|plaque|statue|bust|monument|memorial|museum|replica|reenactment|book|cover|page|newspaper|clipping|letter|document|manuscript|patent|specimen|herbarium|x-ray|corpse|nude|naked|screenshot|colou?ri[sz]ed)\b/i;
/* жуки и растения из гербариев: латинское имя, автор и год */
const FIND_BUG = /^[A-Z][a-z]+ [a-z]{4,}(?: [a-z]{4,})?,? \(?[A-Z][a-z]+.*\d{4}|\b(?:holotype|syntype|paratype|sp\. nov)\b/;
/* в запросе «Africa», а в подписи страна или город */
const FIND_AFRICA = /africa|afrika|afrique|senegal|dakar|mali\b|bamako|guinea|conakry|ivory coast|abidjan|ghana|accra|nigeria|lagos|togo|dahomey|benin|niger\b|upper volta|burkina|cameroon|gabon|congo|katanga|leopoldville|kinshasa|angola|rhodesia|zambia|kenya|nairobi|uganda|tanganyika|tanzania|zanzibar|ethiopia|addis|somalia|sudan|khartoum|egypt|cairo|libya|tunis|algeri|morocc|casablanca|mauritania|gambia|sierra leone|liberia|chad\b|madagascar|mozambique/i;
/* событие в Сенегале или у соседей: широкий запрос «Africa» не должен привести вокзал в Египте */
const FIND_WEST = /west africa|afrique occidentale|senegal|dakar|saint-louis|thies|kaolack|ziguinchor|casamance|mali\b|bamako|guinea|conakry|ivory coast|abidjan|ghana|accra|nigeria|lagos|togo|lome|dahomey|benin|niger\b|niamey|upper volta|burkina|ouagadougou|mauritania|nouakchott|gambia|bathurst|sierra leone|freetown|liberia|monrovia|cameroon/i;
/* запрос английский, а подписи к снимкам Западной Африки часто французские */
const FIND_FR = { soldier: 'soldat|militaire', army: 'armee|troupes|soldat', railway: 'chemin de fer|railroad|locomotive|\\bgare\\b', train: 'chemin de fer|locomotive', school: 'ecole|lycee', market: 'marche', hospital: 'hopital|dispensaire|clinic', harvest: 'recolte', peanut: 'arachide|groundnut', groundnut: 'arachide|peanut', boat: 'bateau|pirogue|canoe', harbour: '\\bport\\b|harbor', bridge: '\\bpont\\b', parliament: 'assemblee|national assembly', independence: 'independance', mosque: 'mosquee', church: 'eglise|cathedral', police: 'gendarme', factory: 'usine', well: 'puits', road: 'route', street: '\\brue\\b', fish: 'peche|pecheur', fishermen: 'pecheur', minister: 'ministre', president: 'president' };
const findHas = (text, w) => text.includes(w) || !!FIND_FR[w] && new RegExp(FIND_FR[w]).test(text);
/* на снимке прежде всего люди: годится, только если ведущий просил людей */
const FIND_FOLK = /\b(wom[ae]n|m[ae]n|girls?|boys?|child(ren)?|people|famil(y|ies)|portrait|femmes?|hommes?|garcons?|filles?|enfants?|africain|dresses)\b/i;
const findTokens = q => q.toLowerCase().split(/[ -]/).filter(w => w.length > 3).map(w => w.replace(/^african$/, 'africa').replace(/(ies|es|s|ing)$/, ''));
const findText = (m, k, n) => { const d = document.createElement('div'); d.innerHTML = '<template></template>'; const t = d.firstChild; t.innerHTML = String((m[k] || {}).value || ''); return t.content.textContent.replace(/\s+/g, ' ').trim().slice(0, n); };
const findYear = s => { const y = (String(s).match(/\b(?:18|19|20)\d\d\b/g) || []).map(Number); return y.length ? Math.max(...y) : 0; };
/* снимок годится: свободная лицензия, снят в 1945 году или позже и не позднее чем через 8 лет после событий партии, это фотография, а не карта */
function findPick(pages, q, used, year, west) {
  const words = findTokens(q), need = words.length > 3 ? words.length - 1 : words.length; let best = null;
  pages.forEach(p => {
    const i = (p.imageinfo || [])[0]; if (!i || used.has(p.title) || !/^image\/(jpeg|png|tiff|webp)$/.test(i.mime || '')) return;
    const m = i.extmetadata || {}, name = String(p.title).replace(/^File:/, '').replace(/\.\w+$/, '').replace(/_/g, ' '), about = findText(m, 'ImageDescription', 300), lic = findText(m, 'LicenseShortName', 40);
    if (!FIND_FREE.test(lic) || FIND_BAD.test(name) || FIND_BAD.test(about.slice(0, 120))) return;
    /* у старых снимков, выложенных недавно, год съёмки стоит в названии, а в дате — год загрузки */
    const y0 = findYear(findText(m, 'DateTimeOriginal', 60)), yt = findYear(name), y = y0 > year + 8 && yt ? yt : y0, r = i.width / i.height; if (y < 1945 || y > year + 8 || i.width < 600 || r < .95 || r > 2.3 || !i.thumburl) return;
    const all = (name + ' ' + about).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), hit = words.filter(w => w === 'africa' ? FIND_AFRICA.test(all) : findHas(all, w)).length; if (!hit || hit < need || FIND_BUG.test(name)) return;
    /* сам предмет назван в подписи к снимку, а не где-то в длинном описании; главное в кадре — он, а не случайные люди */
    const plain = name.normalize('NFD').replace(/[\u0300-\u036f]/g, ''), what = words.find(w => !FIND_AFRICA.test(w)); if (what && !findHas(plain.toLowerCase(), what)) return;
    if (FIND_FOLK.test(plain) && !FIND_FOLK.test(q)) return; if (west && !FIND_WEST.test(all)) return;
    const s = hit / words.length * 10 - Math.abs(y - year) * .25 - (p.index || 50) * .06 + (r > 1.2 ? 1 : 0);
    if (!best || s > best.s) best = { s, title: p.title, u: i.thumburl, pg: i.descriptionurl, y, lic, by: findText(m, 'Artist', 80) || 'автор неизвестен', t: name.slice(0, 120) };
  });
  return best;
}

/* ---------- очередь: по одному запросу, чтобы не мешать ходу и не злить Викисклад ---------- */
let findBusy = false, findTimer = 0;
/* какие запросы пробовать по очереди: десятилетие партии (поиск понимает «196*», а список годов через OR отбрасывает слова запроса), предыдущее, а для Африки ещё собрание Лейденского центра: там цветные любительские снимки тех лет */
function findSteps(q, year) {
  const d = Math.floor(year / 10), L = q.map(x => [x, x + ' ' + d + '*']), a = q.find(x => FIND_AFRICA.test(x));
  if (year % 10 < 5) L.push([q[0], q[0] + ' ' + (d - 1) + '*']);
  if (a) { const w = findTokens(a).find(x => !FIND_AFRICA.test(x)); if (w) L.push([w + ' africa', 'ASC Leiden ' + a.split(/[ -]/).find(x => x.toLowerCase().startsWith(w)) + ' ' + d + '*']); }
  return L;
}
class FindBusy extends Error { }
const findPause = ms => new Promise(r => setTimeout(r, ms));
async function findAsk(q) {
  const u = FIND_API + '?' + new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', origin: '*', generator: 'search', gsrsearch: 'filetype:bitmap ' + q, gsrnamespace: '6', gsrlimit: '50', prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '960', iiextmetadatafilter: 'ImageDescription|LicenseShortName|Artist|DateTimeOriginal' });
  const c = new AbortController(), stop = setTimeout(() => c.abort(), 20000);
  try { const r = await fetch(u, { signal: c.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); if (r.status === 429) throw new FindBusy(); if (!r.ok) throw new Error(String(r.status)); const j = await r.json(); if (j.error) throw new Error(j.error.code); return (j.query || {}).pages || []; } finally { clearTimeout(stop); }
}
function findNext(wait) {
  if (findBusy) return; clearTimeout(findTimer); findTimer = 0;
  if (wait) { findTimer = setTimeout(findNext, wait); return; }
  const st = S, F = st.found || {}, id = Object.keys(F).reverse().find(k => F[k].st === 'wait'); if (!id) return;
  const x = F[id]; findBusy = true; x.n++;
  (async () => {
    const used = new Set(Object.values(F).map(f => f.f).filter(Boolean)), year = +String(st.clock || '1961').slice(0, 4);
    /* x.k — с какого запроса продолжить, если Викисклад попросил подождать */
    const L = findSteps(x.q, year), west = x.q.some(q => FIND_WEST.test(q));
    for (let k = x.k || 0; k < L.length; k++) { x.k = k; if (k) await findPause(700); const b = findPick(await findAsk(L[k][1]), L[k][0], used, year, west); if (b) return b; }
    return null;
  })().then(b => {
    if (b) Object.assign(x, { st: 'ok', f: b.title, u: b.u, pg: b.pg, y: b.y, lic: b.lic, by: b.by, t: b.t }); else x.st = 'no';
    delete x.q; delete x.k; delete x.w; if (st === S) { findShow(id); findTrim(); try { save(); } catch (e) { } } return 300;
  }, e => {
    /* «слишком часто» — не ошибка: ждём подольше и продолжаем с того же места */
    if (e instanceof FindBusy && (x.w = (x.w || 0) + 1) <= FIND_BUSY) { x.n--; return 20000; }
    if (x.n >= FIND_TRIES) { x.st = 'no'; delete x.q; delete x.k; delete x.w; } return 15000;
  }).then(w => { findBusy = false; findNext(w); });
}
/* в партии остаются последние снимки; у старых — библиотечные */
function findTrim() { const F = S.found, k = Object.keys(F); k.slice(0, Math.max(0, k.length - FIND_KEEP)).forEach(i => { F[i] = { fb: F[i].fb, st: 'no' }; }); }

/* ---------- показ ---------- */
const findCredit = x => x.t + (x.y ? ', ' + x.y : '') + ' · фото: ' + x.by + ', ' + x.lic;
/* после загрузки партии поиск продолжается, когда картинка понадобилась */
const findKick = () => { if (!findBusy && !findTimer) findTimer = setTimeout(findNext, 500); };
/* найденный снимок ложится поверх библиотечного, когда загрузился */
function findPut(d, id) {
  const x = S.found[id]; if (x && x.st === 'wait') findKick(); if (!x || x.st !== 'ok' || d.querySelector('.fnd')) return;
  const im = document.createElement('img'); im.className = 'fnd'; im.alt = ''; im.decoding = 'async'; im.referrerPolicy = 'no-referrer';
  im.onload = () => { [...d.children].forEach(c => { if (c !== im) c.remove(); }); d.classList.add('ph'); d.title = findCredit(x); im.classList.add('on'); };
  im.onerror = () => im.remove(); im.src = x.u; d.append(im);
}
function findShow(id) { document.querySelectorAll('.pic[data-find="' + id + '"]').forEach(d => findPut(d, id)); }
/* для списка авторов в «Настройках» */
const foundCredits = () => Object.values((S && S.found) || {}).filter(x => x.st === 'ok');

'use strict';
/* ============================================================
   state.js — карточка чужой страны: правый щелчок по карте, на планшете долгое нажатие.
   Открывается слева в том же окне, что «Страна» (#land), во всю высоту.
   Начальные данные — world1961.js, states1961.js; что изменил ведущий, лежит в S.player_known.foreign[ISO]:
   support, stability (0–100), parties [{name, leader, share, role}], attitude, note.
   ============================================================ */
const STATE_KEY = { SRB: 'YUG', SYR: 'EGY' };   /* на карте одна страна, а правитель и переписка записаны под другим кодом */
const STATE_ISO = { YUG: 'SRB' };
const PARTY_ROLE = { g: 'у власти', c: 'вместе с властью', o: 'в оппозиции', x: 'под запретом' };
const WORLD_CAPS = { USA: 'Вашингтон', CAN: 'Оттава', MEX: 'Мехико', CUB: 'Гавана', HTI: 'Порт-о-Пренс', DOM: 'Сьюдад-Трухильо', GTM: 'Гватемала', HND: 'Тегусигальпа', SLV: 'Сан-Сальвадор', NIC: 'Манагуа', CRI: 'Сан-Хосе', PAN: 'Панама', COL: 'Богота', VEN: 'Каракас', ECU: 'Кито', PER: 'Лима', BOL: 'Ла-Пас', CHL: 'Сантьяго', ARG: 'Буэнос-Айрес', URY: 'Монтевидео', PRY: 'Асунсьон', BRA: 'Бразилиа', RUS: 'Москва', DEU: 'Бонн', DDR: 'Восточный Берлин', AUT: 'Вена', CHE: 'Берн', BEL: 'Брюссель', NLD: 'Амстердам', LUX: 'Люксембург', DNK: 'Копенгаген', NOR: 'Осло', SWE: 'Стокгольм', FIN: 'Хельсинки', ISL: 'Рейкьявик', IRL: 'Дублин', GRC: 'Афины', TUR: 'Анкара', CYP: 'Никосия', POL: 'Варшава', CZE: 'Прага', HUN: 'Будапешт', ROU: 'Бухарест', BGR: 'София', ALB: 'Тирана', SRB: 'Белград', JPN: 'Токио', KOR: 'Сеул', PRK: 'Пхеньян', MNG: 'Улан-Батор', CHN: 'Пекин', TWN: 'Тайбэй', VNM: 'Ханой', LAO: 'Вьентьян', KHM: 'Пномпень', THA: 'Бангкок', MMR: 'Рангун', MYS: 'Куала-Лумпур', IDN: 'Джакарта', PHL: 'Манила', IND: 'Дели', PAK: 'Равалпинди', BGD: 'Дакка', LKA: 'Коломбо', NPL: 'Катманду', BTN: 'Тхимпху', AFG: 'Кабул', IRN: 'Тегеран', IRQ: 'Багдад', SYR: 'Дамаск', KWT: 'Эль-Кувейт', AUS: 'Канберра', NZL: 'Веллингтон', GBR: 'Лондон', FRA: 'Париж', ESP: 'Мадрид', PRT: 'Лиссабон', ITA: 'Рим', JAM: 'Кингстон', TTO: 'Порт-оф-Спейн', GUY: 'Джорджтаун', BLZ: 'Белиз', BHS: 'Нассау', SUR: 'Парамарибо', GRL: 'Готхоб', PRI: 'Сан-Хуан', PNG: 'Порт-Морсби', NCL: 'Нумеа', FJI: 'Сува', SLB: 'Хониара', VUT: 'Порт-Вила', BRN: 'Бруней', TLS: 'Дили', FLK: 'Стэнли' };

const govOf = iso => (typeof WORLD_GOV !== 'undefined' && WORLD_GOV[iso]) || null;
const ownerOf = iso => { const c = ((S.player_known || {}).countries || {})[iso]; return c && c.status === 'independent' ? null : (typeof WORLD_OWN !== 'undefined' && WORLD_OWN[iso]) || null; };
const stateRec = iso => Object.assign({}, foreignOf(STATE_KEY[iso]) || {}, foreignOf(iso) || {});
/* глава страны; у владения — глава метрополии */
function stateRuler(iso) { return landRuler(iso) || landRuler(STATE_KEY[iso]) || (ownerOf(iso) ? stateRuler(ownerOf(iso)) : null); }
function stateParties(iso) {
  const f = stateRec(iso), g = govOf(iso); if (Array.isArray(f.parties) && f.parties.length) return { list: f.parties, cap: 'по последним сведениям' };
  if (!g) return { list: [], cap: '' };
  const h = headOf(iso), list = g[4].map(p => ({ name: p[0], leader: p[1], share: p[2], role: p[3] }));
  if (h && list[0] && list[0].role === 'g') list[0].leader = h.name;
  return { list, cap: g[1] };
}
const levelWord = n => n >= 70 ? 'высокая' : n >= 45 ? 'средняя' : n >= 25 ? 'низкая' : 'очень низкая';
function stateGauge(name, n) {
  const d = el('div', 'stg ' + (n >= 60 ? 'hi' : n >= 35 ? 'mid' : 'lo')), h = el('div', 'stgh'), b = el('div', 'stgb'), i = el('i'); i.style.width = n + '%'; b.append(i);
  h.append(el('span', '', name), el('b', '', '≈ ' + n + '%'), el('small', '', levelWord(n))); d.append(h, b); return d;
}
const people1961 = k => k >= 1000 ? (k / 1000).toFixed(k < 10000 ? 1 : 0).replace('.', ',') + ' млн' : k + ' тыс.';

function renderState(v, iso) {
  const f = stateRec(iso), key = STATE_KEY[iso] || iso, own = ownerOf(iso), g = govOf(iso), r = stateRuler(iso), st = countryStatus(iso), C = (typeof STATES_1961 !== 'undefined' && STATES_1961[iso]) || {}, E = C.est || {}, a = C.army || {};
  /* правитель */
  const top = el('div', 'sttop'), t = el('div', 'sttx'); top.append(r ? framed(r.id, r.name, 'xl') : framed(iso, landName(iso), 'xl'), t);
  const fl = flagEl(iso) || flagEl(key); if (fl) t.append(fl);
  if (r) t.append(el('b', '', r.name), el('span', '', r.title)); else t.append(el('b', '', landName(iso)), el('span', '', 'Кто правит, неизвестно'));
  t.append(el('small', '', own && !g ? 'Владение: ' + landName(own) : f.regime || (g && g[0]) || (st && AFRICA_STATUS_TXT[st[0]]) || '')); v.append(top);
  /* коротко о стране */
  const facts = el('div', 'stf'), men = a.men != null ? a.men : E.men != null ? E.men : typeof WORLD_MEN !== 'undefined' && WORLD_MEN[iso] ? WORLD_MEN[iso] * 1000 : null, pop = typeof WORLD_POP !== 'undefined' && WORLD_POP[iso];
  const cap = ((typeof AFRICA_CITIES !== 'undefined' && AFRICA_CITIES.find(c => c[3] === iso && c[4])) || [WORLD_CAPS[iso]])[0];
  [['Столица', cap], ['Население', pop ? people1961(pop) : ''], ['Армия', men != null ? (men >= 1e6 ? people1961(men / 1000) : men >= 10000 ? Math.round(men / 1000) + ' тыс.' : '≈ ' + men.toLocaleString('ru-RU')) : '']].forEach(([k, x]) => { if (x) { const d = el('div'); d.append(el('small', '', k), el('b', '', x)); facts.append(d); } });
  if (facts.children.length) v.append(facts);
  const act = el('div', 'cact'); [['Написать правительству', 'telegram', () => openCountryChat(own && !g ? own : key)], ['Приказ послам', 'dip', () => { openLand(false); writeOrder('МИД, ' + landName(iso) + ': '); }]].forEach(([n, ic, fn]) => { const b = el('button', 'cbtn'); b.type = 'button'; b.innerHTML = Ic(ic); b.append(el('span', '', n)); b.onclick = fn; act.append(b); }); v.append(act);
  /* как держится власть */
  const sup = isNum(f.support) ? f.support : g && g[2], stb = isNum(f.stability) ? f.stability : g && g[3];
  if (sup != null && sup !== undefined && g) { const s = countryHead(v, 'Как держится власть', 'law'); s.append(stateGauge('Поддержка народа', sup), stateGauge('Устойчивость', stb), el('p', 'fnote stn', [C.support, C.stability].filter(Boolean).join('. ') || 'Оценка вашего МИД.')); }
  /* партии */
  const P = stateParties(iso);
  if (P.list.length) {
    const s = countryHead(v, 'Партии и силы', 'group'), sh = P.list.filter(p => p.share > 0), sum = sh.reduce((n, p) => n + p.share, 0);
    if (sh.length > 1) { const bar = el('div', 'fside'); sh.forEach(p => { const d = el('span', 'r-' + p.role); d.style.flexGrow = p.share; bar.append(d); }); if (sum < 97) { const d = el('span', 'r-rest'); d.style.flexGrow = 100 - sum; bar.append(d); } s.append(bar); }
    if (sh.length && P.cap) s.append(el('p', 'fnote stn', P.cap.charAt(0).toUpperCase() + P.cap.slice(1) + '.'));
    P.list.forEach(p => { const d = el('div', 'stp r-' + p.role), x = el('span'); x.append(el('b', '', p.name)); if (p.leader) x.append(el('em', '', p.leader)); d.append(x, el('small', '', PARTY_ROLE[p.role] || '')); if (p.share > 0) d.append(el('i', '', p.share + '%')); s.append(d); });
  }
  /* отношение к Сенегалу */
  const rel = countryHead(v, 'Отношение к вам', 'dip'); rel.append(el('p', 'ctext', f.attitude ? f.attitude.charAt(0).toUpperCase() + f.attitude.slice(1) + '.' : 'Отношения ещё не сложились. Вы ни о чём не договаривались.'));
  if (f.note) rel.append(el('p', 'ctext', f.note));
  Object.values((KP() || {}).initiatives || {}).filter(i => i.from === iso && i.status !== 'expired').forEach(i => { const b = el('button', 'act wide', i.title); b.type = 'button'; b.onclick = () => { openLand(false); openInspector('initiative', i.id); }; rel.append(b); });
  const ids = landPeople(key); if (ids.length) { const s = countryHead(v, 'С кем вы знакомы', 'people'), d = tier(s, 'row'); ids.forEach(id => d.append(pTile(id, { sub: roleShort(id) }))); }
  /* армия и союзы: только то, что известно */
  const war = [['Союзы', f.congress || C.alliances], ['Чужие войска', C.foreign_forces], ['Советники', C.advisers], ['Армия', a.note], ['Чем можно надавить', (f.levers || []).join(', ')], ['Кто ещё влияет', poleList(iso)], ['Положение', st && st[2] ? st[2] : '']].filter(x => x[1]);
  if (war.length) { const s = countryHead(v, 'Армия и союзы', 'war'); war.forEach(([k, x]) => s.append(relLine(k + ': ' + x, ''))); }
}
/* что сейчас знает ведущий о силе чужих властей: одна строка на все страны */
const stateCtx = () => typeof WORLD_GOV === 'undefined' ? null : Object.keys(WORLD_GOV).map(i => { const f = stateRec(i), g = WORLD_GOV[i]; return i + ' ' + (isNum(f.support) ? f.support : g[2]) + '/' + (isNum(f.stability) ? f.stability : g[3]); }).join(', ');

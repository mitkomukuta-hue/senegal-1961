/* версия сборки — из адреса этого скрипта (?v=…): данные карты грузятся заново после каждой выкладки, а не из кэша браузера */
window.APP_V = window.APP_V || ((document.currentScript && /[?&]v=(\d+)/.exec(document.currentScript.src)) || [])[1] || '';
'use strict';
/* ============================================================
   inspector.js — связка карты с интерфейсом: режимы карты,
   контекстный инспектор (внизу слева), diff хода.

   Сущность клика: { type, id }, где type ∈
     region · marker · zone · front · vector · corridor · country · river
     cell · route · influence · blind · friction · trace · diff
   Действия инспектора формируют черновик приказа в штабе; приказ
   уходит в цикл хода («Далее»), где ведущий учитывает задержки и утечки.
   ============================================================ */

let GEO_DATA = null, GEO_ADM = null, INSP = null;

const KM = () => S.player_known.map;
const KP = () => KM().political || {};
const KU = () => KM().unite || {};
function curChanges() { const mc = S.ui.mapChanges; return mc && mc.turn === S.turn ? mc : null; }
function changeOf(key) { const c = curChanges(); return c ? c.items.find(x => x.key === key) : null; }
function mapMode() { return S.ui.mapMode === 'unite' ? 'unite' : 'political'; }

function renderMap(animate) {
  if (!GEO_DATA) return;
  MapView.setDate(Date.parse(S.clock), !!animate);
  MapView.setData(KM(), S.world_truth.map, curChanges(), { animate: !!animate, poles: S.player_known.poles_state });
  renderModeSwitch();
  if (INSP) openInspector(INSP.type, INSP.id, true);
}

/* ---------- режимы ---------- */
function setMapMode(m) {
  S.ui.mapMode = m === 'unite' ? 'unite' : 'political';
  const mc = curChanges(); if (mc) { mc.seen = mc.seen || {}; mc.seen[S.ui.mapMode] = true; }
  if (GEO_DATA) MapView.setMode(S.ui.mapMode);
  renderModeSwitch(); save();
  if (INSP) openInspector(INSP.type, INSP.id, true);
}
function renderModeSwitch() {
  const mc = curChanges(), mode = mapMode();
  if (mc) { mc.seen = mc.seen || {}; mc.seen[mode] = true; }
  document.querySelectorAll('#mapmode button').forEach(b => {
    const m = b.dataset.m; b.setAttribute('aria-pressed', m === mode ? 'true' : 'false');
    const n = mc ? mc.items.filter(i => (m === 'unite' ? i.layer === 'unite' : i.layer === 'political')).length : 0;
    const badge = b.querySelector('i'); badge.textContent = n ? n : ''; badge.hidden = !n || m === mode || (mc && mc.seen && mc.seen[m]);
  });
  const inN = Object.values(KP().initiatives || {}).filter(i => i.status === 'new').length, dn = mc ? mc.items.length : 0, sb = $('#sumBtn');
  if (sb) { sb.innerHTML = Ic('sum'); sb.append('Сводка'); if (dn + inN) sb.append(el('b', '', String(dn + inN))); sb.classList.toggle('hasnew', !!(dn + inN) && S.turn > 0);   /* до первого хода итога ещё нет — не подсвечивается */ sb.dataset.tip = 'Сводка хода|Что сдвинулось на карте за последний ход.|Сдвигов: ' + dn + ', новых входящих: ' + inN + '.'; }
  document.body.classList.toggle('mm-unite', mode === 'unite');
}

/* ---------- инспектор: построители ---------- */
const MW = { gov: 'правительство', contested: 'спорно', enemy: 'противник', unknown: 'неясно' };
function ib(tag, cls, txt) { return el(tag, cls, txt); }
function iHead(box, kindTxt, title, chips) {
  const h = ib('div', 'ih'); h.append(picEl(inspPic(title)));
  const t = ib('div', 'it'); t.append(ib('span', 'ik', kindTxt), ib('b', '', title));
  const x = ib('button', 'ix', '×'); x.setAttribute('aria-label', 'Закрыть инспектор'); x.onclick = closeInspector;
  h.append(t, x); box.append(h);
  if (chips && chips.length) { const c = ib('div', 'ichips'); chips.filter(Boolean).forEach(ch => { const s = ib('span', 'chip ' + (ch[1] || ''), ch[0]); c.append(s); }); box.append(c); }
}
/* снимок или сцена вверху карточки — по месту и виду объекта */
function inspPic(title) {
  const t = (INSP && INSP.type) || '', id = INSP && INSP.id;
  if (t === 'country') return countryPic(id);
  if (t === 'city') { const c = (typeof AFRICA_CITIES !== 'undefined' ? AFRICA_CITIES : []).find(q => q[0] === title); if (c && c[3] !== 'SEN') return c[4] ? countryPic(c[3]) : countryPic(c[3]); }
  if (t === 'way') return /желез/i.test(title) ? 'rail' : '133';
  if (/^(front|zone|control|vector|friction|faction)$/.test(t)) return 'front';
  if (/^(cell|route|influence|corridor|blind)$/.test(t)) return 'network';
  if (/^(event61|sit|initiative|pole)$/.test(t)) return pictureFor({ title, iso: 'XXX' });
  if (/^(summary|diff|inbox|intel)$/.test(t)) return 'desk';
  if (t === 'xing') return 'river';
  if (t === 'nprov') { const g = GEO_DATA && GEO_DATA.nprov.find(p => p.id === id); return g ? countryPic(g.iso) : 'savanna'; }
  if (t === 'marker') { const m = (KP().markers || {})[id]; if (m && m.iso && m.iso !== 'SEN') return countryPic(m.iso); }
  if (t === 'adm') { const p = GEO_ADM && GEO_ADM.prov.find(x => x.id === id); if (p && p.iso !== 'SEN') return countryPic(p.iso); }
  return placePic(title);
}
function iConfChip(c) { return c == null ? null : [MapView.confWord(c), c >= 0.8 ? 'ok' : c >= 0.55 ? '' : 'weak']; }
function iRows(box, title, rows) {
  rows = rows.filter(r => r && r[1]);
  if (!rows.length) return;
  const s = ib('div', 'isec'); if (title) s.append(ib('h6', '', title));
  rows.forEach(r => { const d = ib('div', 'irow'); d.append(ib('span', 'k', r[0]), ib('span', 'v', r[1])); s.append(d); });
  box.append(s);
}
function iText(box, txt, cls) { if (txt) box.append(ib('p', 'ip ' + (cls || ''), txt)); }
function iChange(box, key) {
  const c = changeOf(key); if (!c) return;
  const d = ib('div', 'ichg'); d.append(ib('b', '', 'Изменено за ход: '), document.createTextNode(c.summary || 'обновлено по докладу')); box.append(d);
}
/* действия: [надпись, текст черновика, риск] */
function iActions(box, list, note) {
  const s = ib('div', 'isec'); s.append(ib('h6', '', 'Штабные действия'));
  const g = ib('div', 'iacts');
  list.filter(Boolean).forEach(([label, draft, risk]) => {
    const b = ib('button', 'iact' + (risk ? ' risky' : ''), label); b.type = 'button';
    b.title = risk ? 'Пойдёт через сеть: возможны задержка и утечка' : 'Черновик приказа в штаб';
    b.onclick = () => prefill(draft + (risk ? ' [через сеть L\'Unité]' : ''));
    g.append(b);
  });
  s.append(g);
  if (note) s.append(ib('p', 'inote', note));
  box.append(s);
}

/* расшифровка заливки и знаков: единая легенда состояний */
const LEG = {
  own: ['sw-own', 'своё: без заливки, сплошная граница'],
  enemy: ['sw-enemy', 'враг: красная заливка с диагональной штриховкой'],
  fog: ['sw-fog', 'туман разведки: серая заливка, пунктирная граница'],
  active: ['sw-active', 'территория противника, внутри идут бои: красная сетка'],
  comms: ['sw-comms', 'связь — не цвет: потеря связи отмечается только в карточке части'],
  frontOk: ['sw-front', 'рубеж подтверждён: сплошная линия с зубцами к противнику'],
  frontFog: ['sw-front2', 'рубеж по оценке разведки: пунктир без зубцов; вне разведки линия не рисуется'],
  cut: ['sw-cut', 'перерезано: красная прерывистая линия'],
  route: ['sw-route', 'маршрут сети: тонкая голубая прерывистая линия'],
  inf: ['sw-inf', 'влияние крыла сети: цветная заливка, насыщенность = сила']
};
function iLegend(box, keys) {
  const s = ib('div', 'isec ileg'); s.append(ib('h6', '', 'Расшифровка'));
  keys.filter(Boolean).forEach(k => { const d = ib('div', 'ilg'); d.append(ib('i', LEG[k][0]), ib('span', '', LEG[k][1])); s.append(d); });
  box.append(s);
}

function regionName(id) { const g = GEO_DATA && GEO_DATA.regions.find(r => r.id === id); return g ? g.name : id; }
function inspRegion(box, id) {
  const r = (KP().regions || {})[id] || {}, nm = regionName(id), p = r.power || {};
  iHead(box, 'область', nm, [[MapView.T.reg[r.status] || r.status_text || 'под контролем', r.status === 'partly' ? 'warn' : ''], iConfChip(r.conf)]);
  iChange(box, 'political:region:' + id);
  iText(box, r.summary);
  iRows(box, 'Кто держит власть', [['Префект', p.prefect], ['Гарнизон', p.garrison], ['Авторитеты', p.notables], ['L\'Unité', p.unite]]);
  iRows(box, 'Обстановка', [['Снабжение', r.supply], ['Настроения', r.mood]]);
  iLegend(box, ['own', r.status === 'partly' ? 'enemy' : null, id === 'fleuve' ? 'active' : null]);
  if (mapMode() === 'unite') {
    const inf = Object.values(KU().influence || {}).filter(i => i.region === id).map(i => [MapView.T.holder[i.holder], Math.round((i.intensity || 0) * 100) + '% · ' + MapView.confWord(i.conf)]);
    const cells = Object.values(KU().cells || {}).filter(c => c.region === id).map(c => [c.name, MapView.T.cellStatus[c.status] + ' · ' + MapView.T.link[c.link || 'ok']]);
    iRows(box, 'Сеть в области', inf.concat(cells));
  }
  iActions(box, [
    ['Сменить руководство', 'Секретариат, подготовить замену префекта области ' + nm + ': кандидатуры, кто поддержит, кто обидится. Без огласки до моего решения.'],
    ['Ревизия', 'Туре, ревизия кассы и складов области ' + nm + ' в течение недели; доложить расхождения.'],
    ['Усилить патрули', 'Диалло, усилить патрули в области ' + nm + ' силами армии; дружины — только в помощь, под армейским командованием.'],
    ['Переговоры на месте', 'Направить доверенного в область ' + nm + ' для переговоров с местными авторитетами: что им нужно, чего боятся.'],
    ['Разведка', 'Камара, обстановка в области ' + nm + ': кто реально держит власть, следы противника и чужих каналов.'],
    mapMode() === 'unite' ? ['Курьер в область', 'Мариам, отправить курьера к ячейкам области ' + nm + ': сверить людей, связь и настроения.', true] : null
  ]);
}

function nearbyClashes() { return Object.values(KP().markers || {}).filter(m => m.kind === 'clash'); }
function northBlock(box) {
  const city = (KP().markers || {}).saint_louis, z = (KP().zones || {}).ferlo, cl = nearbyClashes();
  const bouts = cl.reduce((a, m) => a + (m.clashes || 1), 0) || (z && z.clashes) || 0;
  iRows(box, 'Северный узел', [['Сен-Луи', city ? (city.status === 'enemy' ? 'под контролем противника' : MapView.T.status[city.status]) : '—'], ['Штурм', city && city.situation === 'assault' ? 'идёт' : 'не начат'], ['Блокада', city && MapView.T.blockade[city.blockade]], ['Связь с пустыней', z && MapView.T.comms[z.comms || 'cut']]]);
  iRows(box, 'Баланс сил', [['Наши у города', city && city.forces_own], ['Противник в городе', city && city.forces_enemy], ['Очаг у Подора', z && z.forces_own], ['Противник в песках', z && z.forces_enemy]]);
  iRows(box, 'Бои у реки', [['Столкновения', bouts ? bouts + ' за сутки (по докладам)' : 'сведений нет'], ['Где', 'левый берег от Дагана до Каскаса']]);
}
function northActions(box) {
  iActions(box, [
    ['Разведка города', 'Камара, разведка Сен-Луи: численность гарнизона, склады, настроения жителей, лазейки в блокаде. Отделить проверенное от слухов.'],
    ['Ужесточить блокаду', 'Диалло, закрыть блокаду Сен-Луи со стороны лагуны и океана; доложить, сколько людей и лодок нужно.'],
    ['Прорыв связи с очагом', 'Диалло, подготовить попытку восстановить связь Подора с очагом в Ферло вдоль реки: силы, риск, сроки. Без моего приказа не начинать.'],
    ['Переброска через сеть', 'Мариам, переброска боеприпасов очагу у Подора обходной тропой от Луги: проводники, верблюды, сроки, кто знает о грузе.', true],
    ['Решение по штурму', 'Диалло, план штурма Сен-Луи: силы, сроки, ожидаемые потери, судьба жителей. Решение о штурме — только моё; до него — блокада.'],
    ['Предложить сдачу', 'Через посредников предложить гарнизону Сен-Луи условия сдачи: жизнь и выход без оружия. Доложить ответ.']
  ], 'Штурм не начат. Любое решение по северу уходит в цикл хода; переброска через сеть может стать известна Старшим или противнику.');
}

function inspMarker(box, id) {
  const m = (KP().markers || {})[id]; if (!m) return closeInspector();
  if ((m.kind === 'foreign' || m.kind === 'offmap') && m.iso) return inspCountry(box, m.iso, m);
  if (m.kind === 'base' || m.kind === 'institution') {
    iHead(box, MapView.T.kind[m.kind], m.name, []);
    iRows(box, '', [['Принадлежит', m.iso ? countryName(m.iso) : null]]);
    iText(box, m.note);
    if (m.iso) { const b = ib('button', 'ilink', 'Досье страны →'); b.type = 'button'; b.onclick = () => openInspector('country', m.iso); box.append(b); }
    return;
  }
  if (m.kind === 'hotspot') return inspHotspot(box, m);
  const T = MapView.T, sit = m.situation || 'quiet';
  iHead(box, T.kind[m.kind] || 'узел', m.name, [[T.status[m.status] || '', m.status === 'enemy' ? 'bad' : m.status === 'contested' ? 'warn' : ''], sit !== 'quiet' ? [T.situation[sit], sit === 'active' || sit === 'threat' ? 'bad' : 'warn'] : null, iConfChip(m.conf)]);
  iChange(box, 'political:marker:' + id);
  if (id === 'saint_louis') {
    iText(box, m.note);
    northBlock(box);
    if (m.report) iText(box, 'Источник: ' + m.report, 'src');
    return northActions(box);
  }
  /* описание зависит от обстановки */
  const dyn = {
    talks: 'Затишье: стороны не стреляют, идёт обмен парламентёрами. Любое движение войск здесь прочтут как ответ.',
    active: 'Активный участок: идут бои, донесения запаздывают и противоречат друг другу.',
    threat: 'Угроза: по донесениям, противник накапливает силы или движется в эту сторону.',
    blockade: 'Блокада: посты держат кольцо, но людей мало, а связь неустойчива.',
    quiet: m.status === 'enemy' ? 'Затишье на стороне противника; сведения редкие и устаревают.' : 'Затишье. Без приказа гарнизон держит позиции.'
  }[sit];
  iText(box, m.note); iText(box, dyn, 'dyn');
  iRows(box, '', [['Силы', m.forces_own], ['Противник', m.forces_enemy], ['Источник', m.report]]);
  if (m.kind === 'capital') {
    /* объекты в черте столицы — списком, а не точками под её значком */
    const near = o => typeof o.lon === 'number' && Math.abs(o.lon - m.lon) < 0.12 && Math.abs(o.lat - m.lat) < 0.12;
    const objs = Object.values(KP().markers || {}).filter(o => ['base', 'institution'].includes(o.kind) && near(o)).map(o => ['marker', o.id, o.name, MapView.T.kind[o.kind]])
      .concat(Object.values(KM().friction || {}).filter(near).map(f => ['friction', f.id, f.name || 'Трение', 'трение сети и власти']));
    if (objs.length) { const sc = ib('div', 'isec'); sc.append(ib('h6', '', 'В городе')); objs.forEach(o => { const b = ib('button', 'idiff'); b.type = 'button'; b.append(ib('b', '', o[2]), ib('span', '', o[3])); b.onclick = () => openInspector(o[0], o[1]); sc.append(b); }); box.append(sc); }
  }
  nodeRows(box, m);
  const nm = m.name, list = [];
  if (m.kind === 'crossing' && m.status === 'enemy') {
    list.push(['Разведать переправу', 'Камара, что известно о переправе «' + nm + '»: охрана, паром, что и сколько по ней идёт к противнику?']);
    list.push(['Перерезать снабжение', 'Диалло, можно ли перерезать снабжение противника через «' + nm + '»: рейд, диверсия, авиация? Цена и риск.']);
  } else if (m.kind === 'crossing') {
    list.push(['Удерживать без огня', 'Конате, переправу «' + nm + '» удерживать; огня первыми не открывать; доложить о любом движении на том берегу.']);
    if (sit === 'talks') list.push(['Ответ парламентёру', 'Конате, передать парламентёру: письмо получено, ответ будет через сутки; до ответа — тишина на участке.']);
    list.push(['Усилить переправу', 'Диалло, что можно перебросить к переправе «' + nm + '» в течение трёх суток без ослабления Тамбакунды?']);
  }
  if (m.kind === 'clash') list.push(['Подробности боя', 'Запросить у очага в Ферло подробности боя «' + nm + '»: потери, боеприпасы, кто командует.', true], ['Поддержать очаг', 'Диалло, чем можно поддержать очаг в Ферло в ближайшие трое суток, не трогая блокаду Сен-Луи?']);
  if (m.kind === 'garrison' || m.kind === 'post' || m.kind === 'outpost') if (m.status === 'gov') list.push(['Усилить', 'Диалло, усилить ' + nm + ': сколько людей и боеприпасов нужно, откуда снять.'], ['Снабжение и связь', 'Наладить снабжение и устойчивую связь с пунктом ' + nm + '; доложить, чего не хватает.']);
  if (m.status === 'enemy' || m.kind === 'hq') list.push(['Досье противника', '__enemy__']);
  if (m.kind === 'event') list.push(['Проверить донесение', 'Камара, проверьте: «' + nm + '». Кто видел, когда, сколько? Подтвердить или снять.']);
  list.push(['Разведка', 'Камара, свежие сведения по пункту «' + nm + '». Отделить проверенное от слухов.']);
  iActionsMixed(box, list);
}
/* узел-якорь: уровень, снабжение по дорожному графу, близость фронта */
function nodeRows(box, m) {
  if (typeof FrontModel === 'undefined' || !MapView.supply) return;
  const sup = MapView.supply(), arc = (MapView.cityArcs() || []).find(c => c.id === m.id), t = FrontModel.tierOf(m);
  const SUP = { ok: 'дорога открыта', threatened: 'под угрозой огня', under_fire: 'под огнём с выступа', cut: 'отрезан · оперативное окружение' };
  const n = sup && sup.nodes[m.id], via = n && n.via.length ? n.via.map(e => sup.edges.find(x => x.id === e)).filter(Boolean) : [];
  const xs = via.flatMap(e => e.crossings.map(c => 'р. ' + c.river + ' (' + c.via + ')'));
  const ST = { contact: 'фронт у окраин', suburban: 'бои в пригородах', urban: 'уличные бои' };
  iRows(box, 'Узел', [['Уровень', FrontModel.TIER_TXT[t]], ['Фронт', arc ? ST[arc.state] + ' · ' + arc.dist_km + ' км' : ''],
    ['Снабжение', n ? SUP[n.status] + (n.status !== 'cut' && via.length ? ' · ' + via.length + ' перегонов от Дакара' : '') : ''], ['Переправы на пути', xs.join(', ')]]);
}
function iActionsMixed(box, list) {
  const enemy = list.find(x => x[1] === '__enemy__');
  iActions(box, list.filter(x => x[1] !== '__enemy__'));
  if (enemy) { const b = ib('button', 'ilink', 'Полное досье противника →'); b.onclick = openEnemy; box.append(b); }
}

function inspZone(box, id) {
  const z = (KP().zones || {})[id]; if (!z) return closeInspector();
  if (z.status === 'active_desert_resistance') {
    iHead(box, 'север · территория противника', z.name, [['у противника', 'bad'], ['идут бои', 'warn'], z.comms === 'cut' ? ['наши без связи', 'warn'] : null, iConfChip(z.conf)]);
    iChange(box, 'political:zone:' + id);
    iText(box, z.status === 'active_desert_resistance' ? 'Левый берег реки Сенегал от Дагана до Каскаса, до границы с Мавританией. Местность держат подвижные отряды противника, отдыхать они уходят на мавританский берег. Наш гарнизон Подора и дружины L\'Unité отрезаны внутри и ведут бои. Потеря связи не меняет того, кто держит землю: территория остаётся красной, пока её не отобьют.' : 'Сен-Луи с косой Барбари, Гандьолем и дельтой до Росс-Бетио — у противника. Наши посты блокады у Рао и Росс-Бетио; со стороны океана и лагуны кольца нет. Штурм не начат, связь города с северной пустыней разорвана.', 'dyn');
    northBlock(box);
    if (z.source) iText(box, 'Источник: ' + z.source, 'src');
    iLegend(box, ['active', 'enemy', 'comms']);
    return northActions(box);
  }
  const E = S.player_known.enemy;
  iHead(box, 'сектор противника', z.name || 'Сектор', [[MapView.T.zone[z.status], z.status === 'occupied' ? 'bad' : 'warn'], iConfChip(z.conf)]);
  iChange(box, 'political:zone:' + id);
  iRows(box, 'Противник', [['Лидер', E.leader.name + ' — ' + E.leader.title]].concat(E.assessments.slice(0, 4).map(a => [a.k, a.v])));
  if (z.source) iText(box, 'Источник: ' + z.source + '. Данные на ' + E.updated + '.', 'src');
  iLegend(box, [z.status === 'uncertain' ? 'fog' : 'enemy', 'frontOk', 'frontFog']);
  iActionsMixed(box, [
    ['Разведка сектора', 'Камара, что нового по юго-востоку и по окружению Фаля? Отделить проверенное от слухов.'],
    ['Удерживать линию', 'Конате, удерживать линию; огня первыми не открывать; доклад каждые 12 часов.'],
    ['Переговоры', 'Конате, передать парламентёру: я готов выслушать Фаля; условия — только после проверки письма.'],
    ['Досье противника', '__enemy__']
  ]);
}
/* ---------- свободный фронт: участок линии, котёл, территория, оценочная дуга, переправа ---------- */
const INTEL_CHIP = { CONFIRMED: ['подтверждено', 'ok'], RUMOR_OR_INTEL: ['оценка разведки', 'weak'], HIDDEN: ['вне разведки', 'weak'] };
function frontRows(box, f, ll) {
  if (!f) return;
  const si = ll ? FrontModel.sectorInfo(f, ll) : null, sec = si ? FrontModel.sectorAt(f, si.t) : null;
  const secs = (f.sectors || []).map(x => [x.name || ('участок ' + Math.round(x.t0 * 100) + '–' + Math.round(x.t1 * 100) + '%'),
    x.intel === 'HIDDEN' ? 'вне разведки' : (x.intel === 'RUMOR_OR_INTEL' ? 'оценка · ' : '') + 'силы ' + FrontModel.word3(x.density) + ', огонь ' + FrontModel.word3(x.fire) + ', устойчивость ' + FrontModel.word3(x.stability) + (x.breach ? ' · прорыв' : '')]);
  if (si) {
    iRows(box, 'Участок под курсором' + (sec && sec.name ? ': ' + sec.name : ''), [
      ['Разведка', FrontModel.INTEL_TXT[si.intel]],
      si.intel === 'HIDDEN' ? null : ['Плотность сил', FrontModel.word3(si.density)],
      si.intel === 'HIDDEN' ? null : ['Огонь', FrontModel.word3(si.fire)],
      si.intel === 'HIDDEN' ? null : ['Устойчивость', FrontModel.word3(si.stability)],
      ['Прорыв', si.breach ? 'есть' : ''],
      ['Водный рубеж', si.river ? 'р. ' + si.river.river + ' (' + FrontModel.CAT_TXT[si.river.cat] + ') · оборона +' + Math.round(si.river.bonus * 100) + '%' : ''],
      ['Примечание', si.note]
    ]);
  }
  iRows(box, 'Участки линии', secs);
}
function inspFront(box, id) {
  const fs = KP().fronts || {}, f = fs[id] || fs.se; if (!f) return closeInspector();
  const ll = INSP && INSP.pick, ms = Object.values(KP().markers || {});
  if (f.closed) {
    iHead(box, 'котёл', f.name || 'Котёл', [[f.inside === 'enemy' ? 'окружён противник' : 'окружены наши части', f.inside === 'enemy' ? '' : 'bad'], f.area_km2 ? ['≈' + f.area_km2 + ' км²', ''] : null]);
    iChange(box, 'political:front:' + f.id);
    iText(box, 'Петля линии соприкосновения замкнулась при вклинении. Внутри — сторона, отрезанная от своих; линия котла — кольцо с зубцами к противнику.');
    frontRows(box, f, ll);
    return iActionsMixed(box, f.inside === 'enemy' ? [
      ['Предложить сдачу', 'Через посредников предложить окружённым условия сдачи: жизнь и выход без оружия.'],
      ['Сжать кольцо', 'Диалло, план сжатия котла «' + (f.name || '') + '»: силы, сроки, потери. Без моего приказа не начинать.']
    ] : [
      ['Деблокада', 'Диалло, план деблокирующего удара к окружённым частям: откуда, какими силами, через какие переправы.'],
      ['Снабжение по воздуху/реке', 'Диалло, можно ли снабжать окружённых по реке или сбросом? Риски и сроки.']
    ]);
  }
  if (f.id === 'stl') {
    const city = (KP().markers || {}).saint_louis;
    iHead(box, 'блокадный рубеж', f.name, [[city && city.situation === 'assault' ? 'штурм' : 'штурм не начат', 'warn'], ['кольцо неполное', 'weak']]);
    iChange(box, 'political:front:stl');
    iText(box, 'Линия соприкосновения вокруг города и дельты. Зубцы смотрят на противника. Со стороны лагуны и океана постов нет — этот участок известен только по рассказам.');
    frontRows(box, f, ll);
    northBlock(box);
    iLegend(box, ['frontOk', 'frontFog', 'enemy']);
    return northActions(box);
  }
  const talks = ms.some(m => m.kind === 'crossing' && m.situation === 'talks'), threat = Object.values(KP().intel_arcs || {}).length > 0 || ms.some(m => m.situation === 'threat' && m.status !== 'gov');
  const rum = (f.sectors || []).filter(x => x.intel && x.intel !== 'CONFIRMED').length;
  iHead(box, 'линия соприкосновения', f.name || 'Юго-восточный рубеж', [[talks ? 'затишье · переговоры' : threat ? 'угроза' : 'затишье', talks ? 'warn' : threat ? 'bad' : ''], rum ? [rum + ' участка без подтверждения', 'weak'] : ['по донесениям', 'ok']]);
  iChange(box, 'political:front:' + f.id);
  iText(box, talks ? 'У наших постов севернее Ниоколо ждёт парламентёр; стороны не стреляют. Рубеж проходит севернее Ниоколо; лесной пост и переправа у Мако далеко за ним, у противника.' : threat ? 'Есть признаки нажима противника. Рубеж проходит севернее Ниоколо: лесной пост и переправа у Мако у противника.' : 'Рубеж проходит севернее Ниоколо: лесной пост и переправа у Мако у противника.');
  frontRows(box, f, ll);
  iText(box, f.note, 'src');
  iLegend(box, ['frontOk', 'frontFog', 'enemy']);
  iActionsMixed(box, [
    ['Уточнить рубеж', 'Конате, уточнить положение рубежа восточнее Мако: что видели сами, что со слов?'],
    ['Разведка к Фалеме', 'Камара, разведка участка к Фалеме: кто там стоит и с какой стороны границы.'],
    ['Вернуть Ниоколо', 'Диалло, можно ли вернуть пост Ниоколо ротой из Тамбакунды, не оголяя город?'],
    ['Досье противника', '__enemy__']
  ]);
}
/* территория по полю контроля: клик по заливке */
function inspControl(box, id) {
  if (!id) return closeInspector();
  if (id.indexOf('anchor:') === 0) return inspMarker(box, id.slice(7));
  const f = (KP().fronts || {})[id];
  if (f && (f.closed || id === 'stl')) return inspFront(box, id);
  const E = S.player_known.enemy, ll = INSP && INSP.pick, F = MapView.control && MapView.control();
  const own = F && ll ? F.owner(ll[0], ll[1]) : 'enemy', dfr = F && ll ? Math.round(F.frontDist(ll[0], ll[1])) : null;
  iHead(box, 'территория противника', 'За юго-восточным рубежом', [[own === 'contested' ? 'спорно' : 'у противника', 'bad'], dfr != null ? ['до линии ' + dfr + ' км', ''] : null]);
  iText(box, 'Территория считается от линии соприкосновения, опорных узлов и котлов — не по областям. Смена владельца одного узла даёт локальный контур вокруг него; линия фронта при этом остаётся.');
  iRows(box, 'Противник', [['Лидер', E.leader.name + ' — ' + E.leader.title]].concat(E.assessments.slice(0, 4).map(a => [a.k, a.v])));
  iLegend(box, ['enemy', 'frontOk', 'frontFog']);
  iActionsMixed(box, [
    ['Разведка сектора', 'Камара, что нового по юго-востоку и по окружению Фаля? Отделить проверенное от слухов.'],
    ['Удерживать линию', 'Конате, удерживать линию; огня первыми не открывать; доклад каждые 12 часов.'],
    ['Переговоры', 'Конате, передать парламентёру: я готов выслушать Фаля; условия — только после проверки письма.'],
    ['Досье противника', '__enemy__']
  ]);
}
function inspIntel(box, id) {
  const a = (KP().intel_arcs || {})[id]; if (!a) return closeInspector();
  iHead(box, 'оценка разведки', a.label || 'Вероятное направление удара', [['не подтверждено', 'weak'], iConfChip(a.conf)]);
  iChange(box, 'political:intel:' + id);
  iText(box, 'Пунктирная дуга — раствор неопределённости: куда вероятнее всего придётся удар. Это не позиция противника, а вывод из донесения.');
  iRows(box, '', [['Основание', a.report], ['Направление', Math.round(a.bearing_deg) + '° · раствор ' + Math.round(a.spread_deg || 40) + '°'], ['Глубина оценки', Math.round(a.range_km || 25) + ' км']]);
  iActions(box, [['Проверить', 'Камара, проверьте: «' + (a.label || 'направление удара') + '». Кто видел, когда, сколько? Подтвердить или снять.'], ['Подготовить ответ', 'Диалло, что делаем, если удар пойдёт в направлении «' + (a.label || '') + '»? Резерв, переправы, сроки.']]);
}
function inspXing(box, id) {
  const x = (typeof allCrossings === 'function' ? allCrossings() : FrontModel.CROSSINGS).find(c => c.id === id); if (!x) return closeInspector();
  const KIND = { bridge: 'мост', ferry: 'паром', ford: 'брод' };
  const XS = (S.world_truth && S.world_truth.xing && S.world_truth.xing[x.id]) || null, dead = XS && XS.state === 'destroyed';
  iHead(box, 'переправа', x.name, [[KIND[x.kind] + ' · р. ' + x.river, dead ? 'взорвана' : '']]);
  if (dead) iText(box, 'Переправа взорвана' + (XS.by ? ' (' + XS.by + ')' : '') + '. Пока её не восстановят, через реку здесь можно пройти только вброд.');
  const rain = FrontModel.rainy(S.clock);
  iText(box, 'Удар через реку считается по месту пересечения: у ' + (x.kind === 'bridge' ? 'моста' : 'парома') + ' штраф мал, вброд — велик' + (rain ? ', а в сезон дождей вода высокая' : '') + '. Наступление без переправы останавливается на плацдарме за рекой.');
  iRows(box, 'Форсирование', [['Здесь', x.kind === 'bridge' ? 'штраф ×1.1' : 'штраф ×1.55'], ['Вброд рядом', rain ? 'крупная река ×5.8 · река ×3.4' : 'крупная река ×4 · река ×2.5'], ['Сезон', rain ? 'дожди: вода высокая' : 'сухой сезон']]);
  iActions(box, [['Удерживать переправу', 'Диалло, переправу «' + x.name + '» удерживать; подготовить её уничтожение на случай прорыва — только по моему приказу.'], ['Разведка берега', 'Камара, что на том берегу у переправы «' + x.name + '»?']]);
}
function inspVector(box, id) {
  const v = (KP().vectors || {})[id]; if (!v) return closeInspector();
  iHead(box, MapView.T.vec[v.kind] || 'направление', v.label || 'Направление', [iConfChip(v.conf)]);
  iChange(box, 'political:vector:' + id);
  if (v.report) iText(box, 'Источник: ' + v.report, 'src');
  iActions(box, [['Проверить', 'Камара, проверьте сведения: «' + (v.label || 'передвижение') + '». Кто видел, когда, сколько?'], ['Подготовить ответ', 'Диалло, что делаем, если «' + (v.label || 'это') + '» подтвердится? Варианты на одну страницу.']]);
}
function inspCorridor(box, id) {
  const c = (KP().corridors || {})[id]; if (!c) return closeInspector();
  const T = MapView.T;
  iHead(box, 'коридор · ' + (T.corKind[c.kind] || ''), c.name, [[T.corStatus[c.status], c.status === 'cut' ? 'bad' : c.status === 'threatened' ? 'warn' : 'ok'], iConfChip(c.conf)]);
  iChange(box, 'political:corridor:' + id);
  iText(box, c.note);
  if (c.status === 'cut') iLegend(box, ['cut']);
  iActions(box, [
    c.status === 'cut' ? ['Восстановить связь', 'Диалло, возможно ли восстановить «' + c.name + '»? Силы, риск, сроки.'] : ['Охрана колонн', 'Диалло, выставить охрану колонн на участке «' + c.name + '»; доложить, что нужно.'],
    ['Разведка участка', 'Камара, обстановка на «' + c.name + '»: кто контролирует, где опасно.'],
    ['Обходной путь', 'Транспорт, подобрать обходной путь вместо «' + c.name + '» на случай закрытия.']
  ]);
}
function foreignOf(iso) { const f = (S.player_known.foreign || {})[iso]; if (!f) return null; return typeof f === 'string' ? { note: f } : f; }
function countryName(iso) { if (!GEO_DATA) return iso; const f = GEO_DATA.wa.find(c => c.iso === iso) || GEO_DATA.africa.find(c => c.iso === iso); return f ? stripColonial(f.name) : iso; }
function inspCountry(box, iso, viaMarker) {
  const f = foreignOf(iso) || {}, nm = countryNameNow(iso, f.name || countryName(iso));
  const st = countryStatus(iso);
  const isAfr = GEO_DATA && (GEO_DATA.africa.find(c => c.iso === iso) || {}).afr;
  iHead(box, st ? AFRICA_STATUS_TXT[st[0]] + (st[1] ? ' · ' + st[1] : '') : isAfr ? 'государство' : 'вне театра', nm, [f.attitude ? ['к Дакару: ' + f.attitude, /враж|насторож/.test(f.attitude) ? 'bad' : /сочув/.test(f.attitude) ? 'ok' : ''] : ['сведений мало', 'weak'], iConfChip(f.conf)]);
  if (st) iRows(box, fmtDate(S.clock), [['Статус', AFRICA_STATUS_TXT[st[0]]], ['Метрополия', st[1]], ['', st[2]]]);
  if (iso !== 'SEN') { const w = ib('button', 'iact main', 'Написать правительству'); w.type = 'button'; w.title = 'Открыть переписку с этой страной в штабе'; w.onclick = () => openCountryChat(iso); box.append(w); }
  if (!isAfr && !f.name) iText(box, 'Страна вне театра: проработана частично, доступна для контактов через МИД.', 'src');
  const caps = (typeof AFRICA_CITIES !== 'undefined' ? AFRICA_CITIES : []).filter(c => c[3] === iso).map(c => c[0] + (c[4] ? ' (столица)' : ''));
  iRows(box, '', [['Режим', f.regime], ['Лидер', f.leader], ['Группа', f.congress], ['Города', caps.join(', ')]]);
  if (f.levers && f.levers.length) { const s = ib('div', 'isec'); s.append(ib('h6', '', 'Рычаги давления')); const ul = ib('ul', 'ilist'); f.levers.forEach(l => ul.append(ib('li', '', l))); s.append(ul); box.append(s); }
  iText(box, f.note);
  const C = typeof STATES_1961 !== 'undefined' && STATES_1961[iso];
  if (C) {
    const nd = v => v == null || v === '' ? 'нет данных' : v, a = C.army || {}, E = C.est || {};
    iRows(box, 'Армия (июнь 1961)', [['Численность', a.men != null ? '≈ ' + a.men.toLocaleString('ru-RU') + ' чел.' + (a.men_at ? ' (' + a.men_at + ')' : '') : E.men != null ? '≈ ' + E.men.toLocaleString('ru-RU') + ' чел. (оценка)' : 'нет данных'], ['Командование', nd(a.chief)], ['Качество', nd(a.quality)], ['Вооружение', nd(a.equipment)], ['Авиация', nd(a.air)]]);
    iText(box, a.note);
    iRows(box, 'Государство', [['Иностранные войска', nd(C.foreign_forces)], ['Советники', nd(C.advisers)], ['Бюджет', C.budget || (E.budget ? 'казна: ' + E.budget + ' (оценка)' : 'нет данных')], ['Стабильность', [E.stability && E.stability + ' (оценка)', C.stability].filter(Boolean).join(' — ') || 'нет данных'], ['Опора власти', nd(C.support)], ['Союзы', nd(C.alliances)]]);
    if (C.src && C.src.length) iText(box, 'Источники: ' + C.src.join('; '), 'src');
  }
  if (viaMarker && viaMarker.kind !== 'foreign') iRows(box, 'Узел', [[MapView.T.kind[viaMarker.kind] || 'узел', viaMarker.name], ['', viaMarker.note]]);
  const inis = Object.values(KP().initiatives || {}).filter(i => i.from === iso && i.status !== 'expired');
  if (inis.length) { const s = ib('div', 'isec'); s.append(ib('h6', '', 'Входящие инициативы')); inis.forEach(i => { const b = ib('button', 'idiff'); b.type = 'button'; b.append(ib('b', '', i.title), ib('span', '', MapView.T.ini[i.kind] + ' · ' + MapView.T.iniStatus[i.status])); b.onclick = () => openInspector('initiative', i.id); s.append(b); }); box.append(s); }
  const pl = poleList(iso); if (pl) iRows(box, 'Державы', [['Присутствие', pl]]);
  const POLE = { USA: 'usa', RUS: 'ussr', CHN: 'china' }[iso], pst = POLE && ((S.player_known.poles_state || {}).poles || {})[POLE];
  if (pst) iRows(box, 'Фон холодной войны', [['Линия', pst.stance], ['Канал в Дакар', { none: 'прямого канала нет', embassy: 'посольство', trade: 'торговое представительство', covert: 'тайный канал' }[pst.channel_to_dakar]], ['Присутствие в Африке', (pst.presence || []).map(x => (foreignOf(x) || {}).name || x).join(', ')]]);
  iActions(box, [
    ['Направить посланника', 'МИД, подготовить посланника в ' + nm + ': цель — позиция по прежнему режиму и по межафриканским группам; что можем предложить.'],
    ['Режим границы', 'Диалло и МИД: предложения по режиму границы с ' + nm + ' — закрыть, усилить, оставить как есть; последствия.'],
    ['Торг', 'МИД, что ' + nm + ' может хотеть от нас и что мы готовы дать: транзит, торговля, поддержка в межафриканских делах.'],
    ['Запрос данных', 'Камара, всё по ' + nm + ': контакты с людьми Фаля, агентура, гонцы.']
  ]);
}

function poleList(iso) {
  const ps = (S.player_known.poles_state || {}).poles || {};
  const n = Object.values(ps).filter(p => (p.presence || []).includes(iso)).map(p => p.name);
  return n.length ? n.join(', ') : '';
}
function inspHotspot(box, m) {
  iHead(box, 'очаг кризиса', m.name, [['за пределами Западной Африки', '']]);
  iText(box, m.note);
  iActions(box, [['Справка МИД', 'МИД, справка: «' + m.name + '» — что это значит для нас и для наших соседей.'], ['Наша позиция', 'Секретариат, набросать нашу позицию по теме «' + m.name + '».']]);
}
function inspNprov(box, id) {
  const g = GEO_DATA.nprov.find(p => p.id === id); if (!g) return closeInspector();
  const s = (KP().nprov || {})[id] || {}, f = foreignOf(g.iso) || {};
  iHead(box, 'провинция · ' + (f.name || countryName(g.iso)), g.name, [[MapView.T.np[s.status] || 'нет сведений', s.status === 'hostile' ? 'bad' : s.status === 'tense' ? 'warn' : s.status === 'calm' ? 'ok' : 'weak'], s.pressure != null ? ['давление ' + Math.round(s.pressure * 100) + '%', s.pressure >= 0.5 ? 'warn' : ''] : null, iConfChip(s.conf)]);
  iChange(box, 'political:nprov:' + id);
  iText(box, s.note || 'Сведений о провинции нет.');
  iText(box, 'Заливка провинции: насыщенность = давление у нашей границы; оттенок — спокойно (серо-зелёный), напряжённо (охра), враждебно (красный).', 'src');
  iRows(box, 'Государство', [['Власть', f.leader], ['К Дакару', f.attitude]]);
  iActions(box, [
    ['Разведка у границы', 'Камара, обстановка в провинции ' + g.name + ' (' + (f.name || g.iso) + ') у нашей границы: войска, беглецы, гонцы.'],
    ['Режим границы', 'Диалло, предложения по участку границы напротив провинции ' + g.name + ': усилить, закрыть, оставить.'],
    ['Контакт с местными властями', 'МИД, установить контакт с властями провинции ' + g.name + ' через пограничных вождей или торговцев.']
  ]);
}
function inspInitiative(box, id) {
  const i = (KP().initiatives || {})[id]; if (!i) return closeInspector();
  const f = foreignOf(i.from) || {};
  iHead(box, 'входящая инициатива · ' + MapView.T.ini[i.kind], i.title, [[MapView.T.iniStatus[i.status], i.status === 'new' ? 'warn' : ''], iConfChip(i.conf)]);
  iChange(box, 'political:initiative:' + id);
  iText(box, i.text, 'dyn');
  iRows(box, '', [['От кого', f.name || i.from], ['Получено', 'ход № ' + (i.turn || 0)]]);
  iActions(box, [
    ['Ответить', 'МИД, подготовить ответ на «' + i.title + '»: суть, тон, что обещаем и чего не обещаем.'],
    ['Отклонить', 'МИД, вежливо отклонить «' + i.title + '» и доложить, чем это грозит.'],
    ['Затянуть', 'МИД, затянуть ответ на «' + i.title + '» на неделю, не обижая отправителя.'],
    ['Запросить данные', 'Камара, что стоит за инициативой «' + i.title + '»? Кто её продвигает?']
  ]);
}
function inspSummary(box) {
  const mc = curChanges(), inis = Object.values(KP().initiatives || {}).filter(x => x.status !== 'expired');
  iHead(box, 'штаб · ход № ' + S.turn, 'Сводка хода', [[(mc ? mc.items.length : 0) + ' сдвигов', ''], [inis.filter(x => x.status === 'new').length + ' новых входящих', 'warn']]);
  const keep = n => !(n.classList && (n.classList.contains('ih') || n.classList.contains('ichips')));
  const h1 = ib('div', 'isec'); h1.append(ib('h6', '', 'Входящие инициативы')); box.append(h1);
  const tmp = ib('div'); inspInbox(tmp); box.append(...[...tmp.childNodes].filter(keep));
  const tmp2 = ib('div'); inspDiff(tmp2); box.append(...[...tmp2.childNodes].filter(keep));
}
function inspInbox(box) {
  const list = Object.values(KP().initiatives || {}).filter(i => i.status !== 'expired').sort((a, b) => (a.status !== 'new') - (b.status !== 'new') || (b.turn || 0) - (a.turn || 0));
  iHead(box, 'штаб · входящие', 'Инициативы и давление извне', [[list.filter(i => i.status === 'new').length + ' новых', 'warn']]);
  if (!list.length) return iText(box, 'Входящих инициатив нет.');
  const s = ib('div', 'isec');
  list.forEach(i => {
    const f = foreignOf(i.from) || {}, b = ib('button', 'idiff'); b.type = 'button';
    b.append(ib('b', '', i.title), ib('span', '', (f.name || i.from) + ' · ' + MapView.T.ini[i.kind] + ' · ' + MapView.T.iniStatus[i.status] + (changeOf('political:initiative:' + i.id) ? ' · новое за ход' : '')));
    b.onclick = () => openInspector('initiative', i.id); s.append(b);
  });
  box.append(s);

}
/* вмешательство: что Сенегал может сделать в ответ на событие (черновик приказа в окне штаба) */
const EV_ACTIONS = {
  war: [['Предложить посредничество', 'МИД, предложить посредничество Сенегала в конфликте «%s». Кому писать, через кого, чего ждать?'], ['Призвать к перемирию в ООН', 'Постпред в ООН: выступить с призывом к перемирию в конфликте «%s». Подготовить текст.'], ['Поддержать сторону', 'Штаб и МИД: варианты поддержки одной из сторон в конфликте «%s» — заявление, убежище, деньги, оружие, добровольцы. Риски для нас.']],
  crisis: [['Заявление МИД', 'МИД, проект заявления Сенегала по поводу «%s». Варианты: промолчать, осторожно, твёрдо.'], ['Выступить в ООН', 'Постпред в ООН: наша позиция по вопросу «%s».']],
  coup: [['Признать новую власть', 'МИД: признать новую власть после события «%s»? Что выигрываем и что теряем.'], ['Осудить переворот', 'МИД, проект заявления с осуждением: «%s».'], ['Выждать', 'МИД, по событию «%s» — не торопиться с признанием; собрать сведения через посольства.']],
  diplomacy: [['Направить делегацию', 'МИД, подготовить делегацию Сенегала: «%s». Состав, позиция, чего добиваемся.'], ['Наша позиция', 'Секретариат, тезисы нашей позиции: «%s».']],
  milestone: [['Поздравить и установить отношения', 'МИД, по событию «%s»: поздравление и предложение установить отношения.']],
  nuclear: [['Заявление против испытаний', 'МИД, заявление Сенегала по событию «%s»: против ядерных испытаний; с кем согласовать в Африке.']]
};
function findEvent(id) {
  const st = (typeof AFRICA_EVENTS_1961 !== 'undefined' ? AFRICA_EVENTS_1961 : []).concat(typeof WORLD_EVENTS_1961 !== 'undefined' ? WORLD_EVENTS_1961 : []);
  const e = st.find(x => x[0] === id); if (e) return e;
  const d = (KP().events || {})[id];
  return d ? [d.id, d.name, d.lon, d.lat, d.iso || '', d.type, d.from, d.to, d.text || '', null, d.world] : null;
}
function inspEvent61(box, id) {
  const e = findEvent(id); if (!e) return closeInspector();
  const world = id.indexOf('we_') === 0 || !!e[10], since = MapView.fmtDate(Date.parse(e[6] + 'T00:00:00Z'));
  iHead(box, (world ? 'событие в мире · ' : 'событие в Африке · ') + EV_TYPE_TXT[e[5]], e[1], [[countryName(e[4]), ''], ['с ' + since, 'weak']]);
  iText(box, e[8], 'dyn');
  iText(box, world ? 'Вне театра: событие меняет повестку великих держав и настроения в ООН. Сенегал может ответить — заявлением, голосом в ООН, посредничеством.' : 'Событие в Африке: влияет на соседей, настроения и межафриканские группы. Сенегал может вмешаться.', 'src');
  const R = (typeof REGION_SITUATIONS !== 'undefined' ? REGION_SITUATIONS : []).find(r => r.id === e[9]);
  if (R) { const b = ib('button', 'ilink', 'Показать обстановку на карте →'); b.onclick = () => { MapView.focus(e[2], e[3], 22); openInspector('sit', R.id); }; box.append(b); }
  /* в мире Сенегал вмешивается тремя путями: давление, дипломатия, косвенная поддержка */
  const acts = world ? [
    ['Давление', 'МИД: как Сенегал может надавить в ситуации «' + e[1] + '» — голосование и заявление в ООН, отзыв посла, позиция в группе африканских государств. Цена для нас.'],
    ['Дипломатия', 'МИД: предложить посредничество или добрые услуги Сенегала в ситуации «' + e[1] + '». Через кого выйти на стороны, чего ждать.'],
    ['Косвенная поддержка', 'Штаб и МИД: косвенная поддержка одной из сторон в ситуации «' + e[1] + '» — убежище, стипендии, деньги через третьи страны, голос в ООН. Риски.']
  ] : (EV_ACTIONS[e[5]] || EV_ACTIONS.crisis).map(a => [a[0], a[1].replace('%s', e[1])]);
  if (!world && e[5] === 'war') acts.push(['Направить наблюдателей', 'Штаб и МИД: можем ли мы направить наблюдателей или контингент (в том числе в составе сил ООН) в конфликт «' + e[1] + '»? Цена и риски.']);
  acts.push(['Справка МИД', 'МИД, справка: «' + e[1] + '» — что это значит для Сенегала.']);
  iActions(box, acts);
}
const SIT_KIND = { gov: ['власть', 'sw-sgov'], insurgent: ['повстанцы', 'sw-sins'], secession: ['отделение', 'sw-ssec'], kasai: ['отделение', 'sw-ssec'], rival: ['соперничающее правительство', 'sw-sriv'], trust: ['подопечная территория', 'sw-strust'], strategic: ['стратегическая зона', 'sw-sstr'], foreign: ['иностранные войска', 'sw-sfor'] };
function inspSit(box, id) {
  const [rid, key] = String(id).split('|'), R = (typeof REGION_SITUATIONS !== 'undefined' ? REGION_SITUATIONS : []).find(r => r.id === rid);
  if (!R) return closeInspector();
  const st = MapView.sitStateAt(R);
  let title = R.title, kind = null, note = '', fr = null;
  if (key && key.indexOf('f:') === 0) { fr = st.fronts.find(x => x.f.id === key.slice(2)); if (fr) { title = fr.f.name; kind = fr.f.kind; note = fr.f.note; } }
  else if (key && key[0] === 'p') { const q = R.points[+key.slice(1)]; if (q) { title = q[0]; kind = q[3]; note = q[4]; } }
  else if (key && key[0] === 'l') { const ln = R.lines[+key.slice(1)]; if (ln) { title = ln[0]; note = ln[3]; } }
  else if (key) { const z = R.zones.find(z => z[0] === key); if (z) { title = z[1]; kind = z[2]; note = z[3]; } }
  iHead(box, 'обстановка на ' + st.date, title, [kind ? [R.sides[kind] || SIT_KIND[kind][0], kind === 'gov' ? '' : 'warn'] : null, ['границы приблизительны', 'weak']]);
  if (note) iText(box, note, 'dyn');
  if (fr) iText(box, !fr.poly ? 'Этой зоны больше нет: территория вернулась под власть центра.' : fr.moved ? 'Линия фронта последний раз сдвинулась ' + MapView.fmtDate(Date.parse(fr.moved + 'T00:00:00Z')) + '.' : 'С начала наблюдения линия фронта не менялась.', 'src');
  if (st.phase) { const s0 = ib('div', 'isec'); s0.append(ib('h6', '', 'Сейчас')); s0.append(ib('p', 'ip', st.phase[1])); box.append(s0); }
  { const vec = ((typeof REGION_VECTORS !== 'undefined' && REGION_VECTORS[R.id]) || []).filter(v => MapView.activeAt(v[4], v[5])).map(v => [v[0], (R.sides[v[3]] || '')]); if (vec.length) iRows(box, 'Действия', vec); }
  const s = ib('div', 'isec'); s.append(ib('h6', '', R.title)); s.append(ib('p', 'ip', R.summary)); if (R.nofront) s.append(ib('p', 'ip', R.nofront)); box.append(s);
  if (st.history.length > 1) {
    const h = ib('div', 'isec'); h.append(ib('h6', '', 'Хроника'));
    st.history.slice(0, -1).reverse().forEach(ph => h.append(ib('p', 'ip', MapView.fmtDate(Date.parse(ph[0] + 'T00:00:00Z')) + ' — ' + ph[1])));
    box.append(h);
  }
  const lg = ib('div', 'isec ileg'); lg.append(ib('h6', '', 'Расшифровка'));
  if ((R.fronts || []).length) { const d = ib('div', 'ilg'); d.append(ib('i', 'sw-afront'), ib('span', '', 'линия фронта')); lg.append(d); }
  Object.keys(R.sides).forEach(k => { const d = ib('div', 'ilg'); d.append(ib('span', '', R.sides[k] + (R.rest === k ? ' — вся остальная территория' : ''))); lg.append(d); });
  if (R.lines.length) { const d = ib('div', 'ilg'); d.append(ib('i', 'sw-barrier'), ib('span', '', 'заграждения на границе')); lg.append(d); }
  box.append(lg);
  iActions(box, [
    ['Справка МИД', 'МИД, справка по обстановке: «' + R.title + '» на ' + st.date + '. Кто с кем, что это значит для нас.'],
    ['Наша позиция', 'Секретариат, наша позиция по вопросу «' + R.title + '»: варианты и риски.'],
    ['Связаться со сторонами', 'МИД, через кого можно выйти на стороны конфликта «' + R.title + '»? Нужен ли наш наблюдатель?'],
    ['Предложить посредничество', 'МИД, предложить посредничество Сенегала: «' + R.title + '». Кому писать и чего ждать?'],
    ['Поддержать сторону', 'Штаб и МИД: варианты поддержки одной из сторон («' + R.title + '») — заявление, убежище, деньги, оружие. Риски для нас.']
  ]);
  const b = ib('button', 'ilink', 'Досье страны →'); b.onclick = () => openInspector('country', R.iso); box.append(b);
}
function inspAdm(box, id) {
  const p = GEO_ADM && GEO_ADM.prov.find(x => x.id === id); if (!p) return closeInspector();
  const f = foreignOf(p.iso) || {}, st = countryStatus(p.iso);
  iHead(box, 'провинция · ' + (f.name || countryName(p.iso)), p.name, [st ? [AFRICA_STATUS_TXT[st[0]] + (st[1] ? ' · ' + st[1] : ''), ''] : null, [p.modern ? 'границы современные, приблизительно' : 'деление на 1961 год', 'weak']]);
  const R = (typeof REGION_SITUATIONS !== 'undefined' ? REGION_SITUATIONS : []).find(r => r.iso === p.iso && MapView.activeAt(r.from, r.to));
  if (R) { const st = MapView.sitStateAt(R); iText(box, R.title + '. ' + (st.phase ? st.phase[1] : R.summary.split('. ')[0] + '.'), 'dyn'); }
  const cities = (typeof AFRICA_CITIES !== 'undefined' ? AFRICA_CITIES : []).filter(c => c[3] === p.iso).map(c => c[0]);
  iRows(box, '', [['Страна', f.name || countryName(p.iso)], ['Власть', f.leader], ['Города страны', cities.join(', ')]]);
  iActions(box, [['Справка по провинции', 'МИД, справка по провинции «' + p.name + '» (' + (f.name || p.iso) + '): власть, настроения, связи с нами.'], ['Досье страны', 'МИД, досье по стране «' + (f.name || p.iso) + '».']]);
  if (R) { const b = ib('button', 'ilink', 'Обстановка в регионе →'); b.onclick = () => openInspector('sit', R.id); box.append(b); }
}
function inspPole(box, iso) {
  const ps = S.player_known.poles_state || {}, P2 = ps.poles || {};
  iHead(box, 'фон холодной войны', iso ? 'Державы: ' + ((foreignOf(iso) || {}).name || iso) : 'США · СССР · КНР', [['резерв под будущую вкладку', 'weak']]);
  const CH = { none: 'прямого канала нет', embassy: 'посольство', trade: 'торговое представительство', covert: 'тайный канал' };
  ['usa', 'ussr', 'china'].forEach(k => { const p = P2[k]; if (!p) return; iRows(box, p.name, [['Линия', p.stance], ['Канал в Дакар', CH[p.channel_to_dakar] || p.channel_to_dakar], ['Присутствие', (p.presence || []).map(x => (foreignOf(x) || {}).name || x).join(', ')], ['Достоверность', MapView.confWord(p.conf)]]); });
  iText(box, 'Прямого советского канала в Дакар на старте нет. Данные о державах — оценки МИД.', 'src');
}

function inspCell(box, id) {
  const c = (KU().cells || {})[id]; if (!c) return closeInspector();
  const T = MapView.T;
  iHead(box, T.cellKind[c.kind] || 'ячейка', c.name, [[T.cellStatus[c.status], c.status === 'active' ? 'ok' : c.status === 'unknown' || c.status === 'dormant' ? 'weak' : 'bad'], [T.link[c.link || 'ok'], c.link === 'cut' ? 'bad' : c.link === 'slow' ? 'warn' : ''], c.risk != null ? [MapView.riskWord(c.risk), c.risk >= 0.6 ? 'bad' : c.risk >= 0.4 ? 'warn' : ''] : null, iConfChip(c.conf)]);
  iChange(box, 'unite:cell:' + id);
  iRows(box, '', [['Крыло', c.faction], ['Область', c.region ? regionName(c.region) : 'за границей']]);
  iRows(box, 'Связь с местной политикой', [['', c.politics]]);
  iText(box, c.note); if (c.report) iText(box, 'Источник: ' + c.report, 'src');
  const nm = c.name;
  if (c.kind === 'break') return iActions(box, [['Восстановить связь', 'Мариам, попытаться восстановить связь: «' + nm + '». Кого послать, сколько это займёт.', true], ['Обходной канал', 'Мариам, найти обходной канал вместо оборванного: «' + nm + '».', true], ['Через армию', 'Диалло, может ли армия передать сообщение там, где у сети обрыв: «' + nm + '»?']]);
  iActions(box, [
    ['Отправить курьера', 'Мариам, курьера к «' + nm + '»: сверить людей, связь и настроения; ответ — лично мне.', true],
    ['Свернуть активность', 'Мариам, «' + nm + '» — свернуть активность на неделю, связь только по вызову.', true],
    ['Проверка на крота', 'Камара и Мариам, тихая проверка «' + nm + '» на утечку: кто знает о чём и кому мог передать. Старшим не сообщать.', true],
    ['Давление через Старших', 'Передать Секу Ба: Старшие должны призвать «' + nm + '» к дисциплине и единой линии.', true]
  ]);
}
function inspRoute(box, id) {
  const r = (KU().routes || {})[id]; if (!r) return closeInspector();
  const T = MapView.T;
  iHead(box, r.cargo && r.cargo !== 'couriers' ? 'переброска' : 'курьерский маршрут', r.name, [[T.route[r.status], r.status === 'ok' ? 'ok' : r.status === 'cut' ? 'bad' : 'warn'], r.risk != null ? [MapView.riskWord(r.risk), r.risk >= 0.6 ? 'bad' : ''] : null, iConfChip(r.conf)]);
  iChange(box, 'unite:route:' + id);
  iLegend(box, ['route', r.conf != null && r.conf < 0.5 ? 'fog' : null]);
  iRows(box, '', [['Груз', T.cargo[r.cargo || 'couriers']], ['Окно', r.window]]);
  iText(box, r.note);
  iActions(box, [
    ['Пустить груз', 'Мариам, пустить по маршруту «' + r.name + '» ближайшую партию; доложить, когда дойдёт.', true],
    ['Сменить маршрут', 'Мариам, подобрать замену маршруту «' + r.name + '»: тот, о котором знает меньше людей.', true],
    ['Проверить на слежку', 'Камара, проверить, не отслеживают ли маршрут «' + r.name + '».']
  ]);
}
function inspInfluence(box, id) {
  const i = (KU().influence || {})[id]; if (!i) return closeInspector();
  iHead(box, 'зона влияния', i.name, [[MapView.T.holder[i.holder], ''], ['влияние ' + Math.round((i.intensity || 0) * 100) + '%', ''], iConfChip(i.conf)]);
  iChange(box, 'unite:influence:' + id);
  iText(box, i.note);
  iLegend(box, ['inf']);
  iActions(box, [
    i.holder === 'elders' ? ['Встреча со Старшими', 'Мариам, устроить встречу с Секу Ба до вечера: о единой линии и о том, кто командует дружинами.'] : ['Встреча с Сей', 'Фатума, встреча сегодня: что нужно молодым, чтобы действовать в общей линии.'],
    ['Перетянуть прагматиков', 'Мариам, что можем дать региональным секретарям в обмен на верность: деньги, должности, сроки.', true],
    ['Оценить влияние', 'Камара, оценить, кто реально слушается кого в зоне «' + i.name + '».']
  ]);
}
function inspBlind(box, id) {
  const b = (KU().blind || {})[id]; if (!b) return closeInspector();
  iHead(box, 'слепое пятно сети', b.name, [iConfChip(b.conf)]);
  iText(box, b.note);
  iLegend(box, ['fog']);
  iActions(box, [['Завести связного', 'Мариам, завести связного в зоне «' + b.name + '»: кого можно послать, как прикрыть.', true], ['Запросить армию', 'Диалло, что армия видит в зоне «' + b.name + '»?']]);
}
function inspFriction(box, id) {
  const f = (KM().friction || {})[id]; if (!f) return closeInspector();
  iHead(box, 'зона трения', f.name, [['сеть ↔ власть', 'warn'], iConfChip(f.conf)]);
  iChange(box, 'friction:friction:' + id);
  iText(box, f.note);
  iActions(box, [
    ['Разграничить подчинение', 'Диалло и Мариам: письменно разграничить подчинение армии и дружин в зоне «' + f.name + '».'],
    ['Совместный штаб', 'Создать совместный штаб армии и дружин для зоны «' + f.name + '» под армейским командованием.'],
    ['Отвести дружины', 'Передать Старшим: отвести дружины из зоны «' + f.name + '» до особого распоряжения.', true]
  ]);
}
function inspDiff(box) {
  const mc = curChanges();
  iHead(box, 'ход № ' + S.turn, 'Сдвиги на карте', [[mc ? mc.items.length + ' изменений' : 'изменений нет', '']]);
  if (!mc || !mc.items.length) return iText(box, 'За этот ход карта не менялась.');
  const LAY = { political: 'Политика / Фронт', unite: 'L\'Unité', friction: 'Трение', poles: 'Державы' };
  ['political', 'unite', 'friction', 'poles'].forEach(L => {
    const its = mc.items.filter(i => i.layer === L); if (!its.length) return;
    const s = ib('div', 'isec'); s.append(ib('h6', '', LAY[L]));
    its.forEach(i => {
      const b = ib('button', 'idiff'); b.type = 'button';
      b.append(ib('b', '', i.type === 'region' ? 'Область ' + regionName(i.id) : i.type === 'nprov' ? 'Провинция ' + ((GEO_DATA.nprov.find(p => p.id === i.id) || {}).name || i.id) : i.label), ib('span', '', i.summary || ''));
      b.onclick = () => goToChange(i);
      s.append(b);
    });
    box.append(s);
  });
}
function goToChange(i) {
  if (i.layer === 'unite' && mapMode() !== 'unite') setMapMode('unite');
  if (i.layer === 'political' && mapMode() !== 'political') setMapMode('political');
  if (isFinite(i.lon) && isFinite(i.lat)) MapView.focus(i.lon, i.lat, 220);
  if (!i.removed) openInspector(i.type === 'pole' ? 'pole' : i.type, i.type === 'pole' ? null : i.id);
}

/* ---------- инспектор: открытие ---------- */
/* город или столица из справочника: только то, что есть в данных; действия — черновики приказов в штаб */
function inspCity(box, id) {
  const k = id.indexOf('|'), iso = id.slice(0, k), name = id.slice(k + 1);
  const c = (typeof AFRICA_CITIES !== 'undefined' ? AFRICA_CITIES : []).find(q => q[3] === iso && q[0] === name);
  if (!c) { INSP = null; return; }
  const f = foreignOf(iso) || {}, cn = f.name || countryName(iso), cap = !!c[4];
  const st = countryStatus(iso);
  iHead(box, cap ? 'столица' : 'город', name, []);
  iRows(box, '', [['Страна', cn], ['Статус страны', st ? AFRICA_STATUS_TXT[st[0]] + (st[1] ? ' · ' + st[1] : '') : null]]);
  const list = cap ? [
    ['Наше представительство', 'МИД, есть ли у нас представительство в ' + name + ' (' + cn + ')? Если нет — во что обойдётся открыть и кого послать.'],
    ['Направить посланника', 'МИД, подготовить посланника в ' + name + ': с кем говорить, что просить и что можем предложить.'],
    ['Позиция столицы', 'МИД, справка: как в ' + name + ' смотрят на события в Сенегале, на Фаля и на межафриканские группы.'],
    ['Агентура в столице', 'Камара, что у нас есть в ' + name + ': люди, контакты, связь с окружением Фаля.']
  ] : [
    ['Что известно о городе', 'Камара, справка по ' + name + ' (' + cn + '): обстановка, гарнизон, связь с нашими делами.'],
    ['Агентура в городе', 'Камара, есть ли у нас люди в ' + name + ' и что они могут.']
  ];
  iActions(box, list);
  const b = ib('button', 'ilink', 'Досье страны →'); b.type = 'button'; b.onclick = () => openInspector('country', iso); box.append(b);
}
function openInspector(type, id, refresh) {
  const box = $('#insp');
  const build = {
    region: inspRegion, marker: inspMarker, zone: inspZone, front: inspFront, control: inspControl, intel: inspIntel, xing: inspXing, vector: inspVector, corridor: inspCorridor, country: inspCountry,
    cell: inspCell, route: inspRoute, way: inspWay, faction: inspFaction, influence: inspInfluence, blind: inspBlind, friction: inspFriction, diff: inspDiff,
    nprov: inspNprov, city: inspCity, initiative: inspInitiative, pole: inspPole, inbox: inspInbox, summary: inspSummary, event61: inspEvent61, sit: inspSit, adm: inspAdm
  }[type];
  if (!build) return;
  const scroll = refresh ? box.scrollTop : 0;
  box.textContent = ''; box.dataset.type = type;
  const pick = refresh && INSP && INSP.type === type && INSP.id === id ? INSP.pick : (MapView.lastPick ? MapView.lastPick() : null);
  INSP = { type, id, pick };
  build(box, id);
  if (!INSP) return;
  box.hidden = false; document.body.classList.add('insp-open');
  box.scrollTop = scroll;
  if (!refresh) {
    MapView.setSelected(['city', 'diff', 'pole', 'initiative', 'inbox', 'summary', 'event61', 'sit', 'control', 'xing'].includes(type) ? null : type, id);
    const pt = type === 'marker' ? (KP().markers || {})[id] : type === 'cell' ? (KU().cells || {})[id] : type === 'friction' ? (KM().friction || {})[id] : null;
    if (pt && isFinite(pt.lon)) setTimeout(() => MapView.ensureVisible(pt.lon, pt.lat), 30);
  }
}
/* дорога или железная дорога: что это, куда ведёт, проходит ли через противника; действия — черновики приказов в штаб */
function inspWay(box, id) {
  const w = MapView.wayInfo(id); if (!w) return closeInspector();
  const rail = w.kind === 'rail';
  const chips = [[w.kindTxt, '']];
  if (w.inTheatre) chips.push(w.enemyKm ? ['через противника', 'bad'] : w.contestedKm ? ['спорные участки', 'warn'] : ['по своей территории', 'ok']);
  iHead(box, rail ? 'железная дорога' : 'дорога', w.title, chips);
  const rows = [['Тип', w.kindTxt], ['Длина', '≈' + w.km + ' км']];
  if (w.via.length) rows.push(['Через', w.via.slice(0, 4).join(', ')]);
  if (w.countries.length) rows.push([w.countries.length > 1 ? 'Страны' : 'Страна', w.countries.join(', ')]);
  if (w.inTheatre) rows.push(['Обстановка', w.enemyKm ? '≈' + w.enemyKm + ' км по территории противника' + (w.contestedKm ? ', ≈' + w.contestedKm + ' км спорных' : '') : w.contestedKm ? '≈' + w.contestedKm + ' км по спорной полосе' : 'весь путь по своей территории']);
  if (w.zones.length) rows.push(['Зоны', w.zones.join(', ')]);
  iRows(box, 'Маршрут', rows);
  iText(box, 'Линия — по карте 1961 года. Состояние покрытия, мосты и посты известны только из донесений; ' + (w.inTheatre ? 'дороги и железные дороги задают направления наступления и снабжения: фронт продвигается вдоль них быстрее.' : 'за пределами Сенегала у штаба нет своих глаз.'), 'src');
  const ref = ' [объект карты: ' + w.id + ', ' + w.kindTxt + ' ' + w.title + ', ≈' + w.km + ' км]';
  const name = (rail ? 'железной дороги ' : 'дороги ') + w.title;
  const acts = [['Разведка маршрута', 'Камара, разведка ' + name + ': кто держит участки, мосты и переправы, посты, засады. Отделить проверенное от слухов.' + ref]];
  if (w.inTheatre) {
    acts.push(['Охрана маршрута', 'Диалло, взять под охрану ' + name + ': посты на мостах и развилках, патрули; доложить, сколько людей нужно.' + ref]);
    acts.push([rail ? 'Перевозки по ж/д' : 'Колонна снабжения', (rail ? 'Организовать перевозки по ' : 'Провести колонну снабжения по ') + name + ': что везём, охрана, риск по пути.' + ref]);
    if (w.enemyKm) acts.push(['Перерезать у противника', 'Диалло, план: перерезать ' + name + ' на участке у противника — подрыв моста или засада. Без моего приказа не начинать.' + ref]);
  } else {
    acts.push(['Справка', 'Справка по ' + name + ': кто контролирует, можно ли по ней везти грузы и людей, что известно из прессы и посольств.' + ref]);
  }
  iActions(box, acts);
}
/* повстанці, підпілля, сепаратисти, суперницький уряд — окрема сутність зі своєю територією (як країна) */
/* противник в Сенегале — сторона с территорией (как страна): карточка по сведениям штаба */
function inspSenEnemy(box) {
  const en = (S.player_known && S.player_known.enemy) || {}, ld = en.leader || {};
  const mk = Object.values(KP().markers || {}).filter(m => (m.controller || m.status) === 'enemy');
  iHead(box, 'сторона гражданского конфликта', 'Сторонники Фаля', [['противник', 'bad']]);
  iRows(box, 'Сторона', [['Глава', ld.name ? ld.name + (ld.title ? ', ' + ld.title : '') : '—'], ['Ставка', (mk.find(m => m.kind === 'hq') || {}).name || '—'], ['Статус', CONFLICT_CLASS_TXT.civil_war]]);
  if (mk.length) iRows(box, 'Пункты', mk.map(m => [m.name, MapView.T.kind[m.kind] || '']));
  (ld.lines || []).slice(0, 4).forEach(l => iText(box, l.t, 'dyn'));
  (en.assessments || []).slice(0, 4).forEach(a => iText(box, (a.k ? a.k + ': ' : '') + a.v, 'src'));
}
function inspFaction(box, id) {
  if (id === 'sen|enemy') return inspSenEnemy(box);
  const [rid, kind] = String(id).split('|');
  const R = (typeof REGION_SITUATIONS !== 'undefined' ? REGION_SITUATIONS : []).find(r => r.id === rid); if (!R) return closeInspector();
  const t = MapView.sitStateAt ? MapView.sitStateAt(R) : null;
  const active = (from, to) => MapView.activeAt(from, to);
  const terr = [];
  (R.zones || []).forEach(z => { const o = z[4] || {}; if (z[2] === kind && active(o.from, o.to)) terr.push([z[1], z[3] || '']); });
  if (t) t.fronts.forEach(x => { if (x.f.kind === kind && x.poly) terr.push([x.f.name, x.f.note || '']); });
  const pts = (R.points || []).filter(q => q[3] === kind && active(q[5], q[6])).map(q => [q[0], q[4]]);
  const KT = { insurgent: 'повстанцы / подполье', secession: 'отделившаяся территория', kasai: 'отделившаяся территория', rival: 'соперничающее правительство', foreign: 'иностранные войска', trust: 'подопечная территория' };
  const f0 = (R.fronts || []).find(f => f.kind === kind && active(f.from, f.to)) || { kind };
  const cc = typeof conflictClass !== 'undefined' ? conflictClass(R, f0, conflictOverrides()) : null;
  const un = cc && cc.union;
  iHead(box, KT[kind] || 'сторона конфликта', (un && un.name) || R.sides[kind] || R.title, [[R.title, '']]);
  iRows(box, 'Сторона', [['Конфликт', R.title], ['Против', R.sides.gov || '—'], cc ? ['Статус', CONFLICT_CLASS_TXT[cc.cls]] : null, cc && cc.occupier ? ['Оккупант', ((typeof foreignOf === 'function' && foreignOf(cc.occupier)) || {}).name || cc.occupier] : null, ['На дату', t ? t.date : '']].filter(Boolean));
  if (un) { iRows(box, 'Объединение', [['Входят', un.members.map(id => ((R.fronts || []).find(f => f.id === id) || {}).name || id).join(', ')], ['Столица', un.capital]]); iText(box, un.note, 'src'); }
  /* действия и заграждения — в карточке, не на карте */
  const vec = ((typeof REGION_VECTORS !== 'undefined' && REGION_VECTORS[R.id]) || []).filter(v => v[3] === kind && active(v[4], v[5])).map(v => [v[0], 'с ' + MapView.fmtDate(Date.parse(v[4] + 'T00:00:00Z'))]);
  if (vec.length) iRows(box, 'Действия', vec);
  if ((R.lines || []).length) iRows(box, 'Заграждения', R.lines.map(l => [l[0], l[3] || '']));
  if (terr.length) iRows(box, 'Территория', terr);
  if (pts.length) iRows(box, 'Пункты', pts);
  if (t && t.phase) iText(box, t.phase[1], 'dyn');
  if (R.summary) iText(box, R.summary, 'src');
  /* вмешаться своей страной */
  const nm = (un && un.name) || R.sides[kind] || R.title;
  iActions(box, [
    ['Справка МИД', 'МИД, справка: «' + nm + '» (' + R.title + ') — что это значит для Сенегала.'],
    ['Направить наблюдателей', 'Штаб и МИД: направить наблюдателей в конфликт «' + R.title + '» (сторона: ' + nm + '). Цена и риски.'],
    ['Предложить посредничество', 'МИД, предложить посредничество Сенегала между «' + nm + '» и ' + (R.sides.gov || 'властями') + '. Кому писать и чего ждать?'],
    ['Поддержать сторону', 'Штаб и МИД: варианты поддержки стороны «' + nm + '» — заявление, убежище, деньги, оружие. Риски для нас.'],
    ['Выступить против', 'Штаб и МИД: варианты давления на «' + nm + '» — заявление, санкции, помощь ' + (R.sides.gov || 'властям') + '. Риски для нас.']
  ]);
}
function closeInspector() {
  INSP = null; const box = $('#insp'); box.hidden = true; box.textContent = ''; document.body.classList.remove('insp-open');
  if (GEO_DATA) MapView.setSelected(null);
}
function onMapSelect(type, id) {
  if (type === 'river') return;
  if (type === 'country' && GEO_DATA) MapView.setSelected(null);
  if (type === 'trace') {
    const c = changeOf(id); if (!c) return;
    return goToChange(c);
  }
  openInspector(type, id);
}

async function loadGeo() {
  if (window.__GEO) return window.__GEO;
  const r = await fetch('../data/geo.json?v=' + (window.APP_V || '')); if (!r.ok) throw new Error('geo ' + r.status);
  return r.json();
}
function initMap() {
  loadGeo().then(g => {
    GEO_DATA = g;
    MapView.init($('#map'), $('#maptip'), g, { on_select: onMapSelect, on_empty: () => { }, foreign: iso => foreignOf(iso) });
    MapView.setMode(mapMode());
    renderMap(false);
    $('#maploading').hidden = true;
    fetch('../data/admin1.json?v=' + (window.APP_V || '')).then(r => r.ok ? r.json() : null).then(a => { if (a) { GEO_ADM = a; MapView.setExtra(a); } }).catch(() => { });
    fetch('../data/net.json?v=' + (window.APP_V || '')).then(r => r.ok ? r.json() : null).then(n => { if (n) { window.NET_DATA = n; MapView.setNet(n); } }).catch(() => { });
    /* местность: те же данные читают карта (рельеф) и «Штаб» (модификаторы, сводка маршрута) */
    fetch('../data/terrain.json?v=' + (window.APP_V || '')).then(r => r.ok ? r.json() : null).then(t => { if (t && typeof TERRAIN !== 'undefined') { TERRAIN.set(t); MapView.refreshRelief(); } }).catch(() => { });
  }).catch(e => { $('#maploading').textContent = 'Карта не загрузилась: ' + str(e && e.message, 80); });
  $('#zin').onclick = () => MapView.zoom(1.5);
  $('#zout').onclick = () => MapView.zoom(1 / 1.5);
  document.querySelectorAll('#scope button').forEach(b => b.onclick = () => MapView.view(b.dataset.v));
  document.querySelectorAll('#mapmode button').forEach(b => b.onclick = () => setMapMode(b.dataset.m));
  $('#sumBtn').onclick = () => openInspector('summary');
  /* стиль карты: тёмный (по умолчанию) или цветные страны; выбор хранится в браузере и возвращается одной кнопкой */
  /* единственный режим карты — цветной светлый */
  $('#map').classList.add('style-color');
  $('#railBtn').onclick = e => { e.stopPropagation(); const on = !$('#map').classList.contains('rail-on'); $('#map').classList.toggle('rail-on', on); $('#railBtn').setAttribute('aria-pressed', on); };
  $('#keyBtn').onclick = e => { e.stopPropagation(); $('#mapkey').hidden = !$('#mapkey').hidden; };
  document.addEventListener('click', e => { if (!e.target.closest('#mapkey') && !e.target.closest('#keyBtn')) $('#mapkey').hidden = true; });
}
/* совместимость со старым кодом окон */
function hideCard() { }

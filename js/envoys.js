'use strict';
/* ============================================================
   envoys.js — официальные лица других стран.
   ENVOYS   — послы, консулы и посланники при Сарре (вымышленные люди).
              Карточка персонажа создаётся при первом разговоре или когда
              человека назвал ведущий; до этого он в world_truth не лежит.
   LANDS    — страны раздела «Заграница»: правитель берётся из hidden_world.rulers
              (id) или записан здесь (кто правил на июнь 1961).
   ============================================================ */
const ENVOYS = {
  GIN: ['Мамади Конде', 'm', 41, 'посол Гвинеи', 'wa', 'suit', 'чтобы Сенегал порвал с Парижем', 'что Дакар станет французской базой против Конакри', 'докладывает лично Секу Туре', 'горяч и подозрителен'],
  MRT: ['Сиди ульд Ахмед', 'm', 45, 'представитель Мавритании', 'na', 'trad', 'вывести мавританские ведомства из Сен-Луи без потерь', 'марокканских притязаний', 'ищет, кто поможет против Рабата', 'осторожен и учтив'],
  GMB: ['Артур Пембертон', 'm', 47, 'секретарь британской администрации в Батерсте', 'eu', 'suit', 'чтобы война не перешла реку Гамбия', 'беженцев и контрабанды оружия', 'знает о лодках Джаллоу и закрывает глаза', 'сух и точен', 'Батерст'],
  GNB: ['Дуарте Алмейда', 'm', 50, 'представитель губернатора Португальской Гвинеи', 'eu', 'army', 'не пустить повстанцев через Казаманс', 'второй Анголы', 'держит осведомителей в Зигиншоре', 'подозрителен', 'Бисау'],
  CIV: ['Пьер Куадио', 'm', 44, 'посол Берега Слоновой Кости', 'wa', 'suit', 'удержать Дакар рядом с Парижем', 'примера переворота для соседей', 'пишет в Абиджан и в Париж одни и те же письма', 'любезен и самоуверен'],
  GHA: ['Квеку Асанте', 'm', 48, 'верховный комиссар Ганы', 'wa', 'trad', 'привезти Сарра в Аккру', 'что Сарр объединит Африку раньше Нкрумы', 'обещает деньги, которых в Аккре ещё не дали', 'восторжен'],
  NGA: ['Олуфеми Адейеми', 'm', 52, 'посол Нигерии', 'wa', 'trad', 'удержать союзы от поспешного единства', 'влияния Нкрумы', 'пишет в Лагос, что новая власть не продержится до осени', 'солиден и нетороплив'],
  BFA: ['Бернар Каборе', 'm', 39, 'консул Верхней Вольты', 'wa', 'suit', 'защитить рабочих из Верхней Вольты', 'закрытых границ', 'сам ходит по баракам и записывает имена', 'скромен'],
  NER: ['Ибрагим Маига', 'm', 46, 'консул Нигера', 'wa', 'trad', 'торговый договор на скот и соль', 'переворота у себя дома', 'боится, что солдаты в Ниамее возьмут пример', 'тих'],
  BEN: ['Марсель Агбо', 'm', 43, 'посол Дагомеи', 'wa', 'suit', 'место Дагомеи в любом союзе', 'безденежья своего посольства', 'посольство не платит за дом третий месяц', 'насмешлив и образован'],
  TGO: ['Кодзо Аменьо', 'm', 50, 'торговый представитель Того', 'wa', 'suit', 'продать фосфаты и не ссориться с Ганой', 'поглощения Ганой', 'спрашивает о гарантиях границ', 'деловит'],
  LBR: ['Джеремайя Коулман', 'm', 60, 'посол Либерии', 'wa', 'suit', 'позвать Сарра на конференцию к Табмену', 'радикалов', 'старейшина дипломатов и любит этим пользоваться', 'церемонен'],
  SLE: ['Джон Кук-Тейлор', 'm', 45, 'представитель Сьерра-Леоне', 'wa', 'suit', 'открыть пароходную линию Фритаун — Дакар', 'контрабанды алмазов', 'ищет в Дакаре следы пропавших алмазов', 'точен, как юрист'],
  CMR: ['Поль Нджойя', 'm', 40, 'консул Камеруна', 'wa', 'suit', 'выяснить, кто в Дакаре помогает камерунским повстанцам', 'повстанцев', 'следит за камерунскими студентами', 'замкнут'],
  COD: ['Жюстен Мбала', 'm', 33, 'посланник Леопольдвиля', 'wa', 'suit', 'вернуть сенегальские симпатии правительству в Леопольдвиле', 'что завтра в столице будет другая власть', 'не уверен, какому правительству служит', 'нервен'],
  MAR: ['Идрис Бенани', 'm', 49, 'посол Марокко', 'na', 'trad', 'признание прав Марокко на Мавританию', 'союза Дакара с Нуакшотом', 'предлагает фосфатную сделку в обмен на молчание', 'галантен и остр'],
  TUN: ['Монсеф Карауи', 'm', 44, 'посол Туниса', 'na', 'suit', 'поддержку в споре о Бизерте', 'войны с Францией', 'готов быть посредником между Сарром и Парижем', 'умерен'],
  DZA: ['Рашид Меддах', 'm', 35, 'представитель временного правительства Алжира', 'na', 'work', 'признание, оружие и деньги для войны', 'слежки французов', 'ночует каждый раз в новом доме', 'горяч и прям'],
  EGY: ['Махмуд Сабри', 'm', 42, 'посол Объединённой Арабской Республики', 'na', 'suit', 'пригласить Сарра в Каир', 'израильских советников в Африке', 'бывший офицер, предлагает инструкторов', 'уверен в себе'],
  ETH: ['Тесфайе Волде', 'm', 51, 'посол Эфиопии', 'wa', 'suit', 'чтобы штаб единой Африки был в Аддис-Абебе', 'республиканских настроений', 'помнит декабрьский мятеж против императора', 'церемонен'],
  GBR: ['Хью Мэннинг', 'm', 55, 'британский посол', 'eu', 'suit', 'спокойствие вокруг Гамбии', 'советского флота в Дакаре', 'считает, что Лондон следит за этим переворотом невнимательно', 'скептик'],
  RUS: ['Геннадий Соколов', 'm', 50, 'советник советской миссии', 'eu', 'suit', 'открыть посольство', 'что американцы успеют раньше', 'может обещать учёбу и врачей, но не оружие', 'радушен и внимателен'],
  CHN: ['Чэнь Вэйго', 'm', 46, 'посланник из Пекина, приехал без объявления', 'na', 'suit', 'признание Пекина', 'что его вышлют', 'говорит о рисе и крестьянах, слушает о войне', 'спокоен'],
  DEU: ['Вальтер Хаген', 'm', 53, 'торговый советник ФРГ', 'eu', 'suit', 'контракт на порт и дороги', 'признания Восточной Германии', 'привёз кредит, но с условием', 'педантичен'],
  YUG: ['Милан Петрович', 'm', 45, 'посол Югославии', 'eu', 'suit', 'привезти Сарра на встречу неприсоединившихся в Белград', 'войны блоков', 'бывший партизан, даёт советы о войне в лесу', 'тёплый и прямой'],
  LBN: ['Камиль Азар', 'm', 48, 'консул Ливана', 'na', 'suit', 'защитить ливанских торговцев', 'погромов', 'родственник Хури по жене', 'общителен'],
  CUB: ['Рамон Эррера', 'm', 30, 'посланник Гаваны, проездом', 'na', 'army', 'найти друзей в Африке', 'американцев', 'после Плайя-Хирон верит, что победить можно любого', 'пылок'],
  IND: ['Рагхунатх Мехта', 'm', 54, 'посол Индии', 'na', 'suit', 'держать Африку вне блоков', 'раздела Конго', 'пишет Неру длинные честные письма', 'мудр и мягок'],
  UNO: ['Эрик Линдстрём', 'm', 44, 'представитель ООН', 'eu', 'suit', 'допуск к пленным и беженцам', 'второго Конго', 'просит сенегальский батальон для Конго и понимает, что его не дадут', 'устал'],
  VAT: ['монсеньор Поль Ренар', 'm', 56, 'представитель Святого престола', 'eu', 'suit', 'защитить миссии и школы', 'закрытия католических школ', 'через приходы знает о беженцах больше, чем префекты', 'мягок и осторожен']
};
/* страны по кругам; у страны: id правителя или [имя, титул] на июнь 1961 */
const LANDS = [
  ['Соседи', { MLI: 'mali_keita', GIN: 'guinea_toure', MRT: 'mauritania_daddah', GMB: 'gambia_windley', GNB: 'pt_salazar', CIV: 'ivory_houphouet' }],
  ['Африка', { GHA: 'ghana_nkrumah', NGA: 'nigeria_balewa', BFA: 'uppervolta_yameogo', NER: 'niger_diori', BEN: 'dahomey_maga', TGO: 'togo_olympio', LBR: 'liberia_tubman', SLE: 'sierraleone_margai', CMR: 'cameroon_ahidjo', TCD: 'chad_tombalbaye', CAF: 'car_dacko', COG: 'congob_youlou', GAB: 'gabon_mba', COD: 'congol_kasavubu', MAR: 'morocco_hassan', DZA: 'algeria_gpra', TUN: 'tunisia_bourguiba', LBY: 'libya_idris', EGY: 'egypt_nasser', SDN: 'sudan_abboud', ETH: 'ethiopia_haile', SOM: 'somalia_osman', KEN: 'kenya_kenyatta', TZA: 'tanganyika_nyerere', MDG: 'madagascar_tsiranana', AGO: 'angola_roberto', ZAF: 'safrica_verwoerd' }],
  ['Мир', { FRA: 'fr_degaulle', USA: 'us_kennedy', RUS: 'su_khrushchev', GBR: 'uk_macmillan', PRT: 'pt_salazar', CHN: ['Мао Цзэдун', 'председатель ЦК Компартии Китая'], DEU: ['Конрад Аденауэр', 'канцлер ФРГ'], YUG: ['Иосип Броз Тито', 'президент Югославии'], IND: ['Джавахарлал Неру', 'премьер-министр Индии'], CUB: ['Фидель Кастро', 'премьер-министр Кубы'], LBN: ['Фуад Шехаб', 'президент Ливана'], UNO: 'un_hammarskjold', VAT: ['Иоанн XXIII', 'папа римский'] }]
];
const LAND_NAME = { COD: 'Конго (Леопольдвиль)', COG: 'Конго (Браззавиль)', EGY: 'Египет (ОАР)',  UNO: 'ООН', VAT: 'Ватикан', YUG: 'Югославия', LBN: 'Ливан', CUB: 'Куба', IND: 'Индия', DEU: 'ФРГ', CHN: 'Китай', RUS: 'СССР', GBR: 'Великобритания', PRT: 'Португалия' };
const landName = iso => LAND_NAME[iso] || ctyName(iso);
/* свои люди, которые уже представляют страну */
const LAND_FACE = { GIN: ['conakry'], FRA: ['leroy', 'bertrand', 'morel'], MLI: ['bamako'], USA: ['whitaker'], RUS: ['orlov'], GMB: ['jallow'] };
const envId = iso => 'en_' + iso.toLowerCase();
function landRuler(iso) {
  const g = LANDS.find(x => x[1][iso]), r = g && g[1][iso]; if (!r) return null; if (Array.isArray(r)) return { id: iso, name: r[0], title: r[1] };
  const n = (((S.hidden_world || {}).rulers || {}).npcs || {})[r]; return n ? { id: r, name: String(n.name).replace(/\s*\(.*$/, ''), title: n.title } : null;
}
/* карточка посла: появляется в мире, когда с ним заговорили или о нём написал ведущий */
function envoyJoin(iso) {
  const e = ENVOYS[iso], id = envId(iso), N = S.world_truth.npcs; if (!e) return null; if (N[id]) return id;
  N[id] = { name: e[0], sex: e[1], age: e[2], role: e[3], faction: 'внешний игрок', side: 'foreign', location: e[10] || 'Дакар', origin: e[4], dress: e[5], second: true, knows_lunite: 'none', goals: [e[6]], fears: [e[7]], threads: [e[8]], voice: e[9], betrayal_readiness: 'служит своей стране', attitude_to_sarr: 'присматривается к новой власти', last_action: 'представился новой власти' };
  return id;
}
/* ведущий назвал посла по имени — значит, он вошёл в игру */
function envoyScan(r) { let t; try { t = JSON.stringify(r); } catch (e) { return; } Object.keys(ENVOYS).forEach(iso => { if (t.includes(ENVOYS[iso][0]) || t.includes('"' + envId(iso) + '"')) envoyJoin(iso); }); }
Object.keys(ENVOYS).forEach(iso => { PERSON_ISO[envId(iso)] = iso; PORTRAIT_HEROES.push(envId(iso)); });
const envoyCtx = () => Object.keys(ENVOYS).filter(iso => !S.world_truth.npcs[envId(iso)]).map(iso => envId(iso) + ': ' + ENVOYS[iso][0] + ', ' + ENVOYS[iso][3]);

/* ---------- раздел «Заграница» ---------- */
let abroadIso = '';
function rulerFace(r, iso, cls) { const f = framed(r.id, r.name, cls); if (!REAL_PHOTO[r.id]) { const fl = flagEl(iso); if (fl) { const m = f.querySelector('.mat'); m.textContent = ''; m.classList.add('isfl'); m.append(fl); } } return f; }
function envoyTile(iso) {
  const id = envId(iso), e = ENVOYS[iso], b = el('button', 'pt'); b.type = 'button'; b.append(framed(id, e[0]));
  const t = el('span', 'ptx'); t.append(el('b', '', e[0]), el('small', '', e[3])); b.append(t); b.onclick = () => { envoyJoin(iso); talkTo(id); }; const u = S.world_truth.npcs[id] ? chatUnread(id) : 0; if (u) b.append(el('span', 'ub', String(u))); return b;
}
const facesOf = iso => (LAND_FACE[iso] || []).filter(aliveNpc);
function viewAbroad(v) {
  if (abroadIso) return viewLand(v, abroadIso);
  const N = S.world_truth.npcs, own = new Set([].concat(...Object.values(LAND_FACE)));
  LANDS.forEach(([t, L]) => { const g = tier(v, 'lands', t); Object.keys(L).forEach(iso => {
    const r = landRuler(iso), b = el('button', 'land'); b.type = 'button'; b.append(r ? rulerFace(r, iso, 'sm') : flagEl(iso) || el('i', 'flg none'));
    const x = el('span', 'ldt'), h = el('b', '', landName(iso)), fl = flagEl(iso); if (fl && r && REAL_PHOTO[r.id]) h.prepend(fl); x.append(h); if (r) x.append(el('small', '', r.name)); b.append(x);
    const n = chatUnread('c:' + iso) + facesOf(iso).concat(N[envId(iso)] ? [envId(iso)] : []).reduce((a, i) => a + chatUnread(i), 0); if (n) b.append(el('span', 'ub', String(n)));
    b.onclick = () => { abroadIso = iso; renderStaff(); $('#sview').scrollTop = 0; }; g.append(b);
  }); });
  const rest = Object.keys(N).filter(id => aliveNpc(id) && grpOf(id) === 'foreign' && !own.has(id) && !/^en_/.test(id) ); if (rest.length) { const d = tier(v, 'row', 'Другие люди'); rest.forEach(id => d.append(pTile(id, { sub: roleShort(id) }))); }
}
function viewLand(v, iso) {
  const back = el('button', 'lback', 'Все страны'); back.type = 'button'; back.onclick = () => { abroadIso = ''; renderStaff(); }; v.append(back);
  const f = (typeof foreignOf === 'function' && foreignOf(iso)) || {}, r = landRuler(iso), top = el('div', 'ltop'); v.append(top);
  if (r) top.append(rulerFace(r, iso, 'xl')); const t = el('div', 'ltx'), h = el('h3', '', landName(iso)), fl = flagEl(iso); if (fl) h.prepend(fl); t.append(h); if (r) t.append(el('b', '', r.name), el('small', '', r.title));
  if (f.attitude) t.append(relLine('К вам: ' + f.attitude, '')); if (f.note) t.append(el('p', 'ctext', f.note)); top.append(t);
  const act = el('div', 'cact'); [['Написать правительству', 'telegram', () => openCountryChat(iso)], ['Приказ послам', 'dip', () => writeOrder('МИД, ' + landName(iso) + ': ')]].concat(/UNO|VAT/.test(iso) ? [] : [['Показать на карте', 'place', () => { openChat(false); focusCountry(iso); }]]).forEach(([a, ic, fn]) => { const b = el('button', 'cbtn'); b.type = 'button'; b.innerHTML = Ic(ic); b.append(el('span', '', a)); b.onclick = fn; act.append(b); }); act.classList.add('n' + act.children.length); v.append(act);
  const ids = facesOf(iso); if (ids.length || ENVOYS[iso]) { const d = tier(v, 'row', 'Представители'); if (ENVOYS[iso]) d.append(envoyTile(iso)); ids.forEach(id => d.append(pTile(id, { sub: roleShort(id) }))); }
  const C = typeof STATES_1961 !== 'undefined' && STATES_1961[iso]; if (C) { const s = el('section', 'cs'); v.append(el('h6', 'pgh', 'Что известно'), s); const a = C.army || {}, E = C.est || {};
    [['Армия', a.men != null ? '≈ ' + a.men.toLocaleString('ru-RU') + ' человек' : E.men != null ? '≈ ' + E.men.toLocaleString('ru-RU') + ' человек, оценка' : ''], ['Союзы', C.alliances], ['Чужие войска', C.foreign_forces]].forEach(([k, x]) => { if (x) s.append(relLine(k + ': ' + x, '')); }); }
}

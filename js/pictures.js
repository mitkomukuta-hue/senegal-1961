'use strict';
/* ============================================================
   pictures.js — какая картинка идёт к событию, новости, итогу хода,
   стране, области и человеку.
   Снимки: цветные слайды 1962 года (Маартен ван Дис, Центр изучения
   Африки в Лейдене, лицензия CC BY-SA 4.0) — у нас выправлен цвет и
   обрезаны края. Остальное — рисованные сцены из scenes.js.
   Снимок Сенегала ставится только к делам Сенегала, снимок Мали —
   только к Мали; там, где подходящего снимка нет, — рисунок.
   ============================================================ */
const PHOTO_BY = 'Маартен ван Дис / ASC Leiden, CC BY-SA 4.0';
const PHOTOS = {
  '076': ['Паром на Вольте, Гана, февраль 1962', '50% 80%'], '081': ['Стройка плотины Акосомбо, Гана, февраль 1962', '50% 60%'], '093': ['Арка независимости, Аккра, 1962', '60% 40%'],
  '113': ['Двигатели самолёта, март 1962', '50% 70%'], '114': ['Деревни с борта самолёта, март 1962', '50% 60%'], '116': ['Национальное собрание Мали, Бамако, 1962', '50% 50%'],
  '118': ['Оросительный канал, Сегу, Мали, 1962', '50% 60%'], '119': ['Глиняная мечеть, Сегу, Мали, 1962', '50% 60%'], '125': ['Правительственный дом, Бамако, 1962', '50% 45%'],
  '131': ['Стройка в центре Дакара, март 1962', '50% 60%'], '133': ['Дорога под баобабами, Дакар, март 1962', '40% 50%'], '134': ['Добыча фосфатов, Сенегал, апрель 1962', '50% 50%'], '137': ['Экскаватор на фосфатах, апрель 1962', '60% 60%'],
  '140': ['Грузовик с флагами, Дакар, 4 апреля 1962', '50% 60%'], '141': ['Регулировщик у рынка Сандага, Дакар, 1962', '45% 55%'], '142': ['Женщины на берегу, Дакар, 1962', '50% 55%'], '143': ['Толпа у дворца, Дакар, 4 апреля 1962', '50% 60%'],
  '145': ['Парад, Дакар, 4 апреля 1962', '50% 68%'], '147': ['Оркестр на параде, Дакар, 1962', '50% 65%'], '149': ['Строй солдат, Дакар, 1962', '50% 60%'], '150': ['Знаменосцы, Дакар, 4 апреля 1962', '70% 45%'],
  '151': ['Колонна с флагами, Дакар, 1962', '50% 55%'], '154': ['Офицер перед строем, Дакар, 1962', '50% 50%'], '156': ['Конная гвардия, Дакар, 1962', '50% 40%'], '157': ['Офицер верхом, Дакар, 1962', '60% 60%'],
  '158': ['Мотоциклисты эскорта, Дакар, 1962', '40% 65%'], '160': ['Зрители и бронемашина, Дакар, 1962', '60% 60%'], '161': ['Армейские грузовики, Дакар, 1962', '50% 60%'], '162': ['Офицеры в джипе, Дакар, 1962', '55% 65%'],
  '179': ['Люди на празднике, Дакар, 1962', '50% 60%'], '182': ['Гонки пирог, Дакар, 1962', '50% 40%'], '185': ['Пароход у причала, порт Дакара, апрель 1962', '50% 45%'], '190': ['Рынок Сандага, Дакар, 4 апреля 1962', '50% 85%'],
  '192': ['Драга на фосфатах Таибы, апрель 1962', '50% 50%']
};
/* тема → [что искать в тексте, картинки для Сенегала, картинки для мира]. Порядок решает при равенстве очков. */
const PIC_TOPICS = {
  space: [/космос|космонавт|астронавт|спутник|орбит|на Лун|Гагарин|Байконур/gi, ['space'], ['space']],
  missile: [/ракет|блокад\S* Куб|Карибск/gi, ['missile'], ['missile']],
  wall: [/Берлин|железн\S* занавес|колюч\S* проволок/gi, ['wall'], ['wall']],
  jungle: [/Вьетнам|вьетконг|вертол[её]т|Индокита|Лаос/gi, ['jungle'], ['jungle']],
  vote: [/выбор(?!к)|голосован|избират|урн[аыу]\b|бюллетен/gi, ['vote'], ['vote']],
  trial: [/\bсуд[аеуя]?(?![а-яё])|(?<![а-яё])суд(?![а-яё])|трибунал|приговор|процесс над/gi, ['trial'], ['trial']],
  funeral: [/похорон|траур|скончал|погребен|прощани/gi, ['funeral'], ['funeral']],
  refugees: [/беженц|бегут из|переселен|изгнан/gi, ['refugees'], ['refugees']],
  strike: [/забастов|стачк|пикет/gi, ['strike'], ['strike']],
  factory: [/завод|фабрик|нефт|электростанц|промышлен/gi, ['factory'], ['factory']],
  bridge: [/(?<![а-яё])мост(?!и )|переправ/gi, ['bridge'], ['bridge']],
  press: [/газет|журналист|редакц|типограф|цензур/gi, ['press'], ['press']],
  hospital: [/больниц|врач|эпидеми|холер|оспа|вакцин|маляри/gi, ['hospital'], ['hospital']],
  school: [/школ|учител|университет|грамотност|ученик/gi, ['school'], ['school']],
  drought: [/засух|голод(?!н)|неурож|колодц/gi, ['drought'], ['drought']],
  flood: [/наводнен|ливн|ураган|бур[яи](?![а-яё])|затоп|землетряс/gi, ['flood'], ['flood']],
  atom: [/ядерн|атомн|реггане|испытани\S* бомб/gi, ['atom'], ['atom']],
  coup: [/переворот|путч|мятеж|свергн|хунт/gi, ['coup', '160'], ['coup']],
  front: [/фронт|\bбой|бо[яиё][ а,.м]|наступ|атак|штурм|обстрел|окруж|потер[ияь]|отступ|засад|линии огня|перестрел|войн/gi, ['front', '161', 'convoy'], ['front', 'convoy']],
  army: [/арми|войск|солдат|бригад|батальон|рот[ауы]\b|мобилиз|призыв|парад|гарнизон|офицер|генерал|полковник|оружи/gi, ['150', '149', '154', '162', '145'], ['convoy', 'front']],
  police: [/арест|полици|заговор|обыск|тюрьм|диверси|покушен|жандарм|шпион|утечк|предател/gi, ['police', '141', '158'], ['police']],
  port: [/порт[аеу]?\b|докер|причал|пароход|груз[аыо]|гаван|экспорт|импорт|корабл/gi, ['185', 'port'], ['port']],
  sea: [/флот|катер|берегов|океан/gi, ['sea'], ['sea']],
  rail: [/железн\S* дорог|поезд|вагон|эшелон|станци/gi, ['rail'], ['rail']],
  mine: [/фосфат|рудник|шахт|карьер|добыч/gi, ['192', '137', '134'], ['build']],
  crowd: [/митинг|демонстрац|толп|протест|волнен|студент|профсоюз|беспоряд|жител|горожан/gi, ['143', '179', '151', 'crowd'], ['crowd']],
  money: [/казн[аеыу]|бюджет|деньг|франк|налог|жаловань|зарплат|кредит|заём|займ|банк|долг/gi, ['money'], ['money']],
  harvest: [/арахис|урожай|посев|зерн|продовольств|кооператив/gi, ['harvest', '133'], ['harvest']],
  market: [/рын[ок]|базар|торгов|лавк|цен[аы]\b/gi, ['190', 'market', '141'], ['market']],
  build: [/строит|дорог[аиу]|плотин|жиль[её]/gi, ['131', 'build', '133'], ['build']],
  mosque: [/шейх|марабут|мечет|братств|мусульман|имам|молит|паломн/gi, ['mosque'], ['mosque']],
  radio: [/радио|эфир|пресс|листов|обращени\S* к/gi, ['radio'], ['radio']],
  summit: [/конференц|саммит|\bООН\b|перегов|договор|соглашен|делегац|посол|посланник|признал|посольств|парламент[её]р|совещан/gi, ['summit', '147'], ['summit', 'abroad']],
  freedom: [/независим|провозгла|суверенитет|референдум|конституц/gi, ['151', 'freedom', '156', '140'], ['freedom']],
  network: [/L.Unit|сет[ьи]\b|ячейк|подполь|курьер|старши[ехм]/gi, ['network'], ['network']],
  river: [/рек[аеиу]\b|пирог|паром|берег[ау]?\b|Подор|Матам|Даган|Гамби/gi, ['182', 'river'], ['river']],
  desert: [/пустын|караван|Мавритан|кочев|Сахар/gi, ['desert'], ['desert']],
  forest: [/Казаманс|Зигиншор|джунгл|\bлес/gi, ['forest'], ['forest']],
  village: [/деревн|сел[оаеу]\b|крестьян|вожд/gi, ['142', 'savanna'], ['savanna']],
  plane: [/самол[её]т|авиа|аэродром|аэропорт|вылет/gi, ['113', 'plane', '114'], ['plane']],
  palace: [/правительств|дворец|комитет|указ|декрет|президент|министр|власт/gi, ['143', 'palace', '156'], ['palace', 'abroad']],
  council: [/штаб|доклад|донесени/gi, ['council', 'desk'], ['council']]
};
const KIND_TOPIC = { war: 'front', coup: 'coup', crisis: 'crowd', diplomacy: 'summit', milestone: 'freedom' };
const ISO_PICS = { MLI: { any: ['116', '125'], village: ['119', '118'], river: ['118'], mosque: ['119'], palace: ['125', '116'], summit: ['116'], freedom: ['116'] }, GHA: { any: ['093', '076'], freedom: ['093'], build: ['081'], river: ['076', '081'], summit: ['093'] } };
const picHash = t => { let h = 7; for (const c of String(t)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

/* c: {title, text, kind, iso, topic} → имя картинки: номер снимка или рисованной сцены */
function pictureFor(c) {
  c = c || {};
  const text = String(c.text || ''), title = String(c.title || ''), home = !c.iso || c.iso === 'SEN';
  let best = PIC_TOPICS[c.topic] ? c.topic : null;
  if (!best) {
    let top = 0;
    Object.keys(PIC_TOPICS).forEach(k => {
      const rx = PIC_TOPICS[k][0], a = (title.match(rx) || []).length, b = (text.match(rx) || []).length;
      const s = a * 3 + Math.min(b, 3) + (KIND_TOPIC[c.kind] === k ? 2.5 : 0) - (k === 'council' || k === 'palace' ? .6 : 0);
      if (s > top) { top = s; best = k; }
    });
    if (!best) best = KIND_TOPIC[c.kind] || (home ? 'council' : 'summit');
  }
  const own = ISO_PICS[c.iso];
  const list = own ? own[best] || (/front|coup|police|atom|army/.test(best) ? PIC_TOPICS[best][2] : own.any) : PIC_TOPICS[best][home ? 1 : 2];
  let i = picHash(title + text) % list.length;
  if (c.avoid && list.length > 1 && list[i] === c.avoid) i = (i + 1) % list.length;
  return list[i];
}
/* сама картинка: снимок или сцена; снимок не загрузился — на его месте рисунок */
function picEl(name, cls) {
  const d = document.createElement('div'); d.className = 'pic ' + (cls || '');
  const ph = PHOTOS[name];
  if (ph) {
    const im = document.createElement('img'); im.alt = ''; im.loading = 'lazy'; im.decoding = 'async'; im.style.objectPosition = ph[1]; im.src = 'img/photo/' + name + '.webp';
    im.onerror = () => { d.classList.remove('ph'); d.removeAttribute('title'); d.innerHTML = Sc.svg('city'); };
    d.classList.add('ph'); d.title = 'Архивный снимок: ' + ph[0]; d.append(im);
  } else d.innerHTML = Sc.svg(Sc.has(name) ? name : 'desk');
  return d;
}

/* ---------- места ---------- */
const LAND = { desert: 'MRT DZA LBY EGY TCD NER ESH SDN SOM DJI MAR TUN NAM', forest: 'GNB GIN LBR SLE CIV CMR GAB COG COD GNQ CAF UGA RWA BDI MDG', savanna: 'GMB BFA BEN TGO NGA AGO ZMB ZWE MOZ KEN TZA ETH ERI BWA ZAF MWI LSO SWZ' };
function countryPic(iso) { if (ISO_PICS[iso]) return ISO_PICS[iso].any[0]; for (const k in LAND) if (LAND[k].includes(iso)) return k; return 'abroad'; }
function placePic(name) {
  const n = String(name || '');
  return /Дакар|Кап-Вер|Зелён/i.test(n) ? '141' : /Казаманс|Зигиншор|Колда|Седиу/i.test(n) ? 'forest' : /Флёв|Река|Сен-Луи|Подор|Матам|Ричард|Даган|Бакел/i.test(n) ? 'river' : /Тиес|Таиб/i.test(n) ? 'rail' : /Диурбел|Туба|Тива/i.test(n) ? 'mosque' : /Салум|Каолак|Каффрин|Фатик/i.test(n) ? 'money' : /Луг|Лингер|Ферло/i.test(n) ? 'desert' : 'savanna';
}

/* ---------- люди: вырезанный снимок и цвет стороны ---------- */
const SIDE_COL = { own: 'palm', net: 'ochre', enemy: 'lat', foreign: 'slate', state: 'indigo', top: 'indigo', group: 'indigo' };
function cutoutFor(id) { const p = portraitFor(id); return p ? p.replace('portraits/', 'people/') : null; }
/* за спиной человека — его дело: военный — у колонны, казначей — у мешков арахиса, сеть — ночной двор */
function personPic(p, grp) {
  const r = String((p && p.role) || '');
  return grp === 'net' ? 'network' : grp === 'enemy' ? 'savanna' : grp === 'foreign' ? 'abroad'
    : /казн|финанс|банк|эконом/i.test(r) ? 'money' : /разведк|безопасн|полиц|жандарм/i.test(r) ? 'police' : /иностранн|МИД|посол|диплом/i.test(r) ? 'summit'
    : /армии|полковник|подполковник|майор|капитан|командующ|команд|начальник штаба|генерал/i.test(r) ? 'convoy' : /порт/i.test(r) ? 'port' : /печат|радио|газет/i.test(r) ? 'radio' : 'palace';
}
/* имя газеты в штабе — часть оформления сценария, как и картинки */
const PAPER_NAME = 'Дакарский вестник';

/* ---------- флаги ----------
   Один лист img/ui/flags.webp: 12 в ряд, порядок как в FLAG_KEYS. Рисунки 1961 года там, где флаг с тех пор сменился.
   Зависимая страна показывает флаг метрополии, после независимости — свой. */
const FLAG_KEYS = 'AFG AGO ALB ARE ARG AUS AUT BEL BEN BFA BGD BGR BHS BLZ BOL BRA BRN BTN BWA CAF CAN CHE CHL CHN CIV CMR COD COG COL COM CPV CRI CUB CYP CZE DDR DEU DJI DNK DOM DZA ECU EGY ESP ETH FIN FJI FRA GAB GBR GHA GIN GMB GNB GNQ GRC GTM GUY HND HTI HUN IDN IND IRL IRN IRQ ISL ISR ITA JAM JOR JPN KEN KHM KOR KWT LAO LBN LBR LBY LKA LSO LUX MAR MDG MEX MLI MMR MNG MOZ MRT MUS MYS NAM NER NGA NIC NLD NOR NPL NZL OMN PAK PAN PER PHL PNG POL PRI PRK PRT PRY QAT ROU RUS RWA SAU SDN SEN SLB SLE SLV SOM SRB STP SUR SWE SWZ SYC TCD TGO THA TLS TTO TUN TUR TWN TZA UGA URY USA VEN VNM VUT YEM ZAF ZWE'.split(' ');
const FLAG_ROWS = Math.ceil(FLAG_KEYS.length / 12);
const RULER_ISO = { 'Великобритания': 'GBR', 'Франция': 'FRA', 'Португалия': 'PRT', 'Испания': 'ESP', 'Бельгия': 'BEL', 'ЮАР': 'ZAF', 'Италия': 'ITA', 'Нидерланды': 'NLD' };
const FLAG_1961 = { SYR: 'EGY', BGD: 'PAK', PNG: 'AUS', TLS: 'PRT', SUR: 'NLD', GRL: 'DNK', NCL: 'FRA', ZWE: 'ZWE' };
'SGS FLK SLB FJI GUY BHS BLZ JAM TTO VUT ADN'.split(' ').forEach(i => { FLAG_1961[i] = 'GBR'; });
function flagKey(iso) {
  const o = ((S.player_known || {}).countries || {})[iso], st = countryStatus(iso); let k = iso;
  if (iso !== 'ZWE' && st && st[1] && st[0] !== 'independent') k = RULER_ISO[st[1]] || iso; else if (!(o && o.status === 'independent')) k = FLAG_1961[iso] || iso;
  return FLAG_KEYS.includes(k) ? k : null;
}
function flagEl(iso) {
  if (!iso) return null;
  const k = flagKey(iso); if (!k) return null;
  const i = FLAG_KEYS.indexOf(k), e = el('span', 'flg'); e.style.backgroundPosition = (i % 12) / 11 * 100 + '% ' + Math.floor(i / 12) / (FLAG_ROWS - 1) * 100 + '%'; return e;
}
/* страна человека: иностранцы несут флаг своей страны */
const PERSON_ISO = { leroy: 'FRA', bamako: 'MLI', conakry: 'GIN' };

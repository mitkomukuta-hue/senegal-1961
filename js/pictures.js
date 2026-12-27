'use strict';
/* ============================================================
   pictures.js — какая картинка идёт к событию, новости, итогу хода,
   стране, области и человеку.
   Снимки: настоящие архивные фотографии 1951–1969 годов со свободной
   лицензией (страна, автор и дата — в PHOTOS); у нас выровнен тон и
   обрезаны края. Остальное — рисованные сцены из scenes.js.
   Сначала берётся снимок той же страны; если его нет — снимок
   из другой страны Африки, на подписи видно, откуда он.
   ============================================================ */
const PHOTO_BY = { v: 'Маартен ван Дис / ASC Leiden, CC BY-SA 4.0', cia: 'ЦРУ США, общественное достояние', nnsa: 'NNSA, общественное достояние', aec: 'Комиссия по атомной энергии США, общественное достояние', usarmy: 'Армия США, общественное достояние', pb: 'Pressens Bild, общественное достояние', pot: 'Харри Пот / Anefo, CC0', usn: 'ВМС США, общественное достояние', wh: 'Белый дом, общественное достояние', usgov: 'Правительство США, общественное достояние', nasa: 'NASA, общественное достояние', mil: 'Минобороны РФ, CC BY 4.0', un: 'автор неизвестен, общественное достояние', faa: 'Авиация ВМС Великобритании, общественное достояние', tci: 'Touring Club Italiano, CC BY-SA 4.0', pec: 'Здравко Печар, CC BY-SA 4.0', kin: '«Жэньминь хуабао», общественное достояние', cor: 'Рауль Корралес, общественное достояние', une: 'Ричард Гриноу / ЮНЕСКО, CC BY-SA 3.0 IGO' };
/* номер → [подпись, точка кадра, страны («!» — только для них, «*» — для любой), автор, с какого дня годится] */
const PHOTOS = {
  '076': ['Паром на Вольте, Гана, февраль 1962', '50% 80%', 'GHA', 'v'],
  '081': ['Стройка плотины Акосомбо, Гана, февраль 1962', '50% 60%', 'GHA', 'v'],
  '093': ['Арка независимости, Аккра, 1962', '60% 40%', 'GHA', 'v'],
  '113': ['Двигатели самолёта, март 1962', '50% 70%', 'CIV', 'v'],
  '114': ['Деревни с борта самолёта, март 1962', '50% 60%', 'CIV', 'v'],
  '116': ['Национальное собрание Мали, Бамако, 1962', '50% 50%', 'MLI', 'v'],
  '118': ['Оросительный канал, Сегу, Мали, 1962', '50% 60%', 'MLI', 'v'],
  '119': ['Глиняная мечеть, Сегу, Мали, 1962', '50% 60%', 'MLI', 'v'],
  '125': ['Правительственный дом, Бамако, 1962', '50% 45%', 'MLI', 'v'],
  '131': ['Стройка в центре Дакара, март 1962', '50% 60%', 'SEN', 'v'],
  '133': ['Дорога под баобабами, Дакар, март 1962', '40% 50%', 'SEN', 'v'],
  '134': ['Добыча фосфатов, Сенегал, апрель 1962', '50% 50%', 'SEN', 'v'],
  '137': ['Экскаватор на фосфатах, апрель 1962', '60% 60%', 'SEN', 'v'],
  '140': ['Грузовик с флагами, Дакар, 4 апреля 1962', '50% 60%', 'SEN', 'v'],
  '141': ['Регулировщик у рынка Сандага, Дакар, 1962', '45% 55%', 'SEN', 'v'],
  '142': ['Женщины на берегу, Дакар, 1962', '50% 55%', 'SEN', 'v'],
  '143': ['Толпа у дворца, Дакар, 4 апреля 1962', '50% 60%', 'SEN', 'v'],
  '145': ['Парад, Дакар, 4 апреля 1962', '50% 68%', 'SEN', 'v'],
  '147': ['Оркестр на параде, Дакар, 1962', '50% 65%', 'SEN', 'v'],
  '149': ['Строй солдат, Дакар, 1962', '50% 60%', 'SEN', 'v'],
  '150': ['Знаменосцы, Дакар, 4 апреля 1962', '70% 45%', 'SEN', 'v'],
  '151': ['Колонна с флагами, Дакар, 1962', '50% 55%', 'SEN', 'v'],
  '154': ['Офицер перед строем, Дакар, 1962', '50% 50%', 'SEN', 'v'],
  '156': ['Конная гвардия, Дакар, 1962', '50% 40%', 'SEN', 'v'],
  '157': ['Офицер верхом, Дакар, 1962', '60% 60%', 'SEN', 'v'],
  '158': ['Мотоциклисты эскорта, Дакар, 1962', '40% 65%', 'SEN', 'v'],
  '160': ['Зрители и бронемашина, Дакар, 1962', '60% 60%', 'SEN', 'v'],
  '161': ['Армейские грузовики, Дакар, 1962', '50% 60%', 'SEN', 'v'],
  '162': ['Офицеры в джипе, Дакар, 1962', '55% 65%', 'SEN', 'v'],
  '179': ['Люди на празднике, Дакар, 1962', '50% 60%', 'SEN', 'v'],
  '182': ['Гонки пирог, Дакар, 1962', '50% 40%', 'SEN', 'v'],
  '185': ['Пароход у причала, порт Дакара, апрель 1962', '50% 45%', 'SEN', 'v'],
  '190': ['Рынок Сандага, Дакар, 4 апреля 1962', '50% 85%', 'SEN', 'v'],
  '192': ['Драга на фосфатах Таибы, апрель 1962', '50% 50%', 'SEN', 'v'],
  'vd31': ['Паровоз, Вади-Хальфа, Судан, 1961', '50% 50%', 'SDN', 'v'],
  'vd34': ['Праздничная улица, Порт-Судан, 1961', '50% 65%', 'SDN', 'v'],
  'vd35': ['Грузовик с людьми, Порт-Судан, 1961', '50% 60%', 'SDN', 'v'],
  'vd328': ['Школа для девочек близ Хартума, 1961', '50% 50%', 'SDN', 'v'],
  'vd48': ['Канал в Гезире, Судан, 1961', '50% 45%', 'SDN', 'v'],
  'vd445': ['Женщины с солью, Джебель-Марра, Судан, 1961', '50% 65%', 'SDN', 'v'],
  'vd459': ['Колодцы в песке, Дарфур, 1961', '50% 60%', 'SDN', 'v'],
  'vd474': ['Стадо в тени деревьев, Дарфур, 1961', '50% 60%', 'SDN TCD', 'v'],
  'vd480': ['Сухой лес, Чад, 1961', '50% 50%', 'TCD SDN', 'v'],
  'vd4132': ['Хлопок, Зариа, Нигерия, 1962', '50% 50%', 'NGA', 'v'],
  'vd4150': ['Строители, Зариа, Нигерия, 1962', '50% 60%', 'NGA', 'v'],
  'vd4184': ['Паром через Нигер, Онича, 1962', '50% 65%', 'NGA', 'v'],
  'vd524': ['Центр Лагоса, 1962', '50% 60%', 'NGA', 'v'],
  'vd525': ['Улица Лагоса, 1962', '50% 60%', 'NGA', 'v'],
  'vd545': ['Свайная деревня Ганвье, Дагомея, 1962', '50% 70%', 'BEN', 'v'],
  'vd557': ['Толпа у собора, Дагомея, 1962', '50% 75%', 'BEN', 'v'],
  'vd569': ['Школьный класс, Того, 1962', '50% 55%', 'TGO', 'v'],
  'vd5107': ['Праздник, Берег Слоновой Кости, 1962', '50% 50%', 'CIV', 'v'],
  'wall3': ['Каменщики на Берлинской стене, октябрь 1961', '50% 40%', '!DEU', 'cia', '1961-08-13'],
  'wall5': ['Берлинцы у границы, август 1961', '50% 60%', '!DEU', 'cia', '1961-08-13'],
  'wall2': ['Танки у КПП «Чарли», октябрь 1961', '50% 60%', '!DEU', 'cia', '1961-10-27'],
  'atom2': ['Ядерный взрыв, полигон в Неваде, 1957', '50% 65%', '*', 'nnsa'],
  'atom4': ['Наблюдатели ядерного испытания, Эниветок, 1951', '50% 40%', 'USA *', 'aec'],
  'cong1': ['Солдаты на блокпосту, Леопольдвиль, 1960', '50% 50%', 'COD', 'usarmy'],
  'cong2': ['После беспорядков, Леопольдвиль, 1960', '50% 70%', 'COD', 'usarmy'],
  'cong4': ['Патруль на улице, Леопольдвиль, 1960', '50% 55%', 'COD', 'usarmy'],
  'cong7': ['Сгоревшая лавка, Леопольдвиль, 1960', '50% 60%', 'COD', 'usarmy'],
  'cong8': ['Броневики, Конго, начало 1960-х', '50% 60%', 'COD', 'usarmy'],
  'cong6': ['Шведский солдат ООН, Конго', '50% 40%', 'COD', 'pb'],
  'evac1': ['Беженцы из Конго сходят с самолёта, Брюссель, 1960', '50% 40%', '!COD !BEL', 'pot'],
  'evac2': ['Беженцы из Конго, Брюссель, 1960', '50% 35%', '!COD !BEL', 'pot'],
  'strk': ['Забастовка в Валлонии, январь 1961', '50% 65%', '!BEL', 'pot'],
  'demo': ['Протест против войны в Анголе, Амстердам, 1963', '50% 45%', '!NLD !AGO !PRT', 'pot', '1961-02-04'],
  'cuba1': ['Эсминец и летающая лодка у Кубы, 1962', '50% 60%', 'USA CUB', 'usn'],
  'cuba2': ['Заседание у Кеннеди, октябрь 1962', '50% 65%', '!USA', 'wh', '1961-01-20'],
  'cuba3': ['Совет Безопасности ООН, октябрь 1962', '50% 55%', '*', 'usgov'],
  'cuba4': ['Патрульный самолёт над советским судном, 1962', '50% 55%', 'USA CUB RUS', 'usn'],
  'space1': ['Старт «Аполлона-11», июль 1969', '50% 45%', '!USA', 'nasa', '1969-07-01'],
  'space2': ['Гагарин в корабле «Восток», апрель 1961', '50% 45%', '!RUS', 'mil'],
  'suez1': ['Британские танки, Порт-Саид, 1956', '50% 60%', 'EGY GBR ISR', 'un'],
  'suez2': ['Разрушенный Порт-Саид, 1956', '50% 45%', 'EGY ISR SYR LBN', 'un'],
  'suez3': ['Дым над Порт-Саидом, 1956', '50% 45%', 'EGY ISR SYR LBN DZA', 'faa'],
  'alg6': ['Порт Алжира, 1962', '50% 55%', 'DZA', 'tci'],
  'mar1': ['Военный парад в Марокко, 1960', '50% 65%', 'MAR', 'pec'],
  'mar2': ['Военный парад в Марокко, 1960', '50% 60%', 'MAR', 'pec'],
  'nga1': ['Деревня в Нигерии, 1960', '50% 60%', 'NGA', 'pec'],
  'nga2': ['Дети в день независимости Нигерии, 1960', '50% 50%', '!NGA', 'un'],
  'kenya': ['Праздник независимости Кении, 1963', '50% 50%', '!KEN', 'kin'],
  'fidel': ['Митинг в Гаване, июль 1960', '50% 60%', '!CUB', 'cor'],
  'toure': ['Секу Туре и Кеннеди, Вашингтон, октябрь 1962', '50% 35%', '!GIN', 'wh', '1961-01-20'],
  'unesco1': ['Телеурок для взрослых, Дакар, 1965', '50% 65%', 'SEN', 'une'],
  'unesco2': ['Запись передачи, Дакар, 1965', '50% 65%', 'SEN', 'une'],
  'viet4': ['Вертолёты над Вьетнамом, около 1965', '60% 35%', '!VNM !LAO !KHM !USA', 'usgov', '1961-12-11']
};
/* тема → снимки */
const PHOTO_TOPICS = {
  coup: '160 cong1 cong2 cong4 cong7 cong8 suez2 suez3 fidel',
  front: '161 wall2 cong2 cong7 cong8 cong6 suez1 suez2 suez3',
  army: '150 149 154 162 145 wall2 cong1 cong4 cong8 cong6 suez1 mar1 mar2',
  police: '141 158 cong1 cong4',
  port: '185 cuba4 alg6',
  mine: '192 137 134',
  crowd: '143 179 151 vd34 vd35 vd525 vd557 vd5107 wall5 cong2 cong7 demo nga2 kenya fidel',
  harvest: '133 vd48 vd474 vd4132',
  market: '190 141 vd525',
  build: '131 133 081 118 vd48 vd4150',
  summit: '147 116 cong6 cuba2 cuba3 toure',
  freedom: '151 156 140 093 116 vd34 vd5107 mar1 nga2 kenya fidel',
  river: '182 118 076 vd48 vd459 vd4184 vd545',
  village: '142 119 vd445 vd474 vd545 nga1',
  plane: '113 114 evac1 evac2',
  palace: '143 156 125 116 vd34 vd524 cuba2 alg6 mar2',
  mosque: '119',
  rail: 'vd31',
  refugees: 'vd35 wall5 cong6 evac1 evac2',
  strike: 'vd35 strk demo',
  school: 'vd328 vd569 nga2 unesco1',
  drought: 'vd445 vd459 vd474 vd480',
  desert: 'vd445 vd459',
  forest: 'vd480',
  factory: 'vd4150',
  bridge: 'vd4184',
  money: 'vd524',
  flood: 'vd545',
  funeral: 'vd557',
  trial: 'vd557',
  vote: 'vd5107',
  wall: 'wall3 wall5 wall2',
  atom: 'atom2 atom4',
  sea: 'cuba1 cuba4 alg6',
  missile: 'cuba1 cuba2 cuba4',
  council: 'cuba2',
  space: 'space1 space2',
  radio: 'unesco1 unesco2',
  press: 'unesco2',
  jungle: 'viet4'
};
/* тема → [что искать в тексте, рисунки для Сенегала, рисунки для мира]. Порядок решает при равенстве очков. */
const PIC_TOPICS = {
  space: [/космос|космонавт|астронавт|спутник|орбит|на Лун|Гагарин|Байконур/gi, ['space'], ['space']],
  missile: [/ракет|блокад\S* Куб|Карибск/gi, ['missile'], ['missile']],
  wall: [/Берлин|железн\S* занавес|колюч\S* проволок/gi, ['wall'], ['wall']],
  jungle: [/Вьетнам|вьетконг|вертол[её]т|Индокита|Лаос/gi, ['jungle'], ['jungle']],
  vote: [/выбор(?!к)|голосован|избират|урн[аыу](?![а-яё])|бюллетен/gi, ['vote'], ['vote']],
  trial: [/(?<![а-яё])суд[аеуя]?(?![а-яё])|(?<![а-яё])суд(?![а-яё])|трибунал|приговор|процесс над/gi, ['trial'], ['trial']],
  funeral: [/похорон|траур|скончал|погребен|прощани/gi, ['funeral'], ['funeral']],
  refugees: [/беженц|бегут из|переселен|изгнан/gi, ['refugees'], ['refugees']],
  strike: [/забастов|бойкот|стачк|пикет/gi, ['strike'], ['strike']],
  factory: [/завод|фабрик|нефт|электростанц|промышлен/gi, ['factory'], ['factory']],
  bridge: [/(?<![а-яё])мост(?!и )|переправ/gi, ['bridge'], ['bridge']],
  press: [/газет|журналист|редакц|типограф|цензур/gi, ['press'], ['press']],
  hospital: [/больниц|врач|эпидеми|холер|оспа|вакцин|маляри/gi, ['hospital'], ['hospital']],
  school: [/школ|учител|университет|грамотност|ученик/gi, ['school'], ['school']],
  drought: [/засух|голод(?!н)|неурож|колодц/gi, ['drought'], ['drought']],
  flood: [/наводнен|ливн|ураган|бур[яи](?![а-яё])|затоп|землетряс/gi, ['flood'], ['flood']],
  atom: [/ядерн|атомн|реггане|испытани\S* бомб/gi, ['atom'], ['atom']],
  coup: [/переворот|путч|мятеж|свергн|хунт/gi, ['coup'], ['coup']],
  front: [/фронт|(?<![а-яё])бой(?!кот)|бо[яиё][ а,.м]|наступ|атак|штурм|обстрел|окруж|потер[ияь]|отступ|засад|линии огня|перестрел|войн/gi, ['front', 'convoy'], ['front', 'convoy']],
  army: [/арми|войск|солдат|бригад|батальон|рот[ауы](?![а-яё])|мобилиз|призыв|парад|гарнизон|офицер|генерал|полковник|оружи/gi, ['convoy', 'front'], ['convoy', 'front']],
  police: [/арест|полици|заговор|обыск|тюрьм|диверси|покушен|жандарм|шпион|утечк|предател/gi, ['police'], ['police']],
  port: [/(?<![а-яё])порт[аеу]?(?![а-яё])|докер|причал|пароход|груз[аыо]|гаван|экспорт|импорт|корабл/gi, ['port'], ['port']],
  sea: [/флот|катер|берегов|океан/gi, ['sea'], ['sea']],
  rail: [/железн\S* дорог|поезд|вагон|эшелон|станци/gi, ['rail'], ['rail']],
  mine: [/фосфат|рудник|шахт|карьер|добыч/gi, ['build'], ['build']],
  crowd: [/митинг|демонстрац|толп|протест|волнен|студент|профсоюз|беспоряд|жител|горожан/gi, ['crowd'], ['crowd']],
  money: [/казн[аеыу]|бюджет|деньг|франк|налог|жаловань|зарплат|кредит|заём|займ|банк|долг/gi, ['money'], ['money']],
  harvest: [/арахис|урожай|посев|зерн|продовольств|кооператив/gi, ['harvest'], ['harvest']],
  market: [/рын[ок]|базар|торгов|лавк|цен[аы](?![а-яё])/gi, ['market'], ['market']],
  build: [/строит|дорог[аиу]|плотин|жиль[её]/gi, ['build'], ['build']],
  mosque: [/шейх|марабут|мечет|братств|мусульман|имам|молит|паломн/gi, ['mosque'], ['mosque']],
  radio: [/радио|эфир|пресс|листов|обращени\S* к/gi, ['radio'], ['radio']],
  summit: [/конференц|саммит|(?<![а-яё])ООН(?![а-яё])|перегов|договор|соглашен|делегац|посол|посланник|признал|посольств|парламент[её]р|совещан/gi, ['summit'], ['summit', 'abroad']],
  freedom: [/независим|провозгла|суверенитет|референдум|конституц/gi, ['freedom'], ['freedom']],
  network: [/L.Unit|сет[ьи](?![а-яё])|ячейк|подполь|курьер|старши[ехм]/gi, ['network'], ['network']],
  river: [/рек[аеиу](?![а-яё])|пирог|паром|берег[ау]?(?![а-яё])|Подор|Матам|Даган|Гамби/gi, ['river'], ['river']],
  desert: [/пустын|караван|Мавритан|кочев|Сахар/gi, ['desert'], ['desert']],
  forest: [/Казаманс|Зигиншор|джунгл|(?<![а-яё])лес/gi, ['forest'], ['forest']],
  village: [/деревн|сел[оаеу](?![а-яё])|крестьян|вожд/gi, ['savanna'], ['savanna']],
  plane: [/самол[её]т|авиа|аэродром|аэропорт|вылет/gi, ['plane'], ['plane']],
  palace: [/правительств|дворец|комитет|указ|декрет|президент|министр|власт/gi, ['palace'], ['palace', 'abroad']],
  council: [/штаб|доклад|донесени/gi, ['council', 'desk'], ['council']]
};
const KIND_TOPIC = { war: 'front', coup: 'coup', crisis: 'crowd', diplomacy: 'summit', milestone: 'freedom' };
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
  /* сначала снимки этой страны, потом снимки соседей по Африке и ничьи; рисунок — если снимков мало */
  const iso = home ? 'SEN' : c.iso, day = String(c.day || (typeof S !== 'undefined' && S && S.clock) || '').slice(0, 10), own = [], near = [];
  (PHOTO_TOPICS[best] || '').split(' ').forEach(id => {
    const p = PHOTOS[id]; if (!p || p[4] && day && day < p[4]) return;
    const L = p[2].split(' '); if (L.includes(iso) || L.includes('!' + iso)) own.push(id);
    else if (L.includes('*') || AFRICA.includes(iso) && L.some(x => AFRICA.includes(x))) near.push(id);
  });
  const draw = PIC_TOPICS[best][home ? 1 : 2], list = own.length > 2 || own.length && !home ? own : home && /palace|summit|freedom|council/.test(best) ? own.concat(own, draw) : near.length + own.length ? own.concat(own, near, near.length + own.length < 3 ? draw : []) : draw;
  const no = [].concat(c.avoid || []); let i = picHash(title + text) % list.length;
  for (let k = 0; k < list.length && no.includes(list[i]); k++) i = (i + 1) % list.length;
  return list[i];
}
const AFRICA = 'SEN MLI GHA CIV MRT GMB GNB GIN SLE LBR BFA NER BEN TGO NGA CMR TCD CAF GAB COG COD GNQ SDN SSD ETH ERI SOM DJI UGA KEN TZA RWA BDI AGO ZMB MWI MOZ ZWE BWA NAM ZAF LSO SWZ MDG DZA MAR TUN LBY EGY ESH'.split(' ');
/* сама картинка: снимок или сцена; снимок не загрузился — на его месте рисунок */
function picEl(name, cls) {
  const d = document.createElement('div'); d.className = 'pic ' + (cls || '');
  const ph = PHOTOS[name];
  if (ph) {
    const im = document.createElement('img'); im.alt = ''; im.loading = 'lazy'; im.decoding = 'async'; im.style.objectPosition = ph[1]; im.src = 'img/photo/' + name + '.webp';
    im.onerror = () => { d.classList.remove('ph'); d.removeAttribute('title'); d.innerHTML = Sc.svg('city'); };
    d.classList.add('ph'); d.title = ph[0] + ' · фото: ' + (PHOTO_BY[ph[3]] || ''); d.append(im);
  } else d.innerHTML = Sc.svg(Sc.has(name) ? name : 'desk');
  return d;
}

/* ---------- места ---------- */
const LAND = { desert: 'MRT DZA LBY EGY TCD NER ESH SDN SOM DJI MAR TUN NAM', forest: 'GNB GIN LBR SLE CIV CMR GAB COG COD GNQ CAF UGA RWA BDI MDG', savanna: 'GMB BFA BEN TGO NGA AGO ZMB ZWE MOZ KEN TZA ETH ERI BWA ZAF MWI LSO SWZ' };
function countryPic(iso) { const o = Object.keys(PHOTOS).filter(id => PHOTOS[id][2].split(' ')[0] === iso && !PHOTOS[id][4]); if (o.length && iso !== 'SEN') return o[0]; for (const k in LAND) if (LAND[k].includes(iso)) return k; return 'abroad'; }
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

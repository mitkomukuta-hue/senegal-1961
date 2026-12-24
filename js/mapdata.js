'use strict';
/* ============================================================
   mapdata.js — стартовое состояние карты, 12 июня 1961 года.

   Карта каждого слоя состояния (world_truth.map и player_known.map):
   political: fronts (свободные линии соприкосновения, см. front.js) · intel_arcs (known) · zones · markers · vectors · corridors · initiatives · nprov · regions(known) · intel_note
   Контроль территории не хранится по областям: он вычисляется полем ControlField от линий фронта, котлов и узлов-якорей.
   unite:     cells · routes · influence · blind
   friction:  точки трения сети и власти (видны в обоих режимах)
   Вне карты: player_known.foreign (досье стран), *.poles_state (США / СССР / КНР — резерв под будущую вкладку).

   Канон 1961: Федерация Мали распалась в августе 1960 — граница и ж/д Дакар — Бамако закрыты;
   Судан единый; Франция держит базы, торговые дома и франк КФА (эмиссия — BCEAO).
   Прямого советского канала в Дакар на старте нет.
   ============================================================ */

function initialMaps() {
  const nodes = [
    { id: 'dakar', name: 'Дакар', lon: -17.447, lat: 14.693, kind: 'capital', status: 'gov', note: 'Столица; порядок держат армейские патрули и дружины L\'Unité.' },
    { id: 'thies', name: 'Тиес', lon: -16.926, lat: 14.791, kind: 'city', status: 'gov', note: 'Железнодорожный узел и мастерские; префект выжидает.' },
    { id: 'louga', name: 'Луга', lon: -16.222, lat: 15.619, kind: 'city', status: 'gov', note: 'Арахисовый район; отсюда уходят тропы в Ферло.' },
    { id: 'diourbel', name: 'Диурбель', lon: -16.231, lat: 14.655, kind: 'city', status: 'gov', note: 'Арахисовый пояс; влиятельные марабуты, пока нейтральны.' },
    { id: 'kaolack', name: 'Каолак', lon: -16.073, lat: 14.152, kind: 'city', status: 'gov', note: 'Арахисовый порт; торговые дома ждут гарантий.' },
    { id: 'kaffrine', name: 'Каффрин', lon: -15.551, lat: 14.106, kind: 'city', status: 'gov', note: 'На железной дороге к востоку.' },
    { id: 'ziguinchor', name: 'Зигиншор', lon: -16.272, lat: 12.584, kind: 'city', status: 'gov', note: 'Главный город Казаманса; связь через Гамбию и паромы.' },
    { id: 'kolda', name: 'Колда', lon: -14.942, lat: 12.894, kind: 'city', status: 'gov', note: 'Узел дорог на юге; гарнизон символический.' },
    { id: 'velingara', name: 'Велингара', lon: -14.114, lat: 13.150, kind: 'outpost', status: 'gov', note: 'Дорога между Казамансом и Тамбакундой; охраны почти нет.' },
    { id: 'tamba', name: 'Тамбакунда', lon: -13.668, lat: 13.770, kind: 'garrison', status: 'gov', note: 'Узел ж/д и дорог на юг; гарнизон Конате ≈700 человек.' },
    { id: 'kidira', name: 'Кидира', lon: -12.219, lat: 14.459, kind: 'outpost', status: 'gov', note: 'Граница с Мали, ж/д мост через Фалеме. Мост закрыт с августа 1960 года.' },
    { id: 'bakel', name: 'Бакель', lon: -12.459, lat: 14.902, kind: 'city', status: 'gov', note: 'На реке Сенегал.' },
    { id: 'matam', name: 'Матам', lon: -13.255, lat: 15.656, kind: 'city', status: 'gov', note: 'Долина реки Сенегал.' },
    { id: 'podor', name: 'Подор', lon: -14.965, lat: 16.652, kind: 'garrison', status: 'gov', note: 'Пограничный гарнизон на реке Сенегал; ближайший к очагу в Ферло.' },
    { id: 'mako', name: 'Переправа у Мако', lon: -12.356, lat: 12.845, kind: 'crossing', status: 'contested', situation: 'talks', note: 'Брод и паром через Гамбию на дороге Тамбакунда — Кедугу; прямо на рубеже.' },
    { id: 'niokolo', name: 'Ниоколо', lon: -13.150, lat: 13.210, kind: 'post', status: 'enemy', note: 'Лесной пост на дороге Тамбакунда — Мако; занят сторонниками Фаля, наши два взвода отошли к Тамбакунде.' },
    { id: 'kedougou', name: 'Кедугу', lon: -12.175, lat: 12.557, kind: 'hq', status: 'enemy', note: 'Ставка Фаля; склады прежнего режима.' },
    { id: 'saraya', name: 'Сарайя', lon: -11.781, lat: 12.840, kind: 'post', status: 'enemy', note: 'Золотоносный район у границы с Мали; слабый гарнизон.' },
    { id: 'salemata', name: 'Салемата', lon: -12.822, lat: 12.633, kind: 'post', status: 'enemy', note: 'Лесной район; здесь действует Дьенг.' },
    /* север */
    { id: 'saint_louis', name: 'Сен-Луи', lon: -16.489, lat: 16.026, kind: 'city', status: 'enemy', situation: 'blockade', note: 'Северный узел: город на устье реки Сенегал полностью у противника. Штурм не начат.' },
    { id: 'blk_rao', name: 'Пост блокады Рао', lon: -16.405, lat: 15.935, kind: 'post', status: 'gov', situation: 'blockade', note: 'Южный пост блокады на дороге из Луги; людей мало.' },
    { id: 'blk_ross', name: 'Пост блокады Росс-Бетио', lon: -16.10, lat: 16.27, kind: 'post', status: 'gov', situation: 'blockade', note: 'Восточный пост блокады на дороге вдоль реки.' },
    /* Франция в Дакаре */
    { id: 'fr_base', name: 'База Уакам (Франция)', lon: -17.490, lat: 14.725, kind: 'base', status: 'foreign', iso: 'FRA', note: 'Французский гарнизон и аэродром. Соглашения о базах в силе.' },
    { id: 'bceao', name: 'BCEAO — агентство в Дакаре', lon: -17.433, lat: 14.668, kind: 'institution', status: 'foreign', iso: 'FRA', note: 'Агентство эмиссионного банка франка КФА; правление банка в Париже. Валюта, кредит и казна зависят от Парижа.' }
  ];
  const mk = (n, extra) => { const o = Object.assign({ situation: 'quiet', upd: 0 }, n, extra || {}); o.controller = o.status; return o; };
  const truthMarkers = {}, knownMarkers = {};
  nodes.forEach(n => { truthMarkers[n.id] = mk(n); });

  const known = {
    dakar: { conf: 0.95 }, ziguinchor: { conf: 0.75, note: 'Связь через Гамбию и паромы; донесения идут сутки.' },
    kolda: { conf: 0.7 }, velingara: { conf: 0.7 }, bakel: { conf: 0.8 }, matam: { conf: 0.8 },
    podor: { conf: 0.8, note: 'Пограничный гарнизон; с очагом в Ферло связи нет третьи сутки.' },
    tamba: { note: 'Гарнизон ≈700 человек, связь нестабильна (радио Конате).' },
    mako: { note: 'На рассвете здесь вышел парламентёр под белым флагом. Ждёт ответа до полудня.', report: 'Радио Конате, 05:55' },
    kedougou: { conf: 0.6, note: 'Предположительно ставка Фаля.', report: 'оценка Камары' },
    saraya: { status: 'unknown', conf: 0.3, note: 'Положение неясно; донесений нет.' },
    salemata: { status: 'unknown', conf: 0.35, note: 'По слухам, у противника.', report: 'слух от торговцев' },
    saint_louis: { conf: 0.7, blockade: 'partial', comms: 'cut', forces_enemy: 'по оценке — 500–700 человек', forces_own: 'блокадные посты ≈350 человек', note: 'Город полностью у противника. Штурм не начат. Блокада неполная: со стороны океана и лагуны посты не стоят. Связь с северной пустыней разорвана.', report: 'донесения постов блокады' },
    blk_rao: { conf: 0.85, report: 'радио поста' }, blk_ross: { conf: 0.8, report: 'радио поста' }
  };
  Object.keys(truthMarkers).forEach(id => { knownMarkers[id] = mk(truthMarkers[id], Object.assign({ conf: truthMarkers[id].status === 'foreign' ? 1 : 0.9, report: '' }, known[id] || {})); });
  Object.assign(truthMarkers.saint_louis, { blockade: 'partial', comms: 'cut', forces_enemy: 'около 900 человек, склады на месяц, два миномёта', forces_own: 'блокадные посты ≈350 человек', note: 'Гарнизон крепче, чем думает штаб; продовольствие идёт лодками через лагуну.' });
  /* «огни колонны» больше не точка на карте: это оценочная дуга вероятного удара (intel_arcs), с триггером-донесением */

  /* коридоры */
  const corridors = {
    rail_dk_tb: { name: 'Ж/д Дакар — Тамбакунда', kind: 'rail', path: [[-17.45, 14.69], [-16.93, 14.79], [-16.23, 14.65], [-15.95, 14.27], [-15.55, 14.10], [-14.80, 13.98], [-14.55, 13.98], [-13.67, 13.77]], status: 'open', note: 'Главная ось на восток; ходит с перебоями, топлива мало.' },
    rail_tb_ml: { name: 'Ж/д Тамбакунда — Кидира — Бамако', kind: 'rail', path: [[-13.67, 13.77], [-13.15, 14.05], [-12.72, 14.18], [-12.22, 14.45], [-11.6, 14.3], [-11.0, 14.0]], status: 'cut', note: 'Закрыта с распада Федерации Мали (август 1960). Вагоны стоят в Кидире.' },
    road_tb_kg: { name: 'Дорога Тамбакунда — Кедугу', kind: 'road', path: [[-13.67, 13.77], [-13.45, 13.52], [-13.20, 13.28], [-12.80, 13.05], [-12.356, 12.845], [-12.18, 12.56]], status: 'cut', note: 'Перерезана рубежом у Мако; в дожди раскисает.' },
    road_south: { name: 'Южная рокада Тамбакунда — Колда — Зигиншор', kind: 'road', path: [[-13.67, 13.77], [-14.12, 13.15], [-14.55, 13.02], [-14.95, 12.89], [-15.55, 12.72], [-16.27, 12.58]], status: 'open', note: 'Единственная связь с Казамансом в обход Гамбии. От рубежа — 60–90 км.' },
    road_transgambia: { name: 'Транс-Гамбийская дорога (паром)', kind: 'ferry', path: [[-16.08, 14.15], [-15.78, 13.72], [-15.60, 13.57], [-15.53, 13.43], [-15.60, 13.10], [-15.75, 12.85], [-16.27, 12.58]], status: 'open', note: 'Через британскую Гамбию, паром у Фарафенни. Зависит от британских властей.' },
    road_dk_louga: { name: 'Дорога и ж/д Дакар — Луга', kind: 'rail', path: [[-17.45, 14.69], [-16.93, 14.79], [-16.82, 14.95], [-16.22, 15.62]], status: 'open', note: 'Открыта до Луги; дальше на север — блокада Сен-Луи.' },
    cut_louga_city: { name: 'Дорога Луга — Сен-Луи', kind: 'rail', path: [[-16.22, 15.62], [-16.40, 15.90], [-16.49, 16.02]], status: 'cut', note: 'Перекрыта постом блокады у Рао.' }
  };
  const knownCorr = {}, truthCorr = {};
  Object.keys(corridors).forEach(id => {
    truthCorr[id] = Object.assign({ id, upd: 0 }, corridors[id]);
    knownCorr[id] = Object.assign({ id, conf: 0.85, upd: 0 }, corridors[id]);
  });
  knownCorr.road_south.conf = 0.6; knownCorr.road_transgambia.conf = 0.7;
  truthCorr.road_south.status = 'threatened';
  truthCorr.road_south.note = 'Люди Дьенга присматриваются к участку у Велингары: охраны нет.';

  /* зоны: юго-восток, неразведанный участок, Сен-Луи, вытянутый приграничный сектор Ферло у Подора */
  /* Северное сопротивление: полоса левого берега реки Сенегал от Дагана до Каскаса — вплотную к границе.
     Многоугольник заходит за реку и обрезается контуром Сенегала, поэтому граница зоны на севере совпадает с госграницей. */
  const FERLO = [[-15.56, 16.40], [-15.30, 16.41], [-15.02, 16.44], [-14.72, 16.36], [-14.42, 16.25], [-14.16, 16.17], [-13.96, 16.24], [-13.90, 16.80], [-15.56, 16.80]];
  /* блокадный рубеж: от побережья южнее города, вокруг дельты до реки у Росс-Бетио; противник — слева по ходу линии */
  const STL = [[-16.53, 15.81], [-16.44, 15.96], [-16.32, 15.99], [-16.20, 16.05], [-16.14, 16.15], [-16.16, 16.24], [-16.19, 16.33], [-16.19, 16.47]];
  const zonesT = {
    ferlo: { id: 'ferlo', name: 'Север · сторонники Фаля', status: 'active_desert_resistance', note: 'Левый берег от Дагана до Каскаса держат подвижные отряды противника; отдыхать уходят на мавританский берег. Наш гарнизон Подора и дружины отрезаны внутри и ведут бои. Связи с Дакаром у них нет.', shape: 'polygon', polygon: FERLO, hatch: 'cross', comms: 'cut', clashes: 5, forces_own: '≈180 бойцов, патронов на 4–5 дней боя', forces_enemy: 'подвижные отряды ≈250', upd: 0 }
  };
  const zonesK = {
    /* участок к Фалеме — не зона, а участок фронта HIDDEN: заливка там приглушена маской, подписи нет */
    ferlo: Object.assign({}, zonesT.ferlo, { conf: 0.55, clashes: 3, forces_own: '≈150–200 бойцов; боеприпасы на исходе', forces_enemy: 'подвижные отряды, численность неизвестна', source: 'гарнизон Подора, пастухи, курьеры сети' })
  };

  const R = (status, text, conf, power, supply, mood, summary) => ({ status, status_text: text, conf, power, supply, mood, summary, upd: 0 });
  const regions = {
    capvert: R('controlled', 'под контролем', 0.9, { prefect: 'нет — бежал; город ведут армия и секретариат', garrison: 'основные силы армии, патрули Диалло; рядом французская база Уакам', notables: 'лебу Дакара, торговые дома, профсоюзы порта', unite: 'Старшие (Медина), молодёжное крыло Сей, портовая дружина' }, 'рис и топливо — на неделю; порт работает с перебоями', 'приподнятое; слухи о «второй ночи»', 'Столица под охраной армии и дружин L\'Unité. Министерства в хаосе.'),
    thies: R('controlled', 'под контролем', 0.8, { prefect: 'прежний префект, выжидает', garrison: 'рота охраны ж/д мастерских', notables: 'железнодорожный профсоюз', unite: 'ячейки железнодорожников, тянутся к Ба' }, 'стабильно', 'спокойное, деловое', 'Железнодорожный узел. Префект приказы исполняет, но без рвения.'),
    diourbel: R('controlled', 'под контролем', 0.7, { prefect: 'прежний, лоялен формально', garrison: 'пост блокады Рао (на севере, у Луги)', notables: 'марабуты арахисового пояса', unite: 'ячейка Луги — начало обходной тропы' }, 'посев начался', 'выжидательное', 'Арахисовый пояс. Марабуты нейтральны.'),
    fleuve: R('partly', 'Сен-Луи у противника; у Подора бои', 0.6, { prefect: 'в Сен-Луи — власть противника; в Подоре — комендант гарнизона', garrison: 'посты блокады Рао и Росс-Бетио, гарнизон Подора', notables: 'вожди долины, тукулёрская знать', unite: 'связь с Сен-Луи оборвана; связные очага у Подора' }, 'устье реки у противника; у Ндиума суда не ходят', 'тревожное', 'Северный узел Сен-Луи полностью у противника, штурм не начат. У Подора — очаг сопротивления, отрезанный от города и от юго-востока.'),
    sinesaloum: R('controlled', 'под контролем', 0.7, { prefect: 'Каолак: прежний, связан с торговыми домами', garrison: 'взвод', notables: 'торговые дома Каолака, марабуты', unite: 'региональный секретарь — прагматик' }, 'кредит торговых домов под вопросом', 'настороженное', 'Каолак — арахисовый порт; торговые дома ждут гарантий.'),
    casamance: R('controlled', 'связь затруднена', 0.5, { prefect: 'Зигиншор: прежний; донесения идут сутки', garrison: 'символические гарнизоны', notables: 'вожди диола, католическая миссия', unite: 'ячейка Зигиншора, связь через Батерст' }, 'зависит от парома через Гамбию', 'обособленное', 'Связь с Дакаром через британскую Гамбию и паромы.'),
    oriental: R('partly', 'юг занят противником', 0.6, { prefect: 'Тамбакунда: временно — подполковник Конате', garrison: 'гарнизон Тамбакунды ≈700; пост Ниоколо оставлен', notables: 'вожди приграничных сёл, торговцы', unite: 'ячейка Тамбакунды молчит с ночи' }, 'ж/д на Мали закрыта; боеприпасы — на несколько суток боя', 'тревожное', 'Тамбакунда и север под контролем; юг области — сектор противника.')
  };

  /* провинции соседей: состояние у границы (меняется в ходе) */
  const NP = (status, pressure, note, conf) => ({ status, pressure, note, conf, upd: 0 });
  const nprovK = {
    mli_kayes: NP('hostile', 0.6, 'Граница закрыта; на станции у Кидиры малийские посты. Беженцы прежнего режима могут уйти сюда.', 0.6),
    mli_bamako: NP('tense', 0.4, 'Правительство Кейты; после распада Федерации к Дакару холодно.', 0.6),
    mrt_trarza: NP('calm', 0.15, 'Спокойно; торговля через реку у Росо.', 0.7),
    mrt_brakna: NP('tense', 0.4, 'Напротив Подора. По слухам, отряды из Ферло уходят на правый берег.', 0.4),
    mrt_gorgol: NP('calm', 0.2, 'Спокойно.', 0.6),
    mrt_guidimaka: NP('calm', 0.2, 'Спокойно.', 0.5),
    gin_labe: NP('unknown', 0.35, 'Горы Фута-Джаллона над юго-востоком. Через тропы ходят гонцы.', 0.3),
    gin_boke: NP('unknown', 0.2, 'Сведений нет.', 0.25),
    gnb_gabu: NP('tense', 0.35, 'Португальские патрули у границы Казаманса.', 0.5),
    gnb_cacheu: NP('tense', 0.3, 'Португальские патрули; беглецы с юга.', 0.5),
    gmb_upper_river: NP('calm', 0.2, 'Британская администрация; транзит открыт.', 0.7),
    gmb_central_river: NP('calm', 0.2, 'Паром у Фарафенни работает.', 0.7)
  };
  const nprovT = JSON.parse(JSON.stringify(nprovK));
  Object.assign(nprovT.mrt_brakna, { status: 'tense', pressure: 0.55, note: 'Отряды противника из Ферло отходят на правый берег на отдых.' });
  Object.assign(nprovT.gin_labe, { status: 'tense', pressure: 0.5, note: 'Гонцы Дьенга идут через горы к торговцам.' });

  /* входящие инициативы и давление извне */
  const I = (id, from, origin, kind, title, text, conf, status) => ({ id, from, origin, kind, title, text, conf, status: status || 'new', turn: 0, upd: 0 });
  const initiativesK = {
    fr_note: I('fr_note', 'FRA', [2.35, 37.6], 'diplomatic', 'Франция: вопросы о базах и франке КФА', 'Леруа ждёт первого заявления о базах, порте и франке КФА. От ответа зависят кредит торговых домов и BCEAO.', 0.9),
    mli_border: I('mli_border', 'MLI', [-8.003, 12.639], 'economic', 'Мали: граница и железная дорога закрыты', 'Бамако держит закрытыми границу и железную дорогу с августа 1960. Посланник спрашивает, чем новая власть отличается от прежней.', 0.8, 'active'),
    gha_invite: I('gha_invite', 'GHA', [-0.187, 5.604], 'diplomatic', 'Гана: приглашение к консультациям', 'Аккра зондирует, примкнёт ли Дакар к линии союзного правительства Африки.', 0.6)
  };
  const initiativesT = JSON.parse(JSON.stringify(initiativesK));
  initiativesT.fr_fal = I('fr_fal', 'FRA', [2.35, 37.6], 'covert', 'Франция: контакт с Фалем', 'Через торговца Леруа поддерживает связь с Фалем.', 1, 'active');

  const political_truth = {
    fronts: {
      se: { id: 'se', name: 'Юго-восточный рубеж', enemy_side: 'right', points: [[-13.62, 12.64], [-13.46, 12.96], [-13.325, 13.20], [-13.35, 13.28], [-13.12, 13.33], [-12.86, 13.42], [-12.58, 13.50], [-12.32, 13.56], [-12.06, 13.62], [-11.80, 13.68], [-11.55, 13.74]], note: 'фактический рубеж',
        sectors: [
          { t0: 0, t1: 0.32, name: 'граница с Гвинеей — южнее Тамбакунды', intel: 'CONFIRMED', density: 0.25, fire: 0.15, stability: 0.5 },
          { t0: 0.32, t1: 0.6, name: 'севернее Ниоколо', intel: 'CONFIRMED', density: 0.5, fire: 0.2, stability: 0.6, note: 'у Мако — переговоры' },
          { t0: 0.6, t1: 1, name: 'восточнее Мако — к Фалеме', intel: 'CONFIRMED', density: 0.45, fire: 0.2, stability: 0.45, note: 'противник подтягивает людей к северу' }
        ], upd: 0 },
      stl: { id: 'stl', name: 'Блокадный рубеж Сен-Луи', enemy_side: 'left', points: STL, note: 'кольцо неполное: со стороны лагуны и океана постов нет',
        sectors: [
          { t0: 0, t1: 0.16, name: 'побережье и лагуна', intel: 'CONFIRMED', density: 0.05, fire: 0.05, stability: 0.3, note: 'лодки с продовольствием проходят' },
          { t0: 0.16, t1: 0.55, name: 'южный фас · Рао', intel: 'CONFIRMED', density: 0.5, fire: 0.2, stability: 0.6 },
          { t0: 0.55, t1: 1, name: 'восточный фас · Росс-Бетио', intel: 'CONFIRMED', density: 0.4, fire: 0.15, stability: 0.55 }
        ], upd: 0 }
    },
    zones: zonesT, markers: truthMarkers,
    vectors: {
      dieng_conv: { id: 'dieng_conv', kind: 'move', label: 'кортеж Дьенга', path: [[-12.18, 12.56], [-12.45, 12.52], [-12.82, 12.63]], upd: 0 },
      envoy_bamako: { id: 'envoy_bamako', kind: 'move', label: 'гонцы Фаля в Бамако', path: [[-12.18, 12.56], [-10.5, 12.6], [-8.0, 12.64]], upd: 0 },
      envoy_conakry: { id: 'envoy_conakry', kind: 'move', label: 'гонцы Фаля в Конакри', path: [[-12.18, 12.56], [-12.9, 11.2], [-13.71, 9.51]], upd: 0 }
    },
    corridors: truthCorr, initiatives: initiativesT, nprov: nprovT
  };
  const political_known = {
    fronts: {
      se: { id: 'se', name: 'Юго-восточный рубеж', enemy_side: 'right', points: [[-13.62, 12.64, 0.9], [-13.46, 12.96, 0.9], [-13.325, 13.20, 0.85], [-13.35, 13.28, 0.85], [-13.12, 13.33, 0.8], [-12.86, 13.42, 0.8], [-12.58, 13.50, 0.75], [-12.32, 13.55, 0.6], [-12.06, 13.58, 0.5], [-11.80, 13.62, 0.4], [-11.55, 13.66, 0.35]], note: 'По донесениям Конате; восточнее Мако — оценка Камары.',
        sectors: [
          { t0: 0, t1: 0.32, name: 'граница с Гвинеей — южнее Тамбакунды', intel: 'CONFIRMED', density: 0.25, fire: 0.15, stability: 0.5, note: 'редкие посты в лесу' },
          { t0: 0.32, t1: 0.62, name: 'севернее Ниоколо', intel: 'CONFIRMED', density: 0.5, fire: 0.2, stability: 0.6, note: 'у Мако — парламентёр, огня нет' },
          { t0: 0.62, t1: 0.8, name: 'восточнее Мако', intel: 'RUMOR_OR_INTEL', density: 0.3, fire: 0.1, stability: 0.4, note: 'оценка Камары' },
          { t0: 0.8, t1: 1, name: 'к Фалеме', intel: 'HIDDEN', note: 'разведки нет' }
        ], upd: 0 },
      stl: { id: 'stl', name: 'Блокадный рубеж Сен-Луи', enemy_side: 'left', points: STL.map(p => [p[0], p[1], 0.85]), note: 'По донесениям постов Рао и Росс-Бетио.',
        sectors: [
          { t0: 0, t1: 0.16, name: 'побережье и лагуна', intel: 'RUMOR_OR_INTEL', density: 0.05, fire: 0.05, stability: 0.3, note: 'постов нет; положение по рассказам рыбаков' },
          { t0: 0.16, t1: 0.55, name: 'южный фас · Рао', intel: 'CONFIRMED', density: 0.5, fire: 0.2, stability: 0.6 },
          { t0: 0.55, t1: 1, name: 'восточный фас · Росс-Бетио', intel: 'CONFIRMED', density: 0.4, fire: 0.15, stability: 0.55 }
        ], upd: 0 }
    },
    intel_arcs: {
      arc_mako: { id: 'arc_mako', label: 'вероятное направление удара: Мако', from: [-12.19, 12.60], bearing_deg: 330, spread_deg: 46, range_km: 32, conf: 0.3, report: 'Радио Конате, 05:55: ночью на лесной дороге от Кедугу видели огни', upd: 0 }
    },
    zones: zonesK, markers: knownMarkers,
    vectors: {},
    corridors: knownCorr, initiatives: initiativesK, nprov: nprovK, regions,
    intel_note: 'Рубеж по донесениям Конате и оценке Камары. Участок к Фалеме вне разведки. С очагом у Подора связи нет.'
  };

  /* ---------- сеть L'Unité: Сенегал, Западная Африка, Франция ---------- */
  const C = (id, name, kind, lon, lat, region, o) => Object.assign({ id, name, kind, lon, lat, region, status: 'active', link: 'ok', risk: 0.2, conf: 0.8, upd: 0 }, o);
  const cells = {
    dk_elders: C('dk_elders', 'Дом Старших (Медина)', 'elder', -17.445, 14.685, 'capvert', { faction: 'ортодоксы (Секу Ба)', risk: 0.3, politics: 'Ба готовит «слово Старших» к полудню; сеть выше государства.', note: 'Старшие собираются в доме Ба на окраине Медины.' }),
    dk_secr: C('dk_secr', 'Секретариат Сарры', 'safehouse', -17.437, 14.672, 'capvert', { faction: 'Мариам Н’Дяй', risk: 0.15, conf: 0.9, politics: 'Единственный мост Сарры к Старшим и шифрам ячеек.', note: 'Шифры связи с ячейками, курьеры всю ночь.' }),
    dk_youth: C('dk_youth', 'Молодёжное крыло (кварталы)', 'cell', -17.458, 14.712, 'capvert', { faction: 'молодые (Фатума Сей)', risk: 0.4, conf: 0.85, politics: 'Дружины на перекрёстках; листовки без согласования.', note: 'Около 3 тыс. активистов.' }),
    dk_port: C('dk_port', 'Портовая ячейка', 'cell', -17.424, 14.677, 'capvert', { faction: 'неясно', risk: 0.35, conf: 0.5, politics: 'Рядом армейские посты охраны порта.', note: 'Численность и подчинённость неясны.' }),
    thies_rail: C('thies_rail', 'Железнодорожники Тиеса', 'cell', -16.926, 14.797, 'thies', { faction: 'тянутся к ортодоксам', risk: 0.25, conf: 0.7, politics: 'Держат мастерские и движение на восток.', note: 'Крупнейшая ячейка вне Дакара.' }),
    kl_sec: C('kl_sec', 'Секретарь Каолака', 'cell', -16.073, 14.158, 'sinesaloum', { faction: 'прагматики', status: 'dormant', risk: 0.3, conf: 0.6, politics: 'Ждёт, кто даст деньги и должности.', note: 'С ночи на связь не выходил.' }),
    louga_cell: C('louga_cell', 'Ячейка Луги', 'cell', -16.222, 15.626, 'diourbel', { faction: 'местная', risk: 0.25, conf: 0.7, politics: 'Отправная точка обходной тропы в Ферло.', note: 'Есть верблюды и проводники.' }),
    ferlo_cell: C('ferlo_cell', 'Связные очага у Подора', 'cell', -14.80, 16.38, 'fleuve', { faction: 'дружины L\'Unité и верные Дакару части', link: 'slow', risk: 0.5, conf: 0.55, politics: 'Держатся за колодцы и дорогу вдоль реки; ждут боеприпасов.', note: 'Курьер раз в двое-трое суток.' }),
    brk_city: C('brk_city', 'Обрыв: Сен-Луи', 'break', -16.36, 16.10, 'fleuve', { status: 'lost', link: 'cut', risk: 0.6, conf: 0.8, note: 'Секретарь сети в городе молчит со дня захвата.' }),
    brk_north: C('brk_north', 'Обрыв: Сен-Луи — пустыня', 'break', -15.70, 16.47, 'fleuve', { status: 'lost', link: 'cut', risk: 0.5, conf: 0.7, note: 'Связь города с северной пустыней разорвана; курьеры не проходят.' }),
    brk_south: C('brk_south', 'Обрыв: тропа на Тамбакунду', 'break', -13.55, 15.10, 'oriental', { status: 'lost', link: 'cut', risk: 0.5, conf: 0.5, note: 'Курьеры с юга не доходят.' }),
    zig_cell: C('zig_cell', 'Ячейка Зигиншора', 'cell', -16.272, 12.592, 'casamance', { faction: 'местная', link: 'slow', risk: 0.35, conf: 0.5, politics: 'Казаманс к Дакару недоверчив.', note: 'Курьеры через Батерст, сутки в пути.' }),
    tb_cell: C('tb_cell', 'Ячейка Тамбакунды', 'cell', -13.668, 13.778, 'oriental', { faction: 'железнодорожники', status: 'unknown', link: 'cut', risk: 0.5, conf: 0.3, politics: 'Единственные глаза сети у рубежа.', note: 'Молчит с ночи.' }),
    /* за рубежом */
    bathurst: C('bathurst', 'Явка в Батерсте', 'safehouse', -16.578, 13.460, null, { country: 'GMB', faction: 'перевалка', link: 'slow', risk: 0.4, conf: 0.6, politics: 'Под британским надзором — возможно.', note: 'Курьерская перевалка на Казаманс.' }),
    conakry_c: C('conakry_c', 'Контакт в Конакри', 'cell', -13.712, 9.515, null, { country: 'GIN', faction: 'кадры правящей партии Гвинеи', link: 'slow', risk: 0.4, conf: 0.5, politics: 'Сочувствуют единству; через них — выход на горные тропы.', note: 'Связь морем, раз в неделю.' }),
    bamako_c: C('bamako_c', 'Ячейка в Бамако', 'cell', -8.003, 12.645, null, { country: 'MLI', faction: 'бывшие федералисты', status: 'dormant', link: 'cut', risk: 0.6, conf: 0.4, politics: 'После распада Федерации под надзором полиции Кейты.', note: 'Граница закрыта; связи нет.' }),
    accra_c: C('accra_c', 'Бюро в Аккре', 'cell', -0.187, 5.610, null, { country: 'GHA', faction: 'панафриканское бюро', link: 'slow', risk: 0.3, conf: 0.6, politics: 'Канал к линии Нкрумы.', note: 'Связь авиапочтой.' }),
    cairo_c: C('cairo_c', 'Контакт в Каире', 'cell', 31.236, 30.050, null, { country: 'EGY', faction: 'эмигрантские бюро', link: 'slow', risk: 0.3, conf: 0.5, politics: 'Радио и бюро освободительных движений.', note: 'Редкая связь.' }),
    paris_c: C('paris_c', 'Ячейки во Франции →', 'cell', 2.35, 37.25, null, { country: 'FRA', faction: 'студенты и докеры (Париж, Марсель)', link: 'ok', risk: 0.45, conf: 0.6, politics: 'Студенческие объединения в Париже и докеры Марселя: деньги, печать, связь с метрополией. Под надзором французской полиции.', note: 'За пределами карты: узел показан у края.' })
  };
  const unite_known = {
    cells,
    routes: {
      r_dk_th_kl: { id: 'r_dk_th_kl', name: 'Курьеры Дакар — Тиес — Каолак', path: [[-17.44, 14.68], [-16.93, 14.80], [-16.40, 14.50], [-16.08, 14.16]], status: 'ok', risk: 0.2, conf: 0.8, upd: 0 },
      r_dk_louga: { id: 'r_dk_louga', name: 'Курьеры Дакар — Луга', path: [[-17.44, 14.69], [-16.85, 15.0], [-16.22, 15.62]], status: 'ok', risk: 0.15, conf: 0.75, upd: 0 },
      r_kl_zig: { id: 'r_kl_zig', name: 'Курьеры Каолак — Батерст — Зигиншор', path: [[-16.08, 14.15], [-16.45, 13.75], [-16.58, 13.46], [-16.45, 13.0], [-16.27, 12.59]], status: 'slow', risk: 0.4, conf: 0.55, upd: 0 },
      r_dk_tb: { id: 'r_dk_tb', name: 'Курьеры по ж/д на Тамбакунду', path: [[-17.43, 14.68], [-16.23, 14.62], [-15.55, 14.08], [-14.6, 13.96], [-13.67, 13.775]], status: 'cut', risk: 0.5, conf: 0.45, note: 'Последний курьер не вернулся.', upd: 0 },
      r_bypass_louga: { id: 'r_bypass_louga', name: 'Обходная тропа Луга — Подор', path: [[-16.22, 15.62], [-15.85, 15.85], [-15.40, 16.05], [-15.05, 16.22], [-14.80, 16.36]], status: 'slow', cargo: 'both', window: 'ночами; 3 суток пути', risk: 0.4, conf: 0.5, note: 'Обходит Сен-Луи с юга, через пески. Проходима, но медленно.', upd: 0 },
      r_window_river: { id: 'r_window_river', name: 'Окно переброски по реке от Матама', path: [[-13.26, 15.65], [-13.70, 15.95], [-14.10, 16.22], [-14.50, 16.40], [-14.80, 16.40]], status: 'slow', cargo: 'ammo', window: 'не подтверждено', risk: 0.55, conf: 0.3, note: 'Канал по слухам: лодочники с реки.', upd: 0 },
      r_paris: { id: 'r_paris', name: 'Связь с Францией (почта, студенты)', path: [[-17.44, 14.69], [-17.0, 21.0], [-12.0, 29.0], [-5.6, 35.8], [2.35, 37.25]], status: 'ok', risk: 0.4, conf: 0.6, upd: 0 },
      r_conakry: { id: 'r_conakry', name: 'Морем на Конакри', path: [[-17.44, 14.69], [-17.3, 12.5], [-15.5, 10.6], [-13.71, 9.51]], status: 'slow', risk: 0.3, conf: 0.5, upd: 0 },
      r_accra: { id: 'r_accra', name: 'Авиапочта на Аккру', path: [[-17.44, 14.69], [-12.0, 10.5], [-5.5, 7.2], [-0.19, 5.61]], status: 'slow', risk: 0.25, conf: 0.55, upd: 0 },
      r_bamako: { id: 'r_bamako', name: 'Связь с Бамако', path: [[-13.67, 13.775], [-12.22, 14.46], [-10.0, 13.6], [-8.0, 12.645]], status: 'cut', risk: 0.6, conf: 0.6, note: 'Граница закрыта с августа 1960.', upd: 0 }
    },
    influence: {
      inf_elders_dk: { id: 'inf_elders_dk', name: 'Старшие: Медина и порт', holder: 'elders', polygon: [[-17.452, 14.672], [-17.418, 14.668], [-17.414, 14.690], [-17.440, 14.700], [-17.455, 14.690]], intensity: 0.8, conf: 0.7, upd: 0 },
      inf_youth_dk: { id: 'inf_youth_dk', name: 'Молодые: кварталы Дакара', holder: 'youth', polygon: [[-17.48, 14.70], [-17.44, 14.702], [-17.42, 14.73], [-17.45, 14.76], [-17.49, 14.74]], intensity: 0.7, conf: 0.8, upd: 0 },
      inf_thies: { id: 'inf_thies', name: 'Старшие: железнодорожный Тиес', holder: 'elders', region: 'thies', intensity: 0.5, conf: 0.6, upd: 0 },
      inf_saloum: { id: 'inf_saloum', name: 'Прагматики Сине-Салума', holder: 'pragmatists', region: 'sinesaloum', intensity: 0.4, conf: 0.5, upd: 0 },
      inf_fleuve: { id: 'inf_fleuve', name: 'Прагматики долины', holder: 'pragmatists', region: 'fleuve', intensity: 0.3, conf: 0.45, upd: 0 },
      inf_casa: { id: 'inf_casa', name: 'Казаманс: влияние спорно', holder: 'contested', region: 'casamance', intensity: 0.2, conf: 0.35, upd: 0 }
    },
    blind: {
      bl_se: { id: 'bl_se', name: 'За рубежом: ячеек нет', polygon: [[-13.7, 12.6], [-13.4, 12.95], [-12.7, 13.15], [-12.2, 13.1], [-11.6, 13.4], [-11.35, 12.5], [-12.4, 12.35], [-13.3, 12.5]], conf: 0.9, note: 'Сеть не видит юго-восток. Всё, что оттуда приходит, — через армию и Камару.', upd: 0 },
      bl_east: { id: 'bl_east', name: 'Восток: связь прервана', polygon: [[-13.9, 14.3], [-13.3, 14.95], [-12.55, 15.0], [-12.3, 14.55], [-12.75, 14.15], [-13.5, 14.05]], conf: 0.6, note: 'От Тамбакунды до Бакеля — ни одного выхода на связь с ночи.', upd: 0 },
      bl_city: { id: 'bl_city', name: 'Сен-Луи: сеть слепа', polygon: [[-16.60, 16.14], [-16.46, 16.17], [-16.36, 16.08], [-16.38, 15.96], [-16.50, 15.91], [-16.60, 15.98]], conf: 0.8, note: 'Внутри города ни одного действующего связного.', upd: 0 }
    }
  };
  const unite_truth = JSON.parse(JSON.stringify(unite_known));
  Object.assign(unite_truth.cells.dk_secr, { risk: 0.7, politics: 'Мариам передаёт Ба копии бумаг секретариата.', note: 'Утечка: копии сводок уходят в Медину.' });
  Object.assign(unite_truth.cells.dk_port, { faction: 'ортодоксы (Секу Ба)', conf: 1, note: 'Около 40 дружинников Ба. Подчиняются только Старшим.' });
  Object.assign(unite_truth.cells.kl_sec, { status: 'active', note: 'Ведёт разговоры с Ба в обход Сарры.' });
  Object.assign(unite_truth.cells.louga_cell, { note: 'Ведёт разговоры с Ба в обход Сарры; проводники надёжны.' });
  Object.assign(unite_truth.cells.tb_cell, { status: 'compromised', note: 'Один из связных продаёт сведения людям Дьенга.' });
  Object.assign(unite_truth.cells.paris_c, { risk: 0.6, note: 'Французская полиция знает двух связных в Марселе.' });
  unite_truth.cells.leak_secr = C('leak_secr', 'Утечка: секретариат → Медина', 'leak', -17.44, 14.678, 'capvert', { risk: 0.8, conf: 1, note: 'Копии утренней сводки у Ба.' });
  unite_truth.cells.leak_tb = C('leak_tb', 'Утечка: Тамбакунда → Дьенг', 'leak', -13.62, 13.70, 'oriental', { risk: 0.9, conf: 1, note: 'Сведения о гарнизоне уходят на юг.' });
  unite_truth.routes.r_ba_bypass = { id: 'r_ba_bypass', name: 'Связь Ба с регионами в обход Сарры', path: [[-17.445, 14.685], [-16.08, 14.16], [-16.2, 15.2], [-16.22, 15.62]], status: 'ok', risk: 0.3, upd: 0 };
  Object.assign(unite_truth.routes.r_window_river, { status: 'watched', risk: 0.8, note: 'Лодочников отслеживают люди противника.' });
  unite_truth.routes.r_bypass_louga.status = 'ok';
  unite_truth.routes.r_dk_tb.status = 'watched';

  const friction_known = {
    port: { id: 'port', name: 'Порт: дружины и армейские посты', lon: -17.424, lat: 14.674, conf: 0.5, note: 'Дружинники и армейские посты стоят бок о бок; кто кому подчиняется — неясно.', upd: 0 }
  };

  const foreign = {
    FRA: { name: 'Франция', regime: 'Пятая республика', leader: 'президент Шарль де Голль; в Дакаре — связной офицер Анри Леруа', attitude: 'вежливая настороженность: ждёт заявлений о базах и франке', congress: 'вне групп; влияет через франкоязычных умеренных', levers: ['базы и гарнизон Уакам', 'франк КФА и эмиссия BCEAO', 'кредит торговых домов', 'связи в офицерском корпусе'], conf: 0.8, note: 'Главный внешний игрок. Без франка КФА и кредита казна не дотянет до осени.' },
    GMB: { name: 'Гамбия (брит.)', regime: 'британская колония', leader: 'британский губернатор', attitude: 'нейтрально-настороженное', congress: 'не участвует', levers: ['транзит на Казаманс: паром у Фарафенни', 'явка сети в Батерсте', 'британские власти могут закрыть транзит'], conf: 0.8, note: 'Клин между севером и югом страны.' },
    GNB: { name: 'Португальская Гвинея', regime: 'португальская колония', leader: 'португальский губернатор', attitude: 'враждебно к панафриканскому курсу', congress: 'против', levers: ['граница с Казамансом', 'подполье независимости', 'португальцы могут дать приют беглецам'], conf: 0.6, note: '' },
    GIN: { name: 'Гвинея', regime: 'однопартийная республика', leader: 'президент Ахмед Секу Туре', attitude: 'выжидает; сочувствует курсу единства', congress: 'Касабланкская группа: радикальная линия', levers: ['горные тропы к юго-востоку', 'торговцы и гонцы', 'голос в межафриканских делах'], conf: 0.5, note: 'По слухам, через горы ходят гонцы.' },
    MLI: { name: 'Мали', regime: 'однопартийная республика', leader: 'президент Модибо Кейта', attitude: 'холодное: после распада Федерации ждёт, чем новая власть отличается от прежней', congress: 'Касабланкская группа; трибуна для федеративных проектов', levers: ['граница и ж/д Дакар — Бамако закрыты с августа 1960', 'граница по Фалеме у сектора противника', 'посланник просит приёма'], conf: 0.7, note: 'Распад Федерации Мали ещё свеж: в Бамако помнят ночь 20 августа 1960 года.' },
    MRT: { name: 'Мавритания', regime: 'республика', leader: 'президент Мухтар ульд Дадда', attitude: 'нейтральное', congress: 'Монровийская группа', levers: ['граница по реке Сенегал у Подора', 'правый берег как укрытие для отрядов'], conf: 0.7, note: '' },
    LBY: { name: 'Ливия', regime: 'королевство', leader: 'король Идрис I', attitude: 'неизвестно', congress: 'Касабланкская группа; возможный спонсор', levers: ['деньги', 'посредничество'], conf: 0.4, note: '' },
    EGY: { name: 'Египет', regime: 'республика', leader: 'президент Гамаль Абдель Насер', attitude: 'интерес к новому режиму', congress: 'Касабланкская группа, ведущий голос', levers: ['радио Каира', 'политический вес'], conf: 0.5, note: '' },
    SDN: { name: 'Судан', regime: 'военное правительство', leader: 'генерал Ибрагим Аббуд', attitude: 'нейтральное', congress: 'осторожно', levers: [], conf: 0.4, note: 'Единое государство.' },
    GHA: { name: 'Гана', regime: 'республика', leader: 'президент Кваме Нкрума', attitude: 'сочувствие курсу единства; ждёт заявлений', congress: 'Касабланкская группа: за союзное правительство Африки', levers: ['идеологический вес', 'бюро в Аккре'], conf: 0.6, note: '' },
    MAR: { name: 'Марокко', regime: 'королевство', leader: 'король Хасан II', attitude: 'нейтральное', congress: 'Касабланкская группа', levers: ['спор с Мавританией'], conf: 0.5, note: '' },
    DZA: { name: 'Алжир', regime: 'война за независимость', leader: 'Временное правительство в изгнании', attitude: 'сочувствие', congress: 'Касабланкская группа', levers: ['символ антиколониальной борьбы'], conf: 0.6, note: '' },
    CIV: { name: 'Берег Слоновой Кости', regime: 'республика', leader: 'президент Феликс Уфуэ-Буаньи', attitude: 'настороженное: близок к Парижу', congress: 'Монровийская группа, умеренные', levers: ['влияние среди франкоязычных умеренных'], conf: 0.6, note: '' },
    NGA: { name: 'Нигерия', regime: 'федерация', leader: 'премьер-министр Абубакар Тафава Балева', attitude: 'нейтральное', congress: 'Монровийская группа', levers: ['вес крупнейшей страны'], conf: 0.5, note: '' },
    LBR: { name: 'Либерия', regime: 'республика', leader: 'президент Уильям Табмен', attitude: 'нейтральное', congress: 'Монровийская группа', levers: ['посредничество'], conf: 0.5, note: '' },
    TUN: { name: 'Тунис', regime: 'республика', leader: 'президент Хабиб Бургиба', attitude: 'нейтральное', congress: 'Монровийская группа', levers: [], conf: 0.5, note: '' },
    ETH: { name: 'Эфиопия', regime: 'империя (в федерации с Эритреей)', leader: 'император Хайле Селассие I', attitude: 'нейтральное', congress: 'посредник между группами', levers: ['посредничество'], conf: 0.5, note: '' },
    USA: { name: 'США', regime: 'федеративная республика', leader: 'президент Джон Кеннеди', attitude: 'посольство в Дакаре; выжидание, тревога из-за «левого» курса', congress: 'вне групп; ставка на умеренных', levers: ['экономическая помощь', 'влияние на Монровийскую группу'], conf: 0.6, note: 'Фон холодной войны.' },
    RUS: { name: 'СССР', regime: 'однопартийное государство', leader: 'Первый секретарь ЦК КПСС Никита Хрущёв', attitude: 'прямого канала в Дакар нет; интерес через Конакри и Аккру', congress: 'поддерживает радикальное крыло', levers: ['помощь Гвинее и Гане', 'стипендии и пропаганда'], conf: 0.4, note: 'На старте канала в Дакар нет.' },
    CHN: { name: 'КНР', regime: 'однопартийное государство', leader: 'Председатель ЦК КПК Мао Цзэдун', attitude: 'канала в Дакар нет', congress: 'ищет признания у радикальных режимов', levers: ['малозаметная помощь освободительным движениям'], conf: 0.35, note: '' },
    COD: { name: 'ДР Конго', regime: 'кризис; войска ООН', leader: 'президент Жозеф Касавубу', attitude: 'не до Дакара', congress: 'раскол', levers: [], conf: 0.5, note: 'Катанга отделилась.' }
  };

  return {
    truth: { political: political_truth, unite: unite_truth, friction: JSON.parse(JSON.stringify(friction_known)) },
    known: { political: political_known, unite: unite_known, friction: friction_known },
    foreign
  };
}

/* ---------- Scenario Pack: канон, который не может перевернуть ни патч, ни локальный движок ----------
   Замки снимаются только при выполнении условия (unlock): для Сен-Луи — после начатого по приказу штурма. */
const SCENARIO_PACK = {
  id: 'senegal_june_1961',
  north_node: { id: 'saint_louis', name: 'Сен-Луи', controller: 'enemy', assault: 'not_started', comms_to_desert: 'cut', lon: -16.489, lat: 16.026 },
  desert_resistance: { zone: 'ferlo', status: 'active_desert_resistance', comms: 'cut', fighting: true },
  locks: [
    { layer: 'political', type: 'marker', id: 'saint_louis', field: 'status', value: 'enemy', unlock: 'assault' },
    { layer: 'political', type: 'marker', id: 'saint_louis', field: 'situation', forbid: 'assault', unlock: 'order:штурм' },
    { layer: 'political', type: 'front', id: 'stl', field: 'geometry', value: 'saint_louis_enemy_side', unlock: 'assault' },
    { layer: 'political', type: 'zone', id: 'ferlo', field: 'status', value: 'active_desert_resistance', unlock: 'never_by_patch_without_report' }
  ],
  forbidden_names: ['Цхинвали', 'tskhinvali', 'Саньхуа', 'хвали', 'хвалі', 'Скінквалі', 'ЦХИНВАЛИ'],
  expected: {
    enemy: ['saint_louis', 'kedougou', 'saraya', 'salemata', 'niokolo'],
    gov: ['dakar', 'thies', 'louga', 'diourbel', 'kaolack', 'kaffrine', 'ziguinchor', 'kolda', 'velingara', 'tamba', 'kidira', 'bakel', 'matam', 'podor', 'blk_rao', 'blk_ross'],
    contested: ['mako']
  }
};

/* США / СССР / КНР: вариативный фон. Резерв под будущую вкладку. Прямого советского канала в Дакар на старте нет. */
function initialPoles(seed) {
  let x = (seed >>> 0) || 1; const rnd = () => (x = (x * 1103515245 + 12345) >>> 0) / 4294967296;
  const pick = a => a[Math.floor(rnd() * a.length)];
  const poles = {
    usa: { name: 'США', stance: pick(['выжидание; ставка на умеренных', 'осторожный интерес к новой власти', 'тревога из-за «левого» курса']), channel_to_dakar: 'embassy', presence: ['LBR', 'NGA', 'GHA', 'ETH'].concat(rnd() < 0.5 ? ['MAR'] : []), conf: 0.6 },
    ussr: { name: 'СССР', stance: pick(['интерес к радикальному крылу Африки', 'зондаж через Конакри и Аккру', 'выжидание']), channel_to_dakar: 'none', presence: ['GIN', 'GHA', 'EGY'].concat(rnd() < 0.6 ? ['MLI'] : []), conf: 0.5 },
    china: { name: 'КНР', stance: pick(['поиск признания у радикальных режимов', 'малозаметная помощь освободительным движениям']), channel_to_dakar: 'none', presence: ['GIN'].concat(rnd() < 0.5 ? ['MLI'] : [], rnd() < 0.4 ? ['GHA'] : []), conf: 0.4 }
  };
  return { variant: Math.floor(rnd() * 1e6), poles, note: 'Фон холодной войны. Детали — в будущей вкладке.' };
}

/* ============================================================
   Статический слой Африки (июнь 1961): не входит в состояние хода,
   чтобы не раздувать контекст ведущего. Координаты — реальные.
   ============================================================ */
/* статус территории: independent | colony | overseas | trust | protectorate | mandate | federation | war */
const AFRICA_1961 = {
  MAR: ['independent', null, 'с 1956'], TUN: ['independent', null, 'с 1956; французская база в Бизерте'], LBY: ['independent', null, 'королевство с 1951'],
  EGY: ['independent', null, 'ОАР — союз с Сирией с 1958'], SDN: ['independent', null, 'с 1956; единое государство'], ETH: ['independent', null, 'империя; Эритрея — в федерации'],
  LBR: ['independent', null, 'республика с 1847'], GHA: ['independent', null, 'с 1957'], GIN: ['independent', null, 'с 1958'], SEN: ['independent', null, 'с 1960'],
  MLI: ['independent', null, 'с 1960; Федерация Мали распалась в августе 1960'], MRT: ['independent', null, 'с ноября 1960'], CIV: ['independent', null, 'с 1960'],
  BFA: ['independent', null, 'с 1960'], NER: ['independent', null, 'с 1960'], TGO: ['independent', null, 'с 1960'], BEN: ['independent', null, 'с 1960'],
  NGA: ['independent', null, 'с октября 1960'], CMR: ['independent', null, 'с 1960; британский юг Камеруна присоединится в октябре 1961'], TCD: ['independent', null, 'с 1960'],
  CAF: ['independent', null, 'с 1960'], GAB: ['independent', null, 'с 1960'], COG: ['independent', null, 'с 1960'], COD: ['independent', null, 'с 1960; кризис, войска ООН'],
  SOM: ['independent', null, 'с 1960; объединение британского и итальянского Сомали'], MDG: ['independent', null, 'с 1960'], SLE: ['independent', null, 'с 27 апреля 1961'],
  ZAF: ['independent', null, 'республика с 31 мая 1961; вышла из Содружества'],
  DZA: ['war', 'Франция', 'французские департаменты; война за независимость'], GMB: ['colony', 'Великобритания', 'колония и протекторат'],
  GNB: ['colony', 'Португалия', 'португальская провинция'], CPV: ['colony', 'Португалия', 'португальская провинция'], STP: ['colony', 'Португалия', 'португальская провинция'],
  AGO: ['colony', 'Португалия', 'португальская провинция; восстание'], MOZ: ['colony', 'Португалия', 'португальская провинция'],
  GNQ: ['colony', 'Испания', 'Испанская Гвинея'], SAH: ['colony', 'Испания', 'Испанская Сахара'], ESH: ['colony', 'Испания', 'Испанская Сахара'],
  KEN: ['colony', 'Великобритания', 'колония; Кениата ещё в заключении'], DJI: ['overseas', 'Франция', 'Французский Сомали — заморская территория'],
  COM: ['overseas', 'Франция', 'заморская территория'], MUS: ['colony', 'Великобритания', 'колония'], SYC: ['colony', 'Великобритания', 'колония'],
  TZA: ['trust', 'Великобритания', 'подопечная территория ООН; независимость назначена на декабрь 1961'], RWA: ['trust', 'Бельгия', 'подопечная территория ООН Руанда-Урунди'],
  UGA: ['protectorate', 'Великобритания', 'протекторат'], BWA: ['protectorate', 'Великобритания', 'протекторат Бечуаналенд'], LSO: ['protectorate', 'Великобритания', 'Басутоленд'],
  SWZ: ['protectorate', 'Великобритания', 'Свазиленд'], NAM: ['mandate', 'ЮАР', 'Юго-Западная Африка: мандат под управлением ЮАР'],
  ZWE: ['federation', 'Великобритания', 'Федерация Родезии и Ньясаленда'],
  /* метрополии и Ближний Восток */
  PRT: ['independent', null, 'метрополия; режим Салазара; колонии в Африке'], GBR: ['independent', null, 'метрополия; колонии и протектораты в Африке и Аравии'],
  ESP: ['independent', null, 'метрополия; режим Франко; Испанская Сахара и Гвинея'], FRA: ['independent', null, 'метрополия; Пятая республика, война в Алжире'],
  ITA: ['independent', null, 'республика; бывшая метрополия Ливии, Эритреи и Сомали'], ISR: ['independent', null, 'с 1948; границы по линиям перемирия 1949 года'],
  JOR: ['independent', null, 'королевство; Западный берег в составе Иордании с 1950 года'], SAU: ['independent', null, 'королевство'],
  YEM: ['independent', null, 'Мутаваккилийское королевство (северный Йемен)'], LBN: ['independent', null, 'с 1943'], OMN: ['independent', null, 'султанат Маскат и Оман; британское влияние'],
  QAT: ['protectorate', 'Великобритания', 'британский протекторат'], ARE: ['protectorate', 'Великобритания', 'Договорные государства (Договорный Оман) под защитой Великобритании'],
  ADN: ['colony', 'Великобритания', 'колония Аден и протекторат Аден']
};
/* статус страны на текущий момент игры: изменения, которые внёс ведущий (независимость, переворот, аннексия), поверх положения на июнь 1961 года */
function countryStatus(iso) {
  const o = (typeof S !== 'undefined' && S && S.player_known && S.player_known.countries) || {};
  const c = o[iso];
  if (c && c.status) return [c.status, c.metropole || null, c.note || ''];
  return typeof AFRICA_1961 !== 'undefined' ? AFRICA_1961[iso] || null : null;
}
const stripColonial = n => n == null ? n : String(n).replace(/\s*\((брит|порт|исп|фр|бельг|итал)[^)]*\)/, '');
/* свой цвет страны после независимости (пока колония — цвет метрополии) */
const INDEP_COL = { GMB: '#b0644f', KEN: '#a0745a', UGA: '#d08a5a', TZA: '#6aa08a', BWA: '#b8a070', LSO: '#8e6a9e', SWZ: '#6a8fb8', ZWE: '#9c5c6c', MUS: '#c07a90', SYC: '#7aa0c0', ADN: '#a85a4f', QAT: '#8a3f5a', ARE: '#6a9a7a', GNB: '#c49a50', CPV: '#5a8ab0', STP: '#b07a5a', AGO: '#b85a4a', MOZ: '#d0a050', COM: '#5aa08a', DJI: '#6ab0b0', GNQ: '#5f9a6a', SAH: '#c8a868', ESH: '#c8a868', RWA: '#5a9a7a', NAM: '#7a9ac8', DZA: '#4a8a6a' };
function countryNameNow(iso, base) {
  const o = (typeof S !== 'undefined' && S && S.player_known && S.player_known.countries) || {};
  if (o[iso] && o[iso].name) return o[iso].name;
  /* принадлежность — это статус, а не часть названия: «(брит.)», «(порт.)», «(брит. протекторат)» в имя не входят */
  return stripColonial(base);
}
const AFRICA_STATUS_TXT = { independent: 'независимое государство', colony: 'колония', overseas: 'заморская территория', trust: 'подопечная территория ООН', protectorate: 'протекторат', mandate: 'мандатная территория', federation: 'британская федерация', war: 'идёт война за независимость' };
/* [название, lon, lat, ISO3, столица] */
const AFRICA_CITIES = [
  ['Рабат', -6.85, 34.02, 'MAR', 1], ['Тунис', 10.18, 36.81, 'TUN', 1], ['Триполи', 13.19, 32.89, 'LBY', 1], ['Каир', 31.24, 30.04, 'EGY', 1], ['Хартум', 32.53, 15.55, 'SDN', 1],
  ['Аддис-Абеба', 38.75, 9.03, 'ETH', 1], ['Могадишо', 45.34, 2.04, 'SOM', 1], ['Джибути', 43.15, 11.59, 'DJI', 1], ['Найроби', 36.82, -1.29, 'KEN', 1], ['Энтеббе', 32.46, 0.06, 'UGA', 1],
  ['Дар-эс-Салам', 39.28, -6.82, 'TZA', 1], ['Усумбура', 29.36, -3.38, 'RWA', 1], ['Леопольдвиль', 15.31, -4.32, 'COD', 1], ['Браззавиль', 15.24, -4.27, 'COG', 1], ['Либревиль', 9.45, 0.39, 'GAB', 1],
  ['Яунде', 11.52, 3.85, 'CMR', 1], ['Банги', 18.56, 4.36, 'CAF', 1], ['Форт-Лами', 15.04, 12.11, 'TCD', 1], ['Ниамей', 2.11, 13.51, 'NER', 1], ['Уагадугу', -1.52, 12.37, 'BFA', 1],
  ['Бамако', -8.00, 12.64, 'MLI', 1], ['Нуакшот', -15.98, 18.09, 'MRT', 1], ['Батерст', -16.58, 13.45, 'GMB', 1], ['Бисау', -15.60, 11.86, 'GNB', 1], ['Конакри', -13.71, 9.51, 'GIN', 1],
  ['Фритаун', -13.23, 8.48, 'SLE', 1], ['Монровия', -10.80, 6.30, 'LBR', 1], ['Абиджан', -4.01, 5.36, 'CIV', 1], ['Аккра', -0.19, 5.60, 'GHA', 1], ['Ломе', 1.22, 6.13, 'TGO', 1],
  ['Порто-Ново', 2.63, 6.50, 'BEN', 1], ['Лагос', 3.38, 6.52, 'NGA', 1], ['Санта-Исабель', 8.78, 3.75, 'GNQ', 1], ['Сан-Томе', 6.73, 0.34, 'STP', 1], ['Луанда', 13.23, -8.84, 'AGO', 1],
  ['Лоренсу-Маркиш', 32.57, -25.97, 'MOZ', 1], ['Солсбери', 31.05, -17.83, 'ZWE', 1], ['Претория', 28.19, -25.75, 'ZAF', 1], ['Виндхук', 17.08, -22.56, 'NAM', 1], ['Масеру', 27.48, -29.31, 'LSO', 1],
  ['Мбабане', 31.13, -26.32, 'SWZ', 1], ['Тананариве', 47.52, -18.91, 'MDG', 1], ['Алжир', 3.06, 36.75, 'DZA', 1], ['Эль-Аюн', -13.20, 27.15, 'SAH', 1], ['Прая', -23.51, 14.93, 'CPV', 1],
  ['Касабланка', -7.59, 33.57, 'MAR', 0], ['Танжер', -5.80, 35.77, 'MAR', 0], ['Оран', -0.64, 35.70, 'DZA', 0], ['Бизерта', 9.87, 37.27, 'TUN', 0], ['Бенгази', 20.07, 32.12, 'LBY', 0],
  ['Александрия', 29.92, 31.20, 'EGY', 0], ['Порт-Судан', 37.22, 19.61, 'SDN', 0], ['Асмэра', 38.93, 15.32, 'ETH', 0], ['Момбаса', 39.67, -4.04, 'KEN', 0], ['Занзибар', 39.19, -6.16, 'TZA', 0],
  ['Элизабетвиль', 27.48, -11.66, 'COD', 0], ['Стэнливиль', 25.19, 0.52, 'COD', 0], ['Дуала', 9.70, 4.05, 'CMR', 0], ['Кано', 8.52, 12.00, 'NGA', 0], ['Ибадан', 3.90, 7.38, 'NGA', 0],
  ['Кумаси', -1.62, 6.69, 'GHA', 0], ['Бобо-Диуласо', -4.29, 11.18, 'BFA', 0], ['Томбукту', -3.00, 16.77, 'MLI', 0], ['Каес', -11.43, 14.45, 'MLI', 0], ['Атар', -13.05, 20.52, 'MRT', 0],
  ['Росо', -15.81, 16.51, 'MRT', 0], ['Канкан', -9.31, 10.38, 'GIN', 0], ['Лабе', -12.28, 11.32, 'GIN', 0], ['Кейптаун', 18.42, -33.92, 'ZAF', 0], ['Йоханнесбург', 28.05, -26.20, 'ZAF', 0],
  ['Дурбан', 31.03, -29.86, 'ZAF', 0], ['Бейра', 34.84, -19.83, 'MOZ', 0], ['Ндола', 28.64, -12.96, 'ZWE', 0], ['Блантайр', 35.00, -15.79, 'ZWE', 0], ['Бафата', -14.66, 12.17, 'GNB', 0],
  /* второй ряд: ключевые города и узлы, видны при приближении */
  ["Марракеш", -7.99, 31.63, "MAR", 0, 2],
  ["Фес", -5.0, 34.03, "MAR", 0, 2],
  ["Агадир", -9.6, 30.42, "MAR", 0, 2],
  ["Уджда", -1.91, 34.68, "MAR", 0, 2],
  ["Константина", 6.61, 36.37, "DZA", 0, 2],
  ["Бон", 7.77, 36.9, "DZA", 0, 2],
  ["Сетиф", 5.41, 36.19, "DZA", 0, 2],
  ["Бешар", -2.22, 31.62, "DZA", 0, 2],
  ["Уаргла", 5.33, 31.95, "DZA", 0, 2],
  ["Таманрассет", 5.52, 22.79, "DZA", 0, 2],
  ["Тиндуф", -8.15, 27.67, "DZA", 0, 2],
  ["Сфакс", 10.76, 34.74, "TUN", 0, 2],
  ["Габес", 10.1, 33.88, "TUN", 0, 2],
  ["Себха", 14.43, 27.04, "LBY", 0, 2],
  ["Тобрук", 23.96, 32.08, "LBY", 0, 2],
  ["Мисурата", 15.09, 32.38, "LBY", 0, 2],
  ["Асуан", 32.9, 24.09, "EGY", 0, 2],
  ["Суэц", 32.55, 29.97, "EGY", 0, 2],
  ["Порт-Саид", 32.3, 31.26, "EGY", 0, 2],
  ["Асьют", 31.18, 27.18, "EGY", 0, 2],
  ["Омдурман", 32.48, 15.64, "SDN", 0, 2],
  ["Кассала", 36.4, 15.45, "SDN", 0, 2],
  ["Эль-Обейд", 30.22, 13.18, "SDN", 0, 2],
  ["Эль-Фашер", 25.35, 13.63, "SDN", 0, 2],
  ["Малакаль", 31.66, 9.53, "SDN", 0, 2],
  ["Вау", 28.0, 7.7, "SDN", 0, 2],
  ["Джуба", 31.58, 4.85, "SDN", 0, 2],
  ["Гондэр", 37.47, 12.6, "ETH", 0, 2],
  ["Дыре-Дауа", 41.86, 9.6, "ETH", 0, 2],
  ["Массауа", 39.45, 15.61, "ETH", 0, 2],
  ["Джимма", 36.83, 7.67, "ETH", 0, 2],
  ["Харгейса", 44.06, 9.56, "SOM", 0, 2],
  ["Бербера", 45.01, 10.44, "SOM", 0, 2],
  ["Кисмайо", 42.54, -0.36, "SOM", 0, 2],
  ["Кисуму", 34.75, -0.1, "KEN", 0, 2],
  ["Накуру", 36.07, -0.3, "KEN", 0, 2],
  ["Кампала", 32.58, 0.32, "UGA", 0, 2],
  ["Гулу", 32.3, 2.78, "UGA", 0, 2],
  ["Аруша", 36.68, -3.37, "TZA", 0, 2],
  ["Табора", 32.8, -5.02, "TZA", 0, 2],
  ["Мванза", 32.9, -2.52, "TZA", 0, 2],
  ["Додома", 35.74, -6.17, "TZA", 0, 2],
  ["Кигали", 30.06, -1.95, "RWA", 0, 2],
  ["Жадовиль", 26.73, -10.98, "COD", 0, 2],
  ["Колвези", 25.47, -10.72, "COD", 0, 2],
  ["Лулуабург", 22.42, -5.9, "COD", 0, 2],
  ["Бакванга", 23.6, -6.13, "COD", 0, 2],
  ["Букаву", 28.86, -2.51, "COD", 0, 2],
  ["Кинду", 25.92, -2.94, "COD", 0, 2],
  ["Матади", 13.46, -5.82, "COD", 0, 2],
  ["Кокийявиль", 18.26, 0.05, "COD", 0, 2],
  ["Паулис", 27.6, 2.77, "COD", 0, 2],
  ["Альбервиль", 29.19, -5.95, "COD", 0, 2],
  ["Пуэнт-Нуар", 11.86, -4.78, "COG", 0, 2],
  ["Порт-Жантиль", 8.78, -0.72, "GAB", 0, 2],
  ["Гаруа", 13.4, 9.3, "CMR", 0, 2],
  ["Баменда", 10.15, 5.96, "CMR", 0, 2],
  ["Бата", 9.77, 1.86, "GNQ", 0, 2],
  ["Энугу", 7.5, 6.44, "NGA", 0, 2],
  ["Кадуна", 7.44, 10.52, "NGA", 0, 2],
  ["Порт-Харкорт", 7.0, 4.8, "NGA", 0, 2],
  ["Майдугури", 13.16, 11.85, "NGA", 0, 2],
  ["Бенин-Сити", 5.63, 6.34, "NGA", 0, 2],
  ["Калабар", 8.32, 4.95, "NGA", 0, 2],
  ["Абеше", 20.83, 13.83, "TCD", 0, 2],
  ["Мунду", 16.08, 8.57, "TCD", 0, 2],
  ["Зиндер", 8.99, 13.8, "NER", 0, 2],
  ["Агадес", 7.99, 16.97, "NER", 0, 2],
  ["Сегу", -6.26, 13.44, "MLI", 0, 2],
  ["Мопти", -4.19, 14.49, "MLI", 0, 2],
  ["Гао", -0.04, 16.27, "MLI", 0, 2],
  ["Сикасо", -5.67, 11.32, "MLI", 0, 2],
  ["Кидаль", 1.41, 18.44, "MLI", 0, 2],
  ["Такоради", -1.76, 4.9, "GHA", 0, 2],
  ["Тамале", -0.84, 9.4, "GHA", 0, 2],
  ["Буаке", -5.03, 7.69, "CIV", 0, 2],
  ["Котону", 2.42, 6.37, "BEN", 0, 2],
  ["Нзерекоре", -8.82, 7.76, "GIN", 0, 2],
  ["Киндия", -12.86, 10.06, "GIN", 0, 2],
  ["Бо", -11.74, 7.96, "SLE", 0, 2],
  ["Бьюкенен", -10.05, 5.88, "LBR", 0, 2],
  ["Пор-Этьен", -17.04, 20.9, "MRT", 0, 2],
  ["Каэди", -13.5, 16.15, "MRT", 0, 2],
  ["Форт-Гуро", -12.48, 22.73, "MRT", 0, 2],
  ["Вилья-Сиснерос", -15.93, 23.69, "SAH", 0, 2],
  ["Лобиту", 13.55, -12.35, "AGO", 0, 2],
  ["Нова-Лижбоа", 15.74, -12.78, "AGO", 0, 2],
  ["Са-да-Бандейра", 13.49, -14.92, "AGO", 0, 2],
  ["Маланже", 16.34, -9.54, "AGO", 0, 2],
  ["Кармона", 15.06, -7.61, "AGO", 0, 2],
  ["Нампула", 39.27, -15.12, "MOZ", 0, 2],
  ["Порту-Амелия", 40.52, -12.97, "MOZ", 0, 2],
  ["Тете", 33.59, -16.16, "MOZ", 0, 2],
  ["Келимане", 36.89, -17.88, "MOZ", 0, 2],
  ["Булавайо", 28.58, -20.15, "ZWE", 0, 2],
  ["Лусака", 28.28, -15.42, "ZWE", 0, 2],
  ["Китве", 28.21, -12.8, "ZWE", 0, 2],
  ["Зомба", 35.32, -15.38, "ZWE", 0, 2],
  ["Порт-Элизабет", 25.6, -33.96, "ZAF", 0, 2],
  ["Блумфонтейн", 26.21, -29.12, "ZAF", 0, 2],
  ["Ист-Лондон", 27.91, -33.02, "ZAF", 0, 2],
  ["Кимберли", 24.76, -28.74, "ZAF", 0, 2],
  ["Уолфиш-Бей", 14.5, -22.96, "NAM", 0, 2],
  ["Франсистаун", 27.5, -21.17, "BWA", 0, 2],
  ["Диего-Суарес", 49.29, -12.28, "MDG", 0, 2],
  ["Таматаве", 49.4, -18.15, "MDG", 0, 2],
  ["Тулеар", 43.67, -23.35, "MDG", 0, 2],
  ["Мажунга", 46.32, -15.72, "MDG", 0, 2]
];
/* события эпохи (общий вид Африки); дата — на июнь 1961 */
/* События эпохи с датами: [id, название, долгота, широта, страна, тип, с, по, текст].
   Тип: war — боевые действия, crisis — кризис, coup — переворот/распад, diplomacy — дипломатия,
   milestone — веха, nuclear — ядерные испытания. Показываются только в своём интервале дат. */
const AFRICA_EVENTS_1961 = [
  ['ev_congo', 'Конго: распад', 21.5, -3.0, 'COD', 'war', '1960-07-11', '1963-01-21', 'Катанга отделилась в июле 1960 года; в стране войска ООН; соперничающее правительство в Стэнливиле.', 'congo'],
  ['ev_algeria', 'Алжир: война', 3.0, 34.3, 'DZA', 'war', '1954-11-01', '1962-03-18', 'Война за независимость; переговоры в Эвиане начались 20 мая 1961 года.', 'algeria'],
  ['ev_algeria_cf', 'Алжир: перемирие', 3.0, 34.3, 'DZA', 'crisis', '1962-03-19', '1962-07-04', 'Эвианские соглашения: перемирие с 19 марта 1962 года. ОАС ведёт террор в Алжире и Оране.', 'algeria'],
  ['ev_algeria_ind', 'Алжир: независимость', 3.0, 34.3, 'DZA', 'milestone', '1962-07-05', '1962-12-31', 'Независимость провозглашена 5 июля 1962 года.'],
  ['ev_angola', 'Ангола: восстание', 15.2, -7.2, 'AGO', 'war', '1961-02-04', '1965-12-31', 'С марта 1961 года — восстание на севере колонии; португальское контрнаступление с мая.', 'angola'],
  ['ev_cameroon', 'Камерун: подполье UPC', 10.3, 5.4, 'CMR', 'crisis', '1960-01-01', '1965-12-31', 'Вооружённое подполье на западе страны.', 'cameroon'],
  ['ev_rwanda', 'Руанда-Урунди: переворот', 29.9, -2.0, 'RWA', 'coup', '1961-01-28', '1962-06-30', 'Переворот в Гитараме (январь 1961); выборы под наблюдением ООН — в сентябре 1961 года.'],
  ['ev_rwanda_ind', 'Руанда и Бурунди: независимость', 29.9, -2.0, 'RWA', 'milestone', '1962-07-01', '1962-12-31', 'Подопечная территория разделена на два независимых государства 1 июля 1962 года.'],
  ['ev_zaf', 'ЮАР: республика', 25.0, -29.2, 'ZAF', 'milestone', '1961-05-31', '1961-12-31', 'Провозглашена республика 31 мая 1961 года; страна вышла из Содружества.'],
  ['ev_sle', 'Сьерра-Леоне: независимость', -11.8, 8.6, 'SLE', 'milestone', '1961-04-27', '1961-10-31', 'Независимость с 27 апреля 1961 года.'],
  ['ev_tza', 'Танганьика: путь к независимости', 34.5, -7.0, 'TZA', 'milestone', '1961-05-01', '1961-12-08', 'Внутреннее самоуправление с мая 1961 года; независимость назначена на 9 декабря.'],
  ['ev_tza_ind', 'Танганьика: независимость', 34.5, -7.0, 'TZA', 'milestone', '1961-12-09', '1962-06-30', 'Независимость с 9 декабря 1961 года, Ньерере — премьер-министр.'],
  ['ev_bizerte', 'Бизерта: бои', 9.87, 37.27, 'TUN', 'war', '1961-07-19', '1961-09-30', 'Тунис требует вывода французской базы; 19–22 июля 1961 года — бои у Бизерты, сотни погибших.'],
  ['ev_ndola', 'Ндола: гибель Хаммаршельда', 28.64, -12.97, 'ZWE', 'crisis', '1961-09-18', '1961-11-30', 'Генеральный секретарь ООН погиб в авиакатастрофе по пути на переговоры с Чомбе.'],
  ['ev_scam', 'Южный Камерун: воссоединение', 9.4, 5.6, 'CMR', 'milestone', '1961-10-01', '1962-01-31', 'Британский Южный Камерун вошёл в Федеративную Республику Камерун.'],
  ['ev_monrovia', 'Монровийская конференция', -10.8, 6.3, 'LBR', 'diplomacy', '1961-05-08', '1961-08-31', 'Встреча умеренных государств Африки (8–12 мая 1961 года) — противовес Касабланкской группе.'],
  ['ev_lagos', 'Лагосская конференция', 3.4, 6.45, 'NGA', 'diplomacy', '1962-01-25', '1962-03-15', 'Монровийская группа в Лагосе: проект хартии межафриканской организации.'],
  ['ev_uga', 'Уганда: независимость', 32.6, 0.3, 'UGA', 'milestone', '1962-10-09', '1963-03-31', 'Независимость с 9 октября 1962 года.'],
  ["ev_congo64", "Конго: восстания 1964 года", 24.5, -1.5, "COD", "war", "1964-01-16", "1965-11-24", "Восстание Мулеле в Квилу и «симба» на востоке; Чомбе — премьер, наёмники в армии.", "congo"],
  ["ev_gnb_mlg", "Порт. Гвинея: налёты MLG", -15.3, 12.15, "GNB", "war", "1961-07-18", "1961-10-01", "Отряды MLG атаковали посты на севере колонии с территории Сенегала. Лиссабон обвиняет Дакар.", "gnb"],
  ["ev_gnb_prep", "Порт. Гвинея: ПАИГК готовится", -15.3, 12.0, "GNB", "crisis", "1961-10-02", "1963-01-22", "ПАИГК обучает бойцов в Гвинее; ПИДЕ арестовывает активистов.", "gnb"],
  ["ev_gnb", "Порт. Гвинея: война ПАИГК", -15.3, 12.0, "GNB", "war", "1963-01-23", "1965-12-31", "С 23 января 1963 года — вооружённая борьба ПАИГК; юг и леса Оио под партизанами.", "gnb"],
  ["ev_eri", "Эритрея: восстание ФОЭ", 37.8, 15.9, "ETH", "war", "1961-09-01", "1965-12-31", "Вооружённая борьба Фронта освобождения Эритреи в западных низменностях.", "eritrea"],
  ["ev_eri_ann", "Эритрея аннексирована", 38.9, 15.3, "ETH", "crisis", "1962-11-14", "1963-03-01", "Эфиопия упразднила федерацию и аннексировала Эритрею.", "eritrea"],
  ["ev_ssd_pre", "Юг Судана: волнения", 31.6, 5.5, "SDN", "crisis", "1962-09-01", "1963-09-18", "Арабизация Юга; забастовки, бегство в Уганду и Конго.", "sudan_south"],
  ["ev_ssd", "Юг Судана: Анья-Нья", 31.6, 5.5, "SDN", "war", "1963-09-19", "1965-12-31", "Повстанческое движение Анья-Нья в Экватории.", "sudan_south"],
  ["ev_nfd", "Кения: война шифта", 40.0, 1.5, "KEN", "war", "1963-11-13", "1965-12-31", "Партизанская война сомалийцев Северо-Восточного округа.", "nfd"],
  ["ev_ken", "Кения: независимость", 37.0, -0.5, "KEN", "milestone", "1963-12-12", "1964-03-31", "Независимость с 12 декабря 1963 года; премьер — Джомо Кениата."],
  ["ev_ogaden", "Огаден: восстание", 44.5, 7.0, "ETH", "war", "1963-06-16", "1964-03-30", "Восстание сомалийцев Огадена; в феврале 1964 года — пограничная война Эфиопии и Сомали.", "ogaden"],
  ["ev_sandwar", "Песчаная война", -6.0, 29.6, "DZA", "war", "1963-10-08", "1964-02-20", "Пограничная война Марокко и Алжира; перемирие при посредничестве Модибо Кейты и Хайле Селассие.", "sandwar"],
  ["ev_kabylie", "Кабилия: восстание ФСС", 4.3, 36.6, "DZA", "war", "1963-09-29", "1964-06-16", "Выступление Аит Ахмеда против Бен Беллы.", "kabylie"],
  ["ev_tuareg", "Мали: восстание туарегов", 1.4, 18.9, "MLI", "war", "1963-05-01", "1964-09-01", "Восстание в Адрар-Ифорасе и его подавление армией Мали.", "tuareg"],
  ["ev_frelimo", "Создан ФРЕЛИМО", 39.28, -6.8, "TZA", "diplomacy", "1962-06-25", "1964-09-24", "Фронт освобождения Мозамбика создан в Дар-эс-Саламе; ищет оружие и признание.", "mozambique"],
  ["ev_moz", "Мозамбик: война", 39.2, -12.3, "MOZ", "war", "1964-09-25", "1965-12-31", "ФРЕЛИМО начал вооружённую борьбу на севере колонии.", "mozambique"],
  ["ev_mk", "ЮАР: саботаж «Умконто ве сизве»", 28.0, -26.6, "ZAF", "crisis", "1961-12-16", "1963-07-10", "Кампания саботажа вооружённого крыла АНК.", "southafrica"],
  ["ev_mandela", "ЮАР: арест Манделы", 30.23, -29.48, "ZAF", "crisis", "1962-08-05", "1962-11-30", "Нельсон Мандела арестован у Хоуика.", "southafrica"],
  ["ev_rivonia", "ЮАР: процесс в Ривонии", 28.06, -26.05, "ZAF", "crisis", "1963-07-11", "1964-06-30", "Руководство подполья под судом; грозит смертная казнь.", "southafrica"],
  ["ev_burundi", "Бурунди: убит Рвагасоре", 29.36, -3.38, "RWA", "coup", "1961-10-13", "1962-01-31", "Премьер-министр Луи Рвагасоре убит через две недели после победы на выборах."],
  ["ev_inyenzi", "Руанда: рейды и резня", 30.1, -2.2, "RWA", "war", "1963-12-21", "1964-02-28", "Рейд тутси-эмигрантов из Бурунди; в ответ — массовые убийства тутси в Руанде.", "rwanda"],
  ["ev_togo", "Того: убит Олимпио", 1.22, 6.13, "TGO", "coup", "1963-01-13", "1963-04-30", "Первый переворот в независимой Африке: президент Сильванус Олимпио убит бывшими солдатами французской армии."],
  ["ev_brazza", "Браззавиль: «Три славных дня»", 15.27, -4.27, "COG", "coup", "1963-08-13", "1963-11-30", "Забастовки и демонстрации свергли президента Фюльбера Юлу; Франция не вмешалась."],
  ["ev_dahomey", "Дагомея: переворот", 2.42, 6.37, "BEN", "coup", "1963-10-28", "1964-01-31", "Полковник Кристоф Согло отстранил президента Мага."],
  ["ev_ghana", "Гана: покушение в Кулунгугу", -0.6, 10.98, "GHA", "crisis", "1962-08-01", "1962-10-31", "Бомба брошена в Нкруму; аресты оппозиции."],
  ["ev_nga", "Нигерия: кризис в Западной области", 3.9, 7.4, "NGA", "crisis", "1962-05-29", "1962-12-31", "Раскол партии «Группа действия»; чрезвычайное положение, Аволово под судом."],
  ["ev_oau", "Создание ОАЕ", 38.75, 9.03, "ETH", "diplomacy", "1963-05-22", "1963-08-31", "Конференция в Аддис-Абебе: 32 государства подписали Хартию Организации африканского единства."],
  ["ev_fed", "Распад Федерации Родезии и Ньясаленда", 28.3, -15.4, "ZWE", "milestone", "1963-12-31", "1964-03-31", "Федерация распущена; Ньясаленд и Северная Родезия идут к независимости."],
  ["ev_malawi", "Малави: независимость", 33.8, -13.97, "ZWE", "milestone", "1964-07-06", "1964-10-31", "Бывший Ньясаленд независим с 6 июля 1964 года."],
  ["ev_zambia", "Замбия: независимость", 28.3, -15.4, "ZWE", "milestone", "1964-10-24", "1965-01-31", "Бывшая Северная Родезия независима; президент — Кеннет Каунда."],
  ["ev_zanzibar", "Занзибар: революция", 39.2, -6.16, "TZA", "coup", "1964-01-12", "1964-04-25", "Свергнут султан; массовые убийства арабского населения."],
  ["ev_tanmutiny", "Танганьика: мятеж армии", 39.28, -6.82, "TZA", "crisis", "1964-01-20", "1964-02-28", "Мятеж подавлен британскими коммандос по просьбе Ньерере."],
  ["ev_tz_union", "Союз Танганьики и Занзибара", 35.7, -6.2, "TZA", "milestone", "1964-04-26", "1964-08-31", "Создана Объединённая Республика (Танзания)."],
  ["ev_gabon", "Габон: путч и вмешательство Франции", 9.45, 0.39, "GAB", "coup", "1964-02-17", "1964-04-30", "Военные свергли Леона Мба; через сутки французские десантники вернули его к власти."],
  ["ev_ethsom", "Эфиопия — Сомали: пограничная война", 45.0, 6.0, "SOM", "war", "1964-02-07", "1964-03-30", "Бои вдоль границы; перемирие в Хартуме 30 марта.", "ogaden"],
  ["ev_chad", "Чад: беспорядки в Форт-Лами", 15.05, 12.1, "TCD", "crisis", "1963-09-16", "1963-11-30", "Столкновения после ареста лидеров оппозиции с мусульманского севера."],
  ["ev_niger", "Нигер: рейды «Савабы»", 2.1, 13.5, "NER", "crisis", "1964-10-01", "1964-12-31", "Отряды запрещённой партии «Сабава» атакуют посты с территории соседей."],
  ["ev_mrt_mli", "Договор в Каесе", -11.43, 14.45, "MLI", "diplomacy", "1963-02-16", "1963-05-31", "Мали и Мавритания урегулировали спор о границе."],
  ["ev_sudan_oct", "Судан: Октябрьская революция", 32.53, 15.6, "SDN", "coup", "1964-10-21", "1965-01-31", "Всеобщая забастовка свергла военное правительство Аббуда."],
  ["ev_gambia", "Гамбия: независимость", -15.6, 13.45, "GMB", "milestone", "1965-02-18", "1965-06-30", "Британская Гамбия — независимое государство внутри Сенегала."],
  ["ev_alg_coup", "Алжир: переворот Бумедьена", 3.06, 36.75, "DZA", "coup", "1965-06-19", "1965-09-30", "Хуари Бумедьен отстранил Бен Беллу."],
  ["ev_rhodesia", "Родезия: односторонняя независимость", 31.05, -17.83, "ZWE", "crisis", "1965-11-11", "1965-12-31", "Правительство Яна Смита объявило независимость без согласия Лондона."],
  ["ev_mobutu", "Конго: переворот Мобуту", 15.3, -4.3, "COD", "coup", "1965-11-24", "1965-12-31", "Генерал Мобуту взял власть."]
];
const WORLD_EVENTS_1961 = [
  ['we_berlin', 'Берлин: кризис', 13.40, 52.52, 'DEU', 'crisis', '1961-06-04', '1961-08-12', 'После встречи Кеннеди и Хрущёва в Вене (3–4 июня) — ультиматум о статусе Западного Берлина.'],
  ['we_wall', 'Берлин: стена', 13.40, 52.52, 'DEU', 'crisis', '1961-08-13', '1963-06-30', 'С 13 августа 1961 года ГДР перекрыла границу; в октябре — противостояние танков у КПП «Чарли».'],
  ['we_laos', 'Лаос: гражданская война', 102.6, 17.97, 'LAO', 'war', '1960-12-01', '1962-07-23', 'Война между правительством и Патет Лао; в Женеве идёт конференция по нейтралитету Лаоса.'],
  ['we_svn', 'Южный Вьетнам: партизанская война', 106.7, 10.8, 'VNM', 'war', '1960-12-20', '1965-12-31', 'Национальный фронт освобождения против режима Нго Динь Дьема; растёт число американских советников.'],
  ['we_cuba', 'Куба после залива Свиней', -82.4, 23.1, 'CUB', 'crisis', '1961-04-17', '1962-10-13', 'Высадка эмигрантов в апреле 1961 года провалилась; Кастро объявил революцию социалистической.'],
  ['we_cuba_m', 'Карибский кризис', -82.4, 23.1, 'CUB', 'nuclear', '1962-10-14', '1962-11-20', 'Советские ракеты на Кубе, морская блокада США.'],
  ['we_kuwait', 'Кувейт: угроза Ирака', 47.98, 29.37, 'KWT', 'crisis', '1961-06-25', '1961-10-10', 'Ирак заявил права на Кувейт; британские войска высадились в июле 1961 года.'],
  ['we_dom', 'Доминиканская Республика: убит Трухильо', -69.9, 18.5, 'DOM', 'coup', '1961-05-30', '1961-12-31', 'Диктатор убит 30 мая 1961 года; борьба за власть.'],
  ['we_kurd', 'Ирак: восстание курдов', 44.0, 36.2, 'IRQ', 'war', '1961-09-11', '1964-12-31', 'Восстание под руководством Мустафы Барзани.'],
  ['we_syria', 'Сирия выходит из ОАР', 36.3, 33.5, 'SYR', 'coup', '1961-09-28', '1962-03-31', 'Военный переворот в Дамаске 28 сентября 1961 года разорвал союз с Египтом.'],
  ['we_goa', 'Гоа: операция Индии', 73.9, 15.5, 'IND', 'war', '1961-12-17', '1962-01-31', 'Индийские войска заняли португальские Гоа, Даман и Диу 18–19 декабря 1961 года.'],
  ['we_irian', 'Западный Ириан: спор', 138.0, -4.0, 'IDN', 'crisis', '1961-12-19', '1962-08-15', 'Индонезия требует у Нидерландов Западную Новую Гвинею; высадки десантов в 1962 году.'],
  ['we_ntest', 'СССР: ядерные испытания', 54.5, 73.5, 'RUS', 'nuclear', '1961-09-01', '1961-11-30', 'СССР прекратил мораторий 1 сентября 1961 года; 30 октября — взрыв сверхмощной бомбы на Новой Земле.'],
  ['we_belgrade', 'Белградская конференция', 20.46, 44.8, 'SRB', 'diplomacy', '1961-08-25', '1961-09-10', 'Первая конференция неприсоединившихся стран (1–6 сентября 1961 года).'],
  ["we_china_india", "Китайско-индийская война", 79.5, 34.5, "IND", "war", "1962-10-20", "1962-11-21", "Бои в Аксай-Чине и на северо-восточной границе; Китай объявил одностороннее прекращение огня."],
  ["we_yemen", "Йемен: гражданская война", 44.2, 15.35, "YEM", "war", "1962-09-26", "1965-12-31", "Республиканцы при поддержке Египта против роялистов, которых поддерживает Саудовская Аравия."],
  ["we_iraq63", "Ирак: переворот Баас", 44.37, 33.31, "IRQ", "coup", "1963-02-08", "1963-05-31", "Касем свергнут и убит; к власти пришли баасисты."],
  ["we_syria63", "Сирия: переворот Баас", 36.3, 33.5, "SYR", "coup", "1963-03-08", "1963-06-30", "К власти в Дамаске пришла партия Баас."],
  ["we_diem", "Южный Вьетнам: убит Дьем", 106.7, 10.8, "VNM", "coup", "1963-11-01", "1964-01-31", "Военный переворот; президент Нго Динь Дьем убит."],
  ["we_jfk", "США: убит Кеннеди", -96.8, 32.78, "USA", "crisis", "1963-11-22", "1964-01-31", "Президент Кеннеди убит в Далласе; президентом стал Линдон Джонсон."],
  ["we_ptbt", "Договор о запрете ядерных испытаний", 37.6, 55.75, "RUS", "diplomacy", "1963-08-05", "1963-10-31", "США, СССР и Великобритания запретили испытания в атмосфере, космосе и под водой. Страны приглашены присоединиться."],
  ["we_cyprus", "Кипр: межобщинные столкновения", 33.36, 35.17, "CYP", "war", "1963-12-21", "1964-12-31", "Столкновения греков и турок; с марта 1964 года на острове войска ООН."],
  ["we_konfr", "Индонезия — Малайзия: конфронтация", 114.0, 2.0, "MYS", "war", "1963-01-20", "1965-12-31", "Индонезия ведёт необъявленную войну против создания Малайзии на Борнео."],
  ["we_panama", "Панама: беспорядки в зоне канала", -79.52, 8.98, "PAN", "crisis", "1964-01-09", "1964-04-03", "Столкновения из-за флага в зоне канала; Панама разорвала отношения с США."],
  ["we_brazil", "Бразилия: военный переворот", -47.9, -15.8, "BRA", "coup", "1964-03-31", "1964-07-31", "Военные свергли президента Гуларта."],
  ["we_tonkin", "Тонкинский инцидент", 107.0, 19.7, "VNM", "war", "1964-08-02", "1965-03-01", "Столкновение в Тонкинском заливе; Конгресс США дал президенту полномочия на войну."],
  ["we_rolling", "Вьетнам: бомбардировки Севера", 105.8, 21.0, "VNM", "war", "1965-03-02", "1965-12-31", "Операция «Раскаты грома»; морская пехота США высадилась в Дананге."],
  ["we_khrush", "СССР: смещён Хрущёв", 37.6, 55.75, "RUS", "coup", "1964-10-14", "1964-12-31", "Первым секретарём стал Брежнев, премьером — Косыгин."],
  ["we_china_bomb", "КНР: первое ядерное испытание", 89.5, 41.5, "CHN", "nuclear", "1964-10-16", "1964-12-31", "Взрыв на полигоне Лобнор."],
  ["we_dom65", "Доминиканская Республика: гражданская война", -69.9, 18.5, "DOM", "war", "1965-04-24", "1965-09-03", "Восстание конституционалистов; высадка морской пехоты США."],
  ["we_indopak", "Индо-пакистанская война", 74.8, 34.1, "IND", "war", "1965-08-05", "1965-09-23", "Война за Кашмир; перемирие по резолюции ООН."],
  ["we_indonesia65", "Индонезия: переворот и массовые убийства", 106.8, -6.2, "IDN", "coup", "1965-09-30", "1965-12-31", "Неудачный путч «Движения 30 сентября»; армия Сухарто уничтожает коммунистов."],
  ["we_laos2", "Лаос: бои возобновились", 102.6, 18.5, "LAO", "war", "1963-04-01", "1965-12-31", "Женевские соглашения нарушены; бои Патет Лао и правительства."]
];
const EV_TYPE_TXT = { war: 'боевые действия', crisis: 'кризис', coup: 'переворот', diplomacy: 'дипломатия', milestone: 'веха', nuclear: 'ядерные испытания' };
const DAY_MS = 86400000;
const dateMs = s => Date.parse(s + 'T00:00:00Z');
function eventsAt(list, t) { return list.filter(e => dateMs(e[6]) <= t && t < dateMs(e[7]) + DAY_MS); }
/* тёмный мир: несколько реальных городов, видны только при приближении к своей области */
const WORLD_CITIES_1961 = [
  ['Париж', 2.35, 48.86, 'FRA', 1], ['Лондон', -0.13, 51.51, 'GBR', 1], ['Лиссабон', -9.14, 38.72, 'PRT', 1], ['Мадрид', -3.70, 40.42, 'ESP', 1], ['Брюссель', 4.35, 50.85, 'BEL', 1],
  ['Рим', 12.50, 41.90, 'ITA', 1], ['Белград', 20.46, 44.82, 'SRB', 1], ['Москва', 37.62, 55.75, 'RUS', 1], ['Цхинвали', 43.97, 42.23, 'RUS', 0], ['Анкара', 32.85, 39.93, 'TUR', 1],
  ['Вашингтон', -77.04, 38.90, 'USA', 1], ['Нью-Йорк (ООН)', -74.00, 40.71, 'USA', 0], ['Пекин', 116.40, 39.90, 'CHN', 1], ['Дели', 77.21, 28.61, 'IND', 1], ['Рио-де-Жанейро', -43.20, -22.91, 'BRA', 0]
];

/* ============================================================
   Обстановка в регионах Африки, июнь 1961 (видна при приближении).
   Геометрия зон — группы провинций (data/admin1.json → sit); границы приблизительны.
   kind зоны: gov — власть / метрополия; insurgent — районы повстанцев; secession — отделение;
              rival — соперничающее правительство; trust — подопечная территория; strategic — стратегическая зона.
   ============================================================ */
const REGION_SITUATIONS = [
  {
    id: 'algeria', iso: 'DZA', title: 'Алжир: война за независимость',
    nofront: 'Партизанская война: сплошной линии фронта нет. Районы — зоны действий отрядов АНО по вилайям.',
    phases: [
      ['1961-06-12', 'Переговоры в Эвиане прерваны 13 июня. Французская армия держит города; отряды АНО действуют в горах.'],
      ['1961-09-08', 'ОАС — подпольная организация противников независимости — переходит к террору в городах; покушение на де Голля.'],
      ['1962-03-19', 'Эвианские соглашения: перемирие. ОАС отвечает волной террора в Алжире и Оране.'],
      ['1962-07-05', 'Алжир независим. Начинается массовый отъезд европейцев.']
    ],
    summary: 'Седьмой год войны. Французская армия держит города, побережье и Сахару. Армия национального освобождения (АНО) действует в горных районах по вилайям, её основные силы стоят за линиями Мориса и Шаля в Тунисе и Марокко. В апреле 1961 года провалился путч генералов; 20 мая в Эвиане начались переговоры, главный спорный вопрос — Сахара.',
    sides: { gov: 'французская армия и администрация', insurgent: 'АНО / Фронт национального освобождения', strategic: 'Сахара: французские военные зоны', rival: 'ОАС — ультраправое подполье' },
    zones: [
      ['dz_w1', 'Вилайя I · Орес', 'insurgent', 'Горы Орес — колыбель восстания 1954 года.', { to: '1962-07-05' }],
      ['dz_w2', 'Вилайя II · Северный Константин', 'insurgent', 'Районы действий АНО между Константином и тунисской границей.', { to: '1962-07-05' }],
      ['dz_w3', 'Вилайя III · Кабилия', 'insurgent', 'Горная Кабилия; сильно пострадала от операций плана Шаля 1959–1960.', { to: '1962-07-05' }],
      ['dz_w4', 'Вилайя IV · Алжирский район', 'insurgent', 'Окрестности столицы и Блиды.', { to: '1962-07-05' }],
      ['dz_w5', 'Вилайя V · Оран', 'insurgent', 'Запад страны; командование частично — в Марокко.', { to: '1962-07-05' }],
      ['dz_w6', 'Вилайя VI · Сахарский Атлас', 'insurgent', 'Малочисленные отряды на юге.', { to: '1962-07-05' }],
      ['dz_sahara', 'Сахара', 'strategic', 'Нефть и газ, ядерный полигон Реган. Франция добивается её отделения от Алжира — главный камень преткновения в Эвиане.']
    ],
    lines: [
      ['Линия Мориса', 'barrier', [[8.55, 36.93], [8.40, 36.45], [8.20, 35.90], [8.08, 35.40], [7.98, 34.90], [7.88, 34.35]], 'Электрифицированное заграждение вдоль границы с Тунисом.'],
      ['Линия Шаля', 'barrier', [[-1.98, 35.08], [-1.80, 34.60], [-1.70, 34.00], [-1.75, 33.30], [-1.90, 32.50], [-2.20, 31.60]], 'Заграждение вдоль границы с Марокко.']
    ],
    points: [
      ['Гардимау', 8.44, 36.45, 'insurgent', 'Штаб армии АНО на тунисской стороне.'],
      ['Уджда', -1.91, 34.68, 'insurgent', 'Базы АНО на марокканской стороне.'],
      ['Хасси-Мессауд', 5.95, 31.68, 'strategic', 'Нефтепромыслы Сахары.'],
      ['Реган', -0.17, 26.72, 'strategic', 'Французский ядерный полигон: испытания 1960–1961 годов.'],
      ['Алжир · ОАС', 3.06, 36.75, 'rival', 'Террор ОАС в европейских кварталах столицы.', '1961-09-08', '1962-07-01'],
      ['Оран · ОАС', -0.63, 35.70, 'rival', 'Оран — главный оплот ОАС.', '1962-01-01', '1962-07-01']
    ]
  },
  {
    id: 'congo', iso: 'COD', title: 'Конго: распад после независимости',
    summary: 'Центральное правительство в Леопольдвиле держит запад. В Стэнливиле — соперничающее правительство Гизенги. Катанга Чомбе объявила отделение в июле 1960 года; на юге Касаи — «горное государство» Калонжи. В стране войска ООН. Лумумба убит в январе 1961 года.',
    sides: { gov: 'центральное правительство (Леопольдвиль)', rival: 'правительство Гизенги (Стэнливиль)', secession: 'Государство Катанга (Чомбе, Элизабетвиль)', kasai: '«Горное государство» Южное Касаи (Калонжи, Бакванга)', insurgent: 'повстанцы 1964 года (Квилу, «симба»)' },
    rest: 'gov',
    phases: [
      ['1961-06-12', 'Три центра власти и отделившаяся Катанга. ООН требует вывести из Катанги бельгийских наёмников.'],
      ['1961-08-02', 'Парламент утвердил правительство Адулы; Гизенга вошёл в него вице-премьером, но остаётся в Стэнливиле.'],
      ['1961-09-13', 'Операция ООН «Морторн» в Элизабетвиле: бои с жандармерией Катанги; 18 сентября погиб Хаммаршельд; 20 сентября — перемирие.'],
      ['1961-12-05', 'Операция ООН «Унокат»: бои за Элизабетвиль. 21 декабря Чомбе подписал Китонское заявление, но отделение не отменил.'],
      ['1962-01-14', 'Части центрального правительства и ООН заняли Стэнливиль; Гизенга арестован. Соперничающего правительства больше нет.'],
      ['1962-10-01', 'Армия центрального правительства заняла Бакангу: «горное государство» Южное Касаи прекратило существование.'],
      ['1962-12-28', 'Операция ООН «Большой шлем»: заняты Элизабетвиль, затем Жадовиль.'],
      ['1963-01-21', 'Войска ООН вошли в Колвези. Отделение Катанги закончилось.'],
      ['1964-01-16', 'Восстание Пьера Мулеле в провинции Квилу.'],
      ['1964-05-15', 'Восстание «симба» на востоке: взята Увира, 19 июня — Альбервиль.'],
      ['1964-07-10', 'Чомбе вернулся из изгнания и стал премьером; в армию набирают наёмников.'],
      ['1964-08-04', 'Симба взяли Стэнливиль и провозгласили Народную Республику Конго.'],
      ['1964-11-24', 'Операция «Красный дракон»: бельгийские парашютисты и наёмники взяли Стэнливиль.'],
      ['1965-03-01', 'Симба отходят на северо-восток и к озеру Танганьика.'],
      ['1965-11-24', 'Переворот Мобуту: Касавубу и Чомбе отстранены.']
    ],
    zones: [],
    /* фронты: область, которую держит сторона; линия фронта — её граница внутри страны или провинции */
    fronts: [
      { id: 'kat', name: 'Государство Катанга', kind: 'secession', clip: 'cd_kat', note: 'Жандармерия Чомбе и наёмники; север провинции (балуба: Альбервиль, Кабало, Маноно, Пвето) воюет против Элизабетвиля, там стоят войска ООН и центрального правительства; база Камина — у ООН.',
        keys: [
          ['1961-06-12', [[21.0, -8.6], [23.5, -8.5], [25.0, -8.15], [26.2, -8.6], [27.4, -8.9], [28.75, -9.25], [31.5, -9.25], [31.5, -14.5], [21.0, -14.5]]],
          ['1961-11-20', [[21.0, -8.6], [23.5, -8.5], [25.0, -8.15], [26.2, -8.6], [27.4, -8.9], [28.75, -9.25], [31.5, -9.25], [31.5, -14.5], [21.0, -14.5]]],
          ['1962-01-20', [[21.0, -8.8], [23.5, -8.7], [25.0, -8.35], [26.2, -8.9], [27.4, -9.2], [28.75, -9.45], [31.5, -9.45], [31.5, -14.5], [21.0, -14.5]]],
          ['1962-12-27', [[21.0, -8.8], [23.5, -8.7], [25.0, -8.35], [26.2, -8.9], [27.4, -9.2], [28.75, -9.45], [31.5, -9.45], [31.5, -14.5], [21.0, -14.5]]],
          ['1962-12-31', [[21.0, -9.0], [23.5, -9.0], [25.0, -9.2], [26.2, -9.6], [27.0, -10.8], [27.3, -11.2], [27.2, -12.4], [27.0, -14.5], [21.0, -14.5]]],
          ['1963-01-04', [[21.0, -9.4], [23.0, -9.6], [24.5, -9.8], [25.6, -10.2], [26.0, -10.6], [26.0, -11.4], [25.8, -12.6], [25.8, -14.5], [21.0, -14.5]]],
          ['1963-01-21', [[25.47, -10.72], [25.47, -10.72], [25.47, -10.72], [25.47, -10.72], [25.47, -10.72], [25.47, -10.72], [25.47, -10.72], [25.47, -10.72], [25.47, -10.72]]]
        ] },
      { id: 'skas', name: 'Южное Касаи', kind: 'kasai', clip: 'COD', note: '«Горное государство» Калонжи с центром в Бакванге; алмазные рудники.',
        keys: [
          ['1961-06-12', [[23.15, -5.9], [23.8, -5.7], [23.85, -5.3], [24.35, -5.4], [24.7, -5.9], [24.75, -6.5], [24.4, -6.88], [24.05, -7.1], [23.82, -7.55], [23.35, -7.45], [23.32, -7.0], [23.08, -6.65], [23.2, -6.2]]],
          ['1962-09-20', [[23.2, -5.95], [23.8, -5.75], [23.88, -5.4], [24.3, -5.48], [24.6, -5.95], [24.65, -6.5], [24.35, -6.88], [24.02, -7.1], [23.78, -7.45], [23.4, -7.38], [23.36, -7.0], [23.12, -6.65], [23.25, -6.2]]],
          ['1962-10-01', [[23.6, -6.13], [23.6, -6.13], [23.6, -6.13], [23.6, -6.13], [23.6, -6.13], [23.6, -6.13], [23.6, -6.13], [23.6, -6.13], [23.6, -6.13], [23.6, -6.13], [23.6, -6.13], [23.6, -6.13], [23.6, -6.13]]]
        ] },
      { id: 'giz', name: 'Правительство Гизенги', kind: 'rival', clip: 'COD', note: 'Восточная провинция и Киву под властью сторонников Лумумбы; столица — Стэнливиль.',
        keys: [
          ['1961-06-12', [[23.0, 5.8], [23.2, 2.5], [24.0, 0.3], [24.3, -1.5], [25.0, -3.2], [26.2, -4.9], [28.5, -5.4], [31.8, -5.4], [31.8, 5.8]]],
          ['1961-08-02', [[23.0, 5.8], [23.2, 2.5], [24.0, 0.3], [24.3, -1.5], [25.0, -3.2], [26.2, -4.9], [28.5, -5.4], [31.8, -5.4], [31.8, 5.8]]],
          ['1961-11-15', [[23.2, 5.8], [23.4, 2.5], [24.0, 0.3], [24.6, -0.8], [25.8, -1.0], [27.5, -0.6], [29.5, 0.3], [31.8, 0.5], [31.8, 5.8]]],
          ['1962-01-14', [[25.19, 0.52], [25.19, 0.52], [25.19, 0.52], [25.19, 0.52], [25.19, 0.52], [25.19, 0.52], [25.19, 0.52], [25.19, 0.52], [25.19, 0.52]]]
        ] }
      ,{"id": "kwilu", "name": "Квилу · Мулеле", "kind": "insurgent", "clip": "COD", "nofront": true, "from": "1964-01-16", "note": "Крестьянское восстание под руководством Пьера Мулеле; партизаны в лесах Квилу.", "keys": [["1964-01-16", [[19.2, -4.9], [19.2, -4.9], [19.2, -4.9], [19.2, -4.9], [19.2, -4.9], [19.2, -4.9], [19.2, -4.9]]], ["1964-03-01", [[18.4, -4.3], [19.6, -4.0], [20.6, -4.6], [20.5, -5.6], [19.5, -6.1], [18.6, -5.6], [18.2, -4.9]]], ["1964-08-01", [[18.7, -4.6], [19.5, -4.5], [20.1, -4.9], [20.0, -5.5], [19.4, -5.7], [18.9, -5.4], [18.6, -5.0]]], ["1965-06-01", [[19.2, -5.1], [19.2, -5.1], [19.2, -5.1], [19.2, -5.1], [19.2, -5.1], [19.2, -5.1], [19.2, -5.1]]]]},
      {"id": "simba", "name": "Симба", "kind": "insurgent", "clip": "COD", "from": "1964-05-15", "note": "Повстанческая армия «симба» (Сумьяло, Гбенье); с августа 1964 года — Народная Республика Конго в Стэнливиле.", "keys": [["1964-05-15", [[29.1, -3.4], [29.1, -3.4], [29.1, -3.4], [29.1, -3.4], [29.1, -3.4], [29.1, -3.4], [29.1, -3.4], [29.1, -3.4], [29.1, -3.4]]], ["1964-06-20", [[28.6, -2.8], [29.3, -2.8], [29.6, -4.0], [29.8, -6.2], [29.4, -6.8], [28.6, -6.2], [28.0, -5.0], [28.1, -3.8], [28.3, -3.2]]], ["1964-08-05", [[22.5, 3.0], [25.5, 4.8], [29.0, 3.5], [29.6, -1.0], [29.9, -6.3], [29.0, -7.2], [26.5, -6.0], [24.5, -3.0], [23.0, 0.0]]], ["1964-09-15", [[20.5, 2.8], [24.5, 5.2], [30.5, 4.2], [31.5, 0.0], [30.5, -6.4], [28.8, -7.5], [26.0, -6.2], [24.0, -3.0], [21.5, 0.0]]], ["1964-11-23", [[20.5, 2.8], [24.5, 5.2], [30.5, 4.2], [31.5, 0.0], [30.5, -6.4], [28.8, -7.5], [26.0, -6.2], [24.0, -3.0], [21.5, 0.0]]], ["1965-01-15", [[24.8, 3.0], [27.0, 4.6], [30.6, 4.2], [30.8, 1.5], [29.6, -1.5], [28.8, -3.2], [27.5, -2.8], [26.0, -1.2], [25.3, 1.0]]], ["1965-07-01", [[28.5, -3.6], [29.2, -3.4], [29.5, -4.0], [29.4, -4.8], [29.0, -5.0], [28.6, -4.7], [28.4, -4.3], [28.4, -4.0], [28.45, -3.8]]]]}
    ],
    lines: [],
    points: [
      ['Стэнливиль', 25.19, 0.52, 'rival', 'Резиденция правительства Гизенги.', '1960-12-01', '1962-01-14'],
      ['Элизабетвиль', 27.48, -11.66, 'secession', 'Столица отделившейся Катанги.', '1960-07-11', '1962-12-28'],
      ['Бакванга', 23.60, -6.13, 'kasai', 'Центр Южного Касаи.', '1960-08-08', '1962-10-01'],
      ['Камина', 25.00, -8.73, 'gov', 'Военная база; под контролем ООН.'],
      ['Альбервиль', 29.19, -5.95, 'gov', 'Север Катанги: войска ООН и центрального правительства.'],
      ['Колвези', 25.47, -10.72, 'secession', 'Последний оплот Катанги: рудники и плотины.', '1962-12-28', '1963-01-21'],
      ['Стэнливиль · симба', 25.19, 0.52, 'insurgent', 'Столица Народной Республики Конго; заложники-европейцы.', '1964-08-04', '1964-11-24']
    ]
  },
  {
    id: 'angola', iso: 'AGO', title: 'Ангола: восстание на севере',
    summary: '4 февраля 1961 года — нападение на тюрьмы Луанды; с 15 марта на севере колонии восстание. С мая португальские войска ведут контрнаступление.',
    sides: { gov: 'португальская администрация и армия', insurgent: 'повстанцы севера (УПА)' },
    rest: 'gov',
    phases: [
      ['1961-06-12', 'Повстанцы держат сельские районы севера; португальцы удерживают города и дороги, подтягивают подкрепления из метрополии.'],
      ['1961-08-09', 'Португальские войска заняли Намбуангонгу — главный опорный пункт повстанцев.'],
      ['1961-10-07', 'Португалия объявила крупные операции завершёнными. Повстанцы ушли в леса Дембуш и к границе с Конго.']
    ],
    zones: [],
    fronts: [
      { id: 'ins', name: 'Районы восстания', kind: 'insurgent', clip: 'AGO', note: 'Сельские районы Уиже, Кванза-Норте и Дембуш; побережье, Луанда и гарнизоны на севере (Кармона, Сан-Салвадор, Негаже) остаются у португальцев; границы приблизительны.',
        keys: [
          ['1961-06-12', [[14.3, -5.0], [14.3, -6.8], [14.05, -7.6], [13.95, -7.95], [14.5, -8.35], [16.2, -8.6], [16.9, -7.6], [17.2, -6.2], [17.2, -5.0]]],
          ['1961-08-09', [[14.2, -5.0], [14.2, -7.1], [14.35, -7.85], [14.7, -8.3], [15.3, -8.4], [16.0, -8.0], [16.5, -7.3], [16.8, -6.2], [16.8, -5.0]]],
          ['1961-10-07', [[14.2, -5.0], [14.3, -6.3], [14.5, -6.9], [14.9, -7.2], [15.5, -7.1], [16.0, -6.8], [16.3, -6.4], [16.4, -5.8], [16.4, -5.0]]]
        ] },
      { id: 'dembos', name: 'Леса Дембуш', kind: 'insurgent', clip: 'AGO', from: '1961-08-01', note: 'Очаг повстанцев в лесах после потери Намбуангонги.',
        keys: [
          ['1961-08-01', [[14.30, -8.40], [14.30, -8.40], [14.30, -8.40], [14.30, -8.40], [14.30, -8.40], [14.30, -8.40], [14.30, -8.40], [14.30, -8.40]]],
          ['1961-09-10', [[14.05, -8.25], [14.30, -8.08], [14.58, -8.18], [14.68, -8.45], [14.55, -8.70], [14.30, -8.78], [14.05, -8.66], [13.95, -8.45]]]
        ] }
    ],
    lines: [],
    points: [
      ['Кармона', 15.06, -7.61, 'gov', 'Португальский гарнизон; центр боёв на севере.'],
      ['Намбуангонга', 14.22, -8.02, 'insurgent', 'Опорный пункт повстанцев.', '1961-03-15', '1961-08-09'],
      ['Сан-Салвадор', 14.25, -6.27, 'gov', 'Португальский пост у границы с Конго.']
    ]
  },
  {
    id: 'cameroon', iso: 'CMR', title: 'Камерун: подполье и воссоединение',
    nofront: 'Подпольная война: сплошной линии фронта нет.',
    phases: [
      ['1961-06-12', 'Подполье UPC действует в районах Бамилеке и Мунго; правительство Ахиджо опирается на французских советников.'],
      ['1961-10-01', 'Южный Камерун вошёл в Федеративную Республику Камерун.']
    ],
    summary: 'Независим с 1960 года. На западе действует вооружённое подполье UPC. По плебисциту февраля 1961 года британский Южный Камерун присоединится к Камеруну 1 октября 1961 года; Северный Камерун с 1 июня 1961 года — в составе Нигерии.',
    sides: { gov: 'правительство Камеруна', insurgent: 'подполье UPC', trust: 'британская подопечная территория' },
    zones: [
      ['cm_upc', 'Запад · подполье UPC', 'insurgent', 'Бамилеке и Мунго; границы приблизительны.'],
      ['cm_south', 'Южный Камерун (брит.)', 'trust', 'Присоединится к Камеруну 1 октября 1961 года.', { to: '1961-09-30' }]
    ],
    lines: [],
    points: [['Буэа', 9.24, 4.16, 'trust', 'Административный центр Южного Камеруна.', '1954-01-01', '1961-09-30']]
  },
  {"id": "gnb", "iso": "GNB", "title": "Португальская Гвинея: ПАИГК", "from": "1961-06-12", "summary": "Португальская колония по соседству с Казамансом. ПАИГК Амилкара Кабрала готовит вооружённую борьбу из Конакри; в июле 1961 года отряды MLG с территории Сенегала совершили налёты на севере колонии. 23 января 1963 года ПАИГК атаковал казармы в Тите — началась война.", "nofront": "Партизанская война: районы ПАИГК растут с 1963 года, сплошного фронта нет.", "sides": {"gov": "португальская армия и администрация", "insurgent": "ПАИГК"}, "rest": "gov", "phases": [["1961-06-12", "Подготовка: ПАИГК обучает бойцов в Гвинее; ПИДЕ арестовывает активистов в Бисау."], ["1961-07-18", "Налёты MLG у Сан-Домингуша и Варелы — с территории Сенегала. Лиссабон обвиняет Дакар."], ["1963-01-23", "Нападение на Тите: начало вооружённой борьбы на юге."], ["1963-07-01", "ПАИГК держит часть юга (Томбали, Кинара) и открывает северный фронт в лесах Оио."], ["1964-01-15", "Битва за остров Комо: за два с половиной месяца португальцы не смогли выбить ПАИГК."], ["1964-02-13", "Съезд ПАИГК в Кассаке: партизаны превращаются в регулярные отряды."]], "zones": [], "lines": [], "fronts": [{"id": "south", "name": "Юг · районы ПАИГК", "kind": "insurgent", "clip": "GNB", "nofront": true, "from": "1963-01-23", "note": "Леса и мангры Томбали и Кинары.", "keys": [["1963-01-23", [[-15.4, 11.7], [-15.4, 11.7], [-15.4, 11.7], [-15.4, 11.7], [-15.4, 11.7], [-15.4, 11.7], [-15.4, 11.7], [-15.4, 11.7]]], ["1963-07-01", [[-15.8, 11.65], [-15.4, 11.72], [-15.1, 11.62], [-14.85, 11.4], [-14.75, 11.1], [-14.75, 10.7], [-15.8, 10.7], [-15.8, 11.2]]], ["1964-06-01", [[-16.0, 11.75], [-15.45, 11.85], [-15.1, 11.8], [-14.75, 11.6], [-14.6, 11.2], [-14.6, 10.7], [-16.0, 10.7], [-16.0, 11.2]]]]}, {"id": "oio", "name": "Оио · районы ПАИГК", "kind": "insurgent", "clip": "GNB", "nofront": true, "from": "1963-06-01", "note": "Лесной массив Морес — северная база ПАИГК, недалеко от границы с Сенегалом.", "keys": [["1963-06-01", [[-15.15, 12.28], [-15.15, 12.28], [-15.15, 12.28], [-15.15, 12.28], [-15.15, 12.28], [-15.15, 12.28], [-15.15, 12.28], [-15.15, 12.28]]], ["1964-03-01", [[-15.45, 12.45], [-15.1, 12.5], [-14.85, 12.4], [-14.85, 12.15], [-15.05, 12.05], [-15.35, 12.08], [-15.5, 12.2], [-15.52, 12.35]]]]}], "points": [["Бисау", -15.6, 11.86, "gov", "Столица колонии; штаб португальских войск."], ["Тите", -15.4, 11.78, "insurgent", "Здесь 23 января 1963 года началась вооружённая борьба.", "1963-01-23"], ["Сан-Домингуш", -16.2, 12.4, "insurgent", "Налёты MLG с территории Сенегала.", "1961-07-18", "1961-10-01"], ["Остров Комо", -15.25, 11.18, "insurgent", "Опорный пункт ПАИГК; бои января–марта 1964 года.", "1964-01-15"]]},
  {"id": "eritrea", "iso": "ETH", "title": "Эритрея: вооружённая борьба", "from": "1961-09-01", "summary": "Эритрея — автономная единица в федерации с Эфиопией с 1952 года; император урезает её автономию. 1 сентября 1961 года Хамид Идрис Аватэ открыл вооружённую борьбу Фронта освобождения Эритреи (ФОЭ) в западных низменностях. 14 ноября 1962 года Эфиопия упразднила федерацию и аннексировала Эритрею.", "nofront": "Партизанская война в низменностях: сплошного фронта нет.", "sides": {"gov": "эфиопская армия и полиция", "insurgent": "Фронт освобождения Эритреи"}, "rest": "gov", "phases": [["1961-09-01", "Первый бой у горы Адал: небольшой отряд ФОЭ в западных низменностях."], ["1962-11-14", "Эритрейская ассамблея распущена; Эфиопия аннексировала Эритрею."], ["1963-06-01", "ФОЭ растёт; базы снабжения — в Судане, оружие идёт через Кассалу."]], "zones": [], "lines": [], "fronts": [{"id": "barka", "name": "Низменности · ФОЭ", "kind": "insurgent", "clip": "ETH", "nofront": true, "from": "1961-09-01", "note": "Барка и Сахель — районы действий ФОЭ.", "keys": [["1961-09-01", [[37.3, 15.5], [37.3, 15.5], [37.3, 15.5], [37.3, 15.5], [37.3, 15.5], [37.3, 15.5], [37.3, 15.5], [37.3, 15.5]]], ["1962-06-01", [[36.45, 15.2], [36.9, 15.0], [37.5, 15.25], [37.8, 15.8], [37.6, 16.5], [37.0, 16.9], [36.4, 16.6], [36.4, 15.8]]], ["1964-06-01", [[36.4, 14.9], [37.1, 14.8], [37.9, 15.2], [38.3, 15.9], [38.2, 16.8], [37.4, 17.4], [36.4, 17.2], [36.3, 15.9]]]]}], "points": [["Асмэра", 38.93, 15.33, "gov", "Столица Эритреи."], ["Гора Адал", 37.25, 15.62, "insurgent", "Первый бой ФОЭ 1 сентября 1961 года.", "1961-09-01"], ["Агордат", 37.88, 15.55, "gov", "Эфиопский гарнизон в низменностях."]]},
  {"id": "ogaden", "iso": "ETH", "title": "Огаден: восстание и война с Сомали", "from": "1963-06-16", "to": "1964-12-31", "summary": "Сомалийцы Огадена восстали против эфиопской власти летом 1963 года при поддержке Могадишо. В феврале 1964 года — пограничная война Эфиопии и Сомали; 30 марта в Хартуме подписано перемирие.", "nofront": "Партизанская война и пограничные бои: сплошного фронта нет.", "sides": {"gov": "эфиопская армия", "insurgent": "повстанцы Огадена"}, "rest": "gov", "phases": [["1963-06-16", "Восстание в Огадене."], ["1964-02-07", "Бои на границе Эфиопии и Сомали; эфиопская авиация бьёт по сомалийским городам."], ["1964-03-30", "Перемирие в Хартуме при посредничестве Судана."]], "zones": [], "lines": [], "fronts": [{"id": "og", "name": "Огаден · повстанцы", "kind": "insurgent", "clip": "ETH", "nofront": true, "from": "1963-06-16", "note": "Районы восстания; границы приблизительны.", "keys": [["1963-06-16", [[44.0, 7.0], [44.0, 7.0], [44.0, 7.0], [44.0, 7.0], [44.0, 7.0], [44.0, 7.0], [44.0, 7.0], [44.0, 7.0]]], ["1963-12-01", [[42.6, 8.0], [44.6, 8.6], [46.8, 8.2], [47.6, 7.9], [46.0, 5.6], [44.4, 4.9], [43.0, 5.5], [42.3, 6.6]]], ["1964-03-30", [[42.6, 8.0], [44.6, 8.6], [46.8, 8.2], [47.6, 7.9], [46.0, 5.6], [44.4, 4.9], [43.0, 5.5], [42.3, 6.6]]], ["1964-08-01", [[43.2, 7.6], [44.8, 8.1], [46.6, 7.9], [47.6, 7.9], [46.0, 6.0], [44.5, 5.6], [43.4, 6.0], [43.0, 6.8]]]]}], "points": [["Джиджига", 42.8, 9.35, "gov", "Главный эфиопский гарнизон у границы."], ["Годе", 43.55, 5.95, "gov", "Эфиопский гарнизон."]]},
  {"id": "sudan_south", "iso": "SDN", "title": "Юг Судана: Анья-Нья", "from": "1962-09-01", "summary": "Военное правительство Аббуда проводит арабизацию и исламизацию Юга; закрыты христианские миссии. С сентября 1963 года действует повстанческое движение Анья-Нья.", "nofront": "Партизанская война в Экватории: сплошного фронта нет.", "sides": {"gov": "суданская армия", "insurgent": "Анья-Нья"}, "rest": "gov", "phases": [["1962-09-01", "Южные политики в изгнании создают Суданский африканский национальный союз; на Юге — волнения и забастовки школьников."], ["1963-09-19", "Первые операции Анья-Нья в Экватории."], ["1964-02-27", "Изгнание иностранных миссионеров с Юга."], ["1964-10-21", "Октябрьская революция в Хартуме: военное правительство Аббуда пало."]], "zones": [], "lines": [], "fronts": [{"id": "anya", "name": "Экватория · Анья-Нья", "kind": "insurgent", "clip": "SDN", "nofront": true, "from": "1963-09-19", "note": "Леса и холмы Экватории у границ с Угандой и Конго.", "keys": [["1963-09-19", [[32.0, 4.4], [32.0, 4.4], [32.0, 4.4], [32.0, 4.4], [32.0, 4.4], [32.0, 4.4], [32.0, 4.4], [32.0, 4.4]]], ["1964-06-01", [[29.5, 4.2], [30.8, 4.9], [32.2, 5.0], [33.5, 4.6], [34.0, 3.4], [33.0, 3.3], [31.0, 3.3], [29.4, 3.5]]], ["1965-06-01", [[28.2, 4.8], [30.5, 6.2], [32.3, 6.0], [33.8, 5.2], [34.2, 3.4], [33.0, 3.2], [30.0, 3.2], [27.8, 4.2]]]]}], "points": [["Джуба", 31.58, 4.85, "gov", "Главный город Экватории; гарнизон."], ["Торит", 32.57, 4.41, "insurgent", "Район действий Анья-Нья.", "1963-09-19"]]},
  {"id": "nfd", "iso": "KEN", "title": "Кения: война шифта", "from": "1963-11-13", "summary": "Северо-Восточный округ населён сомалийцами; на опросе 1962 года большинство высказалось за присоединение к Сомали. Перед независимостью Кении (12 декабря 1963 года) началась партизанская война «шифта» при поддержке Могадишо.", "nofront": "Партизанская война: сплошного фронта нет.", "sides": {"gov": "армия и полиция Кении", "insurgent": "сомалийские повстанцы (шифта)"}, "rest": "gov", "phases": [["1963-11-13", "Нападения на полицейские посты в Северо-Восточном округе."], ["1963-12-25", "Чрезвычайное положение в округе; Кения обвиняет Сомали."]], "zones": [], "lines": [], "fronts": [{"id": "nfd", "name": "Северо-Восточный округ", "kind": "insurgent", "clip": "KEN", "nofront": true, "from": "1963-11-13", "note": "Районы действий шифта.", "keys": [["1963-11-13", [[40.0, 1.8], [40.0, 1.8], [40.0, 1.8], [40.0, 1.8], [40.0, 1.8], [40.0, 1.8], [40.0, 1.8], [40.0, 1.8]]], ["1964-06-01", [[38.7, 3.9], [39.2, 2.4], [38.9, 0.6], [39.6, -0.9], [41.3, -1.8], [42.5, -1.8], [42.5, 4.4], [38.6, 4.4]]]]}], "points": [["Гарисса", 39.65, -0.45, "gov", "Центр округа; гарнизон."], ["Ваджир", 40.06, 1.75, "gov", "Полицейский пост."]]},
  {"id": "sandwar", "iso": "DZA", "title": "Песчаная война: Марокко — Алжир", "from": "1963-09-25", "to": "1964-04-01", "summary": "Марокко претендует на районы Тиндуфа и Бешара. 8 октября 1963 года начались бои; марокканские войска заняли Хасси-Бейду и Тинжуб. 30 октября в Бамако при посредничестве Хайле Селассие и Модибо Кейты подписано соглашение о перемирии; 20 февраля 1964 года — о демилитаризованной зоне.", "sides": {"gov": "армия Алжира", "foreign": "марокканские войска"}, "rest": "gov", "phases": [["1963-09-25", "Пограничные инциденты у Тиндуфа и Фигига."], ["1963-10-08", "Начало боёв: марокканские войска продвигаются к Хасси-Бейде и Тинжубу."], ["1963-11-02", "Перемирие по Бамакскому соглашению."], ["1964-02-20", "Соглашение о демилитаризованной зоне; войска отведены."]], "zones": [], "lines": [], "fronts": [{"id": "mar", "name": "Занято Марокко", "kind": "foreign", "clip": "DZA", "from": "1963-10-08", "note": "Районы Хасси-Бейды и Тинжуба.", "keys": [["1963-10-08", [[-7.6, 29.2], [-7.6, 29.2], [-7.6, 29.2], [-7.6, 29.2], [-7.6, 29.2]]], ["1963-10-20", [[-8.5, 28.1], [-7.2, 28.2], [-6.3, 28.7], [-6.2, 30.0], [-8.5, 30.0]]], ["1964-02-01", [[-8.5, 28.1], [-7.2, 28.2], [-6.3, 28.7], [-6.2, 30.0], [-8.5, 30.0]]], ["1964-02-25", [[-8.6, 29.2], [-8.6, 29.2], [-8.6, 29.2], [-8.6, 29.2], [-8.6, 29.2]]]]}], "points": [["Хасси-Бейда", -6.95, 29.25, "foreign", "Занята марокканскими войсками в октябре 1963 года.", "1963-10-14", "1964-02-20"], ["Тиндуф", -8.15, 27.67, "gov", "Алжирский гарнизон."]]},
  {"id": "kabylie", "iso": "DZA", "title": "Алжир: восстание в Кабилии", "from": "1963-09-29", "to": "1964-06-16", "summary": "Хосин Аит Ахмед и Фронт социалистических сил (ФСС) подняли вооружённое выступление в Кабилии против Бен Беллы. В октябре 1963 года часть повстанцев ушла воевать против Марокко; летом 1964 года — переговоры и арест Аит Ахмеда.", "nofront": "Выступление в горах: сплошного фронта нет.", "sides": {"gov": "правительство Бен Беллы", "insurgent": "ФСС (Аит Ахмед)"}, "rest": "gov", "phases": [["1963-09-29", "ФСС объявил вооружённое сопротивление в Кабилии."], ["1964-06-16", "Переговоры; ФСС сворачивает выступление."]], "zones": [["dz_w3", "Кабилия · ФСС", "insurgent", "Районы ФСС; границы приблизительны."]], "lines": [], "fronts": [], "points": [["Тизи-Узу", 4.05, 36.71, "gov", "Гарнизон армии."]]},
  {"id": "tuareg", "iso": "MLI", "title": "Мали: восстание туарегов", "from": "1963-05-01", "to": "1964-09-01", "summary": "Туареги Адрар-Ифорас восстали против власти Бамако. Армия Мали жёстко подавила восстание к 1964 году; Алжир выдал вождей.", "nofront": "Рейды в горах и пустыне: сплошного фронта нет.", "sides": {"gov": "армия Мали", "insurgent": "туареги Адрар-Ифорас"}, "rest": "gov", "phases": [["1963-05-01", "Нападения на армейские патрули в Адрар-Ифорасе."], ["1963-10-01", "Армия Мали проводит карательные операции; колодцы отравлены, стада реквизированы."], ["1964-08-01", "Восстание подавлено."]], "zones": [], "lines": [], "fronts": [{"id": "ifo", "name": "Адрар-Ифорас", "kind": "insurgent", "clip": "MLI", "nofront": true, "from": "1963-05-01", "note": "Районы восстания.", "keys": [["1963-05-01", [[1.4, 18.4], [1.4, 18.4], [1.4, 18.4], [1.4, 18.4], [1.4, 18.4], [1.4, 18.4], [1.4, 18.4]]], ["1963-09-01", [[0.2, 19.0], [0.9, 20.5], [2.2, 20.9], [4.3, 20.1], [4.3, 18.6], [3.0, 17.6], [1.3, 17.8]]], ["1964-08-01", [[1.4, 18.6], [1.4, 18.6], [1.4, 18.6], [1.4, 18.6], [1.4, 18.6], [1.4, 18.6], [1.4, 18.6]]]]}], "points": [["Кидаль", 1.41, 18.44, "gov", "Гарнизон армии Мали."]]},
  {"id": "mozambique", "iso": "MOZ", "title": "Мозамбик: ФРЕЛИМО", "from": "1962-06-25", "summary": "В июне 1962 года в Дар-эс-Саламе создан Фронт освобождения Мозамбика (ФРЕЛИМО) во главе с Эдуардо Мондлане. 25 сентября 1964 года — нападение в Кабу-Делгаду: начало войны.", "nofront": "Партизанская война на севере: сплошного фронта нет.", "sides": {"gov": "португальская армия", "insurgent": "ФРЕЛИМО"}, "rest": "gov", "phases": [["1962-06-25", "Создан ФРЕЛИМО; бойцы проходят подготовку в Танганьике и Алжире."], ["1964-09-25", "Нападение на пост в Шаи: начало вооружённой борьбы."], ["1965-03-01", "Бои в Ньясе и Кабу-Делгаду."]], "zones": [], "lines": [], "fronts": [{"id": "north", "name": "Север · районы ФРЕЛИМО", "kind": "insurgent", "clip": "MOZ", "nofront": true, "from": "1964-09-25", "note": "Плато Маконде и Ньяса.", "keys": [["1964-09-25", [[39.9, -12.0], [39.9, -12.0], [39.9, -12.0], [39.9, -12.0], [39.9, -12.0], [39.9, -12.0], [39.9, -12.0], [39.9, -12.0]]], ["1965-06-01", [[37.0, -10.4], [40.6, -10.4], [40.6, -11.4], [39.9, -12.4], [38.7, -13.0], [37.3, -13.3], [35.8, -13.0], [35.6, -11.4]]]]}], "points": [["Лоренсу-Маркиш", 32.57, -25.97, "gov", "Столица колонии."], ["Шаи", 40.1, -12.0, "insurgent", "Первое нападение ФРЕЛИМО.", "1964-09-25"]]},
  {"id": "southafrica", "iso": "ZAF", "title": "ЮАР: апартеид и подполье", "from": "1961-06-12", "summary": "Апартеид. После Шарпевиля (1960) АНК и ПАК запрещены. 16 декабря 1961 года «Умконто ве сизве» начал кампанию саботажа; 5 августа 1962 года арестован Нельсон Мандела; 11 июля 1963 года в Ривонии схвачено руководство подполья.", "nofront": "Подпольная борьба и саботаж: фронта нет.", "sides": {"gov": "правительство Фервурда", "insurgent": "подполье АНК и ПАК"}, "rest": "gov", "phases": [["1961-06-12", "Всеобщая забастовка конца мая подавлена; АНК готовится к вооружённой борьбе."], ["1961-12-16", "Первые взрывы «Умконто ве сизве»."], ["1962-08-05", "Арестован Нельсон Мандела."], ["1962-11-06", "Генассамблея ООН призвала к санкциям против ЮАР."], ["1963-07-11", "Рейд в Ривонии: схвачено руководство подполья."], ["1964-06-12", "Мандела и соратники приговорены к пожизненному заключению."]], "zones": [], "lines": [], "fronts": [], "points": [["Йоханнесбург · саботаж", 28.05, -26.2, "insurgent", "Взрывы на подстанциях и в учреждениях.", "1961-12-16", "1963-07-31"], ["Дурбан · саботаж", 31.02, -29.86, "insurgent", "Акции «Умконто ве сизве».", "1961-12-16", "1963-07-31"], ["Порт-Элизабет · саботаж", 25.6, -33.96, "insurgent", "Акции «Умконто ве сизве».", "1961-12-16", "1963-07-31"], ["Паарл · ПОКО", 18.97, -33.73, "insurgent", "Выступление ПОКО в ноябре 1962 года.", "1962-11-21", "1963-03-31"], ["Ривония", 28.06, -26.05, "gov", "Арест руководства подполья.", "1963-07-11", "1964-06-30"]]},
  {"id": "rwanda", "iso": "RWA", "title": "Руанда-Урунди: революция и рейды", "from": "1961-06-12", "summary": "После переворота в Гитараме (январь 1961) власть у партии хуту Пармехуту; десятки тысяч тутси бежали в соседние страны. 1 июля 1962 года Руанда и Бурунди стали независимыми; эмигранты-тутси («инъензи») совершают рейды через границу.", "nofront": "Пограничные рейды: сплошного фронта нет.", "sides": {"gov": "правительство Кайибанды", "insurgent": "эмигранты-тутси («инъензи»)"}, "rest": "gov", "phases": [["1961-06-12", "Бегство тутси в Уганду, Бурунди, Конго и Танганьику."], ["1961-09-25", "Выборы и референдум под надзором ООН: монархия в Руанде упразднена."], ["1962-07-01", "Независимость Руанды и Бурунди."], ["1963-12-21", "Рейд инъензи из Бурунди на Бугесеру; в ответ — массовые убийства тутси."]], "zones": [], "lines": [], "fronts": [], "points": [["Кигали", 30.06, -1.95, "gov", "Столица Руанды."], ["Бугесера", 30.15, -2.25, "insurgent", "Рейд инъензи и массовые убийства.", "1963-12-21", "1964-02-28"]]}
];

/* короткие векторы внутри секторов: [название, откуда, куда, сторона, с, по] */
/* районы повстанцев без привязки к провинциям: приблизительные контуры по горным массивам и районам действий;
   обрезаются границей страны. Ключ — id зоны из REGION_SITUATIONS (заменяет группу провинций). */
const SIT_ZONE_POLY = {
  dz_w1: [[5.6, 35.6], [6.3, 35.75], [7.2, 35.6], [7.6, 35.2], [7.3, 34.75], [6.4, 34.6], [5.7, 34.85], [5.4, 35.2]],
  dz_w2: [[5.9, 36.85], [6.9, 37.05], [7.9, 36.95], [8.4, 36.6], [7.9, 36.25], [7.0, 36.15], [6.2, 36.2], [5.75, 36.5]],
  dz_w3: [[3.7, 36.9], [4.6, 36.95], [5.4, 36.75], [5.3, 36.35], [4.7, 36.15], [4.0, 36.25], [3.6, 36.5]],
  dz_w4: [[1.2, 36.5], [2.2, 36.65], [3.1, 36.6], [3.4, 36.2], [2.8, 35.85], [1.9, 35.65], [1.1, 35.85], [0.9, 36.2]],
  dz_w5: [[-1.9, 35.15], [-1.1, 35.35], [-0.2, 35.25], [0.6, 35.05], [0.8, 34.6], [0.1, 34.2], [-1.0, 34.1], [-1.8, 34.5]],
  dz_w6: [[1.4, 35.0], [2.6, 35.1], [3.9, 34.8], [4.9, 34.5], [4.6, 34.0], [3.4, 33.7], [2.1, 33.9], [1.2, 34.3]],
  dz_sahara: [[-9.0, 30.2], [-3.0, 31.2], [0.0, 32.2], [3.0, 32.6], [6.0, 33.2], [8.0, 33.6], [10.0, 33.5], [12.0, 30.0], [12.0, 18.0], [-9.0, 18.0]],
  cm_upc: [[9.4, 4.6], [9.9, 5.0], [10.4, 5.7], [10.9, 5.6], [10.9, 5.1], [10.5, 4.8], [10.0, 4.5], [9.6, 4.4]]
};
/* «кто против кого» — короткая подпись над конфликтом; сторона показывается, только пока у неё есть район, фронт или пункт */
const SIT_VS = {
  /* [сторона, имя, имя после «против» (род. падеж)] */
  algeria: [['gov', 'Франция'], ['insurgent', 'ФНО / АНО', 'ФНО / АНО'], ['rival', 'ОАС', 'ОАС']], congo: [['gov', 'Леопольдвиль'], ['rival', 'Гизенга', 'Гизенги'], ['secession', 'Катанга', 'Катанги'], ['kasai', 'Южное Касаи', 'Южного Касаи'], ['insurgent', 'повстанцы', 'повстанцев']],
  angola: [['gov', 'Португалия'], ['insurgent', 'повстанцы УПА', 'повстанцев УПА']], cameroon: [['gov', 'правительство'], ['insurgent', 'подполье UPC', 'подполья UPC']], gnb: [['gov', 'Португалия'], ['insurgent', 'ПАИГК', 'ПАИГК']],
  eritrea: [['gov', 'Эфиопия'], ['insurgent', 'ФОЭ', 'ФОЭ']], ogaden: [['gov', 'Эфиопия'], ['insurgent', 'повстанцы Огадена', 'повстанцев Огадена']], sudan_south: [['gov', 'Хартум'], ['insurgent', 'Анья-Нья', 'Анья-Нья']],
  nfd: [['gov', 'Кения'], ['insurgent', 'шифта', 'шифта']], sandwar: [['gov', 'Алжир'], ['foreign', 'Марокко', 'Марокко']], kabylie: [['gov', 'Бен Белла'], ['insurgent', 'ФСС', 'ФСС']],
  tuareg: [['gov', 'Мали'], ['insurgent', 'туареги', 'туарегов']], mozambique: [['gov', 'Португалия'], ['insurgent', 'ФРЕЛИМО', 'ФРЕЛИМО']], southafrica: [['gov', 'правительство'], ['insurgent', 'АНК / ПАК', 'АНК / ПАК']],
  rwanda: [['gov', 'Кайибанда'], ['insurgent', 'инъензи', 'инъензи']]
};
const REGION_VECTORS = {"rwanda": [["Рейд на Бугесеру", [29.6, -2.9], [30.15, -2.25], "insurgent", "1963-12-21", "1964-01-05"]], "angola": [["Контрнаступление на Намбуангонгу", [14.9, -8.6], [14.3, -8.1], "gov", "1961-07-10", "1961-08-12"], ["Рейды УПА", [14.8, -6.6], [15.1, -7.3], "insurgent", "1961-06-12", "1961-09-30"], ["Рейды с конголезской границы", [15.6, -6.2], [15.4, -6.9], "insurgent", "1961-10-07", "1965-12-31"]], "congo": [["АНК на Бакангу", [22.3, -5.0], [23.3, -5.9], "gov", "1962-09-15", "1962-10-03"], ["ООН на Элизабетвиль", [27.0, -10.5], [27.45, -11.5], "gov", "1962-12-20", "1963-01-05"], ["Удар на Колвези", [26.6, -11.0], [25.7, -10.75], "gov", "1963-01-05", "1963-01-22"], ["Симба на Альбервиль", [29.1, -3.6], [29.15, -5.7], "insurgent", "1964-05-20", "1964-06-25"], ["Симба на Стэнливиль", [25.9, -2.9], [25.3, 0.2], "insurgent", "1964-07-15", "1964-08-06"], ["«Красный дракон»", [24.5, -1.2], [25.1, 0.4], "gov", "1964-11-15", "1964-11-26"]], "gnb": [["Рейды MLG", [-16.15, 12.62], [-16.2, 12.38], "insurgent", "1961-07-18", "1961-09-15"], ["Рейды ПАИГК на юге", [-15.2, 11.3], [-15.5, 11.7], "insurgent", "1963-02-01", "1965-12-31"], ["Северный фронт ПАИГК", [-15.1, 12.35], [-15.4, 12.15], "insurgent", "1963-07-01", "1965-12-31"]], "sandwar": [["Марокканское наступление", [-7.6, 29.9], [-7.0, 29.25], "foreign", "1963-10-08", "1963-11-02"]], "algeria": [["Переходы АНО через линию Мориса", [8.6, 35.4], [7.8, 35.75], "insurgent", "1961-06-12", "1962-03-18"]], "eritrea": [["Рейды ФОЭ", [36.7, 15.5], [37.6, 15.6], "insurgent", "1961-09-01", "1965-12-31"]], "sudan_south": [["Рейды Анья-Нья", [32.6, 3.9], [31.9, 4.6], "insurgent", "1963-09-19", "1965-12-31"]], "nfd": [["Набеги шифта", [41.5, 2.0], [40.4, 1.8], "insurgent", "1963-11-13", "1965-12-31"]], "ogaden": [["Удары повстанцев", [45.2, 6.6], [44.0, 6.2], "insurgent", "1963-06-16", "1964-03-30"]], "tuareg": [["Карательные колонны", [0.5, 17.0], [1.3, 18.2], "gov", "1963-10-01", "1964-08-01"]], "mozambique": [["Переходы с танганьикского берега", [39.6, -10.6], [39.7, -11.5], "insurgent", "1964-09-25", "1965-12-31"]], "kabylie": [["Выступление ФСС", [4.5, 36.45], [4.05, 36.68], "insurgent", "1963-09-29", "1964-06-16"]], "cameroon": []};
/* рейды и удары из списка выше показываются на карте обычными метками событий (в точке, куда пришёлся удар), а не стрелками */
Object.keys(REGION_VECTORS).forEach(rid => {
  const R = REGION_SITUATIONS.find(r => r.id === rid); if (!R) return;
  REGION_VECTORS[rid].forEach((v, i) => AFRICA_EVENTS_1961.push(['vec_' + rid + '_' + i, v[0], v[2][0], v[2][1], R.iso, 'war', v[4], v[5], (R.sides[v[3]] || '') + ' · ' + R.title, rid]));
});

/* ============================================================
   Классификация конфликтов (общая для карты и «Штаба»; пересчитывается на каждую дату и каждый ход):
   occupation — внешняя оккупация: государство держит землю другого без договора или признания → редкая штриховка цветом оккупанта;
   civil_war  — гражданская война, восстание, отделение: сторона считает землю своей → полноценная заливка цветом стороны;
   union      — связанные очаги, объединённые в одну сторону (одна столица, один цвет, одна карточка);
   guerrilla  — подполье без удерживаемой территории → маркер кризиса.
   «Штаб» может уточнить статус через truth_patch: world_truth.conflict_status {"<ситуация>|<сторона>": {class, occupier, treaty}}.
   ============================================================ */
const SIT_OCCUPANTS = { 'sandwar|foreign': { occupier: 'MAR', treaty: null } };
/* Катанга (Чомбе) и Южное Касаи (Калонжи) — два разных отделившихся государства, общего названия у них не было */
const SIT_UNIONS = {};
function conflictClass(R, f, ov) {
  const key = R.id + '|' + f.kind, o = ov && ov[key];
  const occ = (o && o.occupier) || (SIT_OCCUPANTS[key] && SIT_OCCUPANTS[key].occupier) || null;
  const treaty = (o && o.treaty) || (SIT_OCCUPANTS[key] && SIT_OCCUPANTS[key].treaty) || null;
  let cls;
  if (o && o.class) cls = o.class;
  else if (f.nofront) cls = 'guerrilla';
  else if (f.kind === 'gov') cls = 'gov';
  else if ((f.kind === 'foreign' || occ) && !treaty) cls = 'occupation';
  else if (SIT_UNIONS[key]) cls = 'union';
  else cls = 'civil_war';
  return { key, cls, occupier: cls === 'occupation' || cls === 'annexed' ? occ : null, treaty, union: SIT_UNIONS[key] || null };
}
function conflictOverrides() {
  try { const w = typeof S !== 'undefined' && S && S.world_truth; return (w && w.conflict_status) || null; } catch (e) { return null; }
}
const CONFLICT_CLASS_TXT = { occupation: 'внешняя оккупация (штриховка цветом оккупанта до договора или признания)', civil_war: 'гражданская война / восстание (земля стороны — её цветом)', union: 'объединённые очаги — одна сторона', guerrilla: 'подполье без территории (маркер кризиса)', gov: 'власть' };
/* сводка по всем активным конфликтам на дату t (мс) */
function classifyConflicts(t) {
  const ov = conflictOverrides(), on = (a, b) => (!a || dateMs(a) <= t) && (!b || t < dateMs(b) + DAY_MS), out = [];
  REGION_SITUATIONS.forEach(R => {
    if (!on(R.from, R.to)) return;
    const seen = {};
    (R.fronts || []).forEach(f => {
      if (!on(f.from, f.to)) return;
      const c = conflictClass(R, f, ov);
      if (seen[c.key]) { if (c.union) seen[c.key].members.push(f.name); return; }
      seen[c.key] = { конфликт: R.title, сторона: (c.union && c.union.name) || R.sides[f.kind] || f.name, ключ: c.key, класс: c.cls, пояснение: CONFLICT_CLASS_TXT[c.cls], members: [f.name] };
      if (c.occupier) seen[c.key].оккупант = c.occupier;
      out.push(seen[c.key]);
    });
    R.zones.forEach(z => { const o = z[4] || {}; if (!on(o.from, o.to) || ['gov', 'strategic', 'trust'].includes(z[2])) return; const key = R.id + '|' + z[2]; if (seen[key]) return; seen[key] = 1; out.push({ конфликт: R.title, сторона: R.sides[z[2]] || z[1], ключ: key, класс: 'guerrilla', пояснение: CONFLICT_CLASS_TXT.guerrilla }); });
  });
  return out;
}

/* шрифт названий стран на карте: выбирается в настройках, хранится в этом браузере */
const MAP_FONTS = {
  cormorant: { name: 'Cormorant Garamond — классический атлас', css: '"Cormorant Garamond", Georgia, serif', w: 700 },
  ptserif: { name: 'PT Serif — строгий с засечками', css: '"PT Serif", Georgia, serif', w: 700 },
  playfair: { name: 'Playfair Display — контрастный', css: '"Playfair Display", Georgia, serif', w: 600 },
  alegreya: { name: 'Alegreya Sans SC — капитель без засечек', css: '"Alegreya Sans SC", "IBM Plex Sans", sans-serif', w: 500 },
  oswald: { name: 'Oswald — узкий плакатный', css: 'Oswald, "IBM Plex Sans", sans-serif', w: 500 },
  plex: { name: 'IBM Plex Sans — прежний', css: '"IBM Plex Sans", system-ui, sans-serif', w: 500 }
};
let MAP_FONT_K = null;
function MAP_FONT() { if (MAP_FONT_K == null) { MAP_FONT_K = 'cormorant'; try { MAP_FONT_K = localStorage.getItem('senegal1961_mapfont') || MAP_FONT_K; } catch (e) { } } return MAP_FONTS[MAP_FONT_K] || MAP_FONTS.cormorant; }
function applyMapFont() { MAP_FONT_K = null; const f = MAP_FONT(); document.documentElement.style.setProperty('--ctyfont', f.css); document.documentElement.style.setProperty('--ctyw', f.w); }

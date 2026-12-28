'use strict';
/* ============================================================
   leaders.js — смена глав государств.
   LEADERS       — реальные люди, которые могли прийти к власти:
                   [id, страна, имя, роль, с какого года, происхождение, подпись к снимку].
                   Роль: i — законный преемник или лидер независимости,
                   c — военный, o — оппозиция и вожди восстаний.
                   Есть подпись — есть и подлинный снимок (img/pack/leaders.js).
   setHead       — ставит нового главу (решение ведущего или механики).
   headOf        — нынешний глава, если он сменился с начала партии.
   Новые главы лежат в S.hidden_world.rulers.npcs, кто правит — в S.player_known.heads.
   Реальный человек без снимка остаётся с инициалами; лица из запаса — только вымышленным.
   ============================================================ */
const LEADERS = [
  ["mtraore", "MLI", "Мусса Траоре", "c", 1967, "wa"],
  ["jawara", "GMB", "Дауда Джавара", "i", 1961, "wa"],
  ["cabral", "GNB", "Амилкар Кабрал", "i", 1961, "wa"],
  ["lcabral", "GNB", "Луиш Кабрал", "i", 1968, "wa"],
  ["ankrah", "GHA", "Джозеф Анкра", "c", 1961, "wa"],
  ["busia", "GHA", "Кофи Бусия", "o", 1961, "wa"],
  ["afrifa", "GHA", "Акваси Африфа", "c", 1965, "wa"],
  ["azikiwe", "NGA", "Ннамди Азикиве", "i", 1961, "wa"],
  ["ironsi", "NGA", "Джонсон Агийи-Иронси", "c", 1961, "wa"],
  ["gowon", "NGA", "Якубу Говон", "c", 1964, "wa"],
  ["ojukwu", "NGA", "Чуквуэмека Оджукву", "o", 1965, "wa"],
  ["awolowo", "NGA", "Обафеми Аволово", "o", 1961, "wa"],
  ["lamizana", "BFA", "Сангуле Ламизана", "c", 1963, "wa"],
  ["kountche", "NER", "Сейни Кунче", "c", 1970, "wa"],
  ["soglo", "BEN", "Кристоф Согло", "c", 1961, "wa"],
  ["apithy", "BEN", "Серу Миган Апити", "i", 1961, "wa"],
  ["kerekou", "BEN", "Матьё Кереку", "c", 1969, "wa"],
  ["grunitzky", "TGO", "Николя Грюницки", "i", 1961, "wa"],
  ["eyadema", "TGO", "Гнассингбе Эйадема", "c", 1964, "wa"],
  ["tolbert", "LBR", "Уильям Толберт", "i", 1964, "wa"],
  ["amargai", "SLE", "Альберт Маргаи", "i", 1961, "wa"],
  ["stevens", "SLE", "Сиака Стивенс", "o", 1964, "wa"],
  ["malloum", "TCD", "Феликс Маллум", "c", 1970, "wa"],
  ["bokassa", "CAF", "Жан-Бедель Бокасса", "c", 1963, "wa"],
  ["massamba", "COG", "Альфонс Массамба-Деба", "i", 1961, "wa"],
  ["ngouabi", "COG", "Мариан Нгуаби", "c", 1966, "wa"],
  ["bongo", "GAB", "Омар Бонго", "i", 1965, "wa"],
  ["mobutu", "COD", "Жозеф-Дезире Мобуту", "c", 1961, "wa"],
  ["adoula", "COD", "Сирил Адула", "i", 1961, "wa"],
  ["tshombe", "COD", "Моиз Чомбе", "o", 1961, "wa"],
  ["gizenga", "COD", "Антуан Гизенга", "o", 1961, "wa"],
  ["barka", "MAR", "Мехди Бен Барка", "o", 1961, "na"],
  ["oufkir", "MAR", "Мохаммед Уфкир", "c", 1964, "na"],
  ["benbella", "DZA", "Ахмед бен Белла", "i", 1961, "na"],
  ["boumediene", "DZA", "Хуари Бумедьен", "c", 1961, "na"],
  ["benkhedda", "DZA", "Бенюсеф Бенхедда", "i", 1961, "na"],
  ["benyoussef", "TUN", "Салах бен Юсеф", "o", 1961, "na"],
  ["nouira", "TUN", "Хеди Нуира", "i", 1968, "na"],
  ["gaddafi", "LBY", "Муаммар Каддафи", "c", 1968, "na"],
  ["sadat", "EGY", "Анвар Садат", "i", 1963, "na"],
  ["amer", "EGY", "Абдель Хаким Амер", "c", 1961, "na"],
  ["azhari", "SDN", "Исмаил аль-Азхари", "i", 1961, "na"],
  ["nimeiry", "SDN", "Джафар Нимейри", "c", 1966, "na"],
  ["mengistu", "ETH", "Менгисту Хайле Мариам", "c", 1972, "wa"],
  ["aman", "ETH", "Аман Андом", "c", 1968, "wa"],
  ["shermarke", "SOM", "Абдирашид Али Шермарк", "i", 1961, "na"],
  ["barre", "SOM", "Мохамед Сиад Барре", "c", 1965, "na"],
  ["odinga", "KEN", "Огинга Одинга", "o", 1961, "wa"],
  ["karume", "TZA", "Абейд Каруме", "o", 1961, "wa"],
  ["ratsiraka", "MDG", "Дидье Рацирака", "c", 1972, "wa"],
  ["neto", "AGO", "Агостиньо Нето", "i", 1961, "wa"],
  ["savimbi", "AGO", "Жонас Савимби", "o", 1966, "wa"],
  ["vorster", "ZAF", "Балтазар Форстер", "i", 1964, "eu"],
  ["luthuli", "ZAF", "Альберт Лутули", "o", 1961, "wa"],
  ["mandela", "ZAF", "Нельсон Мандела", "o", 1961, "wa"],
  ["obote", "UGA", "Милтон Оботе", "i", 1961, "wa"],
  ["mutesa", "UGA", "Эдуард Мутеса II", "i", 1961, "wa"],
  ["amin", "UGA", "Иди Амин", "c", 1966, "wa"],
  ["kayibanda", "RWA", "Грегуар Кайибанда", "i", 1961, "wa"],
  ["habyarimana", "RWA", "Жювеналь Хабиаримана", "c", 1970, "wa"],
  ["iansmith", "ZWE", "Ян Смит", "i", 1961, "eu"],
  ["nkomo", "ZWE", "Джошуа Нкомо", "o", 1961, "wa"],
  ["mugabe", "ZWE", "Роберт Мугабе", "o", 1966, "wa"],
  ["kaunda", "ZMB", "Кеннет Каунда", "i", 1961, "wa"],
  ["banda", "MWI", "Хастингс Банда", "i", 1961, "wa"],
  ["mondlane", "MOZ", "Эдуардо Мондлане", "i", 1961, "wa"],
  ["machel", "MOZ", "Самора Машел", "c", 1968, "wa"],
  ["khama", "BWA", "Серетсе Кхама", "i", 1961, "wa"],
  ["jonathan", "LSO", "Леабуа Джонатан", "i", 1961, "wa"],
  ["pompidou", "FRA", "Жорж Помпиду", "i", 1962, "eu"],
  ["mitterrand", "FRA", "Франсуа Миттеран", "o", 1961, "eu"],
  ["salan", "FRA", "Рауль Салан", "c", 1961, "eu"],
  ["mendes", "FRA", "Пьер Мендес-Франс", "o", 1961, "eu"],
  ["dhome", "GBR", "Алек Дуглас-Хьюм", "i", 1961, "eu"],
  ["wilson", "GBR", "Гарольд Вильсон", "o", 1963, "eu"],
  ["johnson", "USA", "Линдон Джонсон", "i", 1961, "eu"],
  ["nixon", "USA", "Ричард Никсон", "o", 1961, "eu"],
  ["brezhnev", "RUS", "Леонид Брежнев", "i", 1963, "eu"],
  ["kosygin", "RUS", "Алексей Косыгин", "i", 1964, "eu"],
  ["caetano", "PRT", "Марселу Каэтану", "i", 1964, "eu"],
  ["delgado", "PRT", "Умберту Делгаду", "o", 1961, "eu"],
  ["erhard", "DEU", "Людвиг Эрхард", "i", 1961, "eu"],
  ["brandt", "DEU", "Вилли Брандт", "o", 1961, "eu"],
  ["juancarlos", "ESP", "Хуан Карлос", "i", 1969, "eu"],
  ["guevara", "CUB", "Эрнесто Че Гевара", "o", 1961, "la"],
  ["zhou", "CHN", "Чжоу Эньлай", "i", 1961, "as"],
  ["liushaoqi", "CHN", "Лю Шаоци", "i", 1961, "as"],
  ["linbiao", "CHN", "Линь Бяо", "c", 1961, "as"],
  ["shastri", "IND", "Лал Бахадур Шастри", "i", 1961, "as"],
  ["igandhi", "IND", "Индира Ганди", "i", 1964, "as"],
  ["bhutto", "PAK", "Зульфикар Али Бхутто", "i", 1961, "as"],
  ["yahya", "PAK", "Яхья Хан", "c", 1964, "as"],
  ["suharto", "IDN", "Сухарто", "c", 1964, "as"],
  ["park", "KOR", "Пак Чон Хи", "c", 1961, "as"],
  ["goulart", "BRA", "Жуан Гуларт", "i", 1961, "la"],
  ["castelo", "BRA", "Умберту Кастелу Бранку", "c", 1961, "la"],
  ["illia", "ARG", "Артуро Ильиа", "i", 1961, "la"],
  ["ongania", "ARG", "Хуан Карлос Онганиа", "c", 1964, "la"],
  ["allende", "CHL", "Сальвадор Альенде", "o", 1961, "la"],
  ["frei", "CHL", "Эдуардо Фрей", "i", 1961, "la"],
  ["eshkol", "ISR", "Леви Эшколь", "i", 1961, "eu"],
  ["meir", "ISR", "Голда Меир", "i", 1966, "eu"],
  ["bosch", "DOM", "Хуан Бош", "i", 1961, "la"],
  ["pearson", "CAN", "Лестер Пирсон", "i", 1961, "eu"],
  ["newin", "MMR", "Не Вин", "c", 1961, "as"],
  ["sato", "JPN", "Эйсаку Сато", "i", 1964, "as"],
  ["thant", "UNO", "У Тан", "i", 1961, "as"],
  ["gursel", "TUR", "Джемаль Гюрсель", "c", 1961, "na"],
  ["qasim", "IRQ", "Абдель Керим Касем", "c", 1961, "na"],
  ["aref", "IRQ", "Абдель Салям Ареф", "c", 1961, "na"],
  ["faisal", "SAU", "Фейсал", "i", 1961, "na"],
  ["moro", "ITA", "Альдо Моро", "i", 1961, "eu"],
  ["dubcek", "CZE", "Александр Дубчек", "o", 1966, "eu"],
  ["ceausescu", "ROU", "Николае Чаушеску", "i", 1964, "eu"],
  ["zhivkov", "BGR", "Тодор Живков", "i", 1961, "eu"],
  ["kadar", "HUN", "Янош Кадар", "i", 1961, "eu"],
  ["honecker", "DDR", "Эрих Хонеккер", "i", 1968, "eu"],
  ["gierek", "POL", "Эдвард Герек", "i", 1968, "eu"],
  ["paul6", "VAT", "Павел VI", "i", 1961, "eu"],
  ["palme", "SWE", "Улоф Пальме", "i", 1968, "eu"]
];
const leaderId = k => 'ld_' + k;
const LEADER_BY_ID = {}; LEADERS.forEach(l => { LEADER_BY_ID[leaderId(l[0])] = l; });

const PACK_FACES = Array.from({ length: 14 }, (_, i) => 'p' + String(43 + i).padStart(3, '0'));
const EMPTY_IMG = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';   /* пока пачка не загрузилась */

/* ---------- снимки: пачка грузится, только когда она понадобилась ---------- */
let leaderPack = 0;   /* 0 — не просили, 1 — грузится, 2 — готова */
function loadLeaderPack() {
  if (leaderPack) return; leaderPack = 1;
  packLoad('leaders').then(D => {
    leaderPack = 2;
    LEADERS.forEach(l => { if (l[6] && D[l[0]]) REAL_PHOTO[leaderId(l[0])] = [D[l[0]], l[6]]; });
    leaderAliases();
    if (typeof renderStaff === 'function' && typeof S !== 'undefined' && S) { try { renderStaff(true); } catch (e) { } }
  }, () => { leaderPack = 0; });
}

/* лица из запаса, которые лежат в пачке, а не отдельными файлами (правители Азии и Латинской Америки, генералы) */
const packFace = id => { if (!PACK_FACES.includes(id)) return ''; loadLeaderPack(); return ((window.PACKS || {}).leaders || {})[id] || EMPTY_IMG; };

/* человек мог быть в игре и раньше под своим id (Мобуту, Чомбе): снимок нужен и там */
function leaderAliases() {
  const N = typeof S !== 'undefined' && S && S.hidden_world && S.hidden_world.rulers.npcs; if (!N) return;
  Object.values((S.player_known || {}).heads || {}).forEach(id => { if (REAL_PHOTO[id] || !N[id]) return; const l = LEADERS.find(x => samePerson(x[2], N[id].name)); if (l && REAL_PHOTO[leaderId(l[0])]) REAL_PHOTO[id] = REAL_PHOTO[leaderId(l[0])]; });
}

/* ---------- кто есть кто ---------- */
const nameKey = n => String(n || '').toLowerCase().replace(/ё/g, 'е').replace(/\(.*$/, '').replace(/[^а-яa-z\s-]/g, ' ').split(/[\s-]+/).filter(w => w.length > 1 && !/^(ульд|бен|аль|де|ван|сэр|генерал|полковник|доктор|президент)$/.test(w));
/* одинаковые люди: совпала фамилия (последнее слово) и хотя бы одно другое слово, либо имя целиком */
function samePerson(a, b) {
  const A = nameKey(a), B = nameKey(b); if (!A.length || !B.length) return false;
  if (A.join(' ') === B.join(' ')) return true;
  return A.length > 1 && B.length > 1 && A[A.length - 1] === B[B.length - 1] && A.slice(0, -1).some(w => B.slice(0, -1).includes(w));
}
function findRuler(iso, name) {
  const N = S.hidden_world.rulers.npcs;
  const l = LEADERS.find(x => samePerson(x[2], name) && x[1] === iso) || LEADERS.find(x => samePerson(x[2], name));
  const old = Object.keys(N).find(id => samePerson(N[id].name, name));
  return { id: old || (l ? leaderId(l[0]) : ''), l };
}
const headOf = iso => { const id = ((S.player_known || {}).heads || {})[iso], n = id && ((S.hidden_world || {}).rulers || {}).npcs && S.hidden_world.rulers.npcs[id]; return n ? { id, name: n.name, title: n.title } : null; };

/* u: {name, title, sex, age, origin, dress, real}; how — почему сменился, одной фразой */
function setHead(iso, u, when, how) {
  if (!/^[A-Z]{3}$/.test(iso || '') || iso === 'SEN' || !S.hidden_world || !u || typeof u !== 'object') return null;
  const cut = (v, n) => String(v == null ? '' : v).trim().slice(0, n), name = cut(u.name, 80); if (!name) return null;
  const N = S.hidden_world.rulers.npcs, K = S.player_known, was = typeof landRuler === 'function' ? landRuler(iso) : null;
  if (was && samePerson(was.name, name)) { if (u.title && N[was.id]) N[was.id].title = cut(u.title, 120); return was.id; }
  const f = findRuler(iso, name); let id = f.id;
  if (!id) { S.head_seq = (S.head_seq || 0) + 1; id = 'hd_' + iso.toLowerCase() + '_' + S.head_seq; }
  const at = when || S.clock;
  const n = N[id] = N[id] || { id, name: f.l ? f.l[2] : name, country: ctyName(iso), log: [] };
  n.title = cut(u.title, 120) || n.title || 'глава государства'; n.status = 'у власти';
  if (id.startsWith('hd_')) {
    n.sex = u.sex === 'f' ? 'f' : 'm'; n.age = parseInt(u.age, 10) || 48;
    n.origin = /^(wa|na|eu|as|la)$/.test(u.origin || '') ? u.origin : landOrigin(iso);
    n.dress = /^(army|suit|trad|work)$/.test(u.dress || '') ? u.dress : /генерал|полковник|майор|военн|хунт/i.test(n.title + ' ' + name) ? 'army' : 'suit';
    if (u.real === true) n.real = true;
  }
  (n.log = n.log || []).push({ t: at, what: 'пришёл к власти: ' + cut(how || n.title, 200), why: '', seen_as: 'CONFIRMED' });
  if (was && N[was.id]) { N[was.id].status = 'больше не у власти'; (N[was.id].log = N[was.id].log || []).push({ t: at, what: 'потерял власть: ' + cut(how, 200), why: '', seen_as: 'CONFIRMED' }); }
  (K.heads = K.heads || {})[iso] = id;
  (S.heads_log = S.heads_log || []).push({ t: at, iso, name: n.name, was: was ? was.name : '' }); if (S.heads_log.length > 60) S.heads_log.shift();
  const F = K.foreign && K.foreign[iso]; if (F && typeof F === 'object') F.leader = n.name + ', ' + n.title;
  if (f.l) { if (leaderPack === 2) leaderAliases(); else loadLeaderPack(); }
  return id;
}

/* ---------- механика: кто приходит к власти, если ведущий не назвал имя ---------- */
const LAND_ORIGIN = { na: 'MAR DZA TUN LBY EGY SDN SOM DJI ESH MRT IRQ SYR LBN JOR SAU YEM KWT TUR IRN AFG ISR', la: 'MEX CUB HTI DOM GTM HND SLV NIC CRI PAN VEN COL ECU PER BOL CHL ARG URY PRY BRA', as: 'CHN JPN TWN KOR PRK MNG VNM LAO KHM THA MMR MYS IDN PHL IND PAK LKA NPL', eu: 'FRA GBR RUS PRT ESP ITA DEU DDR BEL NLD LUX CHE AUT DNK NOR SWE FIN ISL IRL POL CZE HUN ROU BGR YUG GRC ALB CYP USA CAN AUS NZL ZAF VAT UNO' };
function landOrigin(iso) { return Object.keys(LAND_ORIGIN).find(k => LAND_ORIGIN[k].split(' ').includes(iso)) || 'wa'; }
/* имена вымышленных людей по языку страны */
const HEAD_NAMES = {
  fr: ['Жорж Андре Поль Бернар Этьен Марсель Огюстен Рене', { MLI: 'Сангаре Дембеле Сиссоко', GIN: 'Камара Бангура Сумах', CIV: 'Куаме Конан Ассемьен', BFA: 'Уэдраого Савадого Компаоре', NER: 'Иссуфу Гарба Мусса', BEN: 'Аданде Хунтонджи Кпаде', TGO: 'Лоусон Аджавон Кпотогбе', CMR: 'Эссомба Мбарга Фотсо', TCD: 'Нгарта Мбайнаисем Коти', CAF: 'Нгупанде Замбо Кпенго', COG: 'Лубаки Мильонго Самба', GAB: 'Ндонг Мусаву Ньянга', COD: 'Илунга Мутомбо Калала', RWA: 'Нсенгимана Мугеми Каремера', BDI: 'Ндайизейе Ньямоя Хатунгимана', MDG: 'Ракотомалала Рабемананцоа Андриамихаджа' }],
  en: ['Джон Самуэл Дэниел Джозеф Питер Дэвид Эммануэль', { GHA: 'Менса Боатенг Овусу', NGA: 'Адебайо Окафор Белло', LBR: 'Купер Деннис Грейвс', SLE: 'Корома Кану Беттс', GMB: 'Сисей Бах Нджи', KEN: 'Кипрото Отиено Камау', TZA: 'Мвакьюса Кимаро Лусинде', UGA: 'Окелло Мукаса Бигирва', ZWE: 'Мойо Чикерема Сибанда', ZMB: 'Мвале Чилуба Капвепве', MWI: 'Чирва Пхири Банда', BWA: 'Масире Мокгоси Тау', LSO: 'Мокхехле Летсие Мосала', SWZ: 'Дламини Нксумало Симелане', ZAF: 'Крюгер Вентер Мейер' }],
  ar: ['Ахмед Мохаммед Хасан Ибрагим Абдалла Юсеф Мустафа', { '*': 'аль-Амин Мансур Хамдан Салех Бадави Рашид' }],
  pt: ['Жуан Антониу Мануэл Жозе Карлуш', { '*': 'Перейра Алмейда Сильва Невеш' }],
  et: ['Гетачью Тадессе Кебеде Асфа', { '*': 'Волде Бекеле Абебе Десталь' }]
};
function headName(iso) {
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const lang = /^(AGO|MOZ|GNB)$/.test(iso) ? 'pt' : iso === 'ETH' ? 'et' : landOrigin(iso) === 'na' ? 'ar' : HEAD_NAMES.fr[1][iso] ? 'fr' : HEAD_NAMES.en[1][iso] ? 'en' : '';
  if (!lang) return '';
  const last = HEAD_NAMES[lang][1], first = /^(MLI|GIN|NER|TCD|GMB|BFA)$/.test(iso) ? 'Мамаду Ибрагим Сейду Усман Амаду Мусса Бакари' : HEAD_NAMES[lang][0];
  for (let i = 0; i < 12; i++) {
    const n = pick(first.split(' ')) + ' ' + pick((last[iso] || last['*']).split(' '));
    if (!LEADERS.some(l => samePerson(l[2], n)) && !Object.values(S.hidden_world.rulers.npcs).some(x => samePerson(x.name, n))) return n;
  }
  return '';
}
/* kind: coup — переворот, revolution — революция, rebels — победа повстанцев, independence — независимость */
const HEAD_TITLE = { coup: 'глава военного совета', revolution: 'глава революционного правительства', rebels: 'глава новой власти', independence: 'глава независимого правительства' };
function pickHead(iso, kind, when) {
  if (!S.hidden_world || iso === 'SEN') return null;
  const y = +String(when || S.clock).slice(0, 4), want = { coup: 'c', revolution: 'oi', rebels: 'oi', independence: 'io' }[kind] || 'ioc';
  const N = S.hidden_world.rulers.npcs, now = landRuler(iso), dead = id => N[id] && /м[её]ртв|убит|погиб|казн[её]н|больше не у власти/i.test(N[id].status || '');
  /* независимость приносит власть тому, кто уже ведёт страну к ней: губернатора сменяет местный лидер */
  if (kind === 'independence' && now && !/губернатор|колони|Салазар/i.test(now.title + ' ' + now.name)) return now.id;
  const L = LEADERS.filter(l => l[1] === iso && want.includes(l[3]) && l[4] <= y && !(now && samePerson(now.name, l[2])) && !dead(findRuler(iso, l[2]).id)).sort((a, b) => want.indexOf(a[3]) - want.indexOf(b[3]));
  /* история — ориентир, а не расписание: известного человека берём чаще, но не всегда */
  if (L.length && (kind === 'independence' || Math.random() < 0.7)) { const l = L[Math.random() < 0.65 ? 0 : Math.floor(Math.random() * L.length)]; return setHead(iso, { name: l[2], title: HEAD_TITLE[kind] }, when, HEAD_WHY[kind]); }
  const name = headName(iso); if (!name) return null;
  const army = kind === 'coup', r = Math.random();
  return setHead(iso, { name, title: HEAD_TITLE[kind] || 'глава государства', age: Math.round(army ? 33 + r * 20 : 40 + r * 25), dress: army ? 'army' : 'suit' }, when, HEAD_WHY[kind]);
}
const HEAD_WHY = { coup: 'военный переворот', revolution: 'революция', rebels: 'победа в гражданской войне', independence: 'независимость' };

/* ---------- ведущему: кто правит теперь и кого можно поставить ---------- */
function headsCtx() {
  const K = S.player_known.heads || {}, y = +String(S.clock).slice(0, 4), o = {};
  LEADERS.forEach(l => { if (l[4] <= y + 1 && !(landRuler(l[1]) && samePerson(landRuler(l[1]).name, l[2]))) (o[l[1]] = o[l[1]] || []).push(l[2]); });
  return { сменились_с_начала_игры: Object.keys(K).map(iso => { const h = headOf(iso); return h && iso + ': ' + h.name + ', ' + h.title; }).filter(Boolean), кто_мог_бы_прийти_к_власти: Object.keys(o).map(i => i + ': ' + o[i].join(', ')).join('; ') };
}
/* после загрузки сохранения снимки нужны, если правит кто-то из списка */
function headsRestore() {
  const N = ((S || {}).hidden_world || { rulers: { npcs: {} } }).rulers.npcs, ids = Object.values((S.player_known || {}).heads || {});
  if (!Object.values(S.portraits || {}).some(p => PACK_FACES.includes(p)) && !ids.some(id => LEADER_BY_ID[id] || (N[id] && LEADERS.some(l => samePerson(l[2], N[id].name))))) return;
  if (leaderPack === 2) leaderAliases(); else loadLeaderPack();
}

'use strict';
/* ============================================================
   money.js — «Кабинет», вкладка «Деньги»: тайные деньги Сарра.
   Откуда: казна и схемы. Каждую схему приносит человек, он же её ведёт.
   Куда: покупки, плата людям, дела, с которыми приходят к Сарру.
   Опасность — это люди: каждый, кто замешан, стоит в know. Чем больше берёт
   Сарр, тем сильнее человек нервничает; кто нервничает, может заговорить,
   а кто-то чужой (dig) может начать искать правду. Ни шкалы следов, ни порогов нет.
   Код считает деньги и показатели, что из этого выйдет — решает ведущий.
   Лежит в world_truth.state.purse:
   { v:3, sum, stolen, schemes:[{id,who,lvl,since,got}], made:[схемы ведущего], desk:[{id,at}], seen:{},
     know:[{id,n 0–100,what:[],at}], dig:{id,who,why,got 0–100,ways,at}, own:[...], deals:[...], hold:[{text,sum}], log:[...] }
   ============================================================ */
/* in — млн франков в неделю при обычном размахе; hit — что теряет страна за неделю; tr — сколько следа за неделю */
const SCHEMES = [
  { id: 'port', by: 'ndoye', t: 'Доля с портовых сборов', pic: '185', x: 'Часть пошлин не доходит до казны.', in: .3, hit: { treasury: .4 }, tr: 2 },
  { id: 'rice', by: 'drame', t: 'Лишние мешки в армейских счетах', pic: 'vd4150', x: 'Армия платит за еду, которой не получила.', in: .4, hit: { army: .4 }, tr: 3 },
  { id: 'paper', by: 'toure', t: 'Плата за торговые разрешения', pic: 'v5021', x: 'Без конверта бумага ждёт месяцами.', in: .25, hit: { support: .3 }, tr: 2 },
  { id: 'build', by: 'dieye', t: 'Процент со строек', pic: '131', x: 'Стройку получает тот, кто делится.', in: .5, hit: { stability: .3 }, tr: 3 },
  { id: 'smug', by: 'fatouma', t: 'Доля от контрабанды L\'Unité', pic: 'c_canoe', x: 'Посты не видят лодок, сеть не забывает о вас.', in: .45, hit: { stability: .2 }, tr: 2 },
  { id: 'phos', by: 'mboup', t: 'Фосфаты мимо отчётов', pic: '134', x: 'Часть руды уходит без бумаг.', in: .6, hit: { treasury: .7 }, tr: 4 },
  { id: 'arms', by: 'khoury', t: 'Процент с военных закупок', pic: '161', x: 'Продавец ставит цену повыше, разница ваша.', in: .6, hit: { army: .6 }, tr: 3 },
  { id: 'tax', by: 'seck_d', t: 'Сбор с рынков', pic: '190', x: 'Торговцы платят за место второй раз.', in: .35, hit: { support: .5 }, tr: 2 },
  { id: 'plots', by: 'mbaye', t: 'Участки у моря', pic: 'e21_015', x: 'Землю лебу продают дважды. Второй раз деньги идут вам.', in: .5, hit: { support: .6 }, tr: 3 },
  { id: 'visa', by: 'sane', t: 'Паспорта без очереди', pic: 'v5130', x: 'Беглецы и купцы платят за нужную печать.', in: .3, hit: { stability: .4 }, tr: 2 },
  { id: 'scrap', by: 'badiane', t: 'Списанные рельсы', pic: '134', x: 'По бумагам это лом. По дороге в порт он снова становится рельсами.', in: .4, hit: { stability: .3 }, tr: 2 },
  { id: 'ghost', by: 'kone', t: 'Пенсии погибшим', pic: '154', x: 'В списках ветеранов есть люди, которых давно похоронили.', in: .35, hit: { army: .4 }, tr: 4 },
  { id: 'club', by: 'sy_n', t: 'Закрытый игорный стол', pic: 'unesco1', x: 'Играют послы и офицеры. Проигравшие становятся сговорчивыми.', in: .4, hit: { support: .2 }, tr: 2 },
  { id: 'wells', by: 'bocoum', t: 'Плата за воду для стад', pic: 'vd4150', x: 'Колодцы государственные, а у ворот стоит ваш человек.', in: .25, hit: { support: .4 }, tr: 1 },
  { id: 'aid', by: 'gomis', t: 'Лекарства из помощи', pic: 'c_hosp', x: 'Часть ящиков уходит в частные аптеки. В больнице о них спрашивают.', in: .55, hit: { support: .8 }, tr: 4 },
  { id: 'river', by: 'thine', t: 'Ночные грузы через Гамбию', pic: 'c_ferry', x: 'Ткань, виски и радиоприёмники приходят без пошлины.', in: .35, hit: { treasury: .3 }, tr: 2 },
  { id: 'jail', by: 'diakhate', t: 'Свобода за деньги', pic: 'v3011', x: 'Семьи платят, чтобы дело арестованного потерялось.', in: .3, hit: { stability: .5 }, tr: 3 },
  { id: 'gift', by: 'barry', t: 'Подарки от послов', pic: 'e21_001', x: 'Послы дарят дорого и помнят об этом.', in: .3, hit: { stability: .2 }, tr: 2 }
];
/* размах: доход и урон, на сколько человек нервничает */
const SWING = [null, { t: 'Понемногу', k: .5, tr: .35 }, { t: 'Как все', k: 1, tr: 1 }, { t: 'Без стыда', k: 2, tr: 2.8 }];
/* как прятать следы: k — сколько доходит до вас, n — насколько нервничает человек, price — сколько стоит устроить */
const COVERS = { none: { t: 'Наличными', k: 1, n: 1, x: 'Бумаг нет, всё держится на слове.' }, firm: { t: 'Через фирму', k: .8, n: .5, price: .4, x: 'Чужая вывеска стоит денег, зато в книгах всё чисто.' }, kin: { t: 'Через родню', k: .95, n: .65, x: 'Свои не выдадут. Если всё раскроют, достанется и семье: поддержка −5.' } };
/* доля того, кто ведёт дело */
const SHARES = [null, { t: 'Крохи', k: .95, n: 1.6, x: 'Он работает за гроши и знает это.' }, { t: 'Честная доля', k: .8, n: 1, x: 'Он доволен и молчит.' }, { t: 'Половина', k: .55, n: .4, x: 'Ему есть что терять, и он будет вас беречь.' }];
const schemeK = x => SWING[x.lvl].k * COVERS[x.cov || 'none'].k * SHARES[x.cut || 2].k, schemeN = x => SWING[x.lvl].tr * COVERS[x.cov || 'none'].n * SHARES[x.cut || 2].n;
/* покупки: b — что меняется, пока вещь ваша; up — млн в неделю (минус — содержание); tr — след при покупке; clean — на сколько меньше следа в неделю */
const BUY_GROUPS = [['pow', 'Держать власть'], ['folk', 'Нравиться людям'], ['biz', 'Зарабатывать честно'], ['exit', 'Уйти, если всё рухнет']];
const BUYS = [
  { id: 'eyes', g: 'pow', t: 'Сеть осведомителей', pic: 'v5130', x: 'Дворники, шофёры и официанты рассказывают вам то, чего нет в докладах.', price: 1.5, b: { stability: 3 }, up: -.05, tr: 2 },
  { id: 'officers', g: 'pow', t: 'Конверты для офицеров', pic: '154', x: 'Часть офицеров служит уже не стране, а лично вам. Перестанете платить, запомнят.', price: 3, b: { army: 4 }, up: -.12, tr: 6 },
  { id: 'cache', g: 'pow', t: 'Тайный склад оружия', pic: 'c_weap', x: 'О нём не знает даже штаб. Пригодится, если штаб окажется против вас.', price: 4, b: { army: 2 }, up: 0, tr: 5 },
  { id: 'guest', g: 'pow', t: 'Дом для гостей', pic: 'e21_003', x: 'Послы и министры отдыхают здесь и говорят лишнее. Всё записывают.', price: 5, b: { stability: 2 }, up: -.05, tr: 6 },
  { id: 'paper', g: 'folk', t: 'Своя газета', pic: 'e20_021', x: 'Вас хвалят на первой полосе. Чья это газета, не должен знать никто.', price: 5, b: { support: 4 }, up: -.1, tr: 4 },
  { id: 'cinema', g: 'folk', t: 'Кинотеатр в Медине', pic: 'unesco1', x: 'Перед каждым фильмом показывают вас.', price: 3, b: { support: 2 }, up: .06, tr: 3 },
  { id: 'boats', g: 'folk', t: 'Команда гребцов', pic: '182', x: 'Если ваша пирога придёт первой, её будет помнить весь берег.', price: 1, b: { support: 2 }, up: -.02, tr: 1 },
  { id: 'birth', g: 'folk', t: 'Родильный дом', pic: 'c_nurse', x: 'Подарок городу от вас. Кто-нибудь спросит, откуда такие деньги.', price: 6, b: { support: 6 }, up: -.08, tr: 8 },
  { id: 'fish', g: 'biz', t: 'Рыбацкие лодки', pic: 'e19b_007', x: 'Тихий честный доход. На вид это лодки чужого человека.', price: 2, b: {}, up: .08, tr: 1 },
  { id: 'trucks', g: 'biz', t: 'Грузовики под чужим именем', pic: 'v3017', x: 'Возят обычный товар, а иногда и то, о чём не спрашивают.', price: 4, b: {}, up: .2, tr: 3 },
  { id: 'trade', g: 'biz', t: 'Торговый дом', pic: 'v5021', x: 'Тайные деньги проходят через его книги, и тем, кто с вами связан, спокойнее.', price: 8, b: {}, up: .25, tr: 3, clean: 2.5 },
  { id: 'hotel', g: 'biz', t: 'Гостиница на набережной', pic: '131', x: 'Лучший дом столицы. Слишком заметный, чтобы о нём не шептались.', price: 15, b: {}, up: .7, tr: 8 },
  { id: 'swiss', g: 'exit', t: 'Счёт в Швейцарии', pic: 'v5022', x: 'Если вас свергнут или раскроют, деньги останутся с вами.', price: 2, b: {}, up: -.02, tr: 4 },
  { id: 'boat', g: 'exit', t: 'Катер у тайного причала', pic: 'c_ferry', x: 'Ночью до Гамбии можно дойти за несколько часов.', price: 3, b: {}, up: -.03, tr: 2 },
  { id: 'villa', g: 'exit', t: 'Дом за границей', pic: '125', x: 'Место, где вас не выдадут. Бумаги на чужое имя.', price: 8, b: {}, up: -.05, tr: 6 },
  { id: 'plane', g: 'exit', t: 'Самолёт, готовый к вылету', pic: '113', x: 'Лётчик спит рядом с машиной и не знает, кого повезёт.', price: 12, b: {}, up: -.15, tr: 7 }
];
/* что можно сделать с купленным: приказ раз в месяц */
const USES = {
  eyes: ['Узнать, о ком шепчутся', 'Моим осведомителям: узнать, кто из моих людей говорит обо мне плохо, и назвать имена.'], officers: ['Попросить об услуге', 'Офицерам, которым я плачу лично: негласно проверить, кто в армии готовит что-то против меня.'], cache: ['Раздать оружие верным', 'Тайно раздать оружие из моего склада самым верным людям и держать их наготове.'], guest: ['Послушать записи', 'Прослушать записи из дома для гостей и доложить, что послы говорят на самом деле.'],
  paper: ['Начать кампанию', 'Моей газете: неделю писать о том, что при мне стало лучше, с примерами и именами.'], cinema: ['Показать хронику', 'В моём кинотеатре: показывать хронику с фронта так, чтобы люди верили в победу.'], boats: ['Устроить гонку', 'Устроить большую гонку пирог с призом от моего имени.'], birth: ['Приехать самому', 'Моя поездка в родильный дом: поздравить матерей и поговорить с врачами.'],
  fish: ['Возить людей ночью', 'Моим рыбацким лодкам: ночью вывезти за линию фронта тех, кто хочет уйти от Диа.'], trucks: ['Провезти тайный груз', 'Моим грузовикам: тайно привезти то, чего не хватает армии, в обход таможни.'], trade: ['Вычистить бумаги', 'Моему торговому дому: переписать книги так, чтобы следов моих денег не осталось.'], hotel: ['Дать приём', 'Дать большой приём в моей гостинице и позвать тех, кто ещё не выбрал сторону.'],
  swiss: ['Проверить счёт', 'Тайно проверить, знает ли кто-нибудь о моём счёте в Швейцарии.'], boat: ['Проверить путь', 'Моему катеру: ночью пройти путь до Гамбии и узнать, где стоят патрули.'], villa: ['Отправить семью', 'Тайно отправить мою семью на время в дом за границей.'], plane: ['Привезти человека', 'Моему самолёту: тайно привезти ко мне человека, который боится ехать сам.']
};
function useThing(id) { const P = purseNow(), o = P.own.find(o => o.id === id), u = USES[id]; if (moneyShut() || !o || !u || useWait(o)) return; if (inOrders(u[1])) { orderFlip(u[1]); delete o.usedNow; } else if (orderFlip(u[1])) o.usedNow = { at: S.clock, turn: S.turn }; }
/* сколько дней ждать; приказ, который ещё не ушёл, можно забрать */
const useWait = o => o.usedNow && o.usedNow.turn !== S.turn ? Math.max(0, Math.ceil(30 - goalDays(o.usedNow.at, S.clock))) : 0;

/* ---------- тайные дела: кого, через кого, за сколько. Чем кончится, решает ведущий ----------
   s — цены (скромно, серьёзно, с размахом); who — кого выбрать; o — текст приказа */
const OP_GROUPS = [['war', 'Война', 'front'], ['street', 'Улица', 'speak'], ['abroad', 'Заграница', 'world'], ['own', 'Свои', 'people']];
const OPS = [
  { id: 'turn', g: 'war', t: 'Перекупить человека Диа', pic: 'c_cards', x: 'Он может перейти к вам, а может взять деньги и рассказать всё Диа.', s: [1, 3, 8], who: 'enemy', o: n => 'Перекупить человека Диа, его имя ' + n },
  { id: 'free', g: 'war', t: 'Выкупить пленных', pic: 'c_carry', x: 'Семьи этого не забудут. Диа потратит деньги на патроны.', s: [.5, 1.5, 4], o: () => 'Выкупить наших пленных у Диа' },
  { id: 'guns', g: 'war', t: 'Купить оружие мимо отчётов', pic: 'c_weap', x: 'Оружие придёт быстро. Продавец узнает, что вы покупаете тайно.', s: [2, 5, 10], who: 'country', w: 'У кого', o: n => 'Тайно купить оружие, продавец из страны ' + n },
  { id: 'plan', g: 'war', t: 'Подсунуть Диа ложный план', pic: 'c_radio', x: 'Если поверят, противник уйдёт не туда. Если нет, поймёт, чего вы боитесь.', s: [.3, 1, 2.5], who: 'place', w: 'Куда заманить', o: n => 'Подсунуть Диа ложный план, будто мы ударим здесь: ' + n },
  { id: 'strike', g: 'street', t: 'Остановить забастовку', pic: '134', x: 'Вожак может увести людей по домам. Или показать всем ваш конверт.', s: [.5, 1.5, 4], who: 'folk', w: 'Кому заплатить', o: n => 'Заплатить, чтобы люди не бастовали. Кому: ' + n },
  { id: 'crowd', g: 'street', t: 'Собрать толпу за вас', pic: 'v5163', x: 'Площадь будет полной. Журналисты спросят, кто привёз людей.', s: [.3, 1, 3], who: 'place', w: 'Где', o: n => 'Собрать на площади людей, которые поддержат меня. Место: ' + n },
  { id: 'hush', g: 'street', t: 'Остановить статью', pic: 'e20_021', x: 'Завтра её не напечатают. Рукопись останется у автора.', s: [.2, .7, 2], who: 'press', w: 'Чью', o: n => 'Заплатить, чтобы статья обо мне не вышла. Автор: ' + n },
  { id: 'faith', g: 'street', t: 'Подарок святому городу', pic: 'v5173', x: 'Слово шейха дороже любых денег. Другие братства спросят, почему не им.', s: [.5, 2, 6], who: 'place', w: 'Куда', o: n => 'Сделать от меня большой подарок религиозным людям. Место: ' + n },
  { id: 'vote', g: 'abroad', t: 'Купить голос соседа', pic: '116', x: 'Министр обещает поддержать вас. Завтра он может стать бывшим министром.', s: [1, 4, 10], who: 'country', w: 'Чей', o: n => 'Тайно заплатить министру другой страны, чтобы она поддержала меня. Страна: ' + n },
  { id: 'plot', g: 'abroad', t: 'Помочь чужим заговорщикам', pic: 'cong4', x: 'Если они победят, у вас будет друг. Если проиграют, у вас будет враг.', s: [2, 6, 14], who: 'country', w: 'Где', o: n => 'Тайно помочь деньгами тем, кто хочет сменить власть. Страна: ' + n },
  { id: 'paris', g: 'abroad', t: 'Друзья в Париже', pic: '125', x: 'Нужные люди скажут нужные слова на ужине. Сенгор ужинает там же.', s: [1, 3, 8], o: () => 'Найти в Париже влиятельных людей, которые за деньги будут говорить в мою пользу' },
  { id: 'spy', g: 'abroad', t: 'Подкупить посольство', pic: 'e21_001', x: 'Вы прочтёте чужие письма. Если его поймают, это будет скандал между странами.', s: [.5, 2, 5], who: 'foreign', w: 'Рядом с кем', o: n => 'Подкупить кого-нибудь рядом с этим человеком и читать его письма: ' + n },
  { id: 'dirt', g: 'own', t: 'Собрать компромат', pic: 'c_cards', x: 'Папка пригодится однажды. Тот, кто её собирал, тоже всё прочтёт.', s: [.2, .7, 2], who: 'any', o: n => 'Тайно собрать компромат. На кого: ' + n },
  { id: 'frame', g: 'own', t: 'Свалить вину на другого', pic: 'v2032', x: 'Судить будут его, а не вас. Невиновные обычно громко говорят.', s: [.5, 2, 5], who: 'own', w: 'На кого', o: n => 'Подделать бумаги, чтобы в пропаже денег обвинили другого. Кого: ' + n },
  { id: 'jailout', g: 'own', t: 'Устроить побег', pic: 'v3011', x: 'Человек будет вам обязан жизнью. Начальник тюрьмы ответит за пустую камеру.', s: [.4, 1.2, 3], who: 'any', o: n => 'Тайно устроить побег из-под стражи. Кому: ' + n },
  { id: 'loyal', g: 'own', t: 'Проверить деньгами', pic: 'e20_025', x: 'Ему предложат деньги от чужого имени. Вы узнаете, возьмёт ли он.', s: [.2, .5, 1], who: 'own', o: n => 'Проверить верность: через чужих людей предложить взятку и посмотреть, возьмёт ли. Кому: ' + n }
];
const OP_SIZE = ['Скромно', 'Серьёзно', 'С размахом'];
let opNow = null;
const opOf = id => OPS.find(o => o.id === id);
function opPick(k) {
  if (k === 'place') return placeItems(); if (k === 'country') return slotItems('country');
  const L = Object.keys(S.world_truth.npcs).filter(id => id !== 'sarr' && aliveNpc(id)), f = { enemy: id => grpOf(id) === 'enemy' && id !== (S.world_truth.enemy || {}).leader, own: id => grpOf(id) === 'own', foreign: id => grpOf(id) === 'foreign', folk: id => ['work', 'trade', 'town', 'land'].includes(unitOf(id)) && grpOf(id) === 'own', press: id => ['gueye', 'mendy', 'samb', 'morel', 'orlov', 'sidibe'].includes(id), any: () => true }[k]; return L.filter(f).map(id => Object.assign(personItem(id), { v: npcOf(id).name }));
}
const opText = (o, q) => 'Тайное дело на мои деньги (' + mln(o.s[q.size]) + '). ' + o.o(q.who || '') .replace(/[.]+$/, '') + '. Через кого: ' + npcOf(q.via).name + '.';
const opReady = (o, q) => (!o.who || q.who) && q.via && aliveNpc(q.via) && purseNow().sum >= o.s[q.size] && S.pending.length < 12 && !moneyShut();
/* деньги уходят сразу и возвращаются, если отменить приказ до хода. Посредник теперь знает */
function opGo() {
  const q = opNow, o = q && opOf(q.id), P = purseNow(); if (!o || !opReady(o, q)) return; const text = str(opText(o, q), 240); if (S.pending.some(x => x.text === text) || !addOrder(text)) return;
  purseAdd(P, -o.s[q.size], o.t, S.clock); P.hold.push({ text, sum: o.s[q.size] }); involve(P, q.via, o.t, 6 + q.size * 3); P.ops = (P.ops || []).concat([{ t: o.t, at: S.clock, sum: o.s[q.size], who: q.who, via: q.via, text }]).slice(-12); opNow = null; renderPending();
}

const KNOW_MAX = 12, SCHEME_DESK = 5;
const purseNow = () => { const P = stateOf('purse', () => ({ v: 3, sum: 0, stolen: 0, schemes: [], know: [], own: [], deals: [], hold: [], log: [] })); if (P.v !== 3) purseMigrate(P); return P; };
/* прежние партии: след превращается в людей, которые вели схемы */
function purseMigrate(P) {
  if ((P.v || 1) < 2) { if (P.on) goalBonus(minus(P.on)); P.own = []; P.deals = []; P.hold = []; P.schemes.forEach(x => { x.lvl = 2; x.got = x.got || 0; }); }
  P.v = 3; P.know = []; P.log = P.log || []; P.schemes = P.schemes.filter(x => x.who && aliveNpc(x.who)); P.schemes.forEach(x => involve(P, x.who, schemeOf(x.id).t, 10 + (P.trace || 0) * .6)); ['on', 'lvl', 'pick', 'marks', 'passed', 'trace', 'acc', 'burnt', 'blamed'].forEach(k => delete P[k]);
}
const buyOf = id => BUYS.find(b => b.id === id), thing = o => buyOf(o.id) || o, hasOwn = (P, id) => P.own.some(o => o.id === id);
const schemeOf = id => SCHEMES.find(s => s.id === id) || ((((S.world_truth.state || {}).purse || {}).made) || []).find(s => s.id === id);
const mln = x => (Math.abs(x) < 1 ? Math.round(x * 100) / 100 : Math.round(x * 10) / 10).toString().replace('.', ',') + ' млн';
/* люди, которые знают. n — насколько человек близок к тому, чтобы заговорить */
const NERVE = [[0, 'Молчит'], [35, 'Нервничает'], [70, 'Готов заговорить']];
const nerveLvl = n => NERVE.reduce((k, t, i) => n >= t[0] ? i : k, 0);
function involve(P, id, what, n) {
  if (!aliveNpc(id)) return; let k = P.know.find(x => x.id === id); if (!k) { k = { id, n: 0, what: [], at: S.clock }; P.know = P.know.concat([k]).slice(-KNOW_MAX); }
  if (!k.what.includes(what)) k.what = k.what.concat([what]).slice(-4); k.n = clamp(k.n + n, 0, 100);
}
/* насколько близко раскрытие: самый ненадёжный из тех, кто знает, их число и то, что у всех на виду */
const purseRisk = P => Math.round(clamp(Math.max(0, ...P.know.filter(k => aliveNpc(k.id)).map(k => k.n)) * .7 + Math.min(20, P.know.length * 3) + P.own.filter(o => (thing(o).tr || 0) >= 6).length * 4, 0, 100));
/* кто проводит деньги через бумаги казны */
const clerk = () => ['kebe', 'toure'].find(id => aliveNpc(id)) || '';
const moneyShut = () => busy || rulerOut() || rulerDead();
function purseAdd(P, d, why, at) {
  d = Math.max(-P.sum, d); if (Math.abs(d) < .005) return; P.sum = Math.round((P.sum + d) * 100) / 100; if (!why) return;
  /* подряд идущие одинаковые записи — одной строкой */
  const l = P.log[P.log.length - 1]; if (l && l.why === why && d * l.d > 0) { l.d = Math.round((l.d + d) * 100) / 100; l.at = at; } else P.log = P.log.concat([{ at, d: Math.round(d * 100) / 100, why: cut(why, 160) }]).slice(-30);
}
const weekIn = P => P.schemes.reduce((n, x) => n + schemeOf(x.id).in * schemeK(x), 0) * (1 + .08 * seatSkill('purse')) + P.own.reduce((n, o) => n + (o.up || 0), 0);

/* ---------- действия игрока ---------- */
/* взять из казны (n > 0) или вернуть (n < 0), млн */
function purseTake(n) {
  const P = purseNow(), M = S.player_known.metrics; if (moneyShut() || n > 0 && (M.treasury || 0) < n || n < 0 && P.sum < -n) return;
  goalBonus({ treasury: -n }); if (clerk()) involve(P, clerk(), 'Взято из казны', n * 7); P.stolen = Math.max(0, P.stolen + n); purseAdd(P, n, n > 0 ? 'Взято из казны' : 'Возвращено в казну', S.clock);
}
/* схемы, с которыми пришли: не больше SCHEME_DESK, меняются раз в полтора месяца */
function schemeDesk(P, at) {
  P.seen = P.seen || {}; const fits = s => aliveNpc(s.by) && inCountry(s.by) && !P.schemes.some(x => x.id === s.id || x.who === s.by);
  P.desk = (P.desk || []).filter(d => { const s = schemeOf(d.id); if (!s || !fits(s)) return false; if (goalDays(d.at, at) < 45) return true; P.seen[d.id] = at; return false; });
  const pool = SCHEMES.filter(s => fits(s) && !P.desk.some(d => d.id === s.id) && !(P.seen[s.id] && goalDays(P.seen[s.id], at) < 90)); while (P.desk.length < SCHEME_DESK && pool.length) P.desk.push({ id: pool.splice(Math.floor(Math.random() * pool.length), 1)[0].id, at });
}
const deskSchemes = P => { if (!P.desk) schemeDesk(P, S.clock); return P.desk.map(d => schemeOf(d.id)).filter(s => s && aliveNpc(s.by) && !P.schemes.some(x => x.id === s.id)); };
function schemeNo(id) { const P = purseNow(); if (moneyShut()) return; P.seen = P.seen || {}; P.seen[id] = S.clock; P.desk = (P.desk || []).filter(d => d.id !== id); }
function schemeSet(id, who, lvl) {
  const P = purseNow(), x = P.schemes.find(s => s.id === id), s = schemeOf(id); if (moneyShut() || !s || !SWING[lvl]) return;
  if (x) { x.lvl = lvl; return; } if (!aliveNpc(who)) return;
  P.schemes.push({ id, who, lvl, cov: 'none', cut: 2, since: S.clock, turn: S.turn, got: 0 }); P.desk = (P.desk || []).filter(d => d.id !== id); involve(P, who, s.t, 8); remember(who, 'Сарр поручил мне тайное дело: ' + s.t.toLowerCase() + '. Я знаю, что деньги идут ему лично.');
}
function schemeCover(id, c) { const P = purseNow(), x = P.schemes.find(s => s.id === id), k = COVERS[c]; if (moneyShut() || !x || !k || x.cov === c || k.price && !(x.paid || {})[c] && P.sum < k.price) return; if (k.price && !(x.paid || {})[c]) { purseAdd(P, -k.price, 'Фирма для дела: ' + schemeOf(id).t, S.clock); x.paid = Object.assign({}, x.paid, { [c]: 1 }); } x.cov = c; }
function schemeShare(id, n) { const x = purseNow().schemes.find(s => s.id === id); if (!moneyShut() && x && SHARES[n]) x.cut = n; }
function schemeStop(id) { const P = purseNow(); if (!moneyShut()) P.schemes = P.schemes.filter(s => s.id !== id); }
function buyThing(id) {
  const P = purseNow(), b = buyOf(id); if (moneyShut() || !b || hasOwn(P, id) || P.sum < b.price) return;
  purseAdd(P, -b.price, 'Куплено: ' + b.t, S.clock); goalBonus(b.b); P.own.push({ id, t: b.t, b: clone(b.b), up: b.up, price: b.price, at: S.clock, turn: S.turn });
}
/* продать: в тот же ход — за полную цену, позже — за половину */
function sellThing(id) {
  const P = purseNow(), o = P.own.find(o => o.id === id); if (moneyShut() || !o) return; const same = o.turn === S.turn;
  P.own = P.own.filter(x => x !== o); goalBonus(minus(o.b)); purseAdd(P, same ? o.price : o.price / 2, 'Продано: ' + o.t, S.clock);
}
/* плата человеку уходит тайным приказом; отменили приказ до хода — деньги вернулись */
function payPerson(id, sum, what) {
  const P = purseNow(), n = npcOf(id), text = n && 'Тайно заплатить из моих личных денег ' + mln(sum) + '. Кому: ' + n.name + '. За что: ' + cut(what, 110).replace(/[.]+$/, '') + '.';
  if (moneyShut() || !n || !cut(what, 110) || !(sum > 0) || P.sum < sum || S.pending.some(o => o.text === text) || !addOrder(text)) return false;
  purseAdd(P, -sum, 'Заплачено: ' + n.name, S.clock); P.hold.push({ text, sum }); renderPending(); return true;
}
function holdCheck(P, final) {
  P.hold = P.hold.filter(h => { if (S.pending.some(o => o.text === h.text)) return !final; purseAdd(P, h.sum, 'Плата отменена', S.clock); return false; });
}
function takeDeal(id, yes) {
  const P = purseNow(), d = P.deals.find(x => x.id === id); if (moneyShut() || !d) return; const man = d.by && aliveNpc(d.by) ? d.by : '';
  if (yes) {
    if (d.kind === 'buy' && P.sum < d.sum || S.pending.length >= 12) return; addOrder('Тайно согласиться на сделку «' + d.t + '». ' + (d.who ? 'С кем: ' + d.who + '. ' : '') + 'Личные деньги: ' + (d.kind === 'buy' ? 'плачу ' : 'получаю ') + mln(d.sum) + '.');
    purseAdd(P, d.kind === 'buy' ? -d.sum : d.sum, d.t, S.clock); if (d.kind !== 'buy') P.stolen += d.sum; if (man) involve(P, man, d.t, d.kind === 'buy' ? 4 : 10); if (d.kind === 'buy' && d.b) { goalBonus(d.b); P.own.push({ id: d.id, g: 'door', t: d.t, x: d.text, pic: d.pic, b: d.b, up: 0, price: d.sum, at: S.clock }); } renderPending();
  }
  P.deals = P.deals.filter(x => x !== d); P.said = (P.said || []).concat([(yes ? 'согласился: ' : 'отказал: ') + d.t]).slice(-6);
}

/* ---------- те, кто знает ---------- */
const hushPrice = k => Math.max(.1, Math.round((.1 + k.n / 100 * 1.2) * 10) / 10);
function hush(id) { const P = purseNow(), k = P.know.find(x => x.id === id), c = k && hushPrice(k); if (moneyShut() || !k || k.did === S.turn || P.sum < c) return; k.did = S.turn; k.n = Math.max(0, k.n - 45); purseAdd(P, -c, 'За молчание: ' + npcOf(id).name, S.clock); remember(id, 'Сарр дал мне ' + mln(c) + ' за молчание.'); }
const KNOW_ORDER = { scare: ['Пригрозить', n => 'Тайно напомнить человеку, чем для него кончится болтовня обо мне. Кому: ' + n + '.'], away: ['Отослать', n => 'Отправить подальше от Дакара и от газет человека, который слишком много знает. Кого: ' + n + '.'] };
function knowOrder(id, k) { const n = npcOf(id); if (moneyShut() || !n) return; Object.keys(KNOW_ORDER).forEach(q => { const t = KNOW_ORDER[q][1](n.name); if (q !== k && inOrders(t)) orderFlip(t); }); orderFlip(KNOW_ORDER[k][1](n.name)); }
/* тот, кто ищет правду: три ответа, итог решает ведущий */
const DIG_WAYS = { pay: { t: 'Заплатить', ic: 'treasury' }, press: { t: 'Заставить замолчать', ic: 'police' }, blame: { t: 'Подставить другого', ic: 'rumor' } };
const DIG_PAY = 1, digPicked = P => P.dig && P.dig.ways.find(w => inOrders(w.order));
function digWay(w) {
  const P = purseNow(); if (moneyShut() || !P.dig) return; const was = digPicked(P); if (was) orderFlip(was.order);
  if (was !== w && !(w.k === 'pay' && P.sum < DIG_PAY) && orderFlip(w.order) && w.k === 'pay') { purseAdd(P, -DIG_PAY, 'Заплачено: ' + P.dig.who, S.clock); P.hold.push({ text: w.order, sum: DIG_PAY }); } holdCheck(P);
}
function digStart(P, x, at) {
  const id = aliveNpc(x.id) ? x.id : '', who = id ? npcOf(id).name : cut(x.who, 60), why = cut(x.why, 240); if (!who || !why || P.dig) return;
  const own = { pay: ['Взять деньги он может, а может и показать их всем.', 'Тайно заплатить, чтобы этот человек перестал искать мои деньги: ' + who + '.'], press: ['Испуганные люди молчат. Или уезжают и говорят оттуда.', 'Заставить замолчать того, кто ищет мои деньги: ' + who + '.'], blame: ['Кто-то ответит за чужое.', 'Подбросить бумаги, по которым деньги брал другой человек, и дать их найти: ' + who + '.'] };
  P.dig = { id, who, why, got: 10, at, ways: Object.keys(DIG_WAYS).map(k => { const w = x[k] && cut(x[k].x, 180) && cut(x[k].order, 230) ? [cut(x[k].x, 180), cut(x[k].order, 230)] : own[k]; return { k, x: w[0], order: str(w[1], 240) }; }) };
  digEvent(P.dig, at);
}

/* ---------- ход ---------- */
function applyPurse(u, from, at) {
  const P = purseNow(), w = Math.min(31, Math.max(0, goalDays(from, at))) / 7, skill = seatSkill('purse'), dig = P.dig, asked = !!digPicked(P); u = u && typeof u === 'object' ? u : {}; holdCheck(P, true);
  if (rulerOut()) return purseOusted(P, at);
  let got = 0; const hit = {};
  P.schemes = P.schemes.filter(x => { if (aliveNpc(x.who)) return true; P.log.push({ at, d: 0, why: 'Схема встала, человека больше нет: ' + schemeOf(x.id).t }); return false; });
  P.schemes.forEach(x => { const s = schemeOf(x.id), k = SWING[x.lvl], g = s.in * schemeK(x) * w * (1 + .08 * skill); got += g; x.got = Math.round(((x.got || 0) + g) * 100) / 100; involve(P, x.who, s.t, s.tr * schemeN(x) * .8 * w * (1 - .07 * skill) * (hasOwn(P, 'trade') ? .7 : 1)); Object.keys(s.hit).forEach(m => { hit[m] = (hit[m] || 0) + s.hit[m] * k.k * w; }); });
  /* кто больше не замешан, понемногу успокаивается */
  P.know = P.know.filter(k => aliveNpc(k.id)); P.know.forEach(k => { if (!P.schemes.some(x => x.who === k.id)) k.n = Math.max(0, k.n - 2 * w); });
  P.acc = P.acc || {}; const give = {}; Object.keys(hit).forEach(k => { const a = (P.acc[k] || 0) + hit[k], n = Math.floor(a * 10 + 1e-6) / 10; P.acc[k] = a - n; if (n > 0) give[k] = -n; }); goalBonus(give);
  if (got) { P.stolen += got; purseAdd(P, got, 'Доход со схем', at); }
  const up = P.own.reduce((n, o) => n + (o.up || 0), 0) * w; if (up) { if (up < 0 && P.sum + up < 0) unpaid(P, at); else purseAdd(P, up, up > 0 ? 'Доход с имущества' : 'Содержание имущества', at); }
  if (+u.d) purseAdd(P, clamp(+u.d, -200, 10), u.why || (+u.d > 0 ? 'Поступление' : 'Расход'), at);
  (Array.isArray(u.know) ? u.know : []).slice(0, 5).forEach(x => { if (!x || !aliveNpc(x.id)) return; const k = P.know.find(q => q.id === x.id), why = cut(x.why, 160); if (!k && !(cut(x.what, 60))) return; if (!k) involve(P, x.id, cut(x.what, 60), clamp(+x.d || 10, 0, 40)); else k.n = clamp(k.n + clamp(+x.d || 0, -50, 40), 0, 100); if (why) P.know.find(q => q.id === x.id).note = why; });
  (Array.isArray(u.lost) ? u.lost : []).slice(0, 2).forEach(x => { const o = x && P.own.find(o => o.id === x.id), c = x && P.schemes.find(s => s.id === x.id), why = cut(x && x.why, 160); if (!why) return; if (o) { P.own = P.own.filter(q => q !== o); goalBonus(minus(o.b)); P.log.push({ at, d: 0, why: o.t + ': ' + why }); } else if (c) { P.schemes = P.schemes.filter(q => q !== c); P.log.push({ at, d: 0, why: schemeOf(c.id).t + ': ' + why }); } });
  /* сделки: ждут ответа, потом уходят */
  P.deals = P.deals.filter(d => goalDays(d.at, at) <= 30 && !(d.until && at.slice(0, 10) > d.until)); const shot = (x, t, text) => { const pid = pictureId(x.pic); return wantPic(x.find, PHOTOS[pid] ? pid : goalPhoto({ title: t, text, at }, P.deals)); };
  const d = u.deal && typeof u.deal === 'object' ? u.deal : null;
  if (d && P.deals.length < 3 && cut(d.t, 60) && cut(d.text, 300) && +d.sum > 0) { const t = cut(d.t, 60), text = cut(d.text, 300); P.deals.push({ id: 'd' + S.turn + '_' + P.deals.length, t, text, by: aliveNpc(d.by) ? d.by : undefined, who: cut(d.who, 80), kind: d.kind === 'buy' ? 'buy' : 'take', sum: Math.round(clamp(+d.sum, .1, 40) * 10) / 10, b: d.kind === 'buy' && d.gives ? fitBonus(d.gives, clamp(Math.round(+d.sum), 1, 10), 'support') : undefined, until: /^\d{4}-\d\d-\d\d$/.test(d.until || '') && d.until > at.slice(0, 10) ? d.until : undefined, pic: shot(d, t, text), at }); }
  /* схема, которую придумал ведущий */
  const c = u.scheme && typeof u.scheme === 'object' ? u.scheme : null; if (c && aliveNpc(c.by) && cut(c.t, 60) && cut(c.text, 200) && (P.desk || []).length < SCHEME_DESK + 2) { const t = cut(c.t, 60), hk = Object.keys(c.hit || {}).filter(k => GOAL_CAP[k])[0] || 'treasury', id = 'm' + S.turn; P.made = (P.made || []).filter(q => P.schemes.some(x => x.id === q.id) || (P.desk || []).some(x => x.id === q.id)).concat([{ id, by: c.by, t, x: cut(c.text, 200), in: clamp(+c.in || .3, .1, .9), hit: { [hk]: clamp(Math.abs(+c.hit[hk]) || .4, .1, .9) }, tr: 3, pic: shot(c, t, c.text) }]); P.desk = [{ id, at }].concat(P.desk || []); }
  /* кто ищет правду */
  const risk = purseRisk(P), D = u.dig;
  if (dig) { if (D === null) { P.dig = null; P.log.push({ at, d: 0, why: 'Перестал искать: ' + dig.who }); } else { if (D && cut(D.why, 240)) dig.why = cut(D.why, 240); dig.got = clamp(dig.got + (D && isFinite(+D.got) ? clamp(+D.got - dig.got, -70, 45) : asked ? -45 : risk / 8 * w), 0, 100); if (dig.got <= 0) P.dig = null; } }
  else if (D && typeof D === 'object') { if (P.stolen > 0) digStart(P, D, at); } else if (risk >= 50 && P.stolen > 0 && Math.random() < risk / 100 * .3 * w && aliveNpc('gueye')) digStart(P, { id: 'gueye', why: 'Ходит по порту и рынкам и спрашивает, откуда у вас деньги.' }, at);
  P.log = P.log.slice(-30); schemeDesk(P, at);
  const mad = P.know.filter(k => k.n >= 95)[0];
  if (u.exposed && u.exposed.how && (risk >= 30 || P.dig) && P.stolen > 0) purseScandal(P, cut(u.exposed.how, 500), at);
  else if (P.dig && P.dig.got >= 100) purseScandal(P, P.dig.who + ' нашёл бумаги и показал их всем', at);
  else if (mad && Math.random() < .35 * w) purseScandal(P, npcOf(mad.id).name + ' больше не мог молчать и рассказал всё', at);
}
/* денег на содержание нет: первым уходит самое дорогое */
function unpaid(P, at) { const o = P.own.filter(o => o.up < 0).sort((a, b) => a.up - b.up)[0]; if (!o) return; P.own = P.own.filter(x => x !== o); goalBonus(minus(o.b)); P.log.push({ at, d: 0, why: 'Нечем платить, потеряно: ' + o.t }); }
function loseOwn(P, keep) { const L = P.own.filter(o => !keep.includes(thing(o).g)); L.forEach(o => goalBonus(minus(o.b))); P.own = P.own.filter(o => !L.includes(o)); return L.map(o => o.t); }
function purseOusted(P, at) {
  P.schemes = []; P.deals = []; if (!P.sum && !P.own.length) return; const keep = hasOwn(P, 'swiss') ? P.sum : 0, L = P.own.filter(o => thing(o).g !== 'exit').map(o => o.t); P.own = P.own.filter(o => thing(o).g === 'exit');
  if (P.sum) P.log.push({ at, d: -P.sum, why: keep ? 'Швейцарский счёт остался у вас' : 'Новая власть забрала ваши деньги' }); if (L.length) P.log.push({ at, d: 0, why: 'Отобрали: ' + L.join(', ') }); P.sum = 0; if (keep) goalBonus({ treasury: keep });
}
function purseScandal(P, how, at) {
  const k = Math.min(1, P.stolen / 15), hit = { support: -Math.round(12 + 18 * k), stability: -Math.round(10 + 14 * k), army: -Math.round(4 + 8 * k) }, lost = P.sum * (hasOwn(P, 'swiss') ? .15 : .6), things = loseOwn(P, ['exit', 'folk']); if (P.schemes.some(x => x.cov === 'kin')) hit.support -= 5;
  /* тайные деньги бьют и по образу, и по характеру */
  { const I = imageNow(), g = imageOf(I.id); if (g) { const d = g.id === 'judge' || g.id === 'friend' ? -30 : -18; I.bond = clamp((I.bond || 0) + d, -45, 45); I.log = (I.log || []).concat([{ at, d, why: 'Все узнали о тайных деньгах' }]).slice(-8); } charShift({ word: -15, give: -10 }, 'Тайные деньги раскрыли', at); imagePay(); }
  goalBonus(hit); purseAdd(P, -lost, 'Забрали после раскрытия', at); P.schemes = []; P.deals = []; P.know = []; P.dig = null; P.stolen = 0; P.scandal = at; const m = seatMan('purse'), n = m && npcOf(m.id);
  queueEvent({ t: at, pic: 'news', title: 'Ваши тайные деньги раскрыты', text: how.replace(/([^.!?])$/, '$1.') + ' Поддержка −' + -hit.support + ', стабильность −' + -hit.stability + ', дух войск −' + -hit.army + '. Потеряно ' + mln(lost) + (things.length ? '. Отобрали: ' + things.join(', ') : '') + '.',
    options: [{ label: 'Признаться и извиниться', x: 'Многие простят того, кто сказал сам. Офицеры сочтут это слабостью.', fx: { support: 5, army: -3 } }, { label: 'Всё отрицать', x: 'Чиновники успокоятся: дело закрыто. На улице вам не поверят.', fx: { stability: 3, support: -3 } }, { label: n ? 'Объявить виновным: ' + n.name : 'Объявить виновным другого', x: 'Часть людей поверит. Ваши люди увидят, что вы можете сдать любого из них.', fx: { support: 3, stability: -3 } }] });
}
/* для ведущего */
function purseCtx() {
  const P = purseNow(), D = P.dig; if (!P.sum && !P.schemes.length && !P.own.length && !P.deals.length && !P.know.length) return { сумма_млн: 0 };
  return { сумма_млн: P.sum, взято_нечестно_млн: Math.round(P.stolen * 10) / 10, близко_ли_раскрытие_0_100: purseRisk(P), схемы: P.schemes.map(x => x.id + ' ' + schemeOf(x.id).t + '; ведёт ' + x.who + '; берут ' + SWING[x.lvl].t.toLowerCase() + '; прячут: ' + COVERS[x.cov || 'none'].t.toLowerCase() + '; доля того, кто ведёт: ' + SHARES[x.cut || 2].t.toLowerCase() + '; с ' + x.since.slice(0, 10)),
    кто_знает: P.know.map(k => k.id + ' ' + npcOf(k.id).name + ': ' + k.what.join(', ') + '; нервы ' + Math.round(k.n) + ' (' + NERVE[nerveLvl(k.n)][1].toLowerCase() + ')'), ищет_правду: D ? { кто: (D.id ? D.id + ' ' : '') + D.who, почему: D.why, нашёл_0_100: Math.round(D.got) } : undefined,
    тайные_дела: (P.ops || []).slice(-6).map(o => o.at.slice(0, 10) + ' ' + o.t + (o.who ? ', ' + o.who : '') + '; через ' + o.via + '; ' + mln(o.sum)), имущество: P.own.map(o => o.id + ' ' + o.t + ': ' + thing(o).x), ждут_ответа: P.deals.map(d => d.t), прошлые_сделки: P.said, раскрывали: P.scandal ? P.scandal.slice(0, 10) : undefined };
}

/* ---------- экран: всё на одном листе ---------- */
let cashOpen = '';
const cashAct = fn => { fn(); rerender(); };
const perWeek = (n, who) => (n > 0 ? '+' : '−') + mln(Math.abs(n)) + ' в неделю' + (who || '');
let cashTab = 'safe';
const CASH_TABS = [['safe', 'Тайник', 'treasury'], ['in', 'Доходы', 'harvest'], ['ops', 'Тайные дела', 'intel'], ['own', 'Имущество', 'town'], ['men', 'Люди', 'people']];
function viewPurse(v) {
  const P = purseNow(); holdCheck(P); const nav = el('nav', 'subtabs'); v.append(nav);
  const N = { in: deskSchemes(P).length + P.deals.length, men: P.know.filter(k => aliveNpc(k.id) && nerveLvl(k.n) === 2).length + (P.dig ? 1 : 0) };
  CASH_TABS.forEach(([k, t, ic]) => { const b = el('button', k === cashTab ? 'on' : ''); b.type = 'button'; b.innerHTML = Ic(ic); b.append(el('span', '', t)); if (N[k]) b.append(el('em', '', String(N[k]))); b.onclick = () => { cashTab = k; renderLand(); $('#landv').scrollTop = 0; }; nav.append(b); });
  ({ safe: cashSafe, in: schemesBox, ops: opsBox, own: shopBox, men: cashMen })[cashTab](v, P);
}
function cashSafe(v, P) {
  const top = el('div', 'p-top'), f = el('section', 'p-flow'), row = (t, n, go) => { const b = el('button', ''); b.type = 'button'; b.append(el('span', '', t), el('b', n < 0 ? 'dn' : n > 0 ? 'up' : '', n ? perWeek(n) : 'ничего')); b.onclick = () => { cashTab = go; renderLand(); }; f.append(b); };
  const inc = P.schemes.reduce((n, x) => n + schemeOf(x.id).in * schemeK(x), 0) * (1 + .08 * seatSkill('purse')), good = P.own.reduce((n, o) => n + Math.max(0, o.up || 0), 0), cost = P.own.reduce((n, o) => n + Math.min(0, o.up || 0), 0), risk = purseRisk(P), m = seatMan('purse');
  f.append(el('h3', 'me-h', 'Откуда и куда')); row('Тайные доходы', inc, 'in'); row('Честный доход с имущества', good, 'own'); row('Содержание имущества', cost, 'own');
  const r = el('button', 'p-risk r' + (risk < 25 ? 0 : risk < 50 ? 1 : 2)); r.type = 'button'; r.append(el('span', '', 'Раскроют ли вас'), el('b', '', risk < 10 ? 'пока не за что' : risk < 25 ? 'вряд ли' : risk < 50 ? 'могут' : risk < 75 ? 'скорее всего' : 'вот-вот')); r.onclick = () => { cashTab = 'men'; renderLand(); }; f.append(r);
  const k = el('button', ''); k.type = 'button'; k.append(el('span', '', 'Личный казначей'), el('b', '', m ? npcOf(m.id).name : 'никого')); k.onclick = () => { cabTab = 'circle'; seatOpen = 'purse'; renderLand(); }; f.append(k); top.append(safeBox(P), f); v.append(top); logBox(v, P);
}
function cashMen(v, P) { if (P.dig) v.append(digBox(P)); v.append(knowList(P)); payBox(v, P); }
/* тайные дела: слева что сделать, под выбранным — как именно */
let opTab = 'war';
function opsBox(v, P) {
  const nav = el('div', 'p-pills'); v.append(nav); OP_GROUPS.forEach(([k, t, ic]) => { const b = el('button', k === opTab ? 'on' : ''); b.type = 'button'; b.innerHTML = Ic(ic); b.append(el('span', '', t)); b.onclick = () => { opTab = k; opNow = null; renderLand(); }; nav.append(b); });
  if (!moneyShut()) v.append(ownBox('Задумайте своё тайное дело: что, через кого и за сколько', 'Поручить', t => { if (addOrder('Тайно, на деньги из моего тайника: ' + t)) { renderPending(); save(); rerender(); } }, S.pending.length >= 12)); S.pending.filter(p => /^Тайно, на деньги из моего тайника: /.test(p.text)).forEach(p => v.append(el('p', 'me-text', 'Уйдёт со следующим ходом: ' + p.text.replace(/^[^:]+: /, ''))));
  const g = el('div', 'p-ops'); v.append(g);
  OPS.filter(o => o.g === opTab).forEach(o => { const on = opNow && opNow.id === o.id, d = el('article', 'p-op' + (on ? ' on' : '')), t = el('div', 'p-opt'), b = el('button', 'p-oph'); b.type = 'button'; b.setAttribute('aria-expanded', !!on); const h = el('span'); h.append(el('b', '', o.t), el('small', '', o.x), el('em', '', 'от ' + mln(o.s[0]))); b.append(picEl(o.pic), h); b.onclick = () => { opNow = on ? null : { id: o.id, size: 0, who: '', via: '' }; renderLand(); }; d.append(b); if (on) d.append(opForm(o, P)); g.append(d); });
  const L = (P.ops || []).slice().reverse(); if (L.length) { const s = meHead(v, 'Что вы уже затевали'); L.slice(0, 6).forEach(x => { const q = (S.orders_log || []).find(l => l.text === x.text), wait = S.pending.some(l => l.text === x.text); if (q || wait) s.append(repOrder({ text: x.t + (x.who ? ': ' + x.who : ''), status: wait ? 'уйдёт со следующим ходом' : q.status, note: wait ? 'Через кого: ' + npcOf(x.via).name + '. Отменить можно в «Приказах».' : q.note, cls: wait ? 'mid' : q.cls, since: x.at })); }); }
}
function opForm(o, P) {
  const q = opNow, f = el('div', 'p-of'), line = (k, b) => { const d = el('div', 'p-ol'); d.append(el('span', '', k), b); f.append(d); }, pick = (txt, title, items, cb) => { const b = el('button', 'p-pk' + (txt ? ' on' : '')); b.type = 'button'; const id = txt && Object.keys(S.world_truth.npcs).find(i => npcOf(i).name === txt); if (id) b.append(framed(id, txt, 'sm')); b.append(el('span', '', txt || 'Выбрать')); b.onclick = e => { e.stopPropagation(); pickList(b, title, items(), x => { cb(x); renderLand(); }); }; return b; };
  if (o.who) line(o.w || 'Кого', pick(q.who, o.w || 'Кого', () => opPick(o.who), x => { q.who = x; }));
  line('Через кого', pick(q.via && npcOf(q.via) ? npcOf(q.via).name : '', 'Через кого', () => Object.keys(S.world_truth.npcs).filter(id => id !== 'sarr' && aliveNpc(id) && ['own', 'net'].includes(grpOf(id)) && npcOf(id).name !== q.who).sort((a, b) => (SEATS.some(s => (seatMan(s.id) || {}).id === b) ? 1 : 0) - (SEATS.some(s => (seatMan(s.id) || {}).id === a) ? 1 : 0)).map(personItem), x => { q.via = x; }));
  const sw = el('div', 'p-sw'); o.s.forEach((n, i) => { const b = el('button', i === q.size ? 'on' : '', OP_SIZE[i] + ', ' + mln(n)); b.type = 'button'; b.setAttribute('aria-pressed', i === q.size); b.onclick = () => { q.size = i; renderLand(); }; sw.append(b); }); line('Сколько', sw);
  const go = mBtn('me-go', 'Начать дело', () => cashAct(opGo)); go.disabled = !opReady(o, q); const a = el('div', 'me-act'); a.append(go); if (P.sum < o.s[q.size]) a.append(el('span', 'p-lack', 'В тайнике только ' + mln(P.sum))); f.append(a); return f;
}
/* тайник: сколько есть, сколько приходит, взять из казны */
function safeBox(P) {
  const a = el('section', 'p-sum'), inc = weekIn(P), M = S.player_known.metrics, act = el('div', 'p-act'), c = clerk(); a.append(el('small', '', 'В вашем тайнике'), el('b', '', mln(P.sum))); if (Math.abs(inc) >= .005) a.append(el('span', inc < 0 ? 'dn' : '', perWeek(inc)));
  [[1, 'Взять 1 млн из казны'], [5, 'Взять 5 млн'], [-1, 'Вернуть 1 млн']].forEach(([n, t]) => { const x = mBtn('me-no', t, () => cashAct(() => purseTake(n))); x.disabled = moneyShut() || (n > 0 ? (M.treasury || 0) < n : P.sum < -n); act.append(x); }); a.append(act);
  if (c) { const m = el('p', 'p-clerk'); m.append(framed(c, npcOf(c).name, 'sm'), el('span', '', 'Бумаги казны проводит ' + npcOf(c).name)); a.append(m); } return a;
}
/* кто может выдать: лица, щелчок открывает, что можно сделать */
function knowList(P) {
  const s = el('section', 'p-know'), L = P.know.filter(k => aliveNpc(k.id)).sort((a, b) => b.n - a.n); s.append(el('h3', 'me-h', 'Кто может вас выдать')); if (!L.length) { s.append(el('p', 'me-text', 'Никто ничего не знает.')); return s; }
  L.forEach(k => {
    const n = npcOf(k.id), l = nerveLvl(k.n), on = cashOpen === k.id, d = el('div', 'p-kn l' + l + (on ? ' on' : '')), b = el('button'), t = el('span'), bar = el('i', 'p-nerve'), f = el('i'); b.type = 'button'; b.setAttribute('aria-expanded', on); b.onclick = () => { cashOpen = on ? '' : k.id; renderLand(); };
    f.style.width = Math.max(3, k.n) + '%'; bar.append(f); t.append(el('b', '', n.name), el('small', '', k.what.join(', '))); b.append(framed(k.id, n.name, 'sm'), t, el('em', '', NERVE[l][1]), bar); d.append(b);
    if (on) { const a = el('div', 'me-act'), h = mBtn('me-go', k.did === S.turn ? 'Заплачено' : 'Дать ' + mln(hushPrice(k)), () => cashAct(() => hush(k.id))); h.disabled = moneyShut() || k.did === S.turn || P.sum < hushPrice(k); if (k.note) d.append(el('p', '', k.note)); a.append(h, mBtn('me-no', 'Поговорить', () => talkTo(k.id))); Object.keys(KNOW_ORDER).forEach(q => { const o = inOrders(KNOW_ORDER[q][1](n.name)), x = mBtn('me-no' + (o ? ' on' : ''), o ? 'В приказах' : KNOW_ORDER[q][0], () => cashAct(() => knowOrder(k.id, q))); x.disabled = moneyShut(); a.append(x); }); d.append(a); }
    s.append(d);
  }); return s;
}
/* тот, кто ищет: кто он, сколько нашёл, три ответа */
function digBox(P) {
  const D = P.dig, pick = digPicked(P), s = el('section', 'o-foe p-dig'), h = el('div', 'o-fh'), t = el('div'), g = el('div', 'o-ways'), tug = el('div', 'o-way'), us = el('i', 'them'); if (D.id && aliveNpc(D.id)) h.append(framed(D.id, D.who, 'xl')); us.style.width = Math.max(4, D.got) + '%'; tug.append(us);
  t.append(el('span', 'o-k', 'Ищет ваши деньги'), el('b', '', D.who), el('p', '', D.why), tug, el('span', 'o-k', 'Нашёл ' + Math.round(D.got) + '% того, что нужно')); h.append(t); s.append(h);
  D.ways.forEach(w => { const W = DIG_WAYS[w.k], b = el('button', w === pick ? 'on' : ''), hd = el('span', 'o-wt'); b.type = 'button'; hd.innerHTML = Ic(W.ic); hd.append(el('b', '', W.t + (w.k === 'pay' ? ' ' + mln(DIG_PAY) : ''))); b.append(hd, el('p', '', w.x)); if (w === pick) b.append(el('em', '', 'В приказах')); b.disabled = moneyShut() || w.k === 'pay' && w !== pick && P.sum < DIG_PAY; b.setAttribute('aria-pressed', w === pick); b.onclick = () => cashAct(() => digWay(w)); g.append(b); }); s.append(g); return s;
}
/* что получаете вы и что теряет страна */
function schemeNums(s, lvl, x) { const k = SWING[lvl], d = el('div', 'p-eff'), row = (a, c, t) => { const r = el('div'); r.append(el('span', '', a), el('b', c, t)); d.append(r); }, m = Object.keys(s.hit)[0], n = Math.round(s.hit[m] * k.k * 100) / 100; row('Вам', 'up', '+' + mln(s.in * (x ? schemeK(x) : k.k * SHARES[2].k))); row(GOAL_METRIC[m], 'dn', '−' + (m === 'treasury' ? mln(n) : String(n).replace('.', ','))); d.append(el('small', '', 'в неделю')); return d; }
function schemesBox(v, P) {
  const s0 = P.schemes.length ? meHead(v, 'Ваши дела') : null, run = el('div', 'p-in run'), s = meHead(v, 'Вам предлагают'), g = el('div', 'p-in'), off = deskSchemes(P); if (s0) s0.append(run); s.append(g);
  P.schemes.forEach(x => {
    const c = schemeOf(x.id), n = npcOf(x.who), d = el('article', 'p-sc on'), t = el('div', 'p-sct'), sw = el('div', 'p-sw'), f = el('div', 'me-act'); t.append(el('b', '', c.t), el('small', '', n.name + '. Принёс ' + mln(x.got || 0)), schemeNums(c, x.lvl, x));
    [1, 2, 3].forEach(i => { const b = el('button', i === x.lvl ? 'on' : '', SWING[i].t); b.type = 'button'; b.disabled = moneyShut(); b.setAttribute('aria-pressed', i === x.lvl); b.onclick = () => cashAct(() => schemeSet(x.id, x.who, i)); sw.append(b); }); const dial = (k, L, cur, set, note) => { const w = el('div', 'p-dial'), r = el('div', 'p-sw'); L.forEach(([i, n]) => { const b = el('button', i === cur ? 'on' : '', n.t + (n.price && !(x.paid || {})[i] ? ', ' + mln(n.price) : '')); b.type = 'button'; b.disabled = moneyShut() || !!(n.price && !(x.paid || {})[i] && P.sum < n.price); b.setAttribute('aria-pressed', i === cur); b.onclick = () => cashAct(() => set(i)); r.append(b); }); w.append(el('span', '', k), r, el('small', '', note)); return w; }; const D1 = dial('Как прятать', Object.keys(COVERS).map(k => [k, COVERS[k]]), x.cov || 'none', i => schemeCover(x.id, i), COVERS[x.cov || 'none'].x), D2 = dial('Доля вашего человека', [1, 2, 3].map(i => [i, SHARES[i]]), x.cut || 2, i => schemeShare(x.id, i), SHARES[x.cut || 2].x), D0 = el('div', 'p-dial'), kn = P.know.find(k => k.id === x.who); D0.append(el('span', '', 'Сколько брать'), sw); if (kn) t.append(el('span', 'p-nv l' + nerveLvl(kn.n), n.name.split(' ')[0] + ': ' + NERVE[nerveLvl(kn.n)][1].toLowerCase())); const stop = mBtn('me-no', 'Остановить', () => cashAct(() => schemeStop(x.id))); stop.disabled = moneyShut(); f.append(stop); t.append(D0, D1, D2, f); d.append(picEl(c.pic), framed(x.who, n.name), t); run.append(d);
  });
  P.deals.forEach(q => {
    const id = q.by && aliveNpc(q.by) ? q.by : '', d = el('article', 'p-sc'), t = el('div', 'p-sct'), a = el('div', 'me-act'), go = mBtn('me-go', 'Согласиться', () => cashAct(() => takeDeal(q.id, true))), no = mBtn('me-no', 'Отказать', () => cashAct(() => takeDeal(q.id, false))); go.disabled = moneyShut() || q.kind === 'buy' && P.sum < q.sum; no.disabled = moneyShut();
    t.append(el('b', '', q.t), el('small', '', [q.who || id && npcOf(id).name, q.until && 'ждёт до ' + fmtDate(q.until + 'T12:00:00.000Z')].filter(Boolean).join(', ')), el('p', '', q.text), el('span', 'p-ds ' + q.kind, (q.kind === 'buy' ? 'Просит ' : 'Даёт ') + mln(q.sum) + ' один раз')); if (q.b) t.append(effRow(q.b)); a.append(go, no); t.append(a); d.append(picEl(q.pic)); if (id) d.append(framed(id, npcOf(id).name)); d.append(t); g.append(d);
  });
  off.forEach(c => { const n = npcOf(c.by), d = el('article', 'p-sc'), t = el('div', 'p-sct'), a = el('div', 'me-act'), go = mBtn('me-go', 'Согласиться', () => cashAct(() => schemeSet(c.id, c.by, 2))), no = mBtn('me-no', 'Отказать', () => cashAct(() => schemeNo(c.id))); go.disabled = no.disabled = moneyShut(); t.append(el('b', '', c.t), el('small', '', 'Предлагает ' + n.name + ', ' + n.role), el('p', '', c.x), schemeNums(c, 2)); a.append(go, no); t.append(a); d.append(picEl(c.pic), framed(c.by, n.name), t); g.append(d); });
  if (!g.childElementCount) s.append(el('p', 'me-text', 'Сейчас никто ничего не предлагает.'));
}
/* на что потратить: четыре причины, открыта одна */
let shopTab = 'pow';
function shopBox(v, P) {
  const tabs = el('div', 'p-why'), g = el('div', 'p-cols'); v.append(tabs, g);
  BUY_GROUPS.forEach(([k, name]) => { const L = BUYS.filter(b => b.g === k), n = L.filter(b => hasOwn(P, b.id)).length, b = el('button', k === shopTab ? 'on' : ''); b.type = 'button'; b.setAttribute('aria-pressed', k === shopTab); b.append(picEl(L[0].pic), el('b', '', name)); if (n) b.append(el('em', '', 'Ваше: ' + n)); b.onclick = () => { shopTab = k; renderLand(); }; tabs.append(b); });
  BUYS.filter(b => b.g === shopTab).forEach(b => g.append(buyRow(P, b, P.own.find(o => o.id === b.id))));
  const D = P.own.filter(o => o.g === 'door'); if (D.length) { const q = meHead(v, 'Что вам открыли деньги'), l = el('div', 'g-take'); q.append(l); D.forEach(o => { const r = el('div', 'g-row'), t = el('div'); t.append(el('b', '', o.t), el('small', '', o.x), effRow(o.b)); r.append(picEl(o.pic), t); l.append(r); }); }
}
function buyRow(P, b, o) {
  const d = el('article', 'p-it' + (o ? ' on' : '')), t = el('div'), e = el('span', 'me-eff'), x = o ? mBtn('me-no', 'Продать за ' + mln(o.turn === S.turn ? o.price : o.price / 2), () => cashAct(() => sellThing(b.id))) : mBtn('me-go', mln(b.price), () => cashAct(() => buyThing(b.id))); x.disabled = moneyShut() || !o && P.sum < b.price; if (!o) x.setAttribute('aria-label', 'Купить: ' + b.t + ', ' + mln(b.price));
  Object.keys(b.b).forEach(k => e.append(el('span', 'up', GOAL_METRIC[k] + ' +' + b.b[k]))); if (b.up) e.append(el('span', b.up > 0 ? 'up' : 'dn', perWeek(b.up))); t.append(el('b', '', b.t), el('p', '', b.x)); if (e.childElementCount) t.append(e); if ((b.tr || 0) >= 6) t.append(el('small', '', 'Бросается в глаза')); if (o && USES[b.id]) { const w = useWait(o), on = inOrders(USES[b.id][1]), y = mBtn('me-go' + (on ? ' on' : ''), on ? 'В приказах' : w ? USES[b.id][0] + ': через ' + w + ' ' + (w % 10 === 1 && w % 100 !== 11 ? 'день' : w % 10 > 1 && w % 10 < 5 && (w % 100 < 10 || w % 100 > 20) ? 'дня' : 'дней') : USES[b.id][0], () => cashAct(() => useThing(b.id))); y.disabled = moneyShut() || !!w; t.append(y); } t.append(x); d.append(picEl(b.pic), t); return d;
}
/* заплатить любому человеку: одной строкой */
const PAY_WHY = ['за молчание', 'за честные сведения', 'за верность', 'чтобы уехал из страны', 'чтобы помирился со мной'];
function payBox(v, P) {
  if (moneyShut()) return; const s = meHead(v, 'Заплатить человеку'), f = el('div', 'p-of p-paybox'), id = payBox.who && aliveNpc(payBox.who) ? payBox.who : '', line = (k, b) => { const d = el('div', 'p-ol'); d.append(el('span', '', k), b); f.append(d); }; s.append(f);
  const w = el('button', 'p-pk' + (id ? ' on' : '')); w.type = 'button'; if (id) w.append(framed(id, npcOf(id).name, 'sm')); w.append(el('span', '', id ? npcOf(id).name : 'Выбрать')); w.onclick = e => { e.stopPropagation(); const G = { own: 'Свои', net: "L'Unité", enemy: 'Люди Диа', foreign: 'Иностранцы' }; pickList(w, 'Кому', Object.keys(G).flatMap(g => rosterList().filter(p => p.id && p.id !== 'sarr' && aliveNpc(p.id) && grpOf(p.id) === g).map(p => Object.assign(personItem(p.id), { g: G[g] }))), x => { payBox.who = x; renderLand(); }); }; line('Кому', w);
  const am = el('div', 'p-chips'); [.1, .3, 1, 3, 5, 10].forEach(n => { const b = el('button', payBox.sum === n ? 'on' : '', mln(n)); b.type = 'button'; b.disabled = P.sum < n; b.onclick = () => { payBox.sum = n; renderLand(); }; am.append(b); }); line('Сколько', am);
  const wy = el('div', 'p-chips'), i = el('input'); PAY_WHY.forEach(t => { const b = el('button', payBox.why === t ? 'on' : '', t.charAt(0).toUpperCase() + t.slice(1)); b.type = 'button'; b.onclick = () => { payBox.why = t; renderLand(); }; wy.append(b); }); i.type = 'text'; i.maxLength = 110; i.placeholder = 'Или своими словами'; i.setAttribute('aria-label', 'За что'); i.value = PAY_WHY.includes(payBox.why) ? '' : payBox.why || ''; wy.append(i); line('За что', wy);
  const go = mBtn('me-go', 'Заплатить', () => { if (payPerson(id, payBox.sum, payBox.why)) { payBox.why = payBox.who = ''; payBox.sum = 0; } rerender(); }), chk = () => { go.disabled = !id || !(payBox.sum > 0) || P.sum < payBox.sum || !cut(payBox.why, 110); }; i.oninput = () => { payBox.why = i.value; chk(); }; chk(); const a = el('div', 'me-act'); a.append(go); if (P.sum < .1) a.append(el('span', 'p-lack', 'В тайнике пусто')); f.append(a);
}
function logBox(v, P) { const L = P.log.slice(-8).reverse(); if (!L.length) return; const s = meHead(v, 'Что было с деньгами'), o = el('div', 'p-log'); L.forEach(x => { const d = el('div'); d.append(el('time', '', fmtDate(x.at)), el('span', '', x.why), el('b', x.d < 0 ? 'dn' : 'up', x.d ? (x.d > 0 ? '+' : '−') + mln(Math.abs(x.d)) : '')); o.append(d); }); s.append(o); }
function folkGrid(ids, fn, on) { const g = el('div', 'c-folk'); ids.forEach(id => { const p = npcOf(id), x = el('button', 'c-man' + (on === id ? ' on' : '')), t = el('span'); x.type = 'button'; t.append(el('b', '', p.name), el('small', '', p.role || '')); const sd = sideTag(id); if (sd) t.append(sd); x.append(framed(id, p.name), t); x.onclick = () => fn(id); g.append(x); }); return g; }

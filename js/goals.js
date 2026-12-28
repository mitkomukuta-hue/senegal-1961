'use strict';
/* ============================================================
   goals.js — цели Сарра. Главная цель одна и огромная: четыре этапа,
   годы пути. Дополнительных много, они жёстко разделены по шести
   разделам, в каждом можно вести не больше SEC_MAX. Одни цели мешают
   другим (not): вместе их не взять. Отменить выбор можно только до
   следующего хода (turn === S.turn), потом цель остаётся.
   Прогресс ведёт ведущий (поле "goals" в ответе на ход), бонусы
   считает код. Ведущий добавляет свои цели (state 'offer') и убирает
   потерявшие смысл (off).
   Всё лежит в world_truth.state.goals:
   { v:2, main:{id,since,turn,progress,note,log,paid}, side:[{id,sec,title,text,done,pic,reward,state,turn,progress,note,log,until,at}], past:[...], off:[id] }
   ============================================================ */
const GOAL_METRIC = { treasury: 'Казна', support: 'Поддержка', stability: 'Стабильность', army: 'Армия' };
/* now — с первого хода после выбора; week — каждую неделю; win — за победу; perk — что меняется у людей (учитывает ведущий);
   st — четыре этапа [название, когда пройден]; not — какие дополнительные цели ей мешают */
const MAIN_GOALS = [
  { id: 'unite', t: 'Объединить Африку', pic: '150', x: 'Одна страна от Дакара до Найроби, созданная по согласию. Границы, которые чертили в Европе, исчезнут.',
    now: { support: 5 }, week: { stability: .5 }, win: { support: 20, stability: 15 }, perk: 'Африканские правители охотнее принимают ваших послов и соглашаются на встречи',
    st: [['Первый союзник', 'одна независимая страна Африки подписала с Сенегалом договор о едином государстве'], ['Союз Западной Африки', 'не меньше пяти стран живут с общей внешней политикой и общей армией'], ['Общая столица', 'работают общие правительство, парламент и деньги'], ['Единая Африка', 'большинство независимых стран Африки вошли в одно государство, и Сенегал в нём']] },
  { id: 'conquer', t: 'Захватить Африку', pic: '161', x: 'То же единство, но силой. Против вас будут соседи, бывшие хозяева колоний и обе великие державы.',
    now: { army: 7 }, week: { army: .7 }, win: { army: 25, treasury: 25 }, perk: 'Офицеры и добровольцы идут к вам охотнее, но соседи начинают вас бояться',
    st: [['Вся своя страна', 'в Сенегале нет областей под властью противника'], ['Первая чужая столица', 'под властью Дакара целиком хотя бы одна соседняя страна'], ['Хозяин Западной Африки', 'большая часть Западной Африки под властью Дакара'], ['Весь континент', 'большинство стран Африки захвачены или подчинились Дакару']] },
  { id: 'liberate', t: 'Изгнать колонизаторов из Африки', pic: 'kenya', not: ['d_france'], x: 'Алжир, Ангола, Мозамбик, Родезия и ещё десяток земель живут под чужой властью. Пока так, никто в Африке не свободен до конца.',
    now: { support: 6 }, week: { support: .5 }, win: { support: 25, army: 10 }, perk: 'Повстанцы и партии в колониях ищут встречи с вами и делятся сведениями',
    st: [['Чистый Дакар', 'в Сенегале не осталось чужих войск'], ['Штаб свободы', 'в Сенегале учатся, лечатся и получают помощь борцы из нескольких колоний'], ['Первая победа', 'хотя бы одна колония стала свободной при заметной помощи Сенегала'], ['Свободный континент', 'в Африке не осталось колоний']] },
  { id: 'third', t: 'Создать третью силу мира', pic: 'cuba3', x: 'Мир поделили Москва и Вашингтон. Соберите тех, кто не хочет быть ни с теми, ни с другими, и заставьте обе столицы считаться с вами.',
    now: { stability: 3, support: 3 }, week: { support: .5 }, win: { stability: 20, support: 15 }, perk: 'Страны Азии и Африки чаще зовут вас на встречи, а великие державы торгуются, а не приказывают',
    st: [['Вас слушают', 'Сенегал признан и сидит в Организации Объединённых Наций'], ['Свой круг', 'не меньше десяти стран голосуют и говорят вместе с Сенегалом'], ['Мировой посредник', 'Дакар помог остановить настоящую войну или большой кризис'], ['Третья сила', 'Москва и Вашингтон договариваются с союзом во главе с Дакаром как с равным']] },
  { id: 'rich', t: 'Сделать Сенегал самой богатой страной Африки', pic: 'v5022', x: 'Сейчас страна живёт одним арахисом и чужими деньгами. Дакар может стать главным портом, банком и заводом континента.',
    now: { treasury: 5 }, week: { treasury: 1 }, win: { treasury: 60, support: 15 }, perk: 'Купцы и заводчики сами приходят с предложениями и дают в долг дешевле',
    st: [['Казна без дыр', 'страна год живёт на свои доходы, жалованье платят вовремя'], ['Свои заводы', 'заводы и порт дают больше денег, чем арахис'], ['Главный порт Африки', 'через Дакар идёт торговля большей части Западной Африки'], ['Первое место', 'Сенегал богаче любой другой страны Африки']] },
  { id: 'plenty', t: 'Избавить Африку от голода и болезней', pic: 'c_vacc', x: 'Врачи, хлеб и чистая вода не только в Сенегале, а на всём континенте. Такого ещё никто не делал.',
    now: { support: 7 }, week: { support: .5 }, win: { support: 25, stability: 15 }, perk: 'Врачи и учителя из других стран приезжают к вам работать, деревни вам верят',
    st: [['Сытый Сенегал', 'в стране никто не голодает, есть запас на плохой год'], ['Врач в каждой области', 'больницы и прививки есть по всему Сенегалу'], ['Помощь соседям', 'сенегальские врачи и хлеб работают не меньше чем в пяти странах'], ['Африка без голода', 'на континенте нет большого голода, главные эпидемии остановлены']] },
  { id: 'bomb', t: 'Создать африканскую атомную бомбу', pic: 'atom2', x: 'В Сахаре её испытывает Франция. Если бомба будет у африканской страны, с ней станут говорить иначе. А могут и попытаться уничтожить.',
    now: { stability: 5 }, week: { army: .5 }, win: { army: 30, stability: 15 }, perk: 'Учёные и разведки разных стран начинают искать к вам дорогу, и не все они друзья',
    st: [['Свои учёные', 'на Сенегал работают физики и есть закрытая лаборатория'], ['Уран', 'есть надёжный источник урана, о котором не знают чужие'], ['Реактор', 'работает свой реактор'], ['Испытание', 'бомба взорвана на испытании, и мир это признал']] },
  { id: 'shadow', t: 'Править миром из тени', pic: 'e21_003', not: ['t_crush'], x: 'L\'Unité есть почти в каждой стране. Кто встанет во главе, сможет менять правительства, не выходя из дворца.',
    now: { stability: 4 }, week: { treasury: .7 }, win: { treasury: 50, stability: 15 }, perk: 'Люди сети чаще делятся с вами слухами и просят вашей помощи',
    st: [['Свой в Совете', 'Сарр сидит в Большом совете L\'Unité'], ['Глава сети', 'Большой совет или главы филиалов признали Сарра главой'], ['Свои правительства', 'не меньше трёх правительств слушаются сети'], ['Хозяин мира', 'ни одна великая держава не решает больших дел без согласия сети']] },
  { id: 'empire', t: 'Основать империю и династию Сарров', pic: '156', not: ['p_elect', 'p_civil'], x: 'Не президент на несколько лет, а трон, наследник и имя, которое будут помнить веками.',
    now: { stability: 6 }, week: { stability: .5 }, win: { stability: 25, army: 15 }, perk: 'Старые знатные семьи и охрана держатся за вас, а студенты и союзы смотрят с подозрением',
    st: [['Без соперников', 'год никто в стране не может отнять у Сарра власть'], ['Корона', 'Сарр коронован, и страна это приняла'], ['Наследник', 'есть признанный всеми наследник'], ['Империя', 'под короной Сарров не одна страна, и её признают великие державы']] }
];
const MAIN_OLD = { africa: 'unite', rich: 'rich', net: 'shadow' };   /* главные цели из прежних партий */
const MAIN_TO_SIDE = { country: 'w_all', france: 'd_base', free: 'p_elect', throne: 'p_power', army: 'w_army', school: 's_school', food: 's_food' };

/* ---------- дополнительные цели ---------- */
const SECS = [['pol', 'Политика', 'stability'], ['war', 'Война', 'war'], ['eco', 'Хозяйство', 'harvest'], ['soc', 'Народ', 'people'], ['dip', 'Другие страны', 'dip'], ['net', 'Тайные дела', 'intel']];
const SEC_MAX = 2, OFFER_MAX = 6;
const secName = k => (SECS.find(s => s[0] === k) || SECS[0])[1];
/* [id, название, снимок, пояснение, когда достигнута, награда, с чем нельзя вместе] */
const SIDE_CAT = {
  pol: [
    ['p_elect', 'Провести свободные выборы', 'vote1', 'Разные партии и честный подсчёт. Итог придётся признать любым.', 'прошли свободные выборы с настоящими соперниками, итог признан', { support: 12, stability: 5 }, ['p_party', 'p_power']],
    ['p_party', 'Оставить одну партию', '140', 'Меньше споров и больше порядка. Остальные партии уйдут в подполье.', 'в стране действует одна партия, остальные закрыты, правление держится', { stability: 10 }, ['p_elect', 's_press']],
    ['p_const', 'Принять новую конституцию', '116', 'Пока вы правите без закона, вас легко назвать самозванцем.', 'новая конституция принята и действует', { stability: 8 }],
    ['p_power', 'Получить власть без срока', '143', 'Никаких сроков и выборов главы государства.', 'власть Сарра закреплена без срока, и никто не может её оспорить', { stability: 10, army: 3 }, ['p_elect', 'p_civil']],
    ['p_civil', 'Отдать министерства гражданским', 'e20_018', 'Офицеры вернутся в казармы. Не всем это понравится.', 'все министерства, кроме военного, у гражданских, армия это приняла', { support: 8, stability: 3 }, ['p_power']],
    ['p_mercy', 'Помиловать людей Диа', 'c_1_14', 'Те, кто сложит оружие, вернутся домой без суда.', 'помилование объявлено, и заметная часть сторонников Диа им воспользовалась', { stability: 6, support: 4 }, ['p_trial']],
    ['p_trial', 'Судить вождей мятежа', 'v3011', 'Открытый суд над теми, кто поднял оружие.', 'главные вожди мятежа схвачены и осуждены судом', { stability: 6, army: 4 }, ['p_mercy']],
    ['p_marab', 'Заключить союз с марабутами', '119', 'За ними деревни и урожай. Взамен они попросят не трогать их земли.', 'главные марабуты открыто поддержали Сарра', { support: 9 }, ['s_land']],
    ['p_women', 'Ввести женщин в правительство', '142', 'Для Африки 1961 года это почти неслыханно.', 'не меньше двух женщин занимают посты министров и удержались на них', { support: 6 }]
  ],
  war: [
    ['w_all', 'Вернуть всю страну', '151', 'Север, Сен-Луи и юго-восток снова под одной властью.', 'в Сенегале не осталось областей под властью противника', { stability: 12, support: 8 }],
    ['w_louis', 'Вернуть Сен-Луи', '149', 'Старая столица и ваш родной город.', 'Сен-Луи под властью правительства', { support: 6, army: 4 }],
    ['w_podor', 'Вернуть Подор', '162', 'Кто владеет Подором, тот держит дорогу по северной границе.', 'Подор под властью правительства', { army: 3, support: 2 }],
    ['w_crush', 'Разгромить армию Дьенга', '160', 'Не договариваться, а разбить до конца.', 'войска Дьенга разбиты и больше не воюют', { army: 10, stability: 4 }, ['w_peace']],
    ['w_peace', 'Закончить войну договором', 'c_camp', 'Меньше убитых, но противнику придётся что-то отдать.', 'подписан мир, и стрельба прекратилась', { support: 9, stability: 4 }, ['w_crush']],
    ['w_draft', 'Ввести всеобщий призыв', 'vd35', 'Солдат станет много, но деревня потеряет рабочие руки.', 'призыв идёт по всей стране, и армия заметно выросла', { army: 9 }, ['w_prof']],
    ['w_prof', 'Собрать армию из добровольцев', '154', 'Солдат меньше, зато каждый обучен и получает плату.', 'армия из обученных добровольцев, жалованье платят вовремя', { army: 7, stability: 2 }, ['w_draft']],
    ['w_air', 'Создать свою авиацию', '113', 'Сейчас летать почти не на чем и некому.', 'у Сенегала есть свои самолёты, лётчики и механики', { army: 8 }],
    ['w_army', 'Собрать сильнейшую армию региона', '145', 'Чтобы на Сенегал никто не решился напасть.', 'армия Сенегала сильнейшая в Западной Африке', { army: 14 }]
  ],
  eco: [
    ['e_port', 'Забрать порт Дакара у французов', '185', 'Деньги за каждый корабль пойдут в казну. Париж ответит.', 'порт принадлежит Сенегалу и работает', { treasury: 14 }, ['e_foreign', 'd_france']],
    ['e_foreign', 'Привести иностранные заводы', '137', 'Быстрые деньги и работа, но хозяева будут чужие.', 'не меньше трёх крупных иностранных заводов строятся или работают', { treasury: 12 }, ['e_port', 'e_phos']],
    ['e_phos', 'Забрать рудники фосфатов', '192', 'Рудник в Таибе копают на чужие деньги.', 'рудники фосфатов принадлежат государству и работают', { treasury: 12 }, ['e_foreign']],
    ['e_money', 'Ввести свои деньги', 'v5021', 'Франк КФА печатают в Париже. Свои деньги никто не поддержит, кроме вас.', 'ходит своя сенегальская валюта, цены и торговля устояли', { stability: 6, support: 6 }, ['d_france']],
    ['e_rail', 'Наладить поезда до Тамбакунды', 'vd31', 'Без них на восток не довезти ни рис, ни солдат.', 'поезда до Тамбакунды ходят по расписанию', { treasury: 3, stability: 2 }],
    ['e_road', 'Проложить дорогу на юг в обход Гамбии', 'v5099', 'Казаманс отрезан от страны чужой землёй.', 'по новой дороге в Казаманс ездят грузовики', { treasury: 4, support: 5 }],
    ['e_dam', 'Построить плотину на реке Сенегал', '081', 'Свет и вода на годы вперёд. Нужны деньги и согласие соседей.', 'плотина построена и работает', { treasury: 15, support: 5 }],
    ['e_rice', 'Растить свой рис', 'v4001', 'Сейчас рис привозят морем. Одна блокада, и город голоден.', 'большую часть риса страна выращивает сама', { treasury: 8, support: 4 }],
    ['e_nut', 'Уйти от одного арахиса', 'e_128', 'Почти весь доход страны зависит от одного урожая.', 'арахис даёт меньше половины доходов страны', { treasury: 10, stability: 3 }]
  ],
  soc: [
    ['s_school', 'Научить страну читать', 'c_teach', 'Школа в каждой деревне и вечерние уроки для взрослых.', 'большинство детей учится, взрослые массово учатся читать', { support: 10, stability: 4 }],
    ['s_girls', 'Открыть школы для девочек', 'v3029', 'Многие отцы будут против.', 'школы для девочек работают во всех областях', { support: 6 }],
    ['s_lang', 'Учить детей на родных языках', 'vd569', 'Волоф, серер, пулар и диола вместо одного французского.', 'школы учат на родных языках, есть учебники', { support: 6, stability: 2 }],
    ['s_hosp', 'Построить больницу в каждой области', 'c_hosp', 'За пределами Дакара врача почти не найти.', 'в каждой области работает больница с врачами', { support: 10 }],
    ['s_epid', 'Остановить малярию и корь', 'c_consult', 'Они убивают больше людей, чем война.', 'смертей от малярии и кори стало намного меньше', { support: 8 }],
    ['s_food', 'Накормить страну в плохой год', 'c_vill2', 'Запас зерна в каждой области, чтобы засуха не стала голодом.', 'запасов хватает на неурожайный год во всех областях', { support: 8, stability: 3 }],
    ['s_land', 'Раздать землю крестьянам', 'c_doos1_25', 'Землю придётся взять у тех, кто ею владеет сейчас.', 'земля роздана крестьянам, и они её удержали', { support: 11 }, ['p_marab']],
    ['s_house', 'Построить дома вместо лачуг', '131', 'Новые кварталы для бедных районов столицы.', 'тысячи семей переехали из лачуг в новые дома', { support: 8 }],
    ['s_press', 'Отменить цензуру', 'unesco2', 'Газеты и радио смогут ругать и вас.', 'газеты и радио работают без цензуры, и это держится', { support: 7 }, ['p_party']]
  ],
  dip: [
    ['d_base', 'Закрыть французские базы', 'e19b_003', 'Чужие солдаты стоят в самой столице.', 'французские войска ушли из Сенегала', { support: 9, stability: 3 }, ['d_france']],
    ['d_france', 'Помириться с Парижем', 'e19b_015', 'Деньги, учителя и оружие вернутся. Но не даром.', 'Франция признала власть Сарра и возобновила помощь', { treasury: 12, stability: 3 }, ['d_base', 'd_alg', 'e_port', 'e_money']],
    ['d_usa', 'Получить помощь Америки', 'cuba5', 'Вашингтон платит тем, кто не дружит с Москвой.', 'США дают Сенегалу постоянную помощь', { treasury: 12 }, ['d_ussr']],
    ['d_ussr', 'Получить помощь Москвы', 'space2', 'Оружие, инженеры и заводы. Запад этого не простит.', 'СССР даёт Сенегалу постоянную помощь', { army: 7, treasury: 5 }, ['d_usa']],
    ['d_mali', 'Восстановить Федерацию с Мали', '125', 'Она распалась прошлым летом за одну ночь.', 'Сенегал и Мали снова в одном государстве или союзе', { stability: 6, support: 6 }],
    ['d_gambia', 'Объединиться с Гамбией', 'c_ferry', 'Британская полоса вдоль реки режет страну пополам.', 'Гамбия вошла в одно государство или союз с Сенегалом', { support: 7, treasury: 4 }],
    ['d_world', 'Добиться признания в мире', 'e21_001', 'Для многих столиц вы пока военный, захвативший власть.', 'власть Сарра признали великие державы и большинство стран Африки', { stability: 9 }],
    ['d_bissau', 'Помочь повстанцам Португальской Гвинеи', 'c_weap', 'Граница рядом, и Португалия тоже умеет стрелять через неё.', 'повстанцы с помощью Сенегала заняли часть Португальской Гвинеи', { support: 6, army: 4 }],
    ['d_alg', 'Помочь Алжиру стать свободным', 'alg7', 'Война идёт седьмой год. Париж запомнит, на чьей вы стороне.', 'Алжир независим, и Сенегал заметно помог ему', { support: 9 }, ['d_france']]
  ],
  net: [
    ['t_seat', 'Войти в Большой совет L\'Unité', 'v2032', 'Тогда решать будут не за вас, а вместе с вами.', 'Сарр стал членом Большого совета', { treasury: 8, stability: 3 }, ['t_crush']],
    ['t_crush', 'Уничтожить L\'Unité в Сенегале', 'cong4', 'Те, кто привёл вас к власти, этого не простят.', 'сеть в Сенегале разгромлена и ничего не решает', { stability: 12 }, ['t_seat', 't_trade']],
    ['t_trade', 'Зарабатывать на тайной торговле', 'v3017', 'Деньги быстрые и грязные.', 'тайная торговля постоянно пополняет казну', { treasury: 12 }, ['t_smug', 't_crush']],
    ['t_smug', 'Закрыть тропы контрабандистов', 'c_canoe', 'Через реку и мангры идут оружие, табак и письма.', 'главные тропы контрабандистов закрыты', { stability: 5, treasury: 4 }, ['t_trade']],
    ['t_intel', 'Создать сильную разведку', 'c_radio', 'Чтобы узнавать о бедах раньше, чем они случатся.', 'разведка работает в соседних странах и заранее узнаёт о замыслах', { stability: 8 }],
    ['t_mole', 'Найти предателей рядом с собой', 'c_cards', 'Кто-то из своих говорит лишнее.', 'предатели в окружении раскрыты', { stability: 7 }],
    ['t_agent', 'Завести своих людей у Дьенга', 'c_escort', 'Знать его приказы раньше его солдат.', 'в штабе Дьенга работает человек Сарра, и его сведения верны', { army: 6 }],
    ['t_guard', 'Собрать верную охрану', '158', 'Правителей в Африке свергают свои же.', 'охрана обучена, проверена и предана лично Сарру', { stability: 6, army: 2 }],
    ['t_arms', 'Тайно купить оружие', 'e21_015', 'Корабль должен прийти так, чтобы о нём не узнали.', 'большая партия оружия тайно прибыла и роздана войскам', { army: 8 }]
  ]
};
const SIDE_ALL = Object.keys(SIDE_CAT).flatMap(sec => SIDE_CAT[sec].map(([id, title, pic, text, done, reward, not]) => ({ id, sec, title, pic, text, done, reward, not: not || [] })));
const START_SIDE = [{ id: 's_pay', sec: 'eco', title: 'Заплатить жалованье в срок', text: 'До 21 июня деньги ждут солдаты и чиновники.', done: 'жалованье солдатам и чиновникам выплачено до 21 июня', pic: 'v5130', reward: { stability: 4 }, until: '1961-06-21' }];

const goalOf = id => MAIN_GOALS.find(g => g.id === id);
const sideOf = id => SIDE_ALL.find(g => g.id === id);
const goalStage = p => Math.min(4, Math.floor((p || 0) / 25));
const goalDays = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5;
function goalsNow() {
  const st = S.world_truth.state = S.world_truth.state || {};
  if (!st.goals) st.goals = { v: 2, main: null, side: (S.turn || 0) < 3 ? START_SIDE.map(x => Object.assign(clone(x), { state: 'offer', at: S.clock })) : [], past: [], off: [] };
  if (st.goals.v !== 2) goalsMigrate(st.goals);
  st.goals.side.concat(st.goals.past).forEach(x => { if (!isShot(x.pic)) x.pic = goalPhoto(x, st.goals.side); });
  return st.goals;
}
/* партии, начатые до разделов: огромные цели остаются главными, остальные становятся дополнительными вместе с пройденным путём */
function goalsMigrate(G) {
  G.v = 2; G.off = G.off || [];
  const M = G.main, side = [];
  const put = (id, o) => { const c = sideOf(id); if (c && !side.some(x => x.id === id)) side.push(Object.assign(clone(c), { state: 'active', progress: 0, note: '', log: [], turn: -1, taken: S.clock }, o)); };
  if (M && !goalOf(M.id)) {
    if (MAIN_OLD[M.id]) M.id = MAIN_OLD[M.id];
    else { if (MAIN_TO_SIDE[M.id]) put(MAIN_TO_SIDE[M.id], { progress: M.progress || 0, note: M.note || '', taken: M.since }); G.main = null; }
  }
  if (G.main) { G.main.paid = true; G.main.turn = -1; G.main.log = G.main.log || []; }
  const same = { s_podor: 'w_podor', s_rail: 'e_rail' };
  G.side.forEach(x => {
    if (same[x.id]) { if (x.state === 'active') put(same[x.id], { progress: x.progress || 0, note: x.note || '', taken: x.taken || S.clock }); return; }
    side.push(Object.assign(x, { sec: x.sec || (x.id === 's_pay' ? 'eco' : secGuess(x)), turn: -1, log: x.log || [] }));
  });
  G.side = side;
}
/* раздел для цели, у которой ведущий его не назвал */
function secGuess(x) {
  const t = (x.title + ' ' + x.text).toLowerCase();
  return /тайн|развед|шпион|агент|контрабанд|unit|предател/.test(t) ? 'net' : /арми|солдат|фронт|войск|оружи|оборон|наступ|атак/.test(t) ? 'war' : /казн|порт|арахис|завод|дорог|поезд|торгов|деньг|рис\b|рудник|топлив/.test(t) ? 'eco' : /париж|франц|посол|мали|гвине|гамби|америк|москв|союз/.test(t) ? 'dip' : /школ|больн|врач|деревн|крестьян|жител|голод|эпидем/.test(t) ? 'soc' : 'pol';
}
/* у цели всегда настоящий снимок, рисунок не годится */
function goalPhoto(x, side) {
  const g = goalOf(x.id) || sideOf(x.id); if (g) return g.pic;
  const used = (side || []).map(s => libPic(s.pic)), day = String(x.at || S.clock), avoid = used.slice();
  for (let i = 0; i < 6; i++) { const id = pictureFor({ title: x.title, text: x.text || x.note, day, avoid }); if (PHOTOS[id]) return id; avoid.push(id); }
  return ['141', 'v5130', '190', '133', '140', 'e20_025'].find(k => !used.includes(k)) || '141';
}

/* ---------- выбор и отмена ---------- */
const secActive = (G, sec) => G.side.filter(s => s.sec === sec && s.state === 'active');
/* цели раздела, которые можно взять: сначала предложенные событиями, потом постоянные */
function secFree(G, sec) {
  const gone = id => G.off.includes(id) || G.side.some(s => s.id === id) || G.past.some(p => p.id === id && p.state !== 'drop');
  return G.side.filter(s => s.sec === sec && s.state === 'offer').concat(SIDE_ALL.filter(c => c.sec === sec && !gone(c.id)));
}
/* что мешает взять цель: другая взятая цель, которой она противоречит */
function goalClash(G, id) {
  const m = G.main && goalOf(G.main.id), act = G.side.filter(s => s.state === 'active'), big = goalOf(id);
  if (big) { const s = act.find(s => (big.not || []).includes(s.id)); return s ? s.title : ''; }
  if (m && (m.not || []).includes(id)) return m.t;
  const c = sideOf(id), s = act.find(s => c && c.not.includes(s.id) || (sideOf(s.id) || { not: [] }).not.includes(id)); return s ? s.title : '';
}
const goalsLocked = () => busy || rulerDead() || rulerOut();
const canUndo = x => !goalsLocked() && x.turn === S.turn;
function chooseGoal(id) {
  const G = goalsNow(), g = goalOf(id); if (!g || G.main || goalsLocked() || goalClash(G, id)) return false;
  G.main = { id, since: S.clock, turn: S.turn, progress: 0, note: '', log: [] }; return true;
}
function takeSide(id) {
  const G = goalsNow(), o = G.side.find(s => s.id === id), c = o || sideOf(id);
  if (!c || goalsLocked() || o && o.state === 'active' || secActive(G, c.sec).length >= SEC_MAX || goalClash(G, id)) return false;
  const add = { state: 'active', progress: 0, note: '', log: [], turn: S.turn, taken: S.clock };
  if (o) Object.assign(o, add); else G.side.push(Object.assign(clone(c), add)); return true;
}
function undoGoal(id) {
  const G = goalsNow();
  if (G.main && G.main.id === id) { if (!canUndo(G.main)) return false; G.main = null; return true; }
  const s = G.side.find(x => x.id === id && x.state === 'active'); if (!s || !canUndo(s)) return false;
  if (sideOf(id)) G.side = G.side.filter(x => x !== s); else { s.state = 'offer'; delete s.turn; delete s.taken; } return true;
}

/* ---------- бонусы ---------- */
const GOAL_CAP = { treasury: 300, support: 85, stability: 85, army: 85 };
/* недельная прибавка не поднимает выше потолка: дальше только делами */
function goalBonus(b, soft) {
  Object.keys(b || {}).forEach(k => [S.world_truth.metrics, S.player_known.metrics].forEach(m => {
    if (!m || typeof m[k] !== 'number') return;
    const top = soft ? GOAL_CAP[k] : METRIC_RANGE[k][1]; if (b[k] > 0 && m[k] >= top) return;
    m[k] = Math.round(clamp(m[k] + b[k], METRIC_RANGE[k][0], Math.max(top, m[k])) * 10) / 10;
  }));
}
const bonusNum = (k, v) => '+' + String(v).replace('.', ',') + (k === 'treasury' ? ' млн' : '');
function bonusText(b) { return Object.keys(b || {}).filter(k => GOAL_METRIC[k] && b[k] > 0).map(k => GOAL_METRIC[k] + ' ' + bonusNum(k, b[k])).join(', '); }
/* награду за свою цель называет ведущий, но в пределах: 1–2 показателя, понемногу */
function sideReward(r) {
  const o = {}; Object.keys(r && typeof r === 'object' ? r : {}).filter(k => GOAL_METRIC[k] && +r[k] > 0).slice(0, 2).forEach(k => { o[k] = Math.round(clamp(+r[k], 1, 6)); });
  return Object.keys(o).length ? o : { support: 2 };
}

/* ---------- ход: ответ ведущего ---------- */
/* запись в хронике цели: когда, что изменилось и на сколько */
function goalLog(x, at, was, note) {
  const d = (x.progress || 0) - was; if (!d && !note) return;
  x.log = (x.log || []).concat([{ at, d, p: x.progress || 0, note: note || '' }]).slice(-14);
}
function applyGoals(u, from, at) {
  if (rulerDead()) return;
  const G = goalsNow(), txt = (x, n) => String(x == null ? '' : x).trim().slice(0, n), days = Math.max(0, goalDays(from, at));
  u = u && typeof u === 'object' ? u : {};
  const M = G.main, g = M && goalOf(M.id);
  if (g) {
    if (!M.paid) { M.paid = true; goalBonus(g.now); }
    if (!rulerOut()) { const w = {}; Object.keys(g.week).forEach(k => { w[k] = g.week[k] * Math.min(days, 31) / 7; }); goalBonusFlow(M, w); }
    const x = u.main && typeof u.main === 'object' ? u.main : null;
    if (x) {
      const was = M.progress || 0, p = +x.progress, note = txt(x.note, 200);
      /* огромная цель не берётся наскоком: за ход не больше 12 процентов, победа не раньше двух месяцев */
      if (x.progress != null && x.progress !== '' && isFinite(p)) M.progress = Math.round(clamp(p, Math.max(0, was - 40), Math.min(99, was + 12)));
      const win = x.done === true && was >= 85 && goalDays(M.since, at) >= 60;
      if (note) { M.note = note; M.noted = at; }
      goalLog(M, at, was, note);
      const a = goalStage(was), b = goalStage(M.progress);
      if (win) winGoal(G, g, at, txt(x.note, 500));
      else if (b > a && b < 4) queueEvent({ t: at, pic: g.pic, title: 'Этап пройден: ' + g.st[b - 1][0], text: (note || g.t) + ' Дальше: ' + g.st[b][0].toLowerCase() + '.', options: [{ label: 'К главной цели', act: 'goals' }, { label: 'Продолжить', act: 'look' }] });
    }
  }
  (Array.isArray(u.side) ? u.side : []).slice(0, 14).forEach(x => {
    if (!x || typeof x !== 'object') return;
    const id = txt(x.id, 32), s = G.side.find(s => s.id === id);
    if (!s) {
      /* постоянная цель, которую игрок не брал: ведущий может убрать её, если она потеряла смысл */
      if (sideOf(id)) { if (/^(remove|done|fail)$/.test(x.op || '') && !G.off.includes(id)) G.off.push(id); return; }
      const title = txt(x.title, 60), key = title.toLowerCase(), text = txt(x.text, 200);
      if (!id || !title || !text || (x.op && x.op !== 'offer') || G.side.filter(s => s.state === 'offer').length >= OFFER_MAX) return;
      if (G.side.concat(G.past, SIDE_ALL).some(s => s.id === id || String(s.title || '').toLowerCase() === key)) return;
      const sec = SIDE_CAT[x.sec] ? x.sec : secGuess({ title, text }), pid = pictureId(x.pic);
      G.side.push({ id, sec, title, text, done: txt(x.when, 200), pic: wantPic(x.find, PHOTOS[pid] ? pid : goalPhoto({ title, text, at }, G.side)), reward: sideReward(x.reward), until: /^\d{4}-\d\d-\d\d$/.test(x.until || '') && x.until > at.slice(0, 10) ? x.until : undefined, state: 'offer', progress: 0, note: '', log: [], at });
      return;
    }
    const was = s.progress || 0, note = txt(x.note, 200);
    if (x.progress != null && x.progress !== '' && isFinite(+x.progress)) s.progress = Math.round(clamp(+x.progress, 0, 99));
    if (note) s.note = note;
    if (s.state === 'active') goalLog(s, at, was, note);
    if (x.op === 'done') {
      /* дело, за которое игрок не брался, просто уходит из списка */
      if (s.state === 'active') { s.progress = 100; goalBonus(s.reward); queueEvent({ t: at, pic: s.pic, title: 'Цель достигнута: ' + s.title, text: (s.note || s.text) + ' Награда: ' + bonusText(s.reward) + '.', options: [{ label: 'Хорошо', act: 'look' }] }); }
      closeSide(G, s, s.state === 'active' ? 'done' : 'gone', at);
    } else if (x.op === 'fail' || x.op === 'remove') closeSide(G, s, s.state === 'active' ? 'failed' : 'gone', at);
  });
  /* предложение, которое никто не взял, не лежит вечно */
  G.side.filter(s => s.state === 'offer' && (goalDays(s.at, at) > 45 || s.until && at.slice(0, 10) > s.until)).forEach(s => closeSide(G, s, 'gone', at));
}
/* недельная прибавка копится и выдаётся десятыми долями, чтобы короткие ходы не съедали её округлением */
function goalBonusFlow(M, w) {
  M.acc = M.acc || {}; const give = {};
  Object.keys(w).forEach(k => { const a = (M.acc[k] || 0) + w[k], n = Math.floor(a * 10 + 1e-6) / 10; M.acc[k] = a - n; if (n > 0) give[k] = n; });
  goalBonus(give, true);
}
function closeSide(G, s, state, at) {
  G.side = G.side.filter(x => x !== s);
  G.past = G.past.concat([{ id: s.id, sec: s.sec, title: s.title, pic: s.pic, state, at, note: s.note }]).slice(-60);
}
function winGoal(G, g, at, note) {
  goalBonus(g.win); G.main = null;
  G.past.push({ id: g.id, title: g.t, pic: g.pic, state: 'done', main: true, at, note });
  queueEvent({ t: at, pic: g.pic, title: 'Главная цель достигнута: ' + g.t, text: (note ? note.replace(/([^.!?])$/, '$1.') + ' ' : '') + 'Награда: ' + bonusText(g.win) + '. Игра продолжается, и вы можете выбрать новую главную цель.',
    options: [{ label: 'Выбрать новую цель', act: 'goals' }, { label: 'Продолжить игру', act: 'look' }] });
}
/* для ведущего */
function goalsCtx() {
  if (rulerDead()) return null;
  const G = goalsNow(), M = G.main, g = M && goalOf(M.id), A = G.side.filter(s => s.state === 'active'), O = G.side.filter(s => s.state === 'offer'), n = g ? goalStage(M.progress) : 0;
  return {
    главная: g ? { id: g.id, цель: g.t, этапы: g.st.map((s, i) => (i * 25) + '–' + (i * 25 + 25) + '%: ' + s[0] + ' (' + s[1] + ')'), сейчас_этап: Math.min(4, n + 1), помогает: g.perk, выбрана: M.since.slice(0, 10), progress: M.progress || 0, note: M.note } : 'не выбрана',
    взятые: A.map(s => ({ id: s.id, раздел: s.sec, title: s.title, достигнута_когда: s.done || s.text, progress: s.progress || 0, note: s.note, until: s.until })),
    предложенные: O.map(s => ({ id: s.id, раздел: s.sec, title: s.title, text: s.text, until: s.until })),
    на_выбор_у_игрока: SECS.map(([k]) => k + ': ' + secFree(G, k).filter(s => s.state !== 'offer').map(s => s.id + ' ' + s.title).join('; ')),
    прошлые: G.past.slice(-15).map(s => s.title + ': ' + ({ done: 'достигнута', failed: 'сорвана', drop: 'игрок отказался', gone: 'ушла сама' }[s.state] || s.state)),
    придумать_новых: Math.max(0, Math.min(2, OFFER_MAX - O.length))
  };
}

/* ---------- экран целей ---------- */
/* goalSec — раздел слева ('' = главная), goalView — открытая цель */
let goalView = '', goalSec = '';
const newOffers = (G, sec) => { const seen = S.ui.goalSeen || []; return G.side.filter(s => s.state === 'offer' && (!sec || s.sec === sec) && !seen.includes(s.id)).length; };
/* число у флага: не выбрана главная цель и предложения, которых игрок ещё не видел */
function goalsBadge() { if (rulerDead()) return 0; const G = goalsNow(); return (G.main || rulerOut() ? 0 : 1) + newOffers(G); }
const goalMark = () => { const n = goalsBadge(); $('#goalN').textContent = n || ''; };
const goalAct = fn => { fn(); rerender(); };

function viewGoals(v) {
  const G = goalsNow(), w = el('div', 'g-wrap'), nav = el('nav', 'g-nav'), box = el('div', 'g-box'); w.append(nav, box); v.append(w);
  const item = (k, name, ic, n) => { const b = el('button', (k === goalSec ? 'on' : '') + (k ? '' : ' top')); b.type = 'button'; b.innerHTML = Ic(ic); b.append(el('span', '', name)); if (n) b.append(n); b.onclick = () => { goalSec = k; goalView = ''; renderLand(); }; nav.append(b); };
  item('', 'Главная цель', 'star', G.main ? el('em', '', (G.main.progress || 0) + '%') : null);
  SECS.forEach(([k, name, ic]) => {
    const dots = el('i', 'g-dots'); for (let i = 0; i < SEC_MAX; i++) dots.append(el('i', i < secActive(G, k).length ? 'f' : '')); dots.title = 'Взято ' + secActive(G, k).length + ' из ' + SEC_MAX;
    if (newOffers(G, k)) dots.classList.add('new'); item(k, name, ic, dots);
  });
  if (goalView) {
    const g = goalOf(goalView), s = G.side.find(x => x.id === goalView) || sideOf(goalView);
    if (g && !G.main) return mainAsk(box, G, g);
    if (s) return sideView(box, G, s);
    goalView = '';
  }
  if (goalSec) return secView(box, G);
  if (G.main) mainView(box, G.main); else mainChoice(box, G);
  takenList(box, G); pastList(box, G);
}
/* путь из четырёх этапов: пройденный залит, текущий заполняется, следующие ждут */
function stageRoad(g, p) {
  const r = el('ol', 'g-road'), n = goalStage(p);
  g.st.forEach((s, i) => {
    const li = el('li', i < n ? 'ok' : i === n ? 'now' : ''), bar = el('div', 'g-seg'), f = el('i'); f.style.width = clamp((p - i * 25) * 4, 0, 100) + '%'; bar.append(f);
    const m = el('span', 'g-num', i < n ? '' : String(i + 1)); li.append(m, bar, el('b', '', s[0]), el('p', '', s[1][0].toUpperCase() + s[1].slice(1) + '.')); r.append(li);
  });
  return r;
}
function goalHero(pic, title, p) {
  const h = el('div', 'me-hero g-hero'), t = el('div', 'g-ht'); t.append(el('b', '', title)); if (p != null) { const n = el('span', 'g-pc', String(p)); n.append(el('small', '', '%')); t.append(n); } h.append(picEl(pic), t); return h;
}
/* хроника цели: последние перемены сверху */
function goalStory(L) {
  const o = el('ol', 'g-log');
  L.slice().reverse().forEach(x => { const li = el('li', x.d < 0 ? 'bad' : x.d > 0 ? 'ok' : ''); li.append(el('time', '', fmtDate(x.at)), el('p', '', x.note || (x.d > 0 ? 'Цель стала ближе.' : 'Цель отдалилась.')), el('b', '', x.d ? (x.d > 0 ? '+' : '−') + Math.abs(x.d) + '%' : '')); o.append(li); });
  return o;
}
function undoRow(id) { const a = el('div', 'me-act g-undo'); a.append(mBtn('me-no', 'Отменить выбор', () => goalAct(() => { undoGoal(id); goalView = ''; })), el('span', '', 'Можно до следующего хода')); return a; }
function mainView(v, M) {
  const g = goalOf(M.id); v.append(goalHero(g.pic, g.t, M.progress || 0), stageRoad(g, M.progress || 0));
  if (canUndo(M)) v.append(undoRow(g.id));
  const two = el('div', 'g-two'), a = el('section'), b = el('section', 'me-bs'); two.append(a, b); v.append(two);
  a.append(el('h3', 'me-h', M.log && M.log.length ? 'Как идёт дело' : 'Зачем это нужно')); a.append(M.log && M.log.length ? goalStory(M.log) : el('p', 'me-text', g.x));
  b.append(bonusRow('Каждую неделю', bonusText(g.week)), bonusRow('Пока вы идёте к цели', g.perk), bonusRow('За победу', bonusText(g.win)));
}
function mainChoice(v, G) {
  const s = meHead(v, 'Выберите главную цель', 'Она одна на годы вперёд. Передумать можно только до следующего хода.'), g = el('div', 'g-post'); s.append(g);
  MAIN_GOALS.forEach(x => { const b = el('button', 'g-big'); b.type = 'button'; b.append(picEl(x.pic), el('b', '', x.t)); b.onclick = () => { goalView = x.id; renderLand(); }; g.append(b); });
}
function mainAsk(v, G, g) {
  const clash = goalClash(G, g.id), two = el('div', 'g-two'), a = el('section'), b = el('section', 'me-bs'), act = el('div', 'me-act');
  v.append(goalHero(g.pic, g.t), stageRoad(g, 0), two); two.append(a, b);
  const go = mBtn('me-go', 'Сделать главной целью', () => goalAct(() => { if (chooseGoal(g.id)) goalView = ''; })); go.disabled = !!clash || goalsLocked(); act.append(go);
  a.append(el('p', 'me-text', g.x), clash ? el('p', 'g-clash', 'Мешает взятая цель «' + clash + '»') : '', act);
  b.append(bonusRow('С первого хода', bonusText(g.now)), bonusRow('Каждую неделю', bonusText(g.week)), bonusRow('Пока вы идёте к цели', g.perk), bonusRow('За победу', bonusText(g.win)));
}
/* карточка дополнительной цели: щелчок по снимку открывает её, кнопка берёт или отменяет */
function sideCard(G, x) {
  const on = x.state === 'active', clash = on ? '' : goalClash(G, x.id), full = secActive(G, x.sec).length >= SEC_MAX, d = el('article', 'g-card' + (on ? ' on' : clash ? ' off' : '')), b = el('button', 'g-open'), t = el('div', 'g-ct');
  b.type = 'button'; b.onclick = () => { goalView = x.id; renderLand(); }; b.append(picEl(x.pic), el('b', '', x.title)); if (x.state === 'offer') b.append(el('em', '', x.until ? 'До ' + fmtDate(x.until + 'T12:00:00.000Z') : 'Новая'));
  if (on) t.append(goalBar(x.progress)); t.append(el('p', '', on && x.note ? x.note : x.text));
  const f = el('div', 'g-cf'); f.append(el('span', 'me-plus', bonusText(x.reward)));
  if (on) { if (canUndo(x)) f.append(mBtn('me-no', 'Отменить', () => goalAct(() => undoGoal(x.id)))); }
  else if (clash) f.append(el('span', 'g-clash', 'Мешает «' + clash + '»'));
  else if (!full && !goalsLocked()) f.append(mBtn('me-go', 'Взяться', () => goalAct(() => takeSide(x.id))));
  t.append(f); d.append(b, t); return d;
}
function secView(v, G) {
  const A = secActive(G, goalSec), F = secFree(G, goalSec), ok = F.filter(x => !goalClash(G, x.id)), no = F.filter(x => goalClash(G, x.id));
  const h = el('header', 'g-sh'); h.append(el('h3', 'me-h', secName(goalSec)), el('span', '', A.length >= SEC_MAX ? 'Взято ' + SEC_MAX + ' из ' + SEC_MAX + '. Новую можно взять, когда закончите одну из этих' : 'Взято ' + A.length + ' из ' + SEC_MAX)); v.append(h);
  const g = el('div', 'g-grid' + (A.length >= SEC_MAX ? ' full' : '')); A.concat(ok, no).forEach(x => g.append(sideCard(G, x))); v.append(g);
  if (!g.childElementCount) v.append(el('p', 'me-text', 'Здесь пока нет целей.'));
  S.ui.goalSeen = (S.ui.goalSeen || []).filter(id => G.side.some(s => s.id === id)).concat(G.side.filter(s => s.sec === goalSec).map(s => s.id)).filter((x, i, a) => a.indexOf(x) === i);
}
function sideView(v, G, x) {
  const on = x.state === 'active', clash = on ? '' : goalClash(G, x.id), full = secActive(G, x.sec).length >= SEC_MAX, two = el('div', 'g-two'), a = el('section'), b = el('section', 'me-bs');
  v.append(goalHero(x.pic, x.title, on ? x.progress || 0 : null)); if (on) { const p = goalBar(x.progress); p.classList.add('wide'); v.append(p); }
  v.append(two); two.append(a, b); a.append(el('p', 'me-text', x.text));
  if (on && x.log && x.log.length) a.append(el('h3', 'me-h', 'Как идёт дело'), goalStory(x.log));
  const c = sideOf(x.id), not = SIDE_ALL.filter(s => c && (c.not.includes(s.id) || s.not.includes(c.id))).map(s => s.title), big = MAIN_GOALS.filter(g => (g.not || []).includes(x.id)).map(g => g.t);
  if (x.done) b.append(bonusRow('Достигнута, когда', x.done)); if (x.until) b.append(bonusRow('Срок', fmtDate(x.until + 'T12:00:00.000Z'))); b.append(bonusRow('Награда', bonusText(x.reward)));
  if (not.length + big.length) b.append(bonusRow('Нельзя вместе', not.concat(big).join('; ')));
  if (on) { if (canUndo(x)) a.append(undoRow(x.id)); return; }
  const act = el('div', 'me-act');
  if (clash) a.append(el('p', 'g-clash', 'Мешает взятая цель «' + clash + '»'));
  else if (full) a.append(el('p', 'g-clash', 'В этом разделе уже взято ' + SEC_MAX + ' из ' + SEC_MAX));
  else if (!goalsLocked()) { act.append(mBtn('me-go', 'Взяться', () => goalAct(() => { if (takeSide(x.id)) goalView = ''; }))); a.append(act); }
}
/* под главной целью: всё, что взято в разделах */
function takenList(v, G) {
  const A = G.side.filter(s => s.state === 'active'); if (!A.length) return;
  const s = meHead(v, 'Дополнительные цели'), g = el('div', 'g-take'); s.append(g);
  SECS.forEach(([k]) => A.filter(x => x.sec === k).forEach(x => { const b = el('button', 'g-row'), t = el('div'); b.type = 'button'; b.onclick = () => { goalSec = k; goalView = x.id; renderLand(); }; t.append(el('small', '', secName(k)), el('b', '', x.title), goalBar(x.progress)); b.append(picEl(x.pic), t); g.append(b); }));
}
function pastList(v, G) {
  const P = G.past.filter(s => s.state === 'done' || s.state === 'failed').slice().reverse(); if (!P.length) return;
  const s = meHead(v, 'Прошлые цели'), l = el('div', 'g-take'); s.append(l);
  P.slice(0, 12).forEach(x => { const d = el('div', 'g-row ' + x.state), t = el('div'); t.append(el('small', '', (x.state === 'done' ? 'Достигнута ' : 'Не удалась ') + fmtDate(x.at)), el('b', '', x.title)); d.append(picEl(x.pic), t); l.append(d); });
}

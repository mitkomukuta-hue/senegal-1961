/* Карточки государств Африки на июнь 1961 года.
   Только данные из источников; чего нет — null (в окне показывается «нет данных»).
   Каждое число — с годом, к которому оно относится. src — откуда взято. */
const STATES_1961 = {
  MLI: {
    army: { men: 1232, men_at: 'январь 1961', note: 'Армия создана 1 октября 1960. Батальон в Сегу, рота управления в Бамако, инженерная рота в Сегу, сахарские моторизованные и разведывательные роты в Гао, Кидале и Тессалите, отряды кочевников. Набрана из ветеранов французской армии.', chief: 'начальник штаба капитан Секу Траоре', quality: 'новая армия, костяк — ветераны французских войск', equipment: null, air: 'ВВС созданы в 1961 при помощи Франции: один «Бруссар», затем два C-47' },
    foreign_forces: 'Французские базы закрываются: Кати — 8 июня 1961, Тессалит — 8 июля, Гао — 2 августа, авиабаза 162 в Бамако — 5 сентября 1961.',
    advisers: 'С 1962 советская помощь (Ан-2, Ми-4); в 1960-х СССР поставлял армии вооружение и обучение. На июнь 1961 данных о советниках нет.',
    budget: null, stability: null, support: null,
    alliances: 'Союз с Ганой и Гвинеей; граница и железная дорога с Сенегалом закрыты с августа 1960.',
    src: ['en.wikipedia.org/wiki/Malian_Armed_Forces']
  },
  GIN: {
    army: { men: 2000, men_at: 'конец января 1959', note: 'Армия из бывших солдат французской армии, проверенных на политическую надёжность, и бывшей территориальной жандармерии. Большинство из 12 630 гвинейцев французской армии вернулись домой в 1958. К 1966 году — около 4800 человек.', chief: null, quality: null, equipment: 'К 1966 — советское, чехословацкое и китайское оружие, советские БТР, артиллерия 105 и 155 мм. Что было на 1961 год — нет данных.', air: null },
    foreign_forces: 'Французских войск нет: Гвинея порвала с Францией в 1958.',
    advisers: null,
    budget: null, stability: null, support: null,
    alliances: 'Союз с Ганой и Мали; Касабланкская группа.',
    src: ['en.wikipedia.org/wiki/Republic_of_Guinea_Armed_Forces']
  },
  MRT: {
    army: { men: null, men_at: null, note: 'Численность армии на 1961 год в источниках не найдена.', chief: null, quality: null, equipment: null, air: 'Франция передала ВВС C-47 и «Бруссары»' },
    foreign_forces: 'Около 3000 французских военных на базах в Мавритании (1960–1966); Франция даёт оружие, снабжение и обучение.',
    advisers: 'Французские.',
    budget: null, stability: null, support: null,
    alliances: 'Опора на Францию; Монровийская группа. Марокко претендует на всю страну. Президент избран без соперников в августе 1961; партия НПМ — единственная законная с декабря 1961.',
    src: ['uca.edu/politicalscience/dadm-project (Mauritania 1960–present)', 'en.wikipedia.org/wiki/Armed_Forces_of_Mauritania']
  },
  GMB: {
    army: { men: null, men_at: null, note: 'Своей армии нет: Гамбийский полк распущен в 1958 из-за денег (на конец 1957: 5 британских офицеров, 2 британских рядовых, 161 африканский рядовой). Вместо него — полувоенная полевая сила (Gambia Field Force), её численность не найдена.', chief: null, quality: null, equipment: null, air: null },
    foreign_forces: 'Британская колония; британских войск на 1961 год — нет данных.',
    advisers: null, budget: null, stability: null, support: null,
    alliances: 'Великобритания.',
    src: ['en.wikipedia.org/wiki/Gambia_Regiment']
  },
  GNB: {
    army: { men: null, men_at: null, note: 'В 1961 году около 1000 местных призывников, это 21,1% португальских войск в Гвинее (то есть всего около 4700 — расчёт, в источнике прямо не сказано). К началу боёв в 1963 году там было лишь две пехотные роты из метрополии.', chief: null, quality: null, equipment: null, air: null },
    foreign_forces: 'Португальская армия.',
    advisers: null, budget: null, stability: null, support: null,
    alliances: 'Португалия (Салазар).',
    src: ['en.wikipedia.org/wiki/Guinea-Bissau_War_of_Independence']
  },
  CIV: {
    army: { men: 5000, men_at: 'конец 1962', note: 'Около 5000 солдат в четырёх батальонах к концу 1962 года; на июнь 1961 меньше, точно — нет данных. Набраны из бывшей колониальной армии, многие служили во французской морской пехоте. Призыв выборочный: добровольцев хватает.', chief: null, quality: null, equipment: 'От Франции: 15 бронеавтомобилей M8, сторожевой корабль класса SC-497.', air: 'В 1961 первые самолёты: три C-47 и семь «Бруссаров».' },
    foreign_forces: 'По договору с Францией (апрель 1961) французские войска остаются в Порт-Буэ; Абиджан может звать их против внешнего нападения или крупных беспорядков. Численность — нет данных.',
    advisers: 'Французские.',
    budget: null, stability: null, support: null,
    alliances: 'Франция; Совет Антанты; Монровийская группа.',
    src: ['en.wikipedia.org/wiki/Armed_Forces_of_the_Republic_of_Ivory_Coast']
  },
  GHA: {
    army: { men: null, men_at: null, note: 'На 1957 год около 5700 человек: три пехотных батальона и разведэскадрон на бронеавтомобилях. 3-й батальон распущен в феврале 1961 после бунта в Конго; в 1961 формируются 4-й и 5-й батальоны и 2-я бригада.', chief: 'генерал-майор Генри Александер (британец)', quality: 'Почти 200 британских офицеров; на 1959 год из 209 офицеров ганцев 29.', equipment: null, air: null },
    foreign_forces: 'Нет.',
    advisers: 'Британские офицеры командуют армией (исторически их уволят в сентябре 1961).',
    budget: null, stability: null, support: null,
    alliances: 'Союз с Гвинеей и Мали; Касабланкская группа.',
    src: ['en.wikipedia.org/wiki/Ghana_Army']
  },
  NGA: {
    army: { men: 8000, men_at: 'год в источнике не указан (до 1967)', note: 'Армия заново сформирована в 1956; около 8000 человек в пяти пехотных батальонах.', chief: 'британский командующий (имя на 1961 — нет данных)', quality: 'Офицеры в основном британские; идёт нигеризация.', equipment: null, air: null },
    foreign_forces: null, advisers: 'Британские офицеры.', budget: null, stability: null, support: null,
    alliances: 'Содружество; Монровийская группа.',
    src: ['en.wikipedia.org/wiki/Nigerian_Army']
  },
  COD: {
    army: { men: 12000, men_at: 'сентябрь 1960, НАК Мобуту', note: 'Соперники на сентябрь 1960: НАК Гизенги в Стэнливиле около 8000, жандармерия Катанги около 10000, жандармерия Южного Касаи 3000 или меньше. Бунт солдат 5 июля 1960.', chief: 'генерал-майор Жозеф Мобуту (с 23.01.1961)', quality: 'Низкая дисциплина после бунта 1960 года; бельгийских офицеров по резолюции ООН № 161 (21.02.1961) выводят с командных постов.', equipment: null, air: null },
    foreign_forces: 'Войска ООН (ONUC): более 11 000 к 31 июля 1960; численность на 1961 — нет данных.',
    advisers: 'Бельгийские офицеры остались советниками после июля 1960, их удаляют по требованию ООН.',
    budget: null, stability: 'Распад: Катанга, Южное Касаи, правительство Гизенги.', support: null, alliances: null,
    src: ['en.wikipedia.org/wiki/Armed_Forces_of_the_Democratic_Republic_of_the_Congo']
  },
  ETH: {
    army: { men: 16832, men_at: '1956, три дивизии', note: '1-я дивизия (Аддис-Абеба) 5300, 2-я (Асмэра) 4500, 3-я (Харэр) 6890. Отдельно императорская гвардия (без даты — 8000) и территориальная армия (создана в мае 1959). Около 3000 гвардейцев в 1960 ушли в силы ООН в Конго.', chief: null, quality: 'Реорганизована американской миссией после 1953 года. Попытка переворота гвардии в декабре 1960; министр обороны рас Абебе Арегай убит.', equipment: null, air: null },
    foreign_forces: null, advisers: 'Американская военная миссия (MAAG) с 1953.', budget: null, stability: 'После попытки переворота декабря 1960.', support: null, alliances: 'США.',
    src: ['en.wikipedia.org/wiki/Ethiopian_National_Defense_Force']
  },
  ZAF: {
    army: { men: 20000, men_at: '1958, все Силы обороны', note: 'Плюс коммандос (резерв), в конце 1940-х установлено 90 000.', chief: null, quality: null, equipment: null, air: null },
    foreign_forces: null, advisers: null, budget: null, stability: null, support: null, alliances: 'Выход из Содружества 31 мая 1961.',
    src: ['en.wikipedia.org/wiki/South_African_Army']
  },
  EGY: {
    army: { men: 100000, men_at: '1957, оценка ЦРУ', note: 'Около 70 000 в боевых частях: семь пехотных бригад и четыре бронегруппы. С 1956 года переход с британского и американского вооружения на советское.', chief: 'фельдмаршал Абдель Хаким Амер', quality: 'Слабое командование в Суэцком кризисе 1956.', equipment: 'Переход на советское вооружение с 1956.', air: null },
    foreign_forces: null, advisers: 'Советские (численность — нет данных).', budget: null, stability: null, support: null, alliances: 'ОАР с Сирией (до сентября 1961); Касабланкская группа.',
    src: ['en.wikipedia.org/wiki/Egyptian_Army']
  },
  MAR: {
    army: { men: null, men_at: null, note: 'Создана 14 мая 1956 из частей французского и испанского протекторатов; добавлено около 15 000 бывших партизан Армии освобождения. В июле 1960 — 1250 солдат в Конго.', chief: null, quality: null, equipment: null, air: null },
    foreign_forces: null, advisers: 'Около 2000 французских и испанских офицеров и сержантов по контрактам.', budget: null, stability: null, support: null, alliances: 'Касабланкская группа; претензии на Мавританию.',
    src: ['en.wikipedia.org/wiki/Royal_Moroccan_Armed_Forces']
  },
  DZA: {
    army: { men: null, men_at: null, note: 'АНО: около 90 000 (1958) и 120 000 (1962), командующий полковник Хуари Бумедьен. Против неё французская армия — около 400 000 с 1956.', chief: 'полковник Хуари Бумедьен (АНО)', quality: null, equipment: null, air: null },
    foreign_forces: 'Французская армия (около 400 000).', advisers: null, budget: null, stability: 'Война за независимость.', support: null, alliances: null,
    src: ['en.wikipedia.org/wiki/National_Liberation_Army_(Algeria)']
  },
  TUN: {
    army: { men: 20000, men_at: '1961, двенадцать батальонов', note: 'В 1956 — около 2375, в 1958 — более 6000. В июле 1961 бои с французами у Бизерты: погибло более 600 тунисцев.', chief: null, quality: null, equipment: null, air: null },
    foreign_forces: 'Французская база в Бизерте.', advisers: null, budget: null, stability: null, support: null, alliances: null,
    src: ['en.wikipedia.org/wiki/Tunisian_Armed_Forces']
  },
  SDN: {
    army: { men: 12000, men_at: '1959', note: 'С ноября 1958 у власти военные (генерал Ибрагим Аббуд).', chief: 'генерал Ибрагим Аббуд', quality: 'Британские советники обучают армию и ВВС; вооружение в основном британское.', equipment: null, air: null },
    foreign_forces: null, advisers: 'Британские.', budget: null, stability: null, support: null, alliances: null,
    src: ['en.wikipedia.org/wiki/Sudanese_Armed_Forces']
  },
  SOM: {
    army: { men: 5000, men_at: '1960', note: 'Слияние Дарвиишты и бывших скаутов Британского Сомалиленда. Офицеры учились в Великобритании, Египте и Италии.', chief: 'полковник Дауд Абдулле Хирси', quality: null, equipment: null, air: null },
    foreign_forces: null, advisers: null, budget: null, stability: null, support: null, alliances: null,
    src: ['en.wikipedia.org/wiki/Somali_Armed_Forces']
  },
  LBR: {
    army: { men: null, men_at: null, note: 'Численность на 1961 — нет данных (в 1964 Национальная гвардия — 3000). Батальон в силах ООН в Конго.', chief: null, quality: null, equipment: null, air: null },
    foreign_forces: null, advisers: 'Американская военная миссия с 1951.', budget: null, stability: null, support: null, alliances: 'США; Монровийская группа.',
    src: ['en.wikipedia.org/wiki/Armed_Forces_of_Liberia']
  },
  AGO: {
    army: { men: 6500, men_at: 'начало 1961, португальские войска в Анголе', note: 'Из них около 1500 из метрополии. Восстание: 4 февраля — нападение на тюрьмы Луанды; 15 марта — вторжение УПА (4000–5000 человек) на север. С 2 мая прибывают батальоны из метрополии, с 13 мая идут на север. В июне новый генерал-губернатор Деландеш.', chief: 'командующий сухопутными войсками Силва Фрейре (с июня 1961)', quality: null, equipment: null, air: null },
    foreign_forces: 'Португальская армия.', advisers: null, budget: null, stability: 'Восстание на севере.', support: null, alliances: 'Португалия (Салазар).',
    src: ['en.wikipedia.org/wiki/Angolan_War_of_Independence']
  },
  ZWE: {
    army: { men: null, men_at: null, note: 'Армия Федерации Родезии и Ньясаленда: четыре африканских батальона (1-й и 2-й Королевские африканские стрелки, Северородезийский полк, Родезийские африканские стрелки); в 1961 добавлен белый 1-й батальон Родезийской лёгкой пехоты. Численность — нет данных.', chief: null, quality: null, equipment: null, air: null },
    foreign_forces: null, advisers: null, budget: null, stability: null, support: null, alliances: 'Великобритания; премьер Федерации Рой Веленски.',
    src: ['en.wikipedia.org/wiki/Federation_of_Rhodesia_and_Nyasaland']
  },
  SLE: {
    army: { men: null, men_at: null, note: 'Армия создана при независимости (27.04.1961) из батальона Сьерра-Леоне Королевских западноафриканских пограничных сил; устроена по британскому образцу. Численность — нет данных.', chief: null, quality: null, equipment: null, air: null },
    foreign_forces: null, advisers: 'Британские офицеры (численность — нет данных).', budget: null, stability: null, support: null, alliances: 'Содружество.',
    src: ['en.wikipedia.org/wiki/Sierra_Leone_Armed_Forces']
  },
  TGO: {
    army: { men: 250, men_at: 'до января 1963', note: 'Олимпио держит армию маленькой: около 250 солдат; бывших солдат французской армии не берёт. К маю 1963 — 550 при помощи Франции.', chief: null, quality: null, equipment: null, air: null },
    foreign_forces: null, advisers: null, budget: null, stability: 'Недовольство бывших солдат французской армии без работы.', support: null, alliances: null,
    src: ['en.wikipedia.org/wiki/1963_Togolese_coup_d%27%C3%A9tat']
  },
  COG: {
    army: { men: null, men_at: null, note: 'Армия создана 16 января 1961 из колониальных сил безопасности: младшие офицеры баконго и несколько старших французских офицеров. Численность — нет данных.', chief: null, quality: null, equipment: null, air: null },
    foreign_forces: null, advisers: 'Несколько французских старших офицеров.', budget: null, stability: null, support: null, alliances: 'Франция; Браззавильская группа.',
    src: ['en.wikipedia.org/wiki/Armed_Forces_of_the_Republic_of_the_Congo']
  },
  FRA: {
    army: { men: 51437, men_at: 'конец 1962, сухопутные войска за пределами Франции', note: 'Из них 27 000 европейцев; на 1963 планируется сократить до 37 525. Жандармерия за морем — 4153 (1962). В независимых государствах — технические советники: к концу 1963 останется 125 офицеров и 1330 сержантов. Расходы на заморские войска — 842 млн новых франков (1962).', chief: null, quality: null, equipment: null, air: null },
    foreign_forces: null, advisers: null, budget: '842 млн новых франков на заморские военные службы (1962)', stability: null, support: null, alliances: null,
    src: ['senat.fr, доклад № 43, 29.01.1963']
  },
  TCD: {
    army: { men: 400, men_at: 'независимость, 1960', note: 'Около 400 человек, в основном сара. Армия официально учреждена 27 мая 1961.', chief: null, quality: null, equipment: null, air: null },
    foreign_forces: 'Французские войска в стране с 1960; численность — нет данных.', advisers: 'Французские инструкторы готовят часть подразделений.', budget: null, stability: null, support: null, alliances: 'Франция.',
    src: ['globalsecurity.org/military/world/africa/cd-army-history.htm', 'en.wikipedia.org/wiki/Chadian_National_Army']
  },
  CMR: {
    army: { men: null, men_at: null, note: 'Вооружённые силы созданы в 1960; численность в 1961 — нет данных (в начале 1970-х около 4400).', chief: null, quality: null, equipment: null, air: null },
    foreign_forces: 'Французские боевые части в стране; все выведены к концу 1963. Численность — нет данных.', advisers: 'Французские офицеры и сержанты в командовании, затем в технических и медицинских должностях.', budget: null, stability: null, support: null, alliances: 'Франция.',
    src: ['globalsecurity.org/military/world/africa/cm-personnel.htm', 'en.wikipedia.org/wiki/Cameroon_Armed_Forces']
  },
  NER: {
    army: { men: null, men_at: null, note: 'Армия создана декретом 28 июля 1960 из трёх рот колониальных войск: солдаты — нигерцы, командиры — французы. В 1960 всего 10 офицеров-африканцев, все младших званий.', chief: null, quality: null, equipment: null, air: null },
    foreign_forces: 'Французский 4-й межвойсковой заморский полк; базы в Ниамее, Зиндере, Агадесе (численность — нет данных).', advisers: 'Французские офицеры на службе в армии.', budget: null, stability: null, support: null, alliances: 'Франция.',
    src: ['en.wikipedia.org/wiki/Niger_Armed_Forces']
  },
  BFA: {
    army: { men: null, men_at: null, note: 'Армия создана 3 августа 1960 на основе колониальных войск: 1-й вольтийский батальон из пяти пехотных рот (две в Бобо-Диуласо, три в Уагадугу). Передача командования от французов — 1 ноября 1961. Численность — нет данных.', chief: null, quality: null, equipment: null, air: null },
    foreign_forces: 'Французские войска до 1 ноября 1961 (численность — нет данных).', advisers: null, budget: null, stability: null, support: null, alliances: 'Франция.',
    src: ['en.wikipedia.org/wiki/Burkina_Faso_Armed_Forces']
  },
  TZA: {
    army: { men: null, men_at: null, note: 'В июне 1961 ещё британская территория (независимость 9 декабря 1961). Два батальона Королевских африканских стрелков (6-й и 26-й), офицеры в основном британцы. Численность — нет данных.', chief: null, quality: null, equipment: null, air: null },
    foreign_forces: 'Британские офицеры в батальонах.', advisers: null, budget: null, stability: null, support: null, alliances: 'Великобритания.',
    src: ['en.wikipedia.org/wiki/Tanganyika_Rifles']
  },
  LBY: {
    army: { men: null, men_at: null, note: 'Королевская армия; численность в 1961 — нет данных. Для сравнения: в 1969 около 6500, примерно вдвое меньше вооружённой полиции (Сил обороны Киренаики и Национальной безопасности).', chief: null, quality: null, equipment: null, air: null },
    foreign_forces: 'Британские и американские базы (численность — нет данных).', advisers: null, budget: null, stability: null, support: null, alliances: 'Великобритания, США.',
    src: ['en.wikipedia.org/wiki/Libyan_Army_(1951–2011)']
  },
  GAB: {
    army: { men: null, men_at: null, note: 'Армия создана 6 декабря 1960 декретом М’Ба из сержантов колониальной армии, в основном 2-й роты 21-го батальона морской пехоты. Численность — нет данных.', chief: 'Начальник штаба — старший французский офицер (до июня 1964).', quality: null, equipment: null, air: null },
    foreign_forces: null, advisers: 'Французские офицеры; соглашения о технической помощи и обучении.', budget: null, stability: null, support: null, alliances: 'Франция (оборонные соглашения).',
    src: ['en.wikipedia.org/wiki/Armed_Forces_of_Gabon']
  },
  KEN: {
    army: { men: null, men_at: null, note: 'В июне 1961 британская колония. В Кении стоят 3-й, 5-й и 11-й батальоны Королевских африканских стрелков; к декабрю 1963 в них около 2500 человек. Численность на 1961 — нет данных.', chief: null, quality: null, equipment: null, air: null },
    foreign_forces: 'Британские войска в стране (численность — нет данных).', advisers: null, budget: null, stability: null, support: null, alliances: 'Великобритания.',
    src: ['globalsecurity.org/military/world/kenya/army-history.htm']
  },
  MDG: {
    army: { men: null, men_at: null, note: 'Численность в 1961 — нет данных.', chief: null, quality: null, equipment: null, air: null },
    foreign_forces: null, advisers: 'Французские военные советники остаются после независимости (численность — нет данных).', budget: null, stability: null, support: null, alliances: 'Франция.',
    src: ['wildmadagascar.org/overview/loc/47-armed_forces.html']
  },
  CAF: { army: { men: null, men_at: null, note: 'Независимость 13 августа 1960; армия только создаётся. Численность — нет данных.', chief: null, quality: null, equipment: null, air: null },
    foreign_forces: null, advisers: 'Французские офицеры (численность — нет данных).', budget: null, stability: null, support: null, alliances: 'Франция.', src: [] },
  BEN: { army: { men: null, men_at: null, note: 'Дагомея, независимость 1 августа 1960. Численность армии — нет данных.', chief: null, quality: null, equipment: null, air: null },
    foreign_forces: null, advisers: 'Французские офицеры (численность — нет данных).', budget: null, stability: null, support: null, alliances: 'Франция.', src: [] },
  UGA: { army: { men: null, men_at: null, note: 'В июне 1961 британский протекторат (независимость в октябре 1962). В стране батальон Королевских африканских стрелков. Численность — нет данных.', chief: null, quality: null, equipment: null, air: null },
    foreign_forces: 'Британские офицеры.', advisers: null, budget: null, stability: null, support: null, alliances: 'Великобритания.', src: [] },
  MOZ: { army: { men: null, men_at: null, note: 'Португальская колония. Численность португальских войск в 1961 — нет данных.', chief: null, quality: null, equipment: null, air: null },
    foreign_forces: 'Португальские войска.', advisers: null, budget: null, stability: null, support: null, alliances: 'Португалия.', src: [] },
  RWA: { army: { men: null, men_at: null, note: 'Подопечная территория Бельгии (независимость в июле 1962). Численность сил — нет данных.', chief: null, quality: null, equipment: null, air: null },
    foreign_forces: 'Бельгийские войска.', advisers: null, budget: null, stability: null, support: null, alliances: 'Бельгия.', src: [] },
  BDI: { army: { men: null, men_at: null, note: 'Подопечная территория Бельгии (независимость в июле 1962). Численность сил — нет данных.', chief: null, quality: null, equipment: null, air: null },
    foreign_forces: 'Бельгийские войска.', advisers: null, budget: null, stability: null, support: null, alliances: 'Бельгия.', src: [] }
};

/* ОЦЕНКИ (игровые, не из источников): там, где в карточке нет данных. Численность — для расчёта сил,
   казна — относительный размер, стабильность — уровень. В интерфейсе и для ИИ помечаются «оценка». */
const STATES_1961_EST = {
  MLI: { men: null, budget: "малый", stability: "устойчиво" },
  GIN: { men: null, budget: "малый", stability: "напряжённо" },
  MRT: { men: 1000, budget: "очень малый", stability: "напряжённо" },
  GMB: { men: 150, budget: "очень малый", stability: "устойчиво" },
  GNB: { men: 2500, budget: null, stability: "напряжённо" },
  CIV: { men: null, budget: "средний", stability: "устойчиво" },
  GHA: { men: 7000, budget: "средний", stability: "напряжённо" },
  NGA: { men: null, budget: "средний", stability: "устойчиво" },
  COD: { men: null, budget: "средний, разорён", stability: "война" },
  ETH: { men: null, budget: "средний", stability: "напряжённо" },
  ZAF: { men: null, budget: "крупный", stability: "напряжённо" },
  EGY: { men: null, budget: "крупный", stability: "устойчиво" },
  MAR: { men: 30000, budget: "средний", stability: "устойчиво" },
  DZA: { men: 10000, budget: null, stability: "война" },
  TUN: { men: null, budget: "средний", stability: "устойчиво" },
  SDN: { men: null, budget: "средний", stability: "устойчиво" },
  SOM: { men: null, budget: "очень малый", stability: "напряжённо" },
  LBR: { men: 3000, budget: "малый", stability: "устойчиво" },
  AGO: { men: null, budget: null, stability: "война" },
  ZWE: { men: 4000, budget: "средний", stability: "напряжённо" },
  SLE: { men: 1500, budget: "малый", stability: "устойчиво" },
  TGO: { men: null, budget: "очень малый", stability: "напряжённо" },
  COG: { men: 700, budget: "малый", stability: "устойчиво" },
  FRA: { men: null, budget: null, stability: "напряжённо" },
  TCD: { men: null, budget: "очень малый", stability: "устойчиво" },
  CMR: { men: 3000, budget: "малый", stability: "война" },
  NER: { men: 1000, budget: "очень малый", stability: "устойчиво" },
  BFA: { men: 1200, budget: "очень малый", stability: "устойчиво" },
  TZA: { men: 1700, budget: "малый", stability: "устойчиво" },
  LBY: { men: 5000, budget: "малый", stability: "устойчиво" },
  GAB: { men: 600, budget: "малый", stability: "устойчиво" },
  KEN: { men: 2500, budget: "малый", stability: "напряжённо" },
  MDG: { men: 3000, budget: "малый", stability: "устойчиво" },
  CAF: { men: 500, budget: "очень малый", stability: "устойчиво" },
  BEN: { men: 800, budget: "очень малый", stability: "напряжённо" },
  UGA: { men: 800, budget: "малый", stability: "напряжённо" },
  MOZ: { men: 4000, budget: null, stability: "устойчиво" },
  RWA: { men: 1500, budget: "очень малый", stability: "неустойчиво" },
  BDI: { men: 1000, budget: "очень малый", stability: "напряжённо" },
};
Object.keys(STATES_1961_EST).forEach(k => { if (STATES_1961[k]) STATES_1961[k].est = STATES_1961_EST[k]; });

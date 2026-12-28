'use strict';
/* ============================================================
   goalplay.js — жизнь взятой цели: кто о ней знает, кто за неё и кто против.
   Награда из двух частей: польза (само дело) и слава (только если люди знали и ждали).
   Против цели работают те, кто о ней знает: их помехи растут навстречу делу,
   дальше них дело не пройдёт. Помехи, людей и способы придумывает ведущий,
   цены и награды считает код.
   Поля цели: open 0 только Сарр, 1 свои, 2 вся страна; gl — доля славы, tired — сколько раз
   людям надоело ждать (0–3), moved — когда дело двигалось в последний раз; against 0–100 помехи;
   foe { id, who, why, ways:[{k,x,order}] } — кто мешает; ally { id, who, why }; lead — кому поручено;
   cuts — сколько раз уступили; tell { to, text } — приказ раскрыть цель, пока не сделан ход.
   Возможности за этапы главной цели: goals.tools, выбор одной из двух — goals.picks.
   ============================================================ */
const OPEN = [
  { t: 'Только вы', ic: 'lock', stamp: 'Тайна', x: 'О цели не знает никто. Помешать некому, помочь тоже.' },
  { t: 'Свои', ic: 'group', stamp: 'Знают свои', go: 'Рассказать своим', x: 'Знают штаб и ближний круг. Они помогают, но кто-то может проговориться.' },
  { t: 'Вся страна', ic: 'radio', stamp: 'Знает вся страна', go: 'Объявить стране', x: 'Сторонники берутся помогать, а те, кому это невыгодно, начинают мешать. Победу и провал увидят все.' }
];
/* слава и доверие по размеру дела: недели, месяцы, годы; у главной цели — по этапам */
const FAME = { side: { 1: [0, 1, 2, 3], 2: [0, 3, 5, 8] }, main: { 1: [2, 3, 4, 6], 2: [4, 6, 9, 14] } };
/* сколько дней люди ждут без новостей; потом слава тает на треть */
const PATIENCE = [0, 30, 75, 150], MAIN_PATIENCE = 120;
/* три ответа тому, кто мешает. Уступка уменьшает пользу на четверть, у остальных своя цена */
const WAYS = { give: { t: 'Уступить', ic: 'dip' }, press: { t: 'Надавить', ic: 'police' }, around: { t: 'Обойти', ic: 'intel' } };
const CUT = .25, CUT_MAX = 3;

const isMainGoal = x => !!x && x === goalsNow().main;
const openOf = x => x.open || 0;
const tenth = v => Math.round(v * 10) / 10;
const bScale = (b, k) => { const o = {}; Object.keys(b || {}).forEach(m => { const v = tenth(b[m] * k); if (v) o[m] = v; }); return o; };
const bSum = (a, b) => { const o = Object.assign({}, a); Object.keys(b || {}).forEach(k => { o[k] = tenth((o[k] || 0) + b[k]); }); return o; };
const goalName = x => isMainGoal(x) ? goalOf(x.id).t : x.title;
const stageOf = x => Math.min(3, goalStage(x.progress));
/* сколько пройдено: у главной цели — внутри нынешнего этапа */
const goalPart = x => isMainGoal(x) ? Math.round(((x.progress || 0) - stageOf(x) * 25) * 4) : x.progress || 0;
const fameBase = (x, to) => !to ? 0 : isMainGoal(x) ? FAME.main[to][stageOf(x)] : FAME.side[to][x.lvl || 1];
/* польза: то, что даёт само дело, меньше на каждую уступку */
const goalProfit = x => bScale(isMainGoal(x) ? stageBonus(goalOf(x.id), stageOf(x)) : x.reward, 1 - CUT * (x.cuts || 0));
/* слава, если о цели знает круг to. Объявили поздно — люди ждали недолго, и славы меньше */
function goalFame(x, to) {
  to = to == null ? openOf(x) : to; if (!to) return {}; const n = fameBase(x, to); if (to === 1) return { stability: n };
  const k = openOf(x) === 2 ? (x.gl == null ? 1 : x.gl) * (1 - (x.tired || 0) / 3) : 1 - .7 * goalPart(x) / 100; return bScale({ support: n }, k);
}
const goalPrize = x => bSum(goalProfit(x), goalFame(x));
const goalFailHit = (x, to) => { to = to == null ? openOf(x) : to; return !to ? {} : to === 1 ? { stability: fameBase(x, 1) } : { support: fameBase(x, 2) + 1 }; };
const waysCost = (x, k) => { const n = isMainGoal(x) ? 3 : x.lvl || 1; return k === 'press' ? { stability: -n } : k === 'around' ? { treasury: -n * 2 } : null; };

/* ---------- действия игрока ---------- */
const inOrders = t => !!t && S.pending.some(o => o.text === t);
function orderFlip(t) { const s = str(t, 240); if (inOrders(s)) S.pending = S.pending.filter(o => o.text !== s); else if (!addOrder(s)) return false; renderPending(); return true; }
const telling = x => x.tell && inOrders(x.tell.text) ? x.tell.to : 0;
function goalTell(x, to) {
  if (goalsLocked() || to <= openOf(x)) return; const n = goalName(x), old = telling(x); if (old) orderFlip(x.tell.text); delete x.tell; if (old === to) return;
  const text = str(to === 1 ? 'Рассказать штабу и ближнему кругу о моей цели «' + n + '» и попросить их о помощи.' : 'Объявить стране по радио о цели «' + n + '».', 240); if (orderFlip(text)) x.tell = { to, text };
}
/* способ ответить противнику: приказ лежит в очереди, цена списывается с ходом */
const wayPicked = x => x.foe && x.foe.ways.find(w => inOrders(w.order));
function goalWay(x, w) { if (goalsLocked() || !x.foe) return; const was = wayPicked(x); if (was) orderFlip(was.order); if (was !== w) orderFlip(w.order); }
/* дело можно поручить любому своему, кто ещё не ведёт другую цель */
const goalLeads = G => [G.main].concat(G.side).filter(x => x && x.lead).map(x => x.lead);
function leadFolk(G) { const L = goalLeads(G); return Object.keys(S.world_truth.npcs || {}).filter(id => id !== 'aunt' && id !== 'sarr' && aliveNpc(id) && !L.includes(id) && (['own', 'net'].includes(grpOf(id)) || npcOf(id).faction === 'семья')); }
function goalLead(x, id) { if (goalsLocked()) return; if (x.leadWas === undefined) x.leadWas = x.lead || ''; if (id) x.lead = id; else delete x.lead; }

/* ---------- ход ---------- */
function playLog(x, at, note, d) { x.log = (x.log || []).concat([{ at, d: d || 0, p: x.progress || 0, note }]).slice(-14); }
/* до ответа ведущего: приказы этого хода начинают действовать */
function playBefore(x, at) {
  const to = telling(x), n = goalName(x); delete x.tell;
  if (to) { if (to === 2) x.gl = tenth(1 - .7 * goalPart(x) / 100); x.open = to; x.tired = 0; x.moved = at; playLog(x, at, to === 1 ? 'Вы рассказали своим.' : 'Вы объявили о цели всей стране.'); }
  const w = wayPicked(x); if (w) { if (w.k === 'give') x.cuts = Math.min(CUT_MAX, (x.cuts || 0) + 1); else goalBonus(waysCost(x, w.k)); playLog(x, at, WAYS[w.k].t + ': ' + x.foe.who + '. ' + w.order); x.foePast = (x.foePast || []).concat([x.foe.who]).slice(-5); x.foeAt = at; delete x.foe; }
  if (x.leadWas !== undefined) {
    if (x.leadWas && x.leadWas !== x.lead && aliveNpc(x.leadWas)) remember(x.leadWas, 'Сарр забрал у меня дело «' + n + '».');
    if (x.lead && x.lead !== x.leadWas) { remember(x.lead, 'Сарр поручил мне вести дело «' + n + '».' + (openOf(x) ? '' : ' Об этом знаем только он и я.')); playLog(x, at, 'Дело ведёт ' + npcOf(x.lead).name + '.'); }
    delete x.leadWas;
  }
  if (x.lead && !aliveNpc(x.lead)) { playLog(x, at, 'Тот, кто вёл дело, больше не с вами.'); delete x.lead; }
}
const cutS = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
function playPerson(p) { if (!p || typeof p !== 'object') return null; const id = cutS(p.id, 40), n = aliveNpc(id) && npcOf(id), who = n ? n.name : cutS(p.who, 60), why = cutS(p.why, 260); return who && why ? { id: n ? id : '', who, why } : null; }
/* ответ ведущего: кто узнал, что успели противники, кто за и кто против */
function playUpdate(x, u, at) {
  const L = u.leak && typeof u.leak === 'object' ? u.leak : null, to = L ? clamp(Math.round(+L.to) || 2, 1, 2) : 0, n = goalName(x), sideId = isMainGoal(x) ? '' : x.id;
  if (L && to > openOf(x) && cutS(L.why, 240)) {
    const why = cutS(L.why, 240); x.open = to; x.gl = .4; x.tired = 0; x.moved = at; x.leak = why; playLog(x, at, 'Тайну выдали. ' + why);
    queueEvent({ t: at, pic: x.pic || goalOf(x.id).pic, title: 'О вашей цели узнали: ' + n, text: why.replace(/([^.!?])$/, '$1.') + (to === 2 ? ' Теперь о ней говорит вся страна.' : ' Теперь о ней знают ваши люди.'), options: [{ label: 'К цели', act: 'goals', goal: sideId }, { label: 'Продолжить', act: 'look' }] });
  }
  if (u.against != null && u.against !== '' && isFinite(+u.against)) { const was = x.against || 0; let v = Math.round(clamp(+u.against, 0, 100)); v = clamp(v, was - 60, was + 30); if (!openOf(x)) v = Math.min(v, was); x.against = v; if (v !== was) x.againstAt = at; }
  const foe = playPerson(u.foe);
  if (foe && !x.foe && openOf(x)) {
    foe.ways = Object.keys(WAYS).map(k => { const w = u.foe[k]; return w && cutS(w.x, 180) && cutS(w.order, 230) ? { k, x: cutS(w.x, 180), order: str(cutS(w.order, 230), 240) } : null; }).filter(w => w && !(w.k === 'give' && (x.cuts || 0) >= CUT_MAX));
    if (foe.ways.length > 1) { foe.at = at; x.foe = foe; queueEvent({ t: at, pic: x.pic || goalOf(x.id).pic, title: 'Вам мешают: ' + n, text: foe.who + '. ' + foe.why, options: [{ label: 'Ответить', act: 'goals', goal: sideId }, { label: 'Позже', act: 'look' }] }); }
  }
  if (u.ally === null) delete x.ally; else { const a = playPerson(u.ally); if (a && openOf(x)) x.ally = a; }
  const O = (Array.isArray(u.orders) ? u.orders : []).map(o => cutS(o, 200)).filter(Boolean).slice(0, 2); if (O.length) x.orders = O;
}
/* дело не проходит дальше помех; сильные помехи отбрасывают его назад */
const playLimit = x => { const free = 100 - (x.against || 0); return isMainGoal(x) ? stageOf(x) * 25 + free / 4 : free; };
/* люди ждут новостей: дело двинулось — верят, стоит — перестают */
function playAfter(x, was, at) {
  const d = (x.progress || 0) - was, main = isMainGoal(x); if (!x.moved) x.moved = at;
  if (d > 0) { x.moved = at; if (d >= (main ? 2 : 6) && x.tired) x.tired--; return; }
  if (openOf(x) === 2 && (x.tired || 0) < 3 && goalDays(x.moved, at) > (main ? MAIN_PATIENCE : PATIENCE[x.lvl || 1])) { x.tired = (x.tired || 0) + 1; x.moved = at; playLog(x, at, 'Новостей давно нет. Люди верят в это дело меньше.'); }
}
const ordersOut = x => { const L = x.orders || []; return !L.length || L.every(t => (S.orders_log || []).some(o => o.text === t)); };
/* для ведущего: одинаково у главной и у дополнительных */
function playCtx(x) {
  const o = { кто_знает: ['только Сарр', 'свои', 'вся страна'][openOf(x)] + (x.leak ? ' (тайну выдали)' : ''), помехи: x.against || 0 };
  if (x.lead) { o.ведёт = x.lead + ' ' + npcOf(x.lead).name; if (!openOf(x)) o.кто_знает += ' и тот, кто ведёт'; }
  if (x.ally) o.за = x.ally.who; if (x.foe) o.мешает_сейчас = x.foe.who; if (x.foePast) o.уже_отвечали = x.foePast; if (x.cuts) o.уступок_сделано = x.cuts;
  if (openOf(x) && !x.foe && (!x.foeAt || goalDays(x.foeAt, S.clock) > 20)) o.нужен_противник = true; if (ordersOut(x)) o.нужны_приказы = true; return o;
}

/* ---------- возможности за этапы главной цели ---------- */
const TOOL_WAIT = 30;
/* [название, снимок, что даёт и чем опасна, приказ] — по две на каждый из трёх этапов; ведущий может дать свои */
const TOOLS = {
  unite: [
    [['Общий голос', 'cuba3', 'Вы и союзник требуете вместе. Отказать двоим труднее, но потом он попросит вас о том же.', 'Вместе с союзником предъявить общее требование стране, с которой идёт спор.'], ['Общий отряд', '149', 'Союзник присылает солдат, когда вы просите. Дома его спросят, зачем.', 'Попросить у союзника отряд солдат на месяц.']],
    [['Открытые границы', 'v5097', 'Люди и товары идут без бумаг. Чужие агенты тоже.', 'Открыть на месяц границы внутри союза для людей и товаров.'], ['Союзный суд', '116', 'Страны союза несут споры вам. Проигравший запомнит судью.', 'Вынести решение по спору между странами союза.']],
    [['Союзный бюджет', 'v5022', 'Можно собрать деньги со всех стран союза. Бедные платить не хотят.', 'Собрать со стран союза взнос в общую казну.'], ['Союзная армия', '145', 'Общие войска встают у любой границы. Генералы разных стран плохо слушают друг друга.', 'Направить союзную армию туда, где сейчас опаснее всего.']]
  ],
  conquer: [
    [['Ультиматум', '161', 'Сосед получает сутки на ответ. Остальные соседи это тоже видят.', 'Предъявить соседу ультиматум и дать сутки на ответ.'], ['Люди в чужой столице', 'e21_003', 'У вас есть свои в соседнем правительстве. Если их схватят, скрыть это не выйдет.', 'Поручить нашим людям в соседней столице подготовить переворот.']],
    [['Наместник', '143', 'Занятой землёй правит ваш человек. Он может привыкнуть править.', 'Назначить наместника в занятой стране и дать ему полную власть на месяц.'], ['Чужие полки', 'mar1', 'Солдаты разбитой армии служат вам. Присягу они уже меняли один раз.', 'Набрать полк из солдат побеждённой армии.']],
    [['Страх', 'cong8', 'Один приказ, и сосед уступает без боя. Потом он ищет покровителя сильнее вас.', 'Показать войска у границы соседа и потребовать уступок.'], ['Дань', 'v5021', 'Побеждённые платят за покой. Платят, пока боятся.', 'Потребовать дань с зависимых стран.']]
  ],
  liberate: [
    [['Радио свободы', 'unesco2', 'Ваши передачи слушают в колониях. Их хозяева знают, где стоит антенна.', 'Неделю вести радиопередачи для жителей одной из колоний.'], ['Дом для беглецов', 'c_ferry', 'Беглецы рассказывают, что происходит в колониях. Среди них бывают чужие агенты.', 'Принять беженцев из колонии и расспросить их.']],
    [['Лагерь подготовки', 'c_weap', 'Здесь учатся бойцы из колоний. След от их оружия ведёт к вам.', 'Обучить и отправить домой отряд бойцов из одной колонии.'], ['Комитет партий', 'e21_001', 'Партии из колоний договариваются у вас в гостях. Обиженный уйдёт к вашим врагам.', 'Собрать в Дакаре партии одной колонии и добиться, чтобы они действовали вместе.']],
    [['Место посредника', 'kenya', 'Вас зовут, когда колония торгуется о свободе. Обе стороны ждут, что вы за них.', 'Предложить себя посредником на переговорах о свободе колонии.'], ['Морской путь', 'e21_015', 'Ваши суда ночью возят оружие повстанцам. Одно задержанное судно может стать поводом для войны.', 'Отправить повстанцам судно с оружием.']]
  ],
  third: [
    [['Речь в ООН', 'cuba3', 'Мир слушает вас пятнадцать минут. Сказанное потом припомнят.', 'Выступить в ООН о том, что сейчас важнее всего для Сенегала.'], ['Два приглашения', 'e21_001', 'Послы Москвы и Вашингтона сидят у вас за одним столом. Каждый ждёт, что вы выберете его.', 'Позвать послов Москвы и Вашингтона на один приём и торговаться с обоими.']],
    [['Общие голоса', '093', 'Ваш круг голосует вместе. За каждый голос кто-то просит ответной услуги.', 'Собрать голоса нашего круга для одного решения в ООН.'], ['Прямая связь', 'c_radio', 'Любому лидеру круга можно позвонить ночью. Они тоже могут позвонить вам.', 'Попросить одного из лидеров нашего круга срочно вмешаться.']],
    [['Переговоры в Дакаре', '125', 'Воюющие готовы приехать к вам. Сорвутся переговоры, и винить будут хозяина.', 'Позвать в Дакар две воюющие стороны на переговоры.'], ['Общий отказ', 'v5163', 'Весь круг разом отказывает великой державе. Она ответит каждому отдельно.', 'Вместе со всем кругом отказать великой державе в её требовании.']]
  ],
  rich: [
    [['Государственный заём', 'v5021', 'Банкиры верят вам и дают в долг. Отдавать придётся с процентами.', 'Взять государственный заём под самый малый процент.'], ['Закупка впрок', 'e_128', 'Урожай можно скупить, пока он дёшев. Если цена упадёт ещё, потеряет казна.', 'Скупить арахис, пока цена низкая, и придержать его.']],
    [['Срочный заказ', 'vd4150', 'Заводы делают то, что нужно стране сейчас. Обычный товар в это время не делают.', 'Дать нашим заводам срочный заказ на месяц.'], ['Ярмарка', '190', 'Покупатели едут в Дакар со всего континента. Едут и те, кому нужны ваши секреты.', 'Провести в Дакаре большую торговую ярмарку.']],
    [['Портовые пошлины', '185', 'Вы решаете, кто платит в порту меньше, а кто больше. Обиженные ищут другой порт.', 'Изменить портовые пошлины для одной страны.'], ['Закрытый порт', 'e21_015', 'Порт можно закрыть для чужих судов. Свои купцы тоже потеряют деньги.', 'Закрыть порт для судов одной страны.']]
  ],
  plenty: [
    [['Склады зерна', 'c_cook', 'Их можно открыть там, где голодно. Потом склады пусты, пока их не наполнят снова.', 'Открыть склады зерна там, где сейчас хуже всего.'], ['Поезд с рисом', 'vd31', 'Состав везёт рис туда, куда вы скажете. В пути его могут ограбить.', 'Отправить поезд с рисом в самую голодную область.']],
    [['Врачи на колёсах', 'c_ambul', 'Врачи приезжают к вспышке болезни за сутки. В их больницах в это время некому лечить.', 'Отправить отряд врачей туда, где началась болезнь.'], ['Прививки всем', 'c_vacc', 'Целую область можно привить за месяц. Не всем нравится, когда это обязательно.', 'Привить всех детей в одной области за месяц.']],
    [['Хлеб соседям', 'c_vill2', 'Голодная страна получает ваш хлеб и помнит об этом. Дома спросят, всем ли хватает самим.', 'Отправить хлеб соседней стране, где голодают.'], ['Врачи за границей', 'c_consult', 'Ваши врачи видят в чужих деревнях больше, чем послы. Их могут счесть шпионами.', 'Отправить врачей в страну, отношения с которой надо улучшить.']]
  ],
  bomb: [
    [['Закрытая лаборатория', 'e20_025', 'Учёные живут за забором. Они меньше болтают, но хуже работают.', 'На месяц закрыть лабораторию: никто не входит и не выходит.'], ['Чужой профессор', 'v5177', 'К вам готов переехать физик из Европы. Его страна захочет узнать, почему.', 'Тайно пригласить физика из Европы.']],
    [['Ложный след', 'v3017', 'Чужая разведка ищет уран не там. Повторять обман часто опасно.', 'Пустить чужую разведку по ложному следу.'], ['Торг ураном', '192', 'Руда нужна великим державам. Продадите часть, и они узнают, сколько её у вас.', 'Предложить одной державе немного урана в обмен на помощь.']],
    [['Намёк', 'cuba2', 'Вы даёте понять, что бомба почти готова. Одни уступят, другие решат ударить первыми.', 'Намекнуть сопернику, что бомба почти готова.'], ['Свет для столицы', '131', 'Реактор даёт ток городу. Людей на нём станет больше, и хранить тайну будет труднее.', 'На месяц отдать ток реактора столице.']]
  ],
  shadow: [
    [['Услуга Совета', 'e21_003', 'Большой совет выполнит вашу просьбу. Потом он попросит сам.', 'Попросить Большой совет сети об одной услуге.'], ['Чужая тайна', 'v5130', 'Сеть узнаёт секрет одного человека. Он может узнать, кто спрашивал.', 'Поручить сети узнать тайну одного нашего соперника.']],
    [['Тихая отставка', '125', 'Чиновник в чужой стране вдруг уходит с поста. Остальные делают выводы.', 'Заставить сеть убрать с поста одного чиновника в чужой стране.'], ['Общая касса', 'v5021', 'Филиалы скидываются на ваше дело. Казначеи запоминают, сколько вы взяли.', 'Собрать с филиалов сети деньги на моё дело.']],
    [['Чужие газеты', 'e20_021', 'Газеты трёх стран пишут то, что нужно вам. Один упрямый редактор может всё испортить.', 'Напечатать в газетах послушных стран то, что выгодно нам.'], ['Звонок министру', 'e20_018', 'Министр в чужой столице делает то, о чём вы просите. С каждым разом ему страшнее.', 'Заставить послушное правительство принять нужное нам решение.']]
  ],
  empire: [
    [['Личная гвардия', '156', 'Гвардия служит вам, а не стране. Армия это видит.', 'Поручить личной гвардии дело, которое нельзя доверить армии.'], ['Клятва семей', 'v4136', 'Знатные семьи клянутся вам в верности. Каждая ждёт чего-то взамен.', 'Собрать глав знатных семей и потребовать клятву верности.']],
    [['Милость короны', '143', 'Вы можете возвысить любого человека. Обойдённые считают обиды.', 'Даровать титул и землю одному человеку.'], ['Суд короны', 'e20_018', 'Дело можно забрать у судьи и решить самому. Судьи чувствуют себя лишними.', 'Забрать одно дело у суда и решить его самому.']],
    [['Брачный союз', 'vd5107', 'Семья Сарров роднится с правящим домом. Родня потом просит о многом.', 'Предложить правящей семье другой страны породниться с нами.'], ['Дела наследника', 'v3003', 'Наследник едет вместо вас и учится править. Рядом с ним сразу находятся советчики.', 'Отправить наследника с важным делом вместо меня.']]
  ]
};
const toolCost = stage => ({ stability: stage + 1 });
/* этап пройден: две возможности на выбор. Дал ведущий — его, иначе из списка */
function toolOffer(G, id, stage, gifts, at) {
  const own = (Array.isArray(gifts) ? gifts : []).slice(0, 2).map(x => { const t = cutS(x && x.t, 40), d = cutS(x && x.x, 180), order = cutS(x && x.order, 200); if (!t || !d || !order) return null; const pid = pictureId(x.pic); return { t, x: d, order, pic: wantPic(x.find, PHOTOS[pid] ? pid : goalPhoto({ title: t, text: d, at }, [])) }; }).filter(Boolean);
  const opts = own.length === 2 ? own : TOOLS[id][stage].map(([t, pic, x, order]) => ({ t, pic, x, order })); G.picks = (G.picks || []).concat([{ goal: id, stage, opts }]);
}
function toolTake(G, i) { const p = (G.picks || [])[0], o = p && p.opts[i]; if (!o || goalsLocked()) return; G.picks = G.picks.slice(1); G.tools = (G.tools || []).concat([Object.assign({}, o, { goal: p.goal, stage: p.stage, at: S.clock })]); }
const toolWait = t => { if (!t.used || goalDays(t.used, S.clock) >= TOOL_WAIT) return ''; return new Date(Date.parse(t.used) + TOOL_WAIT * 864e5).toISOString(); };
function toolsBefore(G, at) { (G.tools || []).forEach(t => { if (inOrders(str(t.order, 240))) { t.used = at; goalBonus(minus(toolCost(t.stage))); } }); }

/* ---------- экран ---------- */
let playAsk = null, playLead = '';   /* открытый выбор: кому рассказать { id, to }; какой цели выбирают ведущего */
const playReset = () => { playAsk = null; playLead = ''; };
function openGoal(id) { const G = goalsNow(), s = G.side.find(x => x.id === id); goalView = s ? id : G.main && !(G.picks || []).length ? G.main.id : ''; playReset(); renderLand(); }
function stampEl(x) { const o = OPEN[openOf(x)], d = el('span', 'o-stamp k' + openOf(x)); d.innerHTML = Ic(o.ic); d.append(el('b', '', o.stamp)); return d; }
/* одна дорога на двоих: дело идёт слева, помехи справа */
function tugRow(x, big) {
  const p = clamp(goalPart(x), 0, 100), a = clamp(x.against || 0, 0, 100), d = el('div', 'o-tug'), t = el('div', 'o-way'), i = el('i', 'us'), j = el('i', 'them'), c = el('div', 'o-cap'); i.style.width = p + '%'; j.style.width = a + '%'; t.append(i, j);
  c.append(el('span', '', isMainGoal(x) ? 'Этап ' + (stageOf(x) + 1) + ': ' + p + '%' : big ? 'Ваше дело' : p + '%'), a ? el('span', 'bad', 'Помехи: ' + a + '%') : ''); d.append(t, c); if (a && p + a >= 99) d.append(el('p', 'o-hit', 'Дело упёрлось в помехи и дальше не пойдёт, пока их не станет меньше.')); return d;
}
/* кто мешает и три ответа ему */
function foeBox(x) {
  const f = x.foe, pick = wayPicked(x), s = el('section', 'o-foe'), h = el('div', 'o-fh'), t = el('div'); if (f.id && aliveNpc(f.id)) h.append(framed(f.id, f.who, 'xl')); t.append(el('span', 'o-k', 'Вам мешает'), el('b', '', f.who), el('p', '', f.why)); h.append(t); s.append(h);
  if (f.id && aliveNpc(f.id) && !goalsLocked()) t.append(mBtn('o-link', 'Поговорить', () => talkTo(f.id)));
  const g = el('div', 'o-ways'); f.ways.forEach(w => {
    const W = WAYS[w.k], b = el('button', w === pick ? 'on' : ''), hd = el('span', 'o-wt'), c = waysCost(x, w.k); b.type = 'button'; hd.innerHTML = Ic(W.ic); hd.append(el('b', '', W.t)); const pr = el('span', 'o-pay'); pr.append(el('small', '', c ? 'Сразу' : 'Из будущей пользы'), effRow(c || cutLoss(x))); b.append(hd, el('p', '', w.x), pr); if (w === pick) b.append(el('em', '', 'В приказах'));
    b.disabled = goalsLocked(); b.setAttribute('aria-pressed', w === pick); b.onclick = () => goalAct(() => goalWay(x, w)); g.append(b);
  }); s.append(g); return s;
}
/* сколько пользы уйдёт с новой уступкой */
const cutLoss = x => minus(bScale(isMainGoal(x) ? stageBonus(goalOf(x.id), stageOf(x)) : x.reward, CUT));
/* кто знает о цели, что это даёт и чем грозит */
function knowBox(x) {
  const now = openOf(x), soon = telling(x), key = goalName(x), ask = playAsk && playAsk.id === x.id && playAsk.to > now ? playAsk.to : 0, see = soon || ask || now, s = el('section', 'o-know'), r = el('div', 'o-seals k' + now); s.append(el('h3', 'me-h', 'Кто знает о цели'), r);
  OPEN.forEach((o, i) => { const b = el('button', (i <= now ? 'ok' : '') + (i === now ? ' now' : '') + (i === see && i !== now ? ' see' : '')); b.type = 'button'; b.innerHTML = '<i>' + Ic(o.ic) + '</i>'; b.append(el('span', '', o.t)); b.disabled = i < now || goalsLocked() || soon > 0; b.setAttribute('aria-pressed', i === see); b.onclick = () => { playAsk = i > now ? { id: x.id, to: i } : null; renderLand(); }; r.append(b); });
  s.append(el('p', 'me-text', !see && x.lead ? 'О цели знаете вы и ' + npcOf(x.lead).name + '. Больше никто не помогает и не мешает.' : OPEN[see].x)); if (x.leak && see === now) s.append(el('p', 'o-leak', 'Тайну выдали. ' + x.leak));
  const w = el('div', 'o-prize'), row = (k, b, none) => { const d = el('div'); d.append(el('span', '', k), Object.keys(b).length ? effRow(b) : el('small', '', none)); w.append(d); };
  row(isMainGoal(x) ? 'Польза за этап' : 'Польза', goalProfit(x), 'Станет ясна после хода'); row(see === 1 ? 'Доверие своих' : 'Слава', goalFame(x, see), now === 2 ? 'Люди больше не ждут' : 'Нет: никто не узнает, что это вы задумали'); row('Если сорвётся', minus(goalFailHit(x, see)), 'Никто не заметит'); s.append(w);
  if (x.cuts) s.append(el('p', 'me-sub', 'Польза меньше на ' + x.cuts * 25 + '%: вы уступили часть.'));
  if (soon) { const a = el('div', 'me-act'); a.append(mBtn('me-no', 'Отменить', () => goalAct(() => goalTell(x, soon))), el('span', '', soon === 1 ? 'Расскажете на этом ходу' : 'Объявите на этом ходу')); a.classList.add('g-undo'); s.append(a); }
  else if (ask) { const a = el('div', 'me-act'), b = mBtn('me-go', OPEN[ask].go, () => goalAct(() => { goalTell(x, ask); playAsk = null; })); b.disabled = S.pending.length >= 12; a.append(b, el('span', '', 'Назад не вернуть')); a.classList.add('g-undo'); s.append(a); }
  return s;
}
/* кто ведёт дело и кто за него */
function menBox(x, G) {
  const s = el('section', 'o-men'); s.append(el('h3', 'me-h', 'Кто ведёт дело')); const L = x.lead && aliveNpc(x.lead) ? npcOf(x.lead) : null, r = el('div', 'o-man');
  if (L) { const t = el('div'); t.append(el('b', '', L.name), el('small', '', L.role || '')); r.append(framed(x.lead, L.name), t); s.append(r); }
  if (!goalsLocked()) { if (L) r.append(mBtn('o-link', 'Сменить', () => { playLead = x.id; renderLand(); })); else { s.append(el('p', 'me-text', 'Пока вы сами. Доверенный человек двигает дело и без ваших приказов, но ' + (openOf(x) === 2 ? 'делает это по-своему.' : 'он будет знать вашу тайну.')), mBtn('me-no', 'Поручить человеку', () => { playLead = x.id; renderLand(); })); } }
  else if (!L) s.append(el('p', 'me-text', 'Вы сами.'));
  if (x.ally) { const a = el('div', 'o-man ally'), t = el('div'); t.append(el('span', 'o-k', 'Помогает'), el('b', '', x.ally.who), el('p', '', x.ally.why)); if (x.ally.id && aliveNpc(x.ally.id)) a.append(framed(x.ally.id, x.ally.who)); a.append(t); s.append(a); }
  return s;
}
/* кому поручить дело: список на всю ширину вместо остального */
function leadPick(v, x, G) {
  const s = meHead(v, x.lead ? 'Кому передать дело' : 'Кому поручить дело', openOf(x) ? '' : 'Этот человек узнает о вашей цели.'), a = el('div', 'me-act o-la'); a.append(mBtn('me-no', 'Назад', () => { playLead = ''; renderLand(); }));
  if (x.lead) a.append(mBtn('me-no', 'Вести самому', () => goalAct(() => { goalLead(x, ''); playLead = ''; }))); s.append(a, folkGrid(leadFolk(G), id => goalAct(() => { goalLead(x, id); playLead = ''; })));
}
/* выбор одной возможности из двух и уже полученные */
const payEach = stage => { const p = el('span', 'o-pay'); p.append(el('small', '', 'Каждый раз'), effRow(minus(toolCost(stage)))); return p; };
function pickBox(v, G) {
  const p = (G.picks || [])[0]; if (!p || goalsLocked()) return; const s = meHead(v, 'Этап «' + goalOf(p.goal).st[p.stage][0] + '» пройден. Что вы возьмёте?', 'Одно из двух. Второй возможности уже не будет.'), g = el('div', 'o-two'); s.classList.add('o-pick'); s.append(g);
  p.opts.forEach((o, i) => { const c = el('article', 'g-card'), a = el('div', 'g-open'), t = el('div', 'g-ct'), f = el('div', 'g-cf'); a.append(picEl(o.pic), el('b', '', o.t)); f.append(payEach(p.stage), mBtn('me-go', 'Взять', () => goalAct(() => toolTake(G, i)))); t.append(el('p', '', o.x), f); c.append(a, t); g.append(c); });
}
function toolBox(v, G) {
  const L = G.tools || []; if (!L.length) return; const s = meHead(v, 'Ваши возможности', 'Любую можно применить раз в месяц.'), g = el('div', 'o-tools'); s.append(g);
  L.forEach(o => { const on = inOrders(str(o.order, 240)), w = toolWait(o), b = el('button', 'o-tool' + (on ? ' on' : w ? ' was' : '')), t = el('div'); b.type = 'button'; b.disabled = goalsLocked() || !!w && !on; b.setAttribute('aria-pressed', on); b.onclick = () => goalAct(() => orderFlip(o.order)); t.append(el('b', '', o.t), el('p', '', o.x)); const f = el('div', 'o-tf'); f.append(payEach(o.stage), el('em', '', on ? 'В приказах' : w ? 'Снова с ' + fmtDate(w) : 'Применить')); t.append(f); b.append(picEl(o.pic), t); g.append(b); });
}

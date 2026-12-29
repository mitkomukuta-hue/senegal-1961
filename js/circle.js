'use strict';
/* ============================================================
   circle.js — две вкладки «Кабинета»: ближний круг и характер.
   Круг: пять личных мест, людей ставит игрок, живут они сами (ведущий).
   Характер: восемь весов между противоположностями; их двигают только
   поступки, которые заметил ведущий. Деньги — в money.js.
   Числа считает код, события и причины придумывает ведущий.
   Лежит в world_truth.state: circle, character.
   ============================================================ */
const stateOf = (k, make) => { const W = S.world_truth; W.state = W.state || {}; return W.state[k] = W.state[k] || make(); };
const cut = (x, n) => String(x == null ? '' : x).trim().slice(0, n);

/* ---------- ближний круг ---------- */
/* get и risk видят и игрок, и ведущий; does — что именно меняется при таком умении (1–5); jobs — поручения, пока ведущий не дал своих;
   folk — кто подходит: [id, умение, верность на вид, что о нём известно]. Настоящую верность знает только ведущий */
const HARD = ['', 'чуть труднее', 'немного труднее', 'труднее', 'намного труднее', 'почти невозможно'];
const SEATS = [
  { id: 'guard', t: 'Телохранитель', ic: 'police', get: 'Всегда в двух шагах от вас и первым встречает убийцу.', risk: 'Стоит за вашей спиной с оружием.', does: n => 'Подобраться к вам ' + HARD[n],
    jobs: ['Проверить всех, кто в последние дни приходил во дворец.', 'Менять мои дороги и часы выездов, никому не объясняя.', 'Узнать, кто из охраны берёт деньги у чужих.'],
    folk: [['sylla', 4, 4, 'Уже командует вашей охраной и знает каждый вход во дворец.'], ['dabo', 5, 3, 'Держал пост под огнём. Вас видел только издалека.'], ['diedhiou', 2, 4, 'Чемпион по борьбе. Толпа расступается перед ним, но стрелять он не учился.'], ['kone', 3, 3, 'Старый солдат, за ним стоят все ветераны.']] },
  { id: 'right', t: 'Правая рука', ic: 'dip', get: 'Делает то, что нельзя поручить открыто, и берёт на себя часть ваших дел.', risk: 'Знает почти все ваши тайны.', does: () => 'Можно вести на одну цель больше',
    jobs: ['Встретиться с недовольным офицером и узнать, чего он хочет.', 'Найти того, кто передаёт наши планы Диа.', 'Тихо уговорить одного из министров встать на мою сторону.'],
    folk: [['comrade', 2, 5, 'Прошёл с вами французскую армию. В политике новичок.'], ['kamara', 5, 2, 'Руководит разведкой и помнит всё. О себе не рассказывает.'], ['mariam', 4, 3, 'Ведёт ваш секретариат. Служит и вам, и сети.'], ['drame', 3, 3, 'Умеет достать что угодно и не спрашивает зачем.']] },
  { id: 'adviser', t: 'Советник', ic: 'talk', get: 'Каждый ход говорит, что сделал бы на вашем месте.', risk: 'Советует и в свою пользу.', does: n => 'Советы ' + ['', 'случайные', 'простые', 'дельные', 'сильные', 'лучшие в стране'][n],
    jobs: ['Назвать трёх человек, которым я зря доверяю, и объяснить почему.', 'Понять, чего на самом деле хочет от меня L\'Unité.', 'Написать, чем закончится война, если ничего не менять.'],
    folk: [['cisse', 4, 3, 'Судья. Говорит неприятное в лицо и держится закона.'], ['thiaw', 4, 2, 'Знает все семьи столицы. И все они знают её.'], ['awa', 2, 5, 'Ваша сестра. Скажет правду, но мир знает по книгам.'], ['barry', 5, 2, 'Лучший дипломат в Дакаре. Долго служил прежней власти.']] },
  { id: 'purse', t: 'Личный казначей', ic: 'treasury', get: 'Ведёт ваши тайные деньги и прячет их от чужих глаз.', risk: 'Может брать себе.', does: n => 'Тайные доходы больше на ' + n * 8 + '%',
    jobs: ['Проверить, кто ещё берёт из казны.', 'Спрятать мои деньги надёжнее.', 'Узнать, кто из торговцев столицы богаче, чем говорит.'],
    folk: [['khoury', 5, 2, 'Оптовый торговец. Считает быстрее всех и о себе не забывает.'], ['sokhna', 3, 4, 'Держит в порядке целый рынок. Больших сумм в руках не держала.'], ['toure', 4, 2, 'Знает, где в казне двери. Начальство в министерстве тоже знает его.'], ['mbow', 2, 5, 'Акушерка из Медины. Её никто не заподозрит, но бухгалтерии она не знает.']] },
  { id: 'courier', t: 'Связной', ic: 'courier', get: 'Носит письма врагам, за линию фронта и за границу.', risk: 'Может показать письма другим.', does: n => 'Письмо перехватить ' + HARD[n],
    jobs: ['Послушать, о чём говорят в порту и на рынках.', 'Передать Диа записку, о которой никто не узнает.', 'Отвезти моё личное письмо Модибо Кейте.'],
    folk: [['ndiongue', 3, 4, 'Продаёт газеты и проходит везде, его не замечают.'], ['faty', 4, 3, 'Возит грузы на фронт и знает все посты.'], ['sy_n', 5, 2, 'Хозяйка клуба. У неё бывают все, и она со всеми дружит.'], ['thine', 3, 4, 'Рыбацкий капитан. Ходит в Гамбию ночью и без огней.']] }
];
/* ---------- чей это круг ----------
   У каждого есть лагерь. Один человек меняет показатели своим делом и своей свободой, а лагерь — тем, сколько его людей рядом с вами.
   Поэтому лучшего кандидата нет: смотря кто уже в круге. */
const CAMPS = {
  army: { t: 'Военные', ic: 'mil', m: 'army', two: [{ army: 4 }, 'Офицеры чувствуют себя хозяевами.'], many: [{ army: 7, support: -6 }, 'Страна видит вокруг вас одни погоны.'] },
  net: { t: "Люди L'Unité", ic: 'unite', m: 'stability', two: [{ stability: 3, army: -2 }, 'Сеть узнаёт о ваших планах раньше министров.'], many: [{ stability: 5, army: -7 }, 'Офицеры говорят, что страной правит сеть.'] },
  street: { t: 'Люди с улицы', ic: 'speak', m: 'support', two: [{ support: 4, stability: -1 }, 'Город знает, что у вас есть его люди.'], many: [{ support: 7, stability: -6 }, 'Чиновники не понимают, кто теперь отдаёт приказы.'] },
  old: { t: 'Старая элита', ic: 'arch', m: 'stability', two: [{ stability: 3, support: -2 }, 'Министерства работают спокойнее.'], many: [{ stability: 6, support: -7 }, 'На рынках говорят, что ничего не изменилось.'] },
  kin: { t: 'Семья и друзья', ic: 'support', m: 'support', two: [{ support: -2, army: 1 }, 'Они не предадут, но о кумовстве уже шепчутся.'], many: [{ support: -7, stability: 2 }, 'Все места достаются своим.'] }
};
const CAMP_MIX = [{ support: 3, stability: 2 }, 'В круге нет хозяев: собрались люди из четырёх лагерей. Спорить они будут чаще.'];
/* лагерь, что меняет и каким образом. Плюс и минус есть у каждого */
const TRAITS = {
  sylla: ['army', { stability: 3, support: -2 }, 'Закрывает вас от всех. Простые люди больше не могут к вам подойти.'], dabo: ['army', { army: 4, stability: -2 }, 'Фронт им гордится. Его пост у Гулумбу останется без командира.'], diedhiou: ['street', { support: 4, army: -2 }, 'С ним вас встречают песнями. Офицеры смеются над охраной из борцов.'], kone: ['army', { army: 2, support: 2, stability: -3 }, 'За ним придут ветераны. Молодая охрана его не слушается.'],
  comrade: ['kin', { support: 3, stability: -2 }, 'Говорит с людьми на их языке. Министры не хотят слушать механика.'], kamara: ['old', { stability: 5, support: -4 }, 'Заговоры находит раньше, чем они начнутся. Его папок боятся и невиновные.'], mariam: ['net', { stability: 3, army: -2 }, 'Держит в порядке все ваши дела. Обо всём важном узнаёт и сеть.'], drame: ['army', { army: 4, support: -3 }, 'Достанет армии всё, что нужно. Пропадать со складов будет ещё больше.'],
  cisse: ['old', { stability: 4, army: -3 }, 'Не даст вам нарушить закон. Офицеров это злит.'], thiaw: ['old', { stability: 3, support: -2 }, 'Приведёт к вам старые семьи. Их не любят в бедных кварталах.'], awa: ['kin', { support: 4, stability: -3 }, 'Напоминает вам о простых людях. Министры жалуются, что ими командует сестра.'], barry: ['old', { support: 2, stability: 2, army: -4 }, 'Послы говорят с вами мягче. В казармах его зовут человеком Парижа.'],
  khoury: ['old', { stability: 1, support: -3 }, 'Умножит деньги быстрее всех. Рынок скажет, что вы продались оптовикам.'], sokhna: ['street', { support: 3, stability: -1 }, 'Торговки будут за вас горой. В больших делах ошибается.'], toure: ['old', { stability: 2, support: -1 }, 'Проведёт любую бумагу. Его начальство тоже умеет их читать.'], mbow: ['street', { support: 3, army: -1 }, 'Её любит вся Медина. Счета приходится проверять за ней вдвоём.'],
  ndiongue: ['street', { support: 2, stability: -1 }, 'Слышит, о чём говорит город. Болтает и сам.'], faty: ['army', { army: 3, stability: -2 }, 'Солдаты рады письмам и табаку. Он возит и то, что возить нельзя.'], sy_n: ['old', { stability: 3, support: -2 }, 'За её столиками говорят лишнее. О ваших вечерах там тоже говорят.'], thine: ['street', { support: 2, army: -1 }, 'Ночью пройдёт в Гамбию и обратно. Морские патрули он не любит.']
};
const CAMP_B = { army: { army: 3, support: -2 }, net: { stability: 3, army: -2 }, street: { support: 3, stability: -2 }, old: { stability: 3, support: -2 }, kin: { support: 2, army: -1 } };
/* что лагерь ценит в правителе: черта и нужный полюс. Характер Сарра понемногу сближает его с людьми или ссорит */
const CAMP_LIKE = { army: ['brave', 'b'], net: ['open', 'a'], street: ['folk', 'b'], old: ['calm', 'b'], kin: ['word', 'b'] };
function campMood(id) { const [a, q] = CAMP_LIKE[campOf(id)], p = poleOf(charV(charNow(), a)); return !p ? 0 : p === q ? 1 : -1; }
function moodText(id) { const m = campMood(id), [a, q] = CAMP_LIKE[campOf(id)], A = axisOf(a); return m > 0 ? 'Уважает вас за то, что вы ' + A[q][0].toLowerCase() + '. Верность понемногу растёт.' : m < 0 ? 'Не любит, что вы ' + A[q === 'a' ? 'b' : 'a'][0].toLowerCase() + '. Верность понемногу падает.' : 'Хотел бы видеть вас другим: ' + A[q][0].toLowerCase() + '.'; }
/* открыть нужное место кабинета из любого другого меню */
function goCab(tab, set) { openLand(true, 'cab'); cabTab = tab; if (set) set(); renderLand(); $('#landv').scrollTop = 0; }
const seatsOf = id => SEATS.filter(s => (seatMan(s.id) || {}).id === id);
const campOf = id => { if (TRAITS[id]) return TRAITS[id][0]; const g = grpOf(id), u = typeof unitOf === 'function' ? unitOf(id) : ''; return g === 'net' ? 'net' : u === 'kin' ? 'kin' : u === 'def' ? 'army' : ['work', 'trade', 'town', 'faith', 'land', 'edu'].includes(u) ? 'street' : 'old'; };
const traitB = id => TRAITS[id] ? TRAITS[id][1] : CAMP_B[campOf(id)];
/* свобода: k — насколько сильно он меняет страну, g — как быстро растёт его влияние за неделю */
const FREE = [null, { t: 'Держать близко', k: .5, g: 1, x: 'О каждом шаге спрашивает вас. Пользы вдвое меньше, и ему это обидно.' }, { t: 'Доверять', k: 1, g: 4, x: 'Делает своё дело и докладывает о важном.' }, { t: 'Развязать руки', k: 1.5, g: 9, x: 'Действует сам, иногда без вашего ведома. Быстро становится сильным.' }];
const LOYAL = ['', 'Опасен', 'Недоволен', 'Выжидает', 'Верен', 'Предан'];
const MIGHT = [[0, 'Без вас он никто'], [25, 'К нему прислушиваются'], [50, 'С ним считаются министры'], [70, 'Его боятся']];
const mightWord = n => MIGHT.reduce((w, m) => n >= m[0] ? m[1] : w, '');
/* всё, что даёт круг: люди с их свободой и расклад лагерей. L — [[кто, свобода]] */
function circleSum(L) {
  const o = {}, add = (b, k) => Object.keys(b).forEach(m => { o[m] = (o[m] || 0) + b[m] * k; }), N = {}; L.forEach(([id, f]) => { add(traitB(id), FREE[f || 2].k); const q = campOf(id); N[q] = (N[q] || 0) + 1; });
  const why = []; Object.keys(N).forEach(q => { const T = N[q] >= 3 ? CAMPS[q].many : N[q] === 2 ? CAMPS[q].two : null; if (T) { add(T[0], 1); why.push([q, T[1], T[0]]); } }); if (Object.keys(N).length >= 4) { add(CAMP_MIX[0], 1); why.push(['', CAMP_MIX[1], CAMP_MIX[0]]); }
  Object.keys(o).forEach(m => { o[m] = Math.round(o[m]); if (!o[m]) delete o[m]; }); return { b: o, N, why };
}
const circleL = skip => SEATS.filter(s => s.id !== skip && seatMan(s.id)).map(s => [seatMan(s.id).id, seatMan(s.id).free || 2]);
function diffB(a, b) { const d = {}; Object.keys(Object.assign({}, a, b)).forEach(k => { const n = (a[k] || 0) - (b[k] || 0); if (n) d[k] = n; }); return d; }
function circlePay() { const C = circleNow(), now = rulerOut() ? {} : circleSum(circleL()).b; goalBonus(diffB(now, C.on || {})); C.on = now; }
function setFree(k, f) { const c = seatMan(k); if (!c || busy || rulerOut() || !FREE[f]) return; c.free = f; circlePay(); }
/* двое не поделили власть: спор приходит к Сарру */
const CLASH = { 'army+street': 'Один хочет разгонять толпу, другой говорит, что в толпе его соседи.', 'army+net': 'Военный требует закрыть каналы сети. Человек сети отвечает, что без них армия останется без оружия.', 'army+old': 'Один просит больше денег на армию, другой показывает пустые счета.', 'kin+old': 'Один вас знает с детства, другой знает, как устроены министерства. Каждый считает чужого лишним.', 'net+old': 'Один говорит, что сеть подменяет государство. Другой отвечает, что государство без сети уже упало бы.', 'net+street': 'Сеть любит тишину, а улица хочет знать всё.', 'kin+net': 'Ваш близкий просит держаться от сети подальше.', 'army+kin': 'Военный не хочет обсуждать приказы при человеке без звания.', 'old+street': 'Один зовёт бедные кварталы на приём, другой закрывает перед ними дверь.', 'kin+street': 'Каждый уверен, что лучше знает, чего хотят люди.' };
function courtEvent(C, at) {
  const L = SEATS.map(s => s.id).filter(k => seatMan(k)), P = []; L.forEach((a, i) => L.slice(i + 1).forEach(b => { const x = seatMan(a).id, y = seatMan(b).id, F = (C.feuds || []).concat(FEUDS).find(f => f.includes(x) && f.includes(y)), cl = CLASH[[campOf(x), campOf(y)].sort().join('+')], key = x + y; if ((F || cl) && !(C.courts || []).slice(-3).includes(key)) P.push([a, b, F ? F[2] : cl, key]); }));
  const p = P[Math.floor(Math.random() * P.length)]; if (!p) return false; const A = seatMan(p[0]), B = seatMan(p[1]), an = npcOf(A.id).name, bn = npcOf(B.id).name, fx = (w, l) => { const o = {}; o[CAMPS[campOf(w)].m] = 2; const m = CAMPS[campOf(l)].m; o[m] = (o[m] || 0) - 2; if (!o[m]) { delete o[m]; o.stability = (o.stability || 0) - 1; } return o; };
  C.courts = (C.courts || []).concat([p[3]]).slice(-12); C.courtAt = at;
  const side = (w, l, s, r, wn, ln) => ({ label: 'Поддержать: ' + wn, act: 'court', k: 'side', w: s, l: r, x: wn + ' получит больше власти рядом с вами. ' + ln + ' этого не забудет.' + campSays(fx(w.id, l.id)), fx: fx(w.id, l.id), tags: [[wn.split(' ').pop() + ': верность и влияние растут', 1], [ln.split(' ').pop() + ': верность падает', -1]] });
  queueEvent({ t: at, pic: 'e21_003', title: 'Ссора в вашем круге', text: an + ' (' + seatOf(p[0]).t.toLowerCase() + ') и ' + bn + ' (' + seatOf(p[1]).t.toLowerCase() + ') пришли к вам порознь и просят убрать другого от дел. ' + p[2] + ' Если промолчать, они решат это без вас.', options: [side(A, B, p[0], p[1], an, bn), side(B, A, p[1], p[0], bn, an),
    { label: 'Заставить работать вместе', act: 'court', k: 'peace', w: p[0], l: p[1], x: 'Месяц они будут терпеть друг друга. Оба решат, что вы их не поняли, зато чиновники перестанут выбирать сторону.', fx: { stability: 1 }, tags: [['Влияние обоих падает', -1]] },
    { label: 'Пусть соперничают', act: 'court', k: 'rival', w: p[0], l: p[1], x: 'Каждый будет следить за другим и рассказывать вам. Ни один не станет слишком сильным, но общие дела встанут, и чиновники это почувствуют.', fx: { stability: -2 }, tags: [['Влияние обоих сильно падает', -1]] }] }); return true;
}
/* человек стал слишком сильным и просит своё */
const M_WHO = { army: 'офицеры', support: 'люди на улицах', stability: 'чиновники', treasury: 'купцы' };
const campSays = f => { const g = v => Object.keys(f).filter(k => f[k] * v > 0).map(k => M_WHO[k]).join(' и '), a = g(1), b = g(-1); return (a ? ' Довольны будут ' + a + '.' : '') + (b ? ' Недовольны будут ' + b + '.' : ''); };
function mightEvent(k, c, at) {
  const n = npcOf(c.id), m = CAMPS[campOf(c.id)].m, goal = cut((n.goals || [])[0] || 'больше власти', 110).replace(/[.]+$/, ''); c.asked = at;
  queueEvent({ t: at, pic: 'e21_003', title: n.name + ' просит своё', text: 'К вашему человеку (' + seatOf(k).t.toLowerCase() + ') теперь ходят министры и офицеры. Он пришёл к вам и напомнил, сколько сделал. Он хочет вот чего: ' + goal + '. Отказать ему уже не так просто, как раньше.', options: [
    { label: 'Дать, что он просит', act: 'court', k: 'give', w: k, order: 'Помочь моему человеку, его имя ' + n.name + '. Он хочет: ' + goal + '.', x: 'Он будет вам благодарен и станет ещё сильнее. Другие лагеря увидят, кому вы уступаете.' + campSays({ [m]: 3, [m === 'support' ? 'stability' : 'support']: -3 }), fx: { [m]: 3, [m === 'support' ? 'stability' : 'support']: -3 }, tags: [['Верность растёт', 1]] },
    { label: 'Пообещать и тянуть время', act: 'court', k: 'wait', w: k, x: 'Сейчас ничего не изменится. Через месяц он спросит снова, уже злее.', tags: [['Верность падает', -1]] },
    { label: 'Урезать его власть', act: 'court', k: 'clip', w: k, x: 'Министры снова пойдут к вам, а не к нему. Он потеряет почти всё влияние и затаит обиду.' + campSays({ [m]: -3 }), fx: { [m]: -3 }, tags: [['Верность сильно падает', -1]] }] });
}
function courtAct(o) {
  const C = circleNow(), W = seatMan(o.w), L = o.l && seatMan(o.l), t = (c, d) => { if (c) c.trust = clamp(c.trust + d, 1, 5); }, i = (c, d) => { if (c) c.inf = clamp((c.inf || 0) + d, 0, 100); }; if (!W) return;
  if (o.k === 'side') { t(W, 1); i(W, 12); t(L, -1); if (L) { remember(L.id, 'В споре Сарр встал не на мою сторону, а на сторону другого: ' + npcOf(W.id).name + '.'); } remember(W.id, 'Сарр поддержал меня в споре.'); }
  else if (o.k === 'peace') { i(W, -6); i(L, -6); } else if (o.k === 'rival') { i(W, -20); i(L, -20); if (L) C.feuds = [[W.id, L.id, 'Сарр сам позволил им соперничать.']].concat(C.feuds || []).slice(0, 5); }
  else if (o.k === 'give') { t(W, 1); i(W, 10); addOrder(o.order); remember(W.id, 'Сарр дал мне то, о чём я просил.'); } else if (o.k === 'wait') { t(W, -1); remember(W.id, 'Сарр пообещал, но тянет время.'); } else if (o.k === 'clip') { t(W, -2); W.inf = 15; W.free = 1; remember(W.id, 'Сарр урезал мою власть.'); circlePay(); }
  if (o.fx) goalBonus(o.fx); S.done_now = (S.done_now || []).concat([{ text: 'Решение по событию «Ближний круг»: ' + o.label, status: 'сделано', note: o.x, cls: 'ok', fx: o.fx }]).slice(-6);
}
/* мелочи о каждом: привычка и личная просьба [что просит, цена из тайных денег, млн]. Просьба звучит, когда человек пробыл рядом две недели */
const QUIRKS = {
  sylla: ['Спит в кресле у вашей двери, даже когда его сменили.', 'Просит устроить младшего брата в военную школу.', .1], dabo: ['Садится только лицом к двери.', 'Просит памятный камень своим солдатам, погибшим на посту.', .1], diedhiou: ['Перед каждым выходом надевает амулет, с которым выигрывал бои.', 'Просит построить борцам арену в его квартале.', .4], kone: ['Рассказывает одну и ту же историю про прошлую войну, каждый раз с новым концом.', 'Просит вернуть ветеранам пенсию за прошлый год.', .5],
  comrade: ['Чинит всё, что видит. Ваши часы он уже разобрал.', 'Просит денег на свою мастерскую в порту.', .2], kamara: ['Всегда приходит на пять минут раньше и ждёт за углом.', 'Просит убрать одну папку из архива и не спрашивать какую.', 0], mariam: ['Помнит наизусть все ваши обещания.', 'Просит отдельный кабинет с ключом, который есть только у неё.', .05], drame: ['Торгуется даже за чашку чая.', 'Просит закрыть глаза на один грузовик.', 0],
  cisse: ['Записывает каждый спор в тетрадь, даже проигранный.', 'Просит выпустить старого клиента, которого он не смог спасти.', 0], thiaw: ['Знает, кто с кем не разговаривает и с какого года.', 'Просит вернуть портрет мужа в зал заседаний.', .05], awa: ['Поправляет вам речь прямо на полях.', 'Просит отпустить её на неделю к морю без охраны.', 0], barry: ['Пьёт кофе только из парижской чашки.', 'Просит разрешить переписку с друзьями в Париже.', 0],
  khoury: ['Считает на чётках, но не молитвы, а деньги.', 'Просит разрешения на второй склад в порту.', 0], sokhna: ['Приносит на совещания орехи и следит, кто сколько взял.', 'Просит навес от дождя для всего рынка.', .3], toure: ['Проверяет сдачу дважды, даже в столовой.', 'Просит место за границей для сына.', .3], mbow: ['Половина детей в Медине носит имена, которые выбрала она.', 'Просит две кровати и лампу для своей палаты.', .05],
  ndiongue: ['Свистит, когда за ним идут.', 'Просит новый велосипед.', .02], faty: ['Даёт имена своим грузовикам. Нынешний зовут Фату.', 'Просит шины и ни слова начальству.', .05], sy_n: ['Ни разу не ответила прямо на прямой вопрос.', 'Просит, чтобы полиция не заходила в её клуб.', 0], thine: ['Не выходит в море по пятницам, даже по вашему приказу.', 'Просит мотор для своей пироги.', .05]
};
/* кто кого не терпит с самого начала; остальные ссоры приносит ведущий */
const FEUDS = [['kamara', 'mariam', 'Он год пытается узнать, кому она пишет по ночам.'], ['kamara', 'sy_n', 'Она знает о нём больше, чем он о ней.'], ['cisse', 'drame', 'Судья помнит дело о пропавшем бензине.'], ['toure', 'khoury', 'Спорят о пошлинах третий год.'], ['sylla', 'diedhiou', 'Капитан не верит в амулеты.'], ['thiaw', 'awa', 'Обе считают, что вас надо воспитывать.'], ['barry', 'comrade', 'Дипломат просит механика вытирать ноги.'], ['sokhna', 'khoury', 'Он сбивает ей цены на рынке.'], ['kone', 'dabo', 'Старый солдат не слушает молодых офицеров.']];
const seatOf = id => SEATS.find(s => s.id === id);
const circleNow = () => { const C = stateOf('circle', () => ({ seats: {}, past: [] })); delete C.acc; Object.keys(C.seats).forEach(k => { const c = C.seats[k]; if (!c.skill) Object.assign(c, seatMark(k, c.id)); }); return C; };
/* умение и верность на вид: из списка подходящих, иначе средние */
const seatMark = (k, id) => { const f = seatOf(k).folk.find(x => x[0] === id); return f ? { skill: f[1], trust: f[2] } : { skill: 3, trust: 3 }; };
const seatMan = id => { const c = circleNow().seats[id]; return c && aliveNpc(c.id) ? c : null; };
const seatSkill = id => { const c = seatMan(id); return c ? c.skill : 0; };
/* подходящие на место: те, кого привёл ведущий, и постоянные. Кто уже в круге, второго места не займёт */
function seatFolk(k) {
  const C = circleNow(), on = SEATS.map(s => (seatMan(s.id) || {}).id), seen = [];
  return (C.cands || []).filter(x => x.seat === k).map(x => [x.id, x.skill, x.trust, x.why]).concat(seatOf(k).folk).filter(f => aliveNpc(f[0]) && inCountry(f[0]) && grpOf(f[0]) !== 'enemy' && !on.includes(f[0]) && !seen.includes(f[0]) && seen.push(f[0])).slice(0, 4);
}
const remember = (id, t) => { const n = npcOf(id); if (n) n.memory = (n.memory || []).concat([{ t: S.clock, text: t }]).slice(-40); };
function seatPut(seat, id) {
  const C = circleNow(), s = seatOf(seat); if (busy || rulerOut() || !s || !aliveNpc(id)) return;
  const f = seatFolk(seat).find(x => x[0] === id); seatFree(seat, true); C.seats[seat] = { id, since: S.clock, turn: S.turn, log: [], skill: f ? f[1] : 3, trust: f ? f[2] : 3, free: 2, inf: 10 }; circlePay(); remember(id, 'Сарр взял меня в свой ближний круг: ' + s.t.toLowerCase() + '.');
}
/* сильного человека так просто не убрать */
const outCost = c => { const o = { stability: -2 }, m = CAMPS[campOf(c.id)].m; o[m] = (o[m] || 0) - 2; return o; };
function seatFree(seat, silent) {
  const C = circleNow(), c = C.seats[seat]; if (!c || busy) return; if ((c.inf || 0) >= 50 && c.turn !== S.turn) goalBonus(outCost(c)); delete C.seats[seat]; circlePay();
  /* взяли и передумали до хода: человек об этом ещё не знал */
  const n = npcOf(c.id); if (c.turn === S.turn) { if (n && n.memory) n.memory = n.memory.filter(m => !(m.t === c.since && /ближний круг/.test(m.text))); }
  else { remember(c.id, 'Сарр убрал меня из ближнего круга, а я был: ' + seatOf(seat).t.toLowerCase() + '.'); if (!silent) C.past = C.past.concat([{ id: c.id, seat, at: S.clock, why: 'Вы убрали' }]).slice(-20); }
}
/* поручение лично от Сарра: одно на человека, до хода его можно забрать назад */
function seatJob(k, text) {
  const c = seatMan(k), t = cut(text, 200); if (!c || busy || rulerOut()) return; if (c.job && c.job.turn !== S.turn) return;
  if (!t || c.job && c.job.text === t) delete c.job; else c.job = { text: t, at: S.clock, turn: S.turn };
}
/* с кем из круга человек в ссоре */
function feudOf(id) {
  const on = SEATS.map(s => (seatMan(s.id) || {}).id).filter(Boolean), F = (circleNow().feuds || []).concat(FEUDS), f = F.find(x => x.includes(id) && x.slice(0, 2).every(q => on.includes(q)) && !(circleNow().calm || []).includes(x[0] + x[1]));
  return f ? { id: f[0] === id ? f[1] : f[0], why: f[2], key: f[0] + f[1] } : null;
}
/* личная просьба: от ведущего или своя, один раз */
const wishOf = c => c.wish || (!c.wished && QUIRKS[c.id] && goalDays(c.since, S.clock) >= 14 ? { t: QUIRKS[c.id][1], sum: QUIRKS[c.id][2] } : null);
function answerWish(k, yes) {
  const c = seatMan(k), w = c && wishOf(c), P = purseNow(); if (!w || busy || rulerOut() || yes && P.sum < (w.sum || 0)) return;
  if (yes && w.sum) purseAdd(P, -w.sum, 'Просьба: ' + npcOf(c.id).name, S.clock); c.trust = clamp(c.trust + (yes ? 1 : -1), 1, 5); c.wished = true; delete c.wish; c.did = (yes ? 'Сарр выполнил просьбу: ' : 'Сарр отказал в просьбе: ') + w.t; remember(c.id, c.did);
}
/* тайная проверка: ведущий скажет, каков человек на самом деле. Он может её заметить и обидеться */
function testMan(k) { const c = seatMan(k); if (!c || busy || rulerOut() || c.test != null && c.test !== S.turn) return; if (c.test != null) delete c.test; else c.test = S.turn; }
function applyCircle(L, from, at) {
  const C = circleNow(), one = n => clamp(Math.round(+n) || 0, -1, 1);
  Object.keys(C.seats).forEach(k => { const c = C.seats[k]; if (!aliveNpc(c.id)) { C.past = C.past.concat([{ id: c.id, seat: k, at, why: 'Больше не с вами' }]).slice(-20); delete C.seats[k]; } else delete c.did; });
  /* влияние растёт от свободы; кого держат близко, тот понемногу обижается */
  const w = Math.min(31, Math.max(0, goalDays(from, at))) / 7; Object.keys(C.seats).forEach(k => { const c = C.seats[k], f = c.free || 2; c.inf = clamp((c.inf == null ? 10 : c.inf) + FREE[f].g * w, 0, 100); if (f === 1) { c.sour = (c.sour || 0) + w; if (c.sour >= 4) { c.sour = 0; c.trust = clamp(c.trust - 1, 1, 5); } } c.mood = (c.mood || 0) + campMood(c.id) * w; if (Math.abs(c.mood) >= 4) { c.trust = clamp(c.trust + Math.sign(c.mood), 1, 5); c.mood = 0; } });
  (Array.isArray(L) ? L : []).slice(0, 8).forEach(x => {
    if (!x || !seatOf(x.seat)) return; const c = C.seats[x.seat], F = x.cand;
    if (F && aliveNpc(F.id) && cut(F.why, 140)) C.cands = (C.cands || []).filter(q => q.id !== F.id).concat([{ seat: x.seat, id: F.id, skill: clamp(Math.round(+F.skill) || 3, 1, 5), trust: clamp(Math.round(+F.trust) || 3, 1, 5), why: cut(F.why, 140) }]).slice(-6);
    if (!c) return; const n = npcOf(c.id), note = cut(x.note, 300), end = /^(done|fail)$/.test(x.job || '') && c.job ? x.job : '';
    if (note) c.log = (c.log || []).concat([{ at, note, job: end ? c.job.text : undefined, ok: end ? end === 'done' : undefined }]).slice(-10);
    if (c.test != null && /^[1-5]$/.test(String(x.real || ''))) { c.real = +x.real; c.trust = c.real; c.tested = at; delete c.test; if (note) queueEvent({ t: at, pic: 'c_cards', title: 'Проверка: ' + n.name, text: note, options: [{ label: 'Открыть: ' + n.name, act: 'circle', seat: x.seat, x: 'Дать новое поручение, поговорить или заменить.' }, { label: 'Закрыть', act: 'look' }] }); }
    if (x.wish && cut(x.wish.t, 140) && !wishOf(c)) c.wish = { t: cut(x.wish.t, 140), sum: Math.round(clamp(+x.wish.sum || 0, 0, 5) * 100) / 100 }; if (cut(x.quirk, 120)) c.quirk = cut(x.quirk, 120);
    if (x.feud && aliveNpc(x.feud.id) && cut(x.feud.why, 140) && x.feud.id !== c.id) C.feuds = [[c.id, x.feud.id, cut(x.feud.why, 140)]].concat((C.feuds || []).filter(f => !(f.includes(c.id) && f.includes(x.feud.id)))).slice(0, 5);
    if (x.feud === null) { const f = feudOf(c.id); if (f) C.calm = (C.calm || []).concat([f.key]).slice(-20); }
    if (end === 'done') c.inf = clamp((c.inf || 0) + 8, 0, 100); if (x.trust) c.trust = clamp(c.trust + one(x.trust), 1, 5); const J = (Array.isArray(x.jobs) ? x.jobs : []).map(t => cut(t, 160)).filter(Boolean).slice(0, 3); if (J.length) c.jobs = J;
    if (end) { if (note) queueEvent({ t: at, pic: 'e21_003', title: (end === 'done' ? 'Поручение выполнено: ' : 'Поручение сорвалось: ') + n.name, text: note, options: [{ label: 'Открыть: ' + n.name, act: 'circle', seat: x.seat, x: 'Дать новое поручение, поговорить или заменить.' }, { label: 'Закрыть', act: 'look' }] }); delete c.job; }
    if (x.out) { const why = cut(x.out, 300); delete C.seats[x.seat]; C.past = C.past.concat([{ id: c.id, seat: x.seat, at, why }]).slice(-20); queueEvent({ t: at, pic: 'e21_003', title: 'Ближний круг: ' + n.name, text: why, options: [{ label: 'Понятно', act: 'look' }] }); }
  });
  if (rulerOut()) return circlePay(); circlePay();
  /* не больше одного большого разговора за раз */
  const big = Object.keys(C.seats).find(k => (C.seats[k].inf || 0) >= 60 && !(C.seats[k].asked && goalDays(C.seats[k].asked, at) < 35)); if (big) mightEvent(big, C.seats[big], at);
  else if ((!C.courtAt || goalDays(C.courtAt, at) >= 9) && Object.keys(C.seats).length > 1 && Math.random() < Math.min(1, .3 + w * (Object.keys(circleSum(circleL()).N).length >= 4 ? .9 : .5))) courtEvent(C, at);
}
function circleCtx() {
  const C = circleNow(), o = {}; SEATS.forEach(s => { const c = seatMan(s.id); if (c) o[s.id] = { место: s.t, кто: c.id + ' ' + npcOf(c.id).name, с: c.since.slice(0, 10), умение_1_5: c.skill, верность_на_вид_1_5: c.trust, лагерь: CAMPS[campOf(c.id)].t, чего_ждёт_от_характера_Сарра: moodText(c.id), свобода: FREE[c.free || 2].t.toLowerCase(), влияние_0_100: Math.round(c.inf || 0), даёт: s.get, опасность: s.risk, поручение: c.job ? c.job.text + ' (дано ' + c.job.at.slice(0, 10) + ')' : undefined, нужны_поручения: !c.job && !(c.jobs || []).length || undefined, привычка: c.quirk || (QUIRKS[c.id] || [])[0], в_ссоре_с: feudOf(c.id) ? feudOf(c.id).id + ': ' + feudOf(c.id).why : undefined, просит: wishOf(c) ? wishOf(c).t : undefined, на_этом_ходу: c.did, тайная_проверка: c.test !== undefined || undefined, последнее: (c.log || []).slice(-2).map(x => x.note) }; });
  return Object.keys(o).length ? o : null;
}

/* экран: пять мест сверху, под ними выбранное. seatOpen — какое место открыто, seatSwap — выбираем замену */
let seatOpen = '', seatSwap = false;
const dots5 = (k, n) => { const d = el('span', 'c-dots'), i = el('span'); d.append(el('em', '', k), i); for (let q = 1; q <= 5; q++) i.append(el('i', q <= n ? 'f' : '')); d.setAttribute('aria-label', k + ': ' + n + ' из 5'); return d; };
const seatNews = c => !!c && (c.log || []).some(x => x.at > (S.ui.seatSeen || {})[c.id + c.since] || !(S.ui.seatSeen || {})[c.id + c.since]) && !!(c.log || []).length;
function viewCircle(v) {
  const s = seatOf(seatOpen) || SEATS.find(s => !seatMan(s.id)) || SEATS[0], g = el('div', 'c-seats'); v.append(g);
  SEATS.forEach(q => {
    const c = seatMan(q.id), n = c && npcOf(c.id), b = el('button', 'c-seat' + (c ? '' : ' free') + (q === s ? ' on' : '')); b.type = 'button'; b.setAttribute('aria-pressed', q === s); b.onclick = () => { seatOpen = q.id; seatSwap = false; renderLand(); };
    if (c) b.append(framed(c.id, n.name, 'xl')); else { const f = el('span', 'frame xl'), m = el('span', 'mat'); m.innerHTML = Ic(q.ic); f.append(m); b.append(f); }
    const t = el('span', 'c-st'); t.append(el('em', '', q.t), el('b', '', c ? n.name : 'Никого')); if (c && c.job) t.append(el('small', '', 'Занят поручением')); if (seatNews(c) && q !== s) b.classList.add('new'); b.append(t); g.append(b);
  });
  campBox(v);
  const c = seatMan(s.id); if (c) { (S.ui.seatSeen = S.ui.seatSeen || {})[c.id + c.since] = S.clock; } if (c && !seatSwap) seatView(v, s, c); else seatPick(v, s, c);
  const P = circleNow().past.slice().reverse().filter(p => p.seat === s.id && npcOf(p.id)); if (P.length) { const h = meHead(v, 'Кто был раньше'), d = el('div', 'c-news'); P.slice(0, 4).forEach(x => { const r = el('div', 'c-nr'), t = el('div'); t.append(el('small', '', 'До ' + fmtDate(x.at)), el('b', '', npcOf(x.id).name), el('p', '', x.why)); r.append(framed(x.id, npcOf(x.id).name, 'sm'), t); d.append(r); }); h.append(d); }
}
/* расклад: кого вокруг вас больше и чем это оборачивается */
const campTag = id => { const k = CAMPS[campOf(id)], b = el('span', 'c-camp'); b.innerHTML = Ic(k.ic); b.append(el('span', '', k.t)); return b; };
function campBox(v) {
  const L = circleL(), q = circleSum(L), s = el('section', 'c-bal'), g = el('div', 'c-camps'), r = el('div', 'c-why'); if (!L.length) return; v.append(s);
  Object.keys(CAMPS).forEach(k => { const n = q.N[k] || 0, d = el('div', n > 1 ? 'on' : n ? '' : 'no'); d.innerHTML = Ic(CAMPS[k].ic); d.append(el('b', '', CAMPS[k].t), el('em', '', String(n))); g.append(d); });
  q.why.forEach(([k, t, b]) => { const p = el('p'); p.append(el('span', '', t), effRow(b)); r.append(p); }); const h = el('div', 'c-tot'); h.append(el('span', '', 'Весь круг даёт стране'), Object.keys(q.b).length ? effRow(q.b) : el('b', '', 'ничего')); s.append(g); if (q.why.length) s.append(r); s.append(h);
}
/* кого можно взять. Числа показывают, что изменится вместе с теми, кто уже рядом */
function seatPick(v, s, c) {
  const h = meHead(v, c ? 'Кто заменит: ' + s.t.toLowerCase() : s.t, c ? '' : s.get + ' ' + s.risk), g = el('div', 'c-cands'), base = circleSum(circleL()).b, rest = circleL(s.id); h.append(g); const F = seatFolk(s.id);
  F.forEach(([id, skill, trust, why]) => { const n = npcOf(id), d = el('article', 'c-cand'), t = el('div', 'c-ct'), b = mBtn('me-go', 'Взять', () => { seatPut(s.id, id); seatOpen = s.id; seatSwap = false; rerender(); }), D = diffB(circleSum(rest.concat([[id, 2]])).b, base); b.disabled = busy || rulerOut();
    t.append(el('b', '', n.name), el('small', '', n.role || ''), campTag(id), el('p', '', why), el('p', 'c-way', TRAITS[id] ? TRAITS[id][2] : ''), el('span', 'c-does', s.does(skill)), Object.keys(D).length ? effRow(D) : el('span', 'me-eff', 'Показатели не изменятся'), b); d.append(framed(id, n.name, 'xl'), t); g.append(d); });
  if (!F.length) h.append(el('p', 'me-text', 'Сейчас рядом нет никого подходящего.')); if (c) { const a = el('div', 'me-act'); a.append(mBtn('me-no', 'Не менять', () => { seatSwap = false; renderLand(); })); h.append(a); }
}
const jobBtn = (k, c, text, label) => { const on = c.job && c.job.text === text, b = mBtn('o-link', on ? 'Поручено' : label, () => { seatJob(k, text); rerender(); }); b.disabled = !!c.job && c.job.turn !== S.turn; return b; };
function seatView(v, s, c) {
  const n = npcOf(c.id), w = el('div', 'c-man2'), l = el('section'), r = el('section'), lock = busy || rulerOut(); w.append(l, r); v.append(w);
  l.append(el('h3', 'me-h', n.name), el('p', 'me-sub', (n.role ? n.role + '. ' : '') + s.t + ' с ' + fmtDate(c.since))); const m = el('div', 'c-marks'), fr = c.free || 2, inf = c.inf || 0; m.append(campTag(c.id)); l.append(m, el('p', 'me-text', TRAITS[c.id] ? TRAITS[c.id][2] : s.risk), el('p', 'c-does', s.does(c.skill)));
  /* верность, влияние и свобода */
  const st = el('div', 'c-state'), cell = (k, t, cls) => { const d = el('div', cls || ''); d.append(el('small', '', k), el('b', '', t)); st.append(d); return d; }; cell(c.tested ? 'Верность проверена' : 'Верность на вид', LOYAL[c.trust], 't' + c.trust); const ib = cell('Влияние', mightWord(inf)), br = el('i', 'c-inf'), bi = el('i'); bi.style.width = Math.max(3, inf) + '%'; br.append(bi); ib.append(br); l.append(st); const md = el('button', 'c-mood m' + campMood(c.id), moodText(c.id)); md.type = 'button'; md.onclick = () => { cabTab = 'char'; charTab = 'axes'; renderLand(); }; l.append(md);
  const fw = el('div', 'c-free'), sw = el('div', 'p-sw'); fw.append(el('h4', '', 'Сколько воли ему дать')); [1, 2, 3].forEach(i => { const b = el('button', i === fr ? 'on' : '', FREE[i].t); b.type = 'button'; b.disabled = lock; b.setAttribute('aria-pressed', i === fr); b.onclick = () => { setFree(s.id, i); rerender(); }; sw.append(b); }); const own = {}; Object.keys(traitB(c.id)).forEach(k => { const n = Math.round(traitB(c.id)[k] * FREE[fr].k); if (n) own[k] = n; }); fw.append(sw, el('p', '', FREE[fr].x), effRow(own)); r.append(fw); const qk = c.quirk || (QUIRKS[c.id] || [])[0], F = feudOf(c.id), W = wishOf(c);
  if (qk) l.append(el('p', 'c-quirk', qk)); 
  if (F) { const d = el('div', 'c-feud'), t = el('div'); t.append(el('b', '', 'Не ладит: ' + npcOf(F.id).name), el('p', '', F.why)); d.append(framed(F.id, npcOf(F.id).name, 'sm'), t); if (!lock) d.append(jobBtn(s.id, c, 'Помириться: ' + npcOf(F.id).name + '.', 'Помирить')); l.append(d); }
  if (!lock) { const a = el('div', 'me-act'); a.append(mBtn('me-go', 'Поговорить', () => talkTo(c.id)), mBtn('me-no' + (c.test != null ? ' on' : ''), c.test != null ? 'Проверяете' : 'Проверить верность', () => { testMan(s.id); rerender(); }), mBtn('me-no', 'Заменить', () => { seatSwap = true; renderLand(); }), mBtn('me-no', 'Убрать', () => { seatFree(s.id); rerender(); })); l.append(a); if (inf >= 50 && c.turn !== S.turn) { const o = el('p', 'c-cost'); o.append(el('span', '', 'Он слишком силён. Если его убрать:'), effRow(outCost(c))); l.append(o); } }
  if (W && !lock) { const d = el('div', 'c-wish'), a = el('div', 'me-act'), y = mBtn('me-go', W.sum ? 'Дать ' + mln(W.sum) : 'Разрешить', () => { answerWish(s.id, true); rerender(); }); y.disabled = purseNow().sum < (W.sum || 0); a.append(y, mBtn('me-no', 'Отказать', () => { answerWish(s.id, false); rerender(); })); if (y.disabled) a.append(el('span', '', 'В тайнике ' + mln(purseNow().sum))); d.append(el('p', '', W.t), a); r.append(d); }
  const o = el('section', 'g-ord'); r.prepend(o); const J = c.job, old = J && J.turn !== S.turn; o.append(el('h3', 'me-h', old ? 'Выполняет' : 'Лично поручить'));
  if (old) o.append(el('p', 'c-job', J.text), el('p', 'me-sub', 'С ' + fmtDate(J.at)));
  else if (!lock) {
    const L = (c.jobs || []).length ? c.jobs : s.jobs, own = J && !L.includes(J.text) && !/^Помириться/.test(J.text) ? [J.text] : [];
    L.concat(own).forEach(t => { const on = J && J.text === t, b = el('button', on ? 'on' : ''); b.type = 'button'; b.setAttribute('aria-pressed', !!on); b.append(el('span', '', t), el('em', '', on ? 'Поручено' : 'Поручить')); b.onclick = () => { seatJob(s.id, t); rerender(); }; o.append(b); });
    const f = el('form', 'g-say'), i = el('input'), b = mBtn('me-no', 'Поручить'); b.type = 'submit'; b.onclick = null; i.type = 'text'; i.maxLength = 200; i.placeholder = 'Своё поручение'; i.setAttribute('aria-label', 'Своё поручение'); f.append(i, b); o.append(f); f.onsubmit = e => { e.preventDefault(); if (i.value.trim()) { seatJob(s.id, i.value); rerender(); } };
  }
  const L = (c.log || []).slice().reverse(); if (L.length) { r.append(el('h3', 'me-h c-lh', s.id === 'adviser' ? 'Что советует' : 'Что было'), goalStory(c.log.map(x => ({ at: x.at, note: x.note, d: x.ok === undefined ? 0 : x.ok ? 1 : -1, mark: '' })))); }
}

/* ---------- характер ---------- */
/* полюс: название, снимок, прибавки, что даёт, чем мешает. Слева отрицательный полюс, справа положительный */
const AXES = [
  { id: 'mercy', a: ['Безжалостный', 'cong2', { stability: 4, support: -4 }, 'Вам боятся перечить', 'Враги дерутся до последнего'], b: ['Милосердный', 'c_carry', { support: 4, army: -3 }, 'Враги охотнее сдаются', 'Виновные ждут, что и их простят'] },
  { id: 'word', a: ['Обманщик', 'c_cards', { treasury: 2, support: -4 }, 'Никто не угадает, что вы сделаете', 'Договоры с вами требуют залога'], b: ['Человек слова', '162', { support: 3, treasury: -1 }, 'С вами договариваются без бумаг', 'Невыгодные обещания тоже придётся держать'] },
  { id: 'brave', a: ['Осторожный', '158', { stability: 4, army: -3 }, 'Застать вас врасплох трудно', 'Офицеры шепчутся, что вы прячетесь'], b: ['Смелый', '157', { army: 5, stability: -3 }, 'Солдаты идут за вами', 'До вас легче добраться'] },
  { id: 'give', a: ['Жадный', 'v5021', { treasury: 3, support: -4 }, 'Казна теряет меньше', 'Верность вам дорожает'], b: ['Щедрый', 'c_vill2', { support: 4, treasury: -2 }, 'Люди помнят добро', 'Просителей становится всё больше'] },
  { id: 'open', a: ['Скрытный', 'c_radio', { stability: 3, support: -3 }, 'Ваши планы трудно раскрыть', 'Свои гадают, что вы задумали'], b: ['Открытый', 'unesco2', { support: 4, stability: -2 }, 'Вам верят газеты и послы', 'Враги больше знают о ваших планах'] },
  { id: 'fair', a: ['Мстительный', 'cong8', { army: 3, support: -3 }, 'Обидеть вас боятся', 'Обиженные ищут друг друга'], b: ['Справедливый', 'v2032', { stability: 4, army: -2 }, 'Споры несут к вам, а не решают ножом', 'Друзья не дождутся поблажек'] },
  { id: 'folk', a: ['Недоступный', '143', { stability: 3, support: -4 }, 'Каждое ваше слово весомо', 'О бедах вы узнаёте последним'], b: ['Близкий к людям', '190', { support: 5, stability: -2 }, 'Вам рассказывают то, о чём молчат чиновники', 'Охране труднее вас беречь'] },
  { id: 'calm', a: ['Вспыльчивый', 'suez3', { army: 3, stability: -3 }, 'Приказы выполняют бегом', 'Плохие новости от вас прячут'], b: ['Терпеливый', 'v3008', { stability: 3, army: -2 }, 'Вас трудно втянуть в чужую игру', 'Терпение принимают за слабость'] }
];
const TRAIT_AT = 40, TRAIT_STRONG = 75;
const axisOf = id => AXES.find(a => a.id === id);
/* прибавка растёт вместе с чертой: полная (вдвое больше записанной в AXES) — на самом краю, посередине её нет. C.on — что уже начислено */
const poleMax = (A, q) => bScale(A[q][2], 2);
function axisBonus(A, v) { const o = {}, M = v && A[v < 0 ? 'a' : 'b'][2]; Object.keys(M || {}).forEach(k => { const n = Math.round(M[k] * 2 * Math.abs(v) / 100); if (n) o[k] = n; }); return o; }
function axisPay(C, A) { const was = C.on[A.id] || {}, now = axisBonus(A, C.v[A.id] || 0), d = {}; Object.keys(Object.assign({}, was, now)).forEach(k => { const n = (now[k] || 0) - (was[k] || 0); if (n) d[k] = n; }); goalBonus(d); C.on[A.id] = now; }
const charNow = () => { const C = stateOf('character', () => ({ v: {}, log: [], nick: [], on: {}, grow: true })); if (!C.grow) { C.grow = true; AXES.forEach(A => axisPay(C, A)); } return C; };
const charV = (C, id) => C.v[id] || 0;
/* какой полюс уже стал чертой: 'a', 'b' или '' */
const poleOf = n => n <= -TRAIT_AT ? 'a' : n >= TRAIT_AT ? 'b' : '';
function applyCharacter(L, nick, at) {
  const C = charNow();
  (Array.isArray(L) ? L : []).slice(0, 4).forEach(x => {
    const A = x && axisOf(x.axis), d = Math.round(clamp(+(x && x.d) || 0, -30, 30)), why = cut(x && x.why, 160); if (!A || !d || !why) return;
    const was = charV(C, A.id), now = clamp(was + d, -100, 100), p = poleOf(was), q = poleOf(now);
    C.v[A.id] = now; C.log = C.log.concat([{ at, axis: A.id, d, why }]).slice(-60);
    axisPay(C, A); imagePay(); if (p === q) return;
    if (q) { const t = A[q]; queueEvent({ t: at, pic: t[1], title: 'О вас говорят: ' + t[0].toLowerCase(), text: why.replace(/([^.!?])$/, '$1.') + ' ' + t[3] + '. ' + t[4] + '.', options: [{ label: 'Посмотреть, что это даёт', act: 'char', x: 'Ваш характер меняет показатели страны.' }, { label: 'Закрыть', act: 'look' }] }); }
  });
  if (nick && nick.name) { const n = { name: cut(nick.name, 40), by: cut(nick.by, 60), why: cut(nick.why, 160), at }; C.nick = C.nick.filter(x => x.name.toLowerCase() !== n.name.toLowerCase()).concat([n]).slice(-3); }
}
function characterCtx() {
  const C = charNow();
  return { весы: AXES.map(a => a.id + ' ' + charV(C, a.id) + ' (−100 ' + a.a[0].toLowerCase() + ', +100 ' + a.b[0].toLowerCase() + ')').join('; '), черты: AXES.filter(a => poleOf(charV(C, a.id))).map(a => { const t = a[poleOf(charV(C, a.id))]; return t[0] + ': ' + t[3] + '; ' + t[4]; }), прозвища: C.nick.map(n => n.name + ' (' + n.by + ')'), последние_поступки: C.log.slice(-6).map(x => x.why) };
}
/* окошко над весами: слева и справа — что будет на самом краю, посередине — что даёт черта сейчас и за какие поступки.
   Мышью показывается при наведении, пальцем — касанием, с клавиатуры — при переходе на кнопку */
function axisTip(C, a, side) {
  const x = charV(C, a.id), q = side === 'm' ? x < 0 ? 'a' : x > 0 ? 'b' : '' : side, d = el('div', 'h-tip ' + side), t = q && a[q], n = side === 'm' ? Math.abs(x) : 100;
  if (!q) { d.append(el('b', '', 'Пока ни то ни другое'), el('p', '', 'Ваши поступки ещё ничего не показали.')); return d; }
  const e = side === 'm' ? axisBonus(a, x) : poleMax(a, q); d.append(el('b', '', t[0] + ', ' + n + '%'), Object.keys(e).length ? effRow(e) : el('p', '', 'Пока слишком слабо, чтобы что-то менять.'));
  if (side !== 'm' || n >= TRAIT_AT) d.append(el('p', '', t[3] + '. ' + t[4] + '.'));
  const L = side === 'm' ? C.log.filter(z => z.axis === a.id).slice(-3).reverse() : []; if (L.length) { const o = el('ul'); L.forEach(z => { const li = el('li'); li.append(el('span', '', z.why), el('em', '', (z.d < 0 ? '← ' : '') + Math.abs(z.d) + (z.d > 0 ? ' →' : ''))); o.append(li); }); d.append(o); } return d;
}
/* «Характер» из двух частей: каким Сарр стал по поступкам и кем хочет казаться. Одно тянет за собой другое */
let charTab = 'axes';
function viewChar(v) {
  const nav = el('nav', 'subtabs two'), I = imageNow(); v.append(nav); [['axes', 'Каким вы стали', 'law'], ['image', 'Образ', 'seat']].forEach(([k, t, ic]) => { const b = el('button', k === charTab ? 'on' : ''); b.type = 'button'; b.innerHTML = Ic(ic); b.append(el('span', '', t)); if (k === 'image' && I.ask) b.append(el('em', '', '1')); b.onclick = () => { charTab = k; imageSwap = false; renderLand(); $('#landv').scrollTop = 0; }; nav.append(b); });
  (charTab === 'image' ? viewSelf : viewAxes)(v);
}
function viewAxes(v) {
  const C = charNow(), w = el('div', 'h-wrap'), l = el('aside', 'h-man'), r = el('div'); w.append(l, r); v.append(w);
  l.append(framed('sarr', 'Измаил Сарр', 'xl'), el('b', 'h-name', 'Измаил Сарр'));
  const G = imageOf(imageNow().id), want = {}; if (G) { G.axes.forEach(([a, q]) => { want[a] = q; }); const n = imageFaith(G, imageNow()), b = el('button', 'h-img'), t = el('span'); b.type = 'button'; t.append(el('small', '', 'Ваш образ'), el('b', '', G.t), el('em', '', faithWord(n) + ', ' + n + '%')); b.append(picEl(G.pic), t); b.onclick = () => { charTab = 'image'; renderLand(); }; l.append(b); }
  C.nick.slice().reverse().forEach(n => { const d = el('div', 'h-nick'); d.append(el('b', '', '«' + n.name + '»'), el('small', '', n.by), el('p', '', n.why)); l.append(d); });
  const T = AXES.filter(a => poleOf(charV(C, a.id))).sort((a, b) => Math.abs(charV(C, b.id)) - Math.abs(charV(C, a.id)));
  if (T.length) { const g = el('div', 'h-traits'); T.forEach(a => { const x = charV(C, a.id), t = a[poleOf(x)], d = el('div', 'h-trait'), c = el('span', 'h-tt'); c.append(el('b', '', (Math.abs(x) >= TRAIT_STRONG ? 'Очень ' : '') + (Math.abs(x) >= TRAIT_STRONG ? t[0].toLowerCase() : t[0])), effRow(axisBonus(a, x))); d.append(picEl(t[1]), c); g.append(d); }); r.append(g); }
  const s = meHead(r, 'Каким вас делают поступки'), box = el('div', 'h-axes'); s.append(box); let shown = null; const hide = () => { if (!shown) return; shown.tip.remove(); shown.row.classList.remove('sa', 'sm', 'sb'); shown = null; };
  AXES.forEach((a, i) => {
    const x = charV(C, a.id), p = poleOf(x), d = el('div', 'h-axis' + (i > 4 ? ' up' : '')), row = el('div', 'h-row'), line = el('button', 'h-line' + (p ? ' got' : '')), f = el('i', 'h-fill'), k = el('i', 'h-knob');
    f.style.left = Math.min(50, 50 + x / 2) + '%'; f.style.width = Math.abs(x) / 2 + '%'; k.style.left = 50 + x / 2 + '%'; line.append(el('i', 'h-tk m'), el('i', 'h-ghost'), f, k); line.setAttribute('aria-label', a.a[0] + ' или ' + a.b[0].toLowerCase());
    const zone = (b, side) => { b.type = 'button'; const show = () => { if (shown && shown.row === row && shown.side === side) return; hide(); const tip = axisTip(C, a, side); shown = { row, side, tip }; row.classList.add('s' + side); d.append(tip); if (innerWidth < 1200) tip.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }; b.onpointerenter = e => { if (e.pointerType === 'mouse') show(); }; b.onfocus = show; b.onblur = hide; b.onclick = show; return b; };
    row.append(zone(el('button', 'h-pole' + (p === 'a' ? ' got' : ''), a.a[0]), 'a'), zone(line, 'm'), zone(el('button', 'h-pole r' + (p === 'b' ? ' got' : ''), a.b[0]), 'b')); d.onpointerleave = e => { if (e.pointerType === 'mouse') hide(); }; if (want[a.id]) row.children[want[a.id] === 'a' ? 0 : 2].append(el('small', 'h-want', 'Этого ждут от вас')); d.append(row); box.append(d);
  });
}

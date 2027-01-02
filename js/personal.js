'use strict';
/* ============================================================
   personal.js — «Кабинет» Сарра: личное пространство игрока. Вкладки:
   цели (goals.js), ближний круг и характер (circle.js), деньги (money.js); образ — внутри характера.
   ============================================================ */
const mBtn = (cls, t, fn) => { const b = el('button', cls, t); b.type = 'button'; b.onclick = fn; return b; };
function meHead(v, t, sub) { const s = el('section', 'me-s'), h = el('h3', 'me-h', t); s.append(h); if (sub) s.append(el('p', 'me-sub', sub)); v.append(s); return s; }
function bonusRow(k, t) { const d = el('div', 'me-bn'); d.append(el('span', '', k), el('b', '', t)); return d; }
function goalBar(p) { const d = el('div', 'me-bar'), i = el('i'); i.style.width = clamp(p || 0, 0, 100) + '%'; d.append(i); d.setAttribute('role', 'progressbar'); d.setAttribute('aria-valuenow', p || 0); const w = el('div', 'me-pr'); w.append(d, el('b', '', (p || 0) + '%')); return w; }
const rerender = () => { renderLand(); if (typeof renderTop === 'function') renderTop(); save(); };
/* ---------- «Кабинет» ---------- */
let cabTab = 'goals';
const CAB_TABS = [['goals', 'Цели', 'star'], ['circle', 'Круг', 'group'], ['char', 'Характер', 'law'], ['purse', 'Деньги', 'treasury']];
/* шаг назад внутри кабинета: подпись кнопки или пусто, если показана сама вкладка */
const cabInside = () => goalView ? 'Все цели' : '';
const cabReset = () => { seatSwap = imageSwap = false; goalView = seatOpen = cashOpen = ''; playReset(); };
function renderCab(v) {
  const T = CAB_TABS.filter(t => t[0] === 'goals' || !rulerOut());
  if (!T.some(t => t[0] === cabTab)) { cabTab = T[0][0]; goalView = ''; }
  const nav = el('nav', 'ptabs'); if (T.length > 1) v.append(nav);
  T.forEach(([k, l, ic]) => { const b = el('button', k === cabTab ? 'on' : ''); b.type = 'button'; b.innerHTML = Ic(ic); b.append(el('span', '', l)); b.onclick = () => { cabTab = k; cabReset(); renderLand(); }; nav.append(b); });
  ({ goals: viewGoals, circle: viewCircle, char: viewChar, purse: viewPurse})[cabTab](v);
}
/* плитка со снимком: название, строка под ним и отметка выбора */
function meCard(pic, title, sub, cls, fn) {
  const b = el('button', 'me-card ' + (cls || '')); b.type = 'button'; b.onclick = fn; const t = el('div', 'me-ct'); t.append(el('b', '', title)); if (sub) t.append(el('span', 'me-cs', sub)); b.append(picEl(pic), t); return b;
}

/* ---------- образ: кем Сарр хочет быть для страны ----------
   Образ один. Он держится на двух чертах характера (axes), а черты меняют только поступки: обещал быть смелым, а сам прячешься —
   люди перестают верить. Верят сильнее — больше и прибавка, и злость тех, кому такой правитель не нравится.
   По ходу игры жизнь ставит вопросы (ask), и ответы становятся частью образа (facts). Их придумывает ведущий, ASKS — запас.
   Лежит в player_known: image { id, since, turn, was, turns (сколько раз менял), bond (что добавили решения), on (начислено), facts, ask, asked, said, log }; обращение — в self.title */
const IMAGES = [
  { id: 'soldier', t: 'Солдат', pic: '157', call: 'Генерал Сарр', x: 'Спит в казарме, ест из общего котла и сам едет туда, где стреляют.', axes: [['brave', 'b'], ['word', 'b']], gives: { army: 11, stability: 4 }, minus: { support: -5 }, hates: 'Послы и адвокаты ждут, когда вы снимете форму.' },
  { id: 'father', t: 'Отец нации', pic: '179', call: 'Отец нации', x: 'Прощает заблудших, сидит со стариками и говорит со страной, как с семьёй.', axes: [['mercy', 'b'], ['folk', 'b']], gives: { support: 9, stability: 6 }, minus: { army: -5 }, hates: 'Офицеры считают, что за вашу доброту платят они.' },
  { id: 'iron', t: 'Железная рука', pic: '158', call: 'Председатель Сарр', x: 'Приказывает один раз. Что он задумал, узнают последними.', axes: [['mercy', 'a'], ['open', 'a']], gives: { stability: 12, army: 3 }, minus: { support: -7 }, hates: 'Студенты и союзы молчат и запоминают.' },
  { id: 'friend', t: 'Свой человек', pic: '190', call: 'Брат Сарр', x: 'Ходит пешком, торгуется на рынке и отвечает на любые вопросы.', axes: [['folk', 'b'], ['open', 'b']], gives: { support: 13 }, minus: { stability: -5 }, hates: 'Старые семьи и чиновники считают, что так страной не правят.' },
  { id: 'judge', t: 'Справедливый судья', pic: 'e20_018', call: 'Президент Сарр', x: 'Слушает обе стороны и со своих спрашивает так же, как с чужих.', axes: [['fair', 'b'], ['calm', 'b']], gives: { stability: 9, support: 5 }, minus: { army: -4 }, hates: 'Друзья, которые ждали поблажек, ищут другого друга.' },
  { id: 'king', t: 'Повелитель', pic: '156', call: 'Его превосходительство', x: 'Выезжает с конной гвардией, дарит щедро и ничего не объясняет.', axes: [['folk', 'a'], ['give', 'b']], gives: { stability: 9, support: 4 }, minus: { treasury: -8 }, hates: 'Бедные кварталы считают, сколько стоят ваши кони.' }
];
/* вопросы, которые ставит жизнь: [ответ, снимок, что стало правдой, каким образам это к лицу, каким нет] */
const ASKS = [
  { id: 'home', t: 'Где вы будете жить?', x: 'Дворец стоит пустой. В казарме до сих пор застелена ваша койка.', pic: '143', o: [['Во дворце', '143', 'Живёт во дворце', ['king'], ['friend', 'soldier']], ['В казарме', '149', 'Живёт в казарме', ['soldier'], ['king']], ['В обычном доме в Медине', 'e20_017', 'Живёт в Медине, среди соседей', ['friend', 'father'], ['king', 'iron']]] },
  { id: 'ride', t: 'На чём вы поедете?', x: 'Завтра вас ждут на рынке Сандага. Улицы уже полны людей.', pic: '141', o: [['С мотоциклистами', '158', 'Ездит с мотоциклистами', ['king', 'iron'], ['friend']], ['В армейском джипе', '162', 'Ездит в армейском джипе', ['soldier'], ['father']], ['Пешком', '141', 'Ходит по городу пешком', ['friend', 'father'], ['king', 'iron']]] },
  { id: 'pay', t: 'Какое жалованье вам записать?', x: 'Казначей ждёт с открытой книгой. Прежний президент получал больше сорока учителей.', pic: 'e20_025', o: [['Как у прежнего президента', 'e20_025', 'Получает как прежний президент', ['king'], ['friend', 'soldier']], ['Как у простого офицера', '154', 'Получает как простой офицер', ['soldier', 'judge'], ['king']], ['Никакого', '179', 'Отказался от жалованья', ['father', 'friend'], []]] },
  { id: 'face', t: 'Куда повесить ваш портрет?', x: 'Художник закончил. Две тысячи копий сохнут во дворе типографии.', pic: '140', o: [['На каждую улицу', '140', 'Его портрет на каждой улице', ['king', 'iron'], ['friend', 'judge']], ['Только в министерства', 'e20_025', 'Его портреты висят в министерствах', ['judge'], []], ['Сжечь все', '133', 'Велел сжечь свои портреты', ['friend', 'soldier'], ['king']]] },
  { id: 'mother', t: 'Что делать с матерью дезертира?', x: 'Она третий день сидит у ворот. Её сына завтра судят.', pic: 'c_1_14', o: [['Выйти к ней', 'c_1_14', 'Вышел к матери дезертира', ['father', 'friend'], ['iron']], ['Ждать решения суда', 'e20_018', 'Не вмешался в суд над дезертиром', ['judge'], ['father']], ['Приказать ей уйти', 'v3011', 'Прогнал мать дезертира от ворот', ['iron'], ['father', 'friend']]] },
  { id: 'car', t: 'Что делать с белым автомобилем?', x: 'Купцы подарили его вам сегодня утром. Ключи лежат на вашем столе.', pic: 'v3003', o: [['Ездить самому', 'v3003', 'Ездит на подаренном белом автомобиле', ['king'], ['judge', 'soldier']], ['Отдать больнице', 'c_hosp', 'Отдал больнице подаренный автомобиль', ['father', 'friend'], []], ['Вернуть купцам', '185', 'Вернул купцам дорогой подарок', ['judge'], ['king']]] },
  { id: 'coffin', t: 'Как проститься с погибшими?', x: 'В Тиесе хоронят восьмерых солдат. Ждут ответа, будете ли вы.', pic: '154', o: [['Нести гроб вместе со всеми', '149', 'Нёс гроб солдата', ['soldier', 'father'], ['king']], ['Сказать речь', '145', 'Говорил речь над погибшими', ['king', 'judge'], []], ['Прислать венок', '154', 'Прислал на похороны венок', ['iron'], ['soldier', 'friend']]] },
  { id: 'joke', t: 'Что делать с театром?', x: 'Вчера на сцене был смешной генерал, очень похожий на вас. Зал смеялся до слёз.', pic: 'unesco2', o: [['Прийти и смеяться со всеми', 'unesco1', 'Смеялся в театре над самим собой', ['friend', 'judge'], ['iron']], ['Закрыть театр', 'v3011', 'Закрыл театр за шутку', ['iron'], ['friend', 'father', 'judge']], ['Сделать вид, что не знаете', '143', 'Промолчал о шутке в театре', ['king'], ['friend']]] },
  { id: 'lang', t: 'На каком языке говорить?', x: 'До прямого эфира десять минут. На столе два текста одной и той же речи.', pic: 'unesco2', o: [['На французском', 'v5177', 'Говорит со страной на французском', ['king', 'judge'], ['friend']], ['На волоф', 'v5201', 'Говорит со страной на волоф', ['friend', 'father'], []], ['Без бумажки', '145', 'Говорит со страной без бумажки', ['soldier', 'friend'], ['king']]] }
];
/* что выйдет из ответа: простыми словами и сразу в показателях. Порядок тот же, что у ответов в ASKS */
const ASK_END = {
  home: [['Во дворце удобно принимать послов, и чиновники снова знают, где власть. Беднякам не понравится, что вы живёте как прежний президент.', { stability: 3, support: -2 }], ['Солдаты увидят, что вы остались с ними. Чиновникам придётся ходить за подписью в казарму, и бумаги пойдут медленнее.', { army: 3, stability: -1 }], ['Соседи смогут остановить вас у ворот и рассказать о своих бедах. Охранять вас на узкой улице будет трудно.', { support: 3, stability: -2 }]],
  ride: [['Проезд будет быстрым и безопасным, и все увидят силу власти. Торговцев разгонят с дороги, и они этого не забудут.', { stability: 2, support: -2 }], ['Солдаты будут довольны, что вы ездите как они. Горожанам военная машина на рынке напомнит о перевороте.', { army: 2, support: -1 }], ['Люди пожмут вам руку и расскажут, что подорожало. Охрана не сможет закрыть вас от толпы.', { support: 3, stability: -1 }]],
  pay: [['Богатые семьи и чиновники решат, что порядки не меняются, и успокоятся. Учителя сравнят ваше жалованье со своим.', { stability: 2, support: -3, treasury: -.1 }], ['Офицеры оценят, что вы не ставите себя выше их. Министрам придётся урезать своё жалованье, и они будут ворчать.', { army: 2, stability: -1 }], ['О вашем отказе заговорят на каждом рынке. Чиновники испугаются, что без жалованья оставят и их.', { support: 3, stability: -2 }]],
  face: [['Каждый будет знать вас в лицо, и власть станет заметнее. Расклейка стоит денег, а многие скажут, что вы любуетесь собой.', { stability: 3, support: -2, treasury: -.2 }], ['Чиновники увидят, кому они служат, и станут внимательнее. На улицах ничего не изменится.', { stability: 1 }], ['Людям понравится, что вы не хотите поклонения. Но в дальних деревнях так и не узнают, кто теперь правит.', { support: 2, stability: -1 }]],
  mother: [['О вашем разговоре узнает весь город, и люди решат, что вас можно просить о милости. Офицеры скажут, что теперь побег сойдёт с рук, и часть солдат уйдёт домой.', { support: 3, army: -2 }], ['Судьи увидят, что вы не вмешиваетесь в их дела. Женщина останется у ворот, и прохожие будут её жалеть.', { stability: 2, support: -1 }], ['Солдаты поймут, что за побег не прощают, и бежать станут реже. Город будет долго рассказывать, как мать увели от ворот.', { army: 2, support: -3 }]],
  car: [['Купцы будут ждать от вас ответной услуги и поддержат порядок. Город увидит, что вы берёте подарки.', { stability: 1, support: -2 }], ['Больница получит машину для больных, и об этом напишут в газете. Купцы обидятся, что подарком распорядились без них.', { support: 3, stability: -1 }], ['Чиновники поймут, что вас нельзя купить, и сами станут осторожнее. Купцы придержат деньги, которые хотели дать казне.', { stability: 2, treasury: -.3 }]],
  coffin: [['Солдаты увидят вас рядом с собой в самый тяжёлый день. Дела в Дакаре на это время встанут.', { army: 3, stability: -1 }], ['Речь услышат по радио по всей стране, и она многих успокоит. Семьям погибших покажется, что вы говорили о себе.', { stability: 2, support: 1, army: -1 }], ['Вы останетесь в Дакаре и не прервёте работу. В Тиесе скажут, что вы побоялись посмотреть семьям в глаза.', { stability: 1, army: -3 }]],
  joke: [['Зал будет аплодировать, и весь город расскажет, что вы умеете смеяться над собой. Офицеры решат, что над армией теперь можно шутить.', { support: 3, army: -2 }], ['Больше никто не посмеет шутить над вами вслух. Студенты и актёры станут вашими противниками.', { stability: 2, support: -3 }], ['Шутку скоро забудут, и шума не будет. Другие театры решат, что смеяться над властью можно.', { support: 1, stability: -1 }]],
  lang: [['Вас поймут чиновники, послы и Париж. Большинство крестьян не разберёт ни слова.', { stability: 2, support: -2 }], ['Вас поймут почти на каждом рынке, и люди это оценят. Те, кто говорит на других языках, почувствуют себя чужими.', { support: 3, stability: -1 }], ['Живую речь запомнят и солдаты, и горожане. Вы можете сказать лишнее, и министрам придётся это объяснять.', { support: 1, army: 1, stability: -1 }]]
};
/* что случилось: целиком, чтобы решать, не гадая */
const ASK_MORE = {
  home: 'Дворец в Дакаре стоит пустой: прежний президент уехал во Францию, прислуга ждёт распоряжений. В казарме до сих пор застелена ваша койка. В Медине, бедном квартале столицы, соседи уже прибрали для вас дом. Охране нужно знать сегодня, какое место готовить к ночи.',
  ride: 'Завтра утром вас ждут на рынке Сандага, самом большом в Дакаре. Торговцы хотят сами рассказать вам, почему дорожает еда. Улицы уже полны людей, а стрельба в городе кончилась совсем недавно. Охрана спрашивает, как вы поедете.',
  pay: 'Казначей пришёл с открытой книгой: в неё надо вписать ваше жалованье. Прежний президент получал больше, чем сорок учителей вместе. Чиновникам за этот месяц ещё не заплатили. Запись увидят министры, а через них узнает весь город.',
  face: 'Художник закончил ваш портрет, и типография уже напечатала две тысячи копий. Они сохнут во дворе. В деревнях многие до сих пор не знают, кто правит страной. Печатник просит сказать, куда их везти.',
  mother: 'Молодой солдат бросил пост и ушёл домой, в деревню. Его нашли, и завтра его судит военный суд: за побег во время войны ему грозит тюрьма. Его мать третий день сидит у ваших ворот, не ест и просит отпустить сына. Прохожие останавливаются и слушают её. Офицеры тоже смотрят, что вы сделаете: в части не хватает людей, и за этим побегом могут последовать другие.',
  car: 'Сегодня утром купцы Дакара пригнали к дворцу новый белый автомобиль и оставили вам ключи. Записки о просьбах в нём нет, но те же купцы ждут решения о торговых лицензиях. Машину уже видел весь квартал.',
  coffin: 'В Тиесе, городе железнодорожников к востоку от столицы, хоронят восьмерых солдат, которые погибли за вас в эти дни. Семьи собрались со всей округи. Командир их части спрашивает, будете ли вы. Дорога туда и обратно займёт весь день.',
  joke: 'Вчера в театре Дакара играли новую комедию. На сцене был смешной генерал, очень похожий на вас: он отдавал приказы стульям, и стулья его не слушались. Зал смеялся до слёз. Сегодня билеты проданы, и полиция спрашивает, пускать ли людей.',
  lang: 'До прямого эфира десять минут, вас будет слушать вся страна. На столе лежат два текста одной речи. По-французски говорят чиновники, школы и послы. Волоф понимают почти на каждом рынке, но на юге и востоке у людей свои языки.'
};
const ASK_DAYS = 12;
const imageOf = id => IMAGES.find(x => x.id === id);
const imageNow = () => { const K = S.player_known; if (!K.image) { K.image = { turns: 0, bond: 0, on: {}, facts: [], asked: [], log: [] }; imageMigrate(K); } return K.image; };
/* прежний образ из восьми выборов: его прибавки снимаются, а выбранное остаётся правдой о Сарре */
function imageMigrate(K) {
  const N = K.self || {}, I = K.image, old = { home: 'home', ride: 'ride', pay: 'pay', face: 'face', lang: 'lang' }; Object.keys(N).forEach(k => { if (N[k] && N[k].b) goalBonus(minus(N[k].b)); });
  Object.keys(old).forEach(k => { if (!N[k]) return; const a = ASKS.find(q => q.id === old[k]); I.asked.push(a.id); I.facts.push({ t: N[k].v, pic: a.pic, at: N[k].at, d: 0 }); }); K.self = N.title ? { title: { v: N.title.v } } : {}; delete K.self_more; delete K.self_said;
}
const selfNow = () => { imageNow(); return S.player_known.self = S.player_known.self || {}; };
/* насколько характер подходит образу, −100…100 */
const imageFit = g => g.axes.reduce((n, [a, q]) => n + (q === 'a' ? -1 : 1) * charV(charNow(), a), 0) / g.axes.length;
/* верят ли люди: сначала сомневаются, дальше решают поступки */
function imageFaith(g, I) { const mine = I.id === g.id; return Math.round(clamp(40 + imageFit(g) * .6 + (mine ? I.bond : 0) - (mine ? Math.max(0, I.turns - 1) : I.id ? I.turns : 0) * 12, 0, 100)); }
const FAITH = [[0, 'Над вами смеются'], [20, 'Вам не верят'], [40, 'Присматриваются'], [60, 'Вам верят'], [80, 'За вами пойдут']];
const faithWord = n => FAITH.reduce((w, f) => n >= f[0] ? f[1] : w, '');
/* прибавка по вере; когда смеются, от образа один вред */
function imageGives(g, n) { const o = {}, add = (b, k) => Object.keys(b).forEach(m => { const v = Math.round(b[m] * k); if (v) o[m] = (o[m] || 0) + v; }); if (n >= 20) add(g.gives, n / 100); add(g.minus, Math.max(.35, n / 100)); return o; }
function imagePay() { const I = imageNow(), g = imageOf(I.id), was = I.on || {}, now = g && !rulerOut() ? imageGives(g, imageFaith(g, I)) : {}, d = {}; Object.keys(Object.assign({}, was, now)).forEach(k => { const n = (now[k] || 0) - (was[k] || 0); if (n) d[k] = n; }); goalBonus(d); I.on = now; }
/* образ меняет характер: назвался солдатом — от тебя ждут смелости, и ты понемногу становишься таким. Сдвиг: { черта: сколько } */
const IMAGE_PUSH = 10;
const imagePush = g => { const o = {}; g.axes.forEach(([a, q]) => { o[a] = q === 'a' ? -IMAGE_PUSH : IMAGE_PUSH; }); return o; };
function charShift(ch, why, at, tag) { const C = charNow(), done = {}; Object.keys(ch || {}).forEach(k => { const A = axisOf(k); if (!A) return; const was = charV(C, k), now = clamp(was + ch[k], -100, 100); if (now === was) return; C.v[k] = done[k] = now; done[k] = now - was; C.log = C.log.concat([{ at, axis: k, d: now - was, why, tag }]).slice(-60); axisPay(C, A); }); return done; }
function chooseImage(id) {
  const I = imageNow(), g = imageOf(id), C = charNow(); if (!g || busy || rulerOut() || I.id === id) return; const same = I.turn === S.turn && I.id;
  if (same && I.push) { Object.keys(I.push).forEach(k => { C.v[k] = charV(C, k) - I.push[k]; axisPay(C, axisOf(k)); }); C.log = C.log.filter(l => l.tag !== 'img' + S.turn); } delete I.push;
  /* в тот же ход можно передумать: до хода страна ещё ничего не видела */
  if (same && I.was) { Object.assign(I, clone(I.was)); delete I.was; } else if (same) { I.id = ''; I.turns = 0; }
  if (I.id !== id) { if (!(I.turn === S.turn)) I.was = clone({ id: I.id, turns: I.turns, bond: I.bond, turn: I.turn, since: I.since }); I.id = id; I.turns++; I.bond = 0; I.since = S.clock; I.turn = S.turn; I.push = charShift(imagePush(g), 'Назвал себя перед страной: ' + g.t.toLowerCase(), S.clock, 'img' + S.turn); }
  S.player_known.self = { title: { v: g.call } }; imagePay();
}
/* как каждый ответ двигает характер. Порядок тот же, что у ответов в ASKS */
const ASK_CH = {
  home: [{ folk: -10 }, { brave: 8 }, { folk: 12 }], ride: [{ folk: -8 }, { brave: 6 }, { folk: 8, brave: 4 }], pay: [{ give: -10 }, { fair: 8 }, { give: 10 }], face: [{ folk: -8 }, { calm: 5 }, { folk: 8 }],
  mother: [{ mercy: 12 }, { fair: 8 }, { mercy: -12 }], car: [{ give: -8 }, { give: 12 }, { fair: 8 }], coffin: [{ folk: 8, brave: 4 }, { open: 6 }, { folk: -8 }], joke: [{ calm: 10 }, { calm: -10, mercy: -5 }, { open: -6 }], lang: [{ folk: -8 }, { folk: 8 }, { open: 8 }]
};
/* В половине вопросов за образ приходится платить: ответ к лицу стоит дороже, а ответ против образа выгоднее. Остальные вопросы обычные.
   Какой это вопрос, зависит от самого вопроса и образа, поэтому показанное и начисленное совпадают */
const askHard = (a, g) => !!g && !!a.id && (ASKS.findIndex(q => q.id === a.id) + IMAGES.indexOf(g)) % 2 === 0;
function askFx(fx, d, hard) { const o = {}; Object.keys(fx).forEach(k => { const n = fx[k], m = !hard || !d ? 1 : (n > 0) === (d > 0) ? .5 : 2, v = k === 'treasury' ? Math.round(n * m * 10) / 10 : (n * m < 0 ? -1 : 1) * Math.round(Math.abs(n * m)); if (v) o[k] = v; }); return o; }
/* ответ целиком: что выйдет, как изменятся показатели вместе с прибавками от образа и характера, насколько поверят. Что показано, то и начислится */
function imageOpt(i) {
  const I = imageNow(), a = I.ask, o = a && a.o[i], C = charNow(); if (!o) return null; const g = imageOf(I.id), d = g && o.fit ? o.fit[g.id] || 0 : 0, E = !o.x && a.id && ASK_END[a.id] && ASK_END[a.id][i], hard = !o.fx && askHard(a, g), fx = askFx(Object.assign({}, o.fx || (E ? E[1] : { support: d || 1 })), d, hard), ch = o.ch || (a.id && ASK_CH[a.id] && ASK_CH[a.id][i]) || {};
  /* поступок против собственного характера убеждает вдвое слабее */
  const odd = d > 0 && Object.keys(ch).find(k => { const q = poleOf(charV(C, k)); return q && (q === 'a') === (ch[k] > 0); }), bond = clamp((I.bond || 0) + d * (odd ? 6 : 12), -45, 45), all = Object.assign({}, fx), diff = (was, now) => Object.keys(Object.assign({}, was, now)).forEach(k => { all[k] = (all[k] || 0) + (now[k] || 0) - (was[k] || 0); });
  const keep = C.v, was = g ? imageFaith(g, I) : 0; C.v = Object.assign({}, keep); Object.keys(ch).forEach(k => { C.v[k] = clamp(charV(C, k) + ch[k], -100, 100); diff(C.on[k] || {}, axisBonus(axisOf(k), C.v[k])); }); const now = g ? imageFaith(g, Object.assign({}, I, { bond })) : 0; if (g && !rulerOut()) diff(I.on || {}, imageGives(g, now)); C.v = keep;
  Object.keys(all).forEach(k => { all[k] = Math.round(all[k] * 10) / 10; if (!all[k]) delete all[k]; });
  const tags = []; if (g && now !== was) tags.push(['Верят в образ: ' + was + '% → ' + now + '%', now - was]); Object.keys(ch).forEach(k => { const A = axisOf(k); tags.push(['Характер: ' + (ch[k] < 0 ? A.a : A.b)[0].toLowerCase() + ' +' + Math.abs(ch[k]), 0]); });
  return { label: o.l, act: 'image', i, x: (o.x || (E ? E[0] : 'Люди запомнят этот поступок: ' + o.fact.charAt(0).toLowerCase() + o.fact.slice(1) + '.')) + (odd ? ' Раньше вы поступали иначе, поэтому поверят не все.' : ''), fx: all, own: fx, ch, d, bond, tags };
}
function imageAnswer(i) {
  const I = imageNow(), a = I.ask, o = a && a.o[i]; if (!o || busy || rulerOut()) return; const q = imageOpt(i), d = q.d;
  I.ask = null; I.facts = I.facts.concat([{ t: o.fact, pic: o.pic, at: S.clock, turn: S.turn, d }]).slice(-24); I.bond = q.bond; goalBonus(q.own); charShift(q.ch, o.fact, S.clock); imagePay();
  S.done_now = (S.done_now || []).concat([{ text: 'Решение по событию «' + a.t + '»: ' + o.l, status: 'сделано', note: q.x, cls: 'ok', fx: q.fx }]).slice(-6);
}
/* сдвиг характера, который придумал ведущий */
const normCh = c => { const o = {}; (Array.isArray(c) ? c : [c]).slice(0, 2).forEach(x => { const d = x && axisOf(x.axis) ? Math.round(clamp(+x.d || 0, -12, 12)) : 0; if (d) o[x.axis] = d; }); return Object.keys(o).length ? o : undefined; };
const askFrom = q => ({ id: q.id, t: q.t, x: q.x, more: ASK_MORE[q.id], pic: q.pic, o: q.o.map(([l, pic, fact, yes, no]) => { const fit = {}; yes.forEach(k => { fit[k] = 1; }); no.forEach(k => { fit[k] = -1; }); return { l, pic, fact, fit }; }) });
function askPut(I, a, at) { I.ask = Object.assign(a, { at }); I.askAt = at; if (a.id) I.asked.push(a.id); queueEvent({ t: at, pic: a.pic, title: a.t, text: a.more || a.x, options: a.o.map((o, i) => ({ label: o.l, act: 'image', i })) }); }
/* ход: слова людей, вера, новый вопрос */
function applySelf(u, at) {
  const I = imageNow(); u = u && typeof u === 'object' ? u : {}; delete I.was; delete I.push; const q = u.said, a = u.ask, g = imageOf(I.id);
  if (q && cut(q.text, 200)) I.said = { who: cut(q.who, 60), text: cut(q.text, 200), at }; if (!g) { imagePay(); return; }
  if (+u.faith && cut(u.why, 160)) { const d = clamp(Math.round(+u.faith), -15, 15); I.bond = clamp((I.bond || 0) + d, -45, 45); I.log = (I.log || []).concat([{ at, d, why: cut(u.why, 160) }]).slice(-8); } imagePay();
  if (I.ask) { if (goalDays(I.ask.at, at) > 30) I.ask = null; return; } if (I.askAt && goalDays(I.askAt, at) < ASK_DAYS) return;
  const o = a && Array.isArray(a.options) ? a.options.slice(0, 3).map(x => x && cut(x.t, 60) && cut(x.fact, 80) ? { l: cut(x.t, 60), fact: cut(x.fact, 80), x: str(x.x, 260) || undefined, fx: Object.keys(normFx(x.fx)).length ? normFx(x.fx) : undefined, ch: normCh(x.char), fit: { [g.id]: clamp(Math.round(+x.fit) || 0, -1, 1) } } : null).filter(Boolean) : [];
  if (o.length > 1 && cut(a.t, 80) && cut(a.x, 600)) { const pid = pictureId(a.pic), pic = wantPic(a.find, PHOTOS[pid] ? pid : goalPhoto({ title: a.t, text: a.x, at }, [])); o.forEach(x => { x.pic = goalPhoto({ title: x.l, text: x.fact, at }, [{ pic }]); }); return askPut(I, { t: cut(a.t, 80), x: cut(a.x, 600), pic, o }, at); }
  const L = ASKS.filter(q => !I.asked.includes(q.id)); if (L.length) askPut(I, askFrom(L[Math.floor(Math.random() * L.length)]), at);
}
/* плюс и минус рядом, цветом */
function effRow(b) {
  const d = el('span', 'me-eff'); Object.keys(b).filter(k => b[k]).forEach(k => d.append(el('span', b[k] > 0 ? 'up' : 'dn', GOAL_METRIC[k] + ' ' + (b[k] > 0 ? '+' : '−') + String(Math.abs(b[k])).replace('.', ',') + (k === 'treasury' ? ' млн' : k === 'arms' ? '%' : '')))); return d;
}
/* ---------- экран образа ---------- */
let imageSwap = false;
function viewSelf(v) {
  const I = imageNow(), g = imageOf(I.id); if (!g || imageSwap) return imagePick(v, I, g); if (I.ask) v.append(askBox(I));
  const n = imageFaith(g, I), w = el('div', 'i-now'), l = el('div', 'i-hero'), r = el('section', 'i-side'), bar = el('div', 'i-bar f' + Math.min(4, Math.floor(n / 20))), f = el('i'), lt = el('div', 'i-lt'); w.append(l, r); v.append(w);
  lt.append(el('small', '', 'Вас зовут: ' + g.call), el('b', '', g.t), el('p', '', g.x)); l.append(picEl(g.pic), lt); f.style.width = n + '%'; bar.append(f);
  const h = el('div', 'i-fh'); h.append(el('h3', '', faithWord(n)), el('b', '', n + '%')); r.append(h, bar, effRow(I.on || {}), el('p', 'me-text', g.hates));
  const b = el('div', 'i-base'); b.append(el('h4', '', 'Чего от вас ждут')); g.axes.forEach(([a, q]) => { const A = axisOf(a), x = charV(charNow(), a) * (q === 'a' ? -1 : 1), row = el('button', x < 0 ? 'bad' : ''), ln = el('span', 'i-ln'), m = el('i'); row.type = 'button'; m.style.width = Math.abs(x) / 2 + '%'; m.style.left = (x < 0 ? 50 + x / 2 : 50) + '%'; ln.append(m); row.append(el('b', '', A[q][0]), ln, el('em', '', x < 0 ? 'Сейчас вы ' + A[q === 'a' ? 'b' : 'a'][0].toLowerCase() : x ? x + '%' : 'Пока не видно')); row.onclick = () => { charTab = 'axes'; cabReset(); renderLand(); }; b.append(row); }); r.append(b);
  if (I.said) { const q = el('blockquote', 's-said'); q.append(el('p', '', '«' + I.said.text.replace(/^[«"]|[»"]$/g, '') + '»'), el('small', '', [I.said.who, fmtDate(I.said.at)].filter(Boolean).join(', '))); r.append(q); }
  if (!busy && !rulerOut()) { const a = el('div', 'me-act'); a.append(mBtn('me-no', I.turn === S.turn ? 'Выбрать другой образ' : 'Стать другим', () => { imageSwap = true; renderLand(); })); r.append(a); }
  const F = I.facts.map(x => ({ at: x.at, pic: x.pic, t: x.t, d: x.d })).concat((I.log || []).map(x => ({ at: x.at, t: x.why, d: x.d }))).sort((a, b) => Date.parse(b.at) - Date.parse(a.at)); if (F.length) { const s = meHead(v, 'Что о вас рассказывают'), d = el('div', 'i-facts'); s.append(d); F.slice(0, 16).forEach(x => { const c = el('article', x.pic ? '' : 'nopic'), t = el('div'); if (x.pic) c.append(picEl(x.pic)); t.append(el('b', '', x.t), el('small', x.d > 0 ? 'up' : x.d < 0 ? 'dn' : '', x.d > 0 ? 'Верят больше' : x.d < 0 ? 'Верят меньше' : fmtDate(x.at))); c.append(t); d.append(c); }); }
}
/* вопрос, который ждёт ответа */
function askBox(I) {
  const a = I.ask, d = el('section', 'i-ask'), t = el('div'), g = el('div', 'i-opts'); t.append(el('b', '', a.t), el('p', '', a.x), g); a.o.forEach((o, i) => { const b = choiceBtn(imageOpt(i), i + 1, () => { imageAnswer(i); dropAsk(); rerender(); }); b.disabled = busy || rulerOut(); g.append(b); }); d.append(picEl(a.pic), t); return d;
}
const dropAsk = () => { S.ev_queue = (S.ev_queue || []).filter(e => !(e.options || []).some(o => o.act === 'image')); };
/* шесть плакатов. Сколько людей поверит сразу, зависит от того, каким Сарр уже себя показал */
function imagePick(v, I, now) {
  const s = meHead(v, now ? 'Кем вы станете?' : 'Кем вас увидит страна?', now && I.turn !== S.turn ? 'Все увидят, что вы переменились, и поверят меньше.' : ''), g = el('div', 'i-pick'); s.append(g);
  IMAGES.forEach(x => {
    const on = now && now.id === x.id, n = imageFaith(x, I), d = el('article', on ? 'on' : ''), p = el('div', 'i-pp'), t = el('div', 'i-pt'), e = el('div', 'i-ef'), b = mBtn(on ? 'me-no' : 'me-go', on ? 'Оставить' : 'Стать таким', () => { if (!on) chooseImage(x.id); imageSwap = false; rerender(); }); b.disabled = busy || rulerOut();
    const row = (k, c) => { const r = el('div'); r.append(el('span', '', k), c); e.append(r); }; row('Поверят', el('b', '', n + '%')); row('Сейчас', effRow(imageGives(x, n))); row('На 100%', effRow(imageGives(x, 100)));
    p.append(picEl(x.pic), el('b', '', x.t)); t.append(el('p', '', x.x), el('p', 'i-need', (on ? 'От вас ждут: ' : 'Ваш характер: ') + x.axes.map(([a, q]) => axisOf(a)[q][0].toLowerCase() + (on ? '' : ' +' + IMAGE_PUSH)).join(', ')), e, el('p', '', x.hates), b); d.append(p, t); g.append(d);
  });
}
/* ведущему: кем Сарр хочет быть и верят ли ему */
function selfCtx() {
  const I = imageNow(), g = imageOf(I.id); if (!g) return null;
  return { образ: g.t + ': ' + g.x, как_называют: g.call, с: I.since.slice(0, 10), менял_образ_раз: I.turns > 1 ? I.turns - 1 : undefined, верят_0_100: imageFaith(g, I), ждут_что_он: g.axes.map(([a, q]) => axisOf(a)[q][0].toLowerCase()).join(', '), кому_не_нравится: g.hates, что_известно: I.facts.slice(-12).map(x => x.t + ' (' + x.at.slice(0, 10) + ')'), решил_на_этом_ходу: I.facts.filter(x => x.turn === S.turn).map(x => x.t), нужен_вопрос: !I.ask && (!I.askAt || goalDays(I.askAt, S.clock) >= ASK_DAYS - 3) || undefined };
}

/* единственный вход в кабинет: кнопка с портретом вверху окна «Страна» */
function cabButton() {
  const b = el('button', 'ctop'), out = rulerOut() || rulerDead(), G = goalsNow(), g = G.main && goalOf(G.main.id), n = goalsBadge() - (G.main ? 0 : 1); b.type = 'button';
  const R = el('span', 'cwr'); R.append(el('b', 'cname', 'Измаил Сарр')); if (out || selfNow().title) R.append(el('span', 'crole', rulerTitle()));
  if (rulerDead()) { const d = el('div', 'ctop'); d.append(framed('sarr', 'Измаил Сарр', 'xl'), R); return d; }
  const c = el('span', 'cfocus'), t = el('span', 'cft'); t.append(el('b', '', 'Кабинет'));
  const sub = [g ? g.t + ', ' + (G.main.progress || 0) + '%' : out ? 'Цели' : 'Главная цель не выбрана', n > 0 ? 'Новых целей: ' + n : ''].filter(Boolean).join('. '); t.append(el('small', '', sub));
  c.append(picEl(g ? g.pic : '143'), t); R.append(c); b.append(framed('sarr', 'Измаил Сарр', 'xl'), R); b.onclick = () => openLand(true, 'cab'); return b;
}

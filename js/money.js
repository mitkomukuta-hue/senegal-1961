'use strict';
/* ============================================================
   money.js — «Кабинет», вкладка «Деньги»: тайный счёт Сарра.
   Откуда: казна, схемы (у каждой свой исполнитель и размах) и сделки,
   которые приносит ведущий. Куда: покупки, плата людям, сделки.
   Всё нечестное копит след: чем он больше, тем ближе раскрытие.
   Код считает деньги и показатели, что из этого выйдет — решает ведущий.
   Лежит в world_truth.state.purse:
   { v:2, sum, stolen, trace, schemes:[{id,who,lvl,since,got}], own:[{id,t,b,up,at,turn,price}], deals:[...],
     lvl (сколько ступеней пройдено), pick:{lvl,opts} (выбор одной возможности из трёх), marks:[{at,d,why}] (отчего менялся след), hold:[{text,sum}], log:[...] }
   ============================================================ */
/* in — млн франков в неделю при обычном размахе; hit — что теряет страна за неделю; tr — сколько следа за неделю */
const SCHEMES = [
  { id: 'port', t: 'Доля с портовых сборов', pic: '185', x: 'Часть пошлин не доходит до казны.', in: .3, hit: { treasury: .4 }, tr: 2 },
  { id: 'rice', t: 'Лишние мешки в армейских счетах', pic: 'vd4150', x: 'Армия платит за рис, которого не получила.', in: .4, hit: { army: .4 }, tr: 3 },
  { id: 'paper', t: 'Плата за торговые разрешения', pic: 'v5021', x: 'Без конверта бумага ждёт месяцами.', in: .25, hit: { support: .3 }, tr: 2 },
  { id: 'build', t: 'Процент со строек', pic: '131', x: 'Стройку получает тот, кто делится.', in: .5, hit: { stability: .3 }, tr: 3 },
  { id: 'smug', t: 'Доля от контрабанды L\'Unité', pic: 'c_canoe', x: 'Посты не видят лодок, сеть не забывает о вас.', in: .45, hit: { stability: .2 }, tr: 2 },
  { id: 'phos', t: 'Фосфаты мимо отчётов', pic: '134', x: 'Часть руды уходит без бумаг.', in: .6, hit: { treasury: .7 }, tr: 4 },
  { id: 'arms', t: 'Процент с военных закупок', pic: '161', x: 'Продавец ставит цену повыше, разница ваша.', in: .6, hit: { army: .6 }, tr: 3 },
  { id: 'tax', t: 'Сбор с рынков', pic: '190', x: 'Торговцы платят за место второй раз.', in: .35, hit: { support: .5 }, tr: 2 },
  { id: 'gift', t: 'Подарки от послов', pic: 'e21_001', x: 'Послы дарят дорого и помнят об этом.', in: .3, hit: { stability: .2 }, tr: 2 }
];
/* размах: доход и урон, след */
const SWING = [null, { t: 'Осторожно', k: .5, tr: .35 }, { t: 'Заметно', k: 1, tr: 1 }, { t: 'Нагло', k: 2, tr: 2.8 }];
/* покупки: b — что меняется, пока вещь ваша; up — млн в неделю (минус — содержание); tr — след при покупке; clean — на сколько меньше следа в неделю */
const BUY_GROUPS = [['pow', 'Власть'], ['folk', 'Любовь людей'], ['biz', 'Своё дело'], ['exit', 'На чёрный день']];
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
  { id: 'trucks', g: 'biz', t: 'Грузовики под чужим именем', pic: 'v3017', x: 'Возят арахис, а иногда и то, о чём не спрашивают.', price: 4, b: {}, up: .2, tr: 3 },
  { id: 'trade', g: 'biz', t: 'Торговый дом', pic: 'v5021', x: 'Через его книги грязные деньги выходят чистыми.', price: 8, b: {}, up: .25, tr: 3, clean: 2.5 },
  { id: 'hotel', g: 'biz', t: 'Гостиница на набережной', pic: '131', x: 'Лучший дом столицы. Слишком заметный, чтобы о нём не шептались.', price: 15, b: {}, up: .7, tr: 8 },
  { id: 'swiss', g: 'exit', t: 'Счёт в Швейцарии', pic: 'v5022', x: 'Если вас свергнут или раскроют, деньги останутся с вами.', price: 2, b: {}, up: -.02, tr: 4 },
  { id: 'boat', g: 'exit', t: 'Катер у тайного причала', pic: 'c_ferry', x: 'Ночью до Гамбии можно дойти за несколько часов.', price: 3, b: {}, up: -.03, tr: 2 },
  { id: 'villa', g: 'exit', t: 'Дом за границей', pic: '125', x: 'Место, где вас не выдадут. Бумаги на чужое имя.', price: 8, b: {}, up: -.05, tr: 6 },
  { id: 'plane', g: 'exit', t: 'Самолёт, готовый к вылету', pic: '113', x: 'Лётчик спит рядом с машиной и не знает, кого повезёт.', price: 12, b: {}, up: -.15, tr: 7 }
];
/* ступени: накопили столько — открывается выбор одной возможности из трёх. Придумывает их ведущий; промолчал — берём отсюда */
const DOORS = [2, 5, 12, 25, 50, 100];
const DOOR_ALL = [
  ['Друг в редакции', 'v5021', 'Редактор придерживает плохие новости о вас на день.', { support: 1 }], ['Крестник командира', '149', 'Вы стали крёстным сына одного командира. Его часть это помнит.', { army: 1 }], ['Должник в суде', 'e20_018', 'Судья проиграл много денег. Долг выкупили вы.', { stability: 1 }],
  ['Стол для своих', 'e21_003', 'Раз в неделю у вас ужинают те, кто решает дела столицы.', { stability: 1 }], ['Праздник за ваш счёт', 'c_dance', 'Целый квартал празднует и знает, кто заплатил.', { support: 1 }], ['Новые грузовики для полка', '161', 'Полк получил их раньше срока и от вас лично.', { army: 1 }],
  ['Стипендии студентам', 'e20_031', 'Двадцать студентов учатся на ваши деньги.', { support: 1 }], ['Свой человек на телеграфе', 'c_radio', 'Копии важных телеграмм сначала читаете вы.', { stability: 1 }], ['Вдовы солдат', 'c_11_07', 'Каждая получает от вас конверт в первый день месяца.', { army: 1, support: 1 }],
  ['Место в совете банка', 'v5022', 'Банк даёт стране в долг охотнее, потому что вы внутри.', { treasury: 1 }], ['Дружба с шейхом', '119', 'Вы построили ему мечеть, он молится за вас при всех.', { support: 1 }], ['Лётчики на вашем жалованье', '113', 'Они поднимутся в воздух по вашему слову.', { army: 1 }],
  ['Партия за границей', '116', 'В соседней стране вас поддерживает целая партия.', { stability: 1, support: 1 }], ['Свои докеры', 'e21_015', 'Порт встанет или заработает, когда вы скажете.', { stability: 1 }], ['Больничный корабль', '185', 'Он ходит вдоль берега, и на борту ваше имя.', { support: 1 }],
  ['Голоса в ООН', 'cuba3', 'Три посла голосуют так, как вы попросите.', { stability: 1 }], ['Личный полк', '154', 'Он числится в армии, а служит вам.', { army: 1, stability: 1 }], ['Доля в чужом банке', 'v5021', 'Часть займов страны возвращается к вам услугами.', { treasury: 1, stability: 1 }]
];
const DOOR_PTS = [3, 5, 8, 12, 17, 24];
const purseNow = () => { const P = stateOf('purse', () => ({ v: 2, sum: 0, stolen: 0, trace: 0, schemes: [], own: [], deals: [], hold: [], log: [], lvl: 0, marks: [] })); if (P.v !== 2) purseMigrate(P); return P; };
/* первые версии: бонусы за сумму отменяются, схемы идут с обычным размахом и без исполнителя */
function purseMigrate(P) { P.v = 2; if (P.on) goalBonus(minus(P.on)); delete P.on; P.lvl = 0; P.marks = []; P.own = []; P.deals = []; P.hold = []; P.schemes.forEach(x => { x.lvl = 2; x.got = x.got || 0; }); }
const buyOf = id => BUYS.find(b => b.id === id), schemeOf = id => SCHEMES.find(s => s.id === id), thing = o => buyOf(o.id) || o, hasOwn = (P, id) => P.own.some(o => o.id === id);
const mln = x => (Math.abs(x) < 1 ? Math.round(x * 100) / 100 : Math.round(x * 10) / 10).toString().replace('.', ',') + ' млн';
const TRACE = [[0, 'Никто ничего не знает'], [20, 'Ходят разговоры'], [45, 'Кто-то собирает бумаги'], [70, 'Вас вот-вот раскроют']];
const traceLvl = n => TRACE.reduce((k, t, i) => n >= t[0] ? i : k, 0);
/* след меняется — запоминаем отчего, чтобы игрок видел причину */
const TRACE_RISK = 30;
function trail(P, n, why, at) {
  const was = P.trace; P.trace = clamp(P.trace + n, 0, 100); const d = P.trace - was; if (!why || Math.abs(d) < .05) return;
  const L = P.marks = P.marks || [], l = L[L.length - 1], p = l && L.find(x => x.why === why && x.at === (at || S.clock)); if (p) { p.d += d; if (Math.abs(p.d) < .5) P.marks = L.filter(x => x !== p); } else P.marks = L.concat([{ at: at || S.clock, d, why }]).slice(-14);
}
const moneyShut = () => busy || rulerOut() || rulerDead();
function purseAdd(P, d, why, at) {
  d = Math.max(-P.sum, d); if (Math.abs(d) < .005) return; P.sum = Math.round((P.sum + d) * 100) / 100; if (!why) return;
  /* подряд идущие одинаковые записи — одной строкой */
  const l = P.log[P.log.length - 1]; if (l && l.why === why && d * l.d > 0) { l.d = Math.round((l.d + d) * 100) / 100; l.at = at; } else P.log = P.log.concat([{ at, d: Math.round(d * 100) / 100, why: cut(why, 160) }]).slice(-30);
}
const weekIn = P => P.schemes.reduce((n, x) => n + schemeOf(x.id).in * SWING[x.lvl].k, 0) * (1 + .08 * seatSkill('purse')) + P.own.reduce((n, o) => n + (o.up || 0), 0);

/* ---------- действия игрока ---------- */
/* взять из казны (n > 0) или вернуть (n < 0), млн */
function purseTake(n) {
  const P = purseNow(), M = S.player_known.metrics; if (moneyShut() || n > 0 && (M.treasury || 0) < n || n < 0 && P.sum < -n) return;
  goalBonus({ treasury: -n }); if (n > 0) { P.stolen += n; trail(P, n * 3, 'Взято из казны'); } purseAdd(P, n, n > 0 ? 'Взято из казны' : 'Возвращено в казну', S.clock);
}
function schemeSet(id, who, lvl) {
  const P = purseNow(), x = P.schemes.find(s => s.id === id), s = schemeOf(id); if (moneyShut() || !s || !SWING[lvl]) return;
  if (x) { x.lvl = lvl; return; } if (!aliveNpc(who)) return;
  P.schemes.push({ id, who, lvl, since: S.clock, got: 0 }); remember(who, 'Сарр поручил мне тайное дело: ' + s.t.toLowerCase() + '. Я знаю, что деньги идут ему лично.');
}
function schemeStop(id) { const P = purseNow(); if (!moneyShut()) P.schemes = P.schemes.filter(s => s.id !== id); }
function buyThing(id) {
  const P = purseNow(), b = buyOf(id); if (moneyShut() || !b || hasOwn(P, id) || P.sum < b.price) return;
  purseAdd(P, -b.price, 'Куплено: ' + b.t, S.clock); trail(P, b.tr, 'Покупка: ' + b.t); goalBonus(b.b); P.own.push({ id, t: b.t, b: clone(b.b), up: b.up, price: b.price, at: S.clock, turn: S.turn });
}
/* продать: в тот же ход — за полную цену, позже — за половину */
function sellThing(id) {
  const P = purseNow(), o = P.own.find(o => o.id === id); if (moneyShut() || !o) return; const same = o.turn === S.turn, b = buyOf(id);
  P.own = P.own.filter(x => x !== o); goalBonus(minus(o.b)); purseAdd(P, same ? o.price : o.price / 2, 'Продано: ' + o.t, S.clock); if (same && b) trail(P, -b.tr, 'Покупка: ' + b.t);
}
/* плата человеку уходит тайным приказом; отменили приказ до хода — деньги вернулись */
const PAY_FOR = [['info', 'За сведения', 'рассказать всё, что знает о наших врагах и друзьях'], ['silence', 'За молчание', 'молчать обо мне и моих делах'], ['favour', 'За услугу', 'оказать мне услугу, когда попрошу'], ['side', 'Перейти на мою сторону', 'тайно перейти на мою сторону'], ['leave', 'Уехать или уйти с поста', 'уйти с поста и уехать']];
function payPerson(id, sum, what, own) {
  const P = purseNow(), n = npcOf(id), w = PAY_FOR.find(x => x[0] === what), text = n && 'Тайно заплатить из моих личных денег ' + mln(sum) + '. Кому: ' + n.name + '. За что: ' + (own ? cut(own, 110) : w ? w[2] : '') + '.';
  if (moneyShut() || !n || !w && !own || !(sum > 0) || P.sum < sum || S.pending.some(o => o.text === text) || !addOrder(text)) return false;
  purseAdd(P, -sum, 'Заплачено: ' + n.name, S.clock); P.hold.push({ text, sum }); renderPending(); return true;
}
function holdCheck(P, final) {
  P.hold = P.hold.filter(h => { if (S.pending.some(o => o.text === h.text)) { if (final) { trail(P, 2 + h.sum, 'Тайные выплаты людям'); return false; } return true; } purseAdd(P, h.sum, 'Плата отменена', S.clock); return false; });
}
function takeDeal(id, yes) {
  const P = purseNow(), d = P.deals.find(x => x.id === id); if (moneyShut() || !d) return;
  if (yes) {
    if (d.kind === 'buy' && P.sum < d.sum || S.pending.length >= 12) return; addOrder('Тайно согласиться на сделку «' + d.t + '». ' + (d.who ? 'С кем: ' + d.who + '. ' : '') + 'Личные деньги: ' + (d.kind === 'buy' ? 'плачу ' : 'получаю ') + mln(d.sum) + '.');
    purseAdd(P, d.kind === 'buy' ? -d.sum : d.sum, d.t, S.clock); if (d.kind === 'buy') trail(P, 2 + d.sum * .5, 'Сделка: ' + d.t); else { P.stolen += d.sum; trail(P, 2 + d.sum * 1.5, 'Сделка: ' + d.t); } renderPending();
  }
  P.deals = P.deals.filter(x => x !== d); P.said = (P.said || []).concat([(yes ? 'согласился: ' : 'отказал: ') + d.t]).slice(-6);
}

/* ---------- ход ---------- */
function applyPurse(u, from, at) {
  const P = purseNow(), w = Math.min(31, Math.max(0, goalDays(from, at))) / 7, help = !!seatMan('purse'); u = u && typeof u === 'object' ? u : {}; holdCheck(P, true);
  if (rulerOut()) return purseOusted(P, at);
  let got = 0; const hit = {};
  P.schemes = P.schemes.filter(x => { if (!x.who || aliveNpc(x.who)) return true; P.log.push({ at, d: 0, why: 'Схема встала, исполнителя больше нет: ' + schemeOf(x.id).t }); return false; });
  P.schemes.forEach(x => { const s = schemeOf(x.id), k = SWING[x.lvl], g = s.in * k.k * w * (1 + .08 * seatSkill('purse')); got += g; x.got = Math.round(((x.got || 0) + g) * 100) / 100; trail(P, s.tr * k.tr * w * (help ? .7 : 1), s.t, at); Object.keys(s.hit).forEach(m => { hit[m] = (hit[m] || 0) + s.hit[m] * k.k * w; }); });
  if (!P.schemes.length) trail(P, -2 * w, 'Время прошло, схем нет', at); P.own.forEach(o => { const b = buyOf(o.id); if (b && b.clean) trail(P, -b.clean * w, 'Книги торгового дома', at); });
  P.acc = P.acc || {}; const give = {}; Object.keys(hit).forEach(k => { const a = (P.acc[k] || 0) + hit[k], n = Math.floor(a * 10 + 1e-6) / 10; P.acc[k] = a - n; if (n > 0) give[k] = -n; }); goalBonus(give);
  if (got) { P.stolen += got; purseAdd(P, got, 'Доход со схем', at); }
  const up = P.own.reduce((n, o) => n + (o.up || 0), 0) * w; if (up) { if (up < 0 && P.sum + up < 0) unpaid(P, at); else purseAdd(P, up, up > 0 ? 'Доход с имущества' : 'Содержание имущества', at); }
  if (+u.d) purseAdd(P, clamp(+u.d, -200, 10), u.why || (+u.d > 0 ? 'Поступление' : 'Расход'), at);
  if (+u.trace) trail(P, clamp(+u.trace, -30, 30), cut(u.trace_why, 90) || 'События хода', at);
  (Array.isArray(u.lost) ? u.lost : []).slice(0, 2).forEach(x => { const o = x && P.own.find(o => o.id === x.id), c = x && P.schemes.find(s => s.id === x.id), why = cut(x && x.why, 160); if (!why) return; if (o) { P.own = P.own.filter(q => q !== o); goalBonus(minus(o.b)); P.log.push({ at, d: 0, why: o.t + ': ' + why }); } else if (c) { P.schemes = P.schemes.filter(q => q !== c); P.log.push({ at, d: 0, why: schemeOf(c.id).t + ': ' + why }); } });
  /* сделки: ждут ответа, потом уходят */
  P.deals = P.deals.filter(d => goalDays(d.at, at) <= 30 && !(d.until && at.slice(0, 10) > d.until));
  const d = u.deal && typeof u.deal === 'object' ? u.deal : null;
  if (d && P.deals.length < 3 && cut(d.t, 60) && cut(d.text, 300) && +d.sum > 0) { const pid = pictureId(d.pic), t = cut(d.t, 60), text = cut(d.text, 300); P.deals.push({ id: 'd' + S.turn + '_' + P.deals.length, t, text, who: cut(d.who, 80), kind: d.kind === 'buy' ? 'buy' : 'take', sum: Math.round(clamp(+d.sum, .1, 40) * 10) / 10, until: /^\d{4}-\d\d-\d\d$/.test(d.until || '') && d.until > at.slice(0, 10) ? d.until : undefined, pic: wantPic(d.find, PHOTOS[pid] ? pid : P.deals.some(q => libPic(q.pic) === 'e21_003') ? 'e21_001' : 'e21_003'), at }); }
  P.log = P.log.slice(-30); doorCheck(P, u.doors, at);
  /* раскрыть можно только то, у чего уже есть след */
  if (u.exposed && u.exposed.how) { if (P.trace >= TRACE_RISK && P.stolen > 0) purseScandal(P, cut(u.exposed.how, 500), at); else trail(P, 10, 'Кто-то задавал вопросы', at); }
}
/* новая ступень: сначала просим варианты у ведущего, на следующем ходу показываем три; без ответа — из запаса */
function doorCheck(P, L, at) {
  const need = DOORS.filter(d => P.sum >= d).length; if (P.pick && P.pick.opts || (P.lvl || 0) >= need) return; const n = P.lvl || 0;
  if (!P.pick) { P.pick = { lvl: n }; return; }
  const pts = DOOR_PTS[n], seen = P.own.map(o => o.t).concat(P.passed || []), opts = [];
  (Array.isArray(L) ? L : []).slice(0, 3).forEach(x => { const t = cut(x && x.t, 50), text = cut(x && x.text, 180); if (!t || !text || seen.includes(t)) return; const pid = pictureId(x.pic); opts.push({ t, x: text, b: fitBonus(x.gives, pts, ['support', 'stability', 'army'][opts.length]), pic: wantPic(x.find, PHOTOS[pid] ? pid : goalPhoto({ title: t, text, at }, opts)) }); });
  DOOR_ALL.slice(n * 3).concat(DOOR_ALL).forEach(d => { if (opts.length < 3 && !seen.includes(d[0]) && !opts.some(o => o.t === d[0])) opts.push({ t: d[0], pic: d[1], x: d[2], b: fitBonus(d[3], pts, 'support') }); });
  P.pick.opts = opts; queueEvent({ t: at, pic: opts[0].pic, title: 'Деньги открыли двери', text: 'У вас накопилось ' + mln(DOORS[n]) + '. Можно выбрать одно: ' + opts.map(o => o.t.charAt(0).toLowerCase() + o.t.slice(1)).join(', ') + '.', options: [{ label: 'Выбрать', act: 'purse' }, { label: 'Позже', act: 'look' }] });
}
function doorTake(i) {
  const P = purseNow(), o = P.pick && P.pick.opts && P.pick.opts[i]; if (moneyShut() || !o) return; goalBonus(o.b); P.own.push({ id: 'door' + P.pick.lvl, g: 'door', t: o.t, x: o.x, pic: o.pic, b: clone(o.b), up: 0, at: S.clock, lvl: P.pick.lvl });
  P.passed = (P.passed || []).concat(P.pick.opts.filter(q => q !== o).map(q => q.t)).slice(-20); P.lvl = P.pick.lvl + 1; P.pick = null;
}
/* замести следы: бумаги можно сжечь раз за ход, а виновный останется живым человеком, который это запомнит */
const BURN = { price: 1, d: 12 }, BLAME = 20;
function burnPapers() { const P = purseNow(); if (moneyShut() || P.burnt === S.turn || P.sum < BURN.price || P.trace < 1) return; P.burnt = S.turn; purseAdd(P, -BURN.price, 'За сожжённые бумаги', S.clock); trail(P, -BURN.d, 'Бумаги сожжены'); }
function blameOn(id) {
  const P = purseNow(), n = npcOf(id); if (moneyShut() || !n || P.blamed === S.turn || P.trace < 1 || !addOrder('Тайно сделать так, чтобы в пропаже денег обвинили другого. Кого: ' + n.name + '.')) return;
  P.blamed = S.turn; trail(P, -BLAME, 'Вина свалена на человека: ' + n.name); remember(id, 'Меня обвинили в краже денег, которых я не брал. Похоже, за этим стоит сам Сарр.'); renderPending();
}
/* денег на содержание нет: первым уходит самое дорогое */
function unpaid(P, at) { const o = P.own.filter(o => o.up < 0).sort((a, b) => a.up - b.up)[0]; if (!o) return; P.own = P.own.filter(x => x !== o); goalBonus(minus(o.b)); P.log.push({ at, d: 0, why: 'Нечем платить, потеряно: ' + o.t }); }
function loseOwn(P, keep) { const L = P.own.filter(o => !keep.includes(thing(o).g)); L.forEach(o => goalBonus(minus(o.b))); P.own = P.own.filter(o => !L.includes(o)); return L.map(o => o.t); }
function purseOusted(P, at) {
  P.schemes = []; P.deals = []; if (!P.sum && !P.own.length) return; const keep = hasOwn(P, 'swiss') ? P.sum : 0, L = P.own.filter(o => thing(o).g !== 'exit').map(o => o.t); P.own = P.own.filter(o => thing(o).g === 'exit');
  if (P.sum) P.log.push({ at, d: -P.sum, why: keep ? 'Швейцарский счёт остался у вас' : 'Новая власть забрала ваши деньги' }); if (L.length) P.log.push({ at, d: 0, why: 'Отобрали: ' + L.join(', ') }); P.sum = 0; if (keep) goalBonus({ treasury: keep });
}
function purseScandal(P, how, at) {
  const k = Math.min(1, P.stolen / 15), hit = { support: -Math.round(12 + 18 * k), stability: -Math.round(10 + 14 * k), army: -Math.round(4 + 8 * k) }, lost = P.sum * (hasOwn(P, 'swiss') ? .15 : .6), things = loseOwn(P, ['exit', 'folk']);
  goalBonus(hit); purseAdd(P, -lost, 'Забрали после раскрытия', at); P.schemes = []; P.deals = []; P.trace = 25; P.stolen = 0; P.scandal = at; const m = seatMan('purse'), n = m && npcOf(m.id);
  queueEvent({ t: at, pic: 'news', title: 'Ваши тайные деньги раскрыты', text: how.replace(/([^.!?])$/, '$1.') + ' Поддержка −' + -hit.support + ', стабильность −' + -hit.stability + ', армия −' + -hit.army + '. Потеряно ' + mln(lost) + (things.length ? '. Отобрали: ' + things.join(', ') : '') + '.',
    options: [{ label: 'Признаться и вернуть деньги' }, { label: 'Всё отрицать' }, n ? { label: 'Объявить виновным: ' + n.name } : { label: 'Объявить виновным другого' }] });
}
/* для ведущего */
function purseCtx() {
  const P = purseNow(); if (!P.sum && !P.schemes.length && !P.trace && !P.own.length && !P.deals.length) return { сумма_млн: 0 };
  return { сумма_млн: P.sum, взято_нечестно_млн: Math.round(P.stolen * 10) / 10, след_0_100: Math.round(P.trace), схемы: P.schemes.map(x => x.id + ' ' + schemeOf(x.id).t + '; ведёт ' + (x.who || 'никто') + '; размах ' + SWING[x.lvl].t.toLowerCase() + '; с ' + x.since.slice(0, 10)),
    имущество: P.own.map(o => o.id + ' ' + o.t + ': ' + thing(o).x), придумать_возможности: P.pick && !P.pick.opts ? 'нужны три doors: накоплено ' + DOORS[P.pick.lvl] + ' млн, ступень ' + (P.pick.lvl + 1) + ' из 6' : undefined, ждут_ответа: P.deals.map(d => d.t), прошлые_сделки: P.said, раскрывали: P.scandal ? P.scandal.slice(0, 10) : undefined };
}

/* ---------- экран ---------- */
let cashTab = '', cashOpen = '', cashSum = 1, cashLvl = 2;
const CASH_TABS = [['', 'Счёт', 'treasury'], ['deals', 'Сделки', 'rumor'], ['in', 'Доходы', 'harvest'], ['buy', 'Покупки', 'town'], ['pay', 'Заплатить', 'dip'], ['trace', 'Следы', 'intel']];
const cashAct = fn => { fn(); rerender(); };
function viewPurse(v) {
  const P = purseNow(), w = el('div', 'g-wrap'), nav = el('nav', 'g-nav'), box = el('div', 'g-box'); holdCheck(P); w.append(nav, box); v.append(w);
  CASH_TABS.forEach(([k, t, ic]) => { const b = el('button', (k === cashTab ? 'on' : '') + (k ? '' : ' top')), n = { '': mln(P.sum), deals: P.deals.length, in: P.schemes.length, buy: P.own.filter(o => o.g !== 'door').length, trace: Math.round(P.trace) }[k]; b.type = 'button'; b.innerHTML = Ic(ic); b.append(el('span', '', t)); if (n) b.append(el('em', '', String(n))); b.onclick = () => { cashTab = k; cashOpen = ''; renderLand(); }; nav.append(b); });
  ({ '': cashMain, deals: cashDeals, in: cashIn, buy: cashBuy, pay: cashPay, trace: cashTrace })[cashTab](box, P);
}
function cashMain(v, P) {
  const lv = traceLvl(P.trace), top = el('div', 'p-top'), a = el('div', 'p-sum'), b = el('div', 'p-tr l' + lv), inc = weekIn(P); top.append(a, b); v.append(top);
  a.append(el('small', '', 'Тайный счёт'), el('b', '', mln(P.sum))); if (Math.abs(inc) >= .005) a.append(el('span', inc < 0 ? 'dn' : '', (inc > 0 ? '+' : '−') + mln(Math.abs(inc)) + ' в неделю'));
  const act = el('div', 'p-act'), M = S.player_known.metrics; [[1, 'Взять 1 млн из казны'], [5, 'Взять 5 млн'], [-1, 'Вернуть 1 млн']].forEach(([n, t]) => { const x = mBtn('me-no', t, () => cashAct(() => purseTake(n))); x.disabled = moneyShut() || (n > 0 ? (M.treasury || 0) < n : P.sum < -n); act.append(x); }); a.append(act);
  const tr = Math.round(P.trace), bar = el('div', 'p-scale'), f = el('i'); f.style.width = tr + '%'; const risk = el('u'); risk.style.left = TRACE_RISK + '%'; bar.append(f, risk);
  b.append(el('small', '', 'Следы'), el('b', '', TRACE[lv][1]), el('span', 'p-n', tr + ' из 100'), bar, el('p', '', tr < TRACE_RISK ? 'До ' + TRACE_RISK + ' вас не раскроют' : 'Вас могут раскрыть. Чем дальше, тем вероятнее')); b.append(mBtn('me-no', 'Следы подробно', () => { cashTab = 'trace'; renderLand(); }));
  doorsBox(v, P);
  if (P.schemes.length) { const s = meHead(v, 'Приносят деньги'), g = el('div', 'g-take'); s.append(g); P.schemes.forEach(x => { const c = schemeOf(x.id), n = npcOf(x.who); g.append(cashRow(c.pic, c.t, [n && n.name, SWING[x.lvl].t].filter(Boolean).join(', '), '+' + mln(c.in * SWING[x.lvl].k) + ' в неделю', () => { cashTab = 'in'; cashOpen = x.id; renderLand(); })); }); }
  if (P.own.some(o => o.g !== 'door')) { const s = meHead(v, 'Ваше имущество'), g = el('div', 'g-take'); s.append(g); P.own.filter(o => o.g !== 'door').forEach(o => { const c = buyOf(o.id); g.append(cashRow(c.pic, c.t, 'С ' + fmtDate(o.at), o.up ? (o.up > 0 ? '+' : '−') + mln(Math.abs(o.up)) + ' в неделю' : '', () => { cashTab = 'buy'; cashOpen = o.id; renderLand(); })); }); }
  if (P.log.length) { const s = meHead(v, 'Движение денег'), o = el('ol', 'g-log'); s.append(o); P.log.slice().reverse().slice(0, 14).forEach(x => { const li = el('li', x.d < 0 ? 'bad' : x.d > 0 ? 'ok' : ''); li.append(el('time', '', fmtDate(x.at)), el('p', '', x.why), el('b', '', x.d ? (x.d < 0 ? '−' : '+') + mln(Math.abs(x.d)) : '')); o.append(li); }); }
}
/* ступени накоплений: дорога, на которой видно выбранное, и три двери, когда пора выбирать */
function doorsBox(v, P) {
  const s = meHead(v, 'Что открывают деньги'), rd = el('ol', 'g-road p-road'), n = P.lvl || 0, wait = P.pick && P.pick.opts; s.append(rd);
  DOORS.forEach((d, i) => { const o = P.own.find(x => x.id === 'door' + i), li = el('li', i < n ? 'ok' : i === n ? 'now' : ''), sg = el('div', 'g-seg'), f = el('i'), from = i ? DOORS[i - 1] : 0; f.style.width = (i < n ? 100 : clamp((P.sum - from) / (d - from) * 100, 0, 100)) + '%'; sg.append(f);
    li.append(sg, el('span', 'p-lim', mln(d)), el('b', '', o ? o.t : i < n ? 'Потеряно' : i === n && P.pick ? (wait ? 'Пора выбрать' : 'Скоро узнаете') : 'Одно из трёх')); if (o) li.append(el('p', '', o.x), effRow(o.b)); rd.append(li); });
  if (!wait) return; const g = el('div', 'g-grid p-doors'); s.append(g);
  P.pick.opts.forEach((o, i) => { const d = el('article', 'g-card'), h = el('div', 'g-open'), t = el('div', 'g-ct'), f = el('div', 'g-cf'), x = mBtn('me-go', 'Выбрать', () => cashAct(() => doorTake(i))); x.disabled = moneyShut(); h.append(picEl(o.pic), el('b', '', o.t)); f.append(x); t.append(el('p', '', o.x), effRow(o.b), f); d.append(h, t); g.append(d); });
}
/* следы: сколько, отчего и что с этим делать */
function cashTrace(v, P) {
  const lv = traceLvl(P.trace), tr = Math.round(P.trace), h = el('header', 'g-sh p-th l' + lv), bar = el('div', 'p-scale big'), f = el('i'), risk = el('u'); h.append(el('h3', 'me-h', TRACE[lv][1]), el('b', 'p-n', tr + ' из 100')); f.style.width = tr + '%'; risk.style.left = TRACE_RISK + '%'; bar.append(f, risk); const wr = el('div', 'p-tr flat l' + lv); wr.append(bar); v.append(h, wr);
  v.append(el('p', 'me-text', tr < TRACE_RISK ? 'Доказать пока нечего. После отметки ' + TRACE_RISK + ' вас уже могут раскрыть.' : 'Доказательства уже есть. Каждый ход кто-нибудь может их найти, и чем больше следов, тем вероятнее.'));
  const two = el('div', 'g-two'), a = el('section'), b = el('section'); two.append(a, b); v.append(two); a.append(el('h3', 'me-h', 'Отчего они меняются'));
  if ((P.marks || []).length) { const o = el('ol', 'g-log'); a.append(o); P.marks.slice().reverse().forEach(x => { const li = el('li', x.d > 0 ? 'bad' : 'ok'); li.append(el('time', '', fmtDate(x.at)), el('p', '', x.why), el('b', '', (x.d > 0 ? '+' : '−') + Math.max(1, Math.round(Math.abs(x.d))))); o.append(li); }); } else a.append(el('p', 'me-text', 'Пока вы ничего не взяли.'));
  b.append(el('h3', 'me-h', 'Как замести')); const row = (t, x, d, btn) => { const r = el('div', 'p-cl'), q = el('div'); q.append(el('b', '', t), el('p', '', x)); r.append(q, el('span', 'p-n', d)); if (btn) r.append(btn); b.append(r); };
  const burn = mBtn('me-go', 'Сжечь за ' + mln(BURN.price), () => cashAct(burnPapers)); burn.disabled = moneyShut() || P.burnt === S.turn || P.sum < BURN.price || P.trace < 1; row('Сжечь бумаги', 'Один раз за ход.', '−' + BURN.d, burn);
  const bl = mBtn('me-go', 'Выбрать кого', () => { cashOpen = 'blame'; renderLand(); }); bl.disabled = moneyShut() || P.blamed === S.turn || P.trace < 1; row('Свалить вину', 'Этот человек запомнит. Обман могут раскрыть.', '−' + BLAME, bl);
  row('Взять личного казначея', 'Следов от схем меньше на треть.', seatMan('purse') ? 'Есть' : '', seatMan('purse') ? null : mBtn('me-no', 'В круг', () => { cabTab = 'circle'; seatOpen = 'purse'; cashTab = ''; renderLand(); })); row('Купить торговый дом', 'Стирает понемногу каждую неделю.', hasOwn(P, 'trade') ? 'Есть' : '', hasOwn(P, 'trade') ? null : mBtn('me-no', 'К покупкам', () => { cashTab = 'buy'; renderLand(); })); row('Остановить все схемы', 'Без них следы сами слабеют.', '−2 в неделю');
  if (cashOpen === 'blame' && !bl.disabled) { const k = meHead(v, 'На кого свалить'); k.append(folkGrid(folkOurs(P), id => cashAct(() => { blameOn(id); cashOpen = ''; }))); }
}
function cashRow(pic, t, sub, sum, fn) { const b = el('button', 'g-row'), d = el('div'); b.type = 'button'; b.onclick = fn; d.append(el('small', '', sub), el('b', '', t)); if (sum) d.append(el('span', 'p-rs' + (sum[0] === '−' ? ' dn' : ''), sum)); b.append(picEl(pic), d); return b; }
function cashDeals(v, P) {
  v.append(el('h3', 'me-h', 'Вам предлагают')); if (!P.deals.length) { v.append(el('p', 'me-text', 'Сейчас никто не пришёл.')); return; }
  P.deals.forEach(d => { const c = el('article', 'p-deal'), t = el('div'), a = el('div', 'me-act'), s = el('b', 'p-ds ' + d.kind, (d.kind === 'buy' ? 'Просят ' : 'Дают ') + mln(d.sum)); t.append(el('b', 'p-dt', d.t), el('small', '', [d.who, d.until && 'ждут до ' + fmtDate(d.until + 'T12:00:00.000Z')].filter(Boolean).join(', ')), el('p', '', d.text), s);
    const go = mBtn('me-go', 'Согласиться', () => cashAct(() => takeDeal(d.id, true))); go.disabled = moneyShut() || d.kind === 'buy' && P.sum < d.sum; a.append(go, mBtn('me-no', 'Отказать', () => cashAct(() => takeDeal(d.id, false)))); t.append(a); c.append(picEl(d.pic), t); v.append(c); });
}
function schemeNums(s, lvl) { const k = SWING[lvl], e = {}, d = el('div', 'p-eff'), i = el('span', 'me-eff'); Object.keys(s.hit).forEach(m => { e[m] = -Math.round(s.hit[m] * k.k * 100) / 100; }); i.append(el('span', 'up', '+' + mln(s.in * k.k) + ' вам')); d.append(i, effRow(e), traceDots(s.tr * k.tr)); return d; }
function traceDots(n) { const d = el('span', 'p-dots', 'Следы '), f = clamp(Math.ceil(n / 2), 1, 5); for (let i = 0; i < 5; i++) d.append(el('i', i < f ? 'f' : '')); return d; }
function cashIn(v, P) {
  const s = schemeOf(cashOpen); if (s) return schemeView(v, P, s); const h = el('header', 'g-sh'); h.append(el('h3', 'me-h', 'Откуда брать'), el('span', '', 'Числа за неделю')); v.append(h);
  const g = el('div', 'g-grid'); v.append(g);
  SCHEMES.forEach(s => { const on = P.schemes.find(x => x.id === s.id), d = el('article', 'g-card' + (on ? ' on' : '')), b = el('button', 'g-open'), t = el('div', 'g-ct'); b.type = 'button'; b.onclick = () => { cashOpen = s.id; cashLvl = on ? on.lvl : 2; renderLand(); }; b.append(picEl(s.pic), el('b', '', s.t)); if (on) b.append(el('em', 'go', SWING[on.lvl].t)); t.append(el('p', '', s.x), schemeNums(s, on ? on.lvl : 2)); d.append(b, t); g.append(d); });
}
function schemeView(v, P, s) {
  const on = P.schemes.find(x => x.id === s.id), n = on && npcOf(on.who), lvl = on ? on.lvl : cashLvl; v.append(goalHero(s.pic, s.t), el('p', 'me-text', s.x));
  const k = meHead(v, 'Размах'), g = el('div', 'p-lv'); k.append(g);
  [1, 2, 3].forEach(i => { const b = el('button', i === lvl ? 'on' : ''); b.type = 'button'; b.setAttribute('aria-pressed', i === lvl); b.disabled = moneyShut(); b.append(el('b', '', SWING[i].t), schemeNums(s, i)); b.onclick = () => { cashLvl = i; if (on) cashAct(() => schemeSet(s.id, on.who, i)); else renderLand(); }; g.append(b); });
  if (on) { const m = meHead(v, 'Кто этим занят'), r = el('div', 'c-top'), t = el('div'), a = el('div', 'me-act'); if (n) r.append(framed(on.who, n.name)); t.append(el('b', 'p-dt', n ? n.name : 'Никто'), el('p', 'me-sub', (n ? (n.role || '') + '. ' : '') + 'Принёс ' + mln(on.got || 0) + ' с ' + fmtDate(on.since))); if (n) a.append(mBtn('me-go', 'Поговорить', () => talkTo(on.who))); const x = mBtn('me-no', 'Остановить', () => cashAct(() => { schemeStop(s.id); cashOpen = ''; })); x.disabled = moneyShut(); a.append(x); t.append(a); r.append(t); m.append(r); return; }
  if (moneyShut()) return; const f = meHead(v, 'Кому поручить', 'Этот человек будет знать, что деньги идут вам.'); f.append(folkGrid(folkOurs(P), id => cashAct(() => { schemeSet(s.id, id, cashLvl); cashOpen = ''; })));
}
const folkOurs = P => Object.keys(S.world_truth.npcs || {}).filter(id => id !== 'aunt' && aliveNpc(id) && inCountry(id) && (['own', 'net'].includes(grpOf(id)) || npcOf(id).faction === 'семья') && !P.schemes.some(x => x.who === id));
function folkGrid(ids, fn, on) { const g = el('div', 'c-folk'); ids.forEach(id => { const p = npcOf(id), x = el('button', 'c-man' + (on === id ? ' on' : '')), t = el('span'); x.type = 'button'; t.append(el('b', '', p.name), el('small', '', p.role || '')); const sd = sideTag(id); if (sd) t.append(sd); x.append(framed(id, p.name), t); x.onclick = () => fn(id); g.append(x); }); return g; }
function cashBuy(v, P) {
  BUY_GROUPS.forEach(([k, name]) => { const s = meHead(v, name), g = el('div', 'g-grid p-shop'); s.append(g);
    BUYS.filter(b => b.g === k).forEach(b => { const o = P.own.find(o => o.id === b.id), d = el('article', 'g-card' + (o ? ' on' : '')), h = el('div', 'g-open'), t = el('div', 'g-ct'), f = el('div', 'g-cf'), e = el('div', 'p-eff'); h.append(picEl(b.pic), el('b', '', b.t)); if (o) h.append(el('em', 'go', 'Ваше')); t.append(el('p', '', b.x));
      if (Object.keys(b.b).length) e.append(effRow(b.b)); if (b.up) { const u = el('span', 'me-eff'); u.append(el('span', b.up > 0 ? 'up' : 'dn', (b.up > 0 ? '+' : '−') + mln(Math.abs(b.up)) + ' в неделю')); e.append(u); } if (!o) e.append(traceDots(b.tr)); else if (b.clean) e.append(el('span', 'p-dots', 'Стирает следы')); t.append(e);
      f.append(el('span', 'p-price', o ? '' : mln(b.price))); const x = o ? mBtn('me-no', 'Продать за ' + mln(o.turn === S.turn ? o.price : o.price / 2), () => cashAct(() => sellThing(b.id))) : mBtn('me-go', 'Купить', () => cashAct(() => buyThing(b.id))); x.disabled = moneyShut() || !o && P.sum < b.price; f.append(x); t.append(f); d.append(h, t); g.append(d); }); });
}
function cashPay(v, P) {
  const id = aliveNpc(cashOpen) ? cashOpen : ''; if (!id) { v.append(el('h3', 'me-h', 'Кому заплатить')); v.append(folkGrid(rosterList().filter(p => p.id && p.id !== 'sarr' && aliveNpc(p.id)).map(p => p.id), x => { cashOpen = x; renderLand(); })); return; }
  const n = npcOf(id), top = el('div', 'c-top'), r = el('div'); top.append(framed(id, n.name, 'xl'), r); v.append(top); r.append(el('h3', 'me-h', n.name), el('p', 'me-sub', n.role || ''));
  const sm = el('div', 'p-sums'); [.3, 1, 3, 5, 10, 20].forEach(x => { const b = mBtn(x === cashSum ? 'on' : '', mln(x), () => { cashSum = x; renderLand(); }); b.disabled = P.sum < x; sm.append(b); }); r.append(el('small', 'p-lab', 'Сколько'), sm);
  const pf = el('div', 'p-for'), own = el('input', 'p-own'); own.type = 'text'; own.maxLength = 110; own.placeholder = 'Своими словами'; own.setAttribute('aria-label', 'За что заплатить, своими словами'); own.value = cashPay.own || ''; own.oninput = () => { cashPay.own = own.value; };
  const done = (w, t) => { if (payPerson(id, cashSum, w, t)) { cashPay.own = ''; cashOpen = ''; cashTab = ''; } rerender(); };
  PAY_FOR.forEach(([k, t]) => { const b = mBtn('me-no', t, () => done(k)); b.disabled = moneyShut() || P.sum < cashSum; pf.append(b); }); r.append(el('small', 'p-lab', 'За что'), pf);
  const go = mBtn('me-go', 'Заплатить', () => { if (own.value.trim()) done('', own.value.trim()); }), l = el('div', 'p-line'); go.disabled = moneyShut() || P.sum < cashSum; l.append(own, go); r.append(l);
}

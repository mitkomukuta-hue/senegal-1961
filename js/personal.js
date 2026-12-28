'use strict';
/* ============================================================
   personal.js — личное меню «Измаил Сарр»: главная цель на игру,
   дополнительные цели и близкие люди.
   Главную цель выбирает игрок, один раз: после подтверждения её не
   сменить, пока она не достигнута. Бонусы цели считает код, как идёт
   дело — ведущий (поле "goals" в ответе на ход). Дополнительные цели
   придумывает ведущий по событиям партии.
   Всё лежит в world_truth.state.goals:
   { main: {id,since,progress,note}, side: [{id,title,text,pic,reward,state,progress,note,until,at}], past: [...] }
   ============================================================ */
const GOAL_METRIC = { treasury: 'Казна', support: 'Поддержка', stability: 'Стабильность', army: 'Армия' };
/* now — сразу при выборе; week — каждую неделю, пока цель не достигнута; win — за победу;
   perk — что меняется у людей (это учитывает ведущий); done — когда цель достигнута */
const MAIN_GOALS = [
  { id: 'africa', t: 'Объединить Африку', pic: 'summit', x: 'Одна страна или прочный союз вместо десятков слабых государств. Об этой мечте никто не знает: рассказывать о ней или нет, решаете вы.',
    now: { support: 5 }, week: { stability: .5 }, win: { support: 20, stability: 15 }, perk: 'Африканские правители охотнее принимают ваших послов и соглашаются на встречи',
    done: 'большинство независимых стран Африки вошли в общее государство или в союз с общей властью, и Сенегал в нём' },
  { id: 'country', t: 'Вернуть всю страну', pic: '161', x: 'Сен-Луи, север и юго-восток снова под одной властью. Для вас это ещё и дорога домой: вы родились в Сен-Луи.',
    now: { army: 6 }, week: { army: .5 }, win: { stability: 15, support: 10 }, perk: 'Солдаты и офицеры твёрже держатся в боях за сенегальские города',
    done: 'в Сенегале не осталось областей и городов под властью противника, война внутри страны закончена' },
  { id: 'rich', t: 'Сделать Сенегал богатым', pic: '131', x: 'Свои заводы, порт, железная дорога и стройки. Деньги остаются в стране, а не уходят за море.',
    now: { treasury: 5 }, week: { treasury: 1 }, win: { treasury: 40, support: 10 }, perk: 'Купцы и иностранные заводы сами приходят с предложениями и дают деньги в долг дешевле',
    done: 'казна устойчиво полна, хозяйство растёт, у людей есть работа, страна не зависит от одного арахиса и чужих денег' },
  { id: 'france', t: 'Освободиться от Франции', pic: 'v5163', x: 'Настоящая независимость: без французской базы, чужих советников и денег, которые печатают в Париже.',
    now: { support: 6 }, week: { support: .5 }, win: { support: 15, stability: 10 }, perk: 'Профсоюзы, студенты и независимые страны Африки поддерживают ваши споры с Парижем',
    done: 'французские войска ушли, деньги, порт и торговля в руках Сенегала, Париж больше ничего не решает в Дакаре' },
  { id: 'net', t: 'Возглавить L\'Unité', pic: 'network', x: 'Место главы сети занимает тот, за кем пойдут филиалы. Придётся искать сторонников тайно и не дать себя убить.',
    now: { stability: 4 }, week: { treasury: .7 }, win: { treasury: 25, army: 10 }, perk: 'Люди сети в разных странах чаще делятся с вами слухами и просят вашей помощи',
    done: 'Сарр признан главой L\'Unité: за него Большой совет или главы филиалов' },
  { id: 'free', t: 'Дать стране свободные выборы', pic: 'vote1', x: 'Честное голосование, разные партии и газеты без страха. И самое трудное: признать итог, каким бы он ни был.',
    now: { support: 7 }, week: { stability: .5 }, win: { support: 20, stability: 10 }, perk: 'Вчерашние противники охотнее садятся за переговоры, а газеты мира пишут о вас добрее',
    done: 'прошли свободные выборы с настоящими соперниками, и их итог признан' },
  { id: 'throne', t: 'Стать правителем надолго', pic: '156', x: 'Вас нельзя ни свергнуть, ни купить, ни запугать. Дворец, охрана и армия слушают только вас.',
    now: { stability: 6 }, week: { stability: .5 }, win: { stability: 20, army: 10 }, perk: 'Охрана и разведка чаще узнают о заговорах заранее',
    done: 'Сарр не меньше года у власти, сильных соперников и готовых к перевороту военных не осталось' },
  { id: 'army', t: 'Создать сильнейшую армию региона', pic: '149', x: 'Обученные солдаты, своё оружие и офицеры, которых уважают соседи. Чтобы на Сенегал никто не решился напасть.',
    now: { army: 7 }, week: { army: .7 }, win: { army: 20, stability: 10 }, perk: 'Новобранцев приходит больше, а за границей легче договориться об оружии и учителях',
    done: 'армия Сенегала признана сильнейшей в Западной Африке: по числу, оружию и выучке' },
  { id: 'school', t: 'Научить страну читать', pic: 'unesco1', x: 'Школа в каждой деревне и вечерние уроки для взрослых. Через десять лет у страны будут свои врачи и инженеры.',
    now: { support: 5, stability: 2 }, week: { support: .5 }, win: { support: 20, stability: 10 }, perk: 'Учителя соглашаются ехать в деревни, а другие страны помогают книгами',
    done: 'школы работают по всей стране, большинство детей учится, взрослые массово учатся читать' },
  { id: 'food', t: 'Победить голод', pic: 'c_vill2', x: 'Чтобы хлеб, рис и просо были в каждом доме даже после плохих дождей, а деревня не жила в долг.',
    now: { support: 6 }, week: { support: .5 }, win: { support: 20, treasury: 10 }, perk: 'Деревни и марабуты доверяют вам и сами рассказывают о своих бедах',
    done: 'страна кормит себя, запасов хватает на неурожайный год, крестьяне не в долговой кабале' }
];
const SIDE_MAX = 3, SIDE_OFFERS = 3;
/* с чего начинается партия: первые три цели — из положения на 12 июня 1961 года, дальше их придумывает ведущий */
const START_SIDE = [
  { id: 's_pay', title: 'Заплатить жалованье в срок', text: 'До 21 июня деньги ждут солдаты и чиновники. Если найти их вовремя, вам поверят даже те, кто сомневается.', pic: 'money', reward: { stability: 4 }, until: '1961-06-21' },
  { id: 's_podor', title: 'Вернуть Подор', text: 'Город на реке Сенегал держат люди Диа. Кто владеет Подором, тот держит дорогу по северной границе.', pic: '162', reward: { army: 3, support: 2 } },
  { id: 's_rail', title: 'Наладить поезда до Тамбакунды', text: 'Поезда ходят с перебоями. Без них на восток не довезти ни рис, ни солдат.', pic: 'rail', reward: { treasury: 2, stability: 2 } }
];
const goalOf = id => MAIN_GOALS.find(g => g.id === id);
function goalsNow() {
  const st = S.world_truth.state = S.world_truth.state || {};
  if (!st.goals) st.goals = { main: null, side: (S.turn || 0) < 3 ? START_SIDE.map(x => Object.assign({ state: 'offer', progress: 0, note: '', at: S.clock }, clone(x))) : [], past: [] };
  return st.goals;
}
const goalDays = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5;

/* ---------- бонусы ---------- */
const GOAL_CAP = { treasury: 300, support: 85, stability: 85, army: 85 };
/* недельная прибавка не поднимает выше потолка: дальше только делами */
function goalBonus(b, soft) {
  Object.keys(b || {}).forEach(k => [S.world_truth.metrics, S.player_known.metrics].forEach(m => {
    if (!m || typeof m[k] !== 'number') return;
    const top = soft ? GOAL_CAP[k] : METRIC_RANGE[k][1]; if (m[k] >= top) return;
    m[k] = Math.round(clamp(m[k] + b[k], METRIC_RANGE[k][0], top) * 10) / 10;
  }));
}
const bonusNum = (k, v) => '+' + String(v).replace('.', ',') + (k === 'treasury' ? ' млн' : '');
function bonusText(b) { return Object.keys(b || {}).filter(k => GOAL_METRIC[k] && b[k] > 0).map(k => GOAL_METRIC[k] + ' ' + bonusNum(k, b[k])).join(', '); }
/* награду за дополнительную цель называет ведущий, но в пределах: 1–2 показателя, понемногу */
function sideReward(r) {
  const o = {}; Object.keys(r && typeof r === 'object' ? r : {}).filter(k => GOAL_METRIC[k] && +r[k] > 0).slice(0, 2).forEach(k => { o[k] = Math.round(clamp(+r[k], 1, 6)); });
  return Object.keys(o).length ? o : { support: 2 };
}
function chooseGoal(id) {
  const G = goalsNow(), g = goalOf(id); if (!g || G.main || rulerDead()) return false;
  G.main = { id, since: S.clock, progress: 0, note: '' }; goalBonus(g.now); return true;
}

/* ---------- ход: ответ ведущего ---------- */
function applyGoals(u, from, at) {
  if (rulerDead()) return;
  const G = goalsNow(), txt = (x, n) => String(x == null ? '' : x).trim().slice(0, n), days = Math.max(0, goalDays(from, at));
  u = u && typeof u === 'object' ? u : {};
  const M = G.main, g = M && goalOf(M.id);
  if (g) {
    if (!rulerOut()) { const w = {}; Object.keys(g.week).forEach(k => { w[k] = g.week[k] * Math.min(days, 31) / 7; }); goalBonusFlow(M, w); }
    const x = u.main && typeof u.main === 'object' ? u.main : null;
    if (x) {
      const was = M.progress || 0, p = +x.progress;
      /* большая цель не берётся наскоком: за ход не больше четверти пути, победа не раньше двух недель */
      if (x.progress != null && isFinite(p)) M.progress = Math.round(clamp(p, was - 40 < 0 ? 0 : was - 40, Math.min(99, was + 25)));
      if (x.note) { M.note = txt(x.note, 200); M.noted = at; }
      if (x.done === true) { if (was >= 60 && goalDays(M.since, at) >= 14) winGoal(G, g, at, txt(x.note, 500)); else M.progress = Math.max(M.progress, Math.min(90, was + 25)); }
    }
  }
  const pics = x => pictureId(x.pic) || pictureFor({ title: x.title, text: x.text, day: at, avoid: G.side.map(s => s.pic) });
  (Array.isArray(u.side) ? u.side : []).slice(0, 8).forEach(x => {
    if (!x || typeof x !== 'object') return;
    const id = txt(x.id, 32), s = G.side.find(s => s.id === id);
    if (!s) {
      const title = txt(x.title, 60), key = title.toLowerCase(), text = txt(x.text, 260);
      if (!id || !title || !text || (x.op && x.op !== 'offer') || G.side.filter(s => s.state === 'offer').length >= SIDE_OFFERS) return;
      if (G.side.concat(G.past).some(s => s.id === id || String(s.title || '').toLowerCase() === key)) return;
      G.side.push({ id, title, text, pic: pics({ pic: x.pic, title, text }), reward: sideReward(x.reward), until: /^\d{4}-\d\d-\d\d$/.test(x.until || '') && x.until > at.slice(0, 10) ? x.until : undefined, state: 'offer', progress: 0, note: '', at });
      return;
    }
    if (x.progress != null && isFinite(+x.progress)) s.progress = Math.round(clamp(+x.progress, 0, 99));
    if (x.note) s.note = txt(x.note, 200);
    if (x.op === 'done') {
      /* дело, за которое игрок не брался, просто уходит из списка */
      if (s.state === 'active') { goalBonus(s.reward); queueEvent({ t: at, pic: s.pic, title: 'Цель достигнута: ' + s.title, text: (s.note || s.text) + ' Награда: ' + bonusText(s.reward) + '.', options: [{ label: 'Хорошо', act: 'look' }] }); }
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
  G.past = G.past.concat([{ id: s.id, title: s.title, pic: s.pic, state, at, note: s.note }]).slice(-40);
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
  const G = goalsNow(), M = G.main, g = M && goalOf(M.id), A = G.side.filter(s => s.state === 'active'), O = G.side.filter(s => s.state === 'offer');
  const nd = Math.max(0, Math.min(SIDE_OFFERS - O.length, 5 - O.length - A.length));
  return {
    главная: g ? { id: g.id, цель: g.t, достигнута_когда: g.done, помогает: g.perk, выбрана: M.since.slice(0, 10), progress: M.progress || 0, note: M.note } : 'не выбрана',
    взятые: A.map(s => ({ id: s.id, title: s.title, text: s.text, progress: s.progress, note: s.note, until: s.until })),
    предложенные: O.map(s => ({ id: s.id, title: s.title, text: s.text, until: s.until })),
    прошлые: G.past.slice(-15).map(s => s.title + ': ' + ({ done: 'достигнута', failed: 'сорвана', drop: 'игрок отказался', gone: 'ушла сама' }[s.state] || s.state)),
    придумать_новых: nd
  };
}

/* ---------- меню ---------- */
let goalView = '', goalAsk = false;
/* число на кнопке: не выбрана главная цель и предложения, которых игрок ещё не видел */
function goalsBadge() {
  if (rulerDead()) return 0;
  const G = goalsNow(), seen = S.ui.goalSeen || []; return (G.main ? 0 : 1) + G.side.filter(s => s.state === 'offer' && !seen.includes(s.id)).length;
}
const mBtn = (cls, t, fn) => { const b = el('button', cls, t); b.type = 'button'; b.onclick = fn; return b; };
function meHead(v, t, sub) { const s = el('section', 'me-s'), h = el('h3', 'me-h', t); s.append(h); if (sub) s.append(el('p', 'me-sub', sub)); v.append(s); return s; }
function bonusRow(k, t) { const d = el('div', 'me-bn'); d.append(el('span', '', k), el('b', '', t)); return d; }
function goalBar(p) { const d = el('div', 'me-bar'), i = el('i'); i.style.width = clamp(p || 0, 0, 100) + '%'; d.append(i); d.setAttribute('role', 'progressbar'); d.setAttribute('aria-valuenow', p || 0); const w = el('div', 'me-pr'); w.append(d, el('b', '', (p || 0) + '%')); return w; }
const rerender = top => { renderStaff(!top); renderStaffTabs(); if (typeof renderTop === 'function') renderTop(); save(); };
function renderMe(v) {
  const G = goalsNow(), dead = rulerDead();
  S.ui.goalSeen = G.side.map(s => s.id);
  if (goalView && !G.main && !dead) return goalDetail(v, goalOf(goalView));
  goalView = '';
  const top = el('div', 'me-top'); top.append(framed('sarr', 'Измаил Сарр', 'xl'));
  const tx = el('div', 'me-tx'); tx.append(el('b', 'me-name', 'Измаил Сарр'), el('span', 'me-role', rulerTitle() + ', 38 лет'), el('p', '', 'Родом из Сен-Луи. Служил во французской армии, потом поднял своё восстание и взял Дакар.')); top.append(tx); v.append(top);
  if (G.main) mainCard(v, G.main); else if (!dead) goalChoice(v);
  if (!dead) sideBlock(v, G);
  closeBlock(v);
  const P = G.past.filter(s => s.state === 'done' || s.state === 'failed').slice().reverse();
  if (P.length) { const s = meHead(v, 'Чем закончились прошлые цели'), l = el('div', 'me-past'); P.slice(0, 12).forEach(x => { const d = el('div', 'me-old ' + x.state), t = el('div'); t.append(el('b', '', x.title), el('span', '', (x.state === 'done' ? (x.main ? 'Главная цель достигнута ' : 'Достигнута ') : 'Не удалась ') + fmtDate(x.at))); d.append(picEl(x.pic), t); l.append(d); }); s.append(l); }
}
function goalChoice(v) {
  const s = meHead(v, 'Выберите главную цель', 'Она одна на всю игру, и у каждой свои бонусы. После подтверждения сменить её нельзя.'), g = el('div', 'me-grid');
  MAIN_GOALS.forEach(x => {
    const b = el('button', 'me-card'); b.type = 'button'; b.onclick = () => { goalView = x.id; goalAsk = false; renderStaff(); };
    const t = el('div', 'me-ct'); t.append(el('b', '', x.t), el('span', 'me-plus', bonusText(x.now))); b.append(picEl(x.pic), t); g.append(b);
  });
  s.append(g);
}
function goalDetail(v, g) {
  const back = mBtn('me-back', 'Все цели', () => { goalView = ''; goalAsk = false; renderStaff(); }); v.append(back);
  const h = el('div', 'me-hero'); h.append(picEl(g.pic), el('b', '', g.t)); v.append(h, el('p', 'me-text', g.x));
  const b = el('div', 'me-bs'); b.append(bonusRow('Сразу', bonusText(g.now)), bonusRow('Каждую неделю', bonusText(g.week)), bonusRow('Пока вы идёте к цели', g.perk), bonusRow('За победу', bonusText(g.win))); v.append(b);
  const a = el('div', 'me-act');
  if (!goalAsk) a.append(mBtn('me-go', 'Выбрать эту цель', () => { goalAsk = true; renderStaff(true); const x = $('#sview .me-act'); if (x) x.scrollIntoView({ block: 'nearest' }); }));
  else { a.classList.add('ask'); a.append(el('p', '', 'Вы уверены? Потом сменить цель будет нельзя.'), mBtn('me-go', 'Да, это моя цель', () => { goalView = ''; goalAsk = false; chooseGoal(g.id); rerender(true); }), mBtn('me-no', 'Ещё подумаю', () => { goalAsk = false; renderStaff(true); })); }
  v.append(a);
}
function mainCard(v, M) {
  const g = goalOf(M.id), s = meHead(v, 'Главная цель'), h = el('div', 'me-hero'); h.append(picEl(g.pic), el('b', '', g.t)); s.append(h, goalBar(M.progress));
  s.append(el('p', 'me-text', M.note || g.x));
  const b = el('div', 'me-bs'); b.append(bonusRow('Каждую неделю', bonusText(g.week)), bonusRow('Пока вы идёте к цели', g.perk), bonusRow('За победу', bonusText(g.win))); s.append(b, el('p', 'me-sub', 'Выбрана ' + fmtDate(M.since) + '. Сменить её нельзя.'));
}
function sideCard(x, G) {
  const on = x.state === 'active', d = el('article', 'me-side' + (on ? ' on' : '')), t = el('div', 'me-st');
  t.append(el('b', '', x.title)); if (x.until) t.append(el('em', '', 'До ' + fmtDate(x.until + 'T12:00:00.000Z')));
  t.append(el('p', '', on && x.note ? x.note : x.text)); if (on) t.append(goalBar(x.progress)); t.append(el('span', 'me-plus', 'Награда: ' + bonusText(x.reward)));
  const a = el('div', 'me-sa'), full = G.side.filter(s => s.state === 'active').length >= SIDE_MAX;
  if (!on) { const go = mBtn('me-go', 'Взяться', () => { x.state = 'active'; x.taken = S.clock; rerender(); }); go.disabled = full; a.append(go, mBtn('me-no', 'Не надо', () => { closeSide(G, x, 'drop', S.clock); rerender(); })); }
  else a.append(mBtn('me-no', 'Бросить', e => { const b = e.currentTarget; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Точно бросить?'; return; } closeSide(G, x, 'drop', S.clock); rerender(); }));
  t.append(a); d.append(picEl(x.pic), t); return d;
}
function sideBlock(v, G) {
  const A = G.side.filter(s => s.state === 'active'), O = G.side.filter(s => s.state === 'offer');
  const s = meHead(v, 'Дополнительные цели', A.length >= SIDE_MAX ? 'Вы уже взялись за три дела. Закончите одно, чтобы взять новое.' : 'Они появляются по ходу событий. Одновременно можно вести не больше трёх.');
  if (!A.length && !O.length) { s.append(el('p', 'me-text', 'Сейчас новых целей нет. Они появятся, когда что-то изменится.')); return; }
  const g = el('div', 'me-sides'); A.concat(O).forEach(x => g.append(sideCard(x, G))); s.append(g);
}
/* близкие: кто из них жив, с тем можно поговорить */
const CLOSE = [['awa', 'младшая сестра'], ['aunt', 'тётя, живёт в Сен-Луи'], ['comrade', 'друг со времён службы'], ['sekou_ba', 'поддержал ваше восстание'], ['mariam', 'ваша помощница'], ['sylla', 'ваш охранник']];
function closeBlock(v) {
  const L = CLOSE.filter(([id]) => npcOf(id) && aliveNpc(id)); if (!L.length) return;
  const s = meHead(v, 'Близкие люди'), r = el('div', 'me-close'); L.forEach(([id, sub]) => { r.append(pTile(id, { sub: postNameOf(id) || sub })); }); s.append(r);
}
const postNameOf = id => { const p = POSTS.find(p => postHolder(p.id) === id); return p ? p.who : ''; };
/* карточка главной цели в меню «Страна»: щелчок открывает личное меню */
function goalCard() {
  const M = goalsNow().main, g = M && goalOf(M.id), b = el('button', 'cfocus' + (g ? '' : ' none')); b.type = 'button';
  if (g) b.append(picEl(g.pic));
  const t = el('span', 'cft'); t.append(el('em', '', 'Главная цель'), el('b', '', g ? g.t : 'Выбрать')); if (g) t.append(el('small', '', 'Пройдено ' + (M.progress || 0) + '%'));
  b.append(t); b.onclick = () => { openLand(innerWidth >= 1700); openTab('me'); }; return b;
}

'use strict';
/* ============================================================
   country.js — меню «Страна», выезжает слева по нажатию на флаг:
   правитель, главное дело правительства, черты страны, силы в стране,
   правительство, армия и охрана, законы, войны.
   Всё хранится в world_truth.state.country:
     focus  — главное дело {id, title, since, note}
     laws   — принятые решения {id закона: id варианта}
     forces — силы в стране [{id, name, share (оценка, в сумме 100), mood: for|wait|against, note}]
     traits — черты страны [{id, t, x, ic}]
   Меняет ведущий полем "country"; закон вступает в силу, когда приказ
   о нём исполнен. Что из этого выйдет, решает ведущий.
   ============================================================ */
const FOCUS = [
  { id: 'war', t: 'Закончить войну', x: 'Все силы на фронт и на переговоры с людьми Диа', pic: '161' },
  { id: 'state', t: 'Собрать правительство', x: 'Министры, префекты, суды и жалованье чиновникам', pic: 'palace' },
  { id: 'food', t: 'Накормить страну', x: 'Посев, арахис, хлеб и рис в города', pic: '133' },
  { id: 'port', t: 'Поднять порт и железную дорогу', x: 'Грузы, поезда и работа для докеров', pic: '185' },
  { id: 'school', t: 'Открыть школы и больницы', x: 'Учителя, врачи и лекарства по всей стране', pic: 'unesco1' },
  { id: 'army', t: 'Построить новую армию', x: 'Набор, обучение, оружие и верные офицеры', pic: '149' },
  { id: 'peace', t: 'Примирить страну', x: 'Амнистия, выборы и разговор со вчерашними врагами', pic: '143' },
  { id: 'africa', t: 'Объединять Африку', x: 'Союзники, федерация и общий голос за границей', pic: 'summit' }
];
/* now — как обстоит дело в первый день, пока Сарр ничего не решил */
const LAWS = [
  { id: 'gov', t: 'Форма власти', ic: 'stability', now: 'Временное правительство', o: [['temp', 'Временное правительство'], ['pres', 'Президентская республика'], ['parl', 'Парламентская республика'], ['mil', 'Военное правление']] },
  { id: 'vote', t: 'Выборы', ic: 'order', now: 'Не назначены', o: [['half', 'Через полгода'], ['year', 'Через год'], ['war', 'После войны'], ['no', 'Выборов не будет']] },
  { id: 'party', t: 'Партии', ic: 'group', now: 'Решения нет', o: [['all', 'Разрешены все'], ['one', 'Одна партия'], ['no', 'Запрещены']] },
  { id: 'press', t: 'Газеты и радио', ic: 'radio', now: 'Радио под охраной армии', o: [['free', 'Свободные'], ['check', 'Проверка до выхода'], ['state', 'Только государственные']] },
  { id: 'street', t: 'Порядок в городах', ic: 'police', now: 'Патрули армии', o: [['calm', 'Обычная полиция'], ['curfew', 'Комендантский час'], ['martial', 'Военное положение']] },
  { id: 'draft', t: 'Набор в армию', ic: 'mil', now: 'Решения нет', o: [['vol', 'Только добровольцы'], ['part', 'Призыв по жребию'], ['full', 'Всеобщий призыв']] },
  { id: 'old', t: 'Люди прежней власти', ic: 'law', now: 'Решения нет', o: [['forgive', 'Простить'], ['check', 'Проверить каждого'], ['trial', 'Судить']] },
  { id: 'base', t: 'Французские базы', ic: 'dip', now: 'Остаются, договора с вами нет', o: [['keep', 'Оставить'], ['new', 'Новый договор'], ['close', 'Закрыть']] }
];
const START_COUNTRY = () => ({
  focus: null, laws: {},
  forces: [
    { id: 'army', name: 'Армия', share: 32, mood: 'for', note: 'Взяла вам власть. Устала и ждёт жалованья.' },
    { id: 'street', name: 'Профсоюзы и дружины', share: 26, mood: 'for', note: 'Докеры, железнодорожники и молодёжь. Ждут перемен.' },
    { id: 'faith', name: 'Шейхи и вожди', share: 18, mood: 'wait', note: 'За ними деревни. Смотрят, чья возьмёт.' },
    { id: 'clerks', name: 'Чиновники Сенгора', share: 13, mood: 'wait', note: 'Служат вам, но сочувствуют прежнему президенту.' },
    { id: 'dia', name: 'Сторонники Диа', share: 11, mood: 'against', note: 'Держат оружие на юго-востоке и в Сен-Луи.' }
  ],
  traits: [
    { id: 'civil', t: 'Гражданская война', x: 'Мамаду Диа не признал вас и держит часть страны.', ic: 'war' },
    { id: 'malirail', t: 'Граница с Мали закрыта', x: 'С августа 1960 года поезда из Дакара в Бамако не ходят, грузы Мали идут мимо вас.', ic: 'rail' },
    { id: 'unrecog', t: 'Вас ещё не признали', x: 'Сенгор в Париже как гость. Признает ли вас Франция, не решено.', ic: 'dip' },
    { id: 'rains', t: 'Сезон дождей', x: 'Дороги на юго-востоке раскисают, армии и грузы идут медленно.', ic: 'harvest' }
  ]
});
function countryNow() { const W = S.world_truth; W.state = W.state || {}; return W.state.country = W.state.country || START_COUNTRY(); }
const lawNow = id => { const L = LAWS.find(x => x.id === id), o = L.o.find(x => x[0] === countryNow().laws[id]); return o ? o[1] : L.now; };
const low = t => t.charAt(0).toLowerCase() + t.slice(1);
const MOOD = { for: 'за вас', wait: 'выжидают', against: 'против вас' };
const FORCE_COL = ['#c9a24d', '#5f8f6a', '#8a7fb0', '#7d9db5', '#b5654a', '#a88a62', '#6f7f95', '#9a5f7d'];

/* для ведущего: что действует сейчас и какие есть варианты */
const countryCtx = () => { const o = {}; countryNow(); LAWS.forEach(x => { o[x.id] = { закон: x.t, сейчас: lawNow(x.id), варианты: Object.fromEntries(x.o) }; }); return o; };

/* ответ ведущего: "country": {laws, focus_note, forces, traits} */
function applyCountry(c, at) {
  if (!c || typeof c !== 'object') return;
  const C = countryNow(), txt = (x, n) => String(x == null ? '' : x).trim().slice(0, n);
  if (c.laws && typeof c.laws === 'object') Object.keys(c.laws).forEach(k => { const L = LAWS.find(x => x.id === k), v = c.laws[k]; if (!L) return; if (v == null) delete C.laws[k]; else if (L.o.some(o => o[0] === v)) C.laws[k] = v; });
  if (C.focus && c.focus_note) { C.focus.note = txt(c.focus_note, 110); C.focus.noted = at; }
  if (Array.isArray(c.forces) && c.forces.length > 1) {
    const F = c.forces.filter(x => x && x.name && +x.share > 0).slice(0, 8).map((x, i) => ({ id: txt(x.id || 'f' + i, 20), name: txt(x.name, 34), share: +x.share, mood: MOOD[x.mood] ? x.mood : 'wait', note: txt(x.note, 140) })), sum = F.reduce((a, x) => a + x.share, 0);
    if (F.length > 1) { F.forEach(x => { x.share = Math.max(1, Math.round(x.share / sum * 100)); }); C.forces = F; }
  }
  if (Array.isArray(c.traits)) c.traits.slice(0, 8).forEach(x => {
    if (!x || !x.id) return; const id = txt(x.id, 24), i = C.traits.findIndex(t => t.id === id);
    if (x.op === 'remove') { if (i >= 0) C.traits.splice(i, 1); return; }
    const old = i >= 0 ? C.traits[i] : {}, n = { id, t: txt(x.t || old.t, 40), x: txt(x.x || old.x, 180), ic: /^[a-z]{2,12}$/.test(x.ic || '') ? x.ic : old.ic || 'sum' }; if (!n.t) return;
    if (i >= 0) C.traits[i] = n; else if (C.traits.length < 9) C.traits.push(n);
  });
}
/* главное дело меняется сразу с приказом; закон — когда приказ исполнен, даже если ведущий не повторил это отдельным полем */
function countryFromOrders(pending, status, at) {
  (pending || []).forEach((o, i) => { if (o.focus) { const n = FOCUS.find(x => x.id === o.focus); if (n) countryNow().focus = { id: n.id, title: n.t, since: at }; } if (o.law && /выполн|исполн/.test(String((status[i] || {}).status || '')) && !/не (вы|ис)полн/.test(String(status[i].status))) countryNow().laws[o.law] = o.opt; });
}

/* ---------- меню ---------- */
let traitOpen = '', forceOpen = '';
function countryHead(v, t, ic) { const s = el('section', 'cs'), h = el('h6', 'csh'); h.innerHTML = Ic(ic); h.append(el('span', '', t)); s.append(h); v.append(s); return s; }
function renderCountry(v) {
  const C = countryNow(), out = rulerOut();
  initPosts(S.world_truth);
  /* правитель и главное дело */
  const top = el('div', 'ctop'), L = el('div', 'cwho'); L.append(framed('sarr', 'Измаил Сарр', 'xl')); top.append(L);
  const R = el('div', 'cwr'); R.append(el('b', 'cname', 'Измаил Сарр'), el('span', 'crole', rulerTitle())); top.append(R); v.append(top);
  if (out) { const r = rulerNow(); [['Теперь правит', r.by], ['Вы сейчас', [r.place, r.condition].filter(Boolean).join(', ')]].forEach(([a, t]) => { if (t) R.append(relLine(a + ': ' + t, '')); }); }
  else R.append(focusCard(C));
  if (out) { const r = rulerNow(); if (r.how) { const s = countryHead(v, 'Как вас свергли', 'war'); s.append(el('p', 'ctext', r.how)); } }
  traitsRow(v, C); forcesBox(v, C);
  if (!out) {
    const b = el('div', 'cact');
    [['Обратиться к народу', 'speak', () => writeOrder('Моё выступление по радио. О чём: ')], ['Созвать правительство', 'group', callCabinet]].forEach(([t, ic, fn]) => { const x = el('button', 'cbtn'); x.type = 'button'; x.innerHTML = Ic(ic); x.append(el('span', '', t)); x.onclick = fn; b.append(x); }); v.append(b);
    postRow(countryHead(v, 'Правительство', 'stability'), POSTS.filter(p => p.row === 2 || p.id === 'sec'));
    postRow(countryHead(v, 'Армия и охрана', 'mil'), POSTS.filter(p => ['staff', 'intel', 'police', 'guard'].includes(p.id)), Object.keys(S.world_truth.npcs).filter(id => aliveNpc(id) && grpOf(id) === 'own' && !postsOf(id).length && /командир|командующ/i.test(npcOf(id).role || '')).slice(0, 6));
    lawGrid(countryHead(v, 'Законы', 'law'));
  }
  const ws = ourWars();
  if (ws.length) { const s = countryHead(v, 'Войны', 'war'); ws.forEach(x => { const b = el('button', 'cwar'); b.type = 'button'; b.append(picEl(x.kind === 'civil' ? '161' : pictureFor({ title: 'фронт, бои', text: x.title, kind: 'war', iso: x.iso })), el('b', '', x.title), el('span', '', x.enemy)); b.onclick = () => { openLand(false); openWarInfo(x.id); }; s.append(b); }); }
}
/* главное дело: на чём правительство сосредоточено; меняется приказом, один раз за ход */
function focusCard(C) {
  const w = S.pending.find(o => o.focus), f = w ? { id: w.focus } : C.focus, F = f && FOCUS.find(x => x.id === f.id), b = el('button', 'cfocus' + (F ? '' : ' none')); b.type = 'button';
  if (F) b.append(picEl(F.pic));
  const t = el('span', 'cft'); t.append(el('em', '', 'Главное дело'), el('b', '', F ? F.t : 'Выбрать'));
  if (F) t.append(el('small', '', w ? 'приказ подписан' : f.note || 'с ' + fmtDate(f.since)));
  b.append(t);
  b.onclick = () => pickList(b, 'Главное дело правительства', FOCUS.map(x => ({ v: x.id, t: x.t, s: x.x, pic: () => picEl(x.pic, 'pmini') })), id => {
    if (f && f.id === id) return; const n = FOCUS.find(x => x.id === id);
    S.pending = S.pending.filter(o => !o.focus); if (C.focus && C.focus.id === id) return countryRedraw(); if (!addOrder('Главное дело правительства теперь: ' + low(n.t) + '.')) return; S.pending[S.pending.length - 1].focus = id;
    countryRedraw();
  });
  return b;
}
function traitsRow(v, C) {
  const vac = POSTS.filter(p => p.row === 2 && !postHolder(p.id)).length, T = C.traits.slice();
  if (vac && !rulerOut()) T.splice(1, 0, { id: 'vacant', t: vac + ' ' + plural(vac, 'министерство', 'министерства', 'министерств') + ' без главы', x: 'Без министра ведомство работает само по себе.', ic: 'seat' });
  if (!T.length) return;
  const s = countryHead(v, 'Что сейчас со страной', 'place'), g = el('div', 'ctraits'); s.append(g);
  T.forEach(x => { const b = el('button', 'ctr' + (traitOpen === x.id ? ' on' : '')); b.type = 'button'; b.innerHTML = Ic(x.ic); b.append(el('span', '', x.t)); b.onclick = () => { traitOpen = traitOpen === x.id ? '' : x.id; renderLand(); }; g.append(b); });
  const o = T.find(x => x.id === traitOpen); if (o) s.append(el('p', 'ctext', o.x));
}
/* силы в стране: круг и список; щелчок — что о них известно и что с ними делать */
function forcesBox(v, C) {
  const s = countryHead(v, 'Силы в стране', 'group'), w = el('div', 'cforce'); s.append(w);
  let a = 0; const sum = C.forces.reduce((n, x) => n + x.share, 0) || 1, P = (r, t) => [(50 + r * Math.sin(t)).toFixed(2), (50 - r * Math.cos(t)).toFixed(2)];
  const arcs = C.forces.map((x, i) => { const b = a + x.share / sum * Math.PI * 2, big = b - a > Math.PI ? 1 : 0, p = [P(48, a), P(48, b - .025), P(27, b - .025), P(27, a)]; a = b; return `<path data-f="${i}" class="${forceOpen === x.id ? 'on' : ''}" fill="${FORCE_COL[i]}" d="M${p[0]}A48 48 0 ${big} 1 ${p[1]}L${p[2]}A27 27 0 ${big} 0 ${p[3]}Z"/>`; }).join('');
  const d = el('div', 'cpie'); d.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true">${arcs}</svg>`; w.append(d); d.title = 'Вес каждой силы, оценка разведки';
  const open = x => { forceOpen = forceOpen === x.id ? '' : x.id; renderLand(); };
  d.querySelectorAll('path').forEach(p => { p.onclick = () => open(C.forces[+p.dataset.f]); });
  const l = el('div', 'cfl'); w.append(l);
  C.forces.forEach((x, i) => { const b = el('button', 'cfr m-' + x.mood + (forceOpen === x.id ? ' on' : '')); b.type = 'button'; const k = el('i'); k.style.background = FORCE_COL[i]; b.append(k, el('b', '', x.name), el('em', '', MOOD[x.mood]), el('span', '', '≈' + x.share + '%')); b.onclick = () => open(x); l.append(b); });
  const o = C.forces.find(x => x.id === forceOpen); if (!o) return;
  const q = el('div', 'cfo'); q.append(el('p', 'ctext', o.note)); const r = el('div', 'brow');
  if (!rulerOut()) [['Встретиться', 'Назначить мою встречу. С кем: ' + low(o.name) + '. О чём говорить: '], ['Пообещать', 'Передать моё обещание. Кому: ' + low(o.name) + '. Что обещаю: '], ['Надавить', 'Надавить на тех, кто мешает. Кто: ' + low(o.name) + '. Как: ']].forEach(([t, x]) => { const b = el('button', 'act', t); b.type = 'button'; b.onclick = () => writeOrder(x); r.append(b); });
  q.append(r); s.append(q);
}
/* посты плитками: пустой — назначить, занятый — поговорить, заменить, снять */
function postRow(s, posts, extra) {
  const g = el('div', 'cposts' + (extra ? ' army' : '')), act = (S.world_truth.state || {}).acting || []; s.append(g);
  posts.forEach(p => {
    const id = postHolder(p.id); if (!id) { g.append(emptyPost(p)); return; }
    const w = S.pending.find(o => o.post === p.id || o.off === p.id), b = pTile(id, { post: p.t, sub: w ? 'приказ подписан' : act.includes(p.id) ? 'временно' : '' }); b.disabled = false; if (w) b.classList.add('wait');
    b.onclick = () => pickList(b, npcOf(id).name, [{ v: 'talk', t: 'Поговорить' }, { v: 'swap', t: 'Назначить другого' }, { v: 'off', t: 'Снять с должности' }], k => {
      if (k === 'talk') { openLand(false); return talkTo(id); }
      const drop = () => { S.pending = S.pending.filter(o => o.post !== p.id && o.off !== p.id); };
      if (k === 'off') { drop(); if (addOrder('Снять с должности: ' + npcOf(id).name + ', ' + p.who + '.')) S.pending[S.pending.length - 1].off = p.id; return countryRedraw(); }
      pickPerson(b, p.who.charAt(0).toUpperCase() + p.who.slice(1), candidates().filter(x => x !== id), x => { drop(); if (addOrder('Назначить: ' + npcOf(x).name + '. Должность: ' + p.who + ', вместо: ' + npcOf(id).name + '.')) Object.assign(S.pending[S.pending.length - 1], { post: p.id, cand: x }); countryRedraw(); });
    });
    g.append(b);
  });
  (extra || []).forEach(id => { const b = pTile(id, { post: roleShort(id).split(',').pop().trim().replace(/^командир гарнизона/, 'Гарнизон').replace(/^командир бригады/, 'Бригада').replace(/^./, c => c.toUpperCase()) }); b.onclick = () => { openLand(false); talkTo(id); }; g.append(b); });
}
function lawGrid(s) {
  const g = el('div', 'claws'); s.append(g);
  LAWS.forEach(x => {
    const w = S.pending.find(o => o.law === x.id), cur = countryNow().laws[x.id], b = el('button', 'claw' + (w ? ' wait' : cur ? ' set' : '')); b.type = 'button'; b.innerHTML = Ic(x.ic);
    const t = el('span'); t.append(el('em', '', x.t), el('b', '', w ? x.o.find(o => o[0] === w.opt)[1] : lawNow(x.id))); if (w) t.append(el('small', '', 'приказ подписан')); b.append(t);
    b.onclick = () => pickList(b, x.t, x.o.filter(o => o[0] !== cur && o[1] !== lawNow(x.id)).map(o => ({ v: o[0], t: o[1] })).concat(w ? [{ v: '', t: 'Отменить приказ' }] : []), v => {
      S.pending = S.pending.filter(o => o.law !== x.id);
      if (v && addOrder('Закон. ' + x.t + ': ' + x.o.find(o => o[0] === v)[1].toLowerCase() + '.')) Object.assign(S.pending[S.pending.length - 1], { law: x.id, opt: v });
      countryRedraw();
    }); g.append(b);
  });
}
function countryRedraw() { save(); renderLand(); renderStaff(true); }
/* совещание со всеми, кто сейчас занимает посты министров, и с руководителем секретариата */
function callCabinet() {
  const ids = [...new Set(['sec', 'fin', 'int', 'def', 'for', 'trn', 'agr', 'edu', 'jus', 'inf'].map(postHolder).filter(Boolean))];
  const old = (S.ui.groups || []).find(g => g.name === 'Правительство'); if (old) S.ui.groups = S.ui.groups.filter(g => g !== old || chatMsgs(old.id).length);
  const G = old && chatMsgs(old.id).length && old.members.join() === ids.slice(0, 8).join() ? old : makeGroup('Правительство', ids); if (G) { openLand(false); talkTo(G.id); }
}

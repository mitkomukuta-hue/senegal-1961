'use strict';
/* ============================================================
   country.js — меню «Страна», выезжает слева по нажатию на флаг:
   Сарр, его главная цель и кто в стране за него, а кто против. Людей и
   должности показывают «Люди», войны — карта.
   Всё хранится в world_truth.state.country:
     laws   — принятые решения {id закона: id варианта}
     forces — силы в стране [{id, name, share (оценка, в сумме 100), mood: for|wait|against, note}]
   Меняет ведущий полем "country"; закон вступает в силу, когда приказ
   о нём исполнен. Что из этого выйдет, решает ведущий.
   ============================================================ */
const START_COUNTRY = () => ({
  laws: {},
  forces: [
    { id: 'army', name: 'Армия', share: 32, mood: 'for', note: 'Взяла вам власть. Устала и ждёт жалованья.' },
    { id: 'street', name: 'Профсоюзы и дружины', share: 26, mood: 'for', note: 'Докеры, железнодорожники и молодёжь. Ждут перемен.' },
    { id: 'faith', name: 'Шейхи и вожди', share: 18, mood: 'wait', note: 'За ними деревни. Смотрят, чья возьмёт.' },
    { id: 'clerks', name: 'Чиновники Сенгора', share: 13, mood: 'wait', note: 'Служат вам, но сочувствуют прежнему президенту.' },
    { id: 'dia', name: 'Сторонники Диа', share: 11, mood: 'against', note: 'Держат оружие на юго-востоке и в Сен-Луи.' }
  ]
});
function countryNow() { const W = S.world_truth; W.state = W.state || {}; return W.state.country = W.state.country || START_COUNTRY(); }
const low = t => t.charAt(0).toLowerCase() + t.slice(1);
const MOOD = { for: 'за вас', wait: 'выжидают', against: 'против вас' };

/* ответ ведущего: "country": {laws, forces} */
function applyCountry(c, at) {
  if (!c || typeof c !== 'object') return;
  const C = countryNow(), txt = (x, n) => String(x == null ? '' : x).trim().slice(0, n);
  applyLaws(c, at);
  if (Array.isArray(c.forces) && c.forces.length > 1) {
    const F = c.forces.filter(x => x && x.name && +x.share > 0).slice(0, 8).map((x, i) => ({ id: txt(x.id || 'f' + i, 20), name: txt(x.name, 34), share: +x.share, mood: MOOD[x.mood] ? x.mood : 'wait', note: txt(x.note, 140) })), sum = F.reduce((a, x) => a + x.share, 0);
    if (F.length > 1) { F.forEach(x => { x.share = Math.max(1, Math.round(x.share / sum * 100)); }); C.forces = F; }
  }
}
/* закон вступает в силу, когда приказ исполнен, даже если ведущий не повторил это отдельным полем */
function countryFromOrders(pending, status, at) { lawsFromOrders(pending, status, at); }

/* ---------- меню ---------- */
let forceOpen = '';
function countryHead(v, t, ic) { const s = el('section', 'cs'), h = el('h6', 'csh'); h.innerHTML = Ic(ic); h.append(el('span', '', t)); s.append(h); v.append(s); return s; }
function renderCountry(v) {
  const C = countryNow(), out = rulerOut();
  /* Сарр: одна кнопка, она открывает кабинет (personal.js) */
  v.append(cabButton());
  if (out) { const r = rulerNow(); [['Теперь правит', r.by], ['Вы сейчас', [r.place, r.condition].filter(Boolean).join(', ')]].forEach(([a, t]) => { if (t) v.append(relLine(a + ': ' + t, '')); }); }
  if (out) { const r = rulerNow(); if (r.how) { const s = countryHead(v, 'Как вас свергли', 'war'); s.append(el('p', 'ctext', r.how)); } }
  if (!out && innerWidth <= 700) { const g = el('div', 'stk-m'); STOCKS.forEach(x => g.append(stockBtn(x))); v.append(g); }
  forcesBox(v, C);
}
/* кто за Сарра, кто выжидает и кто против: одна полоса и люди под ней. Щелчок по людям — что с ними можно сделать */
const SIDES = [['for', 'За вас', '#5f8f6a'], ['wait', 'Выжидают', '#a88a62'], ['against', 'Против вас', '#b5654a']];
const FORCE_PIC = { army: '149', street: 'v5163', faith: 'v5173', clerks: 'e20_018', dia: '160' };
function forcesBox(v, C) {
  const sum = C.forces.reduce((n, x) => n + x.share, 0) || 1, pct = x => Math.round(x / sum * 100), s = countryHead(v, 'Кто за вас, а кто против', 'group');
  const by = SIDES.map(([m, t, col]) => { const L = C.forces.filter(x => x.mood === m).sort((a, b) => b.share - a.share); return { m, t, col, L, n: L.reduce((a, x) => a + x.share, 0) }; }).filter(x => x.L.length);
  s.append(el('p', 'fnote', 'Здесь те, от кого зависит власть. Процент показывает, насколько они сильны.'));
  const bar = el('div', 'fside'); by.forEach(x => { const d = el('span', 'm-' + x.m); d.style.flexGrow = x.n; d.style.background = x.col; bar.append(d); }); s.append(bar);
  by.forEach(x => {
    const h = el('div', 'fsh m-' + x.m); h.append(el('b', '', x.t), el('span', '', pct(x.n) + '%')); s.append(h);
    x.L.forEach(f => {
      const on = forceOpen === f.id, w = el('div', 'fgr' + (on ? ' on' : '')), b = el('button', 'fgb'); b.type = 'button'; b.setAttribute('aria-expanded', on);
      const t = el('span', 'fgt'); t.append(el('b', '', f.name), el('em', '', f.note)); b.append(picEl(FORCE_PIC[f.id] || pictureFor({ title: f.name, text: f.note })), t, el('i', '', pct(f.share) + '%')); w.append(b);
      if (!rulerOut()) {
        b.onclick = () => { forceOpen = on ? '' : f.id; renderLand(); };
        if (on) { const r = el('div', 'fga'); [['Встретиться', 'Назначить мою встречу. С кем: ' + low(f.name) + '. О чём говорить: '], ['Пообещать', 'Передать моё обещание. Кому: ' + low(f.name) + '. Что обещаю: '], ['Надавить', 'Надавить на тех, кто мешает. Кто: ' + low(f.name) + '. Как: ']].forEach(([n, o]) => { const a = el('button', 'act', n); a.type = 'button'; a.onclick = () => writeOrder(o); r.append(a); });
          /* те же люди в кабинете: кто из них рядом с Сарром и какое тайное дело их касается */
          const camp = { army: 'army', street: 'street', clerks: 'old' }[f.id], L = camp ? SEATS.map(q => seatMan(q.id)).filter(q => q && campOf(q.id) === camp) : [], op = { army: 'loyal', street: 'strike', faith: 'faith', clerks: 'dirt', dia: 'turn' }[f.id];
          if (op) { const a = el('button', 'act', 'Тайное дело'); a.type = 'button'; a.onclick = () => goCab('purse', () => { cashTab = 'ops'; opTab = opOf(op).g; opNow = { id: op, size: 0, who: '', via: '' }; }); r.append(a); }
          if (L.length) { const m = el('div', 'fgc'); m.append(el('span', '', 'В вашем круге')); L.forEach(q => { const b = el('button', ''); b.type = 'button'; b.append(framed(q.id, npcOf(q.id).name, 'sm'), el('b', '', npcOf(q.id).name)); b.onclick = () => goCab('circle', () => { seatOpen = seatsOf(q.id)[0].id; }); m.append(b); }); w.append(m); } w.append(r); }
      } else b.disabled = true;
      s.append(w);
    });
  });
}
function countryRedraw() { save(); renderLand(); renderStaff(true); }
/* совещание со всеми, кто сейчас занимает посты министров, и с руководителем секретариата */
function callCabinet() {
  const ids = [...new Set(['sec', 'fin', 'int', 'def', 'for', 'trn', 'agr', 'edu', 'jus', 'inf'].map(postHolder).filter(Boolean))];
  const old = (S.ui.groups || []).find(g => g.name === 'Правительство'); if (old) S.ui.groups = S.ui.groups.filter(g => g !== old || chatMsgs(old.id).length);
  const G = old && chatMsgs(old.id).length && old.members.join() === ids.slice(0, 8).join() ? old : makeGroup('Правительство', ids); if (G) { openLand(false); talkTo(G.id); }
}

/* ---------- запасы: еда, горючее, патроны ----------
   Отдельные показатели сверху, считаются в днях: на сколько хватит страны, если ничего не менять. Тратит их время и война (drift),
   пополняют решения игрока и события ведущего (поле stock). Мало — страдают другие показатели (low, out), разница начисляется сразу (on).
   Лежит в player_known.stock { v: {food, fuel, ammo}, log: [{at, id, d, why}], on } */
const STOCKS = [
  { id: 'food', l: 'Еда', ic: 'harvest', pic: '190', max: 60, war: -.12, peace: .08, cap: ['fra', .06], low: 12, out: 4, lowB: { support: -5 }, outB: { support: -13, stability: -7 }, end: 'На рынках начнутся драки. Солдаты станут искать еду в деревнях.', warT: 'Дороги перерезаны войной', capT: 'Корабли из Франции',
    o: [['Купить за границей', 'Срочно купить еду за границей на деньги казны', 14, { treasury: -3 }], ['Открыть склады торговцев', 'Забрать у торговцев спрятанную еду и раздать её на рынках', 7, { support: 2, stability: -4 }, null, 'На рынках снова появится еда. Торговцы закроют лавки, и чиновники завалят вас жалобами.'], ['Урезать пайки', 'Урезать пайки чиновникам и солдатам', 5, { support: -2, army: -2 }, null, 'Семьи чиновников и солдаты в казармах станут есть меньше и будут роптать.']] },
  { id: 'fuel', l: 'Горючее', ic: 'fuel', pic: 'v3017', max: 45, war: -.2, peace: .06, cap: ['sun', .08], low: 8, out: 3, lowB: { army: -4, treasury: -2 }, outB: { army: -10, treasury: -5 }, end: 'Грузовики встанут. Армия не сможет наступать, а порт будет работать вполсилы.', warT: 'Колонны возят солдат на фронт', capT: 'Бочки от Москвы',
    o: [['Купить в порту', 'Купить горючее у торговцев в порту Дакара', 10, { treasury: -3 }], ['Попросить у Москвы', 'Попросить у Москвы танкер с горючим', 12, {}, ['sun', 5]], ['Оставить только армии', 'Отдать всё горючее армии, остальным машинам стоять', 6, { treasury: -2, support: -2 }, null, 'Порт заработает меньше, и казна это почувствует. Людям придётся ходить пешком.']] },
  { id: 'ammo', l: 'Патроны', ic: 'ammo', pic: 'c_weap', max: 60, war: -.22, peace: .1, cap: ['sun', .08], low: 10, out: 3, lowB: { army: -6 }, outB: { army: -15 }, end: 'Наступать станет нечем. Гарнизоны начнут сдавать города без боя.', warT: 'Бои на фронте', capT: 'Ящики от Москвы',
    o: [['Купить партию', 'Купить партию патронов за границей', 12, { treasury: -4 }], ['Попросить у Парижа', 'Попросить патроны со складов французской базы', 9, {}, ['fra', 6]], ['Беречь каждый патрон', 'Приказать частям беречь патроны и не начинать боёв', 6, { army: -3 }, null, 'Фронт замрёт. Солдаты решат, что их оставили без защиты.']] }
];
const stockOf = id => STOCKS.find(x => x.id === id);
const stockSum = K => { const o = {}; STOCKS.forEach(x => { const n = K.v[x.id], b = n <= x.out ? x.outB : n <= x.low ? x.lowB : null; if (b) Object.keys(b).forEach(k => { o[k] = (o[k] || 0) + b[k]; }); }); return o; };
function stockNow() { const P = S.player_known; if (!P.stock) { P.stock = { v: { food: 24, fuel: 13, ammo: 19 }, log: [], on: {} }; P.stock.on = stockSum(P.stock); } return P.stock; }
const daysWord = n => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? 'день' : a > 1 && a < 5 && (b < 10 || b > 20) ? 'дня' : 'дней'; };
const atWar = () => { const E = S.world_truth.enemy; return !!E && !E.defeated && typeof ourWars === 'function' && ourWars().length > 0; };
/* сколько прибавляется за день само собой */
function stockDrift(x) { const T = triNow(), z = capZone(T.at[x.cap[0]]), help = z === 'near' || z === 'mid' ? x.cap[1] : 0, base = atWar() ? x.war : x.peace; return { base, help, all: base + help }; }
function stockMove(id, d, why, at) { const K = stockNow(), x = stockOf(id); if (!x || !d) return; const was = K.v[id]; K.v[id] = clamp(was + d, 0, x.max * 2); if (why) K.log = K.log.concat([{ at, id, d: Math.round((K.v[id] - was) * 10) / 10, why }]).slice(-30); }
function applyStocks(L, pending, status, from, at) {
  const K = stockNow(), days = Math.max(0, goalDays(from, at)), was = Object.assign({}, K.v); STOCKS.forEach(x => stockMove(x.id, stockDrift(x).all * days, '', at));
  (pending || []).forEach((o, i) => { if (!o.stk) return; const s = String((status[i] || {}).status || ''), x = stockOf(o.stk), k = x && x.o.find(a => a[0] === o.opt); if (!k || /провал|не (вы|ис)полн|отказ|сорв/.test(s)) return; stockMove(x.id, k[2], k[0], at); if (k[4]) triShift(k[4][0], k[4][1], k[0], at); });
  (Array.isArray(L) ? L : []).slice(0, 6).forEach(q => { const x = q && stockOf(q.id), why = cut(q && q.why, 90); if (x && +q.d && why) stockMove(x.id, clamp(+q.d, -15, 20), why, at); });
  const now = stockSum(K), d = {}; Object.keys(Object.assign({}, now, K.on)).forEach(k => { const n = (now[k] || 0) - (K.on[k] || 0); if (n) d[k] = n; }); if (!rulerOut()) { goalBonus(d); K.on = now; }
  STOCKS.forEach(x => { const lv = n => n <= x.out ? 2 : n <= x.low ? 1 : 0; if (lv(K.v[x.id]) <= lv(was[x.id]) || rulerOut()) return; const n = Math.floor(K.v[x.id]); queueEvent({ t: at, pic: x.pic, title: x.l + (n < 1 ? ': запас кончился' : ': хватит на ' + n + ' ' + daysWord(n)), text: x.end + ' Интендант просит решить сегодня.', options: x.o.map(o => ({ label: o[0], act: 'stock', id: x.id, x: o[5] || o[1] + '.', fx: o[3], tags: [[x.l + ' +' + o[2] + ' ' + daysWord(o[2]), 1]].concat(o[4] ? [['Сдвинет вас ' + capOf(o[4][0]).to, 0]] : []) })) }); });
}
/* решение о запасе: приказ с пометкой. Второе нажатие отменяет */
function stockDecide(id, name) { const x = stockOf(id), o = x && x.o.find(a => a[0] === name); if (!o) return; const w = S.pending.find(p => p.stk === id); S.pending = S.pending.filter(p => p.stk !== id); if (!(w && w.opt === name) && addOrder(x.l + '. ' + o[1] + '.')) Object.assign(S.pending[S.pending.length - 1], { stk: id, opt: name }, Object.keys(o[3]).length ? { fx: o[3] } : {}); renderPending(); save(); }
const stockCtx = () => { const K = stockNow(); return { дней: Object.fromEntries(STOCKS.map(x => [x.id, Math.round(K.v[x.id])])), мало_если_меньше: Object.fromEntries(STOCKS.map(x => [x.id, x.low])), последнее: K.log.slice(-6).map(l => l.id + ' ' + l.d + ': ' + l.why) }; };
let stockOpen = '';
function stockBtn(x) { const n = Math.floor(stockNow().v[x.id]), b = el('button', 'stk' + (n <= x.out ? ' out' : n <= x.low ? ' low' : '') + (stockOpen === x.id ? ' on' : '')); b.type = 'button'; b.dataset.s = x.id; const i = el('span', 'mi'), t = el('span', 'stt'); i.innerHTML = Ic(x.ic); t.append(el('small', '', x.l), el('b', '', n + ' ' + daysWord(n))); b.append(i, t); b.setAttribute('aria-expanded', stockOpen === x.id); b.onclick = e => { e.stopPropagation(); stockOpen = stockOpen === x.id ? '' : x.id; renderStocks(); }; return b; }
function renderStocks() {
  const h = $('#stocks'); if (!h) return; h.textContent = ''; if (rulerOut()) stockOpen = ''; else STOCKS.forEach(x => h.append(stockBtn(x))); const old = $('#stockbox'); if (old) old.remove(); const x = stockOf(stockOpen); if (!x) return;
  const K = stockNow(), n = Math.floor(K.v[x.id]), D = stockDrift(x), p = el('section'); p.id = 'stockbox'; p.append(picEl(x.pic)); const b = el('div', 'sk-in'); p.append(b);
  const hd = el('div', 'sk-h'), br = el('i', 'sk-br' + (n <= x.out ? ' out' : n <= x.low ? ' low' : '')), bi = el('i'); hd.append(el('h3', '', x.l), el('b', '', 'на ' + n + ' ' + daysWord(n))); bi.style.width = clamp(n / x.max * 100, 1, 100) + '%'; br.append(bi); b.append(hd, br);
  const row = (t, d, u) => { const r = el('div', 'sk-r'); r.append(el('span', '', t), el('b', d < 0 ? 'dn' : 'up', (d < 0 ? '−' : '+') + String(Math.round(Math.abs(d) * 10) / 10).replace('.', ',') + (u || ''))); b.append(r); };
  row(atWar() ? x.warT : 'Подвоз идёт спокойно', D.base * 7, ' за неделю'); if (D.help) row(x.capT, D.help * 7, ' за неделю'); K.log.filter(l => l.id === x.id).slice(-3).reverse().forEach(l => row(l.why, l.d));
  b.append(el('h4', '', 'Если закончится'), el('p', '', x.end), effRow(x.outB)); if (!rulerOut()) { b.append(el('h4', '', 'Как пополнить')); const w = S.pending.find(q => q.stk === x.id), g = el('div', 'sk-o'); x.o.forEach(o => { const on = w && w.opt === o[0], c = el('button', on ? 'on' : ''); c.type = 'button'; c.disabled = busy || S.pending.length >= 12 && !w; const f = effRow(o[3]); f.prepend(el('span', 'up', '+' + o[2] + ' ' + daysWord(o[2]))); if (o[4]) f.append(el('span', '', 'Сдвинет вас ' + capOf(o[4][0]).to)); c.append(el('b', '', o[0])); if (o[5]) c.append(el('span', 'sk-x', o[5])); c.append(f); if (on) c.append(el('em', '', 'Уйдёт со следующим ходом')); c.onclick = e => { e.stopPropagation(); stockDecide(x.id, o[0]); renderStocks(); }; g.append(c); }); b.append(g); if (w && !w.opt) b.append(el('p', 'sk-x', 'Вы приказали: ' + w.text)); b.append(ownBox('Или решите по-своему…', 'Приказать', t => { S.pending = S.pending.filter(p => p.stk !== x.id); if (addOrder(x.l + '. ' + t)) S.pending[S.pending.length - 1].stk = x.id; renderPending(); save(); renderStocks(); }, S.pending.length >= 12 && !w)); }
  document.body.append(p); const a = h.querySelector('[data-s="' + x.id + '"]').getBoundingClientRect(); if (a.width) { p.style.left = Math.max(8, Math.min(innerWidth - p.offsetWidth - 8, a.left - 10)) + 'px'; p.style.top = $('#top') ? $('#top').getBoundingClientRect().bottom + 4 + 'px' : a.bottom + 10 + 'px'; }
}
document.addEventListener('pointerdown', e => { if (stockOpen && !e.target.closest('#stockbox,#stocks')) { stockOpen = ''; renderStocks(); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && stockOpen) { stockOpen = ''; renderStocks(); } });

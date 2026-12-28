'use strict';
/* ============================================================
   personal.js — «Кабинет» Сарра: личное пространство игрока. Вкладки:
   цели (goals.js), ближний круг и характер (circle.js), деньги (money.js) и образ.
   ============================================================ */
const mBtn = (cls, t, fn) => { const b = el('button', cls, t); b.type = 'button'; b.onclick = fn; return b; };
function meHead(v, t, sub) { const s = el('section', 'me-s'), h = el('h3', 'me-h', t); s.append(h); if (sub) s.append(el('p', 'me-sub', sub)); v.append(s); return s; }
function bonusRow(k, t) { const d = el('div', 'me-bn'); d.append(el('span', '', k), el('b', '', t)); return d; }
function goalBar(p) { const d = el('div', 'me-bar'), i = el('i'); i.style.width = clamp(p || 0, 0, 100) + '%'; d.append(i); d.setAttribute('role', 'progressbar'); d.setAttribute('aria-valuenow', p || 0); const w = el('div', 'me-pr'); w.append(d, el('b', '', (p || 0) + '%')); return w; }
const rerender = () => { renderLand(); if (typeof renderTop === 'function') renderTop(); save(); };
/* ---------- «Кабинет» ---------- */
let cabTab = 'goals';
const CAB_TABS = [['goals', 'Цели', 'star'], ['circle', 'Круг', 'group'], ['char', 'Характер', 'law'], ['purse', 'Деньги', 'treasury'], ['self', 'Образ', 'seat']];
/* шаг назад внутри кабинета: подпись кнопки или пусто, если показана сама вкладка */
const cabInside = () => goalView ? goalSec ? secName(goalSec) : 'Главная цель' : seatOpen ? 'Весь круг' : cashOpen ? CASH_TABS.find(t => t[0] === cashTab)[1] : '';
const cabReset = () => { goalView = goalSec = seatOpen = axisOpen = cashTab = cashOpen = ''; playReset(); };
function renderCab(v) {
  const T = CAB_TABS.filter(t => t[0] === 'goals' || !rulerOut());
  if (!T.some(t => t[0] === cabTab)) { cabTab = T[0][0]; goalView = ''; }
  const nav = el('nav', 'ptabs'); if (T.length > 1) v.append(nav);
  T.forEach(([k, l, ic]) => { const b = el('button', k === cabTab ? 'on' : ''); b.type = 'button'; b.innerHTML = Ic(ic); b.append(el('span', '', l)); b.onclick = () => { cabTab = k; cabReset(); renderLand(); }; nav.append(b); });
  ({ goals: viewGoals, circle: viewCircle, char: viewChar, purse: viewPurse, self: viewSelf })[cabTab](v);
}
/* плитка со снимком: название, строка под ним и отметка выбора */
function meCard(pic, title, sub, cls, fn) {
  const b = el('button', 'me-card ' + (cls || '')); b.type = 'button'; b.onclick = fn; const t = el('div', 'me-ct'); t.append(el('b', '', title)); if (sub) t.append(el('span', 'me-cs', sub)); b.append(picEl(pic), t); return b;
}

/* образ: каким Сарр хочет быть на виду. У каждого варианта есть плюс и минус; сменил — прежние прибавки уходят.
   Новый образ через SELF_OLD дней приедается: плюс вдвое меньше, минус прежний. Менять одно и то же можно раз в SELF_WAIT дней.
   Новые варианты (more) и слова людей (said) приносит ведущий по событиям партии. Лежит в player_known: self, self_more, self_said */
const SELF_OLD = 60, SELF_WAIT = 30;
const SELF = [
  { id: 'title', t: 'Титул', o: [['Президент республики', '143', { stability: 3, army: -2 }], ['Председатель Революционного совета', 'v5163', { support: 4, stability: -3 }], ['Генерал', '157', { army: 4, support: -3 }], ['Брат Сарр', 'v5173', { support: 3, stability: -2 }], ['Отец нации', '147', { stability: 4, army: -3 }]] },
  { id: 'dress', t: 'Одежда', o: [['Военная форма', '154', { army: 3, support: -2 }], ['Европейский костюм', 'e21_003', { stability: 3, support: -2 }], ['Бубу, как у отцов', 'v5130', { support: 3, army: -2 }], ['Простая рубашка', 'c_radio', { support: 3, stability: -2 }]] },
  { id: 'home', t: 'Дом', o: [['Дворец', '143', { stability: 4, support: -3 }], ['Казарма', '149', { army: 3, support: -2 }], ['Обычный дом в Медине', 'e20_017', { support: 4, stability: -3 }], ['Берег, у рыбаков', 'e19b_010', { support: 3, army: -2 }], ['Вагон, всегда в дороге', 'vd31', { support: 4, treasury: -2 }]] },
  { id: 'ride', t: 'Поездки', o: [['С мотоциклистами', '158', { stability: 3, support: -2 }], ['В армейском джипе', '162', { army: 3, support: -2 }], ['Верхом, с гвардией', '156', { army: 3, treasury: -2 }], ['Пешком', '141', { support: 4, stability: -3 }], ['В открытой машине', 'v3003', { support: 3, stability: -2 }]] },
  { id: 'talk', t: 'Разговор со страной', o: [['По радио каждую неделю', 'unesco2', { support: 3, army: -2 }], ['Речи на площади', '145', { support: 4, stability: -3 }], ['Беседы в деревнях', 'v2032', { support: 3, treasury: -2 }], ['Указы без речей', 'e20_018', { stability: 3, support: -2 }]] },
  { id: 'lang', t: 'Язык', o: [['Французский', 'v5177', { stability: 3, support: -2 }], ['Волоф', 'v5201', { support: 4, stability: -3 }], ['Оба сразу', 'unesco1', { support: 2, treasury: -2 }], ['Язык той области, где вы сейчас', 'c_1_14', { support: 3, army: -2 }]] },
  { id: 'pay', t: 'Ваше жалованье', o: [['Как у прежнего президента', 'e20_025', { stability: 3, treasury: -2 }], ['Как у простого офицера', '154', { army: 3, stability: -2 }], ['Отдавать больницам', 'c_hosp', { support: 3, treasury: -2 }], ['Никакого', '179', { support: 4, stability: -3 }]] },
  { id: 'face', t: 'Портреты', o: [['На каждой улице', '140', { stability: 4, support: -3 }], ['Только в министерствах', 'e20_025', { stability: 2, support: -1 }], ['На деньгах и марках', 'v5021', { stability: 3, treasury: -2 }], ['Никаких портретов', '133', { support: 3, stability: -2 }]] }
];
const selfNow = () => { const K = S.player_known; return K.self = K.self || {}; };
const selfMore = q => (S.player_known.self_more || []).filter(x => x.q === q);
const selfOpts = q => q.o.map(o => ({ t: o[0], pic: o[1], b: o[2] })).concat(selfMore(q.id));
/* с какого дня можно снова сменить; пусто — можно сейчас */
function selfWait(was) { if (!was || was.turn === S.turn || goalDays(was.at, S.clock) >= SELF_WAIT) return ''; return new Date(Date.parse(was.at) + SELF_WAIT * 864e5).toISOString(); }
function selfSwap(was, b) { const d = Object.assign({}, b); Object.keys(was || {}).forEach(k => { d[k] = (d[k] || 0) - was[k]; }); goalBonus(d); }
function chooseSelf(q, o) {
  const N = selfNow(), was = N[q.id], same = was && was.v === o.t; if (busy || rulerOut() || selfWait(was)) return;
  /* выбрали в этот же ход и нажали ещё раз — выбор снят, до него было то, что в prev */
  if (same) { if (was.turn !== S.turn) return; selfSwap(was.b, was.prev ? was.prev.b : {}); if (was.prev) N[q.id] = was.prev; else delete N[q.id]; return; }
  selfSwap(was && was.b, o.b); N[q.id] = { v: o.t, at: S.clock, turn: S.turn, b: clone(o.b), prev: was && was.turn === S.turn ? was.prev : was ? Object.assign({}, was, { prev: undefined }) : undefined };
}
/* ход: образ приедается, люди говорят, события открывают новое */
function applySelf(u, at) {
  const N = selfNow(), K = S.player_known; u = u && typeof u === 'object' ? u : {};
  Object.keys(N).forEach(k => { const x = N[k]; delete x.prev; if (x.old || !x.b || goalDays(x.at, at) < SELF_OLD) return; const b = {}; Object.keys(x.b).forEach(m => { b[m] = x.b[m] > 0 ? Math.floor(x.b[m] / 2) : x.b[m]; }); selfSwap(x.b, b); x.b = b; x.old = true; });
  (Array.isArray(u.said) ? u.said : []).slice(0, 2).forEach(x => { if (x && SELF.some(q => q.id === x.q) && x.text) (K.self_said = K.self_said || {})[x.q] = { who: cut(x.who, 60), text: cut(x.text, 200), at }; });
  (Array.isArray(u.new) ? u.new : []).slice(0, 1).forEach(x => {
    const q = x && SELF.find(q => q.id === x.q), t = cut(x && x.t, 50); if (!q || !t || selfOpts(q).some(o => o.t.toLowerCase() === t.toLowerCase())) return;
    const pid = pictureId(x.pic), b = Object.assign(fitBonus(x.plus, 4, 'support'), {}); let m = fitBonus(x.minus, 3, 'stability'); Object.keys(m).forEach(k => { if (!b[k]) b[k] = -m[k]; });
    if (!Object.values(b).some(v => v < 0)) b[b.stability ? 'support' : 'stability'] = -3;
    K.self_more = (K.self_more || []).concat([{ q: q.id, t, b, at, why: cut(x.why, 140), pic: wantPic(x.find, PHOTOS[pid] ? pid : goalPhoto({ title: t, text: cut(x.why, 140), at }, [])) }]).slice(-16);
    queueEvent({ t: at, pic: K.self_more[K.self_more.length - 1].pic, title: q.t + ': ' + t, text: cut(x.why, 140) || 'Теперь это можно выбрать.', options: [{ label: 'К образу', act: 'self' }, { label: 'Продолжить', act: 'look' }] });
  });
}
/* плюс и минус рядом, цветом */
function effRow(b) {
  const d = el('span', 'me-eff'); Object.keys(b).filter(k => b[k]).forEach(k => d.append(el('span', b[k] > 0 ? 'up' : 'dn', GOAL_METRIC[k] + ' ' + (b[k] > 0 ? '+' : '−') + String(Math.abs(b[k])).replace('.', ',') + (k === 'treasury' ? ' млн' : '')))); return d;
}
let selfTab = 'title';
function viewSelf(v) {
  const N = selfNow(), q = SELF.find(x => x.id === selfTab) || SELF[0], w = el('div', 'g-wrap s-wrap'), nav = el('nav', 'g-nav'), box = el('div', 'g-box'), now = N[q.id], wait = selfWait(now), said = (S.player_known.self_said || {})[q.id]; w.append(nav, box); v.append(w);
  SELF.forEach(x => { const c = N[x.id], b = el('button', x === q ? 'on' : ''), t = el('span', '', x.t); b.type = 'button'; t.append(el('small', '', c ? c.v : 'Не выбрано')); b.append(t); b.onclick = () => { selfTab = x.id; renderLand(); }; nav.append(b); });
  const h = el('header', 'g-sh'); h.append(el('h3', 'me-h', q.t)); if (wait) h.append(el('span', '', 'Сменить можно с ' + fmtDate(wait))); else if (now && now.old) h.append(el('span', '', 'К этому привыкли: плюс вдвое меньше')); box.append(h);
  if (said) { const p = el('blockquote', 's-said'); p.append(el('p', '', '«' + said.text.replace(/^[«"]|[»"]$/g, '') + '»'), el('small', '', [said.who, fmtDate(said.at)].filter(Boolean).join(', '))); box.append(p); }
  const g = el('div', 's-grid'); box.append(g);
  selfOpts(q).forEach(o => { const on = now && now.v === o.t, b = meCard(o.pic, o.t, o.why || '', (on ? 'on' : '') + (wait && !on ? ' off' : ''), () => { chooseSelf(q, o); rerender(); if (staffView === 'people') renderStaff(true); }); b.lastChild.append(effRow(on && now.b ? now.b : o.b)); b.disabled = !!wait || busy; b.setAttribute('aria-pressed', !!on); g.append(b); });
}
/* ведущему: как Сарр ведёт себя на виду */
function selfCtx() {
  const N = selfNow(), o = {}; SELF.forEach(q => { if (N[q.id]) o[q.id + ' ' + q.t] = N[q.id].v + ' (с ' + String(N[q.id].at).slice(0, 10) + (N[q.id].old ? ', привыкли' : '') + ')'; });
  const m = (S.player_known.self_more || []).map(x => x.q + ': ' + x.t); if (m.length) o.уже_предложено = m;
  return Object.keys(o).length ? o : null;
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

'use strict';
/* ============================================================
   personal.js — «Кабинет» Сарра: личное пространство игрока. Вкладки:
   цели (goals.js), ближний круг, характер, деньги (circle.js) и образ.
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
const cabInside = () => goalView ? goalSec ? secName(goalSec) : 'Главная цель' : seatOpen ? 'Весь круг' : '';
const cabReset = () => { goalView = goalSec = seatOpen = axisOpen = ''; };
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

/* образ: каким Сарр хочет быть на виду. У каждого варианта есть плюс и минус; сменил вариант — прежние прибавки уходят */
const SELF = [
  { id: 'title', t: 'Как вас называть', o: [['Президент республики', '143', { stability: 3, army: -2 }], ['Председатель Революционного совета', 'v5163', { support: 4, stability: -3 }], ['Генерал', '157', { army: 4, support: -3 }], ['Брат Сарр', 'v5173', { support: 3, stability: -2 }]] },
  { id: 'home', t: 'Где жить', o: [['Во дворце', '156', { stability: 4, support: -3 }], ['В казарме', '149', { army: 3, support: -2 }], ['В обычном доме в Медине', 'e20_017', { support: 4, stability: -3 }], ['На берегу, у рыбаков', 'e19b_010', { support: 3, army: -2 }]] },
  { id: 'ride', t: 'Как ездить по городу', o: [['С мотоциклистами', '158', { stability: 3, support: -2 }], ['В армейском джипе', '162', { army: 3, support: -2 }], ['Верхом', '156', { army: 2, treasury: -1 }], ['Пешком', '141', { support: 4, stability: -3 }]] },
  { id: 'pay', t: 'Сколько платить себе', o: [['Как прежний президент', 'e20_018', { stability: 3, treasury: -1 }], ['Как простой офицер', '154', { army: 2, stability: -1 }], ['Отдавать больницам', 'c_hosp', { support: 3, treasury: -1 }]] },
  { id: 'face', t: 'Ваши портреты', o: [['На каждой улице', '140', { stability: 3, support: -2 }], ['Только в министерствах', 'e20_025', { stability: 2, support: -1 }], ['Никаких портретов', '133', { support: 2, stability: -1 }]] }
];
const selfNow = () => { const K = S.player_known; return K.self = K.self || {}; };
function chooseSelf(q, o) {
  const N = selfNow(), was = N[q.id]; if (busy || rulerOut() || was && was.v === o[0]) return;
  const d = Object.assign({}, o[2]); Object.keys(was && was.b || {}).forEach(k => { d[k] = (d[k] || 0) - was.b[k]; });
  goalBonus(d); N[q.id] = { v: o[0], at: S.clock, b: clone(o[2]) };
}
/* плюс и минус рядом, цветом */
function effRow(b) {
  const d = el('span', 'me-eff'); Object.keys(b).forEach(k => d.append(el('span', b[k] > 0 ? 'up' : 'dn', GOAL_METRIC[k] + ' ' + (b[k] > 0 ? '+' : '−') + String(Math.abs(b[k])).replace('.', ',') + (k === 'treasury' ? ' млн' : '')))); return d;
}
function viewSelf(v) {
  const N = selfNow();
  SELF.forEach(q => { const s = meHead(v, q.t), g = el('div', 'me-grid'); q.o.forEach(o => { const on = N[q.id] && N[q.id].v === o[0];
    const b = meCard(o[1], o[0], '', on ? 'on' : '', () => { chooseSelf(q, o); rerender(); if (staffView === 'people') renderStaff(true); }); b.lastChild.append(effRow(o[2])); b.setAttribute('aria-pressed', !!on); g.append(b); }); s.append(g); });
}
/* ведущему: как Сарр ведёт себя на виду */
function selfCtx() {
  const N = selfNow(), o = {}; SELF.forEach(q => { if (N[q.id]) o[q.t] = N[q.id].v + ' (решил ' + String(N[q.id].at).slice(0, 10) + ')'; });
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

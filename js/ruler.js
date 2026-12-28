'use strict';
/* ============================================================
   ruler.js — положение самого Сарра: у власти, свергнут или погиб.
   Меняет его только ведущий полем "ruler" в ответе на ход; код меняет
   смысл показателей, курсы, виды приказов и показывает событие.
   Показатели прежнего правительства при свержении уходят новой власти
   (world_truth.gov_metrics): по ним дальше считаются война и хозяйство.
   ============================================================ */
const rulerNow = () => (S.player_known && S.player_known.ruler) || { status: 'power' };
const rulerOut = () => rulerNow().status === 'ousted';
const rulerDead = () => rulerNow().status === 'dead';

const RULER_METRICS = {
  power: {},
  ousted: {
    treasury: ['Ваши деньги', 'Деньги, которые остались у вас и ваших сторонников, млн франков КФА. Казна государства теперь не ваша.'],
    support: ['Ждут вас', 'Сколько людей хотят, чтобы вы вернулись.'],
    stability: ['Новая власть', 'Насколько крепко держится тот, кто вас сверг. Чем меньше, тем легче вернуться.'],
    army: ['Верны вам', 'Какая часть армии готова пойти за вами.']
  }
};
const RULER_COURSES = [
  { id: 'ex_safe', title: 'Безопасность', status: 'не решено', note: 'Вас могут искать. Нужно место, где вас не выдадут.', order: 'Найти мне надёжное укрытие и проверить тех, кто знает, где я.' },
  { id: 'ex_army', title: 'Верные офицеры', status: 'неизвестно', note: 'Часть армии может остаться за вами. Кто именно, надо выяснить.', order: 'Тайно узнать, какие командиры готовы меня поддержать.' },
  { id: 'ex_net', title: 'Помощь L\'Unité', status: 'не решено', note: 'Сеть может спрятать, дать людей и деньги. Она попросит что-то взамен.', order: 'Передать людям сети: мне нужны укрытие, люди и деньги. Что они хотят взамен?' },
  { id: 'ex_people', title: 'Народ', status: 'не решено', note: 'Вас помнят на улицах. Обращение поднимет людей, но покажет, что вы живы и действуете.', order: 'Подготовить моё обращение к народу и способ его распространить.' },
  { id: 'ex_abroad', title: 'Поддержка из-за границы', status: 'не решено', note: 'Соседи и державы могут помочь или договориться с новой властью.', order: 'Узнать, какая страна готова принять меня или помочь мне вернуться.' }
];

/* u: {status, by, how, place, condition}; before — показатели до ответа ведущего; r — весь ответ; возвращает true, если положение сменилось */
function applyRuler(u, at, before, r) {
  if (!u || typeof u !== 'object') return false;
  const K = S.player_known, W = S.world_truth, was = rulerNow(), s = (v, n) => v == null ? '' : String(v).slice(0, n);
  const st = ['power', 'ousted', 'dead'].includes(u.status) ? u.status : was.status;
  if (was.status === 'dead') return false;
  const now = Object.assign({}, st === was.status ? was : {}, { status: st });
  [['by', 120], ['how', 300], ['place', 120], ['condition', 80]].forEach(([k, n]) => { if (u[k]) now[k] = s(u[k], n); });
  if (st === was.status) { if (st === 'ousted') K.ruler = now; return false; }
  now.since = at; K.ruler = now;
  S.hidden_log.push({ t: at, what: 'Положение Сарра: ' + ({ power: 'снова у власти', ousted: 'свергнут', dead: 'погиб' })[st] + (now.by && st !== 'power' ? '; ' + now.by : '') });
  if (st === 'dead') return true;
  S.ui.prevKnown = null;
  if (st === 'ousted') {
    const B = (before && before.truth) || clone(W.metrics);
    W.gov_metrics = Object.assign({}, B);
    /* ведущий обычно даёт новые числа сам; если нет — берём осторожную оценку */
    const def = { treasury: Math.min(2, B.treasury), support: B.support, stability: 40, army: Math.round(B.army * 0.35) };
    if (!(r && r.truth_metrics)) W.metrics = Object.assign({}, def);
    if (!(r && r.known_metrics)) K.metrics = Object.assign({}, W.metrics);
    if (!(r && r.known_metric_notes)) K.metric_notes = { treasury: 'Что успели вывезти.', support: 'По слухам.', stability: 'Точно никто не знает.', army: 'Пока только догадки.' };
    K.courses_power = K.courses; K.courses = clone(RULER_COURSES);
  } else {
    if (!(r && r.truth_metrics) && W.gov_metrics) W.metrics = Object.assign({}, W.gov_metrics);
    if (!(r && r.known_metrics)) K.metrics = Object.assign({}, W.metrics);
    if (!(r && r.known_metric_notes)) K.metric_notes = {};
    delete W.gov_metrics;
    if (K.courses_power) { K.courses = K.courses_power; delete K.courses_power; }
  }
  return true;
}

/* война и хозяйство страны считаются по показателям того, кто правит */
function withGovMetrics(fn) {
  const W = S.world_truth, K = S.player_known;
  if (!rulerOut() || !W.gov_metrics) return fn();
  const own = W.metrics, known = K.metrics;
  W.metrics = W.gov_metrics; K.metrics = Object.assign({}, known);
  try { return fn(); } finally { W.gov_metrics = W.metrics; W.metrics = own; K.metrics = known; }
}

/* окно о перемене; выбор уходит приказом на следующий ход */
function rulerEvent(at, ev) {
  const R = rulerNow(), given = ev && Array.isArray(ev.options) ? ev.options.filter(Boolean).slice(0, 4).map(normOpt).filter(Boolean) : [];
  const text = (ev && ev.text ? String(ev.text).slice(0, 900) : R.how) || '';
  if (R.status === 'ousted') queueEvent({ t: at, pic: 'coup', title: 'Вас свергли',
    text: text + (R.by ? ' Теперь правит: ' + R.by.replace(/\.$/, '') + '.' : '') + (R.place ? ' Вы сейчас: ' + R.place.replace(/\.$/, '') + '.' : '') + ' Министерства и казна больше вам не подчиняются. Но вы живы и можете вернуться.',
    options: given.length > 1 ? given : [{ label: 'Уйти к верным частям', x: 'У вас снова будут солдаты. Новая власть назовёт это мятежом.' }, { label: 'Скрыться у людей L\'Unité', x: 'Сеть умеет прятать людей. За помощь потом придётся платить.' }, { label: 'Уехать за границу', x: 'Там безопаснее, но до своих людей оттуда далеко.' }, { label: 'Остаться и поднять улицу', x: 'Народ может вернуть вас быстро. Вас могут и схватить.' }] });
  else if (R.status === 'dead') queueEvent({ t: at, pic: 'funeral', title: 'Измаил Сарр погиб', end: true,
    text: text + ' На этом ваша история заканчивается: ' + fmtDate(at) + ', ход № ' + S.turn + '.',
    options: [{ label: 'Начать новую игру', act: 'new' }, { label: 'Посмотреть карту и донесения', act: 'look' }] });
  else queueEvent({ t: at, picture: 'crowd', title: 'Вы снова у власти', text: text || 'Сенегалом снова правите вы.', options: given.length > 1 ? given : [{ label: 'Обратиться к народу', x: 'Вас услышат на улицах. Чиновники ждали указаний, а не речи.', fx: { support: 4, stability: -1 } }, { label: 'Наказать тех, кто меня сверг', x: 'Армия увидит твёрдую руку. Родные арестованных этого не забудут.', fx: { army: 4, support: -3 } }, { label: 'Простить их и собрать правительство', x: 'Министерства заработают быстрее. Верные вам офицеры обидятся.', fx: { stability: 4, army: -3 } }] });
}

/* подписи верхней панели и виды приказов под нынешнее положение */
function rulerUI() {
  const key = rulerOut() ? 'ousted' : 'power';
  if (rulerUI.key === key) return;
  rulerUI.key = key;
  METRICS.forEach(m => { if (!m.l0) { m.l0 = m.l; m.tip0 = m.tip; } const x = RULER_METRICS[key][m.k]; m.l = x ? x[0] : m.l0; m.tip = x ? x[1] : m.tip0; });
  const nm = document.querySelector('#ctryBtn .ctry b'); if (nm) nm.textContent = key === 'ousted' ? 'Сарр свергнут' : 'Республика Сенегал';
  buildTop();
}
const rulerTitle = () => rulerDead() ? 'погиб ' + fmtDate(rulerNow().since) : rulerOut() ? 'свергнутый правитель' + (rulerNow().place ? ' · ' + rulerNow().place : '') : ((S.player_known.self || {}).title || { v: 'правитель Сенегала' }).v;

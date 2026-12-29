/* ===== решения и письма =====
   Вариант решения: { label, x — что из этого выйдет, fx — показатели, tags — остальные последствия, act }.
   Всё, что показано игроку, действительно применяется: fx уходит вместе с приказом и срабатывает с ходом. */
const FX_MAX = { support: 6, stability: 6, army: 6, treasury: 5 };
function normFx(b) {
  const o = {}; if (!b || typeof b !== 'object') return o;
  Object.keys(FX_MAX).filter(k => isFinite(+b[k]) && +b[k]).slice(0, 3).forEach(k => { const v = Math.round(clamp(+b[k], -FX_MAX[k], FX_MAX[k]) * 10) / 10; if (v) o[k] = v; }); return o;
}
function normOpt(x) {
  if (!x) return null; if (typeof x !== 'object') { const t = str(x, 80); return t ? { label: t } : null; }
  const label = str(x.label || x.t, 80); if (!label) return null; const o = { label }, d = str(x.x || x.hint, 260), fx = normFx(x.fx); if (d) o.x = d; if (Object.keys(fx).length) o.fx = fx; return o;
}
const normOpts = L => (Array.isArray(L) ? L : []).map(normOpt).filter(Boolean).slice(0, 4);
const hasFx = o => !!(o.fx && Object.keys(o.fx).length || (o.tags || []).length);
/* кнопка решения: при наведении (на планшете сразу) раскрывается, что из этого выйдет */
function choiceBtn(o, n, go) {
  const b = el('button', 'evopt'), t = el('span', 'ev-t'); b.type = 'button'; if (n) b.append(el('i', '', String(n))); t.append(el('b', '', o.label));
  if (o.x || hasFx(o)) {
    const m = el('span', 'ev-more'), w = el('span', 'ev-in'); if (o.x) w.append(el('span', 'ev-x', o.x));
    if (hasFx(o)) { const e = effRow(o.fx || {}); (o.tags || []).forEach(g => e.append(el('span', g[1] > 0 ? 'up' : g[1] < 0 ? 'dn' : 'nt', g[0]))); w.append(e); } m.append(w); t.append(m);
  }
  b.append(t); b.onclick = go; return b;
}
/* приказ с последствиями: отменили приказ — последствий нет */
function addChoice(text, o) { if (S.pending.length >= 12) return false; const p = { text: str(text, 240) }; if (o.fx) p.fx = o.fx; S.pending.push(p); return true; }
function pendingFx() { S.pending.forEach(p => { if (p.fx) goalBonus(p.fx); }); }
/* решения, которые меняют цель, деньги или возможности, а не просто пишут приказ */
function choiceAct(o) {
  const G = goalsNow(), x = o.goal ? G.side.find(s => s.id === o.goal) : G.main;
  if (o.act === 'tell') { if (x) goalTell(x, 2); }
  else if (o.act === 'proud') { if (x) { x.gl = .8; playLog(x, S.clock, 'Вы сами подтвердили цель.'); addOrder('Открыто подтвердить нашу цель «' + goalName(x) + '».'); } }
  else if (o.act === 'deny') { if (x) { x.against = Math.max(0, (x.against || 0) - 10); addChoice('Отрицать, что у нас есть цель «' + goalName(x) + '».', o); } }
  else if (o.act === 'foe') { const w = x && x.foe && x.foe.ways.find(w => w.k === o.k); if (w && wayPicked(x) !== w) goalWay(x, w); }
  else if (o.act === 'dig') { const P = purseNow(), w = P.dig && P.dig.ways.find(w => w.k === o.k); if (w && digPicked(P) !== w) digWay(w); }
  else if (o.act === 'tool') toolTake(G, o.i);
  else if (o.act === 'court') courtAct(o);
  else if (o.act === 'stock') { const w = S.pending.find(p => p.stk === o.id); if (!w || w.opt !== o.label) stockDecide(o.id, o.label); }
  else return false;
  renderPending(); renderTop(); return true;
}
const plus = b => Object.keys(b || {}).length ? b : null;
const signed = (b, s) => Object.keys(b).map(k => [GOAL_METRIC[k] + ' ' + (s > 0 ? '+' : '−') + String(Math.abs(b[k])).replace('.', ',') + (k === 'treasury' ? ' млн' : ''), s]);
/* о тайной цели узнали */
function leakEvent(x, to, why, at) {
  const n = goalName(x), id = isMainGoal(x) ? '' : x.id, win = goalFame(x, 2), lose = goalFailHit(x, 2), L = [];
  const tail = (a, b) => signed(a, 1).map(q => ['При успехе: ' + q[0].toLowerCase(), 1]).concat(signed(b, -1).map(q => ['При провале: ' + q[0].toLowerCase(), -1]));
  if (to === 1) {
    L.push({ label: 'Пусть знают только свои', act: 'look', x: 'Они будут помогать. Но чем больше людей знает, тем легче тайне уйти дальше.', tags: tail(goalFame(x, 1), goalFailHit(x, 1)) });
    L.push({ label: 'Объявить о цели всей стране', act: 'tell', goal: id, x: 'Скрывать больше нечего. Люди начнут ждать результата, а противники начнут мешать.', tags: tail(win, lose) });
  } else {
    L.push({ label: 'Сказать прямо: да, это моя цель', act: 'proud', goal: id, x: 'Люди запомнят, что вы не юлили. За победу вас будут славить сильнее.', tags: tail(goalFame(Object.assign({}, x, { gl: .8 }), 2), lose) });
    L.push({ label: 'Всё отрицать', act: 'deny', goal: id, x: 'Противники усомнятся и ослабят хватку. Но многие поймут, что вы лжёте.', fx: { support: -2 }, tags: [['Помехи −10%', 1]] });
  }
  L.push({ label: 'Найти и наказать болтуна', order: 'Найти и наказать того, кто выдал мою цель «' + n + '».', x: 'Остальные станут молчать. О наказании тоже узнают, и не все сочтут его справедливым.', fx: { stability: 2, support: -2 } });
  queueEvent({ t: at, pic: x.pic || goalOf(x.id).pic, title: to === 2 ? 'Вся страна узнала о вашей цели' : 'Ваши люди узнали о тайной цели',
    text: 'Вы держали в тайне цель «' + n + '». ' + why.replace(/([^.!?])$/, '$1.') + (to === 2 ? ' Теперь о ней говорят на улицах и в посольствах, и противники могут начать вам мешать.' : ' Теперь о ней знают ваши люди. Страна и противники пока не знают.'), options: L });
}
/* кто-то мешает цели: три ответа сразу в окне */
function foeEvent(x, at) {
  const f = x.foe, id = isMainGoal(x) ? '' : x.id, T = { give: 'Уступить ему часть', press: 'Заставить силой', around: 'Действовать в обход' };
  queueEvent({ t: at, pic: x.pic || goalOf(x.id).pic, title: 'Вашей цели мешают', text: 'Вы идёте к цели «' + goalName(x) + '». Вам мешает: ' + f.who.replace(/\.$/, '') + '. ' + f.why.replace(/([^.!?])$/, '$1.') + ((x.against || 0) > 0 ? ' Помехи сейчас ' + x.against + '%, и пока они не уменьшатся, дело до конца не дойдёт.' : ' Если не ответить, помехи будут расти.'),
    options: f.ways.map(w => { const c = waysCost(x, w.k); return { label: T[w.k], act: 'foe', k: w.k, goal: id, x: w.x, tags: c ? signed(c, -1) : [['Награда за цель меньше на четверть', -1]] }; }).concat([{ label: 'Ответить позже', act: 'look', x: 'Он продолжит мешать. Ответить можно в «Кабинете», в этой цели.' }]) });
}
function digEvent(D, at) {
  const T = { pay: 'Заплатить за молчание', press: 'Запугать', blame: 'Подставить другого' };
  queueEvent({ t: at, pic: 'e20_021', title: 'Кто-то ищет ваши тайные деньги', text: D.who + '. ' + D.why.replace(/([^.!?])$/, '$1.') + ' Если бумаги найдут, о ваших деньгах узнает вся страна.',
    options: D.ways.map(w => Object.assign({ label: T[w.k], act: 'dig', k: w.k, x: w.x }, w.k === 'pay' ? { tags: [['Ваши деньги −' + mln(DIG_PAY), -1]] } : {})).concat([{ label: 'Ничего не делать', act: 'look', x: 'Поиски продолжатся. Ответить можно позже в «Кабинете», во вкладке «Деньги».', tags: [['При раскрытии: поддержка, стабильность и армия упадут', -1]] }]) });
}
function stageEvent(G, g, n, note, b, cost, at) {
  const p = (G.picks || [])[(G.picks || []).length - 1], c = p ? signed(toolCost(p.stage), -1).map(q => ['Каждый раз: ' + q[0].toLowerCase(), -1]) : [];
  queueEvent({ t: at, pic: g.pic, title: 'Этап пройден: ' + g.st[n][0], text: (note ? note.replace(/([^.!?])$/, '$1.') + ' ' : '') + 'Вы получили: ' + bonusText(b) + '. Дальше начинается «' + g.st[n + 1][0] + '», и на него сразу ушло: ' + bonusText(cost) + '. За пройденный этап вы можете взять одну новую возможность и применять её раз в месяц.',
    options: (p ? p.opts.map((o, i) => ({ label: 'Взять: ' + o.t, act: 'tool', i, x: o.x, tags: c })) : []).concat([{ label: 'Выбрать позже', act: 'look', x: 'Обе возможности подождут в «Кабинете», во вкладке «Цели».' }]) });
}

/* ---------- письма ---------- */
const LETTER_RX = /письм|конверт|ультиматум|записк[уаи]\s+(?:для|от)\s|телеграмм[уа]\s+(?:для|от)\s|пакет\s+от\s/i;
function normLetter(x) { if (!x || typeof x !== 'object') return null; const text = String(x.text || '').trim().slice(0, 1800), from = str(x.from, 90); if (text.length <= 20 || !from) return null; const o = normOpts(x.options), L = { from, text }; if (o.length > 1) L.options = o; return L; }
/* есть что прочитать: текст уже пришёл или его можно запросить у ведущего */
const canRead = m => !!(m.letter || AI && m.kind !== 'sum' && LETTER_RX.test(m.text || ''));
function letterBtn(m, cls) {
  const b = el('button', cls || 'dreply lt-open', m.letterRead ? 'Перечитать письмо' : 'Прочитать письмо' + (m.letter ? ': ' + m.letter.from : '')); b.type = 'button';
  b.onclick = async () => {
    if (m.letter) return openLetter(m); if (busy) return; b.disabled = true; b.textContent = 'Письмо вскрывают…';
    try { const L = normLetter(await aiLetter(m)); if (!L) throw new Error('текста письма нет'); m.letter = L; save(); renderStaff(true); openLetter(m); }
    catch (e) { b.disabled = false; b.textContent = 'Не вышло прочитать. Ещё раз'; b.title = str(e && e.message, 120); }
  }; return b;
}
/* письмо, о котором спрашивает штаб. Найденное запоминается у вопроса, чтобы после чтения оно не подменилось другим */
const letKey = L => (L.from + '|' + L.text).slice(0, 120);
const nameIn = (from, t) => String(from || '').split(/[\s,«»"]+/).some(w => /^[А-ЯЁ]/.test(w) && w.length > 2 && t.includes(w.slice(0, Math.max(3, w.length - 1))));
function letterFor(ask) {
  const t = ask.text || '', keep = m => { if (m && m.letter && m !== ask) ask.lref = letKey(m.letter); return m; };
  if (ask.lref) { const m = allMail().find(m => letKey(m.letter) === ask.lref); if (m) return m; }
  if (!LETTER_RX.test(t) && !/парламент[её]р|посланник|гонец|курьер|человек от|переговор/i.test(t)) return null; let i = S.chat.indexOf(ask), first = null, any = null; const now = [];
  for (i--; i >= 0 && S.chat[i].kind !== 'sum'; i--) { const m = S.chat[i]; if (m.kind !== 'disp') continue; if (m.letter) now.push(m); else if (!first && canRead(m)) first = m; }
  any = now.concat((S.mail || []).filter(m => !m.letterRead)).find(m => nameIn(m.letter.from, t)); if (any) return keep(any);
  return keep(aboutFirst(ask) || now[0] || first || (canRead(ask) ? ask : null));
}
/* прочитать письмо — не решение: оно ничего не стоит. Решение — что ответить */
const READ_RX = /вскры|прочит|прочесть|распечат|невскрыт|(?:пакет|конверт)[а-яё]* закрыт|закрыт[а-яё]* (?:пакет|конверт)|не чита/i;
const ANSWERS = [{ label: 'Принять условия', order: 'принять условия', x: 'Обе стороны начнут делать то, о чём написано в письме. Ваши офицеры решат, что вы уступили.', fx: { support: 2, army: -2 } }, { label: 'Отказать', order: 'отказать', x: 'Условия письма силы не получат. Тот, кто его написал, начнёт действовать против вас.', fx: { army: 2, support: -2 } }, { label: 'Предложить свои условия', order: 'предложить свои условия и начать разговор', x: 'Вы выиграете время, и разговор продолжится. Пока идёт торг, никто не будет знать, чего ждать.', fx: { support: 1, stability: -1 } }];
function answersFor(ask, m) {
  const L = ask.options || []; if (!m || L.length && !L.some(o => READ_RX.test(o.label))) return L;
  if (m.letter && m.letter.text === START_LETTER) return START_ANSWERS; const own = normOpts(m.letter && m.letter.options).filter(o => !READ_RX.test(o.label)); return own.length > 1 ? own : ANSWERS;
}
const askAsks = (ask, m) => m && m.letter && READ_RX.test(ask.text || '') ? 'Что ответить на письмо? Его прислал ' + m.letter.from + '.' : askText(ask);
function askTake(ask, o, m) { if (!addChoice(o.order && !ANSWERS.includes(o) ? o.order : (m && m.letter ? 'Ответ на письмо (' + str(m.letter.from, 40) + '): ' : 'Решение по вопросу «' + askText(ask) + '»: ') + (o.order || o.label), o)) return false; ask.done = true; ask.chose = o.label; if (m && m.letter) m.answer = o.label; askCard.draft = ''; save(); renderStaff(true); return true; }
function openLetter(m) {
  const L = m.letter; m.letterRead = m.letterRead || S.clock; save();
  openWin(box => {
    box.classList.add('unfold'); setTimeout(() => box.classList.remove('unfold'), 900); const id = m.npc || npcIdByName(L.from), h = winHead(L.from, 'Письмо, ' + fmtDate(m.time)), b = el('div', 'wb lt'); box.append(h);
    if (id && portraitFor(id)) h.prepend(framed(id, L.from, 'sm')); L.text.split(/\n+/).filter(Boolean).forEach(p => b.append(richText('p', p))); box.append(b);
    /* ответ уходит со следующим ходом; что решит адресат, станет видно в новых письмах и донесениях */
    const f = el('div', 'lt-ans'); b.append(f); if (m.answer) { f.append(el('small', '', 'Ваш ответ'), el('p', '', m.answer)); return; } if (rulerDead()) return;
    const q = lastAsk(), mine = q && !busy && letterFor(q) === m; if (mine) { f.append(el('small', '', 'Что вы ответите?')); const w = el('div', 'evopts'); answersFor(q, m).forEach((o, n) => w.append(choiceBtn(o, n + 1, () => { if (askTake(q, o, m)) closeWin(); }))); f.append(w); }
    const i = el('textarea'), a = el('button', 'act main', 'Отправить ответ'); i.rows = 3; i.maxLength = 180; i.placeholder = mine ? 'Или ответьте своими словами…' : 'Ваш ответ…'; i.setAttribute('aria-label', 'Ваш ответ'); a.type = 'button'; a.onclick = () => { const t = i.value.trim(); if (!t) return i.focus(); if (busy || !addOrder('Ответ на письмо (' + str(L.from, 40) + '): ' + t)) return; m.answer = t; if (mine) { q.done = true; q.chose = t; } save(); closeWin(); renderStaff(true); };
    f.append(i, a);
  });
  renderStaff(true);
}
const lettersCtx = () => { const L = allMail().slice(0, 6).map(m => ({ от_кого: m.letter.from, когда: m.time.slice(0, 10), текст: m.letter.text.slice(0, 700), Сарр_прочитал: !!m.letterRead, ответ_Сарра: m.answer || undefined })); return L.length ? L : undefined; };

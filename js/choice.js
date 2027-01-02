/* ===== решения и письма =====
   Вариант решения: { label, x — что из этого выйдет, fx — показатели, tags — остальные последствия, act }.
   Всё, что показано игроку, действительно применяется: fx уходит вместе с приказом и срабатывает с ходом. */
const FX_MAX = { support: 6, stability: 6, army: 6, treasury: 5, men: 800, arms: 12 };
function normFx(b) {
  const o = {}; if (!b || typeof b !== 'object') return o;
  Object.keys(FX_MAX).filter(k => isFinite(+b[k]) && +b[k]).slice(0, 3).forEach(k => { const v = Math.round(clamp(+b[k], -FX_MAX[k], FX_MAX[k]) * 10) / 10; if (v) o[k] = v; }); return o;
}
/* Число без объяснения не показывается и не применяется: в словах решения должно быть сказано, на ком оно отразится */
const FX_SAY = { men: /солдат|людей|призыв|набор|доброволь|боец|бойц|отряд|батальон|рот[аы]/i, arms: /оружи|винтов|пулем|пушк|патрон|снаряд|автомат/i, army: /арми|солдат|офицер|войск|казарм|фронт|бойц|ветеран|генерал|полк|гарнизон|патрон|оружи|час(?:ти|тей)\b/i, support: /люд|улиц|народ|рын|деревн|горож|город|сем[ье]|толп|поддерж|крестьян|родн|студент|бедн|рабоч|докер|профсоюз|верующ|жител|матер|молодёж/i, stability: /чиновник|министер|министр|порядок|порядк|полици|суд|власт|бумаг|государств|спокой|беспоряд|губернатор|хаос|закон/i, treasury: /казн|деньг|денег|плат|стоит|стоить|млн|миллион|купц|налог|торг|порт|расход|доход|дорог[оа]/i };
function fxSaid(o, fx) { Object.keys(fx).forEach(k => { if (!FX_SAY[k].test((o.x || '') + ' ' + o.label)) delete fx[k]; }); }
function normOpt(x) {
  if (!x) return null; if (typeof x !== 'object') { const t = str(x, 80); return t ? { label: t } : null; }
  const label = str(x.label || x.t, 80); if (!label) return null; const o = { label }, d = str(x.x || x.hint, 260), fx = normFx(x.fx); if (d) o.x = d; fxSaid(o, fx); if (Object.keys(fx).length) o.fx = fx; return o;
}
/* условия: что именно предлагают, просят, решили или грозят сделать. Группы { h — заголовок, l — строки }, видны до выбора */
const normTerms = L => { const T = (Array.isArray(L) ? L : []).slice(0, 3).map(g => g && { h: str(g.h, 40), l: (Array.isArray(g.l) ? g.l : [g.l]).map(q => str(q, 150)).filter(Boolean).slice(0, 5) }).filter(g => g && g.h && g.l.length); return T.length ? T : undefined; };
const termsText = T => (T || []).map(g => g.h + ': ' + g.l.map(q => q.replace(/[.;\s]+$/, '')).join('; ')).join('. ');
function termsBox(T) { const d = el('div', 'evterms'); T.forEach(g => { const c = el('section'), u = el('ul'); g.l.forEach(q => u.append(el('li', '', q))); c.append(el('h4', '', g.h), u); d.append(c); }); return d; }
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
function addChoice(text, o) { if (S.pending.length >= 12) return false; const p = { text: str(text, o.cap ? 620 : 240) }; if (o.fx) p.fx = o.fx; if (o.cap) Object.assign(p, { cap: o.cap, capd: o.capd || 0, opt: o.label }); S.pending.push(p); return true; }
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
  else if (o.act === 'askopt') { const q = S.chat.find(m => m.kind === 'ask' && m.seq === o.q); if (q && !q.done) askTake(q, o, letterFor(q)); }
  else if (o.act === 'iss') { const c = S.player_known.courses.find(c => c.id === o.id), x = c && issueOf(c), p = x && x.o.find(q => q[0] === o.label), w = x && issueWait(x.id); if (p && !(w && w.opt === p[0])) decide('issue', x.id, x.t, p[0], p[1]); }
  else if (o.act === 'lans') letterAnswer(o);
  else if (o.act === 'lburn') letterBurn(letBy(o.lk));
  else if (o.act === 'door') { const m = letBy(o.lk); if (m) { const w = doorOrder(m); if (!w || !!w.ok !== !!o.ok) doorPick(m, o.ok); } }
  else if (o.act === 'stock') { const w = S.pending.find(p => p.stk === o.id); if (!w || w.opt !== o.label) stockDecide(o.id, o.label); }
  else return false;
  renderPending(); renderTop(); return true;
}
const plus = b => Object.keys(b || {}).length ? b : null;
const signed = (b, s) => Object.keys(b).map(k => [GOAL_METRIC[k] + ' ' + (s > 0 ? '+' : '−') + String(Math.abs(b[k])).replace('.', ',') + (k === 'treasury' ? ' млн' : k === 'arms' ? '%' : ''), s]);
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
function normLetter(x) { if (!x || typeof x !== 'object') return null; const text = String(x.text || '').trim().slice(0, 1800), from = str(x.from, 90); if (text.length <= 20 || !from) return null; const o = normOpts(x.options), L = { from, text }, by = str(x.by, 220), via = viaKey(x.via); if (by) L.by = by; if (via) L.via = via; const h = Math.round(clamp(+x.hours || 0, 0, 240)); if (h) L.hours = h; if (o.length > 1) L.options = o; return L; }
/* есть что прочитать: текст уже пришёл или его можно запросить у ведущего */
const canRead = m => !!(m.letter || AI && m.kind !== 'sum' && LETTER_RX.test(m.text || ''));
/* ---------- как приходит письмо ----------
   m.door: 'wait' — посланец ждёт, принять его или нет; 'in' — письмо у Сарра; 'out' — посланца отправили назад, письмо не прочесть.
   Посланца от противника или чужой власти сначала надо принять. Обычные письма приносят сразу. И то и другое — событие на экране,
   ответ даётся в нём же; «Донесения» хранят письмо, чтобы перечитать и ответить позже (letterEvent, openLetter) */
/* Каким путём пришло. Посланца сначала принимают или нет, остальное приносят сразу; тайную записку можно сжечь */
const VIA = { man: { l: 'Письмо от посланца', rx: /посланец|посланник|парламент/i }, post: { l: 'Письмо пришло почтой', rx: /почт/i }, wire: { l: 'Телеграмма', rx: /телеграм/i }, hid: { l: 'Тайная записка', rx: /тайн|секрет|запис/i }, hand: { l: 'Письмо передали лично', rx: /личн|рук/i } };
const viaKey = v => VIA[v] ? v : Object.keys(VIA).find(k => VIA[k].rx.test(String(v || ''))) || '';
const viaOf = m => m.letter && m.letter.via || (m.door === 'in' && needDoor(m) ? 'man' : '');
const viaName = m => viaOf(m) ? VIA[viaOf(m)].l : 'Письмо';
const noName = m => /без подпис|неизвест|аноним|не подписан/i.test(m.letter ? m.letter.from : '');
const letPre = m => noName(m) ? 'По письму без подписи: ' : (viaOf(m) === 'hid' ? 'Тайно ответить на записку (' : 'Ответ на письмо (') + str(m.letter.from, 40) + '): ';
const letWho = m => m.npc || m.letter && npcIdByName(m.letter.from) || '';
/* чьё лицо показать: персонаж игры, глава страны или Диа */
function letFace(m) { const id = letWho(m); if (id && (REAL_PHOTO[id] || portraitFor(id))) return id; const n = m.letter ? m.letter.from.split(',')[0] : ''; if (/^Мамаду Диа/.test(n)) return 'mamadou_dia'; const l = n && LEADERS.find(x => samePerson(x[2], n)), k = l && leaderId(l[0]); return k && (REAL_PHOTO[k] || portraitFor(k)) ? k : ''; }
const isFoe = m => { const id = letWho(m); return !!id && grpOf(id) === 'enemy' || /Мамаду Диа/.test(m.letter ? m.letter.from : m.text || ''); };
const DOOR_RX = /парламент[её]р|посланник|посланц|посланец|гон(?:ец|ц)|белым флагом/i;
const needDoor = m => m.letter && m.letter.via ? m.letter.via === 'man' : isFoe(m) || DOOR_RX.test((m.letter && m.letter.by || '') + ' ' + (m.text || ''));
const shut = m => ['wait', 'road', 'out', 'ash'].includes(m.door);
const letName = m => m.letter ? m.letter.from.replace(/[.]+$/, '') : 'автор ещё не назван';
const isStart = L => !!L && L.text.startsWith(START_LETTER.slice(0, 60));
const START_DOOR = 'Мамаду Диа, которого вы прогнали из Дакара, прислал в Тамбакунду своего человека. Тот пришёл с белым флагом, без оружия, и принёс вам письмо. Подполковник Конате держит его под охраной и ждёт вашего слова.';
const doorText = m => m.letter && isStart(m.letter) ? START_DOOR : (m.letter && m.letter.by ? m.letter.by.replace(/([^.!?])$/, '$1.') + ' ' : 'К вам пришёл посланец с письмом. ') + (m.letter ? 'Автор письма: ' + letName(m) + '. ' : '') + 'Примете посланца?';
function doorOpts(m) {
  return [{ label: 'Принять посланца', act: 'door', lk: letId(m), ok: 1, x: roadH(m) ? 'Посланец поедет к вам, дорога займёт около ' + (roadH(m) >= 48 ? Math.round(roadH(m) / 24) + ' дней' : roadH(m) + ' часов') + '. Когда он доберётся, письмо откроется перед вами, и вы решите, что ответить.' : 'Письмо откроется перед вами, когда вы сделаете ход. Тогда и решите, что ответить.' },
    isFoe(m) ? { label: 'Отправить назад', act: 'door', lk: letId(m), x: 'Что в письме, вы не узнаете. Офицеры увидят, что вы не торгуетесь с врагом. Люди, которые устали от войны, будут недовольны.', fx: { army: 2, support: -2 } } : { label: 'Отправить назад', act: 'door', lk: letId(m), x: 'Что в письме, вы не узнаете. Тот, кто его написал, запомнит отказ.' }];
}
/* у письма есть номер, по нему событие находит его после сохранения */
function letId(m) { if (!m.lid) { S.lid = (S.lid || 0) + 1; m.lid = S.lid; } return m.lid; }
const letBy = id => S.chat.concat(S.mail || []).find(m => m.lid === id);
/* Принять или отправить назад — приказ. Он уходит со следующим ходом, и письмо открывается событием в конце этого хода (doorsRun) */
const doorOrder = m => m.lid ? S.pending.find(p => p.door === m.lid) : null;
function doorPick(m, ok) {
  const w = doorOrder(m), id = letId(m); S.pending = S.pending.filter(p => p.door !== id); if (w && !!w.ok === !!ok) { save(); return true; }
  const o = doorOpts(m)[ok ? 0 : 1], who = letName(m); if (!addChoice(ok ? 'Принять посланца с письмом. Автор письма: ' + who + '.' : 'Отправить посланца назад, письмо не читать. Автор письма: ' + who + '.', o)) return false;
  Object.assign(S.pending[S.pending.length - 1], { door: id, ok: ok ? 1 : 0 }); m.door = 'wait'; if (ok) letFetch(m); save(); return true;
}
/* в донесении о письме не было его текста: он запрашивается заранее, пока игрок отдаёт приказы */
const letWait = {};
function letFetch(m) {
  if (m.letter) return Promise.resolve(true); const id = letId(m);
  return letWait[id] = letWait[id] || aiLetter(m).then(x => { const n = normLetter(x); if (n) { m.letter = n; save(); } return !!n; }).catch(() => false).then(ok => { delete letWait[id]; return ok; });
}
/* Сколько часов ехать до Сарра. 0 — посланец уже у дворца. Пока он в дороге (door 'road', eta), прочесть письмо нельзя */
const roadH = m => m.letter && isStart(m.letter) ? 12 : m.letter && m.letter.hours || 0;
/* конец хода: посланцы отправляются в путь; кто доехал, отдаёт письмо, и оно открывается раньше других событий */
async function doorsRun(L, from, at) {
  for (const p of L) {
    const m = letBy(p.door); if (!m) continue; S.chat.forEach(q => { if (q.kind === 'ask' && !q.done && q.time <= m.time && letterFor(q) === m) { q.done = true; q.chose = p.ok ? 'Принять посланца' : 'Отправить назад'; } });
    if (!p.ok) m.door = 'out'; else { m.door = 'road'; m.eta = new Date(Date.parse(from) + roadH(m) * 36e5).toISOString(); }
  }
  const come = S.chat.concat(S.mail || []).filter(m => m.door === 'road' && !(m.eta > at)).sort((a, b) => a.eta < b.eta ? 1 : -1);
  for (const m of come) if (await letFetch(m)) { m.door = 'in'; m.got = m.eta > from ? m.eta : at; letterEvent(m, true); }   /* текст не пришёл — попробуем в конце следующего хода */
}
const burnOpt = m => ({ label: 'Сжечь записку', act: 'lburn', lk: letId(m), x: 'Никто не узнает, о чём вам писали. Перечитать её вы тоже не сможете, и отправитель не получит ответа.' });
function letterBurn(m) { if (!m || m.answer) return; m.door = 'ash'; m.answer = 'Вы сожгли записку'; }
function letterEvent(m, now) {
  const ev = { t: m.got || m.time, lt: 1, lk: letId(m), npc: letFace(m) || undefined, title: letName(m), text: m.letter.text, options: answersOf(m).slice(0, viaOf(m) === 'hid' ? 2 : 3).map(o => Object.assign({}, o, { act: 'lans', lk: letId(m) })).concat(viaOf(m) === 'hid' ? [burnOpt(m)] : []).concat([{ label: noName(m) ? 'Решить позже' : 'Ответить позже', act: 'look', x: 'Письмо останется в «Донесениях». Там его можно перечитать и ответить своими словами.' }]) };
  if (now) S.ev_queue = [ev].concat(S.ev_queue || []); else queueEvent(ev);
}
/* письмо только что пришло: посланец у дверей или сразу конверт на столе. Если о нём же спрашивает штаб, посланца принимают там */
function letterArrive(m, ask) { if (m.door || m.letterRead) return; if (ask && letterFor(ask) === m) ask.done = true; if (needDoor(m)) { m.door = 'wait'; doorEvent(m); } else { m.door = 'in'; letterEvent(m); } }
function letterAnswer(o) { const m = letBy(o.lk); if (!m || m.answer) return; if (addChoice(isStart(m.letter) && o.order ? o.order : letPre(m) + (o.order || o.label), o)) m.answer = o.label; }
function doorEvent(m, now) { const ev = { t: m.time, npc: letFace(m) || undefined, title: 'К вам посланец', text: doorText(m), options: doorOpts(m).concat([{ label: 'Решить позже', act: 'look', x: 'Посланец подождёт. Значок на карте напомнит о нём.' }]) }; if (now) { S.ev_queue = [ev].concat(S.ev_queue || []); showNextEvent(); } else queueEvent(ev); }
/* Вопрос штаба и просьба по делу — такие же события на главном экране. Отложили — значок на карте откроет их снова */
const LATER = { label: 'Решить позже', act: 'look', x: 'Значок на карте напомнит об этом.' };
function evNow(ev, now) { if (now) { S.ev_queue = [ev].concat(S.ev_queue || []); showNextEvent(); } else queueEvent(ev); }
function askEvent(q, now) {
  const m = letterFor(q); if (m && !m.letterRead && m.door !== 'in' && needDoor(m)) { m.door = 'wait'; q.done = true; return doorEvent(m, now); }
  evNow({ t: q.time, title: 'Штаб ждёт вашего слова', text: askAsks(q, m), terms: q.terms, ask: q.seq, options: answersFor(q, m).slice(0, 3).map(o => Object.assign({}, o, { act: 'askopt', q: q.seq })).concat([LATER]) }, now);
}
function issueEvent(c, now) {
  const x = issueOf(c), says = S.chat.slice(-60).filter(m => m.kind === 'disp' && m.issue === c.id).pop(), id = says && npcIdByName(says.from);
  evNow({ t: says ? says.time : S.clock, pic: x.pic, title: x.t, npc: id || undefined, issue: c.id, terms: c.terms || (says && x.x && !says.text.includes(x.x.slice(0, 40)) ? [{ h: 'Суть дела', l: [x.x] }] : undefined), text: says ? '«' + says.text + '»\n' + says.from.split(',')[0] + (says.from.includes(',') ? ', ' + says.from.split(',').slice(1).join(',').trim() : '') : x.x, options: x.o.slice(0, 4).map(o => ({ label: o[0], x: o[1] + '.', act: 'iss', id: c.id })).concat([LATER]) }, now);
}
function letterBtn(m, cls) {
  const door = !m.letter && needDoor(m), b = el('button', cls || 'dreply lt-open', door ? (doorOrder(m) ? 'Решение о посланце' : 'Принять посланца?') : m.letterRead ? 'Перечитать письмо' : 'Прочитать письмо'); b.type = 'button';
  b.onclick = async () => { if (m.letter) return openLetter(m); if (busy) return; if (door) return doorEvent(m, true); b.disabled = true; b.textContent = 'Письмо вскрывают…'; if (await letFetch(m)) { m.door = 'in'; letterEvent(m, true); renderStaff(true); showNextEvent(); } else { b.disabled = false; b.textContent = 'Не вышло прочитать. Ещё раз'; } }; return b;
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
const ANSWERS = [{ label: 'Принять условия', order: 'принять условия', x: 'Обе стороны начнут делать то, о чём написано в письме.' }, { label: 'Отказать', order: 'отказать', x: 'Договора не будет. Тот, кто написал письмо, станет действовать без вас.' }, { label: 'Предложить свои условия', order: 'предложить свои условия и начать разговор', x: 'Вы выиграете время, и разговор продолжится. Ответ придёт не сразу.' }], ANSWERS_KIND = [{ label: 'Поблагодарить', order: 'поблагодарить и пожелать добра', x: 'Там узнают, что вы читаете письма сами.' }, { label: 'Расспросить подробнее', order: 'попросить написать подробнее', x: 'Вы узнаете больше, но ответ придёт не сразу.' }], ANSWERS_NEED = [{ label: 'Пообещать помощь', order: 'пообещать помочь и узнать, что нужно', x: 'Обещание запомнят и будут ждать.' }, { label: 'Сказать, что помочь нечем', order: 'честно сказать, что сейчас помочь нечем', x: 'Ничего обещать не придётся. Там поймут, что рассчитывать на вас нельзя.' }];
const ANSWERS_ANON = [{ label: 'Проверить, правда ли это', order: 'без шума проверить, правда ли то, что там написано', x: 'Вы узнаете, можно ли этому верить. Тот, о ком там сказано, может заметить проверку.' }, { label: 'Найти того, кто писал', order: 'найти, кто его написал', x: 'Вы узнаете имя. Если автор испугается, больше он не напишет.' }];
/* что можно ответить: своё для этого письма, а если его нет — по смыслу текста */
function answersOf(m) { if (isStart(m.letter)) return START_ANSWERS; const own = normOpts(m.letter.options).filter(o => !READ_RX.test(o.label)), L = m.opts || own; return L.length > 1 ? L : noName(m) ? ANSWERS_ANON : /предлага|услови|требу|согла[сш]|ультиматум|перемири|в обмен|уступ/i.test(m.letter.text) ? ANSWERS : /помог|помощ|прошу|просим|нужн|не хватает|голод|боле[ею]|\sнет\s/i.test(m.letter.text) ? ANSWERS_NEED : ANSWERS_KIND; }
function answersFor(ask, m) {
  const L = ask.options || []; if (!m || L.length && !L.some(o => READ_RX.test(o.label))) return L;
  return m.letter ? answersOf(m) : ANSWERS;
}
const askAsks = (ask, m) => m && m.letter && (isStart(m.letter) || READ_RX.test(ask.text || '') || /принять|впустить|отправить назад|парламент|посланц/i.test(ask.text || '')) ? 'Что ответить на письмо? Его прислал ' + m.letter.from + '.' : askText(ask);
function askTake(ask, o, m) { if (!addChoice(o.order && !ANSWERS.includes(o) ? o.order : (m && m.letter ? 'Ответ на письмо (' + str(m.letter.from, 40) + '): ' : 'Решение по вопросу «' + askText(ask) + '»: ') + (o.order || o.label), o)) return false; ask.done = true; ask.chose = o.label; if (m && m.letter) m.answer = o.label; askCard.draft = ''; save(); renderStaff(true); return true; }
function openLetter(m) {
  const L = m.letter; m.letterRead = m.letterRead || S.clock; save();
  openWin(box => {
    box.classList.add('unfold'); setTimeout(() => box.classList.remove('unfold'), 900); box.classList.add('via-' + (viaOf(m) || 'post')); const id = letFace(m), h = winHead(L.from, viaName(m) + ', ' + fmtDate(m.got || m.time)), b = el('div', 'wb lt'); box.append(h);
    if (id) h.prepend(framed(id, L.from, 'sm')); if (L.by) b.append(el('p', 'lt-by', L.by)); L.text.split(/\n+/).filter(Boolean).forEach(p => b.append(richText('p', p))); box.append(b);
    /* ответ уходит со следующим ходом; что решит адресат, станет видно в новых письмах и донесениях */
    const f = el('div', 'lt-ans'); b.append(f); if (m.answer) { f.append(el('small', '', 'Ваш ответ'), el('p', '', m.answer)); return; } if (rulerDead()) return;
    const q = lastAsk(), mine = q && !busy && letterFor(q) === m; if (!openLetter.ans) { const r = el('button', 'act', noName(m) ? 'Решить, что с этим делать' : 'Ответить'); r.type = 'button'; r.disabled = busy; r.onclick = () => { openLetter.ans = 1; openLetter(m); openLetter.ans = 0; }; f.append(r); return; } f.append(el('small', '', noName(m) ? 'Что вы сделаете?' : 'Что вы ответите?')); const w = el('div', 'evopts'); (mine ? answersFor(q, m) : answersOf(m)).forEach((o, n) => { const b = choiceBtn(o, n + 1, () => { if (mine) { if (askTake(q, o, m)) closeWin(); return; } letterAnswer(Object.assign({}, o, { lk: letId(m) })); save(); closeWin(); renderStaff(true); }); b.disabled = busy; w.append(b); }); if (viaOf(m) === 'hid') { const z = choiceBtn(burnOpt(m), w.children.length + 1, () => { letterBurn(m); save(); closeWin(); renderStaff(true); }); z.disabled = busy; w.append(z); } f.append(w);
    const i = el('textarea'), a = el('button', 'act main', 'Отправить ответ'); i.rows = 3; i.maxLength = 180; i.placeholder = noName(m) ? 'Или распорядитесь своими словами…' : 'Или ответьте своими словами…'; i.setAttribute('aria-label', 'Ваш ответ'); a.type = 'button'; a.onclick = () => { const t = i.value.trim(); if (!t) return i.focus(); if (busy || !addOrder(letPre(m) + t)) return; m.answer = t; if (mine) { q.done = true; q.chose = t; } save(); closeWin(); renderStaff(true); };
    f.append(i, a);
  });
  renderStaff(true);
}
const lettersCtx = () => { const L = allMail().slice(0, 6).map(m => ({ от_кого: m.letter.from, когда: m.time.slice(0, 10), текст: m.letter.text.slice(0, 700), как_пришло: viaOf(m) ? VIA[viaOf(m)].l : undefined, Сарр_прочитал: !!m.letterRead, посланец: m.door === 'road' ? 'едет к Сарру, будет ' + fmtDT(m.eta) + '. До этого Сарр письма не читал, ответа автор ещё не ждёт' : doorOrder(m) && doorOrder(m).ok ? 'Сарр приказал принять. Письмо он прочтёт, когда посланец доберётся' + (roadH(m) ? ', дорога около ' + roadH(m) + ' ч' : '') + '. Ответа автор пока не ждёт' : m.door === 'out' ? 'Сарр его не принял, письма не читал' : m.door === 'wait' ? 'ждёт, примет ли его Сарр' : undefined, ответ_Сарра: m.answer || undefined })); return L.length ? L : undefined; };

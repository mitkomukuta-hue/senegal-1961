'use strict';
/* ============================================================
   circle.js — две вкладки «Кабинета»: ближний круг и характер.
   Круг: пять личных мест, людей ставит игрок, живут они сами (ведущий).
   Характер: восемь весов между противоположностями; их двигают только
   поступки, которые заметил ведущий. Деньги — в money.js.
   Числа считает код, события и причины придумывает ведущий.
   Лежит в world_truth.state: circle, character.
   ============================================================ */
const stateOf = (k, make) => { const W = S.world_truth; W.state = W.state || {}; return W.state[k] = W.state[k] || make(); };
const cut = (x, n) => String(x == null ? '' : x).trim().slice(0, n);

/* ---------- ближний круг ---------- */
/* week — каждую неделю, пока место занято; get и risk видят и игрок, и ведущий */
const SEATS = [
  { id: 'guard', t: 'Телохранитель', ic: 'police', week: { stability: .3 }, get: 'Всегда в двух шагах. Покушение подготовить труднее.', risk: 'Стоит за вашей спиной с оружием.' },
  { id: 'right', t: 'Правая рука', ic: 'key', week: { army: .3 }, get: 'Берётся за дела, которые нельзя поручить открыто.', risk: 'Знает все ваши тайны.' },
  { id: 'adviser', t: 'Советник', ic: 'talk', week: { support: .3 }, get: 'Каждый ход говорит, что бы сделал на вашем месте.', risk: 'Советует и в свою пользу.' },
  { id: 'purse', t: 'Личный казначей', ic: 'treasury', week: {}, get: 'Личные деньги растут быстрее, а следов остаётся меньше.', risk: 'Может брать себе.' },
  { id: 'courier', t: 'Связной', ic: 'courier', week: {}, get: 'Носит тайные письма врагам и за границу.', risk: 'Может показать письма другим.' }
];
const seatOf = id => SEATS.find(s => s.id === id);
const circleNow = () => stateOf('circle', () => ({ seats: {}, past: [] }));
const seatMan = id => { const c = circleNow().seats[id]; return c && aliveNpc(c.id) ? c : null; };
/* личное место можно дать и родным, и друзьям: это не должность в государстве. Тётя живёт за линией фронта */
function circleFolk() {
  const busyId = SEATS.map(s => (seatMan(s.id) || {}).id);
  return Object.keys(S.world_truth.npcs || {}).filter(id => id !== 'aunt' && aliveNpc(id) && !busyId.includes(id) && inCountry(id) && (['own', 'net'].includes(grpOf(id)) || npcOf(id).faction === 'семья'));
}
const remember = (id, t) => { const n = npcOf(id); if (n) n.memory = (n.memory || []).concat([{ t: S.clock, text: t }]).slice(-40); };
function seatPut(seat, id) {
  const C = circleNow(), s = seatOf(seat); if (busy || rulerOut() || !s || !aliveNpc(id)) return;
  seatFree(seat, true); C.seats[seat] = { id, since: S.clock, turn: S.turn, log: [] }; remember(id, 'Сарр взял меня в свой ближний круг: ' + s.t.toLowerCase() + '.');
}
function seatFree(seat, silent) {
  const C = circleNow(), c = C.seats[seat]; if (!c || busy) return; delete C.seats[seat];
  /* взяли и передумали до хода: человек об этом ещё не знал */
  const n = npcOf(c.id); if (c.turn === S.turn) { if (n && n.memory) n.memory = n.memory.filter(m => !(m.t === c.since && /ближний круг/.test(m.text))); }
  else { remember(c.id, 'Сарр убрал меня из ближнего круга, а я был: ' + seatOf(seat).t.toLowerCase() + '.'); if (!silent) C.past = C.past.concat([{ id: c.id, seat, at: S.clock, why: 'Вы убрали' }]).slice(-20); }
}
function applyCircle(L, from, at) {
  const C = circleNow(), w = {}, days = Math.min(31, Math.max(0, goalDays(from, at)));
  Object.keys(C.seats).forEach(k => { const c = C.seats[k]; if (!aliveNpc(c.id)) { C.past = C.past.concat([{ id: c.id, seat: k, at, why: 'Больше не с вами' }]).slice(-20); delete C.seats[k]; return; } const s = seatOf(k); Object.keys(s.week).forEach(m => { w[m] = (w[m] || 0) + s.week[m] * days / 7; }); });
  if (!rulerOut()) goalBonusFlow(C, w);
  (Array.isArray(L) ? L : []).slice(0, 5).forEach(x => {
    const c = x && C.seats[x.seat]; if (!c) return;
    if (x.note) c.log = (c.log || []).concat([{ at, note: cut(x.note, 260) }]).slice(-10);
    if (x.out) { const n = npcOf(c.id), why = cut(x.out, 300); delete C.seats[x.seat]; C.past = C.past.concat([{ id: c.id, seat: x.seat, at, why }]).slice(-20); queueEvent({ t: at, pic: 'e21_003', title: 'Ближний круг: ' + (n ? n.name : seatOf(x.seat).t), text: why, options: [{ label: 'Понятно', act: 'look' }] }); }
  });
}
function circleCtx() {
  const C = circleNow(), o = {}; SEATS.forEach(s => { const c = seatMan(s.id); if (c) o[s.id] = { место: s.t, кто: c.id + ' ' + npcOf(c.id).name, с: c.since.slice(0, 10), даёт: s.get, опасность: s.risk, последнее: (c.log || []).slice(-2).map(x => x.note) }; });
  return Object.keys(o).length ? o : null;
}

let seatOpen = '';
function viewCircle(v) {
  if (seatOpen) return seatView(v, seatOf(seatOpen));
  const g = el('div', 'c-seats'); v.append(g);
  SEATS.forEach(s => {
    const c = seatMan(s.id), n = c && npcOf(c.id), b = el('button', 'c-seat' + (c ? '' : ' free')); b.type = 'button'; b.onclick = () => { seatOpen = s.id; renderLand(); };
    if (c) b.append(framed(c.id, n.name, 'xl')); else { const f = el('span', 'frame xl'), m = el('span', 'mat'); m.innerHTML = Ic('seat'); f.append(m); b.append(f); }
    const t = el('span', 'c-st'); t.append(el('em', '', s.t), el('b', '', c ? n.name : 'Выбрать')); if (!c) t.append(el('small', '', s.get)); b.append(t); g.append(b);
  });
  const L = SEATS.flatMap(s => { const c = seatMan(s.id); return c ? (c.log || []).map(x => ({ at: x.at, note: x.note, id: c.id, seat: s.t })) : []; }).sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 10);
  if (L.length) { const s = meHead(v, 'Что они делают'), d = el('div', 'c-news'); L.forEach(x => { const r = el('div', 'c-nr'), t = el('div'); t.append(el('small', '', x.seat + ', ' + fmtDate(x.at)), el('p', '', x.note)); r.append(framed(x.id, npcOf(x.id).name, 'sm'), t); d.append(r); }); s.append(d); }
  const P = circleNow().past.slice().reverse().filter(p => npcOf(p.id)); if (P.length) { const s = meHead(v, 'Кто был рядом раньше'), d = el('div', 'c-news'); P.slice(0, 6).forEach(x => { const r = el('div', 'c-nr'), t = el('div'); t.append(el('small', '', seatOf(x.seat).t + ', до ' + fmtDate(x.at)), el('b', '', npcOf(x.id).name), el('p', '', x.why)); r.append(framed(x.id, npcOf(x.id).name, 'sm'), t); d.append(r); }); s.append(d); }
}
function seatView(v, s) {
  const c = seatMan(s.id), n = c && npcOf(c.id), top = el('div', 'c-top'), r = el('div'), b = el('div', 'me-bs');
  if (c) top.append(framed(c.id, n.name, 'xl')); top.append(r); v.append(top);
  r.append(el('h3', 'me-h', c ? n.name : s.t)); if (c) r.append(el('p', 'me-sub', s.t + ' с ' + fmtDate(c.since))); r.append(b);
  b.append(bonusRow('Что даёт', s.get + (bonusText(s.week) ? ' ' + bonusText(s.week) + ' в неделю.' : '')), bonusRow('Чем опасен', s.risk));
  if (c) {
    const a = el('div', 'me-act'); a.append(mBtn('me-go', 'Поговорить', () => talkTo(c.id)), mBtn('me-no', 'Убрать', () => { seatFree(s.id); rerender(); })); if (!busy) r.append(a);
    if ((c.log || []).length) { const k = meHead(v, 'Что было'); k.append(goalStory(c.log.map(x => ({ at: x.at, note: x.note, d: 0 })))); }
  }
  if (busy || rulerOut()) return;
  const k = meHead(v, c ? 'Поставить другого' : 'Кого поставить'); k.append(folkGrid(circleFolk(), id => { seatPut(s.id, id); seatOpen = ''; rerender(); }));
}

/* ---------- характер ---------- */
/* полюс: название, снимок, прибавки, что даёт, чем мешает. Слева отрицательный полюс, справа положительный */
const AXES = [
  { id: 'mercy', a: ['Безжалостный', 'cong2', { stability: 4, support: -4 }, 'Вам боятся перечить', 'Враги дерутся до последнего'], b: ['Милосердный', 'c_carry', { support: 4, army: -3 }, 'Враги охотнее сдаются', 'Виновные ждут, что и их простят'] },
  { id: 'word', a: ['Обманщик', 'c_cards', { treasury: 2, support: -4 }, 'Никто не угадает, что вы сделаете', 'Договоры с вами требуют залога'], b: ['Человек слова', '162', { support: 3, treasury: -1 }, 'С вами договариваются без бумаг', 'Невыгодные обещания тоже придётся держать'] },
  { id: 'brave', a: ['Осторожный', '158', { stability: 4, army: -3 }, 'Застать вас врасплох трудно', 'Офицеры шепчутся, что вы прячетесь'], b: ['Смелый', '157', { army: 5, stability: -3 }, 'Солдаты идут за вами', 'До вас легче добраться'] },
  { id: 'give', a: ['Жадный', 'v5021', { treasury: 3, support: -4 }, 'Казна теряет меньше', 'Верность вам дорожает'], b: ['Щедрый', 'c_vill2', { support: 4, treasury: -2 }, 'Люди помнят добро', 'Просителей становится всё больше'] },
  { id: 'open', a: ['Скрытный', 'c_radio', { stability: 3, support: -3 }, 'Ваши планы трудно раскрыть', 'Свои гадают, что вы задумали'], b: ['Открытый', 'unesco2', { support: 4, stability: -2 }, 'Вам верят газеты и послы', 'Враги больше знают о ваших планах'] },
  { id: 'fair', a: ['Мстительный', 'cong8', { army: 3, support: -3 }, 'Обидеть вас боятся', 'Обиженные ищут друг друга'], b: ['Справедливый', 'v2032', { stability: 4, army: -2 }, 'Споры несут к вам, а не решают ножом', 'Друзья не дождутся поблажек'] },
  { id: 'folk', a: ['Недоступный', '143', { stability: 3, support: -4 }, 'Каждое ваше слово весомо', 'О бедах вы узнаёте последним'], b: ['Близкий к людям', '190', { support: 5, stability: -2 }, 'Вам рассказывают то, о чём молчат чиновники', 'Охране труднее вас беречь'] },
  { id: 'calm', a: ['Вспыльчивый', 'suez3', { army: 3, stability: -3 }, 'Приказы выполняют бегом', 'Плохие новости от вас прячут'], b: ['Терпеливый', 'v3008', { stability: 3, army: -2 }, 'Вас трудно втянуть в чужую игру', 'Терпение принимают за слабость'] }
];
const TRAIT_AT = 40, TRAIT_STRONG = 75;
const axisOf = id => AXES.find(a => a.id === id);
const charNow = () => stateOf('character', () => ({ v: {}, log: [], nick: [], on: {} }));
const charV = (C, id) => C.v[id] || 0;
/* какой полюс уже стал чертой: 'a', 'b' или '' */
const poleOf = n => n <= -TRAIT_AT ? 'a' : n >= TRAIT_AT ? 'b' : '';
function applyCharacter(L, nick, at) {
  const C = charNow();
  (Array.isArray(L) ? L : []).slice(0, 4).forEach(x => {
    const A = x && axisOf(x.axis), d = Math.round(clamp(+(x && x.d) || 0, -30, 30)), why = cut(x && x.why, 160); if (!A || !d || !why) return;
    const was = charV(C, A.id), now = clamp(was + d, -100, 100), p = poleOf(was), q = poleOf(now);
    C.v[A.id] = now; C.log = C.log.concat([{ at, axis: A.id, d, why }]).slice(-60);
    if (p === q) return;
    const back = {}; Object.keys(C.on[A.id] || {}).forEach(k => { back[k] = -C.on[A.id][k]; }); goalBonus(back); delete C.on[A.id];
    if (q) { const t = A[q]; C.on[A.id] = clone(t[2]); goalBonus(t[2]); queueEvent({ t: at, pic: t[1], title: 'О вас говорят: ' + t[0].toLowerCase(), text: why.replace(/([^.!?])$/, '$1.') + ' ' + t[3] + '. ' + t[4] + '.', options: [{ label: 'К характеру', act: 'char' }, { label: 'Продолжить', act: 'look' }] }); }
  });
  if (nick && nick.name) { const n = { name: cut(nick.name, 40), by: cut(nick.by, 60), why: cut(nick.why, 160), at }; C.nick = C.nick.filter(x => x.name.toLowerCase() !== n.name.toLowerCase()).concat([n]).slice(-3); }
}
function characterCtx() {
  const C = charNow();
  return { весы: AXES.map(a => a.id + ' ' + charV(C, a.id) + ' (−100 ' + a.a[0].toLowerCase() + ', +100 ' + a.b[0].toLowerCase() + ')').join('; '), черты: AXES.filter(a => poleOf(charV(C, a.id))).map(a => { const t = a[poleOf(charV(C, a.id))]; return t[0] + ': ' + t[3] + '; ' + t[4]; }), прозвища: C.nick.map(n => n.name + ' (' + n.by + ')'), последние_поступки: C.log.slice(-6).map(x => x.why) };
}
let axisOpen = '';
function viewChar(v) {
  const C = charNow(), w = el('div', 'h-wrap'), l = el('aside', 'h-man'), r = el('div'); w.append(l, r); v.append(w);
  l.append(framed('sarr', 'Измаил Сарр', 'xl'), el('b', 'h-name', 'Измаил Сарр'));
  C.nick.slice().reverse().forEach(n => { const d = el('div', 'h-nick'); d.append(el('b', '', '«' + n.name + '»'), el('small', '', n.by), el('p', '', n.why)); l.append(d); });
  const T = AXES.filter(a => poleOf(charV(C, a.id))).sort((a, b) => Math.abs(charV(C, b.id)) - Math.abs(charV(C, a.id)));
  if (T.length) { const g = el('div', 'h-traits'); T.forEach(a => { const x = charV(C, a.id), t = a[poleOf(x)], d = el('button', 'h-trait'), c = el('span', 'h-tt'); d.type = 'button'; d.onclick = () => { axisOpen = axisOpen === a.id ? '' : a.id; renderLand(); }; c.append(el('b', '', (Math.abs(x) >= TRAIT_STRONG ? 'Очень ' : '') + (Math.abs(x) >= TRAIT_STRONG ? t[0].toLowerCase() : t[0])), effRow(t[2])); d.append(picEl(t[1]), c); g.append(d); }); r.append(g); }
  const s = meHead(r, 'Каким вас делают поступки'), box = el('div', 'h-axes'); s.append(box);
  AXES.forEach(a => {
    const x = charV(C, a.id), p = poleOf(x), on = axisOpen === a.id, d = el('div', 'h-axis' + (on ? ' on' : '')), b = el('button', 'h-row'); b.type = 'button'; b.setAttribute('aria-expanded', on); b.onclick = () => { axisOpen = on ? '' : a.id; renderLand(); };
    const line = el('span', 'h-line'), f = el('i', 'h-fill'), k = el('i', 'h-knob'); f.style.left = Math.min(50, 50 + x / 2) + '%'; f.style.width = Math.abs(x) / 2 + '%'; k.style.left = 50 + x / 2 + '%'; line.append(el('i', 'h-tk l'), el('i', 'h-tk m'), el('i', 'h-tk r'), f, k); if (p) line.classList.add('got');
    b.append(el('span', 'h-pole' + (p === 'a' ? ' got' : ''), a.a[0]), line, el('span', 'h-pole r' + (p === 'b' ? ' got' : ''), a.b[0])); d.append(b);
    if (on) {
      const two = el('div', 'h-two'); ['a', 'b'].forEach(q => { const t = a[q], c = el('div', p === q ? 'got' : ''); c.append(effRow(t[2]), el('p', '', t[3] + '. ' + t[4] + '.')); two.append(c); }); d.append(two);
      const L = C.log.filter(z => z.axis === a.id).slice(-6); if (L.length) { const o = el('ol', 'g-log h-log'); L.reverse().forEach(z => { const li = el('li', z.d < 0 ? 'to-a' : 'to-b'); li.append(el('time', '', fmtDate(z.at)), el('p', '', z.why), el('b', '', z.d < 0 ? '← ' + -z.d : z.d + ' →')); o.append(li); }); d.append(o); }
    }
    box.append(d);
  });
}


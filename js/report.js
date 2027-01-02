/* ===== полный итог хода =====
   После каждого хода у итога (сообщение kind 'sum') появляется rep: что вышло из приказов, что и почему изменилось, как сдвинулись дела правителя.
   Прошлые ходы хранят свой rep, поэтому открываются с тем же итогом. */
/* откуда взялись очки: игра сама записывает, что начислила за ход */
let bonusLed = null, bonusFrom = '';
const ledger = (name, fn) => { bonusFrom = name; try { return fn(); } finally { bonusFrom = ''; } };
function ledAdd(k, d) { if (!bonusLed || !bonusFrom || !d) return; const L = bonusLed[k] = bonusLed[k] || {}; L[bonusFrom] = Math.round(((L[bonusFrom] || 0) + d) * 10) / 10; }
const orderCls = s => /выполняется|исполняется|ид[её]т|отлож|ждём|готов|нет известий|пока нет/i.test(s) ? 'mid' : /сорван|не выполн|не исполн|отказ|провал/i.test(s) ? 'bad' : /выполн|исполн/i.test(s) ? 'ok' : 'mid';
/* приказы, о которых ещё нет окончательного известия: ведущий обязан о них докладывать */
const openOrders = () => (S.orders_log || []).filter(o => o.id && o.cls === 'mid' && goalDays(o.t, S.clock) <= 45);
const openOrdersCtx = () => { const L = openOrders().slice(-10).map(o => ({ id: o.id, приказ: o.text, отдан: o.t.slice(0, 10), сейчас: o.status, известно: o.note || undefined })); return L.length ? L : undefined; };
/* журнал приказов этого хода и новости о прежних */
function ordersReport(ost, upd, at) {
  const now = S.pending.map((o, i) => { const x = ost[i] || {}, st = str(x.status, 40) || 'известий пока нет'; return { id: 'o' + S.turn + '_' + i, text: o.text, t: at, status: st, note: str(x.note, 320), cls: orderCls(st), fx: o.fx }; });
  /* решения, которые сработали сразу, до хода */
  const done = S.done_now || []; S.done_now = [];
  const old = []; (Array.isArray(upd) ? upd : []).slice(0, 12).forEach(u => { const o = u && openOrders().find(q => q.id === u.id), st = u && str(u.status, 40); if (!o || !st || !str(u.note, 320)) return; o.status = st; o.note = str(u.note, 320); o.cls = orderCls(st); o.seen = 0; old.push({ text: o.text, status: st, note: o.note, cls: o.cls, since: o.t }); });
  S.orders_log = (S.orders_log || []).concat(now).slice(-60); return { now: done.concat(now), old };
}
function turnReport(B, r, ord, at, mech) {
  const bw = (B.world_truth && B.world_truth.state) || {}, bk = B.player_known || {}, K = S.player_known, W = S.world_truth.state || {}, items = [], why = r.known_metric_why || {}, add = (ic, t, x, d, go) => items.push({ ic, t: str(t, 90), x: str(x, 320) || undefined, d: d || undefined, go });
  const met = METRICS.map(m => { const a = Math.round((bk.metrics || {})[m.k]), b = Math.round(K.metrics[m.k]), led = Object.entries((bonusLed || {})[m.k] || {}).filter(q => q[1]); return { k: m.k, a, b, why: str(why[m.k], 160) || undefined, led: led.length ? led : undefined }; }).filter(m => m.a !== m.b || m.why);
  const wr = mech && (mech.бои_хода || []).length ? { ev: mech.бои_хода.map(t => String(t).slice(17)).filter((t, i, A) => A.indexOf(t) === i).slice(-9), us: (mech.потери || {}).наши || 0, them: (mech.потери || {}).противника || 0 } : undefined;
  /* цели */
  const G = goalsNow(), bg = bw.goals || {}, bs = bg.side || [];
  [G.main].concat(G.side.filter(s => s.state === 'active')).filter(Boolean).forEach(x => {
    const was = x === G.main ? bg.main && bg.main.id === x.id ? bg.main : null : bs.find(s => s.id === x.id), d = (x.progress || 0) - (was ? was.progress || 0 : 0), L = (x.log || []).filter(l => l.at === at && l.note), n = L.length ? L.map(l => l.note).filter((q, i, A) => A.indexOf(q) === i).slice(-2).join(' ') : '';
    if (d || n) add('star', goalName(x), n, d ? (d > 0 ? '+' : '−') + Math.abs(d) + '%' : '', { cab: 'goals', goal: x === G.main ? '' : x.id });
  });
  (G.past || []).filter(p => p.at === at && (p.state === 'done' || p.state === 'failed')).forEach(p => add('star', p.title, p.note, p.state === 'done' ? 'удалось' : 'сорвалось', { cab: 'goals' }));
  /* ближний круг */
  const C = circleNow(); Object.keys(C.seats).forEach(k => { const c = C.seats[k], l = (c.log || []).filter(l => l.at === at).slice(-1)[0], n = npcOf(c.id); if (l && n) add('group', n.name + ', ' + seatOf(k).t.toLowerCase(), (l.job ? 'Ваше поручение: ' + l.job.replace(/([^.!?])$/, '$1.') + ' ' : '') + l.note, l.ok === true ? 'сделано' : l.ok === false ? 'не вышло' : '', { cab: 'circle', seat: k }); });
  /* личные деньги */
  const P = purseNow(), bp = bw.purse || {}, dm = Math.round((P.sum - (bp.sum || 0)) * 100) / 100, pl = P.log.filter(l => l.at === at).map(l => l.why).filter((q, i, A) => A.indexOf(q) === i).slice(-4);
  if (dm || pl.length) add('treasury', 'Ваши тайные деньги', pl.join('. '), dm ? (dm > 0 ? '+' : '−') + String(Math.abs(dm)).replace('.', ',') + ' млн' : '', { cab: 'purse' });
  /* характер и образ */
  const H = charNow().log.filter(l => l.at === at); if (H.length) add('people', 'Что говорят о вашем характере', H.map(l => { const A = axisOf(l.axis); return l.why.replace(/([^.!?])$/, '$1') + ' (вы стали: ' + A[l.d < 0 ? 'a' : 'b'][0].toLowerCase() + ')'; }).join('. ') + '.', '', { cab: 'char' });
  const I = K.image || {}, il = (I.log || []).filter(l => l.at === at)[0]; if (il) add('seat', 'Верят ли вашему образу', il.why, (il.d > 0 ? '+' : '−') + Math.abs(il.d) + '%', { cab: 'char', sub: 'image' });
  /* дела страны, законы, назначения */
  (K.closed || []).filter(c => c.at === at).forEach(c => add('law', c.title, c.result, 'решено', { tab: 'sit' }));
  (K.courses || []).filter(c => c.upd === at).slice(0, 6).forEach(c => add('law', c.title, c.note, c.status, { course: c.id }));
  const pb = bw.posts || {}, pn = W.posts || {}, pid = v => v && (v.id || v); POSTS.forEach(p => { const a = pid(pb[p.id]), b = pid(pn[p.id]); if (a !== b && (a || b) && (typeof b === 'string' || !b)) add('seat', p.t || p.name || 'Назначение', b && npcOf(b) ? 'Теперь это ' + npcOf(b).name + '.' : 'Место освободилось.', '', { tab: 'people' }); });
  /* другие страны: как стали относиться */
  const F = K.foreign || {}, bf = bk.foreign || {}; Object.keys(F).filter(i => F[i] && F[i].attitude && F[i].attitude !== (bf[i] || {}).attitude).slice(0, 5).forEach(i => add('dip', F[i].name || (typeof landName === 'function' ? landName(i) : i), F[i].note || F[i].attitude, F[i].note ? String(F[i].attitude).slice(0, 40) : '', { land: i }));
  /* война */
  const sh = frontShare(), sb = S.ui.shareBefore; if (sh != null && sb != null && isFinite(sh) && isFinite(sb) && Math.abs(sh - sb) >= .05) add('front', 'Фронт', 'Люди Диа держат ' + String(Math.round(sh * 10) / 10).replace('.', ',') + '% страны. До этого хода было ' + String(Math.round(sb * 10) / 10).replace('.', ',') + '%.', sh < sb ? 'мы продвинулись' : 'мы отступили', { map: 1 });
  return { from: B.clock, orders: ord.now.map(o => ({ text: o.text, status: o.status, note: o.note, cls: o.cls, fx: o.fx })), old: ord.old, met, war: wr, items: items.slice(0, 22) };
}

/* ---------- экран ---------- */
function repGo(g) {
  if (g.cab) { openLand(true, 'cab'); if (g.cab === 'goals') { if (g.goal != null) openGoal(g.goal); } else { cabTab = g.cab; if (g.cab === 'char') charTab = g.sub || 'axes'; if (g.seat) seatOpen = g.seat; renderLand(); } }
  else if (g.course) { openTab('sit'); openCase(g.course); } else if (g.tab) openTab(g.tab); else if (g.land) openLand(true, 'st:' + g.land); else if (g.map) { openChat(false); MapView.focus(-14.4, 14.4, 60); }
}
const repHead = t => el('h6', 'dkh', t);
/* «Решение по событию «…»: …» — игроку важнее само решение */
function repOrder(o) {
  const m = /^Решение по (?:событию|вопросу) «(.+?)»: ([\s\S]+)$/.exec(o.text), d = el('article', 'rp-o ' + o.cls), h = el('div', 'rp-h'); h.append(el('b', '', m ? m[2] : o.text), el('em', '', o.status)); d.append(h);
  if (m) d.append(el('small', '', m[1])); if (o.since) d.append(el('small', '', 'Приказ от ' + fmtDate(o.since).replace(/ \d{4}$/, ''))); d.append(richText('p', o.note || 'Об этом ещё не доложили. Как только станет известно, здесь появится ответ.')); if (o.fx) d.append(effRow(o.fx)); return d;
}
function repParts(R, live) {
  const P = [], part = () => { const s = el('section', 'rp'); P.push(s); return s; }; if (!R) return P;
  if (R.orders.length || R.old.length) { const s = part(); s.append(repHead('Что вышло из ваших приказов')); R.orders.concat(R.old).forEach(o => s.append(repOrder(o))); }
  if (R.war) { const s = part(); s.append(repHead('Что было на фронте')); const g = el('div', 'rp-w'); R.war.ev.forEach(t => g.append(el('p', '', t))); if (R.war.us || R.war.them) g.append(el('small', '', 'Убитых и раненых: у нас ' + R.war.us + ', у противника примерно ' + Math.max(10, Math.round(R.war.them / 10) * 10) + '.')); s.append(g); }
  if (R.met.length) {
    const s = part(); s.append(repHead('Что изменилось в стране')); const g = el('div', 'rp-m'); R.met.forEach(m => {
      const M = METRICS.find(x => x.k === m.k), d = el('div'), i = el('span', 'rp-i'), t = el('div'), n = m.b - m.a, u = M.u.trim() === '%' ? '%' : ' млн'; i.innerHTML = Ic(m.k); const h = el('div', 'rp-h'); h.append(el('b', '', M.l), el('span', 'rp-n', m.k === 'army' && !rulerOut() ? (TroopsUI.moodWord(m.a) === TroopsUI.moodWord(m.b) ? TroopsUI.moodWord(m.b) : TroopsUI.moodWord(m.a) + ' → ' + TroopsUI.moodWord(m.b)) : m.a + ' → ' + m.b + u)); if (n) h.append(el('em', n > 0 ? 'up' : 'dn', (n > 0 ? '+' : '−') + Math.abs(n))); t.append(h);
      if (m.why) t.append(el('p', '', m.why.charAt(0).toUpperCase() + m.why.slice(1).replace(/([^.!?])$/, '$1.'))); if (m.led) t.append(el('small', '', 'В том числе: ' + m.led.map(q => q[0] + ' ' + (q[1] > 0 ? '+' : '−') + String(Math.abs(q[1])).replace('.', ',')).join(', '))); d.append(i, t); g.append(d);
    }); s.append(g);
  }
  if (R.items.length) {
    const s = part(); s.append(repHead('Ваши дела')); R.items.forEach(x => { const b = el(live ? 'button' : 'div', 'rp-x'), i = el('span', 'rp-i'), t = el('div'), h = el('div', 'rp-h'); if (live) { b.type = 'button'; b.onclick = () => repGo(x.go); } i.innerHTML = Ic(x.ic); h.append(el('b', '', x.t)); if (x.d) h.append(el('em', /^\+|удалось|сделано|решено|продвинулись/.test(x.d) ? 'up' : /^−|сорвал|не вышло|отступили/.test(x.d) ? 'dn' : '', x.d)); t.append(h); if (x.x) t.append(el('p', '', x.x)); b.append(i, t); s.append(b); });
  }
  return P;
}
function repBox(R, live) { const d = el('div'); repParts(R, live).forEach(s => d.append(s)); return d; }

/* ---------- почта: всё, что написали Сарру ---------- */
const allMail = () => S.chat.filter(m => m.letter).concat(S.mail || []).sort((a, b) => Date.parse(b.time) - Date.parse(a.time));
function mailTake(L, from, at) {
  (Array.isArray(L) ? L : []).slice(0, 4).forEach(x => { const n = normLetter(x); if (!n || deadName(n.from) || allMail().some(m => m.letter.text === n.text)) return; const id = x.id && aliveNpc(x.id) ? x.id : npcIdByName(n.from) || ''; S.mail = (S.mail || []).concat([{ letter: n, about: str(x.about, 70), npc: id || undefined, time: inPeriod(x.time, from, at) }]).slice(-60); });
}
function mailRow(m) {
  const b = el('button', 'mail' + (m.letterRead ? '' : ' new')), id = letFace(m), t = el('div'), i = el('span', 'mail-i'); b.type = 'button'; i.innerHTML = Ic('courier');
  t.append(el('b', '', m.letter.from), el('span', '', m.about || m.letter.text.replace(/\s+/g, ' ').replace(/^[^.!?,]{0,40}[.!,]\s*/, '').slice(0, 90) + '…')); b.append(id ? framed(id, m.letter.from, 'sm') : i, t, el('em', '', m.door === 'road' ? 'в дороге' : m.door === 'ash' ? 'сожжено' : m.door === 'out' ? 'вы не приняли' : m.door === 'wait' ? (doorOrder(m) ? (doorOrder(m).ok ? 'примете этим ходом' : 'отправите назад') : 'посланец ждёт') : m.answer ? 'вы ответили' : m.letterRead ? 'ждёт ответа' : 'новое')); if (shut(m)) t.lastChild.textContent = m.door === 'road' ? 'Посланец едет к вам, будет ' + fmtDT(m.eta) : m.door === 'ash' ? 'Записки больше нет' : m.door === 'out' ? 'Письмо вернулось нераспечатанным' : 'Принёс письмо для вас'; else if (viaOf(m)) t.firstChild.after(el('small', 'mail-v', viaName(m))); b.disabled = m.door === 'road' || m.door === 'out' || m.door === 'ash'; b.onclick = () => { if (m.door === 'wait') { doorEvent(m, true); } else openLetter(m); }; return b;
}
/* человек написал сам, и Сарр ещё не ответил */
const waiting = () => { const L = []; S.chat.forEach(m => { if (m.kind === 'npc' && m.first && m.thr && aliveNpc(m.thr) && threadOf(m.thr).filter(q => q.kind !== 'sys').slice(-1)[0] === m) L.push(m); }); return L; };
function sayRow(m) {
  const fresh = chatUnread(m.thr) > 0, b = el('button', 'mail' + (fresh ? ' new' : '')), t = el('div'); b.type = 'button'; t.append(el('b', '', m.who), el('span', '', m.text)); b.append(framed(m.thr, m.who, 'sm'), t, el('em', '', fresh ? 'новое' : 'ждёт ответа')); b.onclick = () => talkTo(m.thr); return b;
}
function mailBox(ask) {
  const skip = ask && letterFor(ask), all = allMail(), near = m => m.time > addDays(S.clock, -10), L = all.filter(m => m !== skip && m.door !== 'out' && m.door !== 'ash' && (!m.letterRead || !m.answer && near(m))), W = waiting().filter(near), rows = L.map(m => [m.time, () => mailRow(m)]).concat(W.map(m => [m.time, () => sayRow(m)])).sort((a, b) => Date.parse(b[0]) - Date.parse(a[0])).slice(0, 6);
  if (!rows.length && !all.length) return null; const s = el('section', 'mailbox'); s.append(repHead('Вам пишут')); rows.forEach(r => s.append(r[1]()));
  const old = all.length - L.length - (skip ? 1 : 0); if (old > 0 || !rows.length) { const a = el('button', 'mail-all', 'Все письма: ' + all.length); a.type = 'button'; a.onclick = openMail; s.append(a); } return s;
}
const addDays = (t, n) => new Date(Date.parse(t) + n * 864e5).toISOString();
function openMail() { openWin(box => { box.append(winHead('Письма')); const b = el('div', 'wb maillist'); allMail().forEach(m => b.append(mailRow(m))); box.append(b); }); }
/* прежние партии: письмо Диа, которое игра приписала тому, кто о нём доложил */
function mailMigrate() {
  setTimeout(() => S.chat.concat(S.mail || []).forEach(m => { if (m.letter && !m.door && !m.letterRead && !m.answer && needDoor(m)) m.door = 'wait'; }), 0);
  const first = S.chat.find(m => m.kind === 'disp' && /^Мамаду Диа прислал к нам человека с письмом/.test(m.text || '')); if (first && !first.letter) first.letter = { from: 'Мамаду Диа', text: START_LETTER };
  S.chat.forEach(m => { if (m === first || !m.letter || !/Диа/.test(m.text || '') || !LETTER_RX.test(m.text || '')) return; const w = m.letter.from.split(/\s+/).pop(); if (w && !/Диа/.test(m.letter.from) && String(m.from || '').includes(w)) { delete m.letter; delete m.letterRead; } });
}
/* в сообщении речь о том самом первом письме Диа */
const aboutFirst = m => /Диа/.test(m.text || '') && /конверт|пакет|парламент|ультиматум|письм/i.test(m.text || '') ? S.chat.find(q => isStart(q.letter) && !q.answer && q !== m) : null;

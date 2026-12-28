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

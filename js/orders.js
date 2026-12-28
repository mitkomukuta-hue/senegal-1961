'use strict';
/* ============================================================
   orders.js — раздел «Приказы»: кому, что сделать, где или кого,
   к какому сроку. Из выбранного складывается текст на бланке; его
   можно править или написать целиком самому. Ниже — что уйдёт со
   следующим ходом и чем кончились прежние приказы.
   Что вышло из приказа, решает ведущий: здесь только текст.
   В фигурных скобках — чего не хватает: place, person, cand, country, post, sum.
   ============================================================ */
const DEPTS = [
  { id: 'army', t: 'Армия', ic: 'mil', pre: 'Армии: ', post: 'staff', acts: [
    ['Наступать', 'наступать, цель: {place}'], ['Удерживать', 'удерживать рубеж: {place}. Без приказа не отходить'], ['Перебросить', 'перебросить часть сил, куда: {place}'], ['Укрепиться', 'строить укрепления, место: {place}'], ['Разведать боем', 'провести разведку боем, место: {place}'], ['Окружить', 'отрезать дороги и окружить: {place}'], ['Дать отдых', 'дать частям отдых и подвезти снабжение'], ['Набрать солдат', 'набрать и обучить новых солдат']] },
  { id: 'order', t: 'Порядок', ic: 'police', pre: 'Полиции: ', post: 'police', acts: [
    ['Арестовать', 'арестовать: {person}'], ['Освободить', 'освободить из-под стражи: {person}'], ['Охранять', 'усилить охрану: {place}'], ['Комендантский час', 'ввести комендантский час: {place}'], ['Разоружить дружины', 'забрать оружие у дружин: {place}'], ['Не трогать людей', 'не разгонять людей силой: {place}']] },
  { id: 'intel', t: 'Разведка', ic: 'intel', pre: 'Разведке: ', post: 'intel', acts: [
    ['Следить', 'тайно следить за человеком: {person}'], ['Узнать обстановку', 'узнать, что происходит на месте: {place}'], ['Завербовать', 'завербовать кого-нибудь рядом с человеком: {person}'], ['Проверить деньги', 'проверить, откуда деньги у человека: {person}'], ['Узнать о стране', 'узнать, что задумало правительство: {country}'], ['Пустить слух', 'пустить слух: ']] },
  { id: 'money', t: 'Казна', ic: 'treasury', pre: 'Казначейству: ', post: 'fin', acts: [
    ['Выдать жалованье', 'выдать жалованье: {sum}. Кому: солдатам и чиновникам'], ['Выделить деньги', 'выделить {sum}. На что: '], ['Найти заём', 'найти заём: {sum}'], ['Пересчитать казну', 'пересчитать казну и доложить настоящую цифру'], ['Сократить расходы', 'сократить расходы. На чём: '], ['Изменить налог', 'изменить налог. Как: ']] },
  { id: 'dip', t: 'Дипломатия', ic: 'dip', pre: 'МИД: ', post: 'for', acts: [
    ['Отправить письмо', 'отправить письмо правительству: {country}. Содержание: '], ['Предложить встречу', 'предложить встречу, страна: {country}'], ['Добиться признания', 'добиться признания нашей власти, страна: {country}'], ['Попросить помощь', 'попросить помощь, страна: {country}. Какую: '], ['Начать переговоры', 'начать переговоры с человеком: {person}'], ['Выслать', 'выслать из страны: {person}']] },
  { id: 'staff', t: 'Назначения', ic: 'seat', pre: '', post: 'sec', acts: [
    ['Назначить', 'Назначить: {cand}. Должность: {post}'], ['Снять с должности', 'Снять с должности: {cand}'], ['Повысить в звании', 'Повысить в звании: {cand}'], ['Наградить', 'Наградить: {cand}. За что: '], ['Отправить в поездку', 'Отправить: {cand}. Куда: {place}']] },
  { id: 'folk', t: 'Народ', ic: 'speak', pre: '', post: 'inf', acts: [
    ['Выступить по радио', 'Моё выступление по радио. О чём: '], ['Приехать к людям', 'Моя поездка к людям, место: {place}'], ['Раздать продовольствие', 'Раздать продовольствие, место: {place}'], ['Открыть школы и больницы', 'Открыть школы и больницы, место: {place}'], ['Объявить амнистию', 'Объявить амнистию. Кому: '], ['Издать закон', 'Издать закон. О чём: ']] },
  { id: 'net', t: "L'Unité", ic: 'unite', pre: 'Людям сети, тайно: ', who: 'mariam', acts: [
    ['Передать Старику', 'передать Старику: '], ['Спрятать или вывезти', 'спрятать или вывезти человека: {person}'], ['Достать оружие', 'достать оружие и доставить, место: {place}'], ['Узнать через своих', 'узнать через своих людей, место: {place}'], ['Собрать совет', 'передать Большому совету, что я прошу собраться. О чём: '], ['Дать денег', 'взять из кассы сети: {sum}. На что: ']] }
];
/* Сарр свергнут: государство его не слушает, остаются верные люди */
const DEPTS_OUT = [
  { id: 'army', t: 'Верные офицеры', ic: 'mil', pre: 'Верным офицерам: ', acts: [['Собрать людей', 'собрать верных людей, место: {place}'], ['Занять', 'занять: {place}'], ['Привлечь', 'переманить на нашу сторону: {person}'], ['Ждать', 'не выступать до моего знака']] },
  { id: 'net', t: "L'Unité", ic: 'unite', pre: 'Людям сети: ', who: 'mariam', acts: [['Спрятать меня', 'найти мне укрытие, место: {place}'], ['Оружие', 'достать оружие и доставить, место: {place}'], ['Деньги', 'дать денег: {sum}'], ['Вывезти', 'вывезти человека: {person}']] },
  { id: 'folk', t: 'Сторонники', ic: 'support', pre: 'Сторонникам в городах: ', acts: [['Поднять улицу', 'вывести людей на улицы, место: {place}'], ['Забастовка', 'начать забастовку, место: {place}'], ['Листовки', 'распространить моё обращение. О чём: ']] },
  { id: 'dip', t: 'За границу', ic: 'dip', pre: 'Посланнику за границу: ', acts: [['Попросить убежище', 'попросить убежище, страна: {country}'], ['Попросить помощь', 'попросить помощь, страна: {country}']] },
  { id: 'guard', t: 'Переезд', ic: 'place', pre: 'Моя охрана: ', who: 'sylla', acts: [['Переехать', 'перевезти меня, место: {place}'], ['Сменить укрытие', 'сменить укрытие сегодня ночью']] }
];
const depts = () => rulerOut() ? DEPTS_OUT : DEPTS;
const SLOT = { place: 'где', person: 'кого', cand: 'кого', country: 'страна', post: 'должность', sum: 'сколько' };
/* dep пусто — общий приказ: кто исполнит, решит штаб; to — человек, которому Сарр поручил лично */
let OB = null, ordTab = 'new';
const newOB = d => ({ dep: d || '', to: '', act: -1, v: {}, term: '', text: '', own: false });
const depOf = () => depts().find(x => x.id === OB.dep) || null;
const obPre = () => OB.to && npcOf(OB.to) ? npcOf(OB.to).name + ': ' : depOf() ? depOf().pre : '';
function obText() {
  const D = depOf(), A = D && D.acts[OB.act]; if (!A) return obPre();
  let t = obPre() + A[1].replace(/\{(\w+)\}/g, (m, k) => OB.v[k] || '…'); const open = /: $/.test(t); if (!open && !/[.!?]$/.test(t)) t += '.';
  return t + (OB.term && !open ? ' Срок: ' + OB.term + '.' : '');
}
function placeItems() {
  const own = [], seen = new Set(), add = (L, g, n, s) => { n = String(n || '').split(':')[0].split(' · ')[0].trim(); if (n.length > 2 && !seen.has(n)) { seen.add(n); L.push({ v: n, t: n, s, g }); } };
  Object.values((S.player_known.map.political || {}).markers || {}).forEach(m => { if (m && m.name && ['capital', 'city', 'garrison', 'hq', 'post', 'outpost', 'crossing', 'base'].includes(m.kind) && m.lon > -17.8 && m.lon < -11.2 && m.lat > 12.2 && m.lat < 16.8) add(own, 'Города и посты', m.name, (m.controller || m.status) === 'enemy' ? 'у противника' : ''); });
  ((GEO_DATA || {}).regions || []).forEach(r => add(own, 'Области', r.name));
  const af = []; if (typeof AFRICA_CITIES !== 'undefined') AFRICA_CITIES.forEach(c => add(af, 'Африка', c[0])); return own.sort((a, b) => a.g === b.g ? a.t.localeCompare(b.t, 'ru') : a.g < b.g ? -1 : 1).concat(af);
}
function slotItems(k) {
  if (k === 'place') return placeItems();
  if (k === 'person') return Object.keys(S.world_truth.npcs).filter(id => aliveNpc(id)).map(id => Object.assign(personItem(id), { v: npcOf(id).name }));
  if (k === 'cand') return candidates().map(id => Object.assign(personItem(id), { v: npcOf(id).name, id }));
  if (k === 'country') return chatList().filter(c => c.grp === 'state').map(c => ({ v: c.name, t: c.name, pic: () => flagEl(c.id.slice(2)) || el('i', 'flg none') })).concat(['FRA', 'GBR', 'USA', 'SUN', 'RUS', 'MLI', 'GIN', 'PRT', 'EGY', 'DZA', 'NGA', 'LBR', 'ETH', 'CHN'].filter(i => MapView.countryGeom && MapView.countryGeom(i)).map(i => ({ v: ctyName(i), t: ctyName(i), pic: () => flagEl(i) || el('i', 'flg none') }))).filter((x, i, L) => L.findIndex(y => y.v === x.v) === i);
  if (k === 'post') return POSTS.map(p => ({ v: p.who, t: p.who.charAt(0).toUpperCase() + p.who.slice(1), s: postHolder(p.id) ? npcOf(postHolder(p.id)).name : 'пусто' }));
  return [1, 2, 3, 5, 8, 10, 15, 20].map(n => ({ v: n + ' млн франков', t: n + ' млн франков' }));
}
const freshOrders = () => (S.orders_log || []).filter(o => !o.seen && o.note);
function renderOrders(v) {
  if (!OB || OB.dep && !depOf()) OB = newOB();
  const nav = el('nav', 'ptabs'), n = freshOrders().length; v.append(nav);
  [['new', 'Новый приказ', 'order', 0], ['done', 'Что вышло', 'sum', n]].forEach(([k, l, ic, c]) => { const b = el('button', k === ordTab ? 'on' : ''); b.type = 'button'; b.innerHTML = Ic(ic); b.append(el('span', '', l)); if (c && k !== ordTab) b.append(el('span', 'ub', String(c))); b.onclick = () => { ordTab = k; renderStaff(); }; nav.append(b); });
  (ordTab === 'done' ? viewDone : viewNew)(v);
}
/* сверху бланк: на нём можно сразу написать любой приказ. Ниже готовые приказы, потом то, что уже подписано */
function viewNew(v) {
  const D = depOf(), A = D && D.acts[OB.act], redraw = () => { if (!OB.own) OB.text = obText(); renderStaff(true); }; if (!OB.own) OB.text = obText();
  const P = el('div', 'obl'); v.append(P);
  /* кто исполнит */
  const who = OB.to || (D ? D.who || (D.post && (postHolder(D.post) || (D.id === 'order' && postHolder('int')))) : ''), h = el('div', 'obh'), c = el('button', 'obw'), t = el('span'); c.type = 'button'; P.append(h); h.append(c);
  if (who && aliveNpc(who)) { c.append(framed(who, npcOf(who).name, 'sm')); t.append(el('small', '', 'Исполнит'), el('b', '', npcOf(who).name)); } else { const f = el('span', 'frame sm'), m = el('span', 'mat'); m.innerHTML = Ic(D ? 'seat' : 'people'); f.append(m); c.append(f); t.append(el('small', '', 'Исполнит'), el('b', '', D ? 'Министр не назначен' : 'Кого выберет штаб')); }
  c.append(t, el('em', '', 'Сменить')); c.onclick = e => { e.stopPropagation(); const L = Object.keys(S.world_truth.npcs).filter(id => aliveNpc(id) && ['own', 'net'].includes(grpOf(id))).map(personItem); pickList(c, 'Кто исполнит', [{ v: '', t: 'Кого выберет штаб', s: 'общий приказ', pic: () => { const f = el('span', 'cf'); f.innerHTML = Ic('people'); return f; } }].concat(L), id => { const was = obPre(), body = OB.text.startsWith(was) ? OB.text.slice(was.length) : OB.text; OB.to = id; if (!id && OB.act < 0) OB.dep = ''; if (OB.own) OB.text = obPre() + body; redraw(); $('#ordin').focus(); }); };
  const ks = A ? [...new Set((A[1].match(/\{(\w+)\}/g) || []).map(x => x.slice(1, -1)))] : [];
  if (A) {
    const s = el('div', 'slots'); P.append(s);
    ks.forEach(k => { const b = el('button', 'slot' + (OB.v[k] ? '' : ' empty'), OB.v[k] || (SLOT[k].charAt(0).toUpperCase() + SLOT[k].slice(1) + '?')); b.type = 'button'; b.onclick = e => { e.stopPropagation(); pickList(b, A[0], slotItems(k), x => { OB.v[k] = x; OB.own = false; redraw(); $('#ordin').focus(); }); }; s.append(b); });
    ['сегодня', 'за неделю', 'за месяц'].forEach(t => { const b = el('button', 'term' + (OB.term === t ? ' on' : ''), t); b.type = 'button'; b.onclick = () => { OB.term = OB.term === t ? '' : t; OB.own = false; redraw(); }; s.append(b); });
  }
  const i = el('textarea'); i.id = 'ordin'; i.rows = 3; i.maxLength = 240; i.value = OB.text; i.placeholder = 'Напишите своими словами, что нужно сделать'; i.setAttribute('aria-label', 'Текст приказа');
  const go = el('button', 'act main', 'Подписать'); go.type = 'button';
  const chk = () => { go.disabled = busy || S.pending.length >= 12 || i.value.trim().length < 4 || i.value.trim() === obPre().trim() || /…/.test(i.value); };
  i.oninput = () => { OB.own = true; OB.text = i.value; chk(); }; i.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (!go.disabled) go.click(); } };
  go.onclick = () => {
    const t = i.value.trim(); if (!addOrder(t)) return; flyPaper(go.closest('.obf').parentElement, $('#stabs [data-t=orders]'));
    /* назначение помнит, о ком и о каком посте речь: пустое кресло в пирамиде покажет, что приказ подписан */
    const c = OB.v.cand && Object.keys(S.world_truth.npcs).find(id => npcOf(id).name === OB.v.cand), p = POSTS.find(x => x.who === OB.v.post); if (c && p) Object.assign(S.pending[S.pending.length - 1], { post: p.id, cand: c });
    OB = newOB(); save(); redraw();
  };
  const f = el('div', 'obf'); f.append(go, el('span', 'sign', 'И. Сарр')); P.append(i, f); chk();
  /* подписано и ждёт хода */
  if (S.pending.length) {
    const a = el('section', 'oq'); v.append(a); a.append(el('h6', 'dkh', 'Уйдут со следующим ходом'));
    S.pending.forEach((o, k) => {
      const r = el('div', 'qrow'), t = el('button', 'qt', o.text); t.type = 'button'; t.title = 'Изменить'; t.onclick = () => { S.pending.splice(k, 1); OB = Object.assign(newOB(), { text: o.text, own: true }); save(); renderStaff(); $('#ordin').focus(); };
      const x = el('button', 'qx', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Отменить приказ'); x.onclick = () => { S.pending.splice(k, 1); save(); renderStaff(true); }; r.append(el('span', 'qn', String(k + 1)), t, x); a.append(r);
    });
    if (S.pending.length > (renderOrders.n || 0) && a.lastChild) a.lastChild.classList.add('fresh');
  }
  renderOrders.n = S.pending.length;
  /* готовые приказы: раздел и кнопка складывают текст на бланке */
  const R = el('section', 'ordy'); v.append(R); R.append(el('h6', 'dkh', 'Готовые приказы')); const dn = el('div', 'odeps'), open = D || depts().find(d => d.id === viewNew.dep) || depts()[0]; R.append(dn);
  depts().forEach(d => { const b = el('button', d.id === open.id ? 'on' : ''); b.type = 'button'; b.innerHTML = Ic(d.ic); b.append(el('span', '', d.t)); b.onclick = () => { viewNew.dep = d.id; if (OB.act >= 0 || !OB.text.trim() || OB.text.trim() === obPre().trim()) OB = newOB(); redraw(); }; dn.append(b); });
  const L = el('div', 'oacts'); R.append(L);
  open.acts.forEach((a, i) => { const b = el('button', D === open && i === OB.act ? 'on' : '', a[0]); b.type = 'button'; b.onclick = () => { const t = OB.term, to = OB.to; viewNew.dep = open.id; OB = Object.assign(newOB(open.id), { act: i, term: t, to }); redraw(); $('#sview').scrollTop = 0; const f = $('.obl .slot.empty'); if (f) f.click(); else $('#ordin').focus(); }; L.append(b); });
  /* особые приказы от ведущего: только пока к месту */
  ((S.player_known.special || []).filter(x => x.dep === open.id)).forEach(x => { const b = el('button', 'spec' + (OB.own && OB.text === open.pre + x.text ? ' on' : ''), x.t); b.type = 'button'; b.onclick = () => { viewNew.dep = open.id; OB = Object.assign(newOB(open.id), { text: open.pre + x.text, own: true }); redraw(); $('#sview').scrollTop = 0; $('#ordin').focus(); }; L.append(b); });
}
/* чем кончились приказы: сначала те, что ещё в работе, потом законченные по дням */
function viewDone(v) {
  const all = (S.orders_log || []).slice(-40).reverse(), W = all.filter(o => o.cls === 'mid' && o.id), E = all.filter(o => !W.includes(o)); if (!all.length) return v.append(el('p', 'oempty', 'Вы ещё не отдавали приказов.'));
  const row = o => { const d = repOrder(Object.assign({}, o, { since: W.includes(o) ? o.t : undefined })); if (!o.seen && o.note) { d.classList.add('isnew'); o.seen = 1; } return d; };
  if (W.length) { v.append(el('h6', 'dkh', 'Ещё в работе')); W.forEach(o => v.append(row(o))); }
  if (E.length) { v.append(el('h6', 'dkh', 'Закончены')); let day = ''; E.forEach(o => { const d = String(o.t).slice(0, 10); if (d !== day) { v.append(el('div', 'oday', fmtDate(o.t))); day = d; } v.append(row(o)); }); }
}
/* черновик приказа с карты, из окна войны или из «Политики» */
function writeOrder(text) {
  closeWin(); const d = depts().find(x => x.pre && String(text || '').startsWith(x.pre.trim())); OB = Object.assign(newOB(d ? d.id : ''), { text: text || '', own: !!text }); ordTab = 'new';
  openTab('orders'); const i = $('#ordin'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
}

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
let OB = null;
const newOB = d => ({ dep: d || depts()[0].id, act: -1, v: {}, term: '', text: '', own: false });
function obText() {
  const D = depts().find(x => x.id === OB.dep), A = D && D.acts[OB.act]; if (!A) return D ? D.pre : '';
  let t = D.pre + A[1].replace(/\{(\w+)\}/g, (m, k) => OB.v[k] || '…'); const open = /: $/.test(t); if (!open && !/[.!?]$/.test(t)) t += '.';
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
function renderOrders(v) {
  if (!OB || !depts().some(d => d.id === OB.dep)) OB = newOB();
  const D = depts().find(d => d.id === OB.dep), redraw = () => { if (!OB.own) OB.text = obText(); renderStaff(true); };
  if (!OB.own) OB.text = obText();
  /* кому */
  const nav = el('div', 'odeps'); v.append(nav);
  depts().forEach(d => { const b = el('button', d.id === OB.dep ? 'on' : ''); b.type = 'button'; b.innerHTML = Ic(d.ic); b.append(el('span', '', d.t)); b.onclick = () => { OB = newOB(d.id); redraw(); }; nav.append(b); });
  const G = el('div', 'obuild'); v.append(G);
  /* что сделать */
  const L = el('div', 'oacts'); G.append(L); D.acts.forEach((a, i) => { const b = el('button', i === OB.act ? 'on' : '', a[0]); b.type = 'button'; b.onclick = () => { const t = OB.term; OB = Object.assign(newOB(D.id), { act: i, term: t }); redraw(); const f = $('.obl .slot.empty'); if (f) f.click(); else $('#ordin').focus(); }; L.append(b); });
  /* особые приказы от ведущего: только пока к месту */
  ((S.player_known.special || []).filter(x => x.dep === D.id)).forEach(x => { const b = el('button', 'spec' + (OB.own && OB.text === D.pre + x.text ? ' on' : ''), x.t); b.type = 'button'; b.onclick = () => { OB = Object.assign(newOB(D.id), { text: D.pre + x.text, own: true }); redraw(); $('#ordin').focus(); }; L.append(b); });
  /* бланк */
  const P = el('div', 'obl'); G.append(P);
  const who = D.who || (D.post && (postHolder(D.post) || (D.id === 'order' && postHolder('int')))), h = el('div', 'obh'); P.append(h);
  if (who && aliveNpc(who)) { h.append(framed(who, npcOf(who).name, 'sm')); const t = el('span'); t.append(el('small', '', 'Исполнит'), el('b', '', npcOf(who).name)); h.append(t); h.classList.add('click'); h.onclick = () => talkTo(who); }
  else if (D.post) { const f = el('span', 'frame sm'), m = el('span', 'mat'); m.innerHTML = Ic('seat'); f.append(m); const t = el('span'); t.append(el('small', '', 'Исполнит'), el('b', '', 'министр не назначен')); h.append(f, t); }
  const A = D.acts[OB.act], ks = A ? [...new Set((A[1].match(/\{(\w+)\}/g) || []).map(x => x.slice(1, -1)))] : [];
  if (A) {
    const s = el('div', 'slots'); P.append(s);
    ks.forEach(k => { const b = el('button', 'slot' + (OB.v[k] ? '' : ' empty'), OB.v[k] || (SLOT[k].charAt(0).toUpperCase() + SLOT[k].slice(1) + '?')); b.type = 'button'; b.onclick = e => { e.stopPropagation(); pickList(b, A[0], slotItems(k), x => { OB.v[k] = x; OB.own = false; redraw(); $('#ordin').focus(); }); }; s.append(b); });
    ['сегодня', 'за неделю', 'за месяц'].forEach(t => { const b = el('button', 'term' + (OB.term === t ? ' on' : ''), t); b.type = 'button'; b.onclick = () => { OB.term = OB.term === t ? '' : t; OB.own = false; redraw(); }; s.append(b); });
  }
  const i = el('textarea'); i.id = 'ordin'; i.rows = 4; i.maxLength = 240; i.value = OB.text; i.placeholder = 'Кому, что сделать и к какому сроку'; i.setAttribute('aria-label', 'Текст приказа');
  const go = el('button', 'act main', 'Подписать'); go.type = 'button';
  const chk = () => { go.disabled = busy || S.pending.length >= 12 || i.value.trim().length < 4 || i.value.trim() === D.pre.trim() || /…/.test(i.value); };
  i.oninput = () => { OB.own = true; OB.text = i.value; chk(); }; i.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (!go.disabled) go.click(); } };
  go.onclick = () => {
    const t = i.value.trim(); if (!addOrder(t)) return; flyPaper(go.closest('.obf').parentElement, $('#stabs [data-t=orders]'));
    /* назначение помнит, о ком и о каком посте речь: пустое кресло в пирамиде покажет, что приказ подписан */
    const c = OB.v.cand && Object.keys(S.world_truth.npcs).find(id => npcOf(id).name === OB.v.cand), p = POSTS.find(x => x.who === OB.v.post); if (c && p) Object.assign(S.pending[S.pending.length - 1], { post: p.id, cand: c });
    OB = newOB(D.id); save(); redraw();
  };
  const f = el('div', 'obf'); f.append(go, el('span', 'sign', 'И. Сарр')); P.append(i, f); chk();
  /* уйдут со следующим ходом | чем кончились прежние */
  const W = el('div', 'ocols'), a = el('section'), b = el('section'); v.append(W); W.append(a, b);
  a.append(el('h6', 'pgh', 'Уйдут со следующим ходом')); if (!S.pending.length) a.append(el('p', 'oempty', 'Пока ни одного.'));
  S.pending.forEach((o, k) => {
    const r = el('div', 'qrow'), t = el('button', 'qt', o.text); t.type = 'button'; t.title = 'Изменить'; t.onclick = () => { S.pending.splice(k, 1); OB = Object.assign(newOB(OB.dep), { text: o.text, own: true }); save(); renderStaff(); $('#ordin').focus(); };
    const x = el('button', 'qx', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Отменить приказ'); x.onclick = () => { S.pending.splice(k, 1); save(); renderStaff(true); }; r.append(el('span', 'qn', String(k + 1)), t, x); a.append(r);
  });
  if (S.pending.length > (renderOrders.n || 0) && a.lastChild) a.lastChild.classList.add('fresh'); renderOrders.n = S.pending.length;
  const log = (S.orders_log || []).slice(-40).reverse(); b.append(el('h6', 'pgh', 'Чем кончились прежние')); if (!log.length) b.append(el('p', 'oempty', 'Вы ещё не отдавали приказов.'));
  let day = ''; log.forEach(o => { const d = String(o.t).slice(0, 10); if (d !== day) { b.append(el('div', 'oday', fmtDate(o.t))); day = d; } const c = el('div', 'olog ' + (o.cls || 'mid')); c.append(el('em', '', o.status), el('p', '', o.text)); if (o.note) c.append(el('small', '', o.note)); b.append(c); });
}
/* черновик приказа с карты, из окна войны или из «Политики» */
function writeOrder(text) {
  closeWin(); const d = depts().find(x => x.pre && String(text || '').startsWith(x.pre.trim())); OB = Object.assign(newOB(d ? d.id : OB && OB.dep), { text: text || '', own: !!text });
  if (!depts().some(x => x.id === OB.dep)) OB.dep = depts()[0].id;
  openTab('orders'); const i = $('#ordin'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
}

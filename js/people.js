'use strict';
/* ============================================================
   people.js — раздел «Люди»: пирамида власти, пирамида сети,
   противник, заграница, совещания; назначение на пустой пост;
   карточка собеседника рядом с разговором.
   Должности берутся из cast.js (POSTS) и world_truth.state.posts.
   ============================================================ */
const npcOf = id => (S.world_truth.npcs || {})[id];
const aliveNpc = id => { const n = npcOf(id); return !!n && !n.hidden && n.alive !== false && n.status !== 'мёртв'; };
/* портрет в рамке: двойной кант и ровное поле, без картинки за спиной */
function framed(id, name, cls) {
  const f = el('span', 'frame ' + (cls || '')), real = REAL_PHOTO[id], src = real ? real[0] : cutoutFor(id), m = el('span', 'mat');
  if (src) { const im = el('img'); im.alt = ''; im.src = src; im.onerror = () => { im.remove(); m.append(el('b', '', initials(name))); }; m.append(im); if (real) { m.classList.add('real'); f.title = real[1]; } }
  else { const fl = PERSON_ISO[id] && flagEl(PERSON_ISO[id]); m.append(fl || el('b', '', initials(name))); if (fl) m.classList.add('isfl'); }
  f.append(m); return f;
}
/* плитка человека в пирамиде: портрет, имя, чем занят */
function pTile(id, o) {
  o = o || {}; const n = id === 'sarr' ? { name: 'Измаил Сарр' } : npcOf(id) || { name: o.name || '' };
  const b = el('button', 'pt ' + (o.cls || '')); b.type = 'button'; b.append(framed(id, n.name));
  const t = el('span', 'ptx'); if (o.post) t.append(el('em', '', o.post)); t.append(el('b', '', n.name)); if (o.sub) t.append(el('small', '', o.sub)); b.append(t);
  const can = id !== 'sarr' && aliveNpc(id); if (can) { b.onclick = () => talkTo(id); const u = chatUnread(id); if (u) b.append(el('span', 'ub', String(u))); }
  else if (id === 'sarr') b.onclick = () => openLand(true); else b.disabled = true;
  return b;
}
/* пустое кресло: щелчок — выбрать, кого назначить */
function emptyPost(p) {
  const w = S.pending.find(o => o.post === p.id), b = el('button', 'pt vac' + (w ? ' wait' : '')); b.type = 'button';
  const f = el('span', 'frame'), m = el('span', 'mat'); m.innerHTML = Ic('seat'); f.append(m); b.append(f);
  const t = el('span', 'ptx'); t.append(el('em', '', p.t)); if (w) t.append(el('b', '', npcOf(w.cand) ? npcOf(w.cand).name : ''), el('small', '', 'приказ подписан')); else t.append(el('b', '', 'Назначить')); b.append(t);
  b.onclick = () => pickPerson(b, p.who.charAt(0).toUpperCase() + p.who.slice(1), candidates(), id => { S.pending = S.pending.filter(o => o.post !== p.id); if (addOrder('Назначить: ' + npcOf(id).name + '. Должность: ' + p.who + '.')) Object.assign(S.pending[S.pending.length - 1], { post: p.id, cand: id }); save(); renderStaff(true); if (landOpen()) renderLand(); });
  return b;
}
/* кого можно назначить: свои люди и сеть в Сенегале; сначала те, у кого нет поста */
const inCountry = id => !/Бамако|Аккра|Марсель|Лагос|Абиджан|Конакри|Франци|Ницц/.test((npcOf(id) || {}).location || '');
function candidates() {
  return Object.keys(S.world_truth.npcs || {}).filter(id => aliveNpc(id) && ['own', 'net'].includes(grpOf(id)) && inCountry(id) && (npcOf(id) || {}).faction !== 'семья')
    .sort((a, b) => postsOf(a).length - postsOf(b).length);
}
/* всплывающий список с поиском: люди, места, страны, должности */
function pickList(anchor, title, items, cb) {
  document.querySelectorAll('.spick').forEach(x => x.remove());
  const m = el('div', 'spick'); m.append(el('b', 'sph', title)); const q = el('input'); q.placeholder = 'Поиск'; if (items.length > 9) m.append(q);
  const L = el('div', 'spl'); m.append(L);
  const draw = () => { L.textContent = ''; const s = q.value.trim().toLowerCase(); let g = ''; items.filter(x => !s || (x.t + ' ' + (x.s || '')).toLowerCase().includes(s)).slice(0, 80).forEach(x => {
    if (x.g && x.g !== g) { g = x.g; L.append(el('i', 'spg', g)); }
    const b = el('button'); b.type = 'button'; if (x.pic) b.append(x.pic()); const t = el('span'); t.append(el('b', '', x.t)); if (x.s) t.append(el('small', '', x.s)); b.append(t); b.onclick = e => { e.stopPropagation(); m.remove(); cb(x.v, x.t); }; L.append(b); }); if (!L.children.length) L.append(el('p', '', 'Не нашлось')); };
  q.oninput = draw; draw(); document.body.append(m);
  const r = anchor.getBoundingClientRect(), H = m.offsetHeight, W = m.offsetWidth;
  m.style.left = Math.max(8, Math.min(innerWidth - W - 8, r.left)) + 'px'; m.style.top = (r.bottom + 6 + H > innerHeight ? Math.max(8, r.top - H - 6) : r.bottom + 6) + 'px';
  if (q.isConnected) q.focus();
  setTimeout(() => { const off = e => { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('mousedown', off, true); } }; document.addEventListener('mousedown', off, true); }, 0);
}
const personItem = id => ({ v: id, t: npcOf(id).name, s: npcOf(id).role, pic: () => avatar({ id, name: npcOf(id).name }) });
function pickPerson(anchor, title, ids, cb) { pickList(anchor, title, ids.map(personItem), cb); }

let peopleTab = 'power';
function renderPeople(v) {
  const T = [['power', rulerOut() ? 'Ваши люди' : 'Власть', 'stability'], ['net', "Сеть L'Unité", 'unite'], ['enemy', 'Противник', 'war'], ['world', 'Заграница', 'world'], ['meet', 'Совещания', 'group']];
  const nav = el('nav', 'ptabs'); v.append(nav);
  const un = k => chatList().reduce((a, c) => a + ((k === 'power' ? c.grp === 'own' : k === 'net' ? c.grp === 'net' : k === 'enemy' ? c.grp === 'enemy' : k === 'world' ? c.grp === 'foreign' || c.grp === 'state' : c.id === '' || c.grp === 'group') ? chatUnread(c.id) : 0), 0);
  T.forEach(([k, l, ic]) => { const b = el('button', k === peopleTab ? 'on' : ''); b.type = 'button'; b.innerHTML = Ic(ic); b.append(el('span', '', l)); const n = un(k); if (n) b.append(el('span', 'ub', String(n))); b.onclick = () => { peopleTab = k; renderStaff(); }; nav.append(b); });
  ({ power: rulerOut() ? viewLoyal : viewPower, net: viewNet, enemy: viewEnemy, world: viewAbroad, meet: viewMeet })[peopleTab](v);
}
const tier = (v, cls, title, cap) => { if (title) v.append(el('h6', 'pgh', title)); const d = el('div', 'tier ' + (cls || '')); if (cap) d.append(el('span', 'cap', cap)); v.append(d); return d; };
const roleShort = id => String((npcOf(id) || {}).role || '').replace(/^.*?;\s*/, '');
/* Сарр → ближний круг → министерства → войска → остальные */
function viewPower(v) {
  initPosts(S.world_truth);
  const py = el('div', 'pyr'); v.append(py); const used = new Set(), act = (S.world_truth.state || {}).acting || [];
  tier(py, 't0').append(pTile('sarr', { cls: 'big', sub: rulerTitle() }));
  [1, 2].forEach(r => { const d = tier(py, 't' + r, '', r === 1 ? 'Ближний круг' : 'Министерства'); POSTS.filter(p => p.row === r).forEach(p => { const id = postHolder(p.id); if (id) used.add(id); d.append(id ? pTile(id, { post: p.t, sub: act.includes(p.id) ? 'временно' : '' }) : emptyPost(p)); }); });
  const own = Object.keys(S.world_truth.npcs).filter(id => aliveNpc(id) && grpOf(id) === 'own' && !used.has(id));
  const mil = own.filter(id => /командир|командующ/i.test(npcOf(id).role || '')), kin = own.filter(id => npcOf(id).faction === 'семья'), rest = own.filter(id => !mil.includes(id) && !kin.includes(id));
  [['Войска', mil], ['Без должности', rest], ['Семья', kin]].forEach(([t, L]) => { if (L.length) { const d = tier(v, 'row', t); L.forEach(id => d.append(pTile(id, { sub: roleShort(id) }))); } });
}
/* Сарр свергнут: пирамиды власти у него нет, есть те, кто с ним */
function viewLoyal(v) { const d = tier(v, 'row'); Object.keys(S.world_truth.npcs).filter(id => aliveNpc(id) && grpOf(id) === 'own').forEach(id => d.append(pTile(id, { sub: roleShort(id) }))); }
/* глава → Сарр → Большой совет → филиалы */
function viewNet(v) {
  const H = ((S.hidden_world || {}).lunite) || {}, py = el('div', 'pyr net'), used2 = new Set(['sekou_ba', 'mariam', 'fatouma']); v.append(py);
  const h = tier(py, 't0'); if (aliveNpc('sekou_ba')) h.append(pTile('sekou_ba', { cls: 'big', post: 'Глава сети' })); else { const b = el('div', 'pt big vac'); const f = el('span', 'frame'), m = el('span', 'mat'); m.innerHTML = Ic('seat'); f.append(m); const t = el('span', 'ptx'); t.append(el('em', '', 'Глава сети'), el('b', '', 'Место пусто')); b.append(f, t); h.append(b); }
  tier(py, 't1').append(pTile('sarr', { post: 'Правая рука главы' }));
  const cn = Object.keys(S.world_truth.npcs).filter(id => aliveNpc(id) && /Большой совет/.test(npcOf(id).faction || '')), c = tier(py, 't2', '', 'Большой совет');
  cn.forEach(id => { used2.add(id); c.append(pTile(id, { sub: npcOf(id).location.split(',')[0] })); });
  /* филиалы: глава, если он известен как лицо, иначе имя */
  const d = tier(v, 'brs', 'Филиалы'), byName = nm => Object.keys(S.world_truth.npcs).find(id => npcOf(id).name === nm), ISO = { 'Сенегал': 'SEN', 'Мали': 'MLI', 'Гвинея': 'GIN', 'Кот-д’Ивуар': 'CIV', 'Гана и Того': 'GHA', 'Нигерия и Камерун': 'NGA', 'Верхняя Вольта и Нигер': 'BFA', 'Мавритания': 'MRT', 'Конго-Леопольдвиль': 'COD', 'Сьерра-Леоне и Либерия': 'SLE' };
  (H.branches || []).forEach(b => {
    const nm = String(b.head || '').replace(/\s*\(.*$/, ''), id = b.country === 'Сенегал' ? null : byName(nm), x = el(id && aliveNpc(id) ? 'button' : 'div', 'br'); if (id) used2.add(id);
    x.append(flagEl(ISO[b.country] || (/^Восточная/.test(b.country) ? 'KEN' : /Алжир/.test(b.country) ? 'DZA' : /Марокко/.test(b.country) ? 'MAR' : /Франц/.test(b.country) ? 'FRA' : '')) || el('i', 'flg none')); const t = el('span'); t.append(el('b', '', b.country), el('small', '', b.country === 'Сенегал' ? 'Мариам Н’Дяй, Фатума Сей' : nm)); x.append(t, el('em', 's' + ({ 'очень сильный': 4, 'сильный': 3, 'средний': 2 }[String(b.strength).split(',')[0]] || 1)));
    if (id && aliveNpc(id)) { x.type = 'button'; x.onclick = () => talkTo(id); } d.append(x);
  });
  const s = tier(v, 'row', 'Сеть в Сенегале'); ['mariam', 'fatouma'].filter(aliveNpc).forEach(id => s.append(pTile(id, { sub: roleShort(id) })));
  const o = Object.keys(S.world_truth.npcs).filter(id => aliveNpc(id) && grpOf(id) === 'net' && !used2.has(id)); if (o.length) { const r = tier(v, 'row', 'Остальные'); o.forEach(id => r.append(pTile(id, { sub: roleShort(id) }))); }
}
function viewEnemy(v) {
  const py = el('div', 'pyr foe'); v.append(py); const L = Object.keys(S.world_truth.npcs).filter(id => aliveNpc(id) && grpOf(id) === 'enemy'), h = L.filter(id => id === (S.world_truth.enemy || {}).leader);
  if (h.length) tier(py, 't0').append(pTile(h[0], { cls: 'big', sub: roleShort(h[0]) }));
  const a = tier(py, 't1'); L.filter(id => !h.includes(id)).forEach(id => a.append(pTile(id, { sub: roleShort(id) })));
  const E = S.player_known.enemy || {}, K = el('div', 'know'); (E.assessments || []).forEach(x => { const d = el('div', 'kn'); d.append(el('b', '', x.k), richText('p', x.v), relMeter(x.rel)); K.append(d); }); if (K.children.length) { v.append(el('h6', 'pgh', 'Что о них известно'), K); }
}
function viewAbroad(v) {
  const all = chatList(), d = tier(v, 'row'); all.filter(c => c.grp === 'foreign').forEach(c => d.append(pTile(c.id, { sub: c.sub })));
  const cg = tier(v, 'pstates', 'Правительства'); all.filter(c => c.grp === 'state').forEach(c => { const b = el('button', 'pst'); b.type = 'button'; b.onclick = () => talkTo(c.id); b.append(flagEl(c.id.slice(2)) || el('i', 'flg none'), el('b', '', c.name)); const n = chatUnread(c.id); if (n) b.append(el('span', 'ub', String(n))); cg.append(b); });
}
function viewMeet(v) {
  const d = el('div', 'pmeet'); v.append(d);
  chatList().filter(c => c.id === '' || c.grp === 'group').forEach(c => { const b = el('button', 'pm'); b.type = 'button'; b.onclick = () => talkTo(c.id); const t = el('span'); t.append(el('b', '', c.name), el('small', '', c.sub)); b.innerHTML = Ic(c.ic); b.append(t); const n = chatUnread(c.id); if (n) b.append(el('span', 'ub', String(n))); d.append(b); });
  const ng = el('button', 'pm new'); ng.type = 'button'; ng.innerHTML = Ic('group'); ng.append(el('span', '', 'Созвать совещание')); ng.onclick = openNewGroup; d.append(ng);
}
/* карточка собеседника слева от разговора */
function talkCard(H, c) {
  H.className = 'tcard'; const iso = c.grp === 'state' ? c.id.slice(2) : null, n = c.p ? npcOf(c.p.id) || {} : {};
  if (c.p) H.append(framed(c.p.id, c.name, 'xl'));
  else if (iso) { const f = el('span', 'frame xl fl'), m = el('span', 'mat'); m.append(flagEl(iso) || el('b', '', c.name.slice(0, 1))); f.append(m); H.append(f); }
  else { const ids = c.G ? c.G.members : POSTS.filter(p => p.row === 1).map(p => postHolder(p.id)).filter(Boolean), w = el('div', 'faces'); [...new Set(ids)].slice(0, 6).forEach(id => { const b = framed(id, (npcOf(id) || {}).name || '?'); b.title = (npcOf(id) || {}).name || ''; w.append(b); }); H.append(w); }
  H.append(el('b', 'tn', c.name)); const side = c.p && { net: "сеть L'Unité", enemy: 'противник', foreign: 'иностранец' }[grpOf(c.p.id)]; if (side) H.append(el('span', 'tside g-' + grpOf(c.p.id), side));
  const ps = c.p ? postsOf(c.p.id) : []; H.append(el('span', 'tr', c.p && ps.length > 1 ? c.sub + '; ' + ps.slice(1).map(p => p.who).join(', ') : c.sub));
  if (c.p && c.p.loc) { const l = el('span', 'tl'); l.innerHTML = Ic('place'); l.append(richText('span', c.p.loc)); H.append(l); }
  const kn = (n.log || []).filter(x => x.seen_as && x.seen_as !== 'HIDDEN').slice(-1)[0]; if (kn) H.append(el('p', 'tk', (kn.seen_as === 'RUMOR' ? 'Говорят: ' : '') + kn.what));
}

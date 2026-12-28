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
  const f = el('span', 'frame ' + (cls || '')), real = REAL_PHOTO[id], src = real ? real[0] || PACK_OF[id] : cutoutFor(id), m = el('span', 'mat');
  if (src) { const im = el('img'); im.alt = ''; im.onerror = () => { im.remove(); m.append(el('b', '', initials(name))); }; imgSrc(im, real ? id : '', src); m.append(im); if (real) { m.classList.add('real'); f.title = real[1]; } }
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
const inCountry = id => !/Уагадугу|Нуакшот|Леопольдвиль|Фритаун|Момбаса|Батерст|Бамако|Аккра|Марсель|Лагос|Абиджан|Конакри|Франци|Ницц/.test((npcOf(id) || {}).location || '');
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

/* ---------- чаты: все разговоры, новые сверху ----------
   На широком экране список всегда стоит слева, а справа — ветки людей или открытый разговор. На узком это первая вкладка. */
const wideChats = matchMedia('(min-width:1400px)');
let peopleTab = 'chats', chatFind = '';
const lastMsg = id => { const L = chatMsgs(id).filter(m => m.kind !== 'sys'); return L[L.length - 1]; };
function chatFace(c) {
  if (c.p) return framed(c.p.id, c.name, 'sm'); const f = el('span', 'cf'); if (c.grp === 'state') { const g = flagEl(c.id.slice(2)); if (g) { f.append(g); return f; } } f.innerHTML = Ic(c.grp === 'state' ? 'dip' : c.ic); return f;
}
function chatRow(c) {
  const m = lastMsg(c.id), n = chatUnread(c.id), on = staffView === 'main' && curChat().id === c.id, b = el('button', 'cr' + (n && !on ? ' new' : '') + (on ? ' on' : '')), t = el('span', 'crt'), h = el('span', 'crh'); b.type = 'button';
  h.append(el('b', '', c.name)); if (m) h.append(el('em', '', String(m.time).slice(0, 10) === String(S.clock).slice(0, 10) ? fmtTime(m.time) : fmtDate(m.time).replace(/ \d{4}$/, '')));
  t.append(h, el('small', '', m ? (m.kind === 'me' ? 'Вы: ' : c.p ? '' : String(m.who || '').split(' ').pop() + ': ') + m.text : c.sub)); b.append(chatFace(c), t); if (n && !on) b.append(el('span', 'ub', String(n))); b.onclick = () => talkTo(c.id); return b;
}
function chatsBox(v) {
  const top = el('div', 'cl-top'), q = el('input', 'cl-q'), g = el('button', 'cl-new'), L = el('div', 'cl-l'); q.type = 'search'; q.placeholder = 'Кому написать?'; q.setAttribute('aria-label', 'Найти человека или страну'); q.value = chatFind;
  g.type = 'button'; g.innerHTML = Ic('group'); g.append(el('span', '', 'Созвать совещание')); g.onclick = openNewGroup; top.append(q, g); v.append(top, L);
  const draw = () => {
    const w = chatFind.trim().toLowerCase().replace(/ё/g, 'е'), all = chatList().filter(c => c.id !== 'disp'); L.textContent = '';
    const R = w ? all.filter(c => (c.name + ' ' + c.sub).toLowerCase().replace(/ё/g, 'е').includes(w)).slice(0, 30) : all.filter(c => c.id === '' || c.grp === 'group' || lastMsg(c.id)).sort((a, b) => ((lastMsg(b.id) || {}).seq || 0) - ((lastMsg(a.id) || {}).seq || 0));
    R.forEach(c => L.append(chatRow(c))); if (!R.length) L.append(el('p', 'cl-no', 'Никого не нашлось'));
  };
  q.oninput = () => { chatFind = q.value; draw(); }; draw();
}
/* список слева перерисовывается отдельно, чтобы не сбивать прокрутку */
function renderClist() {
  const b = $('#clist'), show = wideChats.matches && (staffView === 'people' || staffView === 'main' && curChat().id !== 'disp'), l = b.querySelector('.cl-l'), top = l ? l.scrollTop : 0, foc = document.activeElement && document.activeElement.className === 'cl-q'; b.hidden = !show; if (!show) { b.textContent = ''; return; }
  if (foc) return; b.textContent = ''; chatsBox(b); b.querySelector('.cl-l').scrollTop = top;
}
wideChats.addEventListener('change', () => { if (S) renderStaff(true); });
function renderPeople(v) {
  const wide = wideChats.matches, T = [['chats', 'Чаты', 'talk'], ['power', rulerOut() ? 'Ваши люди' : 'Власть', 'stability'], ['net', "Сеть L'Unité", 'unite'], ['enemy', 'Противник', 'war'], ['world', 'Заграница', 'world']].slice(wide ? 1 : 0), cur = T.some(t => t[0] === peopleTab) ? peopleTab : T[0][0];
  const nav = el('nav', 'ptabs'); v.append(nav);
  T.forEach(([k, l, ic]) => { const b = el('button', k === cur ? 'on' : ''); b.type = 'button'; b.innerHTML = Ic(ic); b.append(el('span', '', l)); const n = k === 'chats' ? unreadOf('main') : 0; if (n) b.append(el('span', 'ub', String(n))); b.onclick = () => { peopleTab = k; renderStaff(); }; nav.append(b); });
  ({ chats: chatsBox, power: rulerOut() ? viewLoyal : viewPower, net: viewNet, enemy: viewEnemy, world: viewAbroad })[cur](v);
}
const tier = (v, cls, title, cap) => { if (title) v.append(el('h6', 'pgh', title)); const d = el('div', 'tier ' + (cls || '')); if (cap) d.append(el('span', 'cap', cap)); v.append(d); return d; };
const roleShort = id => String((npcOf(id) || {}).role || '').replace(/^.*?;\s*/, '');
/* Сарр → ближний круг → министерства → войска → остальные */
function viewPower(v) {
  initPosts(S.world_truth);
  const py = el('div', 'pyr'); v.append(py); const used = new Set(), act = (S.world_truth.state || {}).acting || [];
  tier(py, 't0').append(pTile('sarr', { cls: 'big', sub: rulerTitle() }));
  POSTS.forEach(p => { const id = postHolder(p.id); if (id) used.add(id); });
  [1].forEach(r => { const d = tier(py, 't1', '', 'Главные люди власти'); POSTS.filter(p => p.row === r).forEach(p => { const id = postHolder(p.id); if (id) used.add(id); d.append(id ? pTile(id, { post: p.t, sub: act.includes(p.id) ? 'временно' : '' }) : emptyPost(p)); }); });
  const own = Object.keys(S.world_truth.npcs).filter(id => aliveNpc(id) && grpOf(id) === 'own' && !used.has(id)), B = {};
  own.forEach(id => { const k = unitOf(id); (B[k] = B[k] || []).push(id); });
  branchRow(tier(py, 't2', '', 'Министерства'), 'power', POSTS.filter(p => p.row === 2).map(p => { const id = postHolder(p.id); return [p.id, id ? pTile(id, { post: p.t, sub: act.includes(p.id) ? 'временно' : '' }) : emptyPost(p), B[p.id] || []]; }));
  const F = FOLK.filter(([k]) => (B[k] || []).length); if (F.length) branchRow(tier(v, 'folk', 'Город и деревня'), 'folk', F.map(([k, t, ic]) => [k, headTile(t, ic), B[k]]));
}
/* чей это человек: сначала по списку, для новых лиц — по должности */
const UNIT = { konate: 'def', ndao: 'def', diouf: 'def', niang: 'def', drame: 'def', carvalho: 'def', dabo: 'def', kebe: 'fin', sambou: 'int', seck_d: 'int', cissokho: 'int', barry: 'for', badiane: 'trn', wane: 'trn', ndoye: 'trn', ndiaye: 'agr', fall: 'edu', gomis: 'edu', coly: 'edu', gning: 'edu', mbow: 'edu', cisse: 'jus', diagne: 'jus', diakhate: 'jus', mendy: 'inf', gueye: 'inf', samb: 'inf',
  thiam: 'work', coulibaly: 'work', mboup: 'work', kone: 'work', faty: 'trade', sokhna: 'trade', khoury: 'trade', sy_n: 'trade', loum: 'town', ndiongue: 'town', diedhiou: 'town', sidibe: 'town', dieye: 'town', thiaw: 'town', faye_m: 'faith', diatta: 'faith', kane_t: 'faith', mbaye: 'land', mane: 'land', badji: 'land', bocoum: 'land', thine: 'land', awa: 'kin' };
const FOLK = [['work', 'Профсоюзы', 'group'], ['trade', 'Рынок и дороги', 'treasury'], ['town', 'Город', 'town'], ['faith', 'Вера', 'arch'], ['land', 'Деревни', 'harvest'], ['kin', 'Семья', 'people']];
const UNIT_RX = [['kin', /сестра|брат |жена|мать|отец Сарра|дочь|сын /i], ['faith', /марабут|шейх|имам|священник|Коран|епископ|халиф/i], ['work', /профсоюз|рабоч|ветеран|шахт|горн/i], ['jus', /судья|адвокат|прокурор|тюрьм|юрист/i], ['def', /командир|командующ|майор|капитан|полковник|генерал|лейтенант|сержант|жандарм|солдат|армии/i], ['int', /губернатор|префект|мэр|полици|комиссар/i], ['for', /дипломат|посол|консул|МИД/i], ['fin', /казнач|банк|финанс|налог|бухгалтер/i], ['trn', /порт|железн|телефон|телеграф|связист|инженер|станци/i], ['edu', /врач|сестра|акушер|школ|учител|профессор|фельдшер/i], ['inf', /радио|газет|редактор|журналист|фотограф|диктор/i], ['agr', /агроном|кооператив/i], ['trade', /торгов|купец|шоф[её]р|хозя|рын/i], ['land', /вожд|деревн|крестьян|рыба|старейшин|скотовод|общин/i]];
function unitOf(id) { const n = npcOf(id) || {}; return UNIT[id] || (n.faction === 'семья' ? 'kin' : (UNIT_RX.find(x => x[1].test(n.role || '')) || (n.faction === 'армия' ? ['def'] : ['town']))[0]); }
const headTile = (t, ic) => { const b = el('div', 'pt hd'), f = el('span', 'frame'), m = el('span', 'mat'); m.innerHTML = Ic(ic); f.append(m); const x = el('span', 'ptx'); x.append(el('b', '', t)); b.append(f, x); return b; };
/* ряд глав; под каждым — кнопка с числом людей, она раскрывает его ветвь под рядом. Открыта всегда одна */
const openBranch = {};
function branchRow(d, key, L) {
  const wrap = el('div', 'bopen'), inn = el('div', 'bin'), tabs = []; wrap.append(inn);
  const show = (i, quick) => {
    const t = tabs[i], on = !!t && openBranch[key] !== undefined; tabs.forEach((x, j) => { if (x) { x.b.classList.toggle('on', on && j === i); x.b.setAttribute('aria-expanded', on && j === i); } });
    if (!on) { wrap.classList.remove('on'); return; }
    const r = t.x.getBoundingClientRect(), w = wrap.getBoundingClientRect(); wrap.style.setProperty('--bx', Math.round(r.left + r.width / 2 - w.left) + 'px');
    const g = el('div', 'bgr'); t.ids.forEach(id => g.append(pTile(id, { sub: roleShort(id) }))); inn.textContent = ''; inn.append(g);
    if (quick) { wrap.style.transition = 'none'; wrap.classList.add('on'); wrap.offsetHeight; wrap.style.transition = ''; } else { wrap.classList.add('on'); setTimeout(() => { if (wrap.isConnected) wrap.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 330); }
  };
  L.forEach(([k, head, ids], i) => {
    const x = el('div', 'bh'); x.append(head); d.append(x); if (!ids.length) { tabs.push(null); return; }
    const b = el('button', 'bt', String(ids.length)); b.type = 'button'; b.setAttribute('aria-label', 'Люди: ' + ids.length);
    const un = ids.reduce((a, id) => a + chatUnread(id), 0); if (un) b.classList.add('un');
    b.onclick = () => { if (openBranch[key] === k) delete openBranch[key]; else openBranch[key] = k; show(i); };
    if (head.classList.contains('hd')) { head.onclick = b.onclick; head.style.cursor = 'pointer'; }
    x.append(b); tabs.push({ b, x, ids });
  });
  d.after(wrap); const i = L.findIndex(x => x[0] === openBranch[key]); if (i >= 0 && tabs[i]) requestAnimationFrame(() => show(i, true)); else delete openBranch[key];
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
    if (id && aliveNpc(id)) { x.classList.add('fc'); x.append(framed(id, nm)); }
    x.append(flagEl(ISO[b.country] || (/^Восточная/.test(b.country) ? 'KEN' : /Алжир/.test(b.country) ? 'DZA' : /Марокко/.test(b.country) ? 'MAR' : /Франц/.test(b.country) ? 'FRA' : '')) || el('i', 'flg none')); const t = el('span'); t.append(el('b', '', b.country), el('small', '', b.country === 'Сенегал' ? 'Мариам Н’Дяй, Фатума Сей' : nm)); x.append(t, el('em', 's' + ({ 'очень сильный': 4, 'сильный': 3, 'средний': 2 }[String(b.strength).split(',')[0]] || 1)));
    if (id && aliveNpc(id)) { x.type = 'button'; x.onclick = () => talkTo(id); } d.append(x);
  });
  const s = tier(v, 'row', 'Сеть в Сенегале'); ['mariam', 'fatouma'].filter(aliveNpc).forEach(id => s.append(pTile(id, { sub: roleShort(id) })));
  const o = Object.keys(S.world_truth.npcs).filter(id => aliveNpc(id) && grpOf(id) === 'net' && !used2.has(id)); if (o.length) { const r = tier(v, 'row', 'Остальные'); o.forEach(id => r.append(pTile(id, { sub: roleShort(id) }))); }
}
function viewEnemy(v) {
  const py = el('div', 'pyr foe'); v.append(py); const L = Object.keys(S.world_truth.npcs).filter(id => aliveNpc(id) && grpOf(id) === 'enemy'), h = L.filter(id => id === (S.world_truth.enemy || {}).leader);
  if (h.length) tier(py, 't0').append(pTile(h[0], { cls: 'big', sub: roleShort(h[0]) }));
  const low = L.filter(id => !h.includes(id)), top = low.filter(id => !npcOf(id).second), FU = { sall: 'gaye', salle: 'gaye', kande: 'gaye', danfa: 'dieng', talla: 'dieng', keita: 'dieng' }, R = {};
  low.filter(id => !top.includes(id)).forEach(id => { const u = FU[id] || (/командир|майор|капитан|лейтенант|сержант/i.test(npcOf(id).role) ? 'gaye' : /вожд|старейшин|подрыв/i.test(npcOf(id).role) ? 'dieng' : ''); const k = top.includes(u) ? u : ''; (R[k] = R[k] || []).push(id); });
  branchRow(tier(py, 't1'), 'enemy', top.map(id => [id, pTile(id, { sub: roleShort(id) }), R[id] || []]).concat(R[''] ? [['staff', headTile('При штабе Диа', 'mil'), R['']]] : []));
  const E = S.player_known.enemy || {}, K = el('div', 'know'); (E.assessments || []).forEach(x => { const d = el('div', 'kn'); d.append(el('b', '', x.k), richText('p', x.v), relMeter(x.rel)); K.append(d); }); if (K.children.length) { v.append(el('h6', 'pgh', 'Что о них известно'), K); }
}
/* карточка собеседника слева от разговора */
function talkCard(H, c) {
  H.className = 'tcard'; const iso = c.grp === 'state' ? c.id.slice(2) : null, n = c.p ? npcOf(c.p.id) || {} : {};
  if (c.p) H.append(framed(c.p.id, c.name, 'xl'));
  else if (iso) { const f = el('span', 'frame xl fl'), m = el('span', 'mat'); m.append(flagEl(iso) || el('b', '', c.name.slice(0, 1))); f.append(m); H.append(f); }
  else { const ids = c.G ? c.G.members : POSTS.filter(p => p.row === 1).map(p => postHolder(p.id)).filter(Boolean), w = el('div', 'faces'); [...new Set(ids)].slice(0, 6).forEach(id => { const b = framed(id, (npcOf(id) || {}).name || '?'); b.title = (npcOf(id) || {}).name || ''; w.append(b); }); H.append(w); }
  H.append(el('b', 'tn', c.name)); const side = c.p && { net: "сеть L'Unité", enemy: 'противник', foreign: 'иностранец' }[grpOf(c.p.id)]; if (side) H.append(el('span', 'tside g-' + grpOf(c.p.id), side));
  const ps = c.p ? postsOf(c.p.id) : []; H.append(el('span', 'tr', c.p && ps.length > 1 ? c.sub + '; ' + ps.slice(1).map(p => p.who).join(', ') : c.sub));
  /* связь с кабинетом: место в круге и дело, которое ведёт этот человек */
  if (c.p && !rulerOut()) { const link = (ic, t, go) => { const b = el('button', 'tcab'); b.type = 'button'; b.innerHTML = Ic(ic); b.append(el('span', '', t)); b.onclick = go; H.append(b); }; seatsOf(c.p.id).forEach(s => link('group', 'Ваш круг: ' + s.t.toLowerCase(), () => goCab('circle', () => { seatOpen = s.id; }))); purseNow().schemes.filter(x => x.who === c.p.id).forEach(x => link('treasury', 'Ведёт дело: ' + low(schemeOf(x.id).t), () => goCab('purse', () => { cashTab = 'in'; }))); }
  if (c.p && c.p.loc) { const l = el('span', 'tl'); l.innerHTML = Ic('place'); l.append(richText('span', c.p.loc)); H.append(l); }
  const kn = (n.log || []).filter(x => x.seen_as && x.seen_as !== 'HIDDEN').slice(-1)[0]; if (kn) H.append(el('p', 'tk', (kn.seen_as === 'RUMOR' ? 'Говорят: ' : '') + kn.what));
}

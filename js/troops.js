'use strict';
/* ============================================================
   troops.js — войска на карте. Батальоны обеих сторон стоят в точках, идут по дорогам, дерутся, устают и окапываются.
   Землю берёт тот, кто по ней прошёл; линию фронта по-прежнему строит war.js из тех же клеток.
   Приказ батальону отдаёт игрок стрелкой на карте; командиры Диа решают сами, раз в день-другой, по обстановке, и ведущий
   может приказать им своё. Готового плана нет ни у кого.
   Лежит в S.troops { list, ev, ships, train, pool, n, done }:
     батальон { id, side 1|-1, cmd, name, men, max, en — силы 0–100, arms — вооружение 0–100, dig — окопы 0–100, lon, lat,
                order { k: go|hold|auto, to:[lon,lat], t — название цели, by: me|cmd|gm }, st: '' | move | fight | back | cut, seen — где его видели }
   ============================================================ */
const Troops = (() => {
  const STEP_H = 3, NEAR = 10, FAR = 400;
  const START = [
    { id: 'konate', cmd: 'konate', men: 700, max: 750, en: 62, arms: 58, at: [-13.6, 13.62], dig: 45 },
    { id: 'niang', cmd: 'niang', men: 250, max: 300, en: 70, arms: 52, at: [-13.35, 13.55], dig: 40, sap: 1 },
    { id: 'dabo', cmd: 'dabo', men: 200, max: 350, en: 66, arms: 45, at: [-13.72, 13.36], dig: 50 },
    { id: 'kane', cmd: 'tr_kane', men: 500, max: 650, en: 72, arms: 48, at: [-12.6, 13.95], dig: 30 },
    { id: 'manga', cmd: 'tr_manga', men: 700, max: 750, en: 78, arms: 50, at: [-14.0, 13.05], dig: 35 },
    { id: 'ndao', cmd: 'ndao', men: 900, max: 950, en: 64, arms: 66, at: [-16.88, 14.79], dig: 10 },
    { id: 'seck', cmd: 'tr_seck', men: 900, max: 950, en: 74, arms: 62, at: [-16.34, 15.9], dig: 60 },
    { id: 'mbaye', cmd: 'tr_mbaye', men: 700, max: 750, en: 70, arms: 54, at: [-15.0, 16.3], dig: 40 },
    { id: 'diouf', cmd: 'diouf', men: 700, max: 750, en: 82, arms: 60, at: [-16.05, 14.17], dig: 20 },
    { id: 'sylla', cmd: 'sylla', men: 450, max: 500, en: 85, arms: 78, at: [-17.38, 14.74], dig: 20 },
    { id: 'gaye', side: -1, cmd: 'gaye', men: 900, max: 1000, en: 66, arms: 50, at: [-12.2, 12.62], dig: 45 },
    { id: 'danfa', side: -1, cmd: 'danfa', men: 250, max: 300, en: 74, arms: 60, at: [-12.8, 12.7], dig: 25, sap: 1 },
    { id: 'mako', side: -1, cmd: '', name: 'Отряд у Мако', men: 400, max: 500, en: 68, arms: 44, at: [-12.45, 12.92], dig: 55 },
    { id: 'salle', side: -1, cmd: 'salle', men: 450, max: 500, en: 70, arms: 52, at: [-14.95, 16.6], dig: 50 },
    { id: 'kande', side: -1, cmd: 'kande', men: 400, max: 450, en: 58, arms: 55, at: [-16.45, 16.05], dig: 75 }
  ];
  /* офицеры, которых раньше не было в игре: вымышленные, живут как все остальные люди */
  const OFFICERS = {
    tr_kane: { name: 'Самба Кане', role: 'капитан, командир батальона на востоке', location: 'Бакель', goals: ['не пустить врага к железной дороге', 'вернуть брата из отряда Диа'], fears: ['стрелять в своих'], threads: ['родом из долины, знает всех вождей у реки'], resources: 'около 500 человек, старые винтовки', betrayal_readiness: 'низкая; колеблется, когда речь о брате', attitude_to_sarr: 'верит, но ждёт от него порядка со снабжением', age: 36 },
    tr_manga: { name: 'Этьен Манга', role: 'майор, командир казаманского батальона', location: 'Велингара', goals: ['чтобы Казаманс не забыли после войны', 'беречь людей'], fears: ['что его солдат пошлют на убой первыми'], threads: ['в батальоне почти все из Казаманса'], resources: 'около 700 человек, хорошо ходят по лесу', betrayal_readiness: 'низкая; обижен на Дакар', attitude_to_sarr: 'уважает, но не доверяет столице', age: 44 },
    tr_seck: { name: 'Бубакар Сек', role: 'майор, командир блокады Сен-Луи', location: 'Луга', goals: ['взять Сен-Луи без разрушений', 'получить повышение'], fears: ['долгая осада сломает людей'], threads: ['в Сен-Луи живёт его мать'], resources: 'около 900 человек на двух постах', betrayal_readiness: 'низкая', attitude_to_sarr: 'верен, хочет быть замеченным', age: 41 },
    tr_mbaye: { name: 'Ассан Мбай', role: 'капитан, командир батальона на реке Сенегал', location: 'Дагана', goals: ['закрыть реку от Подора', 'доказать, что молодые воюют лучше'], fears: ['опозориться в первом большом бою'], threads: ['спорит со старыми офицерами'], resources: 'около 700 человек и лодки', betrayal_readiness: 'очень низкая', attitude_to_sarr: 'восхищается', age: 29 }
  };
  const RANK = { полковник: 'Полковник', подполковник: 'Подполковник', майор: 'Майор', капитан: 'Капитан', лейтенант: 'Лейтенант', генерал: 'Генерал' };
  let G = null, paths = new Map(), rng = Math.random, simEv = null, simOut = null;
  const W = () => WarSim.statics();
  const T = () => S.troops;
  const on = () => !!(S.troops && S.troops.v && typeof WarSim !== 'undefined' && WarSim.statics());
  const all = s => on() ? T().list.filter(u => !s || u.side === s) : [];
  const get = id => all().find(u => u.id === id);
  const kmd = (a, b) => Math.hypot((a.lon - b.lon) * 107.6, (a.lat - b.lat) * 111.2);
  const xy = p => ({ lon: p[0], lat: p[1] });
  function seeded(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const surname = u => { const n = u.cmd && npcOf(u.cmd); return n ? n.name.split(' ').slice(-1)[0] : ''; };
  const label = u => u.name || surname(u) || 'Отряд';
  const rankOf = u => { const n = u.cmd && npcOf(u.cmd), w = n && String(n.role || '').split(/[\s,]/)[0].toLowerCase(); return RANK[w] || ''; };
  /* «Майор Ндао» или имя отряда без известного командира */
  const who = u => surname(u) ? ((rankOf(u) ? rankOf(u) + ' ' : '') + surname(u)) : label(u);

  /* ---------- первая расстановка: новая партия и старые сохранения ---------- */
  function ensure() {
    if (typeof WarSim === 'undefined' || !WarSim.statics() || !S.world_truth || !S.world_truth.enemy) return false;
    const N = S.world_truth.npcs; if (!S.troops) S.troops = { v: 1, list: [], ev: [], ships: [], train: [], pool: 40000, n: 0 };
    if (S.troops.list.length || S.troops.made) return true;
    Object.keys(OFFICERS).forEach(id => { if (!N[id]) N[id] = Object.assign({ knows_lunite: 'none', faction: 'армия', sex: 'm', origin: 'wa', dress: 'army', last_action: 'принял батальон' }, clone(OFFICERS[id])); });
    const pol = S.world_truth.map.political, g = WarSim.gridOf(pol), E = S.world_truth.enemy, st = W();
    /* в старой партии фронт мог уйти: каждый встаёт на ближайшую свою землю, а сила врага берётся из того, сколько земли он держит */
    let k = 1; if (S.turn) { const sh = WarSim.share(g); k = E.defeated ? 0 : clamp(.55 + sh * 3, .5, 3.2); }
    START.forEach(d => {
      const side = d.side || 1; if (side < 0 && !k) return; if (d.cmd && N[d.cmd] && (N[d.cmd].alive === false || N[d.cmd].status === 'мёртв')) { d = Object.assign({}, d, { cmd: '', name: side < 0 ? 'Отряд Диа' : 'Батальон без командира' }); }
      const c = WarSim.cellOf(d.at[0], d.at[1]), q = g[c] === side ? { k: c } : WarSim.nearestOwn(g, side, c, 500); if (!q) return;
      if (side < 0 && g[c] !== side && (d.id === 'kande' || d.id === 'salle')) return;   /* города уже нет — нет и гарнизона */
      const p = [st.x0 + q.k % st.nx * WarSim.DX, st.y0 + Math.floor(q.k / st.nx) * WarSim.DX], ar = S.turn && side > 0 ? clamp((S.world_truth.metrics.army || 58) / 58, .6, 1.3) : 1;
      const men = Math.round(d.men * (side < 0 ? k : ar) / 10) * 10; T().list.push({ id: d.id, side, cmd: d.cmd || '', name: d.name, men, max: Math.max(d.max, men), en: d.en, arms: d.arms, dig: d.dig, sap: d.sap, lon: p[0], lat: p[1], order: { k: side < 0 ? 'auto' : 'hold', by: 'cmd' }, st: '' });
    });
    S.troops.made = 1; spot(true); return true;
  }
  /* дух войск: прежний показатель army. Наверху его больше нет, но на него действуют решения, жалованье, победы и поражения */
  const moodOf = () => { const W = S.world_truth; return clamp((W.gov_metrics || W.metrics).army || 0, 0, 100); };
  const sizeOf = s => all(s).reduce((n, u) => n + u.men, 0);
  const armsOf = s => { const n = sizeOf(s); return n ? Math.round(all(s).reduce((a, u) => a + u.men * u.arms, 0) / n) : 0; };

  /* ---------- что видит штаб ---------- */
  function spot(first) {
    all(-1).forEach(e => {
      const near = all(1).some(u => kmd(u, e) < 32), town = ['kande', 'salle', 'gaye'].includes(e.id) && first;
      if (near || town) e.seen = { lon: e.lon, lat: e.lat, t: S.sim_at || S.clock, men: Math.round(e.men / 100) * 100 || 100, live: near };
      else if (e.seen) e.seen.live = false;
    });
  }

  /* ---------- дорога ---------- */
  const hp = (h, it) => { h.push(it); let i = h.length - 1; while (i) { const p = (i - 1) >> 1; if (h[p][0] <= h[i][0]) break; [h[p], h[i]] = [h[i], h[p]]; i = p; } };
  const hg = h => { const t = h[0], l = h.pop(); if (h.length) { h[0] = l; let i = 0; for (;;) { let m = i; const a = 2 * i + 1, b = a + 1; if (a < h.length && h[a][0] < h[m][0]) m = a; if (b < h.length && h[b][0] < h[m][0]) m = b; if (m === i) break; [h[m], h[i]] = [h[i], h[m]]; i = m; } } return t; };
  /* часы пути через клетку: по дороге на грузовиках 50–60 км в день, пешком без дороги 26; река задерживает */
  function cellH(st, k, from, side, sap, diag) {
    const km = diag ? st.kd : st.ky, v = st.road[k] === 2 ? 60 : st.road[k] ? 50 : 26; let h = km / v * 24; if (G && G[k] === -side) h *= 1.5; if (st.river[k] && !st.river[from]) h += st.river[k] * (sap ? .6 : st.road[k] ? 1 : 2.4); return h;
  }
  /* путь по своей стране; avoid — обходить чужую землю, насколько можно */
  function route(a, b, side, sap, avoid) {
    const st = W(), s = WarSim.landCell(WarSim.cellOf(a.lon, a.lat)), t = WarSim.landCell(WarSim.cellOf(b.lon, b.lat)); if (s < 0 || t < 0 || !st.ins[t] || !st.ins[s]) return null; if (s === t) return [s];
    const D = new Float64Array(st.N).fill(1e9), done = new Uint8Array(st.N), P = new Int32Array(st.N).fill(-1), h = [[0, s]], tx = t % st.nx, ty = Math.floor(t / st.nx), H = k => Math.hypot((k % st.nx - tx) * st.kx, (Math.floor(k / st.nx) - ty) * st.ky) / 60 * 24; D[s] = 0;
    while (h.length) {
      const k = hg(h)[1]; if (k === t) break; if (done[k]) continue; done[k] = 1; const i = k % st.nx;
      for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { if (!x && !y || i + x < 0 || i + x >= st.nx) continue; const q = k + y * st.nx + x; if (q < 0 || q >= st.N || !st.ins[q]) continue; const c = D[k] + cellH(st, q, k, side, sap, x && y) * (avoid && G && G[q] === -side ? 6 : 1); if (!done[q] && c < D[q] - 1e-9) { D[q] = c; P[q] = k; hp(h, [c + H(q), q]); } }
    }
    if (D[t] > 1e8) return null; const o = [t]; let k = t; while (k !== s) { k = P[k]; o.push(k); } return o.reverse();
  }
  const llOf = k => { const st = W(); return [st.x0 + k % st.nx * WarSim.DX, st.y0 + Math.floor(k / st.nx) * WarSim.DX]; };
  const hoursOf = (p, u) => { let h = 0; const st = W(); for (let i = 1; i < p.length; i++) { const dx = Math.abs(p[i] % st.nx - p[i - 1] % st.nx), dy = p[i] !== p[i - 1] && Math.floor(p[i] / st.nx) !== Math.floor(p[i - 1] / st.nx); h += cellH(st, p[i], p[i - 1], u.side, u.sap, dx && dy); } return h; };
  function pathOf(u) { const o = u.order; if (!o || !o.to) return null; const key = u.id + '|' + o.to.join() + '|' + o.k; let p = paths.get(u.id); if (!p || p.key !== key) { ensureGrid(); p = { key, c: route(u, xy(o.to), u.side, u.sap), i: 0 }; paths.set(u.id, p); } return p.c ? p : null; }
  function ensureGrid() { if (!G) G = WarSim.gridOf(S.world_truth.map.political); return G; }

  /* ---------- приказы ---------- */
  const places = () => Object.values(S.player_known.map.political.markers || {}).filter(m => isFinite(m.lon) && m.name && ['capital', 'city', 'garrison', 'hq', 'post', 'outpost', 'crossing'].includes(m.kind));
  const nearPlace = (p, r) => { let b = null, bd = r || 1e9; places().forEach(m => { const d = kmd(m, p); if (d < bd) { bd = d; b = m; } }); return b && { m: b, d: bd }; };
  const SIDES = ['к востоку', 'к северо-востоку', 'к северу', 'к северо-западу', 'к западу', 'к юго-западу', 'к югу', 'к юго-востоку'];
  function whereIs(p) { const q = nearPlace(p); if (!q) return ''; const n = q.m.name.replace(/^Пост блокады /, 'пост '); if (q.d < 12) return n; const a = Math.atan2(p.lat - q.m.lat, p.lon - q.m.lon) * 180 / Math.PI; return Math.round(q.d / 5) * 5 + ' км ' + SIDES[Math.round((a + 360) % 360 / 45) % 8] + (/^пост /.test(n) ? ' от поста ' + n.slice(5) : /^Переправа /.test(n) ? ' от переправы ' + n.slice(10) : ' от пункта ' + n); }
  function setOrder(u, k, to, by, t) {
    if (to) { const st = W(), c = WarSim.landCell(WarSim.cellOf(to[0], to[1])); if (c < 0 || !st.ins[c]) return 'Туда батальон не пойдёт: это чужая страна или вода.'; }
    const o = { k, by: by || 'me' }; if (to) { const q = nearPlace(xy(to), 7); o.to = q ? [q.m.lon, q.m.lat] : [Math.round(to[0] * 1000) / 1000, Math.round(to[1] * 1000) / 1000]; o.t = t || (q ? q.m.name : whereIs(xy(to))); }
    const was = u.order; u.order = o; paths.delete(u.id); if (to) { const p = pathOf(u); if (!p) { u.order = was; paths.delete(u.id); return 'Дороги туда нет.'; } if (p.c.length < 2) { u.order = { k: 'hold', by: o.by }; paths.delete(u.id); } }
    return '';
  }
  /* что ждёт батальон у цели: время в пути, кто там, есть ли река */
  function forecast(ids, to) {
    ensureGrid(); const L = ids.map(get).filter(Boolean); if (!L.length) return null; const p = L.map(u => { const c = route(u, xy(to), u.side, u.sap); return c && { u, c, h: hoursOf(c, u) }; }).filter(Boolean); if (!p.length) return null;
    const foes = all(-L[0].side).filter(e => e.seen || L[0].side < 0).map(e => L[0].side > 0 ? Object.assign({}, e, { lon: e.seen.lon, lat: e.seen.lat, men: e.seen.men }) : e), at = foes.filter(e => kmd(e, xy(to)) < 16), onWay = foes.filter(e => !at.includes(e) && p.some(q => q.c.some((k, i) => i % 3 === 0 && kmd(e, xy(llOf(k))) < 9)));
    const st = W(), rv = p.some(q => q.c.some((k, i) => i && st.river[k] > 2 && !st.river[q.c[i - 1]])), mine = L.reduce((n, u) => n + u.men, 0), theirs = at.concat(onWay).reduce((n, e) => n + e.men, 0), pw = L.reduce((n, u) => n + power(u), 0), ew = at.concat(onWay).reduce((n, e) => n + e.men * .55 * .8 * (1 + e.dig / 200) * 1.15, 0);
    return { h: Math.max(...p.map(q => q.h)), at, onWay, river: rv, mine, theirs, odds: ew ? pw / (pw + ew) : 1, known: !at.some(e => !e.seen || !e.seen.live), paths: p };
  }

  /* ---------- бой ---------- */
  const power = u => u.men * (.4 + .6 * u.arms / 100) * (.3 + .7 * u.en / 100) * (u.side > 0 ? .86 + .24 * moodOf() / 100 : 1);
  function ground(u, foes) {
    const st = W(), c = WarSim.landCell(WarSim.cellOf(u.lon, u.lat)); let m = 1.12; const q = nearPlace(u, 7); if (q && q.m.kind !== 'crossing') m += .22; m += u.dig / 100 * .5;
    /* между ними река */
    if (foes.length && foes.every(f => { const a = WarSim.cellOf(f.lon, f.lat); let r = false; for (let i = 1; i < 6; i++) { const k = WarSim.cellOf(u.lon + (f.lon - u.lon) * i / 6, u.lat + (f.lat - u.lat) * i / 6); if (k >= 0 && st.river[k] > 2) r = true; } return r && !f.sap && a >= 0; })) m += .3; return c < 0 ? 1 : m;
  }
  const moving = u => !!(u.order && u.order.to && !(u.order.wait > 0) && pathOf(u));
  /* общий приказ: кто ближе, выходит позже, чтобы подойти к цели одновременно */
  function together(ids, to, by) { let bad = '', n = 0; const L = []; ids.map(get).filter(Boolean).forEach(u => { const er = setOrder(u, 'go', to, by); if (er) bad = er; else { n++; if (u.order.to) { const p = pathOf(u); L.push([u, hoursOf(p.c, u) * (u.en < 30 ? 1.4 : 1)]); } } }); const top = Math.max(0, ...L.map(q => q[1])); L.forEach(q => { const w = Math.floor(top - q[1]); if (w > 5) q[0].order.wait = Math.min(w, 24 * 12); }); return { n, bad }; }
  function say(kind, u, text, stop, foe) { const e = { k: kind, id: u && u.id, foe: foe && foe.id, t: S.sim_at, text, lon: u ? u.lon : 0, lat: u ? u.lat : 0, stop: !!stop }; simEv.push(e); return e; }
  const canSee = e => e.side > 0 || e.seen && e.seen.live;
  const foeName = e => canSee(e) && surname(e) ? who(e) : 'противник';
  /* куда отступать: своя связная земля подальше от врага */
  function retreat(u, foes, cmp) {
    const st = W(), c0 = WarSim.cellOf(u.lon, u.lat), i0 = c0 % st.nx, j0 = Math.floor(c0 / st.nx), R = 13; let b = -1, bs = -1e9;
    for (let j = j0 - R; j <= j0 + R; j += 2) for (let i = i0 - R; i <= i0 + R; i += 2) { if (i < 0 || j < 0 || i >= st.nx || j >= st.ny) continue; const k = j * st.nx + i; if (!st.ins[k] || G[k] !== u.side || cmp && !cmp.has(k)) continue; const p = xy(llOf(k)), d = kmd(p, u); if (d < 12 || d > 34) continue; const f = Math.min(...foes.map(e => kmd(e, p)), 60), s = f * 1.4 - d * .3 + (st.road[k] ? 5 : 0); if (s > bs) { bs = s; b = k; } }
    return b < 0 ? null : llOf(b);
  }
  function takeLand(u, r) {
    const st = W(), c = WarSim.landCell(WarSim.cellOf(u.lon, u.lat)), lock = WarSim.lockedFor(u.side), i0 = c % st.nx, j0 = Math.floor(c / st.nx), R = Math.ceil(r / st.kx), foes = all(-u.side).filter(e => e.st !== 'back' && kmd(e, u) < r + 14); let n = 0; if (c < 0) return 0;
    for (let j = j0 - R; j <= j0 + R; j++) for (let i = i0 - R; i <= i0 + R; i++) {
      if (i < 0 || j < 0 || i >= st.nx || j >= st.ny) continue; const k = j * st.nx + i; if (!st.ins[k] || G[k] === u.side || lock && lock.has(k)) continue; const d = Math.hypot((i - i0) * st.kx, (j - j0) * st.ky), w = .8 + .35 * Math.abs(Math.sin(k * 12.9898) * 43758.5453 % 1); if (d > r * w) continue;
      const p = xy(llOf(k)); if (foes.some(e => kmd(e, p) < Math.min(8, d))) continue; G[k] = u.side; n++;
    }
    return n;
  }

  /* ---------- свой ум командира: одинаково для людей Диа и для наших, кому велено действовать самим ---------- */
  function think(u) {
    const foes = all(-u.side).filter(e => u.side < 0 || e.seen && e.seen.live), pals = all(u.side).filter(p => p !== u), pw = power(u), bold = clamp((u.side < 0 ? 1 + (S.world_truth.enemy.fortune || 0) * .5 : 1) * (u.bold || 1) * (simFlags.attack && u.side > 0 ? 1.4 : 1) * (simFlags.defend && u.side > 0 ? .6 : 1), .4, 2), opts = [[1, null]];
    const towns = WarSim.nodesOf(S.world_truth.map.political), lock = WarSim.lockedFor(u.side), close = foes.filter(e => kmd(e, u) < 30), home = towns.find(n => G[n.k] === u.side && kmd(n.m, u) < 12), press = close.reduce((n, e) => n + power(e), 0);
    if (u.en < 42) { u.order = { k: 'auto', by: 'cmd' }; u.next = 24 + rng() * 24; return; }
    opts[0][0] = 1.1 + (home ? .5 * home.w * (press ? 1 : .35) : 0) + (press > pw * 1.3 ? 1.2 : 0);
    towns.forEach(n => {
      const d = kmd(n.m, u); if (d > 110 || d < 6 || lock && lock.has(n.k)) return; const at = foes.filter(e => kmd(e, n.m) < 16), ew = at.reduce((a, e) => a + power(e) * (1.15 + e.dig / 200), 0), help = pals.filter(p => kmd(p, n.m) < 45 && p.en > 45).reduce((a, p) => a + power(p), 0);
      if (G[n.k] === -u.side) { const r = (pw + help * .5) / (pw + help * .5 + ew + 1); if (r > .42) opts.push([(.5 + n.w * .5) * bold * Math.pow(r, 2) * 3.2 / (1 + d / 45), [n.m.lon, n.m.lat], n.m.name]); }
      else if (at.length && !pals.some(p => kmd(p, n.m) < 14)) opts.push([(.6 + n.w * .6) * 1.6 / (1 + d / 60), [n.m.lon, n.m.lat], n.m.name]);
    });
    close.forEach(e => { const r = pw / (pw + power(e) * (1.12 + e.dig / 200)); if (r > .5) opts.push([bold * r * r * 3.4 / (1 + kmd(e, u) / 30), [e.lon, e.lat], '']); });
    /* подойти к своим, если остался один против многих */
    if (press > pw * 1.6) pals.filter(p => kmd(p, u) > 15 && kmd(p, u) < 90).slice(0, 3).forEach(p => opts.push([.9, [p.lon, p.lat], '']));
    const tot = opts.reduce((n, o) => n + o[0] * o[0], 0); let r = rng() * tot, pick = opts[0]; for (const o of opts) { r -= o[0] * o[0]; if (r <= 0) { pick = o; break; } }
    u.order = { k: 'auto', by: 'cmd' }; if (pick[1]) { u.order.to = pick[1]; u.order.t = pick[2] || ''; paths.delete(u.id); if (!pathOf(u)) delete u.order.to; } u.next = 20 + rng() * (pick[1] ? 60 : 40);
  }

  /* ---------- шаг в три часа ---------- */
  let simFlags = {}, tickN = 0, cuts = null;
  function step(h) {
    const L = T().list, dd = h / 24, pol = S.world_truth.map.political; tickN++; let land = 0;
    if (!cuts || tickN % 4 === 0) { const C = WarSim.components(G), big = {}; C.forEach(c => { if (!big[c.side] || c.size > big[c.side].size) big[c.side] = c; }); cuts = { C, big }; }
    const compOf = u => { const k = WarSim.landCell(WarSim.cellOf(u.lon, u.lat)); return cuts.C.find(c => c.set.has(k)); };
    /* связь со своими: наши — с большой землёй, люди Диа — ещё и через границу */
    L.forEach(u => { const c = compOf(u), ok = !c || c.side !== u.side ? !all(-u.side).some(e => kmd(e, u) < 14) : c === cuts.big[u.side] || u.side < 0 && c.border; u.off = ok ? Math.max(0, (u.off || 0) - h) : Math.min(24, (u.off || 0) + h); if (!ok && !u.cut && u.off >= 18) { u.cut = S.sim_at; if (u.side > 0) say('cut', u, who(u) + ' в окружении. Подвоза к нему больше нет.', true); else if (u.seen && u.seen.live) say('ecut', u, 'Вы окружили противника. Это ' + (surname(u) ? who(u) : label(u)) + ', подвоза у него больше нет.', true); } else if (ok && u.cut && !u.off) { delete u.cut; if (u.side > 0) say('free', u, who(u) + ' снова связан со своими.'); } });
    L.forEach(u => { if (u.order.wait > 0) u.order.wait -= h; });
    /* мысли */
    L.forEach(u => { if (u.st === 'back') return; if (u.order.k !== 'auto') return; u.next = (u.next == null ? rng() * 30 : u.next) - h; if (u.next <= 0) think(u); });
    /* кто с кем дерётся: идущий упирается в чужой батальон рядом или на пути */
    const fights = new Map(), hit = (a, d) => { const m = fights.get(d) || []; if (!m.includes(a)) m.push(a); fights.set(d, m); };
    L.forEach(u => {
      u.block = null; if (u.st === 'back' || !moving(u)) return; const p = pathOf(u), foes = L.filter(e => e.side !== u.side && kmd(e, u) < NEAR + 3);
      foes.forEach(e => { const ahead = p.c.slice(p.i, p.i + 7).some(k => kmd(e, xy(llOf(k))) < NEAR - 2) || kmd(e, u) < 5; if (ahead || kmd(e, xy(u.order.to)) < NEAR) { hit(u, e); u.block = e; } });
    });
    const was = new Map(L.map(u => [u, u.st]));
    L.forEach(u => { if (u.st !== 'back') u.st = moving(u) ? 'move' : ''; });
    fights.forEach((A, d) => {
      const den = Math.max(1, A.reduce((n, a) => n + power(a), 0)); let att = den; const angs = A.map(a => Math.atan2(a.lat - d.lat, a.lon - d.lon)); let wide = 0; angs.forEach((a, i) => angs.slice(i + 1).forEach(b => { let q = Math.abs(a - b); if (q > Math.PI) q = 2 * Math.PI - q; wide = Math.max(wide, q); })); if (wide > 1.3) att *= 1.25; if (d.cut) att *= 1.2;
      const def = Math.max(1, power(d) * ground(d, A)), r = clamp(att / (att + def) * (.9 + rng() * .2), .05, .95), n = dd * 24;
      d.hurt = (d.hurt || 0) + n * r * .8; d.loss = (d.loss || 0) + dd * .04 * r; d.fightR = r; d.st = d.st === 'back' ? 'back' : 'fight'; d.with = A[0].id;
      A.forEach(a => { a.hurt = (a.hurt || 0) + n * (1 - r) * .78 + 2 * dd; a.loss = (a.loss || 0) + dd * .045 * (1 - r); a.st = 'fight'; a.with = d.id; });
      if (was.get(d) !== 'fight' && was.get(d) !== 'back' && !(d.lastF && Date.parse(S.sim_at) - Date.parse(d.lastF) < 2 * 864e5)) { if (d.side > 0) say('hit', d, 'На нас наступают. ' + who(d) + ' принимает бой' + placeIn(d) + '.', d.order.by === 'me' || true, A[0]); else say('atk', A[0], who(A[0]) + ' начал бой' + placeIn(d) + '. Против него ' + (canSee(d) && surname(d) ? who(d) : 'отряд противника') + '.', false, d); }
      d.lastF = S.sim_at; A.forEach(a => { a.lastF = S.sim_at; });
    });
    /* усталость, потери, отдых */
    L.slice().forEach(u => {
      if (u.hurt) { const m = Math.min(u.men, u.men * u.loss * (.8 + rng() * .4)); u.men -= m; u.en = Math.max(0, u.en - u.hurt); u.arms = Math.max(8, u.arms - (u.cut ? 5 : 1.6) * dd); u.lost = (u.lost || 0) + m; simOut.dead[u.side > 0 ? 'g' : 'e'] += m; u.hurt = u.loss = 0; if (u.st !== 'back') u.dig = Math.max(0, u.dig - 4 * dd); }
      else if (u.st === 'move') { u.en = Math.max(12, u.en - 3.2 * dd); u.dig = 0; }
      else if (u.st !== 'back') { u.en = Math.min(u.side > 0 ? Math.max(u.en, 62 + .5 * moodOf()) : 100, u.en + (u.cut ? -3 : 7) * dd); u.en = Math.max(0, u.en); u.dig = Math.min(100, u.dig + 11 * dd); if (u.cut) u.arms = Math.max(5, u.arms - 2.5 * dd); }
      if (u.st === 'fight') {
        const def = fights.has(u), lim = u.cut ? 7 : def ? 17 : 24;
        if (u.en <= lim || u.men < u.max * .22) {
          const foes = L.filter(e => e.side !== u.side && kmd(e, u) < 26);
          if (u.cut && (def || u.en < 8)) { surrender(u, foes); return; }
          if (def) { const c = compOf(u), to = retreat(u, foes, c && c.side === u.side ? c.set : null); if (!to) { if (u.en < 8) surrender(u, foes); return; }
            u.order = { k: u.order.k === 'auto' ? 'auto' : 'hold', by: 'cmd', to, t: '' }; u.st = 'back'; u.backH = 0; paths.delete(u.id); u.dig = 0; if (u.side > 0) { say('back', u, who(u) + ' не удержался и отходит. ' + lossText(u), true); simOut.lost++; } else { if (canSee(u)) say('eback', u, 'Противник не выдержал и отходит. ' + (surname(u) ? 'Это ' + who(u) + '.' : ''), false); simOut.won++; } }
          else { const t = u.order.t; u.order = { k: u.order.k === 'auto' ? 'auto' : 'hold', by: 'cmd' }; u.st = ''; u.next = 48; simOut.failed++; if (u.side > 0) say('tired', u, who(u) + ' выдохся и остановил наступление' + (t ? '. Цель была ' + t : '') + '. ' + lossText(u), true); }
        }
      }
    });
    /* движение */
    T().list.forEach(u => {
      if (u.st !== 'move' && u.st !== 'back') { if (u.st === 'fight' && u.block && u.fightAdv) return; return; }
      const p = pathOf(u); if (!p) { u.order = { k: u.order.k === 'auto' ? 'auto' : 'hold', by: u.order.by }; if (u.st === 'back') u.st = ''; return; }
      let left = h * (u.st === 'back' ? 1.25 : u.en < 30 ? .7 : 1) * (simFuel ? 1 : .75) + (u.carry || 0); const st = W(); let moved = false;
      while (p.i < p.c.length - 1) { const a = p.c[p.i], b = p.c[p.i + 1], dg = a % st.nx !== b % st.nx && Math.floor(a / st.nx) !== Math.floor(b / st.nx), c = cellH(st, b, a, u.side, u.sap, dg); if (c > left) break; left -= c; p.i++; moved = true; const q = llOf(b); u.lon = q[0]; u.lat = q[1]; if (u.st !== 'back' && G[b] === -u.side || u.st !== 'back' && tickN % 2 === 0) land += takeLand(u, clamp(4.5 + u.men / 110, 5, 12)); }
      u.carry = p.i < p.c.length - 1 ? Math.min(left, 14) : 0;
      if (p.i >= p.c.length - 1) {
        const t = u.order.t, mine = u.order.by === 'me' || u.order.by === 'gm'; land += u.st === 'back' ? 0 : takeLand(u, clamp(6 + u.men / 90, 7, 15)); const bk = u.st === 'back'; u.st = ''; u.carry = 0; paths.delete(u.id); u.order = { k: u.order.k === 'auto' ? 'auto' : 'hold', by: u.order.by }; u.next = bk ? 60 : 16 + rng() * 24;
        if (u.side > 0 && mine && !bk) say('done', u, who(u) + ' на месте' + (t ? ': ' + t : '') + '.', false);
      }
    });
    /* города меняют хозяина вместе с округой */
    if (land || tickN % 4 === 0) {
      simOut.land = true; WarSim.syncMarkers(G, pol).forEach(m => { const ours = m.status === 'gov', u = all(ours ? 1 : -1).sort((a, b) => kmd(a, m) - kmd(b, m))[0]; say('town', u, (ours ? (u ? who(u) + ' взял ' : 'Наши взяли ') : 'Противник занял ') + placeWord(m) + '.', true); });
    }
    spot();
  }
  let simFuel = true;
  const placeWord = m => { const n = m.name || m.id; return /^Пост|^Переправа/.test(n) ? n.charAt(0).toLowerCase() + n.slice(1) : (m.kind === 'post' ? 'пост ' : 'город ') + n; };
  const placeIn = u => { const q = nearPlace(u, 25); return q ? ' (' + q.m.name + ')' : ''; };
  const lossText = u => u.lost > 15 ? 'Потери ' + Math.round(u.lost / 10) * 10 + ' человек.' : '';
  function surrender(u, foes) {
    const L = T().list; L.splice(L.indexOf(u), 1); paths.delete(u.id); simOut.surr.push({ id: u.id, side: u.side, men: Math.round(u.men), who: who(u) }); const f = foes.slice().sort((a, b) => kmd(a, u) - kmd(b, u))[0]; if (f) { f.arms = Math.min(100, f.arms + clamp(u.men * u.arms / Math.max(200, f.men) * .25, 2, 18)); takeLand(f, 14); }
    /* округа сдавшегося переходит победителю */
    const k = WarSim.landCell(WarSim.cellOf(u.lon, u.lat)), c = WarSim.components(G).find(c => c.set.has(k) && c.side === u.side), lock = WarSim.lockedFor(-u.side); if (c && c.size < 4200 && !all(u.side).some(q => c.set.has(WarSim.landCell(WarSim.cellOf(q.lon, q.lat))))) c.cells.forEach(k => { if (!(lock && lock.has(k))) G[k] = -u.side; }); cuts = null;
    say(u.side > 0 ? 'surr' : 'esurr', u, u.side > 0 ? who(u) + ' окружён и сдался. В плену ' + Math.round(u.men / 10) * 10 + ' человек.' : (surname(u) ? who(u) : label(u)) + ' сложил оружие. В плену ' + Math.round(u.men / 10) * 10 + ' человек.', true);
  }

  /* ---------- прогон хода ---------- */
  function begin(toISO, flags) {
    if (!ensure()) return null; G = WarSim.gridOf(S.world_truth.map.political); paths = new Map(); cuts = null; tickN = 0; simFlags = flags || {}; rng = seeded((S.turn + 1) * 7919 + (S.troops.seed || (S.troops.seed = Math.floor(Math.random() * 1e9)))); simEv = []; S.sim_at = S.clock;
    const K = S.player_known.stock; simFuel = !(K && K.v && K.v.fuel <= 3);
    simOut = { won: 0, lost: 0, failed: 0, dead: { g: 0, e: 0 }, surr: [], land: false, from: S.clock, to: toISO, g0: share(-1), men0: { g: sizeOf(1), e: sizeOf(-1) } }; all().forEach(u => { u.lost = 0; });
    /* Сен-Луи берут штурмом, только если туда послали войска */
    all(1).forEach(u => { if (u.order.to && u.order.by !== 'cmd') assaultCheck(u.order.to); }); return simOut;
  }
  function assaultCheck(to) { const N = SCENARIO_PACK.north_node; if (kmd(xy(to), N) > 12) return; [S.world_truth, S.player_known].forEach(K => { const m = K.map.political.markers.saint_louis; if (m && m.status === 'enemy') { m.situation = 'assault'; m.upd = S.turn; } }); }
  const share = () => G ? WarSim.share(G) : 0;
  /* земля — на карту: линии фронта строятся заново */
  function paint() { if (!G) return; const pol = S.world_truth.map.political; WarSim.commit(G, pol); G = WarSim.gridOf(pol); WarSim.knownFrom(pol, S.player_known.map.political); simOut.land = false; cuts = null; }
  /* посреди хода — быстро, без полной уборки: та делается один раз в конце */
  function glance() { if (!G) return; const pol = S.world_truth.map.political, k = S.player_known.map.political; WarSim.peek(G, pol); k.ctl = pol.ctl; k.fronts = clone(pol.fronts); WarSim.syncMarkers(G, k); simOut.land = false; }
  function stepTo(h) { const n = simEv.length; S.sim_at = new Date(Date.parse(S.sim_at) + h * 36e5).toISOString(); step(h); return simEv.slice(n); }
  function finish() {
    const days = Math.max(.1, (Date.parse(simOut.to) - Date.parse(simOut.from)) / 864e5); refill(days); paint(); const E = S.world_truth.enemy, es = share(), st = W(), km = st.N ? 1 : 1;
    /* конец войны: у противника не осталось ни войск, ни земли, которую он мог бы держать */
    let ended = null; if (!E.defeated && !all(-1).length) { const lk = WarSim.lockedFor(1) || new Set(); for (let k = 0; k < st.N; k++) if (st.ins[k] && G[k] < 0 && !lk.has(k)) G[k] = 1; paint(); if (WarSim.share(G) < .002 || !all(-1).length) { E.defeated = simOut.to; ended = 'gov'; } } else if (!E.victorious && es > .97) { E.victorious = simOut.to; ended = 'enemy'; }
    E.pyramid_level = Math.round(clamp(sizeOf(-1) / 2400 * 14 + es * 40, 0, 100)); E.force = 'сейчас ' + sizeOf(-1) + ' человек в отрядах';
    /* победы поднимают дух, поражения и плен бьют по нему; со временем он тянется к тому, что держат порядок и жалованье */
    { const M = S.world_truth.metrics, r = simOut, own = r.surr.filter(s => s.side > 0).length, foe = r.surr.length - own, lostT = simEv.filter(e => e.k === 'town' && /^Противник/.test(e.text)).length, gotT = simEv.filter(e => e.k === 'town').length - lostT, b = 45 + (M.stability || 40) * .3, d = r.won * .8 - r.lost * 1.5 - r.failed * .6 - own * 4 + foe * 3 + gotT * 1.2 - lostT * 1.8 + (b - M.army) * (1 - Math.pow(.5, days / 120)); M.army = Math.round(clamp(M.army + clamp(d, -14, 12), 0, 100) * 10) / 10; if (S.player_known.metrics) S.player_known.metrics.army = M.army;
      if (M.army < 32) { const n = Math.round(sizeOf(1) * (32 - M.army) * .00035 * days); if (n > 4) { addMen(-n); simEv.push({ k: 'run', t: simOut.to, text: 'Из частей ушли домой ' + n + ' человек: люди устали и не верят в приказы.', lon: -16.9, lat: 14.8 }); } } }
    T().ev = simEv.slice(-40); const r = simOut, cell = st.kx * st.ky, d = (r.g0 - es) * st.ins.reduce((a, b) => a + b, 0) * cell;
    return { ops: r.won + r.lost + r.failed, won: r.won, lost: r.lost, failed: r.failed, km2_gov: Math.max(0, Math.round(d)), km2_enemy: Math.max(0, Math.round(-d)), notes: [], dispatches: [], ended, share_enemy: Math.round(es * 1000) / 10, бои_хода: simEv.filter(e => e.k !== 'done').slice(-24).map(e => String(e.t).slice(0, 16).replace('T', ' ') + ' ' + e.text), потери: { наши: Math.round(r.dead.g), противника: Math.round(r.dead.e) }, сдались: r.surr.length ? r.surr.map(s => s.who + ', ' + s.men + ' человек, ' + (s.side > 0 ? 'наши' : 'люди Диа')) : undefined };
  }

  /* ---------- пополнение, дезертиры, груз ---------- */
  function refill(days) {
    const K = T(), E = S.world_truth.enemy; K.train = K.train || []; K.ships = K.ships || [];
    /* новобранцы идут туда, где людей меньше всего */
    K.train = K.train.filter(t => { if (t.at > simOut.to) return true; addMen(t.men, true); simEv.push({ k: 'men', t: t.at, text: t.men + ' новобранцев закончили учёбу и пришли в части.', lon: -16.93, lat: 14.79 }); return false; });
    K.ships = K.ships.filter(s => { if (s.at > simOut.to) return true; addArms(s.d); simEv.push({ k: 'ship', t: s.at, text: 'Груз оружия пришёл в Дакар: ' + s.from + '.', lon: -17.43, lat: 14.68 }); return false; });
    /* легкораненые возвращаются, а раз в неделю приходит немного добровольцев */
    all(1).forEach(u => { if (!u.cut && u.men < u.max && u.st !== 'fight') { const n = Math.min(u.max - u.men, u.max * .006 * days); u.men += n; K.pool = Math.max(0, K.pool - n); } });
    const sh = share(); all(-1).forEach(u => { if (!u.cut && u.st !== 'fight') { u.men = Math.min(u.max * (1 + sh), u.men + u.max * (.004 + .02 * sh) * days); u.arms = Math.min(75, u.arms + .25 * days); } });
    /* разбитая сторона, у которой осталась земля, собирает новый отряд */
    if (!E.defeated && sh > .03 && sizeOf(-1) < 2400 * clamp(sh * 9, .3, 1.6) && rng() < 1 - Math.pow(.985, days)) spawn(sh);
    all().forEach(u => { u.men = Math.round(u.men); ['en', 'arms', 'dig'].forEach(k => { u[k] = Math.round(u[k] * 10) / 10; }); }); K.pool = Math.round(K.pool);
  }
  function spawn(sh) { const n = WarSim.nodesOf(S.world_truth.map.political).filter(n => G[n.k] === -1).sort((a, b) => b.w - a.w)[0]; if (!n) return null; T().n++; const u = { id: 'e' + T().n + '_' + S.turn, side: -1, cmd: '', name: 'Новый отряд Диа', men: 250, max: 450, en: 60, arms: 40, dig: 10, lon: n.m.lon, lat: n.m.lat, order: { k: 'auto', by: 'cmd' }, st: '' }; T().list.push(u); return u; }
  /* прибавить или убавить людей: плюс — слабым батальонам, минус — у всех понемногу */
  function addMen(n, free) { const L = all(1); if (!L.length || !n) return; if (n > 0) { let left = n; L.slice().sort((a, b) => a.men / a.max - b.men / b.max).forEach(u => { const k = Math.min(left, Math.max(0, u.max - u.men)); u.men += k; left -= k; }); if (left > 0) { const u = L.slice().sort((a, b) => a.men - b.men)[0]; u.men += left; u.max = Math.max(u.max, u.men); } if (!free) T().pool = Math.max(0, T().pool - n); } else { const t = sizeOf(1); L.forEach(u => { u.men = Math.max(30, Math.round(u.men + n * u.men / t)); }); } L.forEach(u => { u.men = Math.round(u.men); }); }
  function addArms(d) { const L = all(1); let left = d * L.length; L.slice().sort((a, b) => a.arms - b.arms).forEach((u, i) => { const k = Math.min(left, d * (i < L.length / 2 ? 1.5 : .5), 100 - u.arms); u.arms = clamp(Math.round((u.arms + k) * 10) / 10, 5, 100); left -= k; }); }

  /* ---------- слова игрока и решения ведущего ---------- */
  /* приказ словами: «Конате, взять Кедугу», «отвести Ндао к Тиесу» */
  function fromWords(list) {
    if (!on() || typeof placeIndex !== 'function') return; const idx = placeIndex().filter(p => p.lon > -17.8 && p.lon < -11.2 && p.lat > 12.2 && p.lat < 16.8 && p.kind !== 'region' && p.kind !== 'province');
    (list || []).forEach(o => { const t = ' ' + String(o.text || '').toLowerCase() + ' '; if (o.trp) return; const go = /наступ|атак|штурм|удар|взять|захват|занять|освобод|выдвин|двин|перебро|перевест|отправ|отвест|отойти|отступ|послать/.test(t), hold = /держать|удержи|оборон|окоп|закреп|не отступать|стоять/.test(t); if (!go && !hold) return;
      const named = all(1).filter(u => { const n = surname(u); return n && stemRe(n) && stemRe(n).test(t); }); let to = null, pos = -1; idx.forEach(p => { if (p.name.length < 3) return; const r = stemRe(p.name), m = r && t.match(r); if (m && m.index > pos) { pos = m.index; to = p; } });
      if (go && to) { const L = named.length ? named : all(1).filter(u => u.en > 30 && !(u.order.to && u.order.by === 'me')).sort((a, b) => kmd(a, to) - kmd(b, to)).slice(0, 2); together(L.map(u => u.id), [to.lon, to.lat], 'me'); }
      else if (hold && named.length) named.forEach(u => setOrder(u, 'hold', null, 'me')); });
  }
  /* ведущий: приказы людей Диа, самовольство, переход к другим, пополнение */
  function fromGM(L, at) {
    if (!on()) return; G = null; (Array.isArray(L) ? L : []).slice(0, 10).forEach(x => {
      const u = x && get(String(x.id || '')); if (!u) return; const why = str(x.why, 160);
      if (x.side === 'gov' || x.side === 'enemy') { const s = x.side === 'gov' ? 1 : -1; if (s !== u.side && why) { u.side = s; u.order = { k: s > 0 ? 'hold' : 'auto', by: 'cmd' }; paths.delete(u.id); S.hidden_log.push({ t: at, what: who(u) + ' перешёл на другую сторону: ' + why }); T().turned = (T().turned || []).concat(u.id).slice(-9); } }
      if (isFinite(+x.men) && +x.men) { u.men = clamp(Math.round(u.men + clamp(+x.men, -400, 400)), 40, 2500); u.max = Math.max(u.max, u.men); } if (isFinite(+x.arms) && +x.arms) u.arms = clamp(u.arms + clamp(+x.arms, -25, 25), 5, 100); if (isFinite(+x.rest) && +x.rest) u.en = clamp(u.en + clamp(+x.rest, -30, 30), 5, 100);
      const mine = u.side > 0 && u.order.by === 'me' && u.order.to; if (mine && !x.disobey) return;
      if (x.do === 'hold') setOrder(u, 'hold', null, 'gm'); else if (x.do === 'auto') u.order = { k: 'auto', by: 'gm' };
      else if (x.do === 'go') { let to = null, t = ''; if (Array.isArray(x.to) && isFinite(+x.to[0])) to = [+x.to[0], +x.to[1]]; else if (x.to) { const p = placeIndex().find(p => p.name.toLowerCase() === String(x.to).toLowerCase()) || placeIndex().find(p => stemRe(p.name) && stemRe(p.name).test(' ' + String(x.to).toLowerCase())); if (p) { to = [p.lon, p.lat]; t = p.name; } } if (to) { setOrder(u, 'go', to, 'gm', t); if (u.side < 0) { u.order.k = 'auto'; u.next = 96; paths.delete(u.id); } } }
    });
  }
  const ctx = () => on() ? { как_читать: 'силы — насколько люди отдохнули, 0–100; вооружение 0–100; окопы 0–100. Бои уже посчитаны игрой.', батальоны: all().map(u => ({ id: u.id, чьи: u.side > 0 ? 'Сарра' : 'Диа', командир: u.cmd && npcOf(u.cmd) ? npcOf(u.cmd).name : undefined, имя: u.name, где: whereIs(u), людей: u.men, силы: Math.round(u.en), вооружение: Math.round(u.arms), окопы: Math.round(u.dig), занят: u.cut ? 'в окружении' : u.st === 'fight' ? 'ведёт бой' : u.order.to ? 'идёт: ' + (u.order.t || whereIs(xy(u.order.to))) : 'стоит', приказ_дал: { me: 'Сарр', gm: 'сам командир', cmd: 'сам командир' }[u.order.by], штаб_видит: u.side < 0 ? !!(u.seen && u.seen.live) : undefined })), можно_призвать: T().pool, учатся: (T().train || []).reduce((n, t) => n + t.men, 0) || undefined, оружие_в_пути: (T().ships || []).map(s => s.from + ', будет ' + s.at.slice(0, 10)) } : undefined;
  /* восстание после разгрома: у земли, которую подняли, появляется отряд */
  function rise() { if (!on() || all(-1).length) return; G = WarSim.gridOf(S.world_truth.map.political); const u = spawn(share()); if (u) { u.men = 400; u.max = 600; } }
  const stopNow = () => { simOut.to = S.sim_at; };
  /* ведущий двигает фронт старым способом: пока войска на карте, это приказ ближайшему отряду, а не перекраска земли */
  function gmOps(ops, g) {
    if (!on() || !all().length) return ops; G = g; paths = new Map(); return ops.filter(o => {
      if (o.kind === 'line') return false; const p = o.kind === 'push' ? o.to : o.at, k = WarSim.landCell(WarSim.cellOf(p[0], p[1])); if (k < 0) return false; const side = o.kind === 'town' ? o.side : -g[k]; if (!side) return false;
      if (o.kind === 'town' && !all(-side).some(u => kmd(u, xy(p)) < 15)) return true; const u = all(side).filter(u => !(u.side > 0 && u.order.by === 'me' && u.order.to) && kmd(u, xy(p)) < 120).sort((a, b) => kmd(a, xy(p)) - kmd(b, xy(p)))[0]; if (!u && side < 0 && o.kind === 'town') return true;
      if (u) { setOrder(u, side < 0 ? 'auto' : 'go', p, 'gm'); if (side < 0) u.next = 96; } return false;
    });
  }
  const reset = () => { G = null; paths = new Map(); cuts = null; };
  return { on, ensure, all, get, label, who, surname, rankOf, kmd, setOrder, forecast, pathOf, llOf, begin, stepTo, glance, paint, finish, fromWords, fromGM, ctx, sizeOf, armsOf, spawn, addMen, addArms, whereIs, nearPlace, reset, together, assaultCheck, moodOf, gmOps, stopNow, rise, route, STEP_H, out: () => simOut, grid: () => G };
})();

/* ============================================================
   Войска поверх карты: командиры в кольце сил, стрелки приказов, карточка, ход на глазах.
   ============================================================ */
const TroopsUI = (() => {
  let host = null, svg = null, box = null, nodes = new Map(), disp = new Map(), sel = [], more = false, line = null, drag = null, playing = false, paused = null, queued = 0, fights = [];
  const SVGN = 'http://www.w3.org/2000/svg', se = (t, a, p) => { const e = document.createElementNS(SVGN, t); Object.keys(a).forEach(k => e.setAttribute(k, a[k])); if (p) p.append(e); return e; };
  const men = n => Math.round(n).toLocaleString('ru-RU').replace(/\u00a0/g, '\u2009'), rnd10 = n => Math.round(n / 10) * 10;
  const can = () => Troops.on() && !rulerOut() && !rulerDead() && (!busy || !!paused);
  const shown = u => u.side > 0 || u.seen;
  const live = u => u.side > 0 || u.seen && u.seen.live;
  const posOf = u => live(u) ? disp.get(u.id) || [u.lon, u.lat] : [u.seen.lon, u.seen.lat];
  const enWord = v => v > 75 ? 'отдохнули' : v > 50 ? 'подустали' : v > 28 ? 'измотаны' : 'валятся с ног';
  const arWord = v => v > 72 ? 'вооружены хорошо' : v > 52 ? 'винтовок хватает' : v > 32 ? 'мало автоматов' : 'стрелять почти нечем';
  const moodWord = v => v > 72 ? 'рвутся в бой' : v > 54 ? 'держатся уверенно' : v > 40 ? 'устали от войны' : v > 28 ? 'ропщут' : 'готовы разойтись по домам';

  function init() {
    if (host || !$('#mapwrap')) return; host = el('div'); host.id = 'trp'; svg = se('svg', {}, host); $('#map').after(host); MapView.onCam(schedule);
    $('#mapwrap').addEventListener('contextmenu', e => { if (!sel.length || !can() || e.target.closest('#trcard')) return; const w = host.getBoundingClientRect(), p = MapView.s2ll(e.clientX - w.left, e.clientY - w.top); e.preventDefault(); e.stopImmediatePropagation(); give(sel, p); }, true);
    $('#map').addEventListener('click', () => { if (sel.length && !line) pick(null); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && (sel.length || line)) { line = null; pick(null); } });
    host.addEventListener('pointerdown', lineDown); addEventListener('pointermove', onMove); addEventListener('pointerup', onUp); addEventListener('pointercancel', () => { drag = null; if (line) line.pts = []; tip(); draw(); });
  }
  const schedule = () => { if (queued) return; queued = 1; Promise.resolve().then(() => { queued = 0; place(); }); };

  /* ---------- значки ---------- */
  function face(u) { const p = u.cmd && (u.side > 0 || live(u) || u.seen) && Troops.surname(u) ? portraitFor(u.cmd) : null; return p; }
  function render() {
    init(); if (!host) return; const L = Troops.on() ? Troops.all().filter(shown) : []; const ids = new Set(L.map(u => u.id)); nodes.forEach((n, id) => { if (!ids.has(id)) { n.remove(); nodes.delete(id); } }); sel = sel.filter(id => Troops.get(id));
    L.forEach(u => {
      let b = nodes.get(u.id); if (!b) { b = el('button', 'tu'); b.type = 'button'; b.dataset.id = u.id; b.innerHTML = '<i class="tu-r"><i class="tu-f"></i></i>'; b.addEventListener('pointerdown', e => down(e, u.id)); b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && !drag && !playing) hover(u.id); }); b.addEventListener('pointerleave', () => { if (!drag) tip(); }); b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(u.id, e.shiftKey); } }); host.append(b); nodes.set(u.id, b); }
      const on = live(u), f = face(u), fe = b.querySelector('.tu-f'), c = ['tu', u.side > 0 ? 'own' : 'foe', on ? '' : 'old', on && u.st === 'fight' ? 'war' : '', on && u.dig > 55 && !u.st ? 'dug' : '', on && u.cut ? 'cut' : '', sel.includes(u.id) ? 'on' : '', u.st === 'back' && on ? 'bk' : ''].filter(Boolean).join(' '); if (b.className !== c) b.className = c;
      b.style.setProperty('--e', Math.round(on ? u.en : 0) + '%'); if (fe.dataset.p !== (f || '-')) { fe.dataset.p = f || '-'; fe.style.backgroundImage = f ? 'url("' + f + '")' : ''; fe.textContent = f ? '' : '?'; if (!f && u.side < 0 && on) fe.innerHTML = Ic('mil'); if (!f && u.side > 0) fe.innerHTML = Ic('mil'); }
      b.setAttribute('aria-label', Troops.who(u) + ', ' + men(u.side > 0 ? u.men : u.seen.men) + ' человек');
    });
    place(); card();
  }
  const sizeAt = p => p < 62 ? 0 : p < 125 ? 26 : p < 260 ? 34 : 44;
  /* ---------- расстановка: значки не налезают друг на друга ---------- */
  function place() {
    if (!host) return; const ppd = MapView.ppd(), D = S.ui && S.ui.mapMode === 'unite' ? 0 : sizeAt(ppd); host.classList.toggle('off', !D); if (!D) { svg.textContent = ''; ships(ppd); return; } host.style.setProperty('--d', D + 'px');
    /* стоит у города — значок встаёт над ним, чтобы не закрывать название */
    const T0 = Object.values(KM().political.markers || {}).filter(m => isFinite(m.lon)).map(m => MapView.ll2s(m.lon, m.lat)), P = []; nodes.forEach((b, id) => { const u = Troops.get(id); if (!u) return; const q = posOf(u), s = MapView.ll2s(q[0], q[1]); const near = T0.some(m => Math.hypot(m[0] - s[0], m[1] - s[1]) < D * .5); P.push({ b, u, x: s[0], y: s[1] - (near ? D * .78 : 0), ox: s[0], oy: s[1] }); });
    const gap = D + 4; for (let n = 0; n < 8; n++) { let any = false; for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const a = P[i], c = P[j]; let dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy); if (d >= gap) continue; if (d < .5) { dx = i % 2 ? 1 : -1; dy = .6; d = 1.17; } const k = (gap - d) / 2 / d; a.x -= dx * k; a.y -= dy * k; c.x += dx * k; c.y += dy * k; any = true; } if (!any) break; }
    place.P = new Map(P.map(p => [p.u.id, p])); P.forEach(p => { p.b.style.transform = `translate(${(p.x - D / 2).toFixed(1)}px,${(p.y - D / 2).toFixed(1)}px)`; }); draw(D, P);
  }
  /* ---------- стрелки, бои, груз ---------- */
  const chaikin = L => { const o = [L[0]]; for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1]; o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } o.push(L[L.length - 1]); return o; };
  function ribbon(L, w) {
    if (L.length < 2) return ''; for (let i = 0; i < 2; i++) L = chaikin(L); const acc = [0]; for (let i = 1; i < L.length; i++) acc.push(acc[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1])); const len = acc[acc.length - 1]; if (len < w * 1.2) return ''; const head = Math.min(w * 1.7, len * .5), A = [], B = []; let tip0 = null, dir = null;
    for (let i = 0; i < L.length; i++) { const s = acc[i]; if (s > len - head) break; const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, h = w * (.22 + .78 * s / len) / 2; A.push([L[i][0] + nx * h, L[i][1] + ny * h]); B.unshift([L[i][0] - nx * h, L[i][1] - ny * h]); tip0 = L[i]; }
    const e = L[L.length - 1]; dir = [e[0] - tip0[0], e[1] - tip0[1]]; const l = Math.hypot(dir[0], dir[1]) || 1, nx = -dir[1] / l, ny = dir[0] / l; A.push([tip0[0] + nx * w, tip0[1] + ny * w], e, [tip0[0] - nx * w, tip0[1] - ny * w]); return 'M' + A.concat(B).map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L') + 'Z';
  }
  const scr = C => { const o = []; for (let i = 0; i < C.length; i += C.length > 40 ? 4 : 3) o.push(MapView.ll2s(...Troops.llOf(C[i]))); const z = MapView.ll2s(...Troops.llOf(C[C.length - 1])); const q = o[o.length - 1]; if (Math.hypot(q[0] - z[0], q[1] - z[1]) > 1) o.push(z); return o; };
  function draw(D, P) {
    if (!svg) return; D = D || draw.D; P = P || draw.P; if (!D || !P) return; draw.D = D; draw.P = P; svg.textContent = ''; const w = clamp(D * .42, 9, 18), by = place.P || new Map();
    P.forEach(p => { const u = p.u; if (Math.hypot(p.x - p.ox, p.y - p.oy) > D * .9) { se('path', { d: `M${p.x.toFixed(1)} ${p.y.toFixed(1)}L${p.ox.toFixed(1)} ${p.oy.toFixed(1)}`, class: 'tr-lead' }, svg); se('circle', { cx: p.ox.toFixed(1), cy: p.oy.toFixed(1), r: 2.6, class: 'tr-dot' + (u.side > 0 ? '' : ' foe') }, svg); }
      if (u.side < 0 || !u.order.to || rulerOut() || drag && drag.move && drag.ids.includes(u.id)) return; const q = Troops.pathOf(u); if (!q) return; const L = scr(q.c.slice(q.i)); L[0] = [p.x, p.y]; const d = ribbon(L, w); if (d) se('path', { d, class: 'tr-arr' + (u.st === 'back' ? ' bk' : u.order.by === 'me' ? '' : ' self') + (sel.includes(u.id) ? ' on' : '') }, svg); });
    /* бой: вспышка между противниками */
    P.forEach(p => { if (p.u.st !== 'fight' || !p.u.with || !live(p.u)) return; const e = by.get(p.u.with); if (!e || p.u.side < 0) return; const x = (p.x + e.x) / 2, y = (p.y + e.y) / 2, r = D * .36; let s = ''; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, k = i % 2 ? r * .45 : r * (i % 4 ? .8 : 1); s += (i ? 'L' : 'M') + (x + Math.cos(a) * k).toFixed(1) + ' ' + (y + Math.sin(a) * k).toFixed(1); } const g = se('g', { class: 'tr-fire', style: `transform-origin:${x.toFixed(1)}px ${y.toFixed(1)}px` }, svg); se('path', { d: s + 'Z' }, g); se('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: (r * .3).toFixed(1) }, g); });
    if (drag && drag.move) { const a = by.get(drag.ids[0]); (drag.fc && drag.fc.paths || []).forEach(q => { const p = by.get(q.u.id), L = scr(q.c); if (p) L[0] = [p.x, p.y]; const d = ribbon(L, w * 1.15); if (d) se('path', { d, class: 'tr-arr on plan' }, svg); }); if (!drag.fc && a) se('path', { d: `M${a.x} ${a.y}L${drag.x} ${drag.y}`, class: 'tr-lead' }, svg); }
    if (line && line.pts.length > 1) se('path', { d: 'M' + line.pts.map(q => MapView.ll2s(...q).map(v => v.toFixed(1)).join(' ')).join('L'), class: 'tr-line' }, svg);
    ships(MapView.ppd());
  }
  /* путь корабля: от порта до Дакара по морю */
  const SEA = { marseille: [[5.3, 43.2], [2.5, 40.2], [-1.5, 36.9], [-5.6, 35.95], [-8.5, 34.6], [-12.5, 30.2], [-16.9, 25.5], [-18.3, 20], [-18, 15.6], [-17.45, 14.68]], odessa: [[30.8, 46.4], [29.3, 41.3], [26.2, 39.9], [24.6, 37.2], [22.6, 35.9], [17, 35.3], [10.9, 37.6], [3, 37.3], [-5.6, 35.95], [-8.5, 34.6], [-12.5, 30.2], [-16.9, 25.5], [-18.3, 20], [-18, 15.6], [-17.45, 14.68]] };
  function ships(ppd) {
    host.querySelectorAll('.tr-ship').forEach(x => x.remove()); if (!Troops.on()) return; (S.troops.ships || []).forEach(s => {
      const R = SEA[s.way]; if (!R) return; const T0 = Date.parse(s.since), T1 = Date.parse(s.at), k = clamp((Date.parse(S.sim_at && playing ? S.sim_at : S.clock) - T0) / (T1 - T0), .02, .97), acc = [0]; for (let i = 1; i < R.length; i++) acc.push(acc[i - 1] + Math.hypot(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1])); const at = k * acc[acc.length - 1]; let i = 1; while (i < R.length - 1 && acc[i] < at) i++; const q = (at - acc[i - 1]) / (acc[i] - acc[i - 1]), lon = R[i - 1][0] + (R[i][0] - R[i - 1][0]) * q, lat = R[i - 1][1] + (R[i][1] - R[i - 1][1]) * q, p = MapView.ll2s(lon, lat);
      const rest = [[lon, lat]].concat(R.slice(i)).map(z => MapView.ll2s(z[0], z[1]).map(v => v.toFixed(1)).join(' ')); se('path', { d: 'M' + rest.join('L'), class: 'tr-sea' }, svg);
      const b = el('div', 'tr-ship'); b.innerHTML = '<svg viewBox="0 0 40 26"><path d="M3 15h34l-4 8H8z"/><path d="M12 15v-5h12v5zM15 10V6h6v4zM28 15V4M28 5l6 6"/></svg>'; b.style.transform = `translate(${(p[0] - 17).toFixed(1)}px,${(p[1] - 14).toFixed(1)}px)`; b.title = s.from + ': оружие будет в Дакаре ' + fmtDate(s.at); host.append(b); });
  }

  /* ---------- выбор и приказ ---------- */
  function pick(id, add) {
    if (!id) sel = []; else if (add) sel = sel.includes(id) ? sel.filter(x => x !== id) : sel.concat(id); else sel = [id]; if (!sel.length) more = false; if (sel.length && typeof closeInspector === 'function') closeInspector(); render();
  }
  function tap(id, shift) { const u = Troops.get(id); if (!u) return; tip(); if ((shift || more) && sel.length && u.side > 0) return pick(id, true); pick(sel.length === 1 && sel[0] === id ? null : id); }
  function down(e, id) {
    if (e.button) return; e.stopPropagation(); e.preventDefault(); const u = Troops.get(id); if (!u) return; try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) { } tip();
    drag = { id, ids: sel.includes(id) ? sel.slice() : [id], x0: e.clientX, y0: e.clientY, pid: e.pointerId, touch: e.pointerType === 'touch', shift: e.shiftKey, ok: u.side > 0 && can(), move: false, t: 0 };
  }
  function onMove(e) {
    if (line && line.down) { const w = host.getBoundingClientRect(), p = MapView.s2ll(e.clientX - w.left, e.clientY - w.top), q = line.pts[line.pts.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) * MapView.ppd() > 7) { line.pts.push(p); draw(); } return; }
    if (!drag || e.pointerId !== drag.pid || !drag.ok) return; if (!drag.move && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < (drag.touch ? 12 : 6)) return; if (!drag.move) { drag.move = true; host.classList.add('drg'); }
    const w = host.getBoundingClientRect(); drag.x = e.clientX - w.left; drag.y = e.clientY - w.top; drag.ll = MapView.s2ll(drag.x, drag.y); clearTimeout(drag.tm); const now = performance.now(), go = () => { if (!drag || !drag.move) return; drag.t = performance.now(); drag.fc = Troops.forecast(drag.ids, drag.ll); tip(planText(drag.fc, drag.ll), drag.x, drag.y, drag.touch); draw(); }; if (now - drag.t > 110) go(); else drag.tm = setTimeout(go, 110);
  }
  function onUp(e) {
    if (line && line.down) return lineUp(); if (!drag || e.pointerId !== drag.pid) return; const d = drag; drag = null; clearTimeout(d.tm); host.classList.remove('drg'); tip(); if (!d.move) return tap(d.id, d.shift || e.shiftKey); give(d.ids, d.ll);
  }
  function give(ids, ll) {
    const { n, bad } = Troops.together(ids.filter(id => { const u = Troops.get(id); return u && u.side > 0; }), ll, 'me'); if (n) S.troops.used = 1; const s = MapView.ll2s(ll[0], ll[1]); if (bad && !n) { tip([bad], s[0], s[1]); setTimeout(() => tip(), 2600); } if (n && !sel.length) sel = ids.slice(); if (!playing) save(); render();
  }
  const daysT = h => h < 20 ? 'меньше чем за день' : (n => 'за ' + n + ' ' + (n % 10 === 1 && n !== 11 ? 'день' : daysWord(n)))(Math.round(h / 24));
  function planText(f, ll) {
    if (!f) return ['Сюда не пройти', 'Дороги нет, или это уже чужая страна.']; const q = Troops.nearPlace({ lon: ll[0], lat: ll[1] }, 7), L = [q ? q.m.name : 'Сюда'];
    L.push((f.paths.length > 1 ? 'Подойдут вместе ' : 'Дойдут ') + daysT(f.h) + '. Идёт ' + men(rnd10(f.mine)) + ' человек.');
    if (f.at.length) { const a = f.at; L.push('Там ' + a.map(e => Troops.surname(e) ? Troops.who(e) : 'отряд противника').join(', ') + ', около ' + men(a.reduce((n, e) => n + e.men, 0)) + ' человек' + (a.some(e => e.dig > 50) ? '. Окопались.' : '.')); if (!f.known) { const o = a.find(e => !e.seen.live); if (o) L.push('Последний раз их видели ' + fmtDate(o.seen.t) + '.'); } }
    if (f.onWay.length) L.push('По дороге стоит противник, придётся прорываться.'); if (f.river) L.push('На пути река, переправа задержит.'); return L;
  }
  function tip(L, x, y, up) { let t = $('#trtip'); if (!L) { if (t) t.hidden = true; return; } if (!t) { t = el('div'); t.id = 'trtip'; $('#mapwrap').append(t); } t.hidden = false; t.textContent = ''; L.forEach((q, i) => t.append(el(i ? 'p' : 'b', '', q))); const w = host.clientWidth, h = host.clientHeight; x += 24; y += up ? -t.offsetHeight - 40 : 14; if (x + t.offsetWidth > w - (up ? 8 : 130)) x -= t.offsetWidth + 48; t.style.left = clamp(x, 8, w - t.offsetWidth - 8) + 'px'; t.style.top = clamp(y, 70, h - t.offsetHeight - 10) + 'px'; }
  function hover(id) { const u = Troops.get(id), p = place.P && place.P.get(id); if (!u || !p) return; tip(u.side > 0 ? [Troops.who(u), men(u.men) + ' человек, ' + enWord(u.en) + '.', stateText(u)] : foeText(u), p.x, p.y); }
  const foeText = u => { const w = Troops.surname(u) ? Troops.who(u) : 'Отряд противника', L = [w, 'Около ' + men(u.seen.men) + ' человек' + (u.seen.live ? (u.dig > 55 ? ', окопались.' : '.') : '.')]; L.push(!u.seen.live ? 'Видели здесь ' + fmtDate(u.seen.t) + '. Где они сейчас, штаб не знает.' : u.cut ? 'Окружены.' : u.st === 'fight' ? 'Ведут бой.' : u.st === 'back' ? 'Отходят.' : 'Стоят рядом с нашими.'); return L; };
  const stateText = u => (u.cut ? 'В окружении, подвоза нет. ' : '') + (u.st === 'fight' ? 'Ведёт бой.' : u.st === 'back' ? 'Отходит.' : u.order.wait > 0 ? 'Ждёт остальных, чтобы подойти вместе. Выйдет ' + fmtDate(new Date(Date.parse(S.clock) + u.order.wait * 36e5).toISOString()) + '.' : u.order.to ? (u.order.t ? 'Идёт: ' + u.order.t + '.' : 'Идёт к цели.') : u.order.k === 'auto' ? 'Действует по своему разумению.' : u.dig > 55 ? 'Окопался и держит оборону.' : 'Держит оборону.');
  function card() {
    let c = $('#trcard'); if (!sel.length) { if (c) c.remove(); return; } if (!c) { c = el('section'); c.id = 'trcard'; $('#mapwrap').append(c); } const key = JSON.stringify([sel, more, !!line, can(), sel.map(id => { const u = Troops.get(id); return [Math.round(u.men), Math.round(u.en), Math.round(u.arms), stateText(u)]; })]); if (c.dataset.k === key) return; c.dataset.k = key; c.textContent = '';
    const U = sel.map(Troops.get), u = U[0], x = el('button', 'tc-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Закрыть'); x.onclick = () => { line = null; pick(null); }; const fs = el('div', 'tc-fs'); U.slice(0, 4).forEach(q => { const f = el('i'), p = face(q); if (p) f.style.backgroundImage = 'url("' + p + '")'; else f.innerHTML = Ic('mil'); fs.append(f); }); fs.dataset.n = Math.min(4, U.length); const b = el('div', 'tc-b'); c.append(fs, b, x);
    if (u.side < 0) { const L = foeText(u); b.append(el('h4', '', L[0]), el('small', '', Troops.whereIs({ lon: u.seen.lon, lat: u.seen.lat })), el('p', '', L[1] + ' ' + L[2])); return; }
    const sum = U.reduce((n, q) => n + q.men, 0), avg = k => U.reduce((n, q) => n + q[k] * q.men, 0) / sum; b.append(el('h4', '', U.length > 1 ? U.length + ' ' + plural(U.length, 'батальон', 'батальона', 'батальонов') : Troops.who(u)), el('small', '', U.length > 1 ? U.map(q => Troops.surname(q) || Troops.label(q)).join(', ') : Troops.whereIs(u)), el('p', '', U.length > 1 ? 'Приказ получат все сразу.' : stateText(u)));
    const g = el('div', 'tc-g'), row = (a, v, t) => { const i = el('i'), s = el('i'); s.style.width = clamp(v, 2, 100) + '%'; s.className = v > 60 ? 'ok' : v > 33 ? 'md' : 'lo'; i.append(s); g.append(el('span', '', a), i, el('small', '', t)); }; row('Люди', sum / U.reduce((n, q) => n + q.max, 0) * 100, men(sum)); row('Силы', avg('en'), enWord(avg('en'))); row('Оружие', avg('arms'), arWord(avg('arms'))); b.append(g);
    if (!can()) { if (rulerOut()) b.append(el('p', 'tc-n', 'Армия подчиняется новой власти.')); return; }
    const r = el('div', 'tc-o'), B = (t, on, fn, ti) => { const z = el('button', on ? 'on' : '', t); z.type = 'button'; z.title = ti; z.onclick = fn; r.append(z); }, done = () => { if (!playing) save(); render(); };
    B('Держать оборону', U.every(q => q.order.k === 'hold' && !q.order.to), () => { U.forEach(q => Troops.setOrder(q, 'hold', null, 'me')); done(); }, 'Остановиться, окопаться и не уходить'); B('Пусть решает сам', U.every(q => q.order.k === 'auto'), () => { U.forEach(q => { q.order = { k: 'auto', by: 'me' }; q.next = 0; }); done(); }, 'Командир сам выбирает, когда наступать и когда ждать');
    B('Взять ещё батальон', more, () => { more = !more; line = null; done(); }, 'Нажмите на других командиров, и приказ получат все'); if (U.length > 1) B('Растянуть в линию', !!line, () => { line = line ? null : { pts: [] }; more = false; host.classList.toggle('ln', !!line); done(); }, 'Проведите линию по карте, батальоны встанут вдоль неё'); b.append(r);
    const say = more ? 'Нажмите на других командиров.' : line ? 'Проведите по карте линию обороны.' : !S.troops.used ? 'Потяните командира туда, куда ему идти.' : ''; if (say) b.append(el('p', 'tc-n', say));
  }
  function lineDown(e) { if (!line || e.button || e.target.closest('.tu')) return; e.stopPropagation(); e.preventDefault(); line.down = true; line.pts = []; try { host.setPointerCapture(e.pointerId); } catch (x) { } }
  function lineUp() {
    const P = line.pts; line.down = false; if (P.length < 2) return; const acc = [0]; for (let i = 1; i < P.length; i++) acc.push(acc[i - 1] + Math.hypot((P[i][0] - P[i - 1][0]) * .97, P[i][1] - P[i - 1][1])); const len = acc[acc.length - 1], U = sel.map(Troops.get).filter(u => u && u.side > 0), spot = U.map((_, n) => { const at = len * (n + .5) / U.length; let i = 1; while (i < P.length - 1 && acc[i] < at) i++; const k = (at - acc[i - 1]) / (acc[i] - acc[i - 1] || 1); return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * k, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * k]; });
    const left = U.slice(); let bad = ''; spot.forEach(p => { left.sort((a, b) => Troops.kmd(a, { lon: p[0], lat: p[1] }) - Troops.kmd(b, { lon: p[0], lat: p[1] })); const u = left.shift(); bad = Troops.setOrder(u, 'go', p, 'me', 'рубеж обороны') || bad; }); S.troops.used = 1; line = null; host.classList.remove('ln'); if (bad) { const s = MapView.ll2s(...P[0]); tip([bad], s[0], s[1]); setTimeout(() => tip(), 2600); } if (!playing) save(); render();
  }

  /* ---------- ход на глазах ---------- */
  const HARD = { back: 2, cut: 3, surr: 3, esurr: 3, ecut: 2, town: 2, hit: 1, tired: 1 };
  const weight = (e, long) => { let w = HARD[e.k] || 0; if (e.k === 'town' && /пост|переправ/i.test(e.text)) w = 1; return long && w < 3 && !(e.k === 'town' && w === 2) ? 0 : w; };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  function glide(from, ms) { return new Promise(done => { const t0 = performance.now(); let over = false; const end = () => { if (over) return; over = true; disp.clear(); done(); }, f = now => { if (over) return; const k = Math.min(1, (now - t0) / ms); Troops.all().forEach(u => { const a = from.get(u.id); if (a) disp.set(u.id, [a[0] + (u.lon - a[0]) * k, a[1] + (u.lat - a[1]) * k]); }); place(); if (k < 1) requestAnimationFrame(f); else end(); }; requestAnimationFrame(f); setTimeout(end, ms + 250); }); }
  function strip(x) {
    let b = $('#trplay'); if (!x) { if (b) b.remove(); return null; } if (!b) { b = el('section'); b.id = 'trplay'; b.setAttribute('aria-live', 'polite'); b.append(el('i', 'tp-f'), el('div', 'tp-t'), el('div', 'tp-o')); b.querySelector('.tp-t').append(el('b'), el('p')); document.body.append(b); }
    b.querySelector('b').textContent = fmtDate(S.sim_at) + ', ' + fmtTime(S.sim_at); if (x.text != null) b.querySelector('p').textContent = x.text; const f = b.querySelector('.tp-f'); if ('face' in x) { f.style.backgroundImage = x.face ? 'url("' + x.face + '")' : ''; f.hidden = !x.face; }
    if (x.btn) { const o = b.querySelector('.tp-o'); o.textContent = ''; x.btn.forEach(([t, main, fn]) => { const z = el('button', 'act' + (main ? ' main' : ''), t); z.type = 'button'; z.onclick = fn; o.append(z); }); } b.classList.toggle('stop', !!x.stop); return b;
  }
  const evFace = e => { const u = Troops.get(e.id); return u && live(u) ? face(u) : null; };
  /* идёт от S.clock до to. until — остановиться насовсем на первом важном событии. Возвращает время, на котором закончили */
  async function play(to, flags, until) {
    const H = (Date.parse(to) - Date.parse(S.clock)) / 36e5; if (!Troops.begin(to, flags)) return to; playing = true; let t = 0, lastStop = -99, last = '', skip = (stillMode() || navigator.webdriver) && !window.__liveWar || H < 6, sinceDraw = 0; const long = H > 24 * 10, perDay = H <= 50 ? 1900 : long ? 420 : 950;
    try {
      if (!skip) { sel = []; openChat(false); hideLand(); tip(); strip({ text: 'Батальоны выполняют приказы.', face: null, btn: [['Сразу к итогу', 0, () => { skip = true; }]] }); render(); }
      while (t < H - .01) {
        const h = Math.min(3, H - t), from = new Map(Troops.all().map(u => [u.id, [u.lon, u.lat]])), ev = Troops.stepTo(h); t += h; sinceDraw += h; const big = ev.map(e => [e, weight(e, long)]).filter(q => q[1]).sort((a, b) => b[1] - a[1]), hot = big[0];
        if (until && hot && (hot[1] > 1 && t >= 12 || hot[1] === 1 && t >= 24)) { Troops.stopNow(); if (!skip) { strip({ text: hot[0].text, face: evFace(hot[0]) }); render(); await glide(from, 300); await wait(900); } break; }
        if (skip) { if (t % 48 < 3) await wait(0); continue; }
        if (ev.length) { last = (hot ? hot[0] : ev[ev.length - 1]).text; strip({ text: last, face: evFace(hot ? hot[0] : ev[ev.length - 1]) }); } else strip({});
        render(); await glide(from, perDay * h / 24); if (sinceDraw >= (long ? 48 : 24) || ev.some(e => e.k === 'town')) { sinceDraw = 0; Troops.glance(); MapView.live(KM()); place(); }
        if (!until && !skip && hot && hot[1] > 0 && t < H - 5 && (hot[1] > 2 && t - lastStop >= 12 || hot[1] === 2 && t - lastStop >= 30 || t - lastStop >= 60)) { lastStop = t; await stop(hot[0], () => { skip = true; }); }
      }
      return S.sim_at;
    } finally { playing = false; paused = null; disp.clear(); if (!skip) await wait(0); strip(null); }
  }
  function stop(e, skip) {
    return new Promise(done => {
      const go = () => { if (!paused) return; paused = null; sel = []; line = null; more = false; tip(); strip({ btn: [['Сразу к итогу', 0, () => { skip(); }]], face: null, text: '' }); render(); done(); }; paused = e; const s = MapView.ll2s(e.lon, e.lat), w = innerWidth, h = innerHeight; if (MapView.ppd() < 62 || s[0] < 80 || s[1] < 140 || s[0] > w - 220 || s[1] > h - 120) MapView.focus(e.lon, e.lat);
      strip({ text: e.text + (rulerOut() ? '' : ' Можно отдать новые приказы.'), face: evFace(e), stop: 1, btn: [['Продолжить', 1, go], ['Сразу к итогу', 0, () => { skip(); go(); }]] }); const u = Troops.get(e.id); if (u && u.side > 0) sel = [u.id]; render(); const b = $('#trplay .main'); if (b && !document.documentElement.classList.contains('touch')) b.focus();
    });
  }
  const hideLand = () => { const b = document.body; if (b.classList.contains('land-open') || b.classList.contains('cab-open')) { const c = $('#landClose'); if (c) c.click(); } };

  /* ---------- наверху: люди, численность, вооружение ---------- */
  const BUY = [
    { l: 'Купить во Франции', text: 'Купить во Франции партию винтовок и пулемётов.', way: 'marseille', from: 'Пароход из Марселя', days: 16, d: 12, fx: { treasury: -4 }, x: 'Платить сразу. Пароход придёт в Дакар примерно через две недели.' },
    { l: 'Попросить со складов французской базы', text: 'Попросить у Парижа оружие со складов французской базы в Дакаре.', from: 'Грузовики с французской базы', days: 3, d: 8, tri: ['fra', 6], x: 'Оружие уже в Дакаре, его отдадут за три дня. Париж запомнит, что вы ему должны.' },
    { l: 'Попросить у Москвы', text: 'Попросить у Москвы оружие для армии.', way: 'odessa', from: 'Пароход из Одессы', days: 24, d: 17, tri: ['sun', 7], x: 'Денег не возьмут. Пароход идёт больше трёх недель, и в Париже о нём узнают.' }
  ];
  const DRAFT = [{ n: 300, fx: { treasury: -.5 }, x: 'Добровольцев хватит, платить надо только за форму и еду.' }, { n: 800, fx: { treasury: -1.5, support: -2 }, x: 'Придётся призывать по деревням, как раз когда начинаются дожди и сев. Семьи будут недовольны.' }, { n: 2000, fx: { treasury: -4, support: -5, stability: -2 }, x: 'Повестки пойдут по всей стране. Полиции придётся искать тех, кто прячется, а чиновникам кормить целый лагерь.' }];
  const TOP = [{ id: 't_pool', l: 'Резерв', t: 'Кого можно призвать', ic: 'people', pic: 'vd35' }, { id: 't_size', l: 'Численность', ic: 'mil', pic: '149' }, { id: 't_arms', l: 'Вооружение', ic: 'ammo', pic: 'c_weap' }];
  const short = n => n >= 10000 ? Math.round(n / 1000) + ' тыс.' : men(rnd10(n));
  const val = id => id === 't_pool' ? short(S.troops.pool) : id === 't_size' ? men(rnd10(Troops.sizeOf(1))) : Troops.armsOf(1) + '%';
  function topBtns() {
    if (!Troops.on()) return []; return TOP.map(x => { const b = el('button', 'stk trs' + (x.id === 't_arms' && Troops.armsOf(1) < 30 ? ' low' : '') + (stockOpen === x.id ? ' on' : '')), i = el('span', 'mi'), t = el('span', 'stt'); b.type = 'button'; b.dataset.s = x.id; i.innerHTML = Ic(x.ic); t.append(el('small', '', x.l), el('b', '', val(x.id))); b.append(i, t); b.setAttribute('aria-expanded', stockOpen === x.id); b.onclick = e => { e.stopPropagation(); stockOpen = stockOpen === x.id ? '' : x.id; renderStocks(); }; return b; });
  }
  const ask = (k, n, text, fx) => { const w = S.pending.find(p => p.trp && p.trp.k === k); S.pending = S.pending.filter(p => !(p.trp && p.trp.k === k)); if (!(w && w.trp.n === n) && addOrder(text)) Object.assign(S.pending[S.pending.length - 1], { trp: { k, n } }, Object.keys(fx || {}).length ? { fx } : {}); renderPending(); save(); renderStocks(); };
  function topBox(id) {
    const x = TOP.find(q => q.id === id); if (!x || !Troops.on()) return null; const p = el('section'), b = el('div', 'sk-in'), hd = el('div', 'sk-h'); p.id = 'stockbox'; p.append(picEl(x.pic), b); hd.append(el('h3', '', x.t || x.l), el('b', '', val(id))); b.append(hd); const K = S.troops, row = (t, v, c, go) => { const r = el(go ? 'button' : 'div', 'sk-r'); if (go) { r.type = 'button'; r.onclick = go; } r.append(el('span', '', t), el('b', c || '', v)); b.append(r); };
    const opts = (k, L) => { const w = S.pending.find(q => q.trp && q.trp.k === k), g = el('div', 'sk-o'); L.forEach((o, n) => { const on = w && w.trp.n === n, c = el('button', on ? 'on' : ''), f = effRow(o.fx || {}); c.type = 'button'; c.disabled = busy || S.pending.length >= 12 && !w; f.prepend(el('span', 'up', o.gain)); if (o.tri) f.append(el('span', '', 'Сдвинет вас ' + capOf(o.tri[0]).to)); c.append(el('b', '', o.l), el('span', 'sk-x', o.x), f); if (on) c.append(el('em', '', 'Уйдёт со следующим ходом')); c.onclick = e => { e.stopPropagation(); ask(k, n, o.text, o.fx); }; g.append(c); }); b.append(g); };
    if (id === 't_pool') { b.append(el('p', '', 'Столько мужчин можно поставить под ружьё, не останавливая порт, железную дорогу и поля.')); (K.train || []).forEach(t => row('Учатся, будут готовы ' + fmtDate(t.at), men(t.men))); b.append(el('h4', '', 'Объявить набор')); opts('draft', DRAFT.map(o => ({ l: men(o.n) + ' человек', x: o.x, fx: o.fx, gain: 'Солдаты +' + men(o.n) + ' через 20 дней', text: 'Призвать в армию ' + o.n + ' человек и обучить их.' }))); }
    if (id === 't_size') { row('Дух войск', moodWord(Troops.moodOf())); b.append(el('h4', '', 'Батальоны')); Troops.all(1).slice().sort((a, c) => c.men - a.men).forEach(u => row(Troops.who(u) + ', ' + Troops.whereIs(u), men(u.men), '', e => { e.stopPropagation(); stockOpen = ''; renderStocks(); openChat(false); MapView.focus(u.lon, u.lat); pick(u.id); })); }
    if (id === 't_arms') { b.append(el('p', '', 'Бои забирают оружие и патроны быстрее всего. Взятые в плен отдают свои винтовки.')); K.ships.forEach(s => row(s.from + ', будет ' + fmtDate(s.at), '+' + s.d + '%', 'up')); b.append(el('h4', '', 'Где взять')); opts('arms', BUY.map(o => ({ l: o.l, x: o.x, fx: o.fx, tri: o.tri, gain: 'Оружие +' + o.d + '%', text: o.text }))); }
    return p;
  }
  /* приказы о наборе и оружии: срабатывают в начале хода */
  function pendingGo() {
    if (!Troops.on()) return; const K = S.troops; S.pending.forEach(p => { if (!p.trp || p.trp.done) return; p.trp.done = 1; if (p.trp.k === 'draft') { const o = DRAFT[p.trp.n]; if (o) { K.train.push({ men: o.n, at: addDays(S.clock, 20) }); K.pool = Math.max(0, K.pool - o.n); } } if (p.trp.k === 'arms') { const o = BUY[p.trp.n]; if (o) { K.ships.push({ from: o.from, way: o.way, since: S.clock, at: addDays(S.clock, o.days), d: o.d }); if (o.tri) triShift(o.tri[0], o.tri[1], o.l, S.clock); } } });
  }
  return { render, play, pendingGo, topBtns, topBox, moodWord, playing: () => playing, pick, tip, select: () => sel.slice() };
})();

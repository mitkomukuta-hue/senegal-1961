'use strict';
/* ============================================================
   interwar.js — война между двумя государствами.
   Две армии, общая граница — линия фронта. Сетка покрывает обе страны;
   каждая клетка принадлежит той стране, чьи войска её держат.
   Удары идут вдоль фронта по направлениям главного удара (к столице
   противника, к выступам), инициатива меняется медленно и зависит от
   сил сторон и растянутости. Занятая земля рисуется цветом захватчика
   со штриховкой. Война кончается перемирием по линии фронта, мирным
   договором (возврат земли) или капитуляцией одной из сторон.
   ============================================================ */
const InterWar = (() => {
  const rnd = (a, b) => a + Math.random() * (b - a);
  const chance = p => Math.random() < p;
  const clampv = (v, a, b) => v < a ? a : v > b ? b : v;
  const ST = new Map();
  function area(r) { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a / 2); }
  function scan(ring, x0, y0, dx, nx, ny, mark, val) {
    for (let j = 0; j < ny; j++) {
      const y = y0 + j * dx, xs = [];
      for (let k = 0, m = ring.length - 1; k < ring.length; m = k++) { const a = ring[k], b = ring[m]; if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) { const i0 = Math.max(0, Math.ceil((xs[k] - x0) / dx)), i1 = Math.min(nx - 1, Math.floor((xs[k + 1] - x0) / dx)); for (let i = i0; i <= i1; i++) if (!mark[j * nx + i]) mark[j * nx + i] = val; }
    }
  }
  /* сетка пары стран: own — чья это земля по праву (1 — A, 2 — B), 0 — вне обеих */
  function statics(key, ringA, ringB) {
    if (ST.has(key)) return ST.get(key);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    ringA.concat(ringB).forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
    const dx = clampv(Math.sqrt(area(ringA) + area(ringB)) / 85, 0.03, 0.12);
    const nx = Math.ceil((x1 - x0) / dx) + 3, ny = Math.ceil((y1 - y0) / dx) + 3; x0 -= dx; y0 -= dx;
    const N = nx * ny, own = new Uint8Array(N);
    scan(ringA, x0, y0, dx, nx, ny, own, 1); scan(ringB, x0, y0, dx, nx, ny, own, 2);
    const kx = dx * 111.2 * Math.cos(((y0 + y1) / 2) * Math.PI / 180), ky = dx * 111.2;
    let nA = 0, nB = 0; for (let k = 0; k < N; k++) { if (own[k] === 1) nA++; else if (own[k] === 2) nB++; }
    const s = { key, x0, y0, dx, nx, ny, N, own, kx, ky, kd: Math.hypot(kx, ky), nA, nB };
    ST.set(key, s); return s;
  }
  const nbr4 = (s, k) => { const i = k % s.nx, o = []; if (i > 0) o.push(k - 1); if (i < s.nx - 1) o.push(k + 1); if (k >= s.nx) o.push(k - s.nx); if (k + s.nx < s.N) o.push(k + s.nx); return o; };
  /* общая граница, км: клетки A, соседствующие с клетками B */
  function borderKm(s) { let n = 0; for (let k = 0; k < s.N; k++) if (s.own[k] === 1 && nbr4(s, k).some(q => s.own[q] === 2)) n++; return n * (s.kx + s.ky) / 2; }
  function encode(g) { let out = '', cur = g[0], n = 0; for (let k = 0; k < g.length; k++) { if (g[k] === cur) n++; else { out += cur + ':' + n + ','; cur = g[k]; n = 1; } } return out + cur + ':' + n; }
  function decode(s, rle) {
    if (!rle) return null; const g = new Uint8Array(s.N); let k = 0;
    for (const part of rle.split(',')) { const [v, n] = part.split(':').map(Number); g.fill(v, k, Math.min(s.N, k + n)); k += n; }
    return k === s.N ? g : null;
  }
  function pinch(s, g, k, side, r) {
    const i0 = k % s.nx, j0 = Math.floor(k / s.nx); let a = 0, t = 0;
    for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i++) { if (i < 0 || j < 0 || i >= s.nx || j >= s.ny) continue; const q = j * s.nx + i; if (!g[q]) continue; t++; if (g[q] === side) a++; }
    return t ? a / t : 0;
  }
  /* удар: участок фронта выбирается по направлению главного удара и по «клещам», затем наступление расходится от него по дальности */
  function op(s, g, side, budgetKm, aim) {
    const tgt = side === 1 ? 2 : 1, front = [];
    for (let k = 0; k < s.N; k++) if (g[k] === tgt && nbr4(s, k).some(q => g[q] === side)) front.push(k);
    if (!front.length) return 0;
    const pick = []; for (let t = 0; t < 40; t++) pick.push(front[Math.floor(Math.random() * front.length)]);
    const near = k => { const dx = (k % s.nx) - (aim % s.nx), dy = Math.floor(k / s.nx) - Math.floor(aim / s.nx); return 1 / (1 + Math.hypot(dx, dy) / 10); };
    const ws = pick.map(k => Math.pow(0.25 + pinch(s, g, k, side, 3), 3) * Math.pow(near(k), 2)), tot = ws.reduce((a, b) => a + b, 0);
    let r = Math.random() * tot, seed = pick[0]; for (let t = 0; t < pick.length; t++) { r -= ws[t]; if (r <= 0) { seed = pick[t]; break; } }
    const salt = Math.random() * 1000, jit = k => 0.75 + 0.5 * ((Math.sin(k * 12.9898 + salt) * 43758.5453 % 1 + 1) % 1);
    const dist = new Map([[seed, 0]]), h = [[0, seed]], taken = [];
    while (h.length) {
      h.sort((a, b) => b[0] - a[0]); const [d, k] = h.pop(); if (d > dist.get(k)) continue;
      taken.push(k); if (taken.length > 3000) break;
      const i = k % s.nx, j = Math.floor(k / s.nx);
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        if (!a && !b) continue; const ii = i + a, jj = j + b; if (ii < 0 || jj < 0 || ii >= s.nx || jj >= s.ny) continue;
        const q = jj * s.nx + ii; if (g[q] !== tgt) continue;
        /* своя земля обороняется упорнее чужой */
        const home = s.own[q] === tgt ? 1.35 : 0.8;
        const c = (a && b ? s.kd : a ? s.kx : s.ky) * jit(q) * home * (1.2 - 0.8 * pinch(s, g, q, side, 2));
        const nd = d + c; if (nd > budgetKm) continue;
        if (!dist.has(q) || nd < dist.get(q)) { dist.set(q, nd); h.push([nd, q]); }
      }
    }
    taken.forEach(k => { g[k] = side; });
    return taken.length;
  }
  function clean(s, g) {
    const src = g.slice();
    for (let k = 0; k < s.N; k++) {
      if (!src[k]) continue; const i = k % s.nx; if (i === 0 || i === s.nx - 1 || k < s.nx || k >= s.N - s.nx) continue;
      let a = 0, b = 0; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { if (!x && !y) continue; const v = src[k + y * s.nx + x]; if (v === 1) a++; else if (v === 2) b++; }
      if (src[k] === 1 && b >= 6) g[k] = 2; else if (src[k] === 2 && a >= 6) g[k] = 1;
    }
    /* отрезанные клочки чужой земли без связи со своими сдаются */
    const seen = new Uint8Array(s.N);
    for (let k0 = 0; k0 < s.N; k0++) {
      if (seen[k0] || !g[k0] || g[k0] === s.own[k0]) continue;
      const side = g[k0], cells = [k0]; seen[k0] = 1; let linked = false;
      for (let h = 0; h < cells.length; h++) nbr4(s, cells[h]).forEach(q => { if (g[q] === side && s.own[q] === side) linked = true; if (!seen[q] && g[q] === side && s.own[q] !== side) { seen[q] = 1; cells.push(q); } });
      if (!linked && cells.length < 40) cells.forEach(k => { g[k] = s.own[k]; });
    }
  }
  /* контур занятой земли стороны side внутри страны owner (крупнейший участок) */
  function ringOf(s, g, side, owner) {
    const v = new Float32Array(s.N); let any = 0;
    for (let k = 0; k < s.N; k++) { const on = g[k] === side && s.own[k] === owner; v[k] = on ? -1 : 1; if (on) any++; }
    if (any < 3) return null;
    const rings = FrontModel.contours({ nx: s.nx, ny: s.ny, x0: s.x0, y0: s.y0, dx: s.dx, v }, 0, { iter: 2, minKm2: 30, cut: FrontModel.netRiverCut() });
    if (!rings.length) return null;
    const best = rings.sort((a, b) => area(b) - area(a))[0];
    const K = best.map(FrontModel.toKm), P = FrontModel.simplify(K, Math.max(2, s.kx * 0.5));
    return (P.length >= 4 ? P : K).map(q => { const ll = FrontModel.toLL(q); return [Math.round(ll[0] * 1000) / 1000, Math.round(ll[1] * 1000) / 1000]; });
  }
  const cellOf = (s, lon, lat) => { const i = Math.round((lon - s.x0) / s.dx), j = Math.round((lat - s.y0) / s.dx); return i >= 0 && j >= 0 && i < s.nx && j < s.ny ? j * s.nx + i : -1; };
  /* ближайшая к точке клетка страны */
  function anchorCell(s, owner, lon, lat) {
    let k = cellOf(s, lon, lat); if (k >= 0 && s.own[k] === owner) return k;
    let best = -1, bd = 1e9; for (let q = 0; q < s.N; q++) if (s.own[q] === owner) { const d = Math.hypot((q % s.nx) - (k % s.nx), Math.floor(q / s.nx) - Math.floor(k / s.nx)); if (d < bd) { bd = d; best = q; } }
    return best;
  }

  /* поле стоимости для войн с участием игрока: местность, реки, дороги и переправы (там, где дорога или ж/д пересекает реку).
     Чужие войны на фоне считаются по-прежнему упрощённо. */
  const RIV_PEN = { 1: 3.0, 2: 2.0, 3: 1.4 };
  function costField(s) {
    if (s.cf !== undefined) return s.cf;
    const NET = typeof window !== 'undefined' && window.NET_DATA, TR = typeof TERRAIN !== 'undefined' && TERRAIN.ready() ? TERRAIN : null;
    if (!NET || !TR) return null;   /* данные ещё грузятся — посчитаем в следующий раз */
    const move = new Float32Array(s.N).fill(1), riv = new Uint8Array(s.N), road = new Uint8Array(s.N);
    for (let k = 0; k < s.N; k++) { if (!s.own[k]) continue; const c = TR.at(s.x0 + (k % s.nx) * s.dx, s.y0 + Math.floor(k / s.nx) * s.dx); if (c && c.land) { const m = TR.mods(c); if (m && m.move) move[k] = Math.max(0.35, m.move); } }
    /* растеризация линий: шаг треть клетки, по диагонали метятся обе соседние клетки — реку нельзя «проскочить» наискось */
    const burn = (lines, arr, val, keep) => lines.forEach(L => { for (let t = 0; t + 1 < L.length; t++) {
      const a = L[t], b = L[t + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (s.dx / 3))); let pi = -1, pj = -1;
      for (let u = 0; u <= n; u++) {
        const x = a[0] + (b[0] - a[0]) * u / n, y = a[1] + (b[1] - a[1]) * u / n, i = Math.round((x - s.x0) / s.dx), j = Math.round((y - s.y0) / s.dx);
        if (i < 0 || j < 0 || i >= s.nx || j >= s.ny) { pi = -1; continue; }
        const set = q => { if (!arr[q] || keep(arr[q], val)) arr[q] = val; };
        set(j * s.nx + i); if (pi >= 0 && pi !== i && pj !== j) { set(pj * s.nx + i); set(j * s.nx + pi); }
        pi = i; pj = j;
      } } });
    (NET.rivers || []).forEach(r => { if (r.t >= 1 && r.t <= 3) burn(r.lines, riv, r.t, (old, nv) => nv < old); });
    (NET.roads || []).concat(NET.rail || []).forEach(r => burn(r.lines, road, 1, () => false));
    /* дорога у реки — переправа только там, где реально есть пересечение; взорванная — как её нет */
    const xs = findCrossings(s) || [], xcell = new Uint8Array(s.N);
    xs.forEach(x => { const i0 = x.k % s.nx, j0 = Math.floor(x.k / s.nx); for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const i = i0 + a, j = j0 + b; if (i >= 0 && j >= 0 && i < s.nx && j < s.ny) xcell[j * s.nx + i] = 1; } });
    for (let k = 0; k < s.N; k++) if (riv[k] && road[k] && !xcell[k]) road[k] = 0;
    /* города — опорные пункты: штурм дороже (столица — ещё дороже) */
    const city = new Uint8Array(s.N);
    (typeof AFRICA_CITIES !== 'undefined' ? AFRICA_CITIES : []).forEach(c => { const k = cellOf(s, c[1], c[2]); if (k >= 0 && s.own[k]) city[k] = c[4] ? 2 : 1; });
    return (s.cf = { move, riv, road, xs, city, dead: new Uint8Array(s.N) });
  }
  /* переправы зоны войны: точные пересечения дорог и ж/д с реками в рамке пары стран (скрыты, пока войны нет) */
  function segX(a, b, c, d) {
    const r0 = b[0] - a[0], r1 = b[1] - a[1], q0 = d[0] - c[0], q1 = d[1] - c[1], den = r0 * q1 - r1 * q0; if (!den) return null;
    const t = ((c[0] - a[0]) * q1 - (c[1] - a[1]) * q0) / den, u = ((c[0] - a[0]) * r1 - (c[1] - a[1]) * r0) / den;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + t * r0, a[1] + t * r1] : null;
  }
  function findCrossings(s) {
    const NET = typeof window !== 'undefined' && window.NET_DATA; if (!NET) return null;
    const x1 = s.x0 + s.nx * s.dx, y1 = s.y0 + s.ny * s.dx, inBox = p => p[0] >= s.x0 && p[0] <= x1 && p[1] >= s.y0 && p[1] <= y1;
    const segs = list => { const out = []; list.forEach(L => L.lines.forEach(l => { for (let i = 0; i + 1 < l.length; i++) if (inBox(l[i]) || inBox(l[i + 1])) out.push([l[i], l[i + 1], L]); })); return out; };
    const R = segs((NET.rivers || []).filter(r => r.t <= 3)), W = segs((NET.rail || []).map(x => Object.assign({ rail: 1 }, x)).concat(NET.roads || []));
    const out = [];
    W.forEach(([a, b, w]) => R.forEach(([c, d, r]) => {
      if (Math.max(a[0], b[0]) < Math.min(c[0], d[0]) || Math.min(a[0], b[0]) > Math.max(c[0], d[0]) || Math.max(a[1], b[1]) < Math.min(c[1], d[1]) || Math.min(a[1], b[1]) > Math.max(c[1], d[1])) return;
      const p = segX(a, b, c, d); if (!p) return;
      const k = cellOf(s, p[0], p[1]); if (k < 0 || !s.own[k]) return;
      if (out.some(o => Math.hypot(o.lon - p[0], o.lat - p[1]) < 0.06)) return;
      const kind = w.rail ? 'bridge' : (r.t === 1 && w.t !== 1 ? 'ferry' : 'bridge');
      out.push({ id: 'ax_' + Math.round(p[0] * 100) + '_' + Math.round(p[1] * 100), lon: Math.round(p[0] * 1000) / 1000, lat: Math.round(p[1] * 1000) / 1000, kind, river: r.n || 'река', name: (kind === 'ferry' ? 'паром' : w.rail ? 'ж/д мост' : 'мост') + (r.n ? ' на р. ' + r.n : ''), k });
    }));
    return out;
  }
  /* снабжение: «расстояние» от своей земли по своим клеткам; по дороге шаг дешёвый, без дороги — дорогой.
     Чем дальше передовая от баз и дорог, тем медленнее и дороже наступление */
  function supplyField(s, g, cf, side) {
    const INF = 1e9, d = new Float32Array(s.N).fill(INF), q = [];
    for (let k = 0; k < s.N; k++) if (g[k] === side && s.own[k] === side) { d[k] = 0; q.push(k); }
    /* очередь по корзинам: веса 1 (дорога) и 3 (без дороги) */
    const buckets = [q]; let cur = 0;
    while (cur < buckets.length) {
      const B = buckets[cur]; if (!B) { cur++; continue; }
      for (let t = 0; t < B.length; t++) {
        const k = B[t]; if (d[k] !== cur) continue;
        const i = k % s.nx, j = (k - i) / s.nx;
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const ii = i + a, jj = j + b; if (ii < 0 || jj < 0 || ii >= s.nx || jj >= s.ny) continue;
          const n = jj * s.nx + ii; if (g[n] !== side) continue;
          /* без дороги шаг тем дороже, чем труднее местность (пустыня, горы, болота): снабжение жмётся к дорогам и проходам;
             на занятой чужой земле население враждебно — подвоз дороже */
          const w = Math.round((cf.road[n] && !cf.dead[n] ? 1 : 3 / Math.max(0.35, cf.move[n])) * (s.own[n] !== side ? 1.3 : 1)), nd = cur + Math.max(1, w);
          if (nd < d[n]) { d[n] = nd; (buckets[nd] = buckets[nd] || []).push(n); }
        }
      }
      cur++;
    }
    return d;
  }
  function supplyMul(s, sf, q, cf) {
    /* шаг в клетку q — от ближайшей своей соседней клетки; дальность снабжения ~150 км по дорогам */
    const i = q % s.nx, j = (q - i) / s.nx; let m = 1e9;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ii = i + a, jj = j + b; if (ii >= 0 && jj >= 0 && ii < s.nx && jj < s.ny) m = Math.min(m, sf[jj * s.nx + ii]); }
    if (m >= 1e9) return 1;
    const R = Math.max(4, 150 / (s.dx * 111));
    return Math.min(4, 1 + Math.max(0, m - R) / R * 1.5);
  }
  function cellCost(cf, q) {
    const r = cf.riv[q], rd = cf.road[q] && !cf.dead[q];
    return (1 / cf.move[q]) * (r ? (rd ? 1.15 : RIV_PEN[r]) : 1) * (rd && !r ? 0.8 : 1);
  }

  /* можно ли воевать: нужна общая сухопутная граница не короче ~120 км */
  function canFight(a, b, ringA, ringB) { const s = statics(a + '|' + b, ringA, ringB); return borderKm(s) >= 120; }

  /* новая война. iw: { a, b, from, mom, str, cap } */
  function create(a, b, ringA, ringB, capA, capB) {
    const s = statics(a + '|' + b, ringA, ringB);
    /* сила сторон: численность армий из карточек государств (если известна у обеих), иначе — по размеру страны */
    const men = iso => { const c = typeof STATES_1961 !== 'undefined' && STATES_1961[iso]; return c && ((c.army && c.army.men) || (c.est && c.est.men)); };   /* оценка — если источники молчат */
    const mA = men(a), mB = men(b), known = mA && mB;
    const sa = (known ? Math.sqrt(mA) : Math.sqrt(s.nA)) * rnd(0.85, 1.15), sb = (known ? Math.sqrt(mB) : Math.sqrt(s.nB)) * rnd(0.85, 1.15);
    const iw = { a, b, str: [sa, sb], men: known ? [mA, mB] : null, mom: rnd(0.15, 0.4), capA: capA ? anchorCell(s, 1, capA[0], capA[1]) : -1, capB: capB ? anchorCell(s, 2, capB[0], capB[1]) : -1, months: 0, grid: null };
    if (iw.capA < 0) iw.capA = anchorCell(s, 1, ringA[0][0], ringA[0][1]);
    if (iw.capB < 0) iw.capB = anchorCell(s, 2, ringB[0][0], ringB[0][1]);
    return iw;
  }
  /* шаг войны: месяцы боёв. Возвращает { polyAinB, polyBinA, events } */
  function step(iw, ringA, ringB, years, ai) {
    const s = statics(iw.a + '|' + iw.b, ringA, ringB);
    let g = decode(s, iw.grid); if (!g) g = s.own.slice();
    const ev = [];
    /* войны Сенегала: местность, реки, переправы (взорванные — по world_truth.xing) */
    const cf = iw.a === 'SEN' || iw.b === 'SEN' ? costField(s) : null;
    if (cf) { const XS = (typeof S !== 'undefined' && S.world_truth && S.world_truth.xing) || {}; cf.dead.fill(0); cf.xs.forEach(x => { if (XS[x.id] && XS[x.id].state === 'destroyed') { const i0 = x.k % s.nx, j0 = Math.floor(x.k / s.nx); for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const i = i0 + a, j = j0 + b; if (i >= 0 && j >= 0 && i < s.nx && j < s.ny) cf.dead[j * s.nx + i] = 1; } } }); if (!iw.xings) iw.xings = cf.xs.map(({ k, ...x }) => x); }
    /* время копится: короткие ходы не прогоняют по месяцу войны */
    iw.acc = (+iw.acc || 0) + years * 12;
    const months = Math.min(600, Math.floor(iw.acc + 1e-9)); iw.acc -= months;
    for (let m = 0; m < months && !iw.frozen && !iw.ended; m++) {
      iw.months++;
      let inB = 0, inA = 0; for (let k = 0; k < s.N; k++) { if (g[k] === 1 && s.own[k] === 2) inB++; else if (g[k] === 2 && s.own[k] === 1) inA++; }
      const shB = inB / s.nB, shA = inA / s.nA;
      /* инициатива: силы сторон, растянутость наступающего, усталость; без ИИ — медленный дрейф */
      if (!ai) {
        const base = (iw.str[0] - iw.str[1]) / (iw.str[0] + iw.str[1]);
        /* растянутость сказывается только при глубоком продвижении */
        const over = Math.max(0, shB - 0.25) - Math.max(0, shA - 0.25);
        iw.mom = clampv(iw.mom * 0.98 + base * 0.02 - over * 0.1 + rnd(-0.03, 0.03), -1, 1);
      }
      iw.tempo = clampv((iw.tempo || 1) * Math.exp(rnd(-0.4, 0.4)) * 0.85 + 0.15, 0.25, 2.6);
      const nOps = chance(0.6) ? 2 : 1;
      for (let t = 0; t < nOps; t++) {
        const aAtt = chance(clampv(0.5 + 0.45 * iw.mom, 0.08, 0.92));
        const side = aAtt ? 1 : 2, r = Math.abs(iw.mom);
        if (!chance(0.35 + 0.4 * (aAtt ? Math.max(0, iw.mom) : Math.max(0, -iw.mom)) + 0.15)) continue;
        /* силы: у кого больше войск (с мобилизацией), тот бьёт глубже */
        const ratio = clampv(Math.sqrt((aAtt ? iw.str[0] : iw.str[1]) / (aAtt ? iw.str[1] : iw.str[0])), 0.6, 1.6);
        const km = rnd(25, 70) * (0.6 + r) * (s.dx / 0.06) * iw.tempo * (iw.a === 'SEN' || iw.b === 'SEN' ? ratio : 1);
        /* главный удар — к столице противника; иногда — чтобы вернуть свою землю */
        const aim = aAtt ? (shA > 0.02 && chance(0.5) ? iw.capA : iw.capB) : (shB > 0.02 && chance(0.5) ? iw.capB : iw.capA);
        if (typeof Ops === 'undefined') { op(s, g, side, km, aim); continue; }
        /* замысел удара: котёл, добить окружённых, к столице противника или вернуть свою землю */
        const G = { nx: s.nx, ny: s.ny, N: s.N, g, ok: k => g[k] > 0, kx: s.kx, ky: s.ky, kd: s.kd };
        const tgt = side === 1 ? 2 : 1, enemyCap = side === 1 ? iw.capB : iw.capA, ownCap = side === 1 ? iw.capA : iw.capB;
        const lost = side === 1 ? shA : shB;
        /* замысел по приказу (войны Сенегала): удерживать — без наступления; ограниченно — короче; цель — указанная точка */
        const ord = iw.orders && iw.orders[side === 1 ? 'A' : 'B'];
        if (ord && ord.effort === 'hold') continue;
        const aims = [[enemyCap, 1]];
        if (ord && ord.aim) { const k = cellOf(s, ord.aim[0], ord.aim[1]); if (k >= 0) aims.unshift([k, 2]); } if (lost > 0.01) { for (let k = 0; k < s.N; k += 7) if (g[k] === tgt && s.own[k] === side) { aims.push([k, 0.8]); break; } }
        const pk = 'plan' + side, pl = Ops.plan(G, side, tgt, { depth: km / ((s.kx + s.ky) / 2), anchorT: g[enemyCap] === tgt ? enemyCap : null, aims, prev: iw[pk] });
        if (!pl) continue;
        /* своя земля обходится дешевле: местные помогают, дороги знакомы */
        /* войны Сенегала: снабжение от своей земли, города-опорные пункты, окопы обороняющегося (если его штаб решил и есть деньги) */
        const sf = cf ? supplyField(s, g, cf, side) : null, dig = cf && iw.dig ? +(iw.dig[tgt === 1 ? 'A' : 'B'] || 0) : 0;
        const got = Ops.thrust(G, side, tgt, pl, km * (pl.kind === 'pocket' ? 1.6 : 1) * (ord && ord.effort === 'limited' ? 0.55 : 1), q => (s.own[q] === side ? 0.75 : 1.15) * (cf ? cellCost(cf, q) * supplyMul(s, sf, q, cf) * (cf.city[q] ? (cf.city[q] === 2 ? 3 : 2) : 1) * (1 + dig) : 1)).length;
        iw[pk] = got ? { i: pl.seed % s.nx, j: Math.floor(pl.seed / s.nx), ok: true } : null;
        if (got && pl.kind === 'cut' && !ai) iw.mom = clampv(iw.mom + (side === 1 ? 0.07 : -0.07), -1, 1);
        void ownCap;
      }
      /* окружённые группировки без снабжения сдаются: маленькие быстро, большие держатся дольше */
      if (typeof Ops !== 'undefined') {
        const G = { nx: s.nx, ny: s.ny, N: s.N, g, ok: k => g[k] > 0 };
        [[1, iw.capA], [2, iw.capB]].forEach(([v, c]) => Ops.pockets(G, v, g[c] === v ? c : null, null).forEach(cs => {
          const own = cs.filter(k => s.own[k] === v).length, small = 1 - Math.min(1, cs.length / (0.05 * (v === 1 ? s.nA : s.nB)));
          if (own > cs.length * 0.5) return;   /* на своей земле окружённых кормит население — держатся */
          if (chance(0.12 + 0.45 * small)) { cs.forEach(k => { g[k] = v === 1 ? 2 : 1; }); if (!ai) iw.mom = clampv(iw.mom + (v === 1 ? -0.05 : 0.05), -1, 1); }
        }));
      }
      clean(s, g);
      /* окончание войны */
      let inB2 = 0, inA2 = 0; for (let k = 0; k < s.N; k++) { if (g[k] === 1 && s.own[k] === 2) inB2++; else if (g[k] === 2 && s.own[k] === 1) inA2++; }
      const sB2 = inB2 / s.nB, sA2 = inA2 / s.nA, yrs = iw.months / 12;
      if (!ai) {
        if (g[iw.capB] === 1 && sB2 > 0.2 && chance(0.25)) { iw.ended = 'capB'; ev.push({ type: 'capitulation', loser: 'b' }); break; }
        if (g[iw.capA] === 2 && sA2 > 0.2 && chance(0.25)) { iw.ended = 'capA'; ev.push({ type: 'capitulation', loser: 'a' }); break; }
        if (yrs > 1 && sB2 < 0.003 && sA2 < 0.003 && Math.abs(iw.mom) < 0.3 && chance(0.1)) { iw.ended = 'status_quo'; ev.push({ type: 'peace', how: 'status_quo' }); break; }
        if (yrs > 0.6 && Math.abs(iw.mom) < 0.25 && chance(0.03 + 0.01 * Math.min(5, yrs))) {
          if (chance(0.5)) { iw.ended = 'treaty'; ev.push({ type: 'peace', how: 'treaty' }); }   /* по договору занятое отходит тому, кто его держит */
          else { iw.frozen = true; ev.push({ type: 'ceasefire' }); }
          break;
        }
      }
    }
    iw.grid = encode(g);
    return { polyAinB: ringOf(s, g, 1, 2), polyBinA: ringOf(s, g, 2, 1), events: ev, shares: [0, 0] };
  }
  return { canFight, create, step };
})();

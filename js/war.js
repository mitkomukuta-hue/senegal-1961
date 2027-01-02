'use strict';
/* ============================================================
   war.js — карта контроля театра Сенегала по клеткам (≈2,7 км).
   Источник правды о том, кто где стоит: сетка «правительство / противник».
   Линии фронта не двигаются сами по себе: после каждого хода они заново
   строятся как граница территорий. Поэтому линия не может «свернуться»
   в петлю или «вывернуться» на другую сторону.
   За ход проходит много местных операций (за год — десятки); каждая
   проверяется соотношением сил, реками и дорогами, многие проваливаются.
   ============================================================ */
const WarSim = (() => {
  const DX = 0.025;
  const NODE_KINDS = { capital: 6, hq: 3, garrison: 2, city: 1, post: 1, outpost: 1 };
  let ST = null;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const chance = p => Math.random() < p;
  const clampv = (v, a, b) => v < a ? a : v > b ? b : v;

  /* ---------- статичная подложка: маска театра, реки, дороги ---------- */
  function statics() {
    const c = typeof FrontModel !== 'undefined' && FrontModel.cfg(); if (!c) return null;
    if (ST && ST.cfg === c) return ST;
    const bb = c.bbox, nx = Math.ceil((bb[2] - bb[0]) / DX) + 1, ny = Math.ceil((bb[3] - bb[1]) / DX) + 1, N = nx * ny;
    const ins = new Uint8Array(N), river = new Float32Array(N), road = new Uint8Array(N), edge = new Uint8Array(N);
    const R = c.boundary;
    for (let j = 0; j < ny; j++) {
      const y = bb[1] + j * DX, xs = [];
      for (let k = 0, m = R.length - 1; k < R.length; m = k++) { const a = R[k], b = R[m]; if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const i0 = Math.max(0, Math.ceil((xs[k] - bb[0]) / DX)), i1 = Math.min(nx - 1, Math.floor((xs[k + 1] - bb[0]) / DX));
        for (let i = i0; i <= i1; i++) ins[j * nx + i] = 1;
      }
    }
    const mark = (aLL, bLL, arr, val) => {
      const L = Math.hypot(bLL[0] - aLL[0], bLL[1] - aLL[1]), n = Math.max(1, Math.ceil(L / (DX * 0.4)));
      for (let s = 0; s <= n; s++) {
        const x = aLL[0] + (bLL[0] - aLL[0]) * s / n, y = aLL[1] + (bLL[1] - aLL[1]) * s / n;
        const i = Math.round((x - bb[0]) / DX), j = Math.round((y - bb[1]) / DX); if (i < 0 || j < 0 || i >= nx || j >= ny) continue;
        const k = j * nx + i; if (arr[k] < val) arr[k] = val;
      }
    };
    const RW = { 1: 5, 2: 2.6, 3: 1.4 };
    c.rsegs.forEach(s => { const r = c.rivers[s.ri]; let cat = r.cat; if (r.catAt) cat = r.catAt(s.ll); mark(FrontModel.toLL(s.a), FrontModel.toLL(s.b), river, RW[cat] || 1.4); });
    c.wsegs.forEach(s => mark(FrontModel.toLL(s.a), FrontModel.toLL(s.b), road, s.kind === 'rail' || s.rank === 1 ? 2 : 1));
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i; if (!ins[k]) continue;
      if (i === 0 || j === 0 || i === nx - 1 || j === ny - 1 || !ins[k - 1] || !ins[k + 1] || !ins[k - nx] || !ins[k + nx]) edge[k] = 1;
    }
    /* клетки у самой границы, которые не касаются остальной страны боком: своей судьбы у них нет, хозяин тот же, что у ближайшей клетки страны.
       Без этого уборка каждый ход перекрашивала их туда и обратно, и на карте из ниоткуда появлялись клочки */
    const tie = []; {
      const seen = new Uint8Array(N); let main = [];
      for (let k0 = 0; k0 < N; k0++) { if (!ins[k0] || seen[k0]) continue; const c = [k0]; seen[k0] = 1; for (let h = 0; h < c.length; h++) for (const q of [c[h] - 1, c[h] + 1, c[h] - nx, c[h] + nx]) if (q >= 0 && q < N && ins[q] && !seen[q]) { seen[q] = 1; c.push(q); } if (c.length > main.length) main = c; }
      const M = new Uint8Array(N); main.forEach(k => { M[k] = 1; });
      for (let k = 0; k < N; k++) if (ins[k] && !M[k]) { let b = -1, bd = 1e9; const i = k % nx, j = (k - i) / nx; for (const q of main) { const x = q % nx, d = (x - i) ** 2 + ((q - x) / nx - j) ** 2; if (d < bd) { bd = d; b = q; } } if (b >= 0) tie.push([k, b]); }
    }
    const kx = DX * 111.2 * Math.cos(14.5 * Math.PI / 180), ky = DX * 111.2;
    ST = { tie, cfg: c, nx, ny, N, x0: bb[0], y0: bb[1], ins, river, road, edge, kx, ky, kd: Math.hypot(kx, ky) };
    return ST;
  }
  const lonOf = i => ST.x0 + i * DX, latOf = j => ST.y0 + j * DX;
  const cellOf = (lon, lat) => { const i = Math.round((lon - ST.x0) / DX), j = Math.round((lat - ST.y0) / DX); return (i < 0 || j < 0 || i >= ST.nx || j >= ST.ny) ? -1 : j * ST.nx + i; };

  /* ---------- хранение ---------- */
  function encode(o) {
    const ch = v => v > 0 ? 'g' : v < 0 ? 'e' : 'o';
    let s = '', cur = o[0], n = 0;
    for (let k = 0; k < o.length; k++) { if (o[k] === cur) n++; else { s += ch(cur) + n; cur = o[k]; n = 1; } }
    s += ch(cur) + n;
    return { dx: DX, nx: ST.nx, ny: ST.ny, x0: ST.x0, y0: ST.y0, rle: s };
  }
  function decode(ctl) {
    if (!ctl || ctl.nx !== ST.nx || ctl.ny !== ST.ny || ctl.dx !== DX || typeof ctl.rle !== 'string') return null;
    const o = new Int8Array(ST.N), re = /([geo])(\d+)/g; let k = 0, m;
    while ((m = re.exec(ctl.rle))) { const v = m[1] === 'g' ? 1 : m[1] === 'e' ? -1 : 0, n = +m[2]; o.fill(v, k, Math.min(ST.N, k + n)); k += n; }
    if (k !== ST.N) return null;
    for (let q = 0; q < ST.N; q++) { if (!ST.ins[q]) o[q] = 0; else if (!o[q]) o[q] = 1; }
    return o;
  }
  /* сетка слоя: сохранённая или (в первый раз) построенная из линий фронта */
  function gridOf(layer) {
    if (!statics()) return null;
    const o = decode(layer.ctl); if (o) return o;
    const save = layer.ctl; layer.ctl = null;
    const F = FrontModel.buildField(layer); layer.ctl = save;
    const g = new Int8Array(ST.N);
    for (let j = 0; j < ST.ny; j++) for (let i = 0; i < ST.nx; i++) { const k = j * ST.nx + i; if (ST.ins[k]) g[k] = F.sample(lonOf(i), latOf(j)) < 0 ? -1 : 1; }
    /* земля противника, заданная зонами (север у Подора), — та же сторона, что и юго-восток; наши гарнизоны внутри остаются нашими */
    const govN = nodesOf(layer).filter(n => n.m.status === 'gov');
    Object.values(layer.zones || {}).forEach(z => {
      if (!z || !Array.isArray(z.polygon) || !(z.status === 'occupied' || z.status === 'active_desert_resistance')) return;
      for (let k = 0; k < ST.N; k++) {
        if (!ST.ins[k]) continue; const i = k % ST.nx, j = (k - i) / ST.nx, ll = [lonOf(i), latOf(j)];
        if (!FrontModel.ringHas(z.polygon, ll)) continue;
        if (govN.some(n => Math.hypot((n.k % ST.nx - i) * ST.kx, (Math.floor(n.k / ST.nx) - j) * ST.ky) < 9)) { g[k] = 1; continue; }
        g[k] = -1;
      }
    });
    return g;
  }
  /* значение сетки в точке (билинейно, −1…1); вне театра — по ближайшей клетке театра */
  const DCACHE = new Map();
  function sampler(layer) {
    if (!statics() || !layer || !layer.ctl) return null;
    const key = layer.ctl.rle; if (DCACHE.has(key)) return DCACHE.get(key);
    const o = decode(layer.ctl); if (!o) return null;
    const v = fillOut(o);
    const f = (lon, lat) => {
      const fx = (lon - ST.x0) / DX, fy = (lat - ST.y0) / DX, i = Math.floor(fx), j = Math.floor(fy);
      if (i < 0 || j < 0 || i >= ST.nx - 1 || j >= ST.ny - 1) return 1;
      const u = fx - i, w = fy - j, k = j * ST.nx + i;
      return v[k] * (1 - u) * (1 - w) + v[k + 1] * u * (1 - w) + v[k + ST.nx] * (1 - u) * w + v[k + ST.nx + 1] * u * w;
    };
    if (DCACHE.size > 8) DCACHE.clear(); DCACHE.set(key, f);
    return f;
  }
  /* продолжение значений за край театра, чтобы изолинии не липли к границе */
  function fillOut(o) {
    const v = new Float32Array(ST.N); let front = [];
    for (let k = 0; k < ST.N; k++) { if (ST.ins[k]) { v[k] = o[k]; front.push(k); } else v[k] = NaN; }
    for (let pass = 0; pass < 6 && front.length; pass++) {
      const nf = [];
      front.forEach(k => { const i = k % ST.nx, j = (k - i) / ST.nx; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => { const ii = i + a, jj = j + b; if (ii < 0 || jj < 0 || ii >= ST.nx || jj >= ST.ny) return; const q = jj * ST.nx + ii; if (isNaN(v[q])) { v[q] = v[k]; nf.push(q); } }); });
      front = nf;
    }
    for (let k = 0; k < ST.N; k++) if (isNaN(v[k])) v[k] = 1;
    return v;
  }

  /* ---------- узлы и запреты ---------- */
  /* город на самом берегу может попасть в клетку воды: берём ближайшую клетку суши, иначе он не сменит хозяина вместе с округой */
  function landCell(k) { if (k < 0 || ST.ins[k]) return k; const i = k % ST.nx, j = (k - i) / ST.nx; let b = -1, bd = 99; for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) { const a = i + x, c = j + y; if (a < 0 || c < 0 || a >= ST.nx || c >= ST.ny || !ST.ins[c * ST.nx + a]) continue; if (x * x + y * y < bd) { bd = x * x + y * y; b = c * ST.nx + a; } } return b; }
  function nodesOf(layer) {
    return Object.values(layer.markers || {}).filter(m => m && typeof m.lon === 'number' && NODE_KINDS[m.kind] && (m.status === 'gov' || m.status === 'enemy'))
      .map(m => ({ m, k: landCell(cellOf(m.lon, m.lat)), w: NODE_KINDS[m.kind] })).filter(n => n.k >= 0 && ST.ins[n.k]);
  }
  /* Сен-Луи остаётся у противника, пока не начат штурм (инвариант сценария) */
  function lockedFor(side) {
    if (side !== 1) return null;
    const tm = ((S.world_truth.map.political || {}).markers || {}).saint_louis;
    if (tm && tm.situation === 'assault') return null;
    const c = SCENARIO_PACK.north_node, k0 = cellOf(c.lon, c.lat); if (k0 < 0) return null;
    const set = new Set(), r = 4, i0 = k0 % ST.nx, j0 = (k0 - i0) / ST.nx;
    for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i++) if (i >= 0 && j >= 0 && i < ST.nx && j < ST.ny && (i - i0) ** 2 + (j - j0) ** 2 <= r * r) set.add(j * ST.nx + i);
    return set;
  }

  /* батальон держит землю вокруг себя не хуже города: уборка её не отдаёт */
  const troopNodes = (g, layer) => layer === S.world_truth.map.political && typeof Troops !== 'undefined' && Troops.on() ? Troops.all().filter(u => u.st !== 'back').map(u => ({ m: { id: 'tr_' + u.id, kind: 'city', status: u.side > 0 ? 'gov' : 'enemy' }, w: 2, k: landCell(cellOf(u.lon, u.lat)) })).filter(n => n.k >= 0 && g[n.k] === (n.m.status === 'gov' ? 1 : -1)) : [];
  /* быстрая отрисовка посреди хода: без полной уборки */
  function peek(g, layer) { const v = g.slice(), { nx, ny, ins } = ST; for (let pass = 0; pass < 2; pass++) { const src = v.slice(); for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i; if (!ins[k]) continue; let o = 0, t = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const q = k + b * nx + a; if (q === k || !ins[q]) continue; t++; if (src[q] === -src[k]) o++; } if (t >= 5 && o >= 5) v[k] = -src[k]; } } layer.ctl = encode(v); layer.fronts = frontsOf(v, layer.fronts); Object.values(layer.fronts).forEach(f => { f.by_grid = true; }); }
  /* ---------- уборка: шум, клочки, «перешейки» ---------- */
  function clean(g, layer) {
    const { nx, ny, ins } = ST;
    for (let pass = 0; pass < 2; pass++) {
      const src = g.slice();
      for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
        const k = j * nx + i; if (!ins[k]) continue;
        let opp = 0, tot = 0;
        for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { if (!a && !b) continue; const q = k + b * nx + a; if (!ins[q]) continue; tot++; if (src[q] === -src[k]) opp++; }
        if (tot >= 5 && opp >= 6) g[k] = -src[k];
      }
    }
    const nodes = nodesOf(layer).concat(troopNodes(g, layer)), lock = lockedFor(1);
    /* полоска одной стороны шириной в пару километров между противником и госграницей (или морем) не держится:
       её либо срезают, либо её не было бы вовсе. Города и опорные пункты своей стороны держат свою округу. */
    {
      const nearNode = new Set(); nodes.forEach(n => { const i0 = n.k % nx, j0 = (n.k - i0) / nx; for (let j = j0 - 2; j <= j0 + 2; j++) for (let i = i0 - 2; i <= i0 + 2; i++) if (i >= 0 && j >= 0 && i < nx && j < ny) nearNode.add(j * nx + i + (n.m.status === 'gov' ? 0 : 0.5)); });
      if (lock) lock.forEach(k => nearNode.add(k + 0.5));
      const AX = [[1, 0], [0, 1], [1, 1], [1, -1]], MAXW = 4;
      for (let pass = 0, was = 1; pass < 10 && was; pass++) {
        was = 0;
        const src = g.slice(), mask = Ops.nearFront(nx, ST.N, src, k => !!ins[k], MAXW + 1);
        for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
          const k = j * nx + i; if (!mask[k] || !ins[k]) continue; const v = src[k];
          if (nearNode.has(k + (v > 0 ? 0 : 0.5))) continue;
          for (const [ax, ay] of AX) {
            /* ширина по оси: сколько своих клеток подряд в обе стороны и что за ними — граница или противник */
            const run = (sx, sy) => { let n = 0, ii = i, jj = j; for (;;) { ii += sx; jj += sy; if (ii < 0 || jj < 0 || ii >= nx || jj >= ny) return [n, 'out']; const q = jj * nx + ii; if (!ins[q]) return [n, 'out']; if (src[q] !== v) return [n, 'opp']; if (++n > MAXW) return [n, 'own']; } };
            const r1 = run(ax, ay), r2 = run(-ax, -ay);
            if (r1[0] + r2[0] + 1 <= MAXW && ((r1[1] === 'out' && r2[1] === 'opp') || (r1[1] === 'opp' && r2[1] === 'out'))) { g[k] = -v; was++; break; }
          }
        }
      }
    }
    /* Оторванных кусков не остаётся. Отдельно от своей земли живёт только то, где есть свой город или гарнизон:
       если до своих рукой подать, перемычку прорывают; если нет, окружённые держатся три недели и сдаются.
       Большая земля противника с городом (Сен-Луи, Подор) — отдельный очаг, её берут только боем */
    const cut = layer.cut = layer.cut || {}, live = new Set(), enc = k => nodes.some(n => n.k === k), GAP = 3, HOLD = 21;
    for (let pass = 0; pass < 40; pass++) {
      const comps = components(g).filter(c => !ST.tie.some(t => t[0] === c.cells[0])), big = {}; comps.forEach(c => { if (!big[c.side] || c.size > big[c.side].size) big[c.side] = c; }); let ch = 0;
      for (const c of comps) {
        if (c === big[c.side]) continue; const st = c.side > 0 ? 'gov' : 'enemy', towns = nodes.filter(n => n.m.status === st && c.set.has(n.k) && (n.w > 1 || n.m.kind === 'city')), locked = c.side < 0 && lock && [...lock].some(k => c.set.has(k));
        if (locked) continue; const fall = () => { c.cells.forEach(k => { g[k] = -c.side; }); ch++; };
        if (!towns.length) { fall(); break; }
        const M = big[c.side].set, near = (k, set) => { const i = k % nx; for (let y = -GAP; y <= GAP; y++) for (let x = -GAP; x <= GAP; x++) { const q = k + y * nx + x; if (i + x < 0 || i + x >= nx) continue; if (set.has(q)) return true; } return false; };
        const neck = []; for (let k = 0; k < ST.N; k++) if (ins[k] && g[k] === -c.side && !enc(k) && !(c.side > 0 && lock && lock.has(k)) && near(k, c.set) && near(k, M)) neck.push(k);
        if (neck.length) { neck.forEach(k => { g[k] = c.side; }); ch++; break; }
        if (c.side < 0 && c.size >= 60) continue; const id = towns[0].m.id; live.add(id); if (!cut[id]) cut[id] = S.clock; else if ((Date.parse(S.clock) - Date.parse(cut[id])) / 864e5 > HOLD) { delete cut[id]; fall(); break; }
      }
      if (!ch) break;
    }
    Object.keys(cut).forEach(id => { if (!live.has(id)) delete cut[id]; });
    /* куски на перемычке в пару клеток: на карте перемычки не видно. Город и гарнизон свою округу держат */
    if (typeof Ops !== 'undefined' && Ops.tidy) { const own = new Set(nodes.filter(n => g[n.k] === (n.m.status === 'gov' ? 1 : -1)).map(n => n.k)), dak = cellOf(-17.44, 14.69); Ops.tidy({ nx, ny, N: ST.N, g, ok: k => !!ins[k] }, { small: () => 150, anchor: v => v > 0 && dak >= 0 ? landCell(dak) : null, hold: k => own.has(k) || !!(lock && lock.has(k) && g[k] < 0) }); }
    ST.tie.forEach(([k, q]) => { g[k] = g[q]; });
  }
  function components(g) {
    const seen = new Uint8Array(ST.N), out = [];
    for (let k0 = 0; k0 < ST.N; k0++) {
      if (!ST.ins[k0] || seen[k0]) continue;
      const side = g[k0], cells = [k0]; seen[k0] = 1; let border = false;
      for (let h = 0; h < cells.length; h++) {
        const k = cells[h], i = k % ST.nx;
        if (ST.edge[k]) border = true;
        const nb = [i > 0 ? k - 1 : -1, i < ST.nx - 1 ? k + 1 : -1, k - ST.nx, k + ST.nx];
        for (const q of nb) { if (q < 0 || q >= ST.N || seen[q] || !ST.ins[q] || g[q] !== side) continue; seen[q] = 1; cells.push(q); }
      }
      out.push({ side, cells, size: cells.length, border, set: new Set(cells) });
    }
    return out;
  }

  /* ---------- одна операция ---------- */
  function heapPush(h, it) { h.push(it); let i = h.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (h[p][0] <= h[i][0]) break; [h[p], h[i]] = [h[i], h[p]]; i = p; } }
  function heapPop(h) { const top = h[0], last = h.pop(); if (h.length) { h[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < h.length && h[l][0] < h[m][0]) m = l; if (r < h.length && h[r][0] < h[m][0]) m = r; if (m === i) break; [h[m], h[i]] = [h[i], h[m]]; i = m; } } return top; }
  /* side наступает на клетки противоположной стороны; budget — «запас хода» в км с учётом рек и дорог */
  function op(g, layer, side, budget, o) {
    o = o || {};
    const { nx, ny, ins, river, road } = ST, tgt = -side, lock = lockedFor(side);
    const front = [];
    for (let k = 0; k < ST.N; k++) {
      if (!ins[k] || g[k] !== tgt || (lock && lock.has(k))) continue;
      const i = k % nx; if ((i > 0 && g[k - 1] === side) || (i < nx - 1 && g[k + 1] === side) || (k >= nx && g[k - nx] === side) || (k + nx < ST.N && g[k + nx] === side)) front.push(k);
    }
    if (!front.length) return null;
    const nodes = nodesOf(layer).filter(n => g[n.k] === tgt);
    let seed;
    if (o.plan) seed = o.plan.seed;
    else if (o.at) { const c = cellOf(o.at[0], o.at[1]); let bd = 1e18; front.forEach(k => { const d = (k % nx - c % nx) ** 2 + (Math.floor(k / nx) - Math.floor(c / nx)) ** 2; if (d < bd) { bd = d; seed = k; } }); }
    else {
      /* место удара: вдоль дорог и к узлам противника чаще, но не всегда */
      const pick = []; for (let t = 0; t < 60; t++) pick.push(front[Math.floor(Math.random() * front.length)]);
      /* удары «в клещи»: клетки противника, уже обжатые нашими с нескольких сторон, — главная цель (выступы и карманы срезаются) */
      const pin = k => { const i0 = k % nx, j0 = Math.floor(k / nx); let a = 0, t = 0; for (let b = -5; b <= 5; b++) for (let c = -5; c <= 5; c++) { const q = k + b * nx + c; if (q < 0 || q >= ST.N || !ins[q] || Math.abs((q % nx) - i0) > 5) continue; t++; if (g[q] === side) a++; } return t ? a / t : 0; };
      const wOf = k => { let w = (1 + (road[k] ? 1.5 : 0)) * Math.pow(0.25 + pin(k), 3) * 4; nodes.forEach(n => { const d = Math.hypot((n.k % nx - k % nx) * ST.kx, (Math.floor(n.k / nx) - Math.floor(k / nx)) * ST.ky); if (d < 45) w += n.w * (1 - d / 45) * 1.5; }); return w; };
      const ws = pick.map(wOf), tot = ws.reduce((a, b) => a + b, 0); let r = Math.random() * tot; seed = pick[0];
      for (let t = 0; t < pick.length; t++) { r -= ws[t]; if (r <= 0) { seed = pick[t]; break; } }
    }
    const si = seed % nx, sj = Math.floor(seed / nx);
    /* направление: на заданную точку, иначе на ближайший узел противника, иначе вглубь от своих */
    let dir = null;
    if (o.plan) dir = o.plan.dir.slice();
    else if (o.to) dir = [(o.to[0] - lonOf(si)) / DX, (o.to[1] - latOf(sj)) / DX];
    else {
      let bn = null, bd = 1e9; nodes.forEach(n => { const d = Math.hypot((n.k % nx - si) * ST.kx, (Math.floor(n.k / nx) - sj) * ST.ky); if (d < bd && d < 120) { bd = d; bn = n; } });
      if (bn && chance(0.7)) dir = [bn.k % nx - si, Math.floor(bn.k / nx) - sj];
      else { let ax = 0, ay = 0; for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) { const q = seed + b * nx + a; if (q >= 0 && q < ST.N && ins[q]) { const v = g[q] === tgt ? 1 : -1; ax += a * v; ay += b * v; } } dir = [ax, ay]; }
    }
    const dl = Math.hypot(dir[0], dir[1]) || 1; dir = [dir[0] / dl, dir[1] / dl];
    const elong = o.profile === 'broad' ? 0.35 : 1.3, salt = Math.random() * 1000;
    const jit = k => 0.6 + 0.9 * (Math.sin(k * 12.9898 + salt) * 43758.5453 % 1 + 1) % 1;
    const dist = new Map([[seed, 0]]), h = [[0, seed]], taken = [];
    let depth = 0, crossed = 0;
    while (h.length) {
      const [d, k] = heapPop(h); if (d > dist.get(k)) continue;
      taken.push(k);
      const i = k % nx, j = Math.floor(k / nx);
      const along = (i - si) * dir[0] + (j - sj) * dir[1]; if (along * ST.kx > depth) depth = along * ST.kx;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        if (!a && !b) continue; const ii = i + a, jj = j + b; if (ii < 0 || jj < 0 || ii >= nx || jj >= ny) continue;
        const q = jj * nx + ii; if (!ins[q] || g[q] !== tgt || (lock && lock.has(q))) continue;
        const rx = ii - si, ry = jj - sj, rl = Math.hypot(rx, ry);
        const cos = rl > 2 ? (rx * dir[0] + ry * dir[1]) / rl : 1;
        let c = (a && b ? ST.kd : (a ? ST.kx : ST.ky)) * jit(q) * (1 + elong * (1 - cos)) * (road[q] ? (road[q] === 2 ? 0.5 : 0.65) : 1);
        if (river[q] && !river[k]) c *= river[q];
        const nd = d + c; if (nd > budget) continue;
        if (!dist.has(q) || nd < dist.get(q)) { dist.set(q, nd); heapPush(h, [nd, q]); }
      }
    }
    taken.forEach(k => { if (river[k] > 2) crossed++; g[k] = side; });
    return { cells: taken.length, km2: Math.round(taken.length * ST.kx * ST.ky), depth: Math.round(depth), at: [lonOf(si), latOf(sj)], river: crossed > 0 };
  }

  /* ---------- пересечение ребра сетки с рекой (для контура по воде) ---------- */
  let RCUT = null;
  function riverCut() {
    const c = ST && ST.cfg; if (!c) return null;
    if (!RCUT || RCUT.cfg !== c) {
      const bins = new Map(), C = 0.05, segs = c.rsegs.map(sg => [FrontModel.toLL(sg.a), FrontModel.toLL(sg.b)]);
      segs.forEach((sg, n) => { const x0 = Math.floor(Math.min(sg[0][0], sg[1][0]) / C), x1 = Math.floor(Math.max(sg[0][0], sg[1][0]) / C), y0 = Math.floor(Math.min(sg[0][1], sg[1][1]) / C), y1 = Math.floor(Math.max(sg[0][1], sg[1][1]) / C);
        for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const k = x + ':' + y; (bins.get(k) || bins.set(k, []).get(k)).push(n); } });
      RCUT = { cfg: c, bins, segs, C };
    }
    const R = RCUT;
    return (a, b) => {
      const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], L = R.bins.get(Math.floor(m[0] / R.C) + ':' + Math.floor(m[1] / R.C)); if (!L) return null;
      let best = null, bd = 9;
      for (const n of L) { const [c0, d0] = R.segs[n], r0 = b[0] - a[0], r1 = b[1] - a[1], q0 = d0[0] - c0[0], q1 = d0[1] - c0[1], den = r0 * q1 - r1 * q0; if (!den) continue;
        const t = ((c0[0] - a[0]) * q1 - (c0[1] - a[1]) * q0) / den, u = ((c0[0] - a[0]) * r1 - (c0[1] - a[1]) * r0) / den;
        if (t >= 0 && t <= 1 && u >= 0 && u <= 1 && Math.abs(t - 0.5) < bd) { bd = Math.abs(t - 0.5); best = [a[0] + t * r0, a[1] + t * r1]; } }
      return best;
    };
  }

  /* ---------- линии из территории ---------- */
  function inBoundary(p) { return FrontModel.ringHas(ST.cfg.boundary, p); }
  function frontsOf(g, oldFronts) {
    const v = fillOut(g);
    const F = { nx: ST.nx, ny: ST.ny, x0: ST.x0, y0: ST.y0, dx: DX, v };
    const rings = FrontModel.contours(F, 0, { iter: 2, minKm2: 25, cut: riverCut() });
    const samp = (lon, lat) => { const fx = (lon - ST.x0) / DX, fy = (lat - ST.y0) / DX, i = Math.floor(fx), j = Math.floor(fy); if (i < 0 || j < 0 || i >= ST.nx - 1 || j >= ST.ny - 1) return 1; const u = fx - i, w = fy - j, k = j * ST.nx + i; return v[k] * (1 - u) * (1 - w) + v[k + 1] * u * (1 - w) + v[k + ST.nx] * (1 - u) * w + v[k + ST.nx + 1] * u * w; };
    /* сторона противника по пробам слева от линии */
    const leftEnemy = pts => {
      let s = 0; const K = pts.map(FrontModel.toKm);
      for (let t = 1; t < K.length; t += Math.max(1, Math.floor(K.length / 9))) {
        const a = K[t - 1], b = K[t], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L];
        const pl = FrontModel.toLL([(a[0] + b[0]) / 2 + n[0] * 2.5, (a[1] + b[1]) / 2 + n[1] * 2.5]), pr = FrontModel.toLL([(a[0] + b[0]) / 2 - n[0] * 2.5, (a[1] + b[1]) / 2 - n[1] * 2.5]);
        s += samp(pr[0], pr[1]) - samp(pl[0], pl[1]);
      }
      return s > 0;
    };
    const pack = (pts, closed) => { const K = pts.map(FrontModel.toKm); const P = FrontModel.simplify(K, 0.9); return (P.length >= (closed ? 4 : 2) ? P : K).map(FrontModel.packPt); };
    const open = [], closed = [];
    rings.forEach(r => {
      const inside = r.map(inBoundary);
      if (inside.every(Boolean)) { closed.push(r); return; }
      const s0 = inside.indexOf(false), n = r.length; let cur = [];
      for (let t = 1; t <= n; t++) {
        const k = (s0 + t) % n;
        if (inside[k]) cur.push(r[k]);
        else { if (cur.length >= 3) open.push(cur); cur = []; }
      }
      if (cur.length >= 3) open.push(cur);
    });
    const olds = Object.values(oldFronts || {}).filter(f => f && !f.closed && f.points && f.points.length > 1);
    const mid = pts => pts[Math.floor(pts.length / 2)];
    const out = {}, used = new Set();
    open.sort((a, b) => b.length - a.length).forEach((pts, n) => {
      let best = null, bd = 1e9; const m = mid(pts);
      olds.forEach(f => { if (used.has(f.id)) return; const d = Math.min(...f.points.map(p => FrontModel.dKm(p, m))); if (d < bd) { bd = d; best = f; } });
      const id = best && bd < 90 ? best.id : 'line' + (n + 1); if (best && bd < 90) used.add(best.id);
      const prev = best && bd < 90 ? best : null;
      out[id] = { id, name: prev ? prev.name : 'Линия соприкосновения', enemy_side: leftEnemy(pts) ? 'left' : 'right', points: pack(pts, false),
        sectors: prev && prev.sectors && prev.sectors.length ? prev.sectors : [{ t0: 0, t1: 1, intel: 'CONFIRMED', density: 0.4, fire: 0.3, stability: 0.5 }], note: prev ? prev.note : undefined, upd: S.turn };
    });
    closed.forEach((pts, n) => {
      /* что внутри кольца: противник или наши */
      let sA = 0; for (let t = 0; t < pts.length; t++) { const p = pts[t], q = pts[(t + 1) % pts.length]; sA += p[0] * q[1] - q[0] * p[1]; }
      const le = leftEnemy(pts.concat([pts[0]])), inside = (sA > 0) === le ? 'enemy' : 'gov';
      const id = 'pocket' + (n + 1);
      out[id] = { id, kind: 'closed', closed: true, inside, name: inside === 'enemy' ? 'Котёл: окружён противник' : 'Котёл: окружены наши части', points: pack(pts, true),
        sectors: [{ t0: 0, t1: 1, intel: 'CONFIRMED', density: 0.5, fire: 0.6, stability: 0.3 }], upd: S.turn };
    });
    return out;
  }

  /* узлы меняют владельца вместе с территорией */
  function syncMarkers(g, layer) {
    const changed = [];
    nodesOf(layer).forEach(n => {
      const want = g[n.k] > 0 ? 'gov' : 'enemy';
      /* Сен-Луи не меняет владельца без штурма (инвариант сценария) */
      if (n.m.id === 'saint_louis' && n.m.situation !== 'assault' && want === 'gov') return;
      if (n.m.status !== want) { n.m.status = want; n.m.controller = want; n.m.upd = S.turn; changed.push(n.m); }
    });
    return changed;
  }
  function share(g) { let e = 0, t = 0; for (let k = 0; k < ST.N; k++) if (ST.ins[k]) { t++; if (g[k] < 0) e++; } return t ? e / t : 0; }

  /* правки ведущего за этот ход переносятся на сетку: удар — языком от своей земли, взятый город — с дорогой к нему,
     перерисованный участок линии — только рядом с ним. Очередь S.gm_ops собирает mappatch.js. */
  const shiftKm = o => (o && o.max_km) || 25;
  const noise = (k, s) => { const v = Math.sin(k * 12.9898 + s) * 43758.5453; return v - Math.floor(v); };
  /* ближайшая к точке клетка стороны; дальше maxKm — null */
  function nearestOwn(g, side, k0, maxKm) {
    let best = -1, bd = maxKm; const i0 = k0 % ST.nx, j0 = Math.floor(k0 / ST.nx);
    for (let k = 0; k < ST.N; k++) { if (!ST.ins[k] || g[k] !== side) continue; const d = Math.hypot((k % ST.nx - i0) * ST.kx, (Math.floor(k / ST.nx) - j0) * ST.ky); if (d <= bd) { bd = d; best = k; } }
    return best < 0 ? null : { k: best, d: bd };
  }
  /* язык от клетки a до клетки b: шире у основания, уже на острие, с неровным краем */
  function tongue(g, side, a, b, w0, w1, lock) {
    const ax = a % ST.nx * ST.kx, ay = Math.floor(a / ST.nx) * ST.ky, bx = b % ST.nx * ST.kx, by = Math.floor(b / ST.nx) * ST.ky, L2 = (bx - ax) ** 2 + (by - ay) ** 2, salt = a % 977;
    let n = 0;
    for (let k = 0; k < ST.N; k++) {
      if (!ST.ins[k] || g[k] === side || (lock && lock.has(k))) continue;
      const x = k % ST.nx * ST.kx, y = Math.floor(k / ST.nx) * ST.ky, u = L2 ? clampv(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / L2, 0, 1) : 1;
      const d = Math.hypot(x - ax - (bx - ax) * u, y - ay - (by - ay) * u);
      if (d <= (w0 + (w1 - w0) * u) * (0.8 + 0.4 * noise(k, salt))) { g[k] = side; n++; }
    }
    return n;
  }
  function gmTell(what) { S.hidden_log.push({ t: S.clock, what }); }
  function gmPush(g, o) {
    const kt = cellOf(o.to[0], o.to[1]); if (kt < 0 || !ST.ins[kt]) return;
    const side = -g[kt], from = nearestOwn(g, side, cellOf(o.at[0], o.at[1]) >= 0 ? cellOf(o.at[0], o.at[1]) : kt, 60);
    if (!from) { gmTell('Удар к точке ' + o.to.map(v => v.toFixed(2)).join(', ') + ' не нанесён на карту: рядом нет своих частей.'); return; }
    const i0 = from.k % ST.nx, j0 = Math.floor(from.k / ST.nx), i1 = kt % ST.nx, j1 = Math.floor(kt / ST.nx), D = Math.hypot((i1 - i0) * ST.kx, (j1 - j0) * ST.ky), q = Math.min(1, shiftKm(o) / Math.max(0.1, D));
    const kb = Math.round(j0 + (j1 - j0) * q) * ST.nx + Math.round(i0 + (i1 - i0) * q), w = Math.max(4, (o.width_km || 14) / 2);
    tongue(g, side, from.k, kb, w, w * (o.profile === 'broad' ? 0.85 : 0.45), lockedFor(side));
  }
  function gmTown(g, o) {
    const k = cellOf(o.at[0], o.at[1]), side = o.side; if (k < 0 || !ST.ins[k] || g[k] === side) return;
    const lock = lockedFor(side); if (lock && lock.has(k)) return;
    const from = nearestOwn(g, side, k, shiftKm(o) + 5);
    if (!from) { gmTell(o.name + ': смена хозяина не прошла — ближайшие части ' + (side > 0 ? 'правительства' : 'противника') + ' дальше, чем можно пройти за этот ход. Город остаётся у ' + (side > 0 ? 'противника' : 'правительства') + '.'); return; }
    tongue(g, side, from.k, k, 5, 7, lock);
  }
  /* перерисованный участок: рядом с ним (в пределах шага) земля делится по этой линии; стороны сверяются с тем, кто где стоит сейчас */
  function gmLine(g, o) {
    const P = o.points.map(FrontModel.toKm), R = shiftKm(o), hit = [];
    for (let k = 0; k < ST.N; k++) {
      if (!ST.ins[k]) continue; const q = FrontModel.toKm([lonOf(k % ST.nx), latOf(Math.floor(k / ST.nx))]); let bd = R, sd = 0;
      for (let t = 0; t + 1 < P.length; t++) {
        const vx = P[t + 1][0] - P[t][0], vy = P[t + 1][1] - P[t][1], L2 = vx * vx + vy * vy; if (!L2) continue;
        const wx = q[0] - P[t][0], wy = q[1] - P[t][1], u0 = (wx * vx + wy * vy) / L2; if ((t === 0 && u0 < 0) || (t === P.length - 2 && u0 > 1)) continue;
        const u = clampv(u0, 0, 1), d = Math.hypot(wx - vx * u, wy - vy * u); if (d < bd) { bd = d; sd = vx * wy - vy * wx > 0 ? 1 : -1; }
      }
      if (sd) hit.push([k, sd]);
    }
    let vote = 0; hit.forEach(h => { vote += h[1] * g[h[0]]; }); if (!hit.length || !vote) return;
    const m = vote > 0 ? 1 : -1, lock = lockedFor(1);
    hit.forEach(h => { const v = h[1] * m; if (!(v > 0 && lock && lock.has(h[0]))) g[h[0]] = v; });
  }
  function absorb(g, layer) {
    const g0 = g.slice(); let ops = layer === S.world_truth.map.political ? (S.gm_ops || []) : []; const free = new Set(), had = ops.length; if (had && typeof Troops !== 'undefined') ops = Troops.gmOps(ops, g);
    ops.filter(o => o.kind === 'line').forEach(o => gmLine(g, o));
    ops.filter(o => o.kind === 'push').forEach(o => gmPush(g, o));
    ops.filter(o => o.kind === 'town').forEach(o => gmTown(g, o));
    if (had) delete S.gm_ops;
    /* котлы и восстания, прямо объявленные ведущим замкнутым контуром */
    Object.values(layer.fronts || {}).forEach(f => {
      if (!f || !f.closed || f.upd !== S.turn || f.by_grid || !f.points || f.points.length < 3) return;
      const ring = f.points.map(p => [p[0], p[1]]), want = f.inside === 'enemy' ? -1 : 1, lock = lockedFor(want);
      for (let k = 0; k < ST.N; k++) if (ST.ins[k] && !(lock && lock.has(k)) && FrontModel.ringHas(ring, [lonOf(k % ST.nx), latOf(Math.floor(k / ST.nx))])) { g[k] = want; if (String(f.id).indexOf('z_') !== 0) free.add(k); }
    });
    /* территория не появляется в чужом тылу сама: новый клочок, не связанный со своей землёй, отменяется */
    components(g).forEach(c => { if (c.cells.some(k => g0[k] === c.side || free.has(k))) return; c.cells.forEach(k => { g[k] = g0[k]; }); });
  }
  function commit(g, layer) {
    clean(g, layer);
    const ch = syncMarkers(g, layer);
    /* если территория не изменилась, линии не перестраиваются (иначе фронт «перерисовывается» на месте) */
    const enc = encode(g);
    if (layer.ctl && layer.ctl.rle === enc.rle && Object.values(layer.fronts || {}).every(f => f.by_grid)) return ch;
    layer.fronts = frontsOf(g, layer.fronts);
    Object.values(layer.fronts).forEach(f => { f.by_grid = true; });
    layer.ctl = enc;
    return ch;
  }

  /* ---------- ход войны ---------- */
  function tick(step, toISO, flags) {
    if (!statics()) return null;
    const H = Math.max(1, (Date.parse(toISO) - Date.parse(S.clock)) / 3.6e6);
    flags = flags || {};
    const W = S.world_truth, K = S.player_known, pol = W.map.political, kpol = K.map.political, E = W.enemy;
    const g = gridOf(pol);
    absorb(g, pol);
    const out = { ops: 0, won: 0, lost: 0, failed: 0, km2_gov: 0, km2_enemy: 0, notes: [], dispatches: [], ended: null };
    let pyr = E.pyramid_level == null ? 12 : E.pyramid_level;
    { const yrs = H / 8760; E.fortune = clampv((E.fortune || 0) * Math.pow(0.7, yrs) + rnd(-0.35, 0.35) * Math.sqrt(yrs), -0.6, 0.6); }
    const army = () => W.metrics.army;
    /* после разгрома: остатки рассеяны; при слабой власти восстание может вспыхнуть снова */
    if (E.defeated) {
      const yrs = H / 8760;
      pyr = clampv(pyr + (4 + Math.max(0, 45 - W.metrics.stability) * 0.8 + 15 * (E.fortune || 0) - pyr) * Math.min(1, 0.5 * yrs), 0, 100);
      if (pyr > 22 && chance(1 - Math.pow(1 - 0.05 * pyr / 30, yrs))) {
        const spots = [[-12.2, 12.6, 'на юго-востоке, у Кедугу'], [-16.0, 12.75, 'в Казамансе'], [-15.0, 16.2, 'в долине реки Сенегал']];
        const sp = spots[Math.floor(Math.random() * spots.length)];
        const k0 = cellOf(sp[0], sp[1]);
        if (k0 >= 0) {
          const i0 = k0 % ST.nx, j0 = Math.floor(k0 / ST.nx), r = 7;
          for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i++) { if (i < 0 || j < 0 || i >= ST.nx || j >= ST.ny) continue; const k = j * ST.nx + i; if (ST.ins[k] && (i - i0) ** 2 + (j - j0) ** 2 <= r * r * rnd(0.6, 1.2)) g[k] = -1; }
          E.defeated = null; pyr = Math.max(pyr, 25);
          out.dispatches.push({ from: 'Штаб армии', channel: 'радио', text: 'Новое восстание ' + sp[2] + ': вооружённые отряды заняли несколько деревень и дорогу.', reliability: 'подтверждено штабом' });
        }
      }
    }
    /* Сен-Луи: когда противник в остальной стране разбит, отрезанный гарнизон сдаётся или город берут штурмом */
    {
      const sl = (pol.markers || {}).saint_louis;
      if (E.defeated && sl && sl.status === 'enemy' && chance(1 - Math.pow(1 - (flags.attack ? 0.9 : 0.55), H / 8760))) {
        sl.situation = 'assault'; sl.status = 'gov'; sl.upd = S.turn; const ks = (kpol.markers || {}).saint_louis; if (ks) { ks.situation = 'assault'; ks.status = 'gov'; ks.upd = S.turn; }
        for (let k = 0; k < ST.N; k++) if (ST.ins[k] && g[k] < 0) g[k] = 1;
        out.dispatches.push({ from: 'Штаб армии', channel: 'радио', text: chance(0.5) ? 'Гарнизон Сен-Луи, отрезанный от своих, сдал город. Наши части вошли в Сен-Луи.' : 'Сен-Луи взят штурмом. Остатки гарнизона ушли через реку в Мавританию.', reliability: 'подтверждено штабом' });
      }
    }
    if (!E.defeated && !E.victorious) {
      /* число операций — по длине шага: за день редко одна, за неделю 1–2, за месяц 3–6, за год 30–55 */
      let n = H < 12 ? 0 : H < 168 ? (chance(0.25 * H / 24) ? 1 : 0) : Math.max(1, Math.round(H / 168 * rnd(0.6, 1.05)));
      /* между операциями обе стороны восполняют потери: армия — к уровню, который держат казна и порядок; противник — к уровню, который кормит его земля */
      const rec = 1 - Math.pow(0.5, H / 8760 / Math.max(1, n));
      /* темп волнами: недели рывков сменяются затишьем */
      E.tempo = clampv((E.tempo || 1) * Math.exp(rnd(-0.4, 0.4) * Math.min(1, Math.sqrt(H / 720))) * 0.85 + 0.15, 0.25, 2.6);
      for (let t = 0; t < n; t++) {
        const eS = share(g);
        W.metrics.army = clampv(W.metrics.army + ((40 + W.metrics.stability * 0.3) - W.metrics.army) * rec, 0, 100);
        pyr = clampv(pyr + ((6 + 55 * eS + 10 * (E.fortune || 0)) - pyr) * rec, 0, 100);
        if (eS < 0.0005 || eS > 0.995) break;
        /* силы: армия держится на казне, порядке и населении, которое контролирует; противник — на своей земле и помощи из-за границы; «удача» войны меняется годами */
        const fort = E.fortune || 0;
        const Pg = Math.max(1, army() * (0.4 + 0.5 * (1 - eS)) * (0.55 + W.metrics.stability / 200) * (W.metrics.treasury < 5 ? 0.75 : 1) * (flags.attack ? 1.3 : 1) * (1 - fort * 0.6));
        const Pe0 = Math.max(1, (pyr + 10) * (0.7 + 1.4 * eS) * (1 + fort * 0.6));
        /* растянутость: чем больше земли у противника, тем тоньше его силы; у правительства, наоборот, мобилизация при угрозе столице */
        const Pe = Pe0 * (1 - Math.max(0, eS - 0.35) * 0.9);
        const PgM = Pg * (1 + Math.max(0, eS - 0.3) * 1.6);
        /* без приказа на наступление армия действует осторожно: местные удары, а не кампания */
        /* без приказа армия всё равно воюет: командиры действуют по своему разумению, осторожнее и мельче */
        const a = PgM * (flags.attack ? 1.2 : 0.42), b = Pe;
        const govAtt = chance(clampv(a / (a + b) - (flags.defend ? 0.15 : 0), 0.05, 0.95));
        const raid = false;
        const side = govAtt ? 1 : -1, att = govAtt ? PgM : Pe, def = govAtt ? Pe : PgM, r = att / (att + def);
        /* штурм Сен-Луи начинается, когда у правительства явный перевес */
        if (govAtt && r > 0.62) { const sl = (pol.markers || {}).saint_louis; if (sl && sl.status === 'enemy' && sl.situation !== 'assault' && chance(0.15)) { sl.situation = 'assault'; const ks = (kpol.markers || {}).saint_louis; if (ks) ks.situation = 'assault'; out.dispatches.push({ from: 'Штаб армии', channel: 'радио', text: 'Начат штурм Сен-Луи.', reliability: 'из первых рук' }); } }
        const pS = clampv((r * 1.15 - 0.08) * (govAtt ? 0.8 : 1) - (!govAtt && flags.defend ? 0.15 : 0), 0.06, 0.9);
        out.ops++;
        if (chance(pS)) {
          let budget = rnd(5, 16) * (0.6 + r) * (raid ? 0.4 : 1) * (E.tempo || 1);
          /* последние районы повстанцев — леса и горы: добивать их долго */
          if (govAtt) budget *= clampv(0.65 + 4 * eS, 0.65, 1) * (flags.attack ? 1 : 0.55);
          if (chance(0.07 + 0.1 * Math.max(0, r - 0.6))) budget *= 2.6;
          /* замысел: котёл, добить окружённых, к узлу противника или развить прежнее направление */
          let pl = null;
          if (typeof Ops !== 'undefined') {
            const lock = lockedFor(side), nodes = nodesOf(pol);
            const G = { nx: ST.nx, ny: ST.ny, N: ST.N, g, ok: k => ST.ins[k] && !(lock && lock.has(k) && g[k] === -side) };
            const aims = nodes.filter(n => g[n.k] === -side).map(n => [n.k, Math.min(1.5, (n.w || 1) / 2)]);
            const dak = cellOf(-17.44, 14.69);
            pl = Ops.plan(G, side, -side, { depth: budget / ((ST.kx + ST.ky) / 2), anchorT: side < 0 && dak >= 0 && g[dak] === 1 ? dak : null, aims, prev: E[govAtt ? 'planG' : 'planE'] });
          }
          const res = op(g, pol, side, budget * (pl && pl.kind === 'pocket' ? 1.5 : 1), pl ? { plan: pl, profile: pl.kind === 'pocket' ? 'broad' : 'tongue' } : { profile: chance(0.5) ? 'tongue' : 'broad' });
          E[govAtt ? 'planG' : 'planE'] = res && res.cells && pl ? { i: pl.seed % ST.nx, j: Math.floor(pl.seed / ST.nx), ok: true } : null;
          if (res && res.cells && pl && pl.kind === 'cut' && pl.cut * ST.kx * ST.ky > 400) out.notes.push(govAtt ? 'наши части прорвались и отрезали часть сил противника' : 'противник прорвался и отрезал часть наших сил');
          if (!res || !res.cells) { out.failed++; continue; }
          if (govAtt) { out.won++; out.km2_gov += res.km2; pyr = clampv(pyr - 0.6 - res.km2 / 900, 0, 100); }
          else { out.lost++; out.km2_enemy += res.km2; W.metrics.army = clampv(W.metrics.army - 0.3 - res.km2 / 1500, 0, 100); }
        } else {
          out.failed++;
          if (govAtt) W.metrics.army = clampv(W.metrics.army - 0.4, 0, 100); else pyr = clampv(pyr - 0.5, 0, 100);
          if (chance(0.25)) { const res = op(g, pol, -side, rnd(2, 6), { profile: 'broad' }); if (res && res.cells) { if (govAtt) out.km2_enemy += res.km2; else out.km2_gov += res.km2; } }
        }
      }
      /* окружённые очаги без связи с границей и без снабжения со временем сдаются */
      const months = H / 720;
      const cAll = components(g), big = { 1: 0, '-1': 0 }; cAll.forEach(c => { if (c.size > big[c.side]) big[c.side] = c.size; });
      cAll.forEach(c => {
        /* основной район стороны не «окружён»; повстанцев у границы снабжают через границу — им легче держаться */
        if (c.size === big[c.side] || months < 0.2) return;
        const others = c.side, small = 1 - Math.min(1, c.size / 1500);
        const pM = (0.1 + 0.4 * small) * (c.side < 0 && c.border ? 0.3 : 1);
        if (chance(Math.min(0.95, 1 - Math.pow(1 - pM, months)))) { c.cells.forEach(k => { g[k] = -others; }); out.notes.push((c.side < 0 ? 'окружённый очаг противника' : 'окружённые наши части') + ' (' + Math.round(c.size * ST.kx * ST.ky) + ' км²) ' + (c.side < 0 ? 'сложил оружие' : 'прекратили сопротивление')); }
      });
      const years = H / 8760;
      const eS = share(g);
      /* территория кормит армию: противник набирает людей там, где держит землю */
      pyr = clampv(pyr + (6 + 55 * eS + 10 * (E.fortune || 0) - pyr) * Math.min(1, 0.45 * years), 0, 100);
      /* капитуляция: у противника почти не осталось земли и сил — дальнейшая борьба теряет смысл */
      const capP = eS < 0.05 ? 1 - Math.pow(1 - clampv((0.05 - eS) / 0.05, 0, 1) * 0.85, Math.max(0.1, years)) : 0;
      if (eS < 0.004 || (eS < 0.02 && pyr < 8) || chance(capP)) {
        const lk = lockedFor(1) || new Set();
        for (let k = 0; k < ST.N; k++) if (ST.ins[k] && g[k] < 0 && !lk.has(k)) g[k] = 1;
        if (share(g) < 0.002) { E.defeated = toISO; out.ended = 'gov'; out.dispatches.push({ from: 'Штаб армии', channel: 'радио', text: 'Последние отряды противника на юго-востоке сложили оружие или ушли за границу. Сплошного фронта больше нет.', reliability: 'из первых рук' }); }
      } else if (eS > 0.97) { E.victorious = toISO; out.ended = 'enemy'; }
    }
    E.pyramid_level = Math.round(pyr);
    out.share_enemy = Math.round(share(g) * 1000) / 10;
    const lostNodes = commit(g, pol);
    /* то, что знает штаб: та же территория (фронт виден), узлы — по донесениям */
    const kSame = kpol.ctl && kpol.ctl.rle === pol.ctl.rle && Object.values(kpol.fronts || {}).every(f => f.by_grid);
    kpol.ctl = pol.ctl; const kg = decode(kpol.ctl);
    const kch = syncMarkers(kg, kpol); if (!kSame) kpol.fronts = frontsOf(kg, kpol.fronts); Object.values(kpol.fronts).forEach(f => { f.by_grid = true; });
    kch.forEach(m => out.dispatches.push({ from: 'Штаб армии', channel: 'радио', text: (m.status === 'gov' ? 'Наши части заняли ' : 'Противник занял ') + (m.name || m.id) + '.', reliability: 'подтверждено штабом' }));
    out.dispatches = out.dispatches.slice(0, 5);
    if (out.ops) S.hidden_log.push({ t: toISO, what: 'Механика фронта: операций ' + out.ops + ' (наших успешных ' + out.won + ', противника ' + out.lost + ', провалов ' + out.failed + '); занято нами ≈' + out.km2_gov + ' км², противником ≈' + out.km2_enemy + ' км²; у противника ' + out.share_enemy + '% театра.' + (out.notes.length ? ' ' + out.notes.join('; ') + '.' : '') });
    return out;
  }
  /* штаб видит ту же землю, что есть на самом деле */
  function knownFrom(pol, kpol) { kpol.ctl = pol.ctl; const kg = decode(kpol.ctl), ch = syncMarkers(kg, kpol); kpol.fronts = clone(pol.fronts); return ch; }
  /* только перестроить линии из сетки (после правок ведущего) */
  function reconcile() {
    if (!statics()) return;
    const W = S.world_truth, K = S.player_known, pol = W.map.political, kpol = K.map.political;
    if (!pol.ctl) return;
    const g = gridOf(pol); absorb(g, pol); commit(g, pol);
    kpol.ctl = pol.ctl; const kg = decode(kpol.ctl); syncMarkers(kg, kpol); kpol.fronts = frontsOf(kg, kpol.fronts); Object.values(kpol.fronts).forEach(f => { f.by_grid = true; });
  }
  /* сетка строится сразу, до первого хода: карта с первой минуты та же, что и после хода */
  function settle() {
    if (!statics()) return; const pol = S.world_truth.map.political; if (!pol.ctl) { const g = gridOf(pol); commit(g, pol); }
    reconcile();
  }
  return { cellOf, landCell, commit, peek, components, lockedFor, nodesOf, syncMarkers, nearestOwn, tongue, knownFrom, tick, reconcile, settle, sampler, statics, gridOf, share, op, frontsOf, encode, decode, DX };
})();

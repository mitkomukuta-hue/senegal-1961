'use strict';
/* ============================================================
   sitwar.js — войны вне Сенегала на той же модели, что и фронт Сенегала:
   карта контроля по клеткам внутри страны (правительство и каждая сторона).
   Операции идут по месяцам; удачи одной стороны прибавляют ей инициативы,
   поэтому война идёт волнами, а не дёргается туда-сюда. Выступы и карманы
   чаще всего срезают ударами «в клещи»; отрезанные очаги сдаются; сторона,
   у которой почти ничего не осталось, капитулирует.
   Граница района заново не перерисовывается, если за ход ничего не изменилось.
   ============================================================ */
const SitWar = (() => {
  const rnd = (a, b) => a + Math.random() * (b - a);
  const chance = p => Math.random() < p;
  const clampv = (v, a, b) => v < a ? a : v > b ? b : v;
  const ST = new Map();
  const inRing = (p, R) => { let c = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) { const a = R[i], b = R[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  function area(ring) { let a = 0; for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a / 2); }

  /* сетка страны */
  function statics(iso, ring) {
    if (ST.has(iso)) return ST.get(iso);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; ring.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
    const dx = clampv(Math.sqrt(area(ring)) / 70, 0.03, 0.14);
    const nx = Math.ceil((x1 - x0) / dx) + 3, ny = Math.ceil((y1 - y0) / dx) + 3; x0 -= dx; y0 -= dx;
    const N = nx * ny, ins = new Uint8Array(N);
    for (let j = 0; j < ny; j++) {
      const y = y0 + j * dx, xs = [];
      for (let k = 0, m = ring.length - 1; k < ring.length; m = k++) { const a = ring[k], b = ring[m]; if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) { const i0 = Math.max(0, Math.ceil((xs[k] - x0) / dx)), i1 = Math.min(nx - 1, Math.floor((xs[k + 1] - x0) / dx)); for (let i = i0; i <= i1; i++) ins[j * nx + i] = 1; }
    }
    const kx = dx * 111.2 * Math.cos(((y0 + y1) / 2) * Math.PI / 180), ky = dx * 111.2;
    const s = { iso, x0, y0, dx, nx, ny, N, ins, kx, ky, kd: Math.hypot(kx, ky), total: ins.reduce((a, b) => a + b, 0) };
    ST.set(iso, s); return s;
  }
  /* хранение: 'x' вне страны, 'a' правительство, 'b','c',… стороны */
  function encode(s, g) { let out = '', cur = g[0], n = 0; const ch = v => v < 0 ? 'x' : String.fromCharCode(97 + v); for (let k = 0; k < g.length; k++) { if (g[k] === cur) n++; else { out += ch(cur) + n; cur = g[k]; n = 1; } } return { nx: s.nx, ny: s.ny, dx: s.dx, rle: out + ch(cur) + n }; }
  function decode(s, c) {
    if (!c || c.nx !== s.nx || c.ny !== s.ny || c.dx !== s.dx) return null;
    const g = new Int8Array(s.N), re = /([a-z])(\d+)/g; let k = 0, m;
    while ((m = re.exec(c.rle))) { const v = m[1] === 'x' ? -1 : m[1].charCodeAt(0) - 97; g.fill(v, k, Math.min(s.N, k + +m[2])); k += +m[2]; }
    if (k !== s.N) return null;
    for (let q = 0; q < s.N; q++) { if (!s.ins[q]) g[q] = -1; else if (g[q] < 0) g[q] = 0; }
    return g;
  }
  function paint(s, g, poly, idx) {
    if (!poly || poly.length < 3) return;
    for (let j = 0; j < s.ny; j++) for (let ii = 0; ii < s.nx; ii++) { const k = j * s.nx + ii; if (s.ins[k] && inRing([s.x0 + ii * s.dx, s.y0 + j * s.dx], poly)) g[k] = idx; }
  }
  const nbr4 = (s, k) => { const i = k % s.nx, o = []; if (i > 0) o.push(k - 1); if (i < s.nx - 1) o.push(k + 1); if (k >= s.nx) o.push(k - s.nx); if (k + s.nx < s.N) o.push(k + s.nx); return o; };
  function components(s, g, side) {
    const seen = new Uint8Array(s.N), out = [];
    for (let k0 = 0; k0 < s.N; k0++) {
      if (seen[k0] || g[k0] !== side) continue;
      const cells = [k0]; seen[k0] = 1;
      for (let h = 0; h < cells.length; h++) nbr4(s, cells[h]).forEach(q => { if (!seen[q] && g[q] === side) { seen[q] = 1; cells.push(q); } });
      out.push(cells);
    }
    return out.sort((a, b) => b.length - a.length);
  }
  /* «клещи»: доля чужих клеток вокруг — выступы и карманы видны издалека */
  function pinch(s, g, k, side, r) {
    const i0 = k % s.nx, j0 = Math.floor(k / s.nx); let a = 0, t = 0;
    for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i++) { if (i < 0 || j < 0 || i >= s.nx || j >= s.ny) continue; const q = j * s.nx + i; if (g[q] < 0) continue; t++; if (g[q] === side) a++; }
    return t ? a / t : 0;
  }
  function op(s, g, side, tgt, budgetKm, aim, ax) {
    const front = [];
    for (let k = 0; k < s.N; k++) if (g[k] === tgt && nbr4(s, k).some(q => g[q] === side)) front.push(k);
    if (!front.length) return 0;
    const pick = []; for (let t = 0; t < 40; t++) pick.push(front[Math.floor(Math.random() * front.length)]);
    /* цель (столица): удар идёт с участка, ближайшего к ней */
    const near = k => { if (aim == null) return 1; const dx = (k % s.nx) - (aim % s.nx), dy = Math.floor(k / s.nx) - Math.floor(aim / s.nx); return 1 / (1 + Math.hypot(dx, dy) / 6); };
    /* направление главного удара: стороны давят там, куда уже идут, а не в случайной точке */
    const dirW = k => { if (!ax) return 1; const dx = (k % s.nx) - ax.cx, dy = Math.floor(k / s.nx) - ax.cy, L = Math.hypot(dx, dy) || 1; return Math.pow(1.15 + (dx * Math.cos(ax.a) + dy * Math.sin(ax.a)) / L, 3); };
    const ws = pick.map(k => Math.pow(0.2 + pinch(s, g, k, side, 4), 3) * Math.pow(near(k), 2) * dirW(k)), tot = ws.reduce((a, b) => a + b, 0);
    let r = Math.random() * tot, seed = pick[0]; for (let t = 0; t < pick.length; t++) { r -= ws[t]; if (r <= 0) { seed = pick[t]; break; } }
    const salt = Math.random() * 1000, jit = k => 0.7 + 0.7 * ((Math.sin(k * 12.9898 + salt) * 43758.5453 % 1 + 1) % 1);
    const dist = new Map([[seed, 0]]), h = [[0, seed]], taken = [];
    while (h.length) {
      h.sort((a, b) => b[0] - a[0]); const [d, k] = h.pop(); if (d > dist.get(k)) continue;
      taken.push(k); if (taken.length > 4000) break;
      const i = k % s.nx, j = Math.floor(k / s.nx);
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        if (!a && !b) continue; const ii = i + a, jj = j + b; if (ii < 0 || jj < 0 || ii >= s.nx || jj >= s.ny) continue;
        const q = jj * s.nx + ii; if (g[q] !== tgt) continue;
        /* клетки, уже окружённые наступающим, берутся легче: так срезаются выступы */
        const c = (a && b ? s.kd : a ? s.kx : s.ky) * jit(q) * (1.25 - 0.9 * pinch(s, g, q, side, 2));
        const nd = d + c; if (nd > budgetKm) continue;
        if (!dist.has(q) || nd < dist.get(q)) { dist.set(q, nd); h.push([nd, q]); }
      }
    }
    taken.forEach(k => { g[k] = side; });
    return taken.length;
  }
  function clean(s, g, nSides) {
    const src = g.slice();
    for (let k = 0; k < s.N; k++) {
      if (src[k] < 0) continue; const i = k % s.nx; if (i === 0 || i === s.nx - 1 || k < s.nx || k >= s.N - s.nx) continue;
      const cnt = {}; let tot = 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { if (!a && !b) continue; const v = src[k + b * s.nx + a]; if (v < 0) continue; tot++; cnt[v] = (cnt[v] || 0) + 1; }
      const best = Object.keys(cnt).sort((x, y) => cnt[y] - cnt[x])[0];
      if (best != null && +best !== src[k] && cnt[best] >= 6) g[k] = +best;
    }
    nSides.forEach(sd => components(s, g, sd).slice(1).forEach(c => { if (c.length < 6) c.forEach(k => { g[k] = 0; }); }));
  }
  function ringOf(s, g, side) {
    const v = new Float32Array(s.N); for (let k = 0; k < s.N; k++) v[k] = g[k] === side ? -1 : 1;
    /* клетки за госграницей рядом со стороной считаются её: контур выходит за границу, а рисунок обрезается по стране — без щелей у границы */
    for (let r = 0; r < 2; r++) { const src = v.slice(); for (let k = 0; k < s.N; k++) { if (g[k] >= 0 || src[k] < 0) continue; const i = k % s.nx; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const ii = i + a, q = k + b * s.nx + a; if (ii < 0 || ii >= s.nx || q < 0 || q >= s.N) continue; if (src[q] < 0 && (g[q] === side || g[q] < 0)) { v[k] = -1; a = b = 2; } } } }
    const rings = FrontModel.contours({ nx: s.nx, ny: s.ny, x0: s.x0, y0: s.y0, dx: s.dx, v }, 0, { iter: 2, minKm2: 40, cut: FrontModel.netRiverCut() });
    if (!rings.length) return null;
    const best = rings.sort((a, b) => area(b) - area(a))[0];
    const K = best.map(FrontModel.toKm), P = FrontModel.simplify(K, Math.max(2, s.kx * 0.6));
    return (P.length >= 4 ? P : K).map(q => { const ll = FrontModel.toLL(q); return [Math.round(ll[0] * 1000) / 1000, Math.round(ll[1] * 1000) / 1000]; });
  }

  /* один шаг войны. sides: [{ f, d }] — стороны против правительства (d — состояние из sit_dyn).
     Возвращает события: { type: 'end', side, winner: 'gov'|'side', reason } */
  function step(R, ring, sides, years, ai, store) {
    const s = statics(R.iso, ring), key = R.id;
    let g = decode(s, store[key]);
    if (!g) { g = new Int8Array(s.N); for (let k = 0; k < s.N; k++) g[k] = s.ins[k] ? 0 : -1; sides.forEach(x => { x.d.gridded = false; }); }
    /* сторона, которая только что вступила в «живую» фазу, наносится на сетку по последнему известному району */
    sides.forEach(x => { if (!x.d.gridded && !x.d.ended) paint(s, g, x.d.poly, x.idx); });
    const before = encode(s, g).rle, ev = [];
    /* столица: тот, кто её взял, выиграл войну */
    let cap = null;
    if (typeof AFRICA_CITIES !== 'undefined') { const cc = AFRICA_CITIES.find(c => c[3] === R.iso && c[4] === 1); if (cc) { const i = Math.round((cc[1] - s.x0) / s.dx), j = Math.round((cc[2] - s.y0) / s.dx); const k = j * s.nx + i; if (i >= 0 && j >= 0 && i < s.nx && j < s.ny && s.ins[k]) cap = k; } }
    /* время копится: короткий ход (час, день) не прогоняет целый месяц войны; месяц боёв считается, когда он реально прошёл */
    const accK = key + '#acc'; store[accK] = (+store[accK] || 0) + years * 12;
    const months = Math.min(600, Math.floor(store[accK] + 1e-9)); store[accK] -= months;
    for (let m = 0; m < months; m++) {
      const live = sides.filter(x => !x.d.ended && !x.d.frozen);
      if (!live.length) break;
      live.forEach(x => {
        const idx = x.idx, cnt = g.reduce((a, v) => a + (v === idx ? 1 : 0), 0), sh = cnt / s.total;
        if (!cnt) { x.d.ended = true; ev.push({ type: 'end', side: x, winner: 'gov', reason: 'territory' }); return; }
        if (x.d.bias == null) x.d.bias = rnd(-0.008, 0.012);
        /* инициатива меняется медленно: удачи и земля копятся, резких разворотов за месяц не бывает */
        if (!ai) x.d.mom = clampv(x.d.mom * 0.985 + rnd(-0.025, 0.025) + x.d.bias * 0.5 + (sh - 0.25) * 0.012, -1, 1);
        /* направления ударов обеих сторон дрейфуют понемногу */
        if (x.d.axS == null) { x.d.axS = rnd(0, 6.283); x.d.axG = rnd(0, 6.283); }
        x.d.axS += rnd(-0.12, 0.12); x.d.axG += rnd(-0.12, 0.12);
        let cx = 0, cy = 0, cn = 0; for (let k = 0; k < s.N; k += 3) if (g[k] === idx) { cx += k % s.nx; cy += Math.floor(k / s.nx); cn++; }
        const axS = cn ? { cx: cx / cn, cy: cy / cn, a: x.d.axS } : null, axG = cn ? { cx: cx / cn, cy: cy / cn, a: x.d.axG } : null;
        /* темп войны волнами: месяцы рывков сменяются затишьем (распутица, перегруппировка, нехватка горючего) */
        x.d.tempo = clampv((x.d.tempo || 1) * Math.exp(rnd(-0.4, 0.4)) * 0.85 + 0.15, 0.25, 2.6);
        const n = chance(0.5) ? 2 : 1;
        const G = { nx: s.nx, ny: s.ny, N: s.N, g, ok: k => g[k] >= 0, kx: s.kx, ky: s.ky, kd: s.kd };
        for (let t = 0; t < n; t++) {
          /* инициатива решает, кто бьёт; маленькая сторона слабеет (меньше людей и снабжения) */
          const pGov = clampv(0.5 - 0.38 * x.d.mom + (sh < 0.08 ? 0.12 : 0), 0.08, 0.92);
          const govAtt = chance(pGov);
          const succ = chance(govAtt ? clampv(0.5 - 0.3 * x.d.mom, 0.1, 0.9) : clampv(0.5 + 0.3 * x.d.mom, 0.1, 0.9));
          if (!succ) { if (govAtt) x.d.planG = null; else x.d.planS = null; continue; }
          const km = rnd(15, 45) * (s.dx / 0.08) * x.d.tempo;
          /* замысел: котёл, добивание окружённых, удар к столице или развитие прежнего направления */
          const side = govAtt ? 0 : idx, tgt = govAtt ? idx : 0, prevKey = govAtt ? 'planG' : 'planS';
          const pl = typeof Ops !== 'undefined' ? Ops.plan(G, side, tgt, { depth: km / ((s.kx + s.ky) / 2), anchorT: govAtt ? null : cap, aims: !govAtt && cap != null ? [[cap, 1]] : [], prev: x.d[prevKey] }) : null;
          let got = 0;
          if (pl) {
            const before0 = govAtt ? null : g.reduce((a, v) => a + (v === 0 ? 1 : 0), 0);
            got = Ops.thrust(G, side, tgt, pl, km * (pl.kind === 'pocket' ? 1.6 : pl.kind === 'aim' && x.d.mom > 0.2 ? 1.3 : 1)).length;
            x.d[prevKey] = got ? { i: pl.seed % s.nx, j: Math.floor(pl.seed / s.nx), ok: true, kind: pl.kind } : null;
            /* удачный котёл ломает противнику фронт — инициатива переходит к наступающему */
            if (got && pl.kind === 'cut' && !ai) x.d.mom = clampv(x.d.mom + (govAtt ? -0.07 : 0.07), -1, 1);
          } else got = govAtt ? op(s, g, 0, idx, km, null, axG) : op(s, g, idx, 0, km, null, axS);
          /* удача прибавляет инициативы — войны идут волнами */
          if (got && !ai) x.d.mom = clampv(x.d.mom + (govAtt ? -0.02 : 0.02), -1, 1);
        }
        /* окружённые без снабжения слабеют: чем меньше котёл, тем скорее он сдаётся; у повстанцев у границы — тропы через границу */
        if (typeof Ops !== 'undefined') {
          const edgeOf = c => c.some(k => nbr4(s, k).some(q => g[q] < 0));
          const pk = (v, anc, sup) => Ops.pockets(G, v, anc, sup).forEach(c => {
            const small = 1 - Math.min(1, c.length / (0.05 * s.total)), pS = (0.1 + 0.45 * small) * (v === idx && edgeOf(c) ? 0.35 : 1);
            if (chance(pS)) { const to = v === 0 ? idx : 0; c.forEach(k => { g[k] = to; }); if (!ai) x.d.mom = clampv(x.d.mom + (v === 0 ? 0.04 : -0.04), -1, 1); }
          });
          pk(idx, null, null); pk(0, cap != null && g[cap] === 0 ? cap : null, null);
        }
        /* зажатые в нескольких городах: армия собирает силы и штурмует, а не ждёт годами */
        { const c1 = g.reduce((a, v) => a + (v === idx ? 1 : 0), 0) / s.total;
          if (c1 < 0.07 && x.d.mom < 0.2 && chance(0.3)) { const comps = components(s, g, idx); if (comps.length) { const tgtC = comps[comps.length - 1]; const k0 = tgtC[Math.floor(Math.random() * tgtC.length)]; if (chance(0.55 - 0.4 * x.d.mom)) { tgtC.forEach(k => { if (Math.hypot((k % s.nx) - (k0 % s.nx), Math.floor(k / s.nx) - Math.floor(k0 / s.nx)) < 9) g[k] = 0; }); if (!ai) x.d.mom = clampv(x.d.mom - 0.05, -1, 1); } } } }
        /* потеря столицы — тяжёлый удар (бегут чиновники, падает дух армии), но не конец: власть может держаться из другого города и вернуть её */
        if (cap != null) {
          const held = g[cap] === idx;
          if (held && !x.d.capT) { x.d.capT = 1; if (!ai) x.d.mom = clampv(x.d.mom + rnd(0.25, 0.5), -1, 1); ev.push({ type: 'capital', side: x, lost: true }); }
          else if (!held && x.d.capT) { x.d.capT = 0; if (!ai) x.d.mom = clampv(x.d.mom - rnd(0.2, 0.4), -1, 1); ev.push({ type: 'capital', side: x, lost: false }); }
        }
        /* отрезанные очаги стороны сдаются */
        const cnt2 = g.reduce((a, v) => a + (v === idx ? 1 : 0), 0), sh2 = cnt2 / s.total;
        /* капитуляция: почти ничего не осталось — сопротивление прекращается */
        /* сдаются не потому, что их район мал по сравнению со всей страной (повстанцы могут держать свой край годами),
           а когда потеряли большую часть того, что держали, и инициатива давно не у них */
        x.d.peak = Math.max(x.d.peak || 0, sh2); x.d.lmon = (x.d.lmon || 0) + 1;
        const lostMost = sh2 < x.d.peak * 0.3, beaten = x.d.mom < -0.25;
        if (sh2 < 0.002 || (x.d.lmon > 2 && lostMost && beaten && chance(0.2)) || (x.d.lmon > 2 && sh2 < x.d.peak * 0.12 && chance(0.35))) {
          for (let k = 0; k < s.N; k++) if (g[k] === idx) g[k] = 0;
          x.d.ended = true; ev.push({ type: 'end', side: x, winner: 'gov', reason: 'capitulation' });
        } else if ((x.f.kind === 'secession' || x.f.sec) && !ai && sh2 >= (x.d.claim = x.d.claim || clampv(sh * 1.8, 0.12, 0.45)) && !x.d.claimDone) {
          /* отделившиеся взяли свой край: чаще останавливаются и требуют признания, иногда идут дальше */
          if (chance(0.7)) { x.d.claimDone = 1; x.d.frozen = true; ev.push({ type: 'end', side: x, winner: 'side', reason: 'claim' }); }
          else x.d.claim = Math.min(0.9, x.d.claim * 1.5);
        } else if (x.f.kind === 'foreign' && sh2 > 0.3 && chance(0.05)) {
          /* оккупант удержал свой район: перемирие по линии фронта */
          x.d.frozen = true; ev.push({ type: 'end', side: x, winner: 'side', reason: 'hold' });
        } else if (x.f.kind !== 'foreign' && sh2 > (ai ? 0.9 : 0.72)) {
          x.d.ended = true; ev.push({ type: 'end', side: x, winner: 'side', reason: 'victory' });
        }
      });
    }
    /* центр стороны держится вместе с ближней округой (~12 км): фронт может подойти к городу, но не проходит по самой его окраине */
    sides.forEach(x => {
      if (x.d.ended) return;
      (R.points || []).forEach(q => {
        if (q[3] !== x.f.kind) return;
        const i0 = Math.round((q[1] - s.x0) / s.dx), j0 = Math.round((q[2] - s.y0) / s.dx), k0 = j0 * s.nx + i0;
        if (i0 < 0 || j0 < 0 || i0 >= s.nx || j0 >= s.ny || g[k0] !== x.idx) return;
        const r = Math.max(1, Math.round(12 / ((s.kx + s.ky) / 2)));
        for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i++) { if (i < 0 || j < 0 || i >= s.nx || j >= s.ny || Math.hypot(i - i0, j - j0) > r) continue; const k = j * s.nx + i; if (g[k] >= 0) g[k] = x.idx; }
      });
    });
    clean(s, g, sides.map(x => x.idx));
    /* без ИИ столица не меняет хозяев сама собой при уборке */
    const enc = encode(s, g);
    if (enc.rle !== before || sides.some(x => !x.d.gridded)) {
      sides.forEach(x => { if (x.d.ended) return; const r = ringOf(s, g, x.idx); if (r) { x.d.poly = r; x.d.gridded = true; } else { x.d.ended = true; ev.push({ type: 'end', side: x, winner: 'gov', reason: 'territory' }); } });
    }
    store[key] = enc;
    return ev;
  }
  function share(R, ring, store, idx) { const s = statics(R.iso, ring), g = decode(s, store[R.id]); if (!g) return null; let c = 0; for (let k = 0; k < s.N; k++) if (g[k] === idx) c++; return c / s.total; }
  return { step, share };
})();

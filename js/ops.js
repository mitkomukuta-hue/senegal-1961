'use strict';
/* ============================================================
   ops.js — замысел операции для всех войн на сетке (Сенегал, гражданские
   войны в других странах, войны между государствами).
   Сторона не «растекается» в случайную сторону: перед ударом штаб
   оценивает участки фронта — где можно отрезать часть сил противника
   (котёл), где у него выступ, где окружённая группировка, куда ведёт
   дорога к цели — и выбирает направление главного удара. Удачное
   направление развивают, пока оно даёт результат.
   G: { nx, ny, N, g, ok(k) } — сетка; side/tgt — коды своих и противника.
   ============================================================ */
const Ops = (() => {
  const rnd = (a, b) => a + Math.random() * (b - a);
  const n4 = (G, k) => { const i = k % G.nx, o = []; if (i > 0) o.push(k - 1); if (i < G.nx - 1) o.push(k + 1); if (k >= G.nx) o.push(k - G.nx); if (k + G.nx < G.N) o.push(k + G.nx); return o; };
  const isT = (G, k, v) => G.ok(k) && G.g[k] === v;

  /* связные районы стороны */
  function comps(G, v) {
    const seen = new Uint8Array(G.N), out = [];
    for (let k0 = 0; k0 < G.N; k0++) {
      if (seen[k0] || !isT(G, k0, v)) continue;
      const cells = [k0]; seen[k0] = 1;
      for (let h = 0; h < cells.length; h++) for (const q of n4(G, cells[h])) if (!seen[q] && isT(G, q, v)) { seen[q] = 1; cells.push(q); }
      out.push(cells);
    }
    return out.sort((a, b) => b.length - a.length);
  }
  /* основной район стороны: тот, где её опора (столица, связь с границей), иначе самый большой */
  function mainOf(cs, anchor) {
    if (anchor != null) { const m = cs.find(c => c.includes ? c.indexOf(anchor) >= 0 : false); if (m) return m; }
    return cs[0] || null;
  }
  /* куда смотрит участок: от своих к противнику */
  function faceDir(G, k, side, tgt) {
    const i0 = k % G.nx, j0 = Math.floor(k / G.nx); let ax = 0, ay = 0;
    for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) {
      const i = i0 + a, j = j0 + b; if (i < 0 || j < 0 || i >= G.nx || j >= G.ny) continue;
      const q = j * G.nx + i; if (!G.ok(q)) continue;
      const v = G.g[q] === tgt ? 1 : G.g[q] === side ? -1 : 0; ax += a * v; ay += b * v;
    }
    const L = Math.hypot(ax, ay) || 1; return [ax / L, ay / L];
  }
  /* пробный удар: полоса вглубь от участка на depth клеток */
  function probe(G, seed, dir, depth, tgt, width) {
    const i0 = seed % G.nx, j0 = Math.floor(seed / G.nx), T = new Set(), px = -dir[1], py = dir[0];
    for (let t = 0; t <= depth; t++) for (let w = -width; w <= width; w++) {
      const i = Math.round(i0 + dir[0] * t + px * w), j = Math.round(j0 + dir[1] * t + py * w);
      if (i < 0 || j < 0 || i >= G.nx || j >= G.ny) continue;
      const q = j * G.nx + i; if (isT(G, q, tgt)) T.add(q);
    }
    return T;
  }
  /* сколько земли противника окажется отрезано от его опоры, если взять T */
  function cutOff(G, main, anchor, T, tgt) {
    let start = anchor != null && !T.has(anchor) && isT(G, anchor, tgt) ? anchor : -1;
    if (start < 0) for (let t = 0; t < main.length; t += Math.max(1, main.length >> 6)) if (!T.has(main[t])) { start = main[t]; break; }
    if (start < 0) return 0;
    const seen = new Uint8Array(G.N), st = [start]; seen[start] = 1; let n = 1;
    while (st.length) { const k = st.pop(); for (const q of n4(G, k)) if (!seen[q] && !T.has(q) && isT(G, q, tgt)) { seen[q] = 1; n++; st.push(q); } }
    let inT = 0; main.forEach(k => { if (T.has(k)) inT++; });
    return Math.max(0, main.length - inT - n);
  }
  /* доля своих вокруг клетки — выступы противника */
  function pinch(G, k, side, r) {
    const i0 = k % G.nx, j0 = Math.floor(k / G.nx); let a = 0, t = 0;
    for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i++) { if (i < 0 || j < 0 || i >= G.nx || j >= G.ny) continue; const q = j * G.nx + i; if (!G.ok(q)) continue; t++; if (G.g[q] === side) a++; }
    return t ? a / t : 0;
  }

  /* замысел: { seed, dir, kind: 'cut'|'pocket'|'aim'|'push', cut } или null
     opt: { depth — глубина удара в клетках, anchorT — опора противника, aims — [клетка, вес], prev — прошлый замысел, cs — районы противника (если уже посчитаны) } */
  function plan(G, side, tgt, opt) {
    opt = opt || {};
    const cs = opt.cs || comps(G, tgt); if (!cs.length) return null;
    const main = mainOf(cs, opt.anchorT);
    const depth = Math.max(3, Math.round(opt.depth || 8)), cand = [];
    /* окружённые группировки противника: добить, пока слабы */
    cs.forEach(c => {
      if (c === main) return;
      const edge = c.filter(k => n4(G, k).some(q => isT(G, q, side))); if (!edge.length) return;
      let cx = 0, cy = 0; c.forEach(k => { cx += k % G.nx; cy += Math.floor(k / G.nx); }); cx /= c.length; cy /= c.length;
      const seed = edge[Math.floor(Math.random() * edge.length)], d = [cx - seed % G.nx, cy - Math.floor(seed / G.nx)], L = Math.hypot(d[0], d[1]) || 1;
      cand.push({ seed, dir: [d[0] / L, d[1] / L], kind: 'pocket', cut: 0, score: 6 + c.length * 1.4 * (opt.pocketW || 1) });
    });
    /* участки основного фронта */
    const front = main.filter(k => n4(G, k).some(q => isT(G, q, side)));
    if (front.length) {
      const nS = Math.min(22, front.length), off = Math.floor(Math.random() * front.length);
      for (let t = 0; t < nS; t++) {
        const seed = front[(off + Math.floor(t * front.length / nS)) % front.length];
        let dir = faceDir(G, seed, side, tgt);
        /* цель (столица, узел): если она недалеко от этого направления — удар идёт к ней */
        let aimB = 0;
        (opt.aims || []).forEach(([a, w]) => {
          const dx = a % G.nx - seed % G.nx, dy = Math.floor(a / G.nx) - Math.floor(seed / G.nx), L = Math.hypot(dx, dy) || 1;
          const cos = (dx * dir[0] + dy * dir[1]) / L;
          if (cos > 0.2) { const v = w * cos / (1 + L / 12); if (v > aimB) { aimB = v; if (cos > 0.5) dir = [(dir[0] + dx / L) / 2, (dir[1] + dy / L) / 2]; } }
        });
        const T = probe(G, seed, dir, depth, tgt, 1);
        const cut = T.size ? cutOff(G, main, opt.anchorT, T, tgt) : 0;
        const pin = pinch(G, seed, side, 3);
        let score = 1 + T.size * 0.15 + cut * 1.2 + Math.pow(pin, 2) * 12 + aimB * 20;
        /* удачное направление развивают, а не бросают */
        if (opt.prev && opt.prev.ok) { const d = Math.hypot(seed % G.nx - opt.prev.i, Math.floor(seed / G.nx) - opt.prev.j); if (d < depth * 1.2) score *= 1.8; }
        cand.push({ seed, dir, kind: cut > 8 ? 'cut' : aimB > 0.3 ? 'aim' : 'push', cut, score: score * rnd(0.75, 1.25) });
      }
    }
    if (!cand.length) return null;
    cand.sort((a, b) => b.score - a.score);
    /* штаб не всегда угадывает лучший вариант */
    const top = cand.slice(0, 3), tot = top.reduce((a, c) => a + c.score * c.score, 0);
    let r = Math.random() * tot; for (const c of top) { r -= c.score * c.score; if (r <= 0) return c; }
    return top[0];
  }
  /* наступление по замыслу: расходится от участка вдоль направления (язык), дальность в км */
  function thrust(G, side, tgt, p, budgetKm, cost) {
    const si = p.seed % G.nx, sj = Math.floor(p.seed / G.nx), dir = p.dir;
    const salt = Math.random() * 1000, jit = k => 0.75 + 0.5 * ((Math.sin(k * 12.9898 + salt) * 43758.5453 % 1 + 1) % 1);
    const dist = new Map([[p.seed, 0]]), h = [[0, p.seed]], taken = [];
    const elong = p.kind === 'pocket' ? 0.2 : p.kind === 'cut' ? 1.6 : 1.1;
    while (h.length) {
      let bi = 0; for (let t = 1; t < h.length; t++) if (h[t][0] < h[bi][0]) bi = t;
      const [d, k] = h[bi]; h[bi] = h[h.length - 1]; h.pop();
      if (d > dist.get(k)) continue;
      taken.push(k); if (taken.length > 5000) break;
      const i = k % G.nx, j = Math.floor(k / G.nx);
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        if (!a && !b) continue; const ii = i + a, jj = j + b; if (ii < 0 || jj < 0 || ii >= G.nx || jj >= G.ny) continue;
        const q = jj * G.nx + ii; if (!isT(G, q, tgt)) continue;
        const rx = ii - si, ry = jj - sj, rl = Math.hypot(rx, ry), cos = rl > 1.5 ? (rx * dir[0] + ry * dir[1]) / rl : 1;
        /* клетки, уже обжатые наступающим, берутся легче — так закрываются клещи */
        const c = (a && b ? G.kd : a ? G.kx : G.ky) * jit(q) * (1 + elong * (1 - cos)) * (1.2 - 0.7 * pinch(G, q, side, 1)) * (cost ? cost(q, k) : 1);
        const nd = d + c; if (nd > budgetKm) continue;
        if (!dist.has(q) || nd < dist.get(q)) { dist.set(q, nd); h.push([nd, q]); }
      }
    }
    taken.forEach(k => { G.g[k] = side; });
    return taken;
  }
  /* окружённые районы стороны (кроме основного): без снабжения они слабеют и сдаются.
     supplied(cells) — есть ли у района связь со снабжением (граница с союзником, море и т.п.) */
  function pockets(G, v, anchor, supplied) {
    const cs = comps(G, v); const main = mainOf(cs, anchor);
    return cs.filter(c => c !== main && !(supplied && supplied(c)));
  }
  /* ---------- уборка карты: общая для всех войн вне Сенегала ----------
     После неё на сетке нет того, чего не бывает: узких полосок между фронтом и госграницей и мелких кусков,
     оторванных от своей земли. G.ok(k) — земля театра, G.g — чья она; o: { small(v) — сколько клеток уже не «мелочь»,
     anchor(v) — опора стороны (столица), hold(k) — клетку нельзя отдать, to(k) — кому вернуть кусок без соседей } */
  /* клетки не дальше r шагов от чужой земли: узкие полоски бывают только там, остальное можно не смотреть */
  function nearFront(nx, N, src, ok, r) {
    const m = new Uint8Array(N); let w = []; for (let k = 0; k < N; k++) { if (!ok(k)) continue; const i = k % nx, v = src[k]; if (i < nx - 1 && ok(k + 1) && src[k + 1] !== v) { m[k] = m[k + 1] = 1; w.push(k, k + 1); } if (k + nx < N && ok(k + nx) && src[k + nx] !== v) { m[k] = m[k + nx] = 1; w.push(k, k + nx); } if (i < nx - 1 && k + nx + 1 < N && ok(k + nx + 1) && src[k + nx + 1] !== v) { m[k] = m[k + nx + 1] = 1; w.push(k, k + nx + 1); } if (i && k + nx - 1 < N && ok(k + nx - 1) && src[k + nx - 1] !== v) { m[k] = m[k + nx - 1] = 1; w.push(k, k + nx - 1); } }
    for (let s = 1; s < r; s++) { const q = []; for (const k of w) { const i = k % nx; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const t = k + b * nx + a; if (i + a < 0 || i + a >= nx || t < 0 || t >= N || m[t] || !ok(t)) continue; m[t] = 1; q.push(t); } } w = q; } return m;
  }
  function tidy(G, o) {
    const { nx, ny, N, g } = G, W = 3, AX = [[1, 0], [0, 1], [1, 1], [1, -1]], hold = o.hold || (() => false);
    for (let round = 0; round < 12; round++) {
      let ch = 0;
      for (let pass = 0; pass < 4; pass++) {
        const src = g.slice(), mask = nearFront(nx, N, src, G.ok, W + 1); let was = 0;
        const go = (i, j, sx, sy, v) => { let n = 0; for (;;) { i += sx; j += sy; if (i < 0 || j < 0 || i >= nx || j >= ny) return [n, null]; const q = j * nx + i; if (!G.ok(q)) return [n, null]; if (src[q] !== v) return [n, src[q]]; if (++n > W) return [n, v]; } };
        for (let k = 0; k < N; k++) {
          if (!mask[k] || !G.ok(k) || hold(k)) continue; const v = src[k], i = k % nx, j = (k - i) / nx;
          for (const [ax, ay] of AX) {
            const a = go(i, j, ax, ay, v), b = go(i, j, -ax, -ay, v); if (a[0] + b[0] + 1 > W) continue;
            const t = a[1] === null && b[1] !== null && b[1] !== v ? b[1] : b[1] === null && a[1] !== null && a[1] !== v ? a[1] : null;
            if (t !== null) { g[k] = t; was++; break; }
          }
        }
        ch += was; if (!was) break;
      }
      const sides = new Set(); for (let k = 0; k < N; k++) if (G.ok(k)) sides.add(g[k]);
      for (const v of sides) {
        const cs = comps(G, v), main = mainOf(cs, o.anchor ? o.anchor(v) : null);
        for (const c of cs) {
          if (c === main || c.length >= o.small(v) || c.some(hold)) continue;
          const near = {}; c.forEach(k => n4(G, k).forEach(q => { if (G.ok(q) && g[q] !== v) near[g[q]] = (near[g[q]] || 0) + 1; }));
          let to = Object.keys(near).sort((x, y) => near[y] - near[x])[0];
          if (to == null) { /* уголок у границы, который не касается страны боком: хозяин — ближайшая земля */ const me = new Set(c), i0 = c[0] % nx, j0 = (c[0] - i0) / nx; let bd = 1e9; for (let b = -6; b <= 6; b++) for (let a = -6; a <= 6; a++) { const i = i0 + a, j = j0 + b, q = j * nx + i; if (i < 0 || j < 0 || i >= nx || j >= ny || !G.ok(q) || me.has(q) || a * a + b * b >= bd) continue; bd = a * a + b * b; to = g[q]; } }
          if (to == null || +to === v) continue;
          c.forEach(k => { g[k] = +to; }); ch++;
        }
      }
      /* куски, которые держатся на перемычке в одну-две клетки: на карте она не видна, и кусок выглядит оторванным. Сердцевина такого
         куска мала — он уходит соседям вместе со всем, что ближе к нему, чем к основной земле */
      for (const v of sides) {
        const same = q => !G.ok(q) || g[q] === v, core = new Uint8Array(N);
        for (let k = 0; k < N; k++) { if (!G.ok(k) || g[k] !== v) continue; const i = k % nx; let c = 1; for (let b = -1; b <= 1 && c; b++) for (let a = -1; a <= 1; a++) { const q = k + b * nx + a; if (i + a < 0 || i + a >= nx || q < 0 || q >= N) continue; if (!same(q)) { c = 0; break; } } core[k] = c; }
        const cs = comps({ nx, ny, N, g: core, ok: k => core[k] > 0 }, 1); if (cs.length < 2) continue;
        const main = mainOf(cs, o.anchor ? o.anchor(v) : null), who = new Int32Array(N); let wave = [];
        cs.forEach((c, n) => c.forEach(k => { who[k] = n + 1; wave.push(k); }));
        while (wave.length) { const nw = []; for (const k of wave) for (const q of n4(G, k)) if (G.ok(q) && g[q] === v && !who[q]) { who[q] = who[k]; nw.push(q); } wave = nw; }
        const all = cs.map(() => []); for (let k = 0; k < N; k++) if (who[k]) all[who[k] - 1].push(k);
        cs.forEach((c, n) => {
          if (c === main || all[n].length >= o.small(v) || all[n].some(hold)) return;
          const near = {}; all[n].forEach(k => n4(G, k).forEach(q => { if (G.ok(q) && g[q] !== v) near[g[q]] = (near[g[q]] || 0) + 1; }));
          const to = Object.keys(near).sort((x, y) => near[y] - near[x])[0]; if (to == null) return; all[n].forEach(k => { g[k] = +to; }); ch++;
        });
      }
      if (!ch) break;
    }
  }
  /* контуры земли стороны: on(k) — клетка её, ok(k) — клетка театра. За край театра земля продолжается на PAD клеток, поэтому
     контур всегда заходит за госграницу, а рисунок обрезается по ней: щелей у границы не бывает. Первым идёт самый большой контур */
  function outline(s, on, ok, tolKm, minKm2) {
    const PAD = 6, nx = s.nx + PAD * 2, ny = s.ny + PAD * 2, v = new Float32Array(nx * ny), inside = new Uint8Array(nx * ny); let wave = [], any = 0;
    for (let j = 0; j < s.ny; j++) for (let i = 0; i < s.nx; i++) { const k = j * s.nx + i; if (!ok(k)) continue; const q = (j + PAD) * nx + i + PAD; v[q] = on(k) ? -1 : 1; inside[q] = 1; if (v[q] < 0) any++; wave.push(q); }
    if (!any) return [];
    for (let r = 0; r < PAD && wave.length; r++) { const nw = []; for (const q of wave) { const i = q % nx; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const p = q + b * nx + a; if (i + a < 0 || i + a >= nx || p < 0 || p >= v.length || v[p]) continue; v[p] = v[q]; nw.push(p); } } wave = nw; }
    for (let q = 0; q < v.length; q++) if (!v[q]) v[q] = 1;
    const A = r => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a / 2); };
    return FrontModel.contours({ nx, ny, x0: s.x0 - PAD * s.dx, y0: s.y0 - PAD * s.dx, dx: s.dx, v, inside }, 0, { iter: 2, minKm2, cut: FrontModel.netRiverCut() }).sort((a, b) => A(b) - A(a)).map(r => {
      const K = r.map(FrontModel.toKm), P = FrontModel.simplify(K, tolKm);
      return (P.length >= 4 ? P : K).map(q => { const ll = FrontModel.toLL(q); return [Math.round(ll[0] * 1000) / 1000, Math.round(ll[1] * 1000) / 1000]; });
    });
  }
  return { plan, thrust, pockets, comps, mainOf, tidy, outline, nearFront };
})();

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
  return { plan, thrust, pockets, comps, mainOf };
})();

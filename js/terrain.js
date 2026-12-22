/* ============================================================
   Местность: единые данные для карты (рельеф на крупном масштабе)
   и для «Штаба» (модификаторы движения, атаки и обороны).
   data/terrain.json: rules (правила) + grids (сетки кодов: биом b, рельеф r, высота e).
   У каждого региона и провинции поле terrain (data/geo.json, data/admin1.json).
   ============================================================ */
const TERRAIN = (() => {
  let D = null;
  let IDX = null;
  const set = d => { D = d && d.grid ? d : null; if (D) { IDX = {}; [...D.grid.alph].forEach((ch, i) => IDX[ch] = i); } };
  const ready = () => !!D;
  const rules = () => D ? D.rules : null;
  /* единая сетка 0,1° для всей карты (Африка, Европа, Ближний Восток): один символ — биом, рельеф и источник */
  function at(lon, lat) {
    if (!D) return null;
    const g = D.grid, i = Math.floor((lon - g.x0) / g.dx), j = Math.floor((g.y0 - lat) / g.dx);
    if (i < 0 || j < 0 || i >= g.cols || j >= g.rows) return null;
    const ch = g.c[j][i]; if (ch === '.') return null;
    const v = IDX[ch];
    return { land: true, b: g.bi[v >> 3], r: g.ri[(v >> 1) & 3], zonal: !!(v & 1) };
  }
  function mods(c, river) {
    if (!D || !c) return null;
    const B = D.rules.biome[c.b], R = D.rules.relief[c.r];
    let atk = B.atk + R.atk, def = B.def + R.def;
    if (river) { atk += D.rules.river.atk; def += D.rules.river.def; }
    return { biome: B.name, relief: R.name, move: Math.round(B.move * R.move * 100) / 100, atk: Math.round(atk * 100) / 100, def: Math.round(def * 100) / 100, cover: B.cover, note: B.note };
  }
  /* сводка местности по отрезку a→b: старт, путь (доли), цель, средняя проходимость */
  function along(a, b, n) {
    if (!D) return null;
    n = n || 16;
    const pts = []; for (let i = 0; i <= n; i++) { const u = i / n; pts.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); }
    const cs = pts.map(p => at(p[0], p[1]));
    const land = cs.filter(Boolean); if (!land.length) return null;
    const share = {}, rshare = {};
    land.forEach(c => { const B = D.rules.biome[c.b].name, R = D.rules.relief[c.r].name; share[B] = (share[B] || 0) + 1; rshare[R] = (rshare[R] || 0) + 1; });
    Object.keys(share).forEach(k => share[k] = Math.round(share[k] / land.length * 100) / 100);
    Object.keys(rshare).forEach(k => rshare[k] = Math.round(rshare[k] / land.length * 100) / 100);
    /* проходимость пути — гармоническое среднее: узкое место (пески, горы) тормозит весь марш */
    let inv = 0; land.forEach(c => { const m = mods(c); inv += 1 / Math.max(0.1, m.move); });
    const move = Math.round(land.length / inv * 100) / 100;
    return { start: mods(cs[0]), target: mods(cs[cs.length - 1]), path_biome: share, path_relief: rshare, move, zonal: land.some(c => c.zonal) };
  }
  return { set, ready, rules, at, mods, along };
})();

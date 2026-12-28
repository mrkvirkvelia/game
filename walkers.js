/* Пешеходы, велосипеды, самокаты. Люди держатся тротуаров и переходят только по зебрам:
   на зебре со светофором ждут, пока машинам загорится красный, на остальных машины их пропускают. */
const Walkers = (() => {
  const SIDE = 2.1, AVE = 13, near = Math.hypot; // metres from the kerb; distance of the avenue pavement from its axis
  let zebras = null, riders = [], nextRider = 6, segs = null;
  const road = e => W_.roads[e.r];
  const onAvenue = e => typeof Avenue !== 'undefined' && road(e).en === 'Ilia Chavchavadze Avenue' && Avenue.near((G.x[e.from] + G.x[e.to]) / 2, (G.y[e.from] + G.y[e.to]) / 2, 14);
  const len = e => near(G.x[e.to] - G.x[e.from], G.y[e.to] - G.y[e.from]) || 1;
  /** both ends of the pavement line beside an edge; side 1 = on the right hand of the walker */
  function line(e, side) {
    const ax = G.x[e.from], ay = G.y[e.from], bx = G.x[e.to], by = G.y[e.to], L = len(e), nx = -(by - ay) / L * side, ny = (bx - ax) / L * side;
    if (onAvenue(e)) {
      const s = Math.sign(ny) || 1, own = Math.sign((ay + by) / 2 - Avenue.center((ax + bx) / 2));
      if (own !== s && Math.abs((ay + by) / 2 - Avenue.center((ax + bx) / 2)) > 2) return null; // the inner side of a dual carriageway is the bus lane
      const p = Avenue.pos(ax, s * (AVE + Avenue.width(ax))), q = Avenue.pos(bx, s * (AVE + Avenue.width(bx))); return [p.x, p.y, q.x, q.y];
    }
    const r = road(e); let off = r.c >= 6 ? 1 : r.w / 2 + SIDE;
    for (let k = 0; ; k++) {
      let hit = false; for (const t of [.25, .5, .75]) if (collide(ax + (bx - ax) * t + nx * off, ay + (by - ay) * t + ny * off, .3, false)) hit = true;
      if (!hit) break; if (k) return null; off = r.c >= 6 ? .3 : r.w / 2 + .5;
    }
    return [ax + nx * off, ay + ny * off, bx + nx * off, by + ny * off];
  }
  /** is this point on the carriageway of some street? */
  function onRoad(x, y, slack = .2) { const n = nearestRoad(x, y, 14, 5); return !!n && n.d < n.r.w / 2 - slack; }
  const cache = new Map();
  function walk(e, side) {
    const k = e.from + ',' + e.to + ',' + side; if (cache.has(k)) return cache.get(k);
    let l = line(e, side);
    if (l) for (const t of len(e) > 24 ? [.3, .5, .7] : [.5]) if (onRoad(l[0] + (l[2] - l[0]) * t, l[1] + (l[3] - l[1]) * t)) { l = null; break; }
    cache.set(k, l); return l;
  }
  /** next pavement around the corner: the first street on the walker's own side, so no carriageway is crossed */
  function turn(e, side) {
    const foot = road(e).c >= 6, a0 = Math.atan2(G.y[e.from] - G.y[e.to], G.x[e.from] - G.x[e.to]); let best = null, bd = 9;
    for (const o of G.adj[e.to]) {
      if (o.to === e.from || (W_.roads[o.r].c >= 6) !== foot) continue;
      let d = (Math.atan2(G.y[o.to] - G.y[e.to], G.x[o.to] - G.x[e.to]) - a0) * -side; d = ((d % TAU) + TAU) % TAU;
      if (foot) d = Math.random() * 6; if (d < bd) { bd = d; best = o; }
    }
    return best && { from: e.to, to: best.to, r: best.r };
  }
  function corner(a, b, nx, ny) {
    const dx = a[2] - a[0], dy = a[3] - a[1], ex = b[2] - b[0], ey = b[3] - b[1], L = near(dx, dy) * near(ex, ey) || 1, cr = dx * ey - dy * ex;
    if (Math.abs(cr) / L < .2) return [(a[2] + b[0]) / 2, (a[3] + b[1]) / 2];
    const t = ((b[0] - a[0]) * ey - (b[1] - a[1]) * ex) / cr, x = a[0] + dx * t, y = a[1] + dy * t; return near(x - nx, y - ny) < 18 ? [x, y] : [a[2], a[3]];
  }
  /** all zebras; the ones over the avenue are one crossing from pavement to pavement */
  function init() {
    if (zebras) return zebras; if (typeof Vake === 'undefined' || !Vake.points.length) return [];
    zebras = []; const lights = Vake.points.filter(p => p.k === 'light'), ave = [];
    for (const p of Vake.points) if (p.k === 'cross') {
      if (typeof Avenue !== 'undefined' && p.street === 'Ilia Chavchavadze Avenue' && Avenue.near(p.rx, p.ry, 16)) { p.avenue = true; const z = ave.find(z => Math.abs(z.x - p.rx) < 14); if (z) z.x = (z.x * z.n + p.rx) / ++z.n; else ave.push({ x: p.rx, n: 1 }); continue; }
      const h = p.width / 2 + SIDE; zebras.push({ x: p.rx, y: p.ry, ax: p.rx - p.uy * h, ay: p.ry + p.ux * h, bx: p.rx + p.uy * h, by: p.ry - p.ux * h, half: p.width / 2 });
    }
    for (const { x } of ave) { const h = AVE + Avenue.width(x), a = Avenue.pos(x, h), b = Avenue.pos(x, -h), m = Avenue.pos(x); zebras.push({ x, y: m.y, ax: x, ay: a.y, bx: x, by: b.y, half: 10, avenue: true }); }
    if (typeof Avenue !== 'undefined') Avenue.zebras = ave.map(z => z.x);
    for (const z of zebras) {
      const ux = z.bx - z.ax, uy = z.by - z.ay, L = near(ux, uy); let bd = 26;
      for (const l of lights) { const d = near(l.rx - z.x, l.ry - z.y); if (d < bd && Math.abs(l.ux * ux + l.uy * uy) / L < .5) { bd = d; z.sig = l; } }
    }
    segs = new Map(); for (const z of zebras) for (const k of [[z.ax, z.ay], [z.bx, z.by]]) { const g = Math.floor(k[0] / 40) + ',' + Math.floor(k[1] / 40); if (!segs.has(g)) segs.set(g, []); segs.get(g).push(z); }
    return zebras;
  }
  /** a zebra whose end lies on this stretch of pavement */
  function zebraOn(x0, y0, x1, y1) {
    init(); if (!segs) return null; const L = near(x1 - x0, y1 - y0); if (L < 1) return null; const found = [];
    for (let i = Math.floor((Math.min(x0, x1) - 4) / 40); i <= Math.floor((Math.max(x0, x1) + 4) / 40); i++) for (let j = Math.floor((Math.min(y0, y1) - 4) / 40); j <= Math.floor((Math.max(y0, y1) + 4) / 40); j++)
      for (const z of segs.get(i + ',' + j) || []) for (const f of [0, 1]) {
        const x = f ? z.bx : z.ax, y = f ? z.by : z.ay, t = ((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / L / L; if (t < 0 || t > 1) continue;
        if (near(x0 + (x1 - x0) * t - x, y0 + (y1 - y0) * t - y) < 2.6) found.push({ z, x, y, tx: f ? z.ax : z.bx, ty: f ? z.ay : z.by });
      }
    return found.length ? found[Math.floor(Math.random() * found.length)] : null;
  }
  /** closest pavement to a point */
  function attach(x, y, R = 45) {
    let best = null, bd = R; const gx = Math.floor(x / GC), gy = Math.floor(y / GC);
    for (let i = gx - 1; i <= gx + 1; i++) for (let j = gy - 1; j <= gy + 1; j++) for (const v of GRID_R.get(gk(i, j)) || []) {
      const ri = Math.floor(v / 4096), r = W_.roads[ri], s = (v % 4096) * 2, p = r.p; if (r.c >= 6) continue;
      const a = nodeId(p[s], p[s + 1]), b = nodeId(p[s + 2], p[s + 3]); if (a === b) continue;
      for (const side of [-1, 1]) {
        const e = { from: a, to: b, r: ri }, l = walk(e, side); if (!l) continue; const dx = l[2] - l[0], dy = l[3] - l[1], q = dx * dx + dy * dy || 1, t = clamp(((x - l[0]) * dx + (y - l[1]) * dy) / q, 0, 1), px = l[0] + dx * t, py = l[1] + dy * t, d = near(px - x, py - y);
        if (d < bd) { bd = d; best = { e, side, x: px, y: py }; }
      }
    }
    if (best && Math.random() < .5) { best.e = { from: best.e.to, to: best.e.from, r: best.e.r }; best.side *= -1; }
    return best;
  }
  function join(p) { const a = attach(p.x, p.y); if (!a) return false; p.e = a.e; p.side = a.side; p.q = [{ x: a.x, y: a.y }]; return true; }
  /** the way along the current street: maybe over a zebra, then to the corner */
  function plan(p) {
    const e = p.e, l = walk(e, p.side); if (!l) { if (!join(p)) p.wait = 5; return; }
    const z = (p.rest || 0) <= 0 && Math.random() < .6 ? zebraOn(p.x, p.y, l[2], l[3]) : null;
    if (z && !(z.z === p.last)) { p.last = z.z; p.rest = 25; p.q.push({ x: z.x, y: z.y }, { x: z.tx, y: z.ty, z: z.z }); p.e = null; return; }
    if (Math.random() < .035 && !onRoad(p.x, p.y, -.3)) { p.wait = 4 + Math.random() * 7; } // looks at the phone, waits for somebody
    const n = turn(e, p.side), m = n && walk(n, p.side);
    if (m) { const c = corner(l, m, G.x[e.to], G.y[e.to]); p.q.push({ x: c[0], y: c[1] }); p.e = n; }
    else { const L = near(l[2] - l[0], l[3] - l[1]) || 1, k = Math.min(2, L / 3) / L; p.q.push({ x: l[2] - (l[2] - l[0]) * k, y: l[3] - (l[3] - l[1]) * k }); p.e = { from: e.to, to: e.from, r: e.r }; p.side *= -1; }
  }
  function put(p, e) {
    for (const side of Math.random() < .5 ? [1, -1] : [-1, 1]) { const l = walk(e, side); if (!l) continue; const t = Math.random(); p.x = l[0] + (l[2] - l[0]) * t; p.y = l[1] + (l[3] - l[1]) * t; p.e = e; p.side = side; p.q = []; p.a = Math.atan2(l[3] - l[1], l[2] - l[0]); return true; }
    return false;
  }
  /** people on the avenue itself: half of the crowd walks where the player is looking */
  function crowd(x, y) {
    if (typeof Avenue === 'undefined' || !Avenue.near(x, y, 70)) return false; const lite = globalThis.FP?.mobile, want = lite ? 15 : 34;
    let n = 0; for (const p of ent.peds) if (Math.abs(p.x - x) < 130 && Avenue.near(p.x, p.y, 24)) n++; if (n >= want) return false; if (ent.peds.length > (lite ? 30 : 70)) { const i = ent.peds.findIndex(p => p.commuter == null && !Avenue.near(p.x, p.y, 24) && near(p.x - x, p.y - y) > 60); if (i < 0) return false; ent.peds.splice(i, 1); }
    const s = Math.random() < .5 ? -1 : 1, first = crowd.key !== Math.floor(x / 200), u = x + (Math.random() - .5) * 230; if (first && n > want * .6) crowd.key = Math.floor(x / 200); if (!first && Math.abs(u - x) < 60 || u < Avenue.min + 4 || u > Avenue.max - 4) return false;
    const q = Avenue.pos(u, s * (AVE + Avenue.width(u))), a = attach(q.x, q.y, 6); if (!a) return false; const p = mkPed(a.x, a.y); p.e = a.e; p.side = a.side; p.q = []; ent.peds.push(p); return true;
  }
  function step(p, dt) {
    if (!p.q) { p.q = []; if (p.e && !walk(p.e, p.side)) p.e = null; if (!p.e && !join(p)) { p.wait = 3; } }
    if (p.rest > 0) p.rest -= dt; if (p.wait > 0) { p.wait -= dt; return; }
    if (!p.q.length) { if (p.e) plan(p); else if (!join(p)) { p.wait = 5; return; } }
    const g = p.q[0]; if (!g) return; let v = p.sp;
    if (g.z && !p.cross) { // at the kerb
      const s = g.z.sig, red = s ? Vake.phase(s) === 'red' : true, fresh = red && (!s || p.seen !== 'red'); p.seen = red ? 'red' : 'go'; p.a = Math.atan2(g.y - p.y, g.x - p.x); p.held = (p.held || 0) + dt;
      if (!fresh || !s && p.held < .7 || !s && carClose(g.z)) return; p.cross = g.z; p.held = 0;
    }
    if (p.cross) v = Math.max(1.55, v * 1.2);
    const dx = g.x - p.x, dy = g.y - p.y, d = near(dx, dy), m = Math.min(d, v * dt);
    if (d > .001) { p.a = Math.atan2(dy, dx); p.x += dx / d * m; p.y += dy / d * m; }
    if (d < .25) { p.q.shift(); if (g.z) { p.cross = null; p.seen = null; } }
  }
  /** a car that can no longer stop in front of the zebra */
  function carClose(z) { for (const c of ent.cars) { if (Math.abs(c.v || 0) < 2) continue; const x = z.x - c.x, y = z.y - c.y, d = x * Math.cos(c.a) + y * Math.sin(c.a); if (d > -2 && d < 4 + c.v * c.v / 9 && Math.abs(x * Math.sin(c.a) - y * Math.cos(c.a)) < z.half + 2) return true; } return false; }
  /** traffic gives way to everybody who is already on a zebra */
  function yieldTo(c, v) {
    const fx = Math.cos(c.a), fy = Math.sin(c.a);
    for (const p of ent.peds) { if (!p.cross) continue; const x = p.x - c.x, y = p.y - c.y; if (x * x + y * y > 1600) continue; const d = x * fx + y * fy, s = Math.abs(x * fy - y * fx); if (d > c.l / 2 && s < 4.2) v = Math.min(v, Math.max(0, (d - c.l / 2 - 3.2) * 1.2)); }
    return v;
  }

  /* ---------- the bicycle lane: a rare cyclist or somebody on a scooter ---------- */
  function ride(dt, x, y) {
    if (typeof Avenue === 'undefined') return; nextRider -= dt;
    if (nextRider < 0) {
      nextRider = 22 + Math.random() * 40;
      if (Avenue.near(x, y, 120) && riders.length < 2) { const dir = Math.random() < .5 ? 1 : -1, s = x + (Math.random() < .7 ? -dir : dir) * (55 + Math.random() * 40); if (s > Avenue.min + 5 && s < Avenue.max - 5) { const kind = Math.random() < .55 ? 'bike' : 'scoot', p = Avenue.bike(s, dir); riders.push({ ride: kind, brand: Math.floor(Math.random() * 3), dir, s, x: p.x, y: p.y, a: dir > 0 ? p.a : p.a + Math.PI, v: 4, top: kind === 'bike' ? 5 + Math.random() * 1.4 : 5.4 + Math.random(), l: 1.7, w: .6 }); } }
    }
    for (const r of riders) {
      let v = Vake.speed(r, r.top); const fx = Math.cos(r.a), fy = Math.sin(r.a), me = PL.car || PL, away = o => { const dx = o.x - r.x, dy = o.y - r.y, d = dx * fx + dy * fy; if (d > 0 && d < 9 && Math.abs(dx * fy - dy * fx) < (o.w || .6) / 2 + .7) v = Math.min(v, Math.max(0, (d - (o.l || .6) / 2 - 1.6) * 1.2)); };
      away(me); for (const p of ent.peds) away(p); for (const c of ent.cars) if (!c.ai) away(c);
      r.v += clamp(v - r.v, -5 * dt, 1.4 * dt); const p0 = Avenue.bike(r.s, r.dir), p1 = Avenue.bike(r.s + r.dir * 1.2, r.dir), a = Math.atan2(p1.y - p0.y, p1.x - p0.x); r.a = a; r.s += Math.cos(a) * r.v * dt; r.x = p0.x; r.y = p0.y;
    }
    riders = riders.filter(r => near(r.x - x, r.y - y) < 190 && r.s > Avenue.min + 2 && r.s < Avenue.max - 2);
  }
  return { crowd, step, put, init, yieldTo, ride, onRoad, attach, reset() { riders = []; }, get riders() { return riders; }, get zebras() { return init(); } };
})();

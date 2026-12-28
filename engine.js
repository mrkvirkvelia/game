'use strict';
/* Агент Тбилиси — движок: карта OSM, рендер, физика, трафик, пешеходы, полиция, маршруты. */
const $ = id => document.getElementById(id);
const cv = $('c'), cx = cv.getContext('2d');
let W = 0, H = 0, DPR = 1;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const hyp = Math.hypot;
function hash(n) { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); n = n ^ (n >>> 15); return (n >>> 0) / 4294967296; }
function angDiff(a, b) { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const W_ = { roads: [], areas: [], blds: [], bounds: null, nodes: null };
const ROADW = [22, 15, 12.5, 10, 7.5, 6, 5];
const SPEED = [22, 16, 13, 11, 8, 5, 0];
const ROADCOL = ['#3d4046', '#44474d', '#46494f', '#4a4d52', '#505358', '#58595c', '#b9ada0'];
let GRID_R, GRID_B, GRID_W, CHUNK_R, CHUNK_A;
const GC = 40, BC = 32, CH = 128, RES = 5;
const gk = (gx, gy) => (gx + 2000) * 4000 + (gy + 2000);

function addGrid(map, key, v) { let a = map.get(key); if (!a) map.set(key, a = []); a.push(v); }

function buildWorld(MAP, BLD) {
  const m = MAP.meta; W_.bounds = m.bounds; W_.meta = m;
  GRID_R = new Map(); GRID_B = new Map(); GRID_W = new Map(); CHUNK_R = new Map(); CHUNK_A = new Map();
  // roads
  for (const r of MAP.roads) {
    const [c, ru, en, fl, ow, lanes, f] = r;
    if (fl === 2) continue;
    const p = new Float32Array(f);
    let w = ROADW[c]; if (lanes && c < 6) w = clamp(lanes * 3.3 + 1, w * 0.7, 26);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); }
    const ri = W_.roads.length;
    W_.roads.push({ c, ru, en, br: fl === 1, lanes, ow: !!ow, w, p, x0, y0, x1, y1 });
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i], ay = p[i + 1], bx = p[i + 2], by = p[i + 3];
      const gx0 = Math.floor(Math.min(ax, bx) / GC), gx1 = Math.floor(Math.max(ax, bx) / GC), gy0 = Math.floor(Math.min(ay, by) / GC), gy1 = Math.floor(Math.max(ay, by) / GC);
      for (let gx = gx0; gx <= gx1; gx++) for (let gy = gy0; gy <= gy1; gy++) addGrid(GRID_R, gk(gx, gy), ri * 4096 + (i >> 1));
    }
    const m2 = w / 2 + 4;
    for (let gx = Math.floor((x0 - m2) / CH); gx <= Math.floor((x1 + m2) / CH); gx++) for (let gy = Math.floor((y0 - m2) / CH); gy <= Math.floor((y1 + m2) / CH); gy++) addGrid(CHUNK_R, gk(gx, gy), ri);
  }
  // areas
  for (const [k, f] of MAP.areas) {
    const p = new Float32Array(f);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); }
    const ai = W_.areas.length; W_.areas.push({ k, p, x0, y0, x1, y1 });
    for (let gx = Math.floor(x0 / CH); gx <= Math.floor(x1 / CH); gx++) for (let gy = Math.floor(y0 / CH); gy <= Math.floor(y1 / CH); gy++) addGrid(CHUNK_A, gk(gx, gy), ai);
    if (k === 'w') for (let gx = Math.floor(x0 / BC); gx <= Math.floor(x1 / BC); gx++) for (let gy = Math.floor(y0 / BC); gy <= Math.floor(y1 / BC); gy++) addGrid(GRID_W, gk(gx, gy), ai);
  }
  // buildings
  const ROOF = [['#b8b0a4', '#a8a198', '#c2b6a3', '#9e9a94', '#b3a99b'], ['#d8c79a', '#cdbb8c'], ['#b7aea2', '#a59f96', '#c6bcae', '#9a958e', '#b0a596', '#8f8c88'], ['#b4644a', '#a85b41', '#9c5a46', '#bf7556', '#8e5544'], ['#9aa3ad', '#8d97a2', '#a9b0b8'], ['#8a8780', '#7d7a74'], ['#c9cdd2', '#b5bac0']];
  for (let bi = 0; bi < BLD.length; bi++) {
    const [h0, t, f] = BLD[bi];
    const p = new Float32Array(f); const n = p.length / 2;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, ar = 0, sx = 0, sy = 0;
    for (let i = 0; i < n; i++) { const x = p[i * 2], y = p[i * 2 + 1], j = (i + 1) % n; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); ar += x * p[j * 2 + 1] - p[j * 2] * y; sx += x; sy += y; }
    const area = Math.abs(ar) / 2; if (area < 6) continue;
    const r = hash(bi * 7 + 3);
    let h = h0;
    if (!h) h = t === 3 ? 5 + r * 4 : t === 5 ? 3 : t === 6 ? 4.5 : t === 1 ? 16 : area < 60 ? 4 + r * 3 : area < 250 ? 7 + r * 9 : 10 + r * 22;
    if (t !== 5 && t !== 6 && h >= 6) { const f = t === 4 ? 3.6 : 3; h = Math.round(h / f) * f + .3; } // whole storeys: no windows cut by the roof
    h = clamp(h, 3, 150);
    const pal = ROOF[t] || ROOF[0];
    const sh = new Uint8Array(n); const sg = ar > 0 ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, dx = p[j * 2] - p[i * 2], dy = p[j * 2 + 1] - p[i * 2 + 1], L = hyp(dx, dy) || 1;
      const nx = sg * dy / L, ny = -sg * dx / L; // outward
      const d = nx * 0.55 + ny * 0.83; sh[i] = d > 0.35 ? 2 : d > -0.35 ? 1 : 0;
    }
    const b = { p, n, x0, y0, x1, y1, cx: sx / n, cy: sy / n, h, t, roof: shade(pal[Math.floor(r * pal.length)], t === 3 ? .95 : .8), sh, sg, solid: t !== 6, seen: 0 };
    const id = W_.blds.length; W_.blds.push(b);
    for (let gx = Math.floor(x0 / BC); gx <= Math.floor(x1 / BC); gx++) for (let gy = Math.floor(y0 / BC); gy <= Math.floor(y1 / BC); gy++) addGrid(GRID_B, gk(gx, gy), id);
  }
  buildGraph();
}

/* ---------- road graph ---------- */
const G = { x: [], y: [], adj: [], key: new Map() };
function nodeId(x, y) { const k = Math.round(x * 2) * 100000 + Math.round(y * 2); let i = G.key.get(k); if (i === undefined) { i = G.x.length; G.key.set(k, i); G.x.push(x); G.y.push(y); G.adj.push([]); } return i; }
function buildGraph() {
  W_.roads.forEach((r, ri) => {
    const p = r.p; let prev = nodeId(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) {
      const cur = nodeId(p[i], p[i + 1]);
      if (cur !== prev) {
        const len = hyp(G.x[cur] - G.x[prev], G.y[cur] - G.y[prev]);
        G.adj[prev].push({ to: cur, r: ri, len, fwd: true });
        G.adj[cur].push({ to: prev, r: ri, len, fwd: false });
      }
      prev = cur;
    }
  });
  G.gx = new Map();
  for (let i = 0; i < G.x.length; i++) addGrid(G.gx, gk(Math.floor(G.x[i] / 60), Math.floor(G.y[i] / 60)), i);
}
const carOK = e => { const r = W_.roads[e.r]; return r.c < 6 && (!r.ow || e.fwd); };
function nearestNode(x, y, car) {
  let best = -1, bd = 1e18;
  for (let rad = 0; rad < 6 && best < 0; rad++) {
    const gx = Math.floor(x / 60), gy = Math.floor(y / 60);
    for (let i = gx - rad; i <= gx + rad; i++) for (let j = gy - rad; j <= gy + rad; j++) {
      const a = G.gx.get(gk(i, j)); if (!a) continue;
      for (const n of a) { if (car && !G.adj[n].some(carOK)) continue; const d = (G.x[n] - x) ** 2 + (G.y[n] - y) ** 2; if (d < bd) { bd = d; best = n; } }
    }
  }
  return best;
}
function astar(s, t, car) {
  if (s < 0 || t < 0) return null;
  const N = G.x.length, gs = new Float64Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
  const heap = [[0, s]]; gs[s] = 0; const tx = G.x[t], ty = G.y[t]; let it = 0;
  const push = (f, n) => { heap.push([f, n]); let i = heap.length - 1; while (i > 0) { const pi = (i - 1) >> 1; if (heap[pi][0] <= heap[i][0]) break;[heap[pi], heap[i]] = [heap[i], heap[pi]]; i = pi; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break;[heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  while (heap.length && it++ < 200000) {
    const [, n] = pop(); if (closed[n]) continue; closed[n] = 1; if (n === t) break;
    for (const e of G.adj[n]) {
      if (car && !carOK(e)) continue;
      const r = W_.roads[e.r], g = gs[n] + e.len * (car ? (r.c <= 1 ? 0.8 : r.c >= 4 ? 1.2 : 1) : 1);
      if (g < gs[e.to]) { gs[e.to] = g; from[e.to] = n; push(g + hyp(G.x[e.to] - tx, G.y[e.to] - ty) * 0.8, e.to); }
    }
  }
  if (from[t] < 0 && s !== t) return null;
  const path = []; for (let n = t; n >= 0; n = from[n]) { path.push(G.x[n], G.y[n]); if (n === s) break; }
  return path;
}

/* ---------- queries ---------- */
function nearestRoad(x, y, maxD = 40, maxClass = 6) {
  let best = null, bd = maxD * maxD;
  const gx = Math.floor(x / GC), gy = Math.floor(y / GC);
  for (let i = gx - 1; i <= gx + 1; i++) for (let j = gy - 1; j <= gy + 1; j++) {
    const a = GRID_R.get(gk(i, j)); if (!a) continue;
    for (const v of a) {
      const r = W_.roads[Math.floor(v / 4096)], s = (v % 4096) * 2, p = r.p; if(r.c>maxClass)continue;
      const ax = p[s], ay = p[s + 1], bx = p[s + 2], by = p[s + 3], dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1;
      const t = clamp(((x - ax) * dx + (y - ay) * dy) / L, 0, 1), qx = ax + dx * t, qy = ay + dy * t, d = (x - qx) ** 2 + (y - qy) ** 2;
      if (d < bd) { bd = d; best = { r, d: Math.sqrt(d), qx, qy, dx, dy }; }
    }
  }
  return best;
}
function inPoly(p, x, y) { let c = false; const n = p.length / 2; for (let i = 0, j = n - 1; i < n; j = i++) { const xi = p[i * 2], yi = p[i * 2 + 1], xj = p[j * 2], yj = p[j * 2 + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
function polyPush(p, x, y, rad, inside) {
  // returns [nx,ny,depth] pushing point out of polygon edge
  const n = p.length / 2; let bd = 1e9, bx = 0, by = 0;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const ax = p[j * 2], ay = p[j * 2 + 1], dx = p[i * 2] - ax, dy = p[i * 2 + 1] - ay, L = dx * dx + dy * dy || 1;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / L, 0, 1), qx = ax + dx * t, qy = ay + dy * t, d = hyp(x - qx, y - qy);
    if (d < bd) { bd = d; bx = qx; by = qy; }
  }
  if (inside) { const d = bd || 1e-3; return [(bx - x) / d, (by - y) / d, bd + rad]; }
  if (bd < rad) { const d = bd || 1e-3; return [(x - bx) / d, (y - by) / d, rad - bd]; }
  return null;
}
let collStamp = 1;
function collide(x, y, rad, allowWater) {
  // returns correction [dx,dy,nx,ny] or null
  let ox = 0, oy = 0, nx = 0, ny = 0, hit = false; collStamp++;
  const gx0 = Math.floor((x - rad) / BC), gx1 = Math.floor((x + rad) / BC), gy0 = Math.floor((y - rad) / BC), gy1 = Math.floor((y + rad) / BC);
  for (let gx = gx0; gx <= gx1; gx++) for (let gy = gy0; gy <= gy1; gy++) {
    const a = GRID_B.get(gk(gx, gy)); if (!a) continue;
    for (const id of a) {
      const b = W_.blds[id]; if (b.cs === collStamp || !b.solid) continue; b.cs = collStamp;
      if (x + rad < b.x0 || x - rad > b.x1 || y + rad < b.y0 || y - rad > b.y1) continue;
      const r = polyPush(b.p, x + ox, y + oy, rad, inPoly(b.p, x + ox, y + oy));
      if (r) { ox += r[0] * r[2]; oy += r[1] * r[2]; nx += r[0]; ny += r[1]; hit = true; }
    }
  }
  if (!allowWater) {
    const a = GRID_W.get(gk(Math.floor(x / BC), Math.floor(y / BC)));
    if (a) for (const id of a) {
      const w = W_.areas[id]; if (x < w.x0 || x > w.x1 || y < w.y0 || y > w.y1) continue;
      if (inPoly(w.p, x, y)) { const nr = nearestRoad(x, y, 20); if (nr && nr.d < nr.r.w / 2 + 2) continue; const r = polyPush(w.p, x, y, rad, true); if (r) { ox += r[0] * r[2]; oy += r[1] * r[2]; nx += r[0]; ny += r[1]; hit = true; } }
    }
  }
  const B = W_.bounds;
  if (x < B[0]) { ox += B[0] - x; hit = true; nx += 1; } if (x > B[2]) { ox += B[2] - x; hit = true; nx -= 1; }
  if (y < B[1]) { oy += B[1] - y; hit = true; ny += 1; } if (y > B[3]) { oy += B[3] - y; hit = true; ny -= 1; }
  if (!hit) return null; const L = hyp(nx, ny) || 1; return [ox, oy, nx / L, ny / L];
}

/* ---------- ground chunks ---------- */
const chunks = new Map(); let chunkBudget = 0;
function renderChunk(gx, gy) {
  const c = document.createElement('canvas'); c.width = c.height = CH * RES; const g = c.getContext('2d');
  g.fillStyle = '#d6cfc1'; g.fillRect(0, 0, c.width, c.height);
  g.scale(RES, RES); g.translate(-gx * CH, -gy * CH);
  const key = gk(gx, gy);
  const A = CHUNK_A.get(key) || [];
  // concrete noise
  for (let i = 0; i < 60; i++) { const r1 = hash(key * 31 + i), r2 = hash(key * 17 + i * 3); g.fillStyle = r1 > .5 ? 'rgba(0,0,0,.035)' : 'rgba(255,255,255,.05)'; g.fillRect(gx * CH + r1 * CH, gy * CH + r2 * CH, 3 + r2 * 9, 3 + r1 * 9); }
  const poly = p => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); };
  for (const ai of A) { const a = W_.areas[ai]; if (a.k !== 'p') continue; poly(a.p); g.fillStyle = '#9fc48a'; g.fill(); }
  for (const ai of A) { const a = W_.areas[ai]; if (a.k !== 'w') continue; poly(a.p); g.fillStyle = '#5f9cc0'; g.fill(); g.strokeStyle = '#4c87aa'; g.lineWidth = 1.5; g.stroke(); }
  // trees in parks
  for (const ai of A) {
    const a = W_.areas[ai]; if (a.k !== 'p') continue;
    for (let tx = Math.max(a.x0, gx * CH); tx < Math.min(a.x1, gx * CH + CH); tx += 7) for (let ty = Math.max(a.y0, gy * CH); ty < Math.min(a.y1, gy * CH + CH); ty += 7) {
      const r = hash(Math.round(tx) * 9973 + Math.round(ty) * 31); if (r < 0.45) continue;
      const px = tx + (r - .5) * 5, py = ty + (hash(Math.round(ty) * 7 + 5) - .5) * 5; if (!inPoly(a.p, px, py)||typeof Avenue!=='undefined'&&Avenue.near(px,py,16)) continue;
      const rr = 1.8 + r * 2.2;
      g.fillStyle = 'rgba(30,50,20,.25)'; g.beginPath(); g.arc(px + 1, py + 1.2, rr, 0, TAU); g.fill();
      g.fillStyle = r > .8 ? '#5e8f4a' : r > .6 ? '#6b9a52' : '#577f43'; g.beginPath(); g.arc(px, py, rr, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(px - rr * .3, py - rr * .3, rr * .5, 0, TAU); g.fill();
    }
  }
  const R = (CHUNK_R.get(key) || []).map(i => W_.roads[i]);
  const line = r => { const p = r.p; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); };
  g.lineJoin = g.lineCap = 'round';
  for (const r of R) { if (r.c >= 6) continue; line(r); g.strokeStyle = r.br ? '#8f9296' : '#bdb7ad'; g.lineWidth = r.w + (r.br ? 2 : 6); g.stroke(); }
  for (const r of R) { if (r.c < 6) continue; line(r); g.strokeStyle = '#c8bba9'; g.lineWidth = r.w; g.stroke(); }
  for (const r of R) { if (r.c >= 6) continue; line(r); g.strokeStyle = '#a9a49c'; g.lineWidth = r.w + 1.2; g.stroke(); }
  for (let c = 5; c >= 0; c--) for (const r of R) { if (r.c !== c) continue; line(r); g.strokeStyle = ROADCOL[c]; g.lineWidth = r.w; g.stroke(); }
  g.lineCap = 'butt';
  for (const r of R) {
    if (r.c > 3 || r.ow) continue; line(r);
    if (r.c <= 1) { g.strokeStyle = '#e9e2c8'; g.lineWidth = .35; g.setLineDash([]); g.stroke(); }
    else { g.strokeStyle = 'rgba(240,240,240,.8)'; g.lineWidth = .3; g.setLineDash([3, 4]); g.stroke(); g.setLineDash([]); }
  }
  for (const r of R) { if (r.c > 2) continue; line(r); g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = .25; g.setLineDash([2.5, 9]); g.lineDashOffset = 0; g.stroke(); g.setLineDash([]); }
  return c;
}
function getChunk(gx, gy) {
  const k = gk(gx, gy); let c = chunks.get(k);
  if (c) { chunks.delete(k); chunks.set(k, c); return c; }
  if (chunkBudget <= 0) return null; chunkBudget--;
  c = renderChunk(gx, gy); chunks.set(k, c);
  if (chunks.size > 70) chunks.delete(chunks.keys().next().value);
  return c;
}

/* ---------- minimap image ---------- */
let MINI = null; const MS = 0.22;
function buildMini() {
  const B = W_.bounds, w = Math.ceil((B[2] - B[0]) * MS), h = Math.ceil((B[3] - B[1]) * MS);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = '#26313b'; g.fillRect(0, 0, w, h); g.scale(MS, MS); g.translate(-B[0], -B[1]);
  for (const a of W_.areas) { g.beginPath(); g.moveTo(a.p[0], a.p[1]); for (let i = 2; i < a.p.length; i += 2) g.lineTo(a.p[i], a.p[i + 1]); g.closePath(); g.fillStyle = a.k === 'w' ? '#2f78a8' : '#2f5a3a'; g.fill(); }
  g.fillStyle = '#3a4550';
  for (const b of W_.blds) { if (b.h < 6) continue; g.fillRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0); }
  g.lineJoin = g.lineCap = 'round';
  for (let c2 = 6; c2 >= 0; c2--) for (const r of W_.roads) {
    if (r.c !== c2) continue; g.beginPath(); g.moveTo(r.p[0], r.p[1]); for (let i = 2; i < r.p.length; i += 2) g.lineTo(r.p[i], r.p[i + 1]);
    g.strokeStyle = c2 <= 1 ? '#f2d27a' : c2 <= 3 ? '#e6e6e6' : c2 === 6 ? '#8a8073' : '#b9bcc0'; g.lineWidth = Math.max(r.w * 0.9, 9); g.stroke();
  }
  MINI = c;
}

/* ---------- entities ---------- */
const ent = { cars: [], peds: [] };
const CARCOL = ['#c9ccd1', '#1f2328', '#e7e7e7', '#7a1f25', '#24456e', '#5d6268', '#b5a27a', '#2e5c3b', '#d0b84a', '#8a9099', '#f1f1f1', '#3b3f46'];
function mkCar(x, y, a, kind, col) {
  const big = kind === 'van' || kind === 'bus';
  if (kind === 'scooter') return { x, y, a, vx: 0, vy: 0, v: 0, kind, brand: rank.b = (rank.b + 1 + (Math.random() < .3)) % 3, col: col || '#1557e0', w: .62, l: 1.35, hp: 100, ai: null, stop: 0, horn: 0, brake: 0, seen: 0, driver: false, lights: true, bat: 60 + Math.random() * 40 | 0 };
  return { x, y, a, vx: 0, vy: 0, v: 0, kind, col: col || CARCOL[Math.floor(Math.random() * CARCOL.length)], w: big ? 2.15 : 1.85, l: kind === 'bus' ? 11 : big ? 6.1 : 4.6, hp: 100, ai: null, stop: 0, horn: 0, brake: 0, seen: 0, driver: true, lights: true };
}
function mkPed(x, y) {
  const shirts = ['#3d6fb6', '#b63d3d', '#2f2f2f', '#e8e2d0', '#6b4f8a', '#3f7d4e', '#d18b2c', '#777', '#1d3b5c', '#a7c4e0'];
  const skin = ['#f1c9a5', '#e0ac7e', '#c68a5c', '#8d5a3b', '#f6d7bd'];
  const hair = ['#1b1b1b', '#3b2616', '#6b4a2b', '#b08a4e', '#999', '#111'];
  return { x, y, a: 0, sp: 1.1 + Math.random() * .5, shirt: shirts[Math.floor(Math.random() * shirts.length)], skin: skin[Math.floor(Math.random() * skin.length)], hair: hair[Math.floor(Math.random() * hair.length)], pants: Math.random() > .5 ? '#2b3445' : '#4a4038', st: 'walk', t: 0, ph: Math.random() * 6, e: null, side: Math.random() > .5 ? 1 : -1 };
}
function pickNext(node, prevNode, car) {
  const opts = G.adj[node].filter(e => (car ? carOK(e) : true) && e.to !== prevNode);
  const all = opts.length ? opts : G.adj[node].filter(e => car ? carOK(e) : true);
  if (!all.length) return null;
  // prefer bigger roads a bit
  let tot = 0; for (const e of all) tot += 1 / (W_.roads[e.r].c + 1);
  let r = Math.random() * tot; for (const e of all) { r -= 1 / (W_.roads[e.r].c + 1); if (r <= 0) return e; }
  return all[0];
}
function spawnAround(px, py, n, fn) {
  for (let k = 0; k < n; k++) {
    const close=py< -650&&px<640&&px> -7500&&Math.random()<.44;
    const ang = Math.random() * TAU, d = close?45+Math.random()*65:110+Math.random()*170;
    const node = nearestNode(px + Math.cos(ang) * d, py + Math.sin(ang) * d, true);
    if (node < 0) continue; if (hyp(G.x[node] - px, G.y[node] - py) < (close?42:90)) continue;
    fn(node);
  }
}
function spawnTraffic(px, py) {
  const want = globalThis.FP?.mobile ? 14 : 30;
  if (ent.cars.filter(c => c.ai).length < want) spawnAround(px, py, 2, node => {
    const e = pickNext(node, -1, true); if (!e) return;
    const r = W_.roads[e.r]; if (r.c >= 5) return;
    const roll = Math.random();
    const kind = roll < .12 ? 'van' : roll < .16 ? 'taxi' : roll < .19 && !(typeof Avenue!=='undefined'&&Avenue.near(G.x[node],G.y[node],120)) ? 'bus' : 'sedan';
    const c = mkCar(G.x[node], G.y[node], Math.atan2(G.y[e.to] - G.y[node], G.x[e.to] - G.x[node]), kind, kind === 'van' ? '#f2c230' : kind === 'taxi' ? '#f5f5f5' : kind === 'bus' ? '#2a7d4f' : null);
    c.ai = { from: node, to: e.to, r: e.r }; c.v = SPEED[r.c] * .6;
    const q = laneOff(e), A = Math.atan2(G.y[e.to] - G.y[node], G.x[e.to] - G.x[node]); if (onAve({ from: node, to: e.to, r: e.r })) { const w = Avenue.lane(G.x[node], Math.sign(Math.cos(A)), false); c.x = w.x; c.y = w.y; } else { c.x -= Math.sin(A) * q; c.y += Math.cos(A) * q; }
    c.l = kind === 'bus' ? 11.6 : c.l; c.w = kind === 'bus' ? 2.55 : c.w; if (ent.cars.some(o => hyp(o.x - c.x, o.y - c.y) < (o.l + c.l) / 2 + 5) || collide(c.x, c.y, 1, false)) return;
    ent.cars.push(c);
  });
  if (typeof Walkers !== 'undefined' && Walkers.crowd(px, py)) return;
  if (ent.peds.length < (globalThis.FP?.mobile ? 24 : 56)) spawnAround(px, py, 3, node => {
    const e = pickNext(node, -1, false); if (!e) return;
    const p = mkPed(G.x[node], G.y[node]); p.e = { from: node, to: e.to, r: e.r }; if (typeof Walkers !== 'undefined' && !Walkers.put(p, p.e)) return; ent.peds.push(p);
  });
}
function despawn(px, py) {
  ent.cars = ent.cars.filter(c => (!c.ai&&c.parkId==null) || c.keep || hyp(c.x - px, c.y - py) < 380);
  ent.peds = ent.peds.filter(p => p.keep || hyp(p.x - px, p.y - py) < 260);
}
/* ---------- traffic: every car knows its way ahead, keeps its distance and never touches anybody ---------- */
function laneOff(e) { const r = W_.roads[e.r]; return r.ow ? 0 : Math.min(r.w / 4, 3.2); }
const onAve = e => typeof Avenue !== 'undefined' && W_.roads[e.r].en === 'Ilia Chavchavadze Avenue' && Avenue.near(G.x[e.to], G.y[e.to]) && Avenue.near(G.x[e.from], G.y[e.from]) && Math.abs(G.x[e.to] - G.x[e.from]) > Math.abs(G.y[e.to] - G.y[e.from]);
/** points of the lane at the end of one edge and the start of the next one */
function joinLanes(a, b) {
  const ax = G.x[a.to] - G.x[a.from], ay = G.y[a.to] - G.y[a.from], L = hyp(ax, ay) || 1, ux = ax / L, uy = ay / L, x = G.x[a.to], y = G.y[a.to], oa = laneOff(a), c = W_.roads[a.r].c;
  const end = k => { if (onAve(a)) { const p = Avenue.lane(x - ux * k, Math.sign(ux), false); return { x: p.x, y: p.y, c }; } return { x: x - ux * k - uy * oa, y: y - uy * k + ux * oa, c }; };
  if (!b) return [end(0)];
  const bx = G.x[b.to] - x, by = G.y[b.to] - y, M = hyp(bx, by) || 1, vx = bx / M, vy = by / M, ob = laneOff(b), c2 = W_.roads[b.r].c;
  if (Math.abs(angDiff(Math.atan2(uy, ux), Math.atan2(vy, vx))) < .6) { if (onAve(a) || onAve(b)) return [end(0)]; const o = (oa + ob) / 2, nx = -(uy + vy), ny = ux + vx, n = hyp(nx, ny) || 1; return [{ x: x + nx / n * o, y: y + ny / n * o, c: c2 }]; }
  const ka = Math.min(L * .45, W_.roads[b.r].w / 2 + 1.5), kb = Math.min(M * .45, W_.roads[a.r].w / 2 + 1.5), p = end(ka); p.sharp = true;
  if (onAve(b)) { const q = Avenue.lane(x + vx * kb, Math.sign(vx), false); return [p, { x: q.x, y: q.y, c: c2, sharp: true }]; }
  return [p, { x: x + vx * kb - vy * ob, y: y + vy * kb + vx * ob, c: c2, sharp: true }];
}
function extendPath(ai) {
  let L = 0; for (let i = 1; i < ai.path.length; i++) L += hyp(ai.path[i].x - ai.path[i - 1].x, ai.path[i].y - ai.path[i - 1].y);
  while (L < 60 && !ai.end) {
    const n = pickNext(ai.to, ai.from, true); if (!n || n.to === ai.from) { ai.end = true; ai.path.push(...joinLanes(ai)); break; } // no way on: the car leaves the map here
    const e = { from: ai.to, to: n.to, r: n.r }; for (const p of joinLanes(ai, e)) { const q = ai.path[ai.path.length - 1]; L += hyp(p.x - q.x, p.y - q.y); ai.path.push(p); } ai.from = e.from; ai.to = e.to; ai.r = e.r;
  }
}
/** one step of ds metres along the path with the steering limits of the car */
function followPath(s, path, ds, turnR, off, look) {
  let i = s.i, t = 0; for (; ;) { const p = path[i], q = path[i + 1]; if (!q) return false; const dx = q.x - p.x, dy = q.y - p.y, L2 = dx * dx + dy * dy; t = L2 ? ((s.x - p.x) * dx + (s.y - p.y) * dy) / L2 : 1; if (t < 1 || i + 2 >= path.length) break; i++; } s.i = i;
  t = clamp(t, 0, 1); let p = path[i], q = path[i + 1], d = hyp(q.x - p.x, q.y - p.y), rest = look + d * t; while (rest > d && path[i + 2]) { rest -= d; i++; p = path[i]; q = path[i + 1]; d = hyp(q.x - p.x, q.y - p.y); }
  d ||= 1; const ux = (q.x - p.x) / d, uy = (q.y - p.y) / d, da = angDiff(s.a, Math.atan2(p.y + uy * rest - ux * off - s.y, p.x + ux * rest + uy * off - s.x)), k = clamp(2 * Math.sin(clamp(da, -1.5, 1.5)) / look, -1 / turnR, 1 / turnR);
  s.a += k * ds; s.x += Math.cos(s.a) * ds; s.y += Math.sin(s.a) * ds; s.k = k; return true;
}
/** do two oriented boxes overlap? m = extra clearance */
function boxesHit(ax, ay, aa, al, aw, bx, by, ba, bl, bw, m) {
  const dx = bx - ax, dy = by - ay, r = (al + bl + aw + bw) / 2 + m; if (dx * dx + dy * dy > r * r) return 0; const ca = Math.cos(aa), sa = Math.sin(aa), cb = Math.cos(ba), sb = Math.sin(ba), c = Math.abs(ca * cb + sa * sb), s = Math.abs(ca * sb - sa * cb), al2 = al / 2 + m, aw2 = aw / 2 + m, bl2 = bl / 2, bw2 = bw / 2; let pen = 1e9;
  for (const [x, y, e] of [[ca, sa, al2 + bl2 * c + bw2 * s], [-sa, ca, aw2 + bl2 * s + bw2 * c], [cb, sb, bl2 + al2 * c + aw2 * s], [-sb, cb, bw2 + al2 * s + aw2 * c]]) { const q = e - Math.abs(dx * x + dy * y); if (q <= 0) return 0; pen = Math.min(pen, q); } return pen;
}
const PERSON = (p, v) => ({ x: p.x, y: p.y, a: 0, l: .7, w: .7, v: v || 0, soft: true, me: p === PL });
/** everybody who may matter to a car within R metres */
function around(c, R) {
  const out = [], ok = o => { const dx = o.x - c.x, dy = o.y - c.y; return dx * dx + dy * dy < R * R; };
  for (const o of ent.cars) if (o !== c && ok(o) && !(c.ai?.median && o.ai?.median && o.ai.dir !== c.ai.dir)) out.push(o);
  for (const p of ent.peds) if (p.st !== 'down' && ok(p)) out.push(PERSON(p)); if (typeof npcs !== 'undefined') for (const p of npcs) if (ok(p)) out.push(PERSON(p));
  if (!PL.car && ok(PL)) out.push(PERSON(PL)); if (typeof Walkers !== 'undefined') for (const o of Walkers.riders) if (ok(o)) out.push(o); return out;
}
const rank = c => c.ai?.median ? -1e6 : (c.ai?.path?.[1]?.c ?? 5) * 1e6 + (c.id ||= ++rank.n); rank.n = 0; rank.b = 0;
/** free metres in front of the bumper; walk(ds) moves a ghost of the car and returns false at the end of the way */
function freeAhead(c, dist, list, ghost, walk) {
  const res = { gap: 1e9, o: null }, step = 1.25, my = rank(c);
  for (let d = 0; d <= dist; d += step) {
    if (d && walk(step) === false) break; const t = d / Math.max(c.v || 0, 3);
    for (const o of list) {
      const m = o.soft ? .35 : .22; let hit = boxesHit(ghost.x, ghost.y, ghost.a, c.l, c.w, o.x, o.y, o.a, o.l, o.w, m), moved = 0;
      if (!hit && (o.v || 0) > .8 && t < 3.2) { const player = o === PL.car, same = Math.cos(o.a - ghost.a) > .8; if (player || !same && rank(o) < my) { hit = boxesHit(ghost.x, ghost.y, ghost.a, c.l, c.w, o.x + Math.cos(o.a) * o.v * t, o.y + Math.sin(o.a) * o.v * t, o.a, o.l, o.w, m + .25); moved = 1; } }
      if (hit) { const along = Math.cos(o.a - ghost.a); return { gap: d, o, moved, flow: !moved && along > .7 ? Math.max(0, o.v || 0) * along : 0 }; }
    }
  }
  return res;
}
const brakeTo = (gap, flow, keep, b = 3.6) => Math.sqrt(Math.max(0, 2 * b * (gap - keep) + flow * flow * .85));
/** move only if the new place is free: the last guard, so that nobody is ever touched */
function mayMove(c, x, y, a, list) {
  for (const o of list) { const m = o === PL.car || o.me ? .3 : .12, now = boxesHit(x, y, a, c.l, c.w, o.x, o.y, o.a, o.l, o.w, m); if (now && now > boxesHit(c.x, c.y, c.a, c.l, c.w, o.x, o.y, o.a, o.l, o.w, m) + 1e-4) return o; } return null;
}
const turnRadius = c => c.kind === 'bus' ? 8 : c.kind === 'van' ? 6 : 5;
function updateAICar(c, dt) {
  if (c.ai?.median) return Avenue.drive(c, dt); if (c.chase) return updatePolice(c, dt); const ai = c.ai; if (!ai) return;
  if (!ai.path) { ai.path = [{ x: c.x, y: c.y, c: W_.roads[ai.r].c }]; ai.i = 0; ai.off = 0; ai.jam = 0; } if (ai.i > 6) { ai.path.splice(0, ai.i); ai.i = 0; } extendPath(ai);
  const R = turnRadius(c), look = clamp(3.6 + c.v * .35, 4, 8), far = 9 + c.v * 1.2 + c.v * c.v / 7, list = around(c, far + 16), sim = (off, from) => { const g = { x: c.x, y: c.y, a: c.a, i: ai.i, ...from }; return [g, ds => followPath(g, ai.path, ds, R, off, look)]; };
  const cls = ai.path[ai.i + 1]?.c ?? 4; let target = SPEED[cls] * (c.kind === 'bus' ? .7 : 1);
  { let d = -hyp(c.x - ai.path[ai.i].x, c.y - ai.path[ai.i].y); for (let i = ai.i; i + 1 < ai.path.length && d < 45; i++) { d += hyp(ai.path[i + 1].x - ai.path[i].x, ai.path[i + 1].y - ai.path[i].y); if (ai.path[i + 1].sharp) target = Math.min(target, Math.sqrt(20 + 5 * Math.max(0, d))); } if (Math.abs(c.bend || 0) > .06) target = Math.min(target, 5.2); }
  if (typeof Vake !== 'undefined') target = Vake.speed(c, target); const red = target < .5;
  const f = freeAhead(c, far, list, ...sim(ai.off)), o = f.o, idle = o && !o.soft && !f.moved && (!o.ai || o.ai.dead) && Math.abs(o.v || 0) < .3;
  if (o) target = Math.min(target, brakeTo(f.gap, f.flow, o === PL.car || idle ? 4.2 : o.soft ? 2.2 : 1.7));
  // somebody has parked in the lane: look, then go around
  ai.jam = c.v < .4 && o && !red ? ai.jam + dt : Math.max(0, ai.jam - dt * 2);
  if (ai.off) { ai.offT += dt; if (ai.offT > 1.5 && !freeAhead(c, 12, list, ...sim(0)).o) ai.off = 0; else if (ai.offT > 14) { ai.off = 0; ai.offT = 0; } }
  else if (idle && ai.jam > 2) {
    ai.jam = 1; const wide = -(o.w + c.w) / 2 - 1.2 + clamp((o.x - c.x) * -Math.sin(c.a) + (o.y - c.y) * Math.cos(c.a), -2, 2), come = ent.cars.some(q => q !== c && (q.v || 0) > 1 && Math.cos(q.a - c.a) < -.5 && (q.x - c.x) * Math.cos(c.a) + (q.y - c.y) * Math.sin(c.a) > 0 && hyp(q.x - c.x, q.y - c.y) < 48 && Math.abs((q.x - c.x) * Math.sin(c.a) - (q.y - c.y) * Math.cos(c.a)) < 7);
    if (!come) { const [g, w] = sim(wide); let ok = !freeAhead({ ...c, v: 6 }, 20, list, g, w).o; if (ok) { const [h, u] = sim(wide); for (let d = 0; d < 20 && ok; d += 2) { u(2); if (collide(h.x, h.y, c.w * .55, false)) ok = false; } } if (ok) { ai.off = wide; ai.offT = 0; ai.jam = 0; } else if (f.gap < 6) ai.back = 1.6; }
  }
  if (ai.jam > 7 && !idle && o && !o.soft && o.ai && f.gap < 3 && rank(c) > rank(o)) { ai.back = 1.8; ai.jam = 3; ai.long = (ai.long || 0) + 1; } // nose to nose: the lower rank backs up
  if ((ai.jam > 14 || ai.long > 2) && o !== PL.car) { const m = PL.car || PL, dx = c.x - m.x, dy = c.y - m.y, d = hyp(dx, dy), yaw = globalThis.FP?.yaw ?? 0; if (d > 70 || d > 24 && dx * Math.cos(yaw) + dy * Math.sin(yaw) < -4) ai.gone = true; }
  if (c.stop > 0) { c.stop -= dt; target = 0; }
  if (ai.back > 0) { ai.back -= dt; const v = 1.5, x = c.x - Math.cos(c.a) * v * dt, y = c.y - Math.sin(c.a) * v * dt; if (!mayMove(c, x, y, c.a, list)) { c.x = x; c.y = y; } c.v = 0; c.vx = c.vy = 0; c.brake = 1; return; }
  c.v = Math.max(0, c.v + clamp(target - c.v, -8.5 * dt, 2.6 * dt)); c.brake = target < c.v - .4 || c.v < .1 ? 1 : 0;
  if (o && target < 1 && (o === PL.car || o.me) && f.gap < 7) c.horn += dt; if (c.horn > 3) { c.horn = -8; hornAt(c); }
  const s = { x: c.x, y: c.y, a: c.a, i: ai.i }; if (!followPath(s, ai.path, c.v * dt, R, ai.off, look)) { ai.dead = ai.gone = true; c.v = 0; return; }
  if (mayMove(c, s.x, s.y, s.a, list)) { c.v = 0; c.vx = c.vy = 0; c.brake = 1; return; }
  c.x = s.x; c.y = s.y; c.a = s.a; ai.i = s.i; c.bend = s.k; c.vx = Math.cos(c.a) * c.v; c.vy = Math.sin(c.a) * c.v;
  if (ai.end && ai.i + 2 >= ai.path.length) { const q = ai.path[ai.path.length - 1]; if (hyp(q.x - c.x, q.y - c.y) < 4 + c.v * .3) { ai.dead = true; ai.gone = hyp(c.x - PL.x, c.y - PL.y) > 45; ai.path = null; ai.end = false; const e = pickNext(ai.to, -1, true); if (e) { ai.from = ai.to; ai.to = e.to; ai.r = e.r; ai.dead = false; } } }
}
function updatePolice(c, dt) {
  const t = PL.car || PL;
  const dx = t.x - c.x, dy = t.y - c.y, d = hyp(dx, dy);
  let want = Math.atan2(dy, dx);
  // if far, follow road graph toward player
  if (d > 50) {
    if (!c.path || c.repath <= 0) { c.path = astar(nearestNode(c.x, c.y, false), nearestNode(t.x, t.y, false), false); c.pi = c.path ? c.path.length - 2 : 0; c.repath = 2; }
    c.repath -= dt;
    if (c.path && c.pi >= 0) { const px = c.path[c.pi], py = c.path[c.pi + 1]; want = Math.atan2(py - c.y, px - c.x); if (hyp(px - c.x, py - c.y) < 6) c.pi -= 2; }
  }
  const da = angDiff(c.a, want);
  const target = d < 8 ? Math.max(0, (t.v || 0) * .9) : Math.abs(da) > 1 ? 9 : 27;
  c.v += clamp(target - c.v, -12 * dt, 7 * dt);
  c.a += clamp(da, -2.6 * dt, 2.6 * dt);
  c.vx = Math.cos(c.a) * c.v; c.vy = Math.sin(c.a) * c.v;
  c.x += c.vx * dt; c.y += c.vy * dt;
  carWorldCollide(c, true);
}
function carWorldCollide(c, ai) {
  const fx = Math.cos(c.a), fy = Math.sin(c.a); let imp = 0;
  for (const k of [-.3, .3]) {
    const px = c.x + fx * c.l * k, py = c.y + fy * c.l * k;
    const r = (!window.FlightWorld?.underpass(c) && window.FlightWorld?.rail(px,py,c.w*.55,c)) || collide(px, py, c.w * .55, false);
    if (r) {
      c.x += r[0]; c.y += r[1];
      const vn = c.vx * r[2] + c.vy * r[3];
      if (vn < 0) { c.vx -= vn * 1.35 * r[2]; c.vy -= vn * 1.35 * r[3]; imp = Math.max(imp, -vn); }
    }
  }
  if (imp > 0 && ai) { c.v *= .5; }
  return imp;
}
/** only the player can run into something; the others never touch anybody and are not thrown about */
function carCarCollide(dt) {
  const a = PL.car; if (!a) return; for (const b of ent.cars) {
    if (a === b || hyp(a.x - b.x, a.y - b.y) > (a.l + b.l) / 2 + 2) continue; const pen = boxesHit(a.x, a.y, a.a, a.l, a.w, b.x, b.y, b.a, b.l, b.w, .02); if (!pen) continue;
    // the way out is the shortest one, across a side of either car
    let best = null, bd = 1e9; for (const q of [a.a, a.a + Math.PI / 2, b.a, b.a + Math.PI / 2]) for (const s of [1, -1]) { const x = Math.cos(q) * s, y = Math.sin(q) * s; for (const k of [pen + .01, pen * 1.5 + .02]) if (k < bd && !boxesHit(a.x + x * k, a.y + y * k, a.a, a.l, a.w, b.x, b.y, b.a, b.l, b.w, 0)) { bd = k; best = [x, y, k]; } } if (!best) best = [(a.x - b.x) / (hyp(a.x - b.x, a.y - b.y) || 1), (a.y - b.y) / (hyp(a.x - b.x, a.y - b.y) || 1), pen];
    const [nx, ny, k] = best; a.x += nx * k; a.y += ny * k; const v = a.vx * nx + a.vy * ny; if (v < 0) { a.vx -= nx * v * 1.05; a.vy -= ny * v * 1.05; a.v = a.vx * Math.cos(a.a) + a.vy * Math.sin(a.a); if (b.ai) b.stop = Math.max(b.stop, 1); if (-v > 2) onCrash(-v, b); if (PL.car !== a) return; } PL.x = a.x; PL.y = a.y;
  }
}
function updatePed(p, dt) {
  p.ph += dt * p.sp * 5;
  if (p.st === 'down') { p.t -= dt; if (p.t <= 0) { p.st = 'flee'; p.t = 4; } return; }
  // flee from fast player car
  if (PL.car && PL.car.v > 4) { const d = hyp(PL.car.x - p.x, PL.car.y - p.y); if (d < 9) { p.st = 'flee'; p.t = 2.5; } }
  if (p.st === 'flee') {
    const src = PL.car || PL; const a = Math.atan2(p.y - src.y, p.x - src.x); p.a = a;
    p.x += Math.cos(a) * 3.6 * dt; p.y += Math.sin(a) * 3.6 * dt; p.ph += dt * 10;
    const r = collide(p.x, p.y, .35, false); if (r) { p.x += r[0]; p.y += r[1]; }
    p.t -= dt; if (p.t <= 0) { p.st = 'walk'; p.q = p.cross = p.e = null; if (typeof Walkers !== 'undefined') return; const n = nearestNode(p.x, p.y, false); if (n >= 0) { const e = pickNext(n, -1, false); if (e) p.e = { from: n, to: e.to, r: e.r }; } }
    return;
  }
  if (p.npc) { if (p.face) p.a = Math.atan2(p.face.y - p.y, p.face.x - p.x); p.ph = 0; return; }
  if (typeof Walkers !== 'undefined') return Walkers.step(p, dt);
  const e = p.e; if (!e) return;
  const ax = G.x[e.from], ay = G.y[e.from], bx = G.x[e.to], by = G.y[e.to], dx = bx - ax, dy = by - ay, L = hyp(dx, dy) || 1;
  const r = W_.roads[e.r]; const off = r.c >= 6 ? 1.5 * p.side : (r.w / 2 + 1.6) * p.side;
  const tx = bx - dy / L * off, ty = by + dx / L * off;
  const a = Math.atan2(ty - p.y, tx - p.x); p.a = a;
  p.x += Math.cos(a) * p.sp * dt; p.y += Math.sin(a) * p.sp * dt;
  if (hyp(tx - p.x, ty - p.y) < 1.2) { const n = pickNext(e.to, e.from, false); if (n) { e.from = e.to; e.to = n.to; e.r = n.r; } else { [e.from, e.to] = [e.to, e.from]; } }
}

/* ---------- drawing ---------- */
const cam = { x: 0, y: 0, z: 6, hc: 150 };
function w2s(x, y) { return [(x - cam.x) * cam.z + W / 2, (y - cam.y) * cam.z + H / 2]; }
function drawGround() {
  const vw = W / cam.z, vh = H / cam.z, x0 = cam.x - vw / 2, y0 = cam.y - vh / 2;
  cx.fillStyle = '#d6cfc1'; cx.fillRect(0, 0, W, H);
  chunkBudget = 3;
  const gx0 = Math.floor(x0 / CH), gx1 = Math.floor((x0 + vw) / CH), gy0 = Math.floor(y0 / CH), gy1 = Math.floor((y0 + vh) / CH);
  const order = [];
  for (let gx = gx0; gx <= gx1; gx++) for (let gy = gy0; gy <= gy1; gy++) order.push([gx, gy, hyp(gx * CH + CH / 2 - cam.x, gy * CH + CH / 2 - cam.y)]);
  order.sort((a, b) => a[2] - b[2]);
  cx.imageSmoothingEnabled = true;
  for (const [gx, gy] of order) {
    const c = getChunk(gx, gy); if (!c) continue;
    const [sx, sy] = w2s(gx * CH, gy * CH);
    cx.drawImage(c, sx, sy, CH * cam.z + .6, CH * cam.z + .6);
  }
}
let frameStamp = 0;
function visibleBuildings() {
  frameStamp++;
  const vw = W / cam.z, vh = H / cam.z, m = 30;
  const x0 = cam.x - vw / 2 - m, x1 = cam.x + vw / 2 + m, y0 = cam.y - vh / 2 - m, y1 = cam.y + vh / 2 + m;
  const out = [];
  for (let gx = Math.floor(x0 / BC); gx <= Math.floor(x1 / BC); gx++) for (let gy = Math.floor(y0 / BC); gy <= Math.floor(y1 / BC); gy++) {
    const a = GRID_B.get(gk(gx, gy)); if (!a) continue;
    for (const id of a) { const b = W_.blds[id]; if (b.seen === frameStamp) continue; b.seen = frameStamp; if (b.x1 < x0 || b.x0 > x1 || b.y1 < y0 || b.y0 > y1) continue; b.dd = (b.cx - cam.x) ** 2 + (b.cy - cam.y) ** 2; out.push(b); }
  }
  out.sort((a, b) => b.dd - a.dd);
  return out;
}
function shade(c, k) { let r, g, b; if (c[0] === '#') { const n = parseInt(c.slice(1), 16); r = (n >> 16) & 255; g = (n >> 8) & 255; b = n & 255; } else [r, g, b] = c.match(/\d+/g).map(Number); return `rgb(${clamp(r * k, 0, 255) | 0},${clamp(g * k, 0, 255) | 0},${clamp(b * k, 0, 255) | 0})`; }
const WALL = ['#cfc4b2', '#d9d0c2', '#c9b9a0', '#e0d6c6', '#bfb6aa'];
function drawShadows(list, night) {
  cx.fillStyle = night > .5 ? 'rgba(0,0,0,.08)' : 'rgba(40,30,20,.20)';
  const sx = .55, sy = .42;
  for (const b of list) {
    const p = b.p, n = b.n, k = Math.min(b.h, 40) * .45;
    cx.beginPath();
    for (let i = 0; i < n; i++) { const [a, c] = w2s(p[i * 2] + sx * k, p[i * 2 + 1] + sy * k); i ? cx.lineTo(a, c) : cx.moveTo(a, c); }
    cx.closePath(); cx.fill();
  }
}
function drawBuildings(list, nightK) {
  const hc = cam.hc;
  const roof = new Float32Array(64);
  for (const b of list) {
    const p = b.p, n = b.n, f = Math.min(b.h, hc * .7) / (hc - Math.min(b.h, hc * .7));
    const rp = n * 2 <= roof.length ? roof : new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { rp[i * 2] = p[i * 2] + (p[i * 2] - cam.x) * f; rp[i * 2 + 1] = p[i * 2 + 1] + (p[i * 2 + 1] - cam.y) * f; }
    const wcol = WALL[Math.floor(hash(Math.round(b.cx * 13)) * WALL.length)];
    for (let s = 0; s < 3; s++) {
      cx.beginPath(); let any = false;
      for (let i = 0; i < n; i++) {
        if (b.sh[i] !== s) continue;
        const j = (i + 1) % n;
        const ex = p[j * 2] - p[i * 2], ey = p[j * 2 + 1] - p[i * 2 + 1];
        const nx = b.sg * ey, ny = -b.sg * ex; const mx = (p[i * 2] + p[j * 2]) / 2, my = (p[i * 2 + 1] + p[j * 2 + 1]) / 2;
        if (nx * (cam.x - mx) + ny * (cam.y - my) <= 0) continue;
        const A = w2s(p[i * 2], p[i * 2 + 1]), B = w2s(p[j * 2], p[j * 2 + 1]), C = w2s(rp[j * 2], rp[j * 2 + 1]), D = w2s(rp[i * 2], rp[i * 2 + 1]);
        cx.moveTo(A[0], A[1]); cx.lineTo(B[0], B[1]); cx.lineTo(C[0], C[1]); cx.lineTo(D[0], D[1]); cx.closePath(); any = true;
      }
      if (any) { cx.fillStyle = shade(wcol, [.62, .8, .97][s] * (1 - nightK * .4)); cx.fill(); }
    }
    // windows (simple bands) on tall buildings when zoomed in
    cx.beginPath();
    for (let i = 0; i < n; i++) { const [a, c] = w2s(rp[i * 2], rp[i * 2 + 1]); i ? cx.lineTo(a, c) : cx.moveTo(a, c); }
    cx.closePath(); cx.fillStyle = shade(b.roof, 1 - nightK * .4); cx.fill();
    if (cam.z > 2) { cx.strokeStyle = 'rgba(0,0,0,.35)'; cx.lineWidth = 1.4; cx.stroke(); }
    if (b.h > 12 && cam.z > 3.5) { // roof box
      const s = Math.min(b.x1 - b.x0, b.y1 - b.y0) * .18; if (s > 1.2) { const rx = b.cx + (b.cx - cam.x) * f, ry = b.cy + (b.cy - cam.y) * f; const [a, c] = w2s(rx - s / 2, ry - s / 2); cx.fillStyle = shade(b.roof, .82 * (1 - nightK * .5)); cx.fillRect(a, c, s * cam.z, s * cam.z); }
    }
    if (nightK > .4 && b.h > 7 && b.t !== 5) { // lit windows glow on walls
      const lr = hash(Math.round(b.cx * 7 + b.cy)); if (lr > .35) { const [a, c] = w2s(b.cx + (b.cx - cam.x) * f * .5, b.cy + (b.cy - cam.y) * f * .5); cx.fillStyle = `rgba(255,214,140,${.18 * nightK})`; cx.fillRect(a - 3, c - 2, 6, 4); }
    }
  }
}
function drawCar(c, nightK) {
  const [sx, sy] = w2s(c.x, c.y), z = cam.z;
  if (sx < -80 || sy < -80 || sx > W + 80 || sy > H + 80) return;
  cx.save(); cx.translate(sx, sy); cx.rotate(c.a); cx.scale(z, z);
  const L = c.l, Wd = c.w;
  if (c.kind === 'scooter') { // electric kick scooter, top view
    cx.fillStyle = 'rgba(0,0,0,.25)'; rr(-L / 2 + .12, -.14, L, .34, .12); cx.fill();
    cx.fillStyle = '#1c1f24'; cx.beginPath(); cx.arc(-L / 2 + .14, 0, .14, 0, TAU); cx.arc(L / 2 - .14, 0, .14, 0, TAU); cx.fill();
    cx.fillStyle = c.col; rr(-L / 2 + .1, -.13, L * .72, .26, .1); cx.fill();
    cx.fillStyle = '#2a2d33'; cx.fillRect(L / 2 - .32, -.05, .22, .1); cx.fillRect(L / 2 - .2, -Wd / 2, .1, Wd);
    cx.fillStyle = '#fff'; cx.fillRect(L / 2 - .12, -.06, .08, .12);
    if (!c.driver) { cx.fillStyle = c.bat > 30 ? '#7CFC9A' : '#ffb020'; cx.fillRect(-L / 2 + .25, -.04, L * .45 * c.bat / 100, .08); }
    cx.restore(); return;
  }
  cx.fillStyle = 'rgba(0,0,0,.28)'; cx.fillRect(-L / 2 + .35, -Wd / 2 + .45, L, Wd);
  const body = c.hp <= 0 ? '#3a3a3a' : c.col;
  cx.fillStyle = body; rr(-L / 2, -Wd / 2, L, Wd, .45); cx.fill();
  cx.fillStyle = 'rgba(0,0,0,.25)'; rr(-L / 2, Wd / 2 - .22, L, .22, .1); cx.fill();
  if (c.kind === 'van' || c.kind === 'bus') {
    cx.fillStyle = shade(body, .88); rr(-L / 2 + .9, -Wd / 2 + .15, L - 1.3, Wd - .3, .3); cx.fill();
    cx.fillStyle = '#26303a'; rr(L / 2 - 1.05, -Wd / 2 + .2, .55, Wd - .4, .15); cx.fill();
    if (c.kind === 'van') { cx.fillStyle = '#222'; cx.font = 'bold 0.8px Montserrat'; cx.fillText('MARSHRUTKA', -L / 2 + 1, .3); }
  } else {
    cx.fillStyle = '#26303a'; rr(L * .12, -Wd / 2 + .2, L * .17, Wd - .4, .2); cx.fill();
    cx.fillStyle = '#2d3742'; rr(-L * .36, -Wd / 2 + .25, L * .12, Wd - .5, .2); cx.fill();
    cx.fillStyle = shade(body, 1.08); rr(-L * .24, -Wd / 2 + .22, L * .36, Wd - .44, .25); cx.fill();
  }
  if (c.kind === 'police') {
    const on = (performance.now() / 180 | 0) % 2;
    cx.fillStyle = '#1d4fa3'; cx.fillRect(-L / 2 + .3, -Wd / 2, L - .6, .28); cx.fillRect(-L / 2 + .3, Wd / 2 - .28, L - .6, .28);
    cx.fillStyle = on ? '#ff2a2a' : '#2a6dff'; cx.fillRect(-.25, -Wd / 2 + .3, .5, Wd / 2 - .3); cx.fillStyle = on ? '#2a6dff' : '#ff2a2a'; cx.fillRect(-.25, 0, .5, Wd / 2 - .3);
  }
  if (c.kind === 'taxi') { cx.fillStyle = '#f2c230'; cx.fillRect(-.35, -.45, .7, .9); }
  if (c.kind === 'prius') { // Homes in Georgia branded roof
    cx.fillStyle = '#032D6A'; rr(-L * .24, -Wd / 2 + .22, L * .36, Wd - .44, .25); cx.fill();
    cx.fillStyle = '#E3172D'; cx.fillRect(-L * .07 - .12, -.45, .24, .9); cx.fillRect(-L * .07 - .45, -.12, .9, .24);
  }
  if (c.kind === 'rival') { cx.fillStyle = '#ffffff'; cx.font = 'bold 0.7px Montserrat'; cx.textAlign = 'center'; cx.fillText('REALTY', -L * .06, .25); cx.textAlign = 'left'; }
  cx.fillStyle = nightK > .3 ? '#fff8d0' : '#f4f1e1'; cx.fillRect(L / 2 - .18, -Wd / 2 + .2, .18, .42); cx.fillRect(L / 2 - .18, Wd / 2 - .62, .18, .42);
  cx.fillStyle = c.brake || c.v < -0.3 ? '#ff2020' : '#8a1010'; cx.fillRect(-L / 2, -Wd / 2 + .2, .18, .4); cx.fillRect(-L / 2, Wd / 2 - .6, .18, .4);
  if (c.hp < 35 && c.hp > 0) { cx.fillStyle = 'rgba(60,60,60,.5)'; cx.beginPath(); cx.arc(L / 2 - .8 + Math.sin(performance.now() / 90) * .2, 0, .7, 0, TAU); cx.fill(); }
  cx.restore();
}
function rr(x, y, w, h, r) { cx.beginPath(); cx.moveTo(x + r, y); cx.arcTo(x + w, y, x + w, y + h, r); cx.arcTo(x + w, y + h, x, y + h, r); cx.arcTo(x, y + h, x, y, r); cx.arcTo(x, y, x + w, y, r); cx.closePath(); }
function drawPed(p, opts) {
  const [sx, sy] = w2s(p.x, p.y), z = cam.z;
  if (sx < -40 || sy < -40 || sx > W + 40 || sy > H + 40) return;
  cx.save(); cx.translate(sx, sy); cx.rotate(p.a); cx.scale(z, z);
  if (p.st === 'down') { cx.fillStyle = p.shirt; rr(-.8, -.3, 1.3, .6, .25); cx.fill(); cx.fillStyle = p.skin; cx.beginPath(); cx.arc(.65, 0, .2, 0, TAU); cx.fill(); cx.restore(); return; }
  const sw = Math.sin(p.ph) * .22;
  cx.fillStyle = 'rgba(0,0,0,.22)'; cx.beginPath(); cx.ellipse(.08, .1, .38, .34, 0, 0, TAU); cx.fill();
  cx.fillStyle = p.pants; cx.fillRect(sw - .12, -.17, .26, .12); cx.fillRect(-sw - .12, .05, .26, .12);
  cx.fillStyle = p.shirt; cx.beginPath(); cx.ellipse(0, 0, .2, .33, 0, 0, TAU); cx.fill();
  cx.fillStyle = p.skin; cx.beginPath(); cx.arc(-sw * .8 + .02, -.34, .075, 0, TAU); cx.arc(sw * .8 + .02, .34, .075, 0, TAU); cx.fill();
  if (opts && opts.accent) { cx.fillStyle = opts.accent; cx.fillRect(-.06, -.24, .12, .48); }
  cx.fillStyle = p.hair; cx.beginPath(); cx.arc(.02, 0, .15, 0, TAU); cx.fill();
  cx.fillStyle = p.skin; cx.beginPath(); cx.arc(.08, 0, .09, 0, TAU); cx.fill();
  if (opts && opts.cam) { cx.fillStyle = '#111'; cx.fillRect(.18, -.1, .14, .2); }
  if (opts && opts.phone) { cx.fillStyle = '#111'; cx.fillRect(.05, -.28, .1, .08); }
  cx.restore();
}
function drawNightLayer(nightK, lights) {
  if (nightK < .02) return;
  if (!drawNightLayer.c) drawNightLayer.c = document.createElement('canvas');
  const c = drawNightLayer.c; if (c.width !== Math.ceil(W / 2) || c.height !== Math.ceil(H / 2)) { c.width = Math.ceil(W / 2); c.height = Math.ceil(H / 2); }
  const g = c.getContext('2d');
  g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, c.width, c.height);
  g.fillStyle = `rgba(8,14,40,${.6 * nightK})`; g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'destination-out';
  for (const L of lights) {
    const [sx, sy] = w2s(L.x, L.y); const r = L.r * cam.z / 2; const x = sx / 2, y = sy / 2;
    if (x < -r || y < -r || x > c.width + r || y > c.height + r) continue;
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(0,0,0,${L.k})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  cx.drawImage(c, 0, 0, W, H);
}

/* ---------- audio ---------- */
let AC = null, eng = null, muted = false;
function audioInit() {
  if (AC) return; try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  const o = AC.createOscillator(), g = AC.createGain(), f = AC.createBiquadFilter();
  o.type = 'sawtooth'; o.frequency.value = 40; f.type = 'lowpass'; f.frequency.value = 400; g.gain.value = 0;
  o.connect(f); f.connect(g); g.connect(AC.destination); o.start(); eng = { o, g };
}
function beep(freq, dur, type = 'square', vol = .08, slide) {
  if (!AC || muted) return; const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.value = freq;
  if (slide) o.frequency.linearRampToValueAtTime(slide, AC.currentTime + dur);
  g.gain.setValueAtTime(vol, AC.currentTime); g.gain.exponentialRampToValueAtTime(.0001, AC.currentTime + dur); o.connect(g); g.connect(AC.destination); o.start(); o.stop(AC.currentTime + dur + .02);
}
function noise(dur, vol = .2) { if (!AC || muted) return; const b = AC.createBuffer(1, AC.sampleRate * dur, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length); const s = AC.createBufferSource(), g = AC.createGain(); g.gain.value = vol; s.buffer = b; s.connect(g); g.connect(AC.destination); s.start(); }
function hornAt(c) { if (!PL) return; const d = hyp(c.x - PL.x, c.y - PL.y); if (d < 60) beep(390 + Math.random() * 60, .35, 'square', .05 * (1 - d / 60)); }

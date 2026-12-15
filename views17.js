// MOLECULA n17, David Tibelashvili, Kai & Nova. OpenStreetMap contributors.
import THREE from './three128.js'
import {OSM} from './tbilisi17.js'
export function overview(canvas,ready,fail){
let width=0,height=0
const gl=canvas.getContext('webgl2',{antialias:true})||canvas.getContext('webgl',{antialias:true}),soft=!gl
const R=soft?software(canvas):new THREE.WebGLRenderer({canvas,context:gl,antialias:true})
if(!soft)R.setPixelRatio(Math.min(devicePixelRatio,1.5))
/* ---------- real Tbilisi from OpenStreetMap: streets, houses, the Kura, bridges, parks, squares — at true scale ----------
   The data (city_data.js, made by osm2game.py from the map export) is in game metres, north = -z, turned so that the first 160 m of
   Kote Afkhazi from Meidan lie on the game's own straight Afkhazi (x -37 → -196, z -21) with its deal buildings.
   The hand-made old town is no longer drawn; its toolkit stays (the game's own buildings use it), and its map functions are replaced here. */
const CITY = {B: [], R: [], A: [], W: [], T: [], P: [], grid: new Map(), rgrid: new Map(), CS: 24, root: null, chunks: new Map(), world: [], GN: [], GE: [], adj: []};
const cityName = i => (i >= 0 ? OSM.N[i] : '');
const C_AFK = {x0: -205, x1: 8, z0: -21 - 21.5, z1: -21 + 21.5};             /* the game's Afkhazi with its deal buildings */
const C_MEI = {x0: -40, x1: 6, z0: -31, z1: 17};                              /* the game's Meidan */
const inR = (x, z, r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1;
function cityDecode() {
  const P = f => { const a = new Float32Array(f.length); for (let i = 0; i < f.length; i++) a[i] = f[i] / 10; return a; };
  const bbox = p => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); } return {x0, z0, x1, z1}; };
  CITY.world = P(OSM.world);
  for (const [h, kind, n, f] of OSM.B) { const p = P(f), b = bbox(p); let cx = 0, cz = 0; for (let i = 0; i < p.length; i += 2) { cx += p[i]; cz += p[i + 1]; } cx /= p.length / 2; cz /= p.length / 2;
    let game = false; for (let i = 0; i < p.length && !game; i += 2) game = inR(p[i], p[i + 1], C_AFK) || inR(p[i], p[i + 1], C_MEI); if (inR(cx, cz, C_AFK) || inR(cx, cz, C_MEI)) game = true; if (game) continue;
    let area = 0; for (let i = 0, n2 = p.length / 2; i < n2; i++) { const j = (i + 1) % n2; area += p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1]; }
    CITY.B.push({p, h: h / 10, kind, n, cx, cz, bb: b, A: area / 2}); }
  for (const [k, w, fl, n, f] of OSM.R) { const p = P(f); let skip = true; for (let i = 0; i < p.length; i += 2) if (!(inR(p[i], p[i + 1], {x0: -203, x1: 4, z0: -21 - 9, z1: -21 + 9}))) skip = false; if (skip) continue; CITY.R.push({k, w: w / 10, fl, n, p, sw: k <= 2 ? 3.2 : k <= 4 ? 2.4 : k <= 5 ? 1.6 : 0}); }
  for (const [k, n, f] of OSM.A) CITY.A.push({k, n, p: P(f)});
  CITY.W = CITY.A.filter(a => a.k === 2);
  for (let i = 0; i < OSM.T.length; i += 2) CITY.T.push([OSM.T[i] / 10, OSM.T[i + 1] / 10]);
  for (const [x, z, k, n] of OSM.P) CITY.P.push({x: x / 10, z: z / 10, k: OSM.K[k], n: cityName(n)});
  /* spatial hashes: houses, and street segments (for "am I on a road / a bridge") */
  const CS = CITY.CS, key = (i, j) => i * 100003 + j, add = (m, x0, z0, x1, z1, v) => { for (let i = Math.floor(x0 / CS); i <= Math.floor(x1 / CS); i++) for (let j = Math.floor(z0 / CS); j <= Math.floor(z1 / CS); j++) { const k = key(i, j); let L = m.get(k); if (!L) m.set(k, L = []); L.push(v); } };
  CITY.key = key; CITY.B.forEach((b, i) => add(CITY.grid, b.bb.x0, b.bb.z0, b.bb.x1, b.bb.z1, b));
  for (const r of CITY.R) for (let i = 0; i + 3 < r.p.length; i += 2) { const s = {ax: r.p[i], az: r.p[i + 1], bx: r.p[i + 2], bz: r.p[i + 3], r}; const m = r.w / 2 + r.sw + 1; add(CITY.rgrid, Math.min(s.ax, s.bx) - m, Math.min(s.az, s.bz) - m, Math.max(s.ax, s.bx) + m, Math.max(s.az, s.bz) + m, s); }
  /* the street graph */
  for (let i = 0; i < OSM.GN.length; i += 2) CITY.GN.push([OSM.GN[i] / 10, OSM.GN[i + 1] / 10]);
  for (const [a, b, k, w, fl, mid] of OSM.GE) { const pts = [CITY.GN[a]]; for (let i = 0; i < mid.length; i += 2) pts.push([mid[i] / 10, mid[i + 1] / 10]); pts.push(CITY.GN[b]);
    if (pts.some(([x, z]) => inR(x, z, {x0: -205, x1: 8, z0: -21 - 12, z1: -21 + 12}) || inR(x, z, C_MEI))) continue;
    let L = 0; const cum = [0]; for (let i = 1; i < pts.length; i++) { L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); cum.push(L); }
    if (L < .5) continue; const e = {a, b, k, w: w / 10, ow: fl & 3 ? (fl & 2 ? -1 : 1) : 0, br: !!(fl & 4), pts, cum, L}; const id = CITY.GE.length; CITY.GE.push(e);
    (CITY.adj[a] = CITY.adj[a] || []).push(id); (CITY.adj[b] = CITY.adj[b] || []).push(id); }
}
const pip = (x, z, p) => { let c = false; for (let i = 0, n = p.length / 2, j = n - 1; i < n; j = i++) { const xi = p[i * 2], zi = p[i * 2 + 1], xj = p[j * 2], zj = p[j * 2 + 1]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
const segDist = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
function polyDist(x, z, p) { let d = 1e9; for (let i = 0, n = p.length / 2; i < n; i++) { const j = (i + 1) % n; d = Math.min(d, segDist(x, z, p[i * 2], p[i * 2 + 1], p[j * 2], p[j * 2 + 1])); } return d; }
function cityHouseAt(x, z, m) { const L = CITY.grid.get(CITY.key(Math.floor(x / CITY.CS), Math.floor(z / CITY.CS))); if (!L) return null; m = m || 0;
  for (const b of L) { if (b.kind === 4 || x < b.bb.x0 - m || x > b.bb.x1 + m || z < b.bb.z0 - m || z > b.bb.z1 + m) continue; if (pip(x, z, b.p) || (m > 0 && polyDist(x, z, b.p) < m)) return b; } return null; }
function cityRoadAt(x, z, test) { const L = CITY.rgrid.get(CITY.key(Math.floor(x / CITY.CS), Math.floor(z / CITY.CS))); if (!L) return null; for (const s of L) if (test(s.r) && segDist(x, z, s.ax, s.az, s.bx, s.bz) < (test.half ? test.half(s.r) : s.r.w / 2)) return s.r; return null; }
const cityWater = (x, z) => { for (const a of CITY.W) if (pip(x, z, a.p)) return true; return false; };
const cityBridge = (x, z) => { const t = r => !!(r.fl & 2); t.half = r => r.w / 2 + r.sw + .4; return cityRoadAt(x, z, t); };
const cityInWorld = (x, z) => pip(x, z, CITY.world);
function cityDrivable(x, z) { if (!CITY.R.length) return false; const t = r => r.k <= 6; t.half = r => r.w / 2 + .3; return !!cityRoadAt(x, z, t); }
/* replace the old town's map functions; keep its toolkit (the game's own buildings are made with it) */
function cityPatch(T) {
  cityDecode(); const TY = 2;
  T.ROOT = new THREE.Group(); T.kit.movers.length = 0; T.update = (dt, h) => cityUpdate(dt, h);
  T.groundY = (x, z) => TY + (cityWater(x, z) && !cityBridge(x, z) ? -3.2 : cityH(x, z)); T.H = T.groundY; T.AT = T.groundY;
  T.blockedAt = (x, z, m) => !!cityHouseAt(x, z, m || 0) || !cityInWorld(x, z);
  T.onBridge = (x, z) => !!cityBridge(x, z); T.onRoad = (x, z) => cityRoadAt(x, z, r => r.k <= 6); T.riverAt = (x, z) => cityWater(x, z);
  T.inSquare = (x, z) => inR(x, z, C_MEI); T.WX = x => x; T.UW = x => x; T.EX = 0; T.rc = () => 0; T.RW = 0; T.ROADS = []; T.HOUSES = []; T.FOOT = [];
}
const westBlocked = () => false;
const wLocked = (x, z) => CITY.world.length ? !cityInWorld(x, z) : false;
const wDrivable = (x, z) => cityDrivable(x, z);
/* ---------- drawing ---------- */
let CTEX = null;
function cityTex() { if (CTEX) return CTEX; const mk = (fn, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t; };
  const win = mk((g, w, h) => { g.fillStyle = '#f2efe8'; g.fillRect(0, 0, w, h); g.fillStyle = '#e4ddd0'; g.fillRect(w * .2 - 6, h * .16 - 6, w * .6 + 12, h * .62 + 12); g.fillStyle = '#2d3640'; g.fillRect(w * .2, h * .16, w * .6, h * .62); g.fillStyle = '#5d6b78'; g.fillRect(w * .2 + 4, h * .16 + 4, w * .28 - 6, h * .28); g.fillRect(w * .52 + 2, h * .16 + 4, w * .28 - 6, h * .28); g.fillStyle = '#efe9de'; g.fillRect(w * .49, h * .16, w * .02, h * .62); g.fillStyle = '#d6cfc2'; g.fillRect(w * .16, h * .78, w * .68, 7); g.fillRect(w * .18, h * .08, w * .64, 8); g.fillStyle = 'rgba(0,0,0,.07)'; g.fillRect(0, h - 6, w, 6); }, 128, 128);
  const shop = mk((g, w, h) => { g.fillStyle = '#e9e3d7'; g.fillRect(0, 0, w, h); g.fillStyle = '#1f2a33'; g.fillRect(w * .1, h * .24, w * .8, h * .76); g.fillStyle = '#3e4d59'; g.fillRect(w * .14, h * .28, w * .34, h * .5); g.fillRect(w * .52, h * .28, w * .34, h * .5); g.fillStyle = '#b8ad9a'; g.fillRect(w * .06, h * .14, w * .88, h * .1); g.fillStyle = 'rgba(242,194,123,.25)'; g.fillRect(w * .14, h * .55, w * .72, h * .2); }, 128, 128);
  const pave = mk((g, w, h) => { g.fillStyle = '#cfc8bb'; g.fillRect(0, 0, w, h); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = 196 + ((x * 7 + y * 13) % 5) * 5; g.fillStyle = `rgb(${v},${v - 6},${v - 16})`; g.fillRect(x * 32 + 1, y * 32 + 1, 30, 30); } }, 128, 128);
  const asph = mk((g, w, h) => { g.fillStyle = '#56595e'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const v = 60 + Math.random() * 60 | 0; g.fillStyle = `rgba(${v},${v},${v + 4},.55)`; g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); } }, 128, 128);
  const cobb = mk((g, w, h) => { g.fillStyle = '#6a635b'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const v = 112 + Math.random() * 28 | 0; g.fillStyle = `rgb(${v},${v - 6},${v - 14})`; g.beginPath(); g.ellipse(x * 16 + (y % 2) * 8 + 8, y * 16 + 8, 7, 6.5, 0, 0, 7); g.fill(); } }, 128, 128);
  const ground = mk((g, w, h) => { g.fillStyle = '#c9c3b8'; g.fillRect(0, 0, w, h); for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { g.fillStyle = (x + y) % 2 ? '#c4beb2' : '#ccc6bb'; g.fillRect(x * 64 + 1, y * 64 + 1, 62, 62); } for (let i = 0; i < 1400; i++) { const v = 170 + Math.random() * 40 | 0; g.fillStyle = `rgba(${v},${v - 6},${v - 14},.3)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }, 128, 128);
  const grass = mk((g, w, h) => { g.fillStyle = '#6f9a4c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2400; i++) { const v = Math.random(); g.fillStyle = v < .5 ? 'rgba(90,130,60,.5)' : 'rgba(140,175,95,.45)'; g.fillRect(Math.random() * w, Math.random() * h, 1.5, 3); } }, 128, 128);
  const old = mk((g, w, h) => { g.fillStyle = '#f1ebe0'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a3036'; g.fillRect(w * .3, h * .1, w * .4, h * .62); g.fillStyle = '#4f5a64'; g.fillRect(w * .32, h * .12, w * .17, h * .3); g.fillRect(w * .51, h * .12, w * .17, h * .3);
    g.fillStyle = '#7a4e2c'; g.fillRect(w * .16, h * .1, w * .12, h * .62); g.fillRect(w * .72, h * .1, w * .12, h * .62); g.fillStyle = 'rgba(0,0,0,.25)'; for (let y = h * .12; y < h * .7; y += 6) { g.fillRect(w * .17, y, w * .1, 2); g.fillRect(w * .73, y, w * .1, 2); }
    g.fillStyle = '#6b4428'; g.fillRect(0, h * .74, w, h * .05); g.fillRect(0, h * .94, w, h * .06); for (let x = 2; x < w; x += 9) g.fillRect(x, h * .78, 3, h * .17); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, h * .99, w, 2); }, 128, 128);
  const brick = mk((g, w, h) => { g.fillStyle = '#9a5a40'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) for (let x = (y / 8 % 2) * 8; x < w; x += 16) { const v = Math.random() * 30 | 0; g.fillStyle = `rgb(${150 + v},${82 + v / 2},${58 + v / 3})`; g.fillRect(x + 1, y + 1, 14, 6); }
    g.fillStyle = '#1f262c'; g.fillRect(w * .3, h * .14, w * .4, h * .6); g.fillStyle = '#4a5560'; g.fillRect(w * .33, h * .17, w * .15, h * .26); g.fillRect(w * .52, h * .17, w * .15, h * .26); g.fillStyle = '#b07a5a'; g.beginPath(); g.arc(w * .5, h * .14, w * .2, Math.PI, 0); g.fill(); }, 128, 128);
  const classic = mk((g, w, h) => { g.fillStyle = '#f3eee4'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(0, 0, w * .1, h); g.fillRect(w * .9, 0, w * .1, h); g.fillStyle = '#e2d9c8'; g.fillRect(w * .22, h * .06, w * .56, 10); g.beginPath(); g.moveTo(w * .2, h * .06); g.lineTo(w * .5, 0); g.lineTo(w * .8, h * .06); g.fill();
    g.fillStyle = '#26303a'; g.fillRect(w * .28, h * .14, w * .44, h * .66); g.fillStyle = '#5b6875'; g.fillRect(w * .3, h * .16, w * .19, h * .3); g.fillRect(w * .51, h * .16, w * .19, h * .3); g.fillStyle = '#d9cfbd'; g.fillRect(w * .24, h * .8, w * .52, 6); g.fillStyle = '#3a3c40'; for (let x = w * .26; x < w * .74; x += 6) g.fillRect(x, h * .83, 2, h * .1); g.fillRect(w * .24, h * .83, w * .52, 2); }, 128, 128);
  return CTEX = {win, shop, pave, asph, cobb, ground, grass, old, brick, classic}; }
/* geometry buckets per chunk of the city (frustum culling works per chunk) */
const CCH = 220;
function cBucket(x, z, name) { const k = Math.floor(x / CCH) + ':' + Math.floor(z / CCH); let c = CITY.chunks.get(k); if (!c) CITY.chunks.set(k, c = {b: {}}); return c.b[name] || (c.b[name] = {pos: [], uv: [], col: [], nor: []}); }
const tri = (B, a, b, c, uvA, uvB, uvC, col) => { B.pos.push(...a, ...b, ...c); if (uvA) B.uv.push(...uvA, ...uvB, ...uvC); if (col) for (let i = 0; i < 3; i++) B.col.push(col.r, col.g, col.b); };
const PAL = [0xe8dcc6, 0xd9c6a6, 0xe6d3b8, 0xcfc3b0, 0xeae4d8, 0xd8b89a, 0xc9b8a0, 0xe0a878, 0xa9c2ae, 0xe6c47e, 0xd49a8e, 0x9fb6cc, 0xeadcc0, 0xc98f6a, 0xb7c99a, 0xd7b9d6].map(c => new THREE.Color(c));
const PALO = [0xe8d2b0, 0xd9b48f, 0xc9a07a, 0xe3c9a2, 0xb9cbb8, 0xd5b3a1, 0xefe2c8, 0xc8b6a0, 0xa9b8c4].map(c => new THREE.Color(c)), PALG = [0xefe6d4, 0xe8dcc3, 0xe4d6bd, 0xdcd2c2, 0xeee9df, 0xe2cfae].map(c => new THREE.Color(c));
const ROOFO = [0x9a5a3c, 0x8c4a32, 0x7f6a5a, 0x6f7a7f, 0x5f6e5a, 0xa86a44].map(c => new THREE.Color(c));
const ROOFC = [0x6a6763, 0x5f5a55, 0x7a4a3a, 0x8a5a44, 0x4f6a5a, 0x707478].map(c => new THREE.Color(c));
const hsh = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };
/* relief: the city lies in the Kura valley; to the south the ground climbs to Narikala, Sololaki ridge and Mtatsminda. The foot of the slopes follows the edge of the woods on the map */
const HILL = [[-2800, 1300], [-1800, 1303], [-1700, 1192], [-1600, 1139], [-1500, 822], [-1400, 776], [-1300, 512], [-1200, 507], [-1100, 448], [-1000, 447], [-900, 387], [-800, 352], [-700, 306], [-600, 255], [-500, 200], [-400, 150], [-300, 105], [-200, 70], [-100, 58], [0, 62], [100, 160], [200, 300], [300, 281], [400, 289], [500, 352], [600, 400], [800, 410], [1000, 380], [1800, 380]];
function hillEdge(x) { for (let i = 1; i < HILL.length; i++) if (x <= HILL[i][0]) { const [x0, z0] = HILL[i - 1], [x1, z1] = HILL[i], k = (x - x0) / (x1 - x0), s = k * k * (3 - 2 * k); return z0 + (z1 - z0) * s; } return HILL[HILL.length - 1][1]; }
const cityH = (x, z) => { const d = z - hillEdge(x) + 45; return d <= 0 ? 0 : 230 * (1 - Math.exp(-d / 360)) * Math.min(1, d / 60); };
const OLDT = (x, z) => x > -980 && x < 380 && z > -170 && z < 330;   /* Old Town, Sololaki, Abanotubani: low houses, pitched tin and tile roofs, wooden balconies */
function cityHouses() {
  const nearMain = (x, z, kk, m) => { const t = r => r.k <= kk; t.half = r => r.w / 2 + r.sw + m; return !!cityRoadAt(x, z, t); };
  for (const b of CITY.B) { const p = b.p, n = p.length / 2, A = Math.abs(b.A), r1 = hsh(b.cx, b.cz), r2 = hsh(b.cz, b.cx), old = OLDT(b.cx, b.cz); if (b.kind === 1 && Math.hypot(b.cx - 145, b.cz + 91) < 16) { CITY.metekhi = b; continue; } if (Math.hypot(b.cx + 740.6, b.cz + 187.4) < 8 && Math.abs(b.A) < 200) continue;
    let H = b.h; if (!H) { const fl = A < 45 ? 1 : A < 140 ? 2 + (r1 < .5 ? 0 : 1) : A < 450 ? (old ? 2 : 3) + Math.floor(r1 * 3) : (old ? 3 : 5) + Math.floor(r1 * (old ? 2 : 4)); H = fl * 3.3 + 1.1; }
    if (b.kind === 4) H = Math.min(H, 4); if (b.kind === 2) H = Math.min(H, 6);
    let y0 = 1e9, yMax = -1e9; for (let i = 0; i < n; i++) { const h = cityH(p[i * 2], p[i * 2 + 1]); y0 = Math.min(y0, h); yMax = Math.max(yMax, h); }
    b.H = H; b.y0 = y0; const Ht = y0 + H, grand = !old && H > 11 && nearMain(b.cx, b.cz, 2, 10), shopBand = H > 7 && nearMain(b.cx, b.cz, 3, 9), ccw = b.A > 0;
    const brick = old && r2 < .18, col = brick ? new THREE.Color(0xffffff) : grand ? PALG[Math.floor(r2 * PALG.length)] : old ? PALO[Math.floor(r2 * PALO.length)] : PAL[Math.floor(r2 * PAL.length)];
    const upTex = b.kind === 1 || b.kind === 2 ? 'stone' : brick ? 'brick' : grand ? 'classic' : old && r1 < .7 ? 'old' : 'wall', H0 = H > 7 ? 4 : H;
    const W1 = cBucket(b.cx, b.cz, upTex), W0 = cBucket(b.cx, b.cz, shopBand && !brick && b.kind !== 1 ? 'shop' : upTex); let u = 0;
    for (let i = 0; i < n; i++) { let j = (i + 1) % n; let ax = p[i * 2], az = p[i * 2 + 1], bx = p[j * 2], bz = p[j * 2 + 1]; if (ccw) { [ax, bx] = [bx, ax]; [az, bz] = [bz, az]; } const L = Math.hypot(bx - ax, bz - az), u1 = u + L / 3.4;
      const quad = (B, ya, yb, v0, v1) => { tri(B, [ax, ya, az], [bx, ya, bz], [bx, yb, bz], [u, v0], [u1, v0], [u1, v1], col); tri(B, [ax, ya, az], [bx, yb, bz], [ax, yb, az], [u, v0], [u1, v1], [u, v1], col); };
      quad(W0, y0 - .6 - (yMax - y0), y0 + H0, 0, H0 / 3.4); if (H > H0) quad(W1, y0 + H0, Ht, 0, (H - H0) / 3.3); u = u1; }
    /* the roof: in the old town a low hipped roof of tin or tile rises to the middle; elsewhere flat */
    const pitched = old && H < 15 && A < 900 && b.kind === 0, RB = cBucket(b.cx, b.cz, 'roof'), rc = b.kind === 1 ? new THREE.Color(0x8a8f86) : pitched ? ROOFO[Math.floor(r1 * ROOFO.length)] : ROOFC[Math.floor(r1 * ROOFC.length)];
    if (pitched) { const rh = Math.min(3.2, Math.sqrt(A) * .18); for (let i = 0; i < n; i++) { const j = (i + 1) % n; let ax = p[i * 2], az = p[i * 2 + 1], bx = p[j * 2], bz = p[j * 2 + 1]; if (ccw) { [ax, bx] = [bx, ax]; [az, bz] = [bz, az]; } tri(RB, [ax, Ht, az], [bx, Ht, bz], [b.cx, Ht + rh, b.cz], null, null, null, rc); } }
    else { const contour = []; for (let i = 0; i < n; i++) contour.push(new THREE.Vector2(p[i * 2], p[i * 2 + 1])); let faces; try { faces = THREE.ShapeUtils.triangulateShape(contour, []); } catch (e) { faces = []; }
      for (const [a, c2, d] of faces) { let A1 = contour[a], B1 = contour[c2], C1 = contour[d]; const cr = (B1.y - A1.y) * (C1.x - A1.x) - (B1.x - A1.x) * (C1.y - A1.y); if (cr < 0) [B1, C1] = [C1, B1]; tri(RB, [A1.x, Ht, A1.y], [B1.x, Ht, B1.y], [C1.x, Ht, C1.y], null, null, null, rc); } }
    /* a Georgian church gets a drum and a cone over its middle */
    if (b.kind === 1 && A > 60) { const r = Math.min(4.5, Math.sqrt(A) * .16), D = cBucket(b.cx, b.cz, 'dome'), seg = 12, h0 = Ht, h1 = Ht + r * 1.6, h2 = h1 + r * 1.7;
      for (let s = 0; s < seg; s++) { const a0 = s / seg * Math.PI * 2, a1 = (s + 1) / seg * Math.PI * 2, x0 = b.cx + Math.cos(a0) * r, z0 = b.cz + Math.sin(a0) * r, x1 = b.cx + Math.cos(a1) * r, z1 = b.cz + Math.sin(a1) * r;
        tri(D, [x0, h0, z0], [x1, h1, z1], [x1, h0, z1], null, null, null, new THREE.Color(0xcfc6b4)); tri(D, [x0, h0, z0], [x0, h1, z0], [x1, h1, z1], null, null, null, new THREE.Color(0xcfc6b4)); tri(D, [x0, h1, z0], [b.cx, h2, b.cz], [x1, h1, z1], null, null, null, new THREE.Color(0x707a72)); } } }
}
/* a ribbon along a polyline (miter joins), for streets, pavements and markings */
function ribbon(B, p, hw, y, uScale, col, off) {
  const n = p.length / 2; if (n < 2) return; off = off || 0; let u = 0; const L = [], R = [];
  for (let i = 0; i < n; i++) { const px = p[i * 2], pz = p[i * 2 + 1]; let nx = 0, nz = 0;
    if (i > 0) { const dx = px - p[i * 2 - 2], dz = pz - p[i * 2 - 1], l = Math.hypot(dx, dz) || 1; nx += -dz / l; nz += dx / l; }
    if (i < n - 1) { const dx = p[i * 2 + 2] - px, dz = p[i * 2 + 3] - pz, l = Math.hypot(dx, dz) || 1; nx += -dz / l; nz += dx / l; }
    const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; let m = 1; if (i > 0 && i < n - 1) { const dx = p[i * 2 + 2] - px, dz = p[i * 2 + 3] - pz, ll = Math.hypot(dx, dz) || 1; m = Math.min(2.2, 1 / Math.max(.3, Math.abs(nx * -dz / ll + nz * dx / ll))); }
    const gh0 = cityH(px, pz), gh = gh0 > .3 ? gh0 + .22 : gh0; L.push([px + nx * (off + hw * m), pz + nz * (off + hw * m), gh]); R.push([px + nx * (off - hw * m), pz + nz * (off - hw * m), gh]); }
  for (let i = 0; i < n - 1; i++) { const seg = Math.hypot(p[i * 2 + 2] - p[i * 2], p[i * 2 + 3] - p[i * 2 + 1]), u1 = u + seg / uScale, a = L[i], b = L[i + 1], c = R[i + 1], d = R[i];
    const V = 2 * hw / uScale; tri(B, [d[0], y + d[2], d[1]], [b[0], y + b[2], b[1]], [c[0], y + c[2], c[1]], [u, 0], [u1, V], [u1, 0], col); tri(B, [d[0], y + d[2], d[1]], [a[0], y + a[2], a[1]], [b[0], y + b[2], b[1]], [u, 0], [u, V], [u1, V], col); u = u1; }
}
function dashes(B, p, hw, y, on, off, offs) { const n = p.length / 2; let carry = 0; for (let i = 0; i < n - 1; i++) { const ax = p[i * 2], az = p[i * 2 + 1], bx = p[i * 2 + 2], bz = p[i * 2 + 3], L = Math.hypot(bx - ax, bz - az); if (L < .1) continue; const ux = (bx - ax) / L, uz = (bz - az) / L;
  for (let t = carry; t < L; t += on + off) { const t1 = Math.min(L, t + on), q = [ax + ux * t, az + uz * t, ax + ux * t1, az + uz * t1]; ribbon(B, q, hw, y, 1, null, offs || 0); } carry = ((carry - L) % (on + off) + on + off) % (on + off); } }
function cityStreets() {
  for (const r of CITY.R) { const p = r.p, mx = p[0], mz = p[1], br = r.fl & 2;
    if (r.k <= 6) { if (r.sw) ribbon(cBucket(mx, mz, 'pave'), p, r.w / 2 + r.sw, br ? .04 : .03, 2.4); ribbon(cBucket(mx, mz, r.fl & 4 ? 'cobb' : 'asph'), p, r.w / 2, br ? .07 : .06, r.fl & 4 ? 1.1 : 6);
      if (r.k <= 5 && !(r.fl & 1) && r.w >= 6) dashes(cBucket(mx, mz, r.k <= 2 ? 'yel' : 'line'), p, .07, .08, 3, 4); if (r.k <= 3) for (const s of [-1, 1]) ribbon(cBucket(mx, mz, 'line'), p, .06, .08, 1, null, s * (r.w / 2 - .35)); }
    else if (cityH(mx, mz) > 2.5 || cityH(p[p.length - 2], p[p.length - 1]) > 2.5) ribbon(cBucket(mx, mz, r.k === 9 ? 'steps' : 'trail'), p, Math.min(r.w / 2, .9), .05, 2.4);
    else ribbon(cBucket(mx, mz, r.k === 9 ? 'steps' : r.k === 7 ? 'cobb' : 'pave'), p, r.w / 2, r.k === 7 ? .045 : .04, r.k === 7 ? 1.1 : 2.4);
    /* a bridge: a deck with sides and rails, piers down into the water */
    if (br) { const S = cBucket(mx, mz, 'bridge'), hw = r.w / 2 + r.sw + .2; for (const s of [-1, 1]) { const q = []; ribbonSide(S, p, hw * s, -1.1, 1.05); }
      for (let i = 0; i < p.length / 2 - 1; i++) { const ax = p[i * 2], az = p[i * 2 + 1], bx = p[i * 2 + 2], bz = p[i * 2 + 3], L = Math.hypot(bx - ax, bz - az); for (let t = 12; t < L; t += 26) { const x = ax + (bx - ax) * t / L, z = az + (bz - az) * t / L; if (cityWater(x, z)) cityPier(cBucket(x, z, 'bridge'), x, z, Math.min(2, hw * .5)); } } } }
}
function ribbonSide(B, p, off, y0, y1) { const n = p.length / 2; for (let i = 0; i < n - 1; i++) { const ax = p[i * 2], az = p[i * 2 + 1], bx = p[i * 2 + 2], bz = p[i * 2 + 3], L = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / L * off, nz = (bx - ax) / L * off;
  const a = [ax + nx, az + nz], b = [bx + nx, bz + nz]; tri(B, [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]]); tri(B, [a[0], y0, a[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]); tri(B, [b[0], y0, b[1]], [a[0], y0, a[1]], [b[0], y1, b[1]]); tri(B, [b[0], y1, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]]); } }
function cityPier(B, x, z, r) { for (let s = 0; s < 8; s++) { const a0 = s / 8 * Math.PI * 2, a1 = (s + 1) / 8 * Math.PI * 2, x0 = x + Math.cos(a0) * r, z0 = z + Math.sin(a0) * r, x1 = x + Math.cos(a1) * r, z1 = z + Math.sin(a1) * r; tri(B, [x0, -5, z0], [x0, -1, z0], [x1, -1, z1]); tri(B, [x0, -5, z0], [x1, -1, z1], [x1, -5, z1]); } }
/* the ground: one sheet over the whole map with the river cut out; the river 3 m below with stone walls; parks, squares and parking on top */
function cityGround() {
  const T = cityTex(), toV = p => { const v = []; for (let i = 0; i < p.length; i += 2) v.push(new THREE.Vector2(p[i], -p[i + 1])); return v; };
  const shape = new THREE.Shape(toV(CITY.world)); for (const w of CITY.W) if (Math.abs(polyArea(w.p)) > 2000) shape.holes.push(new THREE.Path(toV(w.p)));
  const gg = new THREE.ShapeGeometry(shape); gg.rotateX(-Math.PI / 2); const uv = gg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 7, uv.getY(i) / 7);
  const gm = new THREE.Mesh(gg, new THREE.MeshLambertMaterial({map: T.ground, color: 0xe4ded4, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2})); gm.receiveShadow = true; CITY.root.add(gm);
  const far = new THREE.Mesh(new THREE.PlaneGeometry(12000, 12000), new THREE.MeshLambertMaterial({color: 0x8a8c78})); far.rotation.x = -Math.PI / 2; far.position.y = -6; CITY.root.add(far);
  const wm = new THREE.MeshPhongMaterial({color: 0x4f7f8c, shininess: 80, specular: 0x9fbfcf, transparent: true, opacity: .92}), wallB = {pos: []};
  for (const w of CITY.W) { const big = Math.abs(polyArea(w.p)) > 2000, s = new THREE.Shape(toV(w.p)), g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); g.translate(0, big ? .018 : .04, 0); const m = new THREE.Mesh(g, wm); m.receiveShadow = true; CITY.root.add(m); CITY.waterM = wm;
    if (big) for (let i = 0, n = w.p.length / 2; i < n; i++) { const j = (i + 1) % n, ax = w.p[i * 2], az = w.p[i * 2 + 1], bx = w.p[j * 2], bz = w.p[j * 2 + 1]; tri(wallB, [ax, -3.6, az], [bx, -3.6, bz], [bx, .05, bz]); tri(wallB, [ax, -3.6, az], [bx, .05, bz], [ax, .05, az]); tri(wallB, [bx, -3.6, bz], [ax, -3.6, az], [bx, .05, bz]); tri(wallB, [bx, .05, bz], [ax, -3.6, az], [ax, .05, az]);
      const mx = (ax + bx) / 2, mz = (az + bz) / 2; if (!cityBridge(mx, mz)) { const P2 = cBucket(mx, mz, 'parapet'); for (const [y0, y1] of [[.05, .95]]) { tri(P2, [ax, y0, az], [bx, y0, bz], [bx, y1, bz]); tri(P2, [ax, y0, az], [bx, y1, bz], [ax, y1, az]); tri(P2, [bx, y0, bz], [ax, y0, az], [bx, y1, bz]); tri(P2, [bx, y1, bz], [ax, y0, az], [ax, y1, az]); } } } }
  flushB(wallB, new THREE.MeshLambertMaterial({color: 0x9c9384}), CITY.root);
  const GC = {0: 0x7da35a, 1: 0x6f9a4c, 5: 0x5d8743, 6: 0x86a866}, PC = {3: 0xd6cfc1, 4: 0xbab4a8};
  for (const a of CITY.A) { if (a.k === 2) continue; let faces; const v = []; for (let i = 0; i < a.p.length; i += 2) v.push(new THREE.Vector2(a.p[i], a.p[i + 1])); try { faces = THREE.ShapeUtils.triangulateShape(v, []); } catch (e) { continue; }
    let cx = 0, cz = 0; v.forEach(q => { cx += q.x; cz += q.y; }); cx /= v.length; cz /= v.length; if (cityH(cx, cz) > .4) continue; const green = a.k in GC, B = cBucket(cx, cz, green ? 'grass' : 'square'), y = green ? .025 : .02, col = new THREE.Color(green ? GC[a.k] : PC[a.k] || 0xd6cfc1);
    for (const [i, j, k] of faces) { let A1 = v[i], B1 = v[j], C1 = v[k]; if ((B1.y - A1.y) * (C1.x - A1.x) - (B1.x - A1.x) * (C1.y - A1.y) < 0) [B1, C1] = [C1, B1]; tri(B, [A1.x, y, A1.y], [B1.x, y, B1.y], [C1.x, y, C1.y], [A1.x / 4, A1.y / 4], [B1.x / 4, B1.y / 4], [C1.x / 4, C1.y / 4], col); } }
  /* the game's own Afkhazi carriageway, its pavements, and Meidan */
  const afk = cBucket(-100, -21, 'asph'), pv = cBucket(-100, -21, 'pave'); ribbon(afk, [-203, -21, 8, -21], AFK_HW, .06, 6); ribbon(pv, [-203, -21, 8, -21], ZFN + 21 - .2 + 0, .03, 2.4);
  { const M = cBucket(-18, -7, 'mcob'), q = [[-39, -29], [3, -29], [3, 15], [-39, 15]], uv = ([x, z]) => [x / 1.1, z / 1.1]; tri(M, [q[0][0], .035, q[0][1]], [q[2][0], .035, q[2][1]], [q[1][0], .035, q[1][1]], uv(q[0]), uv(q[2]), uv(q[1])); tri(M, [q[0][0], .035, q[0][1]], [q[3][0], .035, q[3][1]], [q[2][0], .035, q[2][1]], uv(q[0]), uv(q[3]), uv(q[2])); }
}
const polyArea = p => { let a = 0; for (let i = 0, n = p.length / 2; i < n; i++) { const j = (i + 1) % n; a += p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1]; } return a / 2; };
function flushB(B, mat, parent, cast) { if (!B.pos.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3)); if (B.uv && B.uv.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2)); if (B.col && B.col.length) g.setAttribute('color', new THREE.Float32BufferAttribute(B.col, 3)); g.computeVertexNormals(); g.computeBoundingSphere();
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = !!cast; if (!cast) m.userData.noCast = 1; parent.add(m); return m; }
/* trees: the map's own trees and tree rows, plane trees along the big streets, and trees in the parks — instanced per chunk */
function cityTrees() {
  const pts = CITY.T.slice(); for (const r of CITY.R) if (r.k <= 3 && !(r.fl & 2)) { const p = r.p; for (let i = 0; i < p.length / 2 - 1; i++) { const ax = p[i * 2], az = p[i * 2 + 1], bx = p[i * 2 + 2], bz = p[i * 2 + 3], L = Math.hypot(bx - ax, bz - az); if (L < 1) continue; const nx = -(bz - az) / L, nz = (bx - ax) / L;
    for (let t = 6; t < L - 4; t += r.k <= 2 ? 10 : 13) for (const s of [-1, 1]) { const o = r.w / 2 + Math.max(1, r.sw * .45), x = ax + (bx - ax) * t / L + nx * o * s, z = az + (bz - az) * t / L + nz * o * s; if (!cityHouseAt(x, z, .6) && !cityWater(x, z) && !cityRoadAt(x, z, q => q.k <= 6 && q !== r)) { pts.push([x, z]); if (r.k <= 2) (CITY.bigT = CITY.bigT || new Set()).add(Math.round(x) + ':' + Math.round(z)); } } } }
  for (const a of CITY.A) if (a.k === 1 || a.k === 5) { const ar = Math.abs(polyArea(a.p)), n = Math.min(80, Math.floor(ar / (a.k === 5 ? 90 : 160))); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < a.p.length; i += 2) { x0 = Math.min(x0, a.p[i]); x1 = Math.max(x1, a.p[i]); z0 = Math.min(z0, a.p[i + 1]); z1 = Math.max(z1, a.p[i + 1]); }
    for (let k = 0, tries = 0; k < n && tries < n * 4; tries++) { const x = x0 + hsh(tries, x0) * (x1 - x0), z = z0 + hsh(z0, tries) * (z1 - z0); if (pip(x, z, a.p) && !cityRoadAt(x, z, () => true) && !cityHouseAt(x, z, 1)) { pts.push([x, z]); k++; } } }
  const k0 = q => Math.floor(q[0] / CCH) + ':' + Math.floor(q[1] / CCH); const by = new Map(); for (const [x, z] of pts) { if (inR(x, z, C_AFK) || inR(x, z, C_MEI)) continue; const k = Math.floor(x / CCH) + ':' + Math.floor(z / CCH); if (!CITY.chunks.has(k)) CITY.chunks.set(k, {b: null, g: (() => { const g = new THREE.Group(); g.userData.chunk = k; CITY.root.add(g); return g; })()}); if (!by.has(k)) by.set(k, []); by.get(k).push([x, z]); }
  const trunkG = new THREE.CylinderGeometry(.16, .27, 6, 6); trunkG.translate(0, 3, 0); const crownG = new THREE.IcosahedronGeometry(2.6, 1); crownG.scale(1.1, .8, 1.1); crownG.translate(0, 7, 0);
  const tm = new THREE.MeshLambertMaterial({color: 0x6e5d4b}), cm = new THREE.MeshLambertMaterial({color: 0x6f9447}), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Pv = new THREE.Vector3(), Cc = new THREE.Color();
  for (const L of by.values()) { const t1 = new THREE.InstancedMesh(trunkG, tm, L.length), c1 = new THREE.InstancedMesh(crownG, cm, L.length);
    L.forEach(([x, z], i) => { const s = (.75 + hsh(x, z) * .5) * (CITY.bigT && CITY.bigT.has(Math.round(x) + ':' + Math.round(z)) ? 1.55 : 1); S.set(s, s, s); Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), hsh(z, x) * 6.28); Pv.set(x, cityH(x, z) - .1, z); M.compose(Pv, Q, S); t1.setMatrixAt(i, M); c1.setMatrixAt(i, M); Cc.setHSL(.24 + hsh(x, z) * .06, .38, .32 + hsh(z, x) * .1); c1.setColorAt(i, Cc); });
    const ch = CITY.chunks.get(k0(L[0])); for (const m of [t1, c1]) { m.castShadow = m === c1; m.receiveShadow = true; m.frustumCulled = false; (ch && ch.g ? ch.g : CITY.root).add(m); }
    L.forEach(([x, z]) => { /* a tree trunk is solid */ CITY.trees = CITY.trees || []; CITY.trees.push([x, z]); }); }
}
/* street lamps along the drivable streets */
function cityLamps() { const P = {pos: []}, Hd = {pos: []}; for (const r of CITY.R) if (r.k <= 4 && !(r.fl & 2) && r.sw) { const p = r.p; for (let i = 0; i < p.length / 2 - 1; i++) { const ax = p[i * 2], az = p[i * 2 + 1], bx = p[i * 2 + 2], bz = p[i * 2 + 3], L = Math.hypot(bx - ax, bz - az); if (L < 8) continue; const nx = -(bz - az) / L, nz = (bx - ax) / L;
    for (let t = 9; t < L - 4; t += 28) { const s = (Math.floor(t / 28) % 2) ? 1 : -1, o = r.w / 2 + .5, x = ax + (bx - ax) * t / L + nx * o * s, z = az + (bz - az) * t / L + nz * o * s; if (cityHouseAt(x, z, .3) || inR(x, z, C_AFK)) continue; const gy = cityH(x, z); const B = cBucket(x, z, 'lamp'), Hh = cBucket(x, z, 'bulb');
      for (let k = 0; k < 4; k++) { const a0 = k / 4 * 6.28, a1 = (k + 1) / 4 * 6.28, r0 = .07; tri(B, [x + Math.cos(a0) * r0, gy, z + Math.sin(a0) * r0], [x + Math.cos(a1) * r0, gy + 5.4, z + Math.sin(a1) * r0], [x + Math.cos(a1) * r0, gy, z + Math.sin(a1) * r0]); tri(B, [x + Math.cos(a0) * r0, gy, z + Math.sin(a0) * r0], [x + Math.cos(a0) * r0, gy + 5.4, z + Math.sin(a0) * r0], [x + Math.cos(a1) * r0, gy + 5.4, z + Math.sin(a1) * r0]); }
      const hx = x - nx * s * .9, hz = z - nz * s * .9; for (let k = 0; k < 6; k++) { const a0 = k / 6 * 6.28, a1 = (k + 1) / 6 * 6.28; tri(Hh, [hx, gy + 5.55, hz], [hx + Math.cos(a1) * .32, gy + 5.35, hz + Math.sin(a1) * .32], [hx + Math.cos(a0) * .32, gy + 5.35, hz + Math.sin(a0) * .32]); tri(Hh, [hx, gy + 5.2, hz], [hx + Math.cos(a0) * .32, gy + 5.35, hz + Math.sin(a0) * .32], [hx + Math.cos(a1) * .32, gy + 5.35, hz + Math.sin(a1) * .32]); } } } } }
function cityBuild() {
  if (!TOWN || !CITY.R.length || CITY.root) return; CITY.root = new THREE.Group(); scene.add(CITY.root); const T = cityTex();
  cityGround(); cityHills(); cityHouses(); cityStreets(); cityLamps(); citySky(); cityPeace(); cityFreedom(); try { cityLandmarks(); } catch (e) { console.warn('landmarks', e); }
  const MAT = {wall: new THREE.MeshLambertMaterial({map: T.win, vertexColors: true}), old: new THREE.MeshLambertMaterial({map: T.old, vertexColors: true}), brick: new THREE.MeshLambertMaterial({map: T.brick, vertexColors: true}), classic: new THREE.MeshLambertMaterial({map: T.classic, vertexColors: true}), hill: new THREE.MeshLambertMaterial({map: T.grass, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1}), shop: new THREE.MeshLambertMaterial({map: T.shop, vertexColors: true}), stone: new THREE.MeshLambertMaterial({color: 0xd9d2c2}), roof: new THREE.MeshLambertMaterial({vertexColors: true}), dome: new THREE.MeshLambertMaterial({vertexColors: true}),
    pave: new THREE.MeshLambertMaterial({map: T.pave, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1}), asph: new THREE.MeshLambertMaterial({map: T.asph, color: 0xb0b2b6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2}), cobb: new THREE.MeshLambertMaterial({map: T.cobb, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2}),
    steps: new THREE.MeshLambertMaterial({color: 0xa49c90, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2}), line: new THREE.MeshBasicMaterial({color: 0xe8e6e0, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4}), yel: new THREE.MeshBasicMaterial({color: 0xd9b84e, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4}),
    grass: new THREE.MeshLambertMaterial({map: T.grass, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1}), square: new THREE.MeshLambertMaterial({map: T.pave, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1}),
    bridge: new THREE.MeshLambertMaterial({color: 0xb7b1a6}), parapet: new THREE.MeshLambertMaterial({color: 0xb9b0a0}), lamp: new THREE.MeshLambertMaterial({color: 0x2c2e32}), bulb: new THREE.MeshLambertMaterial({color: 0xfff2d6, emissive: 0x6a5a3a})};
  MAT.mcob = MAT.cobb.clone(); MAT.trail = new THREE.MeshLambertMaterial({color: 0x9c8c68, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2}); const LAY = {trail: 2, grass: 1, square: 1, pave: 2, mcob: 3, steps: 4, cobb: 4, asph: 4, line: 5, yel: 5}; for (const k in LAY) MAT[k].userData.layer = LAY[k];
  CITY.MAT = MAT;
  for (const [k, c] of CITY.chunks) { const g = new THREE.Group(); g.userData.chunk = k; for (const name in c.b) { const B = c.b[name]; const fm = flushB(B, MAT[name] || MAT.stone, g, name === 'wall' || name === 'shop' || name === 'stone' || name === 'dome' || name === 'old' || name === 'brick' || name === 'classic'); if (fm && /^(pave|asph|cobb|mcob|trail|steps|line|yel|grass|square)$/.test(name)) fm.userData.flat = 1; } CITY.root.add(g); c.g = g; c.b = null; }
  if (!CITY.rp) { CITY.rp = 1; const _rr = R.render.bind(R); R.render = function (sc, c) { if (window.__corpOpen) return; _rr(sc, c); if (c === cam && CITY.camSave) { cam.position.copy(CITY.camSave); CITY.camSave = null; } }; }
  try { cityJoyBuild(); } catch (e) { console.warn('joy', e); } cityTrees(); cityProject(); cityViews(); cityTrafficInit(); cityWalkersInit(); cityCafes();
}
/* ---------- the edge of the map: a faint green projection, seen only up close ---------- */
const PJ = {};
function cityProject() {
  const U = {uP: {value: new THREE.Vector3()}, uA: {value: 0}}; PJ.U = U;
  const m = new THREE.ShaderMaterial({uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform vec3 uP; uniform float uA; varying vec3 vW; void main(){ float d = distance(vW.xz, uP.xz); float f = (1. - smoothstep(5., 26., d)) * uA; vec2 g = abs(fract(vec2((vW.x + vW.z) / 1.4, vW.y / 1.4)) - .5); float line = 1. - smoothstep(.0, .05, .5 - max(g.x, g.y)); float h = 1. - smoothstep(0., 10., vW.y - uP.y); float a = f * h * (.035 + .4 * line); if (a < .004) discard; gl_FragColor = vec4(.4, 1., .6, a); }'});
  const B = {pos: []}, w = CITY.world; for (let i = 0, n = w.length / 2; i < n; i++) { const j = (i + 1) % n, ax = w[i * 2], az = w[i * 2 + 1], bx = w[j * 2], bz = w[j * 2 + 1], L = Math.hypot(bx - ax, bz - az), k = Math.ceil(L / 8);
    for (let s = 0; s < k; s++) { const x0 = ax + (bx - ax) * s / k, z0 = az + (bz - az) * s / k, x1 = ax + (bx - ax) * (s + 1) / k, z1 = az + (bz - az) * (s + 1) / k; const h0 = cityH(x0, z0), h1 = cityH(x1, z1); tri(B, [x0, h0 - .2, z0], [x1, h1 - .2, z1], [x1, h1 + 12, z1]); tri(B, [x0, h0 - .2, z0], [x1, h1 + 12, z1], [x0, h0 + 12, z0]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3)); const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.userData.noCast = 1; CITY.root.add(mesh);
}
function cityProjTick() { if (!PJ.U) return; const tx = driving ? CAR.x : P.x, tz = driving ? CAR.z : P.z, ty = driving ? carY(CAR.x, CAR.z) : P.y; PJ.U.uP.value.set(tx, ty, tz); const up = cam.position.y - ty; PJ.U.uA.value = (VIEW && VIEW.on) || camMode === 'top' || camMode === 'far' ? 0 : 1 - clamp((up - 9) / 12, 0, 1); }
/* ---------- «Обзор города»: viewpoints over the real places ---------- */
function cityViews() {
  const find = (re, k) => CITY.P.find(p => re.test(p.n) && (!k || p.k === k)) || CITY.A.map(a => ({n: cityName(a.n), x: a.p[0], z: a.p[1]})).find(a => re.test(a.n)) || CITY.R.map(r => ({n: cityName(r.n), x: r.p[0], z: r.p[1]})).find(r => re.test(r.n));
  const at = (re, k) => { const f = find(re, k); return f ? [f.x, 6, f.z] : null; };
  const L = [['Метехи', /Метехи|მეტეხ/i, 'church', 80], ['мост Метехи', /мост Метехи/i, null, 90], ['Рике', /Рике|რიყ/i, null, 150], ['Площадь Европы', /Европ/i, null, 130], ['Авлабари', /Авлабар/i, 'metro', 160], ['Площадь Свободы', /Свобод|Freedom/i, null, 150], ['Руставели', /Руставели/i, null, 180], ['Метро Руставели', /^Руставели$/, 'metro', 120], ['Мост Мира', /Мост Мира/i, null, 110], ['Сухой мост', /Сухой мост/i, null, 120]];
  const out = [{n: 'Нарикала', t: [-25, cityH(-25, 250) + 4, 250], yaw: 0, pit: .3, dist: 170}, {n: 'Мать Картли', t: [-318, cityH(-318, 290) + 22, 290], yaw: .4, pit: .2, dist: 70}, {n: 'Горгасали', t: [122, 9, -84], yaw: -1.9, pit: .3, dist: 45}, {n: 'Канатная дорога', t: [10, 25, -150], yaw: -1.2, pit: .3, dist: 120}];
  for (const [n, re, k, dist] of L) { const t = at(re, k); if (t) out.push({n, t, yaw: 2.4, pit: .5, dist}); }
  out.push({n: 'Весь город', t: [-300, 10, -200], yaw: 2.2, pit: .7, dist: 820});
  /* the opening film asks for these by name */
  const F = (n, t, dist, yaw, pit) => { if (t && !out.find(v => v.n === n)) out.push({n, t, yaw: yaw || 2.4, pit: pit || .45, dist}); };
  F('Весь Старый город', [-40, 10, -60], 520, 2.6, .55); F('Нарикала', at(/Нарикал|ნარიყალ/i) || [-60, 20, 160], 160); F('Метехи', at(/Метех/i, 'church') || at(/Метех/i), 90); F('Метехский мост', at(/мост Метехи/i), 90);
  F('Канатная дорога', at(/Рике|რიყ/i), 150); F('Площадь Европы', at(/Европ/i), 130); F('Котэ Апхази', [-110, 2, -21], 60, -1.2, .35); F('Мейдан', [-18, 2, -7], 55, 2.2, .45);
  /* the most asked-for places first; the buttons are rebuilt from the same list, so a name always shows its own place */
  const ORD = ['Весь Старый город', 'Мейдан', 'Котэ Апхази', 'Нарикала', 'Мать Картли', 'Метехи', 'Горгасали', 'Канатная дорога', 'Мост Мира', 'Площадь Свободы', 'Руставели', 'Рике', 'Площадь Европы'];
  out.sort((a, b) => (ORD.indexOf(a.n) + 1 || 99) - (ORD.indexOf(b.n) + 1 || 99));
  if (out.length) { VIEWS.length = 0; VIEWS.push(...out); } viewChipsSync();
  /* «Весь город» from inside a flat: the first press used to show the flat's plan until a second press — the view now settles in one */
  if (!CITY.vgW) { CITY.vgW = 1; const _vg = viewGo; viewGo = function (i) { const was = VIEW.on; _vg(i); cityChunkT = 0; if (!was) setTimeout(() => { if (VIEW.on && VIEW.i === i) { cityChunkT = 0; _vg(i); } }, 140); }; }
}
function viewChipsSync() { const box = document.getElementById('viewChips'); if (!box) return; const keep = [...box.children].filter(b => /3D/.test(b.textContent)); box.textContent = '';
  VIEWS.forEach((v, i) => { const b = document.createElement('button'); b.className = 'chip'; b.textContent = v.n; b.onclick = () => viewGo(i); box.appendChild(b); }); keep.forEach(b => box.appendChild(b)); }
/* ---------- traffic on the real streets: cars wander the street graph on the right-hand side, stop for people and each other ---------- */
const CCARS = [];
function edgeAt(e, s, dir, lane) { const pts = e.pts, L = e.L; let d = dir > 0 ? s : L - s; d = Math.max(0, Math.min(L, d)); let i = 1; while (i < pts.length - 1 && e.cum[i] < d) i++; const a = pts[i - 1], b = pts[i], seg = e.cum[i] - e.cum[i - 1] || 1, k = (d - e.cum[i - 1]) / seg; let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; if (dir < 0) { dx = -dx; dz = -dz; }
  return [a[0] + (b[0] - a[0]) * k - dz * lane, a[1] + (b[1] - a[1]) * k + dx * lane, Math.atan2(dx, dz)]; }
const laneOf = e => e.ow ? 0 : Math.min(e.w / 4, 1.9);
function carEdges(n, fromE) { return (CITY.adj[n] || []).filter(id => { const e = CITY.GE[id]; if (e.k > 5) return false; const dir = e.a === n ? 1 : -1; if (e.ow && e.ow !== dir) return false; return true; }); }
function cityTrafficInit() { if (LITE) return; for (let i = 0; i < 26; i++) { const g = mkCarX(randCarX()); g.visible = false; scene.add(g); CCARS.push({g, on: false, e: 0, dir: 1, s: 0, v: 0, vmax: 8, h: 0, x: 0, z: 0, wait: Math.random() * 2}); } }
function ccSpawn(c) { const px = driving ? CAR.x : P.x, pz = driving ? CAR.z : P.z;
  for (let t = 0; t < 20; t++) { const id = Math.floor(Math.random() * CITY.GE.length), e = CITY.GE[id]; if (e.k > 5 || e.L < 15) continue; const dir = e.ow ? e.ow : (Math.random() < .5 ? 1 : -1), s = Math.random() * e.L, [x, z, h] = edgeAt(e, s, dir, laneOf(e)), d = Math.hypot(x - px, z - pz); if (d < 90 || d > 330) continue;
    if (CCARS.some(o => o.on && Math.hypot(o.x - x, o.z - z) < 12)) continue; Object.assign(c, {on: true, e: id, dir, s, v: 0, vmax: [13, 12, 11, 10, 8.5, 6][e.k] || 7, x, z, h}); c.g.visible = true; return true; } return false; }
function carNext(c) { const e = CITY.GE[c.e], n = c.dir > 0 ? e.b : e.a, opts = carEdges(n).filter(id => id !== c.e); const id = opts.length ? opts[Math.floor(Math.random() * opts.length)] : c.e; const ne = CITY.GE[id]; c.e = id; c.dir = ne.a === n ? 1 : -1; c.s = 0; c.vmax = [13, 12, 11, 10, 8.5, 6][ne.k] || 7; }
function cityTraffic(dt) {
  const px = driving ? CAR.x : P.x, pz = driving ? CAR.z : P.z;
  for (const c of CCARS) { if (!c.on) { c.wait -= dt; if (c.wait <= 0) { c.wait = 1.5; ccSpawn(c); } continue; }
    const e = CITY.GE[c.e], fx = Math.sin(c.h), fz = Math.cos(c.h); let gap = 1e9; const take = (x, z, len, half, pad) => { const rx = x - c.x, rz = z - c.z, lo = rx * fx + rz * fz, la = Math.abs(rx * fz - rz * fx); if (lo > 0 && lo < len && la < half) gap = Math.min(gap, lo - pad); };
    take(CAR.x, CAR.z, 14, 1.8, 4.8); if (!driving) take(P.x, P.z, 11, 1.4, 3.2); for (const o of CCARS) if (o !== c && o.on) take(o.x, o.z, 15, 1.4, 5.4); for (const o of TCARS) if (o.on) take(o.x, o.z, 12, 1.4, 5.2); if (patrol && patrol.g.visible) take(patrol.x, patrol.z, 12, 1.8, 4.8); for (const w of CWALK) if (w.cross) take(w.x, w.z, 10, 2.2, 3);
    const left = e.L - c.s, turn = left < 10 ? .55 : 1, want = gap < .4 ? 0 : Math.min(c.vmax * turn, gap * 1.1); c.v += clamp(want - c.v, -9 * dt, 3 * dt); if (c.v < .05 && want === 0) c.v = 0; c.s += c.v * dt;
    if (c.s >= e.L) { c.s -= e.L; carNext(c); }
    const [x, z, h] = edgeAt(CITY.GE[c.e], c.s, c.dir, laneOf(CITY.GE[c.e])); c.x = x; c.z = z; const dh = Math.atan2(Math.sin(h - c.h), Math.cos(h - c.h)); c.h += dh * Math.min(1, dt * 6);
    const d = Math.hypot(x - px, z - pz); if (d > 420) { c.on = false; c.g.visible = false; c.wait = 1; continue; }
    const vis = d < 220; c.g.visible = vis; if (vis) { c.g.position.set(x, carY(x, z), z); c.g.rotation.y = c.h; } }
}
/* any city car can be borrowed when it stands still next to you */
/* ---------- people walking the pavements of the real streets ---------- */
const CWALK = [];
function cityWalkersInit() { if (LITE) return; for (let i = 0; i < 26; i++) { const m = person(randLook()); m.visible = false; m.traverse(o => { if (o.isMesh) o.userData.noCast = 1; }); CWALK.push({m, on: false, e: 0, dir: 1, s: 0, side: 1, v: 1.2, x: 0, z: 0, h: 0, wait: Math.random() * 2}); } }
const walkOff = e => e.k <= 6 ? e.w / 2 + (e.k <= 2 ? 1.8 : e.k <= 4 ? 1.3 : .9) : 0;
function walkSpawn(w) { const px = driving ? CAR.x : P.x, pz = driving ? CAR.z : P.z; for (let t = 0; t < 20; t++) { const id = Math.floor(Math.random() * CITY.GE.length), e = CITY.GE[id]; if (e.br || e.L < 10 || e.k === 6 || e.k > 7) continue; const dir = Math.random() < .5 ? 1 : -1, side = Math.random() < .5 ? 1 : -1, s = Math.random() * e.L, [x, z] = edgeAt(e, s, dir, walkOff(e) * side), d = Math.hypot(x - px, z - pz); if (d < 25 || d > 110 || cityHouseAt(x, z, .2)) continue;
  Object.assign(w, {on: true, e: id, dir, side, s, x, z, v: 1 + Math.random() * .5}); w.m.visible = true; return; } }
function cityWalkers(dt) { const px = driving ? CAR.x : P.x, pz = driving ? CAR.z : P.z, t = performance.now() / 1000;
  for (const w of CWALK) { if (!w.on) { w.wait -= dt; if (w.wait <= 0) { w.wait = 1; walkSpawn(w); } continue; }
    const e = CITY.GE[w.e]; w.s += w.v * dt; if (w.s >= e.L) { const n = w.dir > 0 ? e.b : e.a, opts = (CITY.adj[n] || []).filter(id => id !== w.e && CITY.GE[id].k <= 7 && CITY.GE[id].k !== 6); if (!opts.length) { w.dir = -w.dir; w.s = 0; } else { const id = opts[Math.floor(Math.random() * opts.length)], ne = CITY.GE[id]; w.e = id; w.dir = ne.a === n ? 1 : -1; w.s = 0; } }
    const [x, z, h] = edgeAt(CITY.GE[w.e], w.s, w.dir, walkOff(CITY.GE[w.e]) * w.side); w.x = x; w.z = z; const d = Math.hypot(x - px, z - pz);
    if (d > 150 || cityHouseAt(x, z, 0)) { w.on = false; w.m.visible = false; continue; } const vis = d < 70; w.m.visible = vis; if (!vis) continue; w.m.position.set(x, cityH(x, z), z); w.m.rotation.y = h; w.m.walk = w.v / 2.2; animPerson(w.m, dt, t); }
}
/* ---------- cafés from the map: tables outside the real cafés and restaurants, where the city's sitting people take a seat ---------- */
function cityCafes() { if (LITE) return; const tab = {pos: []}, chair = {pos: []}, umb = {pos: [], col: []}; let n = 0;
  for (const p of CITY.P) { if ((p.k !== 'cafe' && p.k !== 'food') || n > 260) continue; const t = r => r.k <= 5 && !!r.sw; t.half = r => r.w / 2 + r.sw + 14; const r = cityRoadAt(p.x, p.z, t); if (!r) continue;
    let best = null; for (let i = 0; i < r.p.length / 2 - 1; i++) { const ax = r.p[i * 2], az = r.p[i * 2 + 1], bx = r.p[i * 2 + 2], bz = r.p[i * 2 + 3], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, k = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.z - az) * dz) / L2)), qx = ax + dx * k, qz = az + dz * k, d = Math.hypot(p.x - qx, p.z - qz); if (!best || d < best.d) best = {d, qx, qz, ux: dx / Math.sqrt(L2), uz: dz / Math.sqrt(L2)}; }
    if (!best) continue; let nx = -best.uz, nz = best.ux; if ((p.x - best.qx) * nx + (p.z - best.qz) * nz < 0) { nx = -nx; nz = -nz; } const o = r.w / 2 + r.sw - .9, x = best.qx + nx * o, z = best.qz + nz * o;
    if (cityHouseAt(x, z, .9) || inR(x, z, C_AFK) || inR(x, z, C_MEI) || cityH(x, z) > .3) continue; n++;
    const box = (B, cx, cy, cz, sx, sy, sz) => { const g = new THREE.BoxGeometry(sx, sy, sz); g.translate(cx, cy, cz); const a = g.toNonIndexed().attributes.position.array; for (let i = 0; i < a.length; i++) B.pos.push(a[i]); };
    box(tab, x, .37, z, .1, .74, .1); box(tab, x, .75, z, .8, .04, .8); for (const s of [1, -1]) { const cx = x + best.ux * .72 * s, cz = z + best.uz * .72 * s; box(chair, cx, .45, cz, .42, .05, .42); SPOTS.push({x: cx, z: cz, h: Math.atan2(-best.ux * s, -best.uz * s), kind: 'cafe', lvl: 0}); }
    { const g = new THREE.ConeGeometry(1.4, .45, 10); g.translate(x, 2.4, z); const a = g.toNonIndexed().attributes.position.array, c = new THREE.Color(n % 3 === 0 ? 0x8c2f2f : n % 3 === 1 ? 0xe9e1cf : 0x2f5d3a); for (let i = 0; i < a.length; i += 3) { umb.pos.push(a[i], a[i + 1], a[i + 2]); umb.col.push(c.r, c.g, c.b); } box(tab, x, 1.2, z, .05, 2.4, .05); } }
  flushB(tab, new THREE.MeshLambertMaterial({color: 0x3a2c22}), CITY.root); flushB(chair, new THREE.MeshLambertMaterial({color: 0x5a3e28}), CITY.root); const um = flushB(umb, new THREE.MeshLambertMaterial({vertexColors: true, side: THREE.DoubleSide}), CITY.root, true);
  for (let i = 0; i < 14; i++) { const m = person(randLook()); m.visible = false; SITS.push({m, spot: null, t: Math.random() * 5}); }
}
/* the camera never ends up inside a house: it slides in toward the player until the view is clear */
/* each frame: traffic, walkers, the projection; chunks far away are hidden */
let cityChunkT = 0;
function cityUpdate(dt, hour) { if (!CITY.root) return; cityTraffic(dt); cityWalkers(dt); cityLMTick(dt, hour); cityProjTick(); citySkyTick();
  cityChunkT -= dt; if (cityChunkT <= 0) { cityChunkT = .4; const c = VIEW && VIEW.on ? VIEW.t : cam.position, far = VIEW && VIEW.on ? 2600 : (matchMedia('(max-width: 820px)').matches ? 480 : 700); for (const ch of CITY.chunks.values()) { if (!ch.g) continue; const [i, j] = ch.g.userData.chunk.split(':').map(Number), x = (i + .5) * CCH, z = (j + .5) * CCH; ch.g.visible = Math.hypot(x - c.x, z - c.z) < far; } }
  if (CITY.MAT) { const night = hour < 6.5 || hour > 19.5; CITY.MAT.bulb.emissive.setHex(night ? 0xffd9a0 : 0x6a5a3a); } }
/* ---------- the game map, drawn from the same map data: pale land, blue Kura, white streets with grey edges, yellow avenues, house footprints, names along the streets ---------- */
const GM = {s: .5}; const GM_NAMES = []; let GM_K = 1;
function townMapBuild() {
  const c = document.createElement('canvas'); if (!CITY.B.length) { c.width = c.height = 4; return c; }
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < CITY.world.length; i += 2) { x0 = Math.min(x0, CITY.world[i]); x1 = Math.max(x1, CITY.world[i]); z0 = Math.min(z0, CITY.world[i + 1]); z1 = Math.max(z1, CITY.world[i + 1]); }
  Object.assign(GM, {x0, z0, w: x1 - x0, h: z1 - z0}); const S2 = GM.s; c.width = Math.ceil(GM.w * S2); c.height = Math.ceil(GM.h * S2); const g = c.getContext('2d'); g.setTransform(S2, 0, 0, S2, -x0 * S2, -z0 * S2); cityMapDraw(g, x0, z0, x1, z1, 1 / S2); GM_NAMES.length = 0;
  for (const r of CITY.R) if (r.n >= 0 && r.k <= 4) GM_NAMES.push(r); return c; }
const MAPC = {land: '#f5f3ef', world: '#efebe4', water: '#aadaff', green: '#c8e6c0', wood: '#b9dbb0', sq: '#ebe6dc', bld: '#e8e2d8', bldE: '#d6cdbf', road: '#ffffff', roadE: '#d9d4cb', main: '#fde293', mainE: '#f0c15a', foot: '#ded8cf'};
function cityMapDraw(g, x0, z0, x1, z1, px) {
  const path = p => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); }, hit = (p, m) => { for (let i = 0; i < p.length; i += 2) if (p[i] > x0 - m && p[i] < x1 + m && p[i + 1] > z0 - m && p[i + 1] < z1 + m) return true; return false; };
  g.fillStyle = MAPC.land; g.fillRect(x0 - 50, z0 - 50, x1 - x0 + 100, z1 - z0 + 100); path(CITY.world); g.closePath(); g.fillStyle = MAPC.world; g.fill();
  for (const a of CITY.A) { if (!hit(a.p, 400)) continue; path(a.p); g.closePath(); g.fillStyle = a.k === 2 ? MAPC.water : a.k === 5 ? MAPC.wood : a.k === 3 || a.k === 4 ? MAPC.sq : MAPC.green; g.fill(); }
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const r of CITY.R) if (r.k >= 7 && hit(r.p, 20)) { g.strokeStyle = MAPC.foot; g.lineWidth = Math.max(px * 1.2, r.w * .8); path(r.p); g.stroke(); }
  for (const pass of [0, 1]) for (let k = 6; k >= 0; k--) for (const r of CITY.R) { if (r.k !== k || !hit(r.p, 30)) continue; const main = r.k <= 2; g.strokeStyle = pass ? (main ? MAPC.main : MAPC.road) : (main ? MAPC.mainE : MAPC.roadE); g.lineWidth = Math.max(px * (pass ? 1.5 : 2.6), r.w + (pass ? 0 : 1.4)); path(r.p); g.stroke(); }
  g.fillStyle = MAPC.sq; g.fillRect(-39, -29, 42, 44); g.strokeStyle = MAPC.roadE; g.lineWidth = AFK_HW * 2 + 1.4; g.beginPath(); g.moveTo(-203, ZA); g.lineTo(6, ZA); g.stroke(); g.strokeStyle = MAPC.road; g.lineWidth = AFK_HW * 2; g.stroke();
  g.lineWidth = Math.max(px * .8, .3); for (const b of CITY.B) { if (b.bb.x1 < x0 || b.bb.x0 > x1 || b.bb.z1 < z0 || b.bb.z0 > z1) continue; path(b.p); g.closePath(); g.fillStyle = b.kind === 1 ? '#e0d8c8' : MAPC.bld; g.fill(); if (px < 1.5) { g.strokeStyle = MAPC.bldE; g.stroke(); } }
  for (const b of BLDL) { g.fillStyle = b.office ? '#c7d7ec' : '#e6dfd3'; g.fillRect(b.x0, b.z0, b.x1 - b.x0, b.z1 - b.z0); }
}
function drawTown(g, f, sc, rot) {
  if (!townMapC) townMapC = townMapBuild(); sc = sc || 6; rot = rot || 0;
  if (!CITY.B.length || !GM.w) return;
  if (f > 0) { g.save(); g.globalAlpha = .35; g.drawImage(townMapC, GM.x0, GM.z0, GM.w, GM.h); g.restore(); for (const b of BLDL) if (b.nf > f) { g.fillStyle = 'rgba(40,36,32,.55)'; g.fillRect(b.x0, b.z0, b.x1 - b.x0, b.z1 - b.z0); } return; }
  if (sc < 1.6) g.drawImage(townMapC, GM.x0, GM.z0, GM.w, GM.h);
  else { const m = g.getTransform(), inv = m.inverse(), cw = g.canvas.width, ch = g.canvas.height; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [px, py] of [[0, 0], [cw, 0], [0, ch], [cw, ch]]) { const x = inv.a * px + inv.c * py + inv.e, z = inv.b * px + inv.d * py + inv.f; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } cityMapDraw(g, x0, z0, x1, z1, 1 / sc); }
  const txt = (t, x, z, an, px, col, wt) => { px *= GM_K; g.save(); g.translate(x, z); let a = an + rot; a = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(a) > Math.PI / 2) a += Math.PI; g.rotate(a - rot); g.font = `${wt || 500} ${px / sc}px Golos Text,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = 'rgba(255,255,255,.92)'; g.lineWidth = 3 * GM_K / sc; g.strokeText(t, 0, 0); g.fillStyle = col || '#5f6368'; g.fillText(t, 0, 0); g.restore(); };
  if (sc > .9) { const seen = new Set(); for (const r of GM_NAMES) { let best = 0, bi = 0; for (let i = 0; i < r.p.length / 2 - 1; i++) { const L = Math.hypot(r.p[i * 2 + 2] - r.p[i * 2], r.p[i * 2 + 3] - r.p[i * 2 + 1]); if (L > best) { best = L; bi = i; } }
      const n = cityName(r.n), x = (r.p[bi * 2] + r.p[bi * 2 + 2]) / 2, z = (r.p[bi * 2 + 1] + r.p[bi * 2 + 3]) / 2, key = n + Math.round(x / 160) + ':' + Math.round(z / 160); if (best * sc < 70 * GM_K || seen.has(key)) continue; seen.add(key);
      txt(n, x, z, Math.atan2(r.p[bi * 2 + 3] - r.p[bi * 2 + 1], r.p[bi * 2 + 2] - r.p[bi * 2]), r.k <= 2 ? 11.5 : 10.5, r.k <= 2 ? '#3c4043' : '#5f6368', r.k <= 2 ? 600 : 500); } }
  txt('ул. Котэ Апхази', -110, ZA, 0, 10.5, '#5f6368', 500);
  const pin = (x, z, t, col, m) => { const K = GM_K; g.save(); g.translate(x, z); g.rotate(-rot); g.scale(K, K); g.fillStyle = col; g.strokeStyle = '#fff'; g.lineWidth = 1.6 / sc; g.beginPath(); g.arc(0, 0, (m ? 6 : 4.5) / sc, 0, Math.PI * 2); g.fill(); g.stroke(); if (m) { g.fillStyle = '#fff'; g.font = `700 ${8 / sc}px Golos Text,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('M', 0, .4 / sc); } g.font = `600 ${10.5 / sc}px Golos Text,sans-serif`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = 'rgba(255,255,255,.92)'; g.lineWidth = 3 / sc; g.strokeText(t, (m ? 9 : 7) / sc, 0); g.fillStyle = col; g.fillText(t, (m ? 9 : 7) / sc, 0); g.restore(); };
  const KC = {metro: '#1967d2', mus: '#a142f4', art: '#a142f4', church: '#7a6a50', statue: '#b06000', hotel: '#d01884'};
  const minSc = {metro: .25, mus: 2.2, art: 2.2, church: 2.6, statue: 3.5, hotel: 5};
  for (const p of CITY.P) { if (!p.n || !(p.k in minSc) || sc < minSc[p.k]) continue; pin(p.x, p.z, p.n, KC[p.k], p.k === 'metro'); }
  if (sc > .9) for (const a of CITY.A) if (a.n >= 0 && (a.k === 1 || a.k === 3)) { const n = cityName(a.n); let cx = 0, cz = 0; for (let i = 0; i < a.p.length; i += 2) { cx += a.p[i]; cz += a.p[i + 1]; } cx /= a.p.length / 2; cz /= a.p.length / 2; if (Math.abs(polyArea(a.p)) * sc * sc > 9000) txt(n, cx, cz, -rot, 10, a.k === 1 ? '#188038' : '#5f6368', 600); }
  pin(-17, -6, 'Мейдан', '#5f6368');
}
/* the big map: drag to move, pinch or wheel or +/− to zoom, ⌖ to come back to yourself; north is up */
const BM = {cx: 0, cz: 0, sc: 3, on: false, force: false};
function bmUI() {
  const c = $('big'); if (!c || c.dataset.gm) return; c.dataset.gm = 1; const wrap = document.createElement('div'); wrap.style.cssText = 'position:relative'; c.parentNode.insertBefore(wrap, c); wrap.appendChild(c); c.style.touchAction = 'none'; c.style.background = '#f5f3ef';
  const bx = document.createElement('div'); bx.id = 'bmBtns'; bx.innerHTML = '<button data-z="1" aria-label="Приблизить">+</button><button data-z="-1" aria-label="Отдалить">−</button><button data-z="0" aria-label="Ко мне">⌖</button>'; wrap.appendChild(bx);
  bx.onclick = e => { const z = e.target.dataset && e.target.dataset.z; if (z == null) return; if (z === '0') bmHome(); else bmZoom(z === '1' ? 1.5 : 1 / 1.5); drawBig(); };
  const pts = new Map(); let pinch = 0; const k = () => c.width / c.getBoundingClientRect().width, R0 = () => -(OSM.phi || 0);
  c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
  c.addEventListener('pointermove', e => { if (!pts.has(e.pointerId) || bigF !== 4) return; const o = pts.get(e.pointerId), n = [e.clientX, e.clientY]; pts.set(e.pointerId, n);
    if (pts.size === 1) { const dx = (n[0] - o[0]) * k() / BM.sc, dy = (n[1] - o[1]) * k() / BM.sc, r = R0(); BM.cx -= dx * Math.cos(r) + dy * Math.sin(r); BM.cz -= -dx * Math.sin(r) + dy * Math.cos(r); } else if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch > 0) bmZoom(d / pinch); pinch = d; } drawBig(); });
  const up = e => { pts.delete(e.pointerId); pinch = 0; }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  c.addEventListener('wheel', e => { if (bigF !== 4) return; e.preventDefault(); bmZoom(e.deltaY < 0 ? 1.2 : 1 / 1.2); drawBig(); }, {passive: false});
}
const bmZoom = f => { BM.sc = clamp(BM.sc * f, .18, 40); };
function bmHome() { BM.cx = driving ? CAR.x : P.x; BM.cz = driving ? CAR.z : P.z; BM.sc = 900 / 150; }
function bigTown(c, g) {
  bmUI(); if (!BM.on) { BM.on = true; bmHome(); }
  const a = BM.force ? {street: 1} : areaAt() || {street: 1}, fl = a.street ? 0 : floorOf(P.y); GM_K = c.width / Math.max(200, c.getBoundingClientRect().width || 400) * .85; drawMap(g, c.width, c.height, fl, BM.cx, BM.cz, -(OSM.phi || 0), BM.sc, true); GM_K = 1;
  g.fillStyle = 'rgba(255,255,255,.94)'; g.fillRect(0, 0, c.width, 76); g.fillStyle = '#202124'; g.font = '600 34px Golos Text,sans-serif'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(a.street ? 'Тбилиси' : (a.lbl || 'Дом') + (fl ? ' · ' + (fl + 1) + ' этаж' : ''), 22, 50);
  const m = 90 / BM.sc, nice = [5, 10, 20, 50, 100, 200, 500, 1000].find(v => v >= m) || 1000, px = nice * BM.sc; g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(14, c.height - 58, px + 130, 44); g.strokeStyle = '#3c4043'; g.lineWidth = 3; g.beginPath(); g.moveTo(22, c.height - 22); g.lineTo(22, c.height - 30); g.moveTo(22, c.height - 22); g.lineTo(22 + px, c.height - 22); g.lineTo(22 + px, c.height - 30); g.stroke(); g.fillStyle = '#3c4043'; g.font = '600 28px Golos Text,sans-serif'; g.fillText(nice >= 1000 ? nice / 1000 + ' км' : nice + ' м', 32 + px, c.height - 20);
  g.font = '500 18px Golos Text,sans-serif'; g.fillStyle = '#80868b'; g.textAlign = 'right'; g.fillText('© участники OpenStreetMap', c.width - 14, c.height - 70); g.textAlign = 'left';
}

/* the hills: a grid sheet over the slopes, grass low down, woods higher up, bare earth where it is steep */
function cityHills() {
  let x0 = 1e9, x1 = -1e9, zMax = -1e9; for (let i = 0; i < CITY.world.length; i += 2) { x0 = Math.min(x0, CITY.world[i]); x1 = Math.max(x1, CITY.world[i]); zMax = Math.max(zMax, CITY.world[i + 1]); }
  const S = 10, B = {pos: [], uv: [], col: []}, cG = new THREE.Color(0x87a463), cW = new THREE.Color(0x587a3e), cR = new THREE.Color(0x9a8a6e), c = new THREE.Color();
  const vc = (x, z) => { const h = cityH(x, z), sl = Math.abs(cityH(x + 3, z) - cityH(x - 3, z)) + Math.abs(cityH(x, z + 3) - cityH(x, z - 3)); c.copy(cG).lerp(cW, Math.min(1, h / 45)).lerp(cR, Math.min(.6, Math.max(0, sl / 6 - .4))); const k = .9 + hsh(x, z) * .2; return [c.r * k, c.g * k, c.b * k]; };
  for (let x = Math.floor(x0 / S) * S; x < x1; x += S) { const zs = hillEdge(x + S / 2) - 50; for (let z = Math.floor(Math.min(zs, hillEdge(x) - 50) / S) * S; z < zMax; z += S) {
    const q = [[x, z], [x + S, z], [x + S, z + S], [x, z + S]], hs = q.map(([a, b]) => cityH(a, b)); if (Math.max(...hs) < .25 || !cityInWorld(x + S / 2, z + S / 2)) continue;
    const V = q.map(([a, b], i) => [a, hs[i], b]), C = q.map(([a, b]) => vc(a, b)), U = q.map(([a, b]) => [a / 6, b / 6]);
    for (const [i, j, k] of [[0, 2, 1], [0, 3, 2]]) { B.pos.push(...V[i], ...V[j], ...V[k]); B.uv.push(...U[i], ...U[j], ...U[k]); B.col.push(...C[i], ...C[j], ...C[k]); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(B.col, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({map: cityTex().grass, vertexColors: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1})); m.receiveShadow = true; m.userData.noCast = 1; CITY.root.add(m);
  /* woods on the slopes */
  CITY.hillTrees = []; for (let x = x0; x < x1; x += 14) for (let z = hillEdge(x); z < zMax; z += 14) { const jx = x + (hsh(x, z) - .5) * 10, jz = z + (hsh(z, x) - .5) * 10, h = cityH(jx, jz); if (h > 6 && hsh(jx, jz) < .55 && cityInWorld(jx, jz) && !cityHouseAt(jx, jz, 2) && !cityRoadAt(jx, jz, () => true)) CITY.hillTrees.push([jx, jz]); }
  CITY.T.push(...CITY.hillTrees);
}
/* a sky: blue overhead fading into the haze at the horizon (the haze is the game's own time-of-day colour) */
function citySky() { const U = {uH: {value: new THREE.Color()}, uT: {value: new THREE.Color(0x5d93d6)}}; CITY.skyU = U;
  const m = new THREE.ShaderMaterial({uniforms: U, side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform vec3 uH; uniform vec3 uT; varying vec3 vD; void main(){ float k = pow(clamp(vD.y, 0., 1.), .55); gl_FragColor = vec4(mix(uH, uT, k), 1.); }'});
  const sky = new THREE.Mesh(new THREE.SphereGeometry(480, 32, 16), m); sky.renderOrder = -10; sky.frustumCulled = false; sky.userData.noCast = 1; CITY.sky = sky; scene.add(sky); }
function citySkyTick() { if (!CITY.sky) return; CITY.sky.position.copy(cam.position); const h = scene.fog ? scene.fog.color : new THREE.Color(0xd2e1ec); CITY.skyU.uH.value.copy(h); const lum = h.r * .3 + h.g * .59 + h.b * .11; CITY.skyU.uT.value.setHex(0x4f86cf).lerp(h, lum < .35 ? .7 : .15).multiplyScalar(lum < .35 ? .7 : 1); }
/* the Peace Bridge: a glass canopy that rises and falls in waves over the footbridge (our own simplified take) */
function cityPeace() { const r = CITY.R.find(q => /Мост Мира/.test(cityName(q.n)) && q.fl & 2); if (!r) return; const p = r.p, glass = {pos: []}, steel = {pos: []}, hw = r.w / 2 + 1.2; let t = 0;
  for (let i = 0; i < p.length / 2 - 1; i++) { const ax = p[i * 2], az = p[i * 2 + 1], bx = p[i * 2 + 2], bz = p[i * 2 + 3], L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L, nz = (bx - ax) / L;
    for (let s = 0; s < L; s += 1) { const s1 = Math.min(L, s + 1), y0 = 3.6 + Math.sin((t + s) / 7) * 1.1, y1 = 3.6 + Math.sin((t + s1) / 7) * 1.1, x0 = ax + (bx - ax) * s / L, z0 = az + (bz - az) * s / L, x1 = ax + (bx - ax) * s1 / L, z1 = az + (bz - az) * s1 / L;
      for (const [a0, a1, c0, c1] of [[-1, -.35, -.2, .35], [-.35, .35, .35, .35], [.35, 1, .35, -.2]]) { const P0 = [x0 + nx * hw * a0, y0 + c0 * 1.2, z0 + nz * hw * a0], P1 = [x0 + nx * hw * a1, y0 + c1 * 1.2, z0 + nz * hw * a1], P2 = [x1 + nx * hw * a1, y1 + c1 * 1.2, z1 + nz * hw * a1], P3 = [x1 + nx * hw * a0, y1 + c0 * 1.2, z1 + nz * hw * a0];
        glass.pos.push(...P0, ...P1, ...P2, ...P0, ...P2, ...P3); }
      if (Math.floor(t + s) % 4 === 0) for (const sd of [-1, 1]) { const bx0 = x0 + nx * hw * sd * .98, bz0 = z0 + nz * hw * sd * .98; steel.pos.push(bx0 - .06, .9, bz0, bx0 + .06, .9, bz0, bx0 + .06, y0 - .2, bz0, bx0 - .06, .9, bz0, bx0 + .06, y0 - .2, bz0, bx0 - .06, y0 - .2, bz0); } }
    t += L; }
  flushB(glass, new THREE.MeshPhongMaterial({color: 0xa9d2e8, transparent: true, opacity: .42, shininess: 120, specular: 0xffffff, side: THREE.DoubleSide, depthWrite: false}), CITY.root); flushB(steel, new THREE.MeshLambertMaterial({color: 0xd8dde2, side: THREE.DoubleSide}), CITY.root); }
/* Freedom Square: a tall white column crowned in gold at the middle of the ring (our own design) */
function cityFreedom() { const rs = CITY.R.filter(q => /площадь Свободы/i.test(cityName(q.n))); if (!rs.length) return; let x = 0, z = 0, n = 0; for (const r of rs) for (let i = 0; i < r.p.length; i += 2) { x += r.p[i]; z += r.p[i + 1]; n++; } x /= n; z /= n; x = -740.6; z = -187.4; /* the monument's own point on the map (the column with St George), the centre of the round square */ const y = cityH(x, z);
  const st = new THREE.MeshPhongMaterial({color: 0xe8e2d6, shininess: 20}), gold = new THREE.MeshPhongMaterial({color: 0xd9a940, emissive: 0x3a2400, shininess: 100, specular: 0xfff0b0});
  for (const [geo, mat, h] of [[new THREE.CylinderGeometry(4, 4.5, 3, 28), st, 1.5], [new THREE.CylinderGeometry(2.6, 3, 4, 28), st, 5], [new THREE.CylinderGeometry(1.3, 1.6, 30, 28), st, 22], [new THREE.CylinderGeometry(2.1, 1.4, 1.8, 28), st, 37.9], [new THREE.SphereGeometry(1.5, 22, 16), gold, 40.3], [new THREE.ConeGeometry(.6, 4.4, 16), gold, 43.4]]) { const o = new THREE.Mesh(geo, mat); o.position.set(x, y + h, z); o.castShadow = true; CITY.root.add(o); }
  const b = {p: new Float32Array([x - 4.5, z - 4.5, x + 4.5, z - 4.5, x + 4.5, z + 4.5, x - 4.5, z + 4.5]), h: 45, H: 45, y0: y, kind: 0, cx: x, cz: z, bb: {x0: x - 4.5, z0: z - 4.5, x1: x + 4.5, z1: z + 4.5}, A: 81}; CITY.B.push(b); const L = CITY.grid.get(CITY.key(Math.floor(x / CITY.CS), Math.floor(z / CITY.CS))); if (L) L.push(b); else CITY.grid.set(CITY.key(Math.floor(x / CITY.CS), Math.floor(z / CITY.CS)), [b]); }
/* the camera pulls in smoothly when a house would come between it and you, and eases back out — and the game's own camera is left untouched for the next frame */
CITY.camK = 1;

/* n16: the flat layers (lawns, squares, pavements, carriageways, lines) never write depth: each is drawn over the one below in a fixed order,
   so two layers a few centimetres apart can no longer fight for the same pixels — that fight was the flicker */
function cityFlatFix() { const use = new Map(); scene.traverse(o => { if (!o.isMesh || !o.material || Array.isArray(o.material)) return; const m = o.material; if (!m.polygonOffset || m.polygonOffsetFactor >= 0 || m.transparent) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox, flat = b.max.y - b.min.y < .5 || o.userData.flat; let u = use.get(m); if (!u) use.set(m, u = {flat: true, ms: []}); u.flat = u.flat && flat; u.ms.push(o); });
  for (const [m, u] of use) { if (!u.flat) continue; m.depthWrite = false; const ord = m.userData.layer || Math.min(6, Math.max(4, 3 - Math.round(m.polygonOffsetFactor))); for (const o of u.ms) o.renderOrder = ord; } }
/* ---------- n16: the landmarks, drawn by us after the real city (positions from the map, the shapes our own simplified design):
   Narikala's walls and towers on the ridge, St Nicholas inside, Mother of Kartli on the ridge, the Rike–Narikala cable car with its cabins,
   King Gorgasali on his horse by Metekhi, and Meidan with its flower heart, kiosk, churchkhela stall, café, benches, dogs, pigeons and people ---------- */
const LMK = {cab: [], walk: [], floods: [], pig: [], pets: []};
function cityLandmarks() {
  const K = TOWN && TOWN.kit; if (!K || !K.horseRider) return; const LM = new THREE.Group(), DYN = new THREE.Group(); CITY.lm = LM; CITY.root.add(DYN);
  const gy = (x, z) => cityH(x, z), at = (x, z, ry) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; LM.add(g); return g; };
  const keepOut = []; const clear = (x, z, r) => keepOut.push([x, z, r]);
  /* Narikala: a crenellated wall that follows the ridge from the upper cable station to St Nicholas, with square and round towers */
  const fs = K.FLOOD(0xc6a77f); LMK.floods.push(fs);
  const W = [[-118, 238], [-90, 230], [-67, 223], [-46, 238], [-28, 256], [-11, 271], [8, 266], [29, 256], [50, 246], [70, 232]];
  for (let i = 0; i < W.length - 1; i++) { const [x1, z1] = W[i], [x2, z2] = W[i + 1], y1 = gy(x1, z1), y2 = gy(x2, z2), L = Math.hypot(x2 - x1, z2 - z1), g = at((x1 + x2) / 2, (z1 + z2) / 2, Math.atan2(x2 - x1, z2 - z1)), yb = Math.min(y1, y2) - 4, top = Math.max(y1, y2) + 7;
    K.B(g, 2.2, top - yb, L + .6, fs, 0, yb, 0); for (let t = -L / 2 + .7; t < L / 2; t += 1.6) K.B(g, 2.2, .9, .8, fs, 0, top, t); clear((x1 + x2) / 2, (z1 + z2) / 2, L / 2 + 4); }
  W.forEach(([x, z], i) => { const y = gy(x, z); clear(x, z, 7); if (i % 2) { K.Cy(LM, 3, 3.6, 16, fs, x, y - 4, z, 14); for (let k = 0; k < 12; k++) { const a = k / 12 * 6.28; K.B(LM, .9, 1, .6, fs, x + Math.sin(a) * 2.8, y + 12, z + Math.cos(a) * 2.8).rotation.y = a; } }
    else { K.B(LM, 6, 16, 6, fs, x, y - 4, z); for (const [a, b] of [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4], [0, -2.4], [0, 2.4], [-2.4, 0], [2.4, 0]]) K.B(LM, .8, 1, .8, fs, x + a, y + 12, z + b); } });
  { const x = 43, z = 200, y = gy(x, z), g = at(x, z, .3), st = K.STONE(0xe0caa4), tn = K.TIN(0x8a8f8a); clear(x, z, 9); K.B(g, 7, 8, 10, st, 0, y - 1.5, 0); K.Gab(g, 7.4, 2, 10.4, tn, 0, y + 6.5, 0); K.Cy(g, 1.9, 1.9, 3.4, st, 0, y + 6.8, 0, 12); K.Co(g, 2.2, 3, tn, 0, y + 10.2, 0, 12); K.B(g, .2, 1.4, .2, K.gold, 0, y + 13.1, 0); K.B(g, .8, .18, .18, K.gold, 0, y + 13.9, 0); }
  /* Mother of Kartli: a tall silver figure with a sword and a cup, facing the city */
  { const x = -318, z = 290, y = gy(x, z), g = at(x, z, Math.atan2(-12 - x, 12 - z) + Math.PI / 2), Sv = new THREE.MeshPhongMaterial({color: 0xd5dade, specular: 0xffffff, shininess: 70}); K.FLOODS && LMK.floods.push(Sv);
    const k = 2.1, s = new THREE.Group(); s.scale.setScalar(k); s.position.y = y; g.add(s); clear(x, z, 8);
    K.B(s, 3, 3.5, 3, K.STONE(0x9c9080), 0, 0, 0); K.Co(s, 1.9, 8, Sv, 0, 3.5, 0, 16); K.Cy(s, .65, .9, 2.8, Sv, 0, 9.6, 0, 12); K.Sp(s, .52, Sv, 0, 13.1, 0, .9, 1.1, .9);
    for (const q of [-1, 1]) { const a = K.Cy(s, .2, .22, 3, Sv, q * 1.9, 11.7, 0, 8); a.rotation.z = Math.PI / 2; }
    K.Cy(s, .55, .3, .5, Sv, -3.6, 11.9, .3, 12); K.B(s, .16, 4.4, .08, Sv, 3.5, 9.9, 0); K.B(s, .9, .14, .14, Sv, 3.5, 11.6, 0); }
  /* the cable car: the glass station in Rike park, two pylons, the upper station by Narikala, two cables and eight cabins */
  const CL = new THREE.Vector3(42, 10, -272), xU = -109, zU = 234, CU = new THREE.Vector3(xU, gy(xU, zU) + 9, zU), st = 0xb8bec6;
  { const X = CL.x, Z = CL.z, g = at(X, Z, Math.atan2(CU.x - CL.x, CU.z - CL.z)); clear(X, Z, 9); K.B(g, 8.2, 3.8, 11, 0xe6e9ec, 0, 0, 0); for (const q of [-1, 1]) { K.B(g, .06, 3.4, 10.6, K.glassA, q * 4.13, .2, 0); K.B(g, 8, 3.4, .06, K.glassA, 0, .2, q * 5.53); }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.B(g, .35, 8, .35, st, sx * 4.6, 0, sz * 6.1); K.B(g, 10.2, .45, 13.2, 0x5b6470, 0, 7.5, 0); K.B(g, 10.4, .12, 13.4, 0x8a929c, 0, 9.6, 0); }
  { const g = at(CU.x, CU.z, Math.atan2(CU.x - CL.x, CU.z - CL.z)), y = gy(CU.x, CU.z); clear(CU.x, CU.z, 9); K.B(g, 9, 9, 10, 0xd8dde2, 0, y - 1, 0); K.B(g, 9.4, .5, 10.4, 0x5b6470, 0, y + 8, 0); K.B(g, 8.6, 2.6, .06, K.glassA, 0, y + 4, 5.03); }
  const dir = CU.clone().sub(CL), len = dir.length(), side = new THREE.Vector3(-dir.z, 0, dir.x).normalize().multiplyScalar(1.4);
  for (const t of [.33, .68]) { const p = CL.clone().lerp(CU, t), g0 = gy(p.x, p.z); if (cityWater(p.x, p.z)) continue; const tw = at(p.x, p.z, Math.atan2(dir.x, dir.z)); for (const q of [-1, 1]) K.Cy(tw, .35, .6, p.y - g0 + .3, 0x8c949c, q * .9, g0 - .5, 0, 8); for (let h = g0 + 3; h < p.y; h += 4) K.B(tw, 2, .2, .2, 0x8c949c, 0, h, 0); K.B(tw, 3.6, .6, 1.2, 0x6c747c, 0, p.y - .1, 0); }
  for (const q of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, len, 4), new THREE.MeshLambertMaterial({color: 0x2a2c30})); c.position.copy(CL).add(CU).multiplyScalar(.5).addScaledVector(side, q); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()); DYN.add(c); }
  for (let i = 0; i < 8; i++) { const g = new THREE.Group(); K.B(g, .1, 1.6, .1, 0x444a52, 0, 0, 0); K.B(g, 1.7, 1.8, 1.7, i % 2 ? 0xe9edf1 : 0xd4dbe3, 0, -3.3, 0); K.B(g, 1.74, .8, 1.74, K.glassA, 0, -2.6, 0); K.B(g, 1.9, .2, 1.9, 0x5b6470, 0, -1.6, 0); const gb = K.bake(g); gb.rotation.y = Math.atan2(dir.x, dir.z); DYN.add(gb); LMK.cab.push({g: gb, t: i / 8, s: i % 2 ? 1 : -1}); }
  Object.assign(LMK, {CL, CU, side});
  /* Metekhi church: the cross-domed church on the cliff, its drum with tall windows and the pointed dome */
  { const b = CITY.metekhi, x = b ? b.cx : 145, z = b ? b.cz : -91, y = gy(x, z), g = at(x, z, .12 + (CITY.metekhiRy || 0)), sm = K.FLOOD(0xdcbf90), sL = K.FLOOD(0xeedcba), rf = K.TIN(0x8f8f86); LMK.floods.push(sm, sL); clear(x, z, 14);
    K.B(g, 18, 3, 12, K.STONE(0xb8a382), 0, y - 3, 0); K.B(g, 15, 13, 9, sm, 0, y - .5, 0); K.B(g, 9, 13, 18, sm, 0, y - .5, 0); K.B(g, 15, 10.5, 15, sm, 0, y - .5, 0);
    K.Gab(g, 9.6, 3, 18.6, rf, 0, y + 12.5, 0); K.Gab(g, 15.6, 3, 9.6, rf, 0, y + 12.5, 0, Math.PI / 2); for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) K.hipRoof(g, 3.2, 3.2, 1.2, rf, y + 10, .4).position.set(sx * 5.6, y + 10.6, sz * 5.6);
    for (const zz of [-3.2, 0, 3.2]) { K.Cy(g, zz ? 1.6 : 2.4, zz ? 1.6 : 2.4, zz ? 8 : 10.5, sm, 7.6, y - .5, zz * 1.15, 12); K.Co(g, zz ? 1.7 : 2.5, 1.4, rf, 7.6, y + (zz ? 7.5 : 10), zz * 1.15, 12); }
    K.B(g, 5.6, 2.5, 5.6, sm, 0, y + 13.6, 0); K.Cy(g, 3, 3, 6, sm, 0, y + 15.6, 0, 12); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, w0 = K.B(g, .5, 1.9, .3, 0x2b2622, Math.sin(a) * 2.96, y + 17.4, Math.cos(a) * 2.96); w0.rotation.y = a; }
    K.Cy(g, 3.25, 3.25, .35, 0xc9ad80, 0, y + 21.4, 0, 12); K.Co(g, 3.4, 5.4, rf, 0, y + 21.7, 0, 12); const c = new THREE.Group(); K.B(c, .2, 2, .2, K.gold, 0, 0, 0); K.B(c, 1.1, .2, .2, K.gold, 0, 1.3, 0); c.position.set(0, y + 26.9, 0); g.add(c);
    for (let i = 0; i < 4; i++) for (const q of [-1, 1]) { K.B(g, .55, 1.8, .3, 0x2b2622, -4.5 + i * 3, y + 5.5, q * 9.05); K.B(g, 1.1, 2.5, .2, sL, -4.5 + i * 3, y + 5.15, q * 9.0); } }
  /* King Gorgasali on his horse, on a tall stone pedestal on the Metekhi cliff, looking over the river */
  { const x = 122, z = -84, y = gy(x, z), g = at(x, z, Math.atan2(-12 - x, 12 - z) - Math.PI / 2); clear(x, z, 6); BLOCK.push({x0: x - 3.4, x1: x + 3.4, z0: z - 3.4, z1: z + 3.4, y: 0, street: true});
    K.B(g, 6.4, .5, 9, K.STONE(0xa89a86), 0, y - .3, 0); K.B(g, 5.6, .5, 8.2, K.STONE(0xb3a690), 0, y + .2, 0); K.B(g, 3.6, 5.4, 6.2, K.STONE(0x9c9080), 0, y + .7, 0); K.B(g, 4.1, .35, 6.7, K.STONE(0x8a8174), 0, y + 6.1, 0);
    const r = new THREE.Group(); r.scale.setScalar(1.5); r.position.y = y + 6.45; g.add(r); K.horseRider(r, 0); r.rotation.y = -Math.PI / 2; }
  /* Meidan: the square comes back to life */
  { const y = 0, S = LM; const rr = (() => { let s = 77; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(), pk = a => a[Math.floor(rr() * a.length)];
    K.B(S, 16, .5, 7, K.STONE(0x9f988c), -16, y, -6); K.B(S, 15.4, .45, 6.4, 0x4d7a35, -16, y + .1, -6); BLOCK.push({x0: -24.2, x1: -7.8, z0: -9.7, z1: -2.3, y: 0, street: true});
    for (let i = 0; i < 70; i++) K.blob(S, .16 + rr() * .1, rr() < .5 ? 0xd0283a : 0xf0a531, -23 + rr() * 14, y + .7, -8.6 + rr() * 5);
    const sh = new THREE.Shape(); sh.moveTo(0, -1.6); sh.bezierCurveTo(-2.6, 0, -1.6, 1.8, 0, .8); sh.bezierCurveTo(1.6, 1.8, 2.6, 0, 0, -1.6); const hm = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, {depth: .35, bevelEnabled: true, bevelSize: .08, bevelThickness: .08, bevelSegments: 2}), K.mat(0xd0283a)); hm.position.set(-21, y + 1.85, -3.2); S.add(hm);
    { const x = -27.5, z = 8.5; BLOCK.push({x0: x - 1.5, x1: x + 1.5, z0: z - 1.5, z1: z + 1.5, y: 0, street: true}); K.Cy(S, 1.3, 1.3, 2.6, 0x3d5a46, x, y, z, 14); K.Cy(S, 1.32, 1.32, 1.2, K.glassA, x, y + 1, z, 14); K.Co(S, 1.7, 1.1, 0x2b3a30, x, y + 2.6, z, 14); K.Sp(S, .18, 0xd4b45c, x, y + 3.8, z);
      for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; K.B(S, .5, .7, .04, pk([0xf2c200, 0xe0463b, 0x3f7fc7, K.white]), x + Math.sin(a) * 1.34, y + 1.1, z + Math.cos(a) * 1.34).rotation.y = a; } }
    { const x = -3, z = 6, g = at(x, z, Math.PI / 2); BLOCK.push({x0: x - .9, x1: x + .9, z0: z - 1.7, z1: z + 1.7, y: 0, street: true}); K.B(g, 3, .9, 1.2, 0x7a5638, 0, y, 0); for (const q of [-1.4, 1.4]) K.B(g, .08, 2.6, .08, 0x7a5638, q, y, -.5); K.B(g, 3.2, .08, .08, 0x7a5638, 0, y + 2.5, -.5); K.B(g, 3.4, .06, 1.8, 0xc8322c, 0, y + 2.65, 0).rotation.x = -.15;
      for (let i = 0; i < 12; i++) K.Cy(g, .06, .05, .9 + rr() * .3, pk([0x6a2030, 0x8a3a20, 0xb07a3a, 0x5a1a28]), -1.3 + i * .23, y + 1.4, -.5, 5); for (let i = 0; i < 8; i++) K.B(g, .25, .1, .2, pk([0x3f7fc7, 0xe0463b, 0xf2c200, K.white]), -1.2 + i * .34, y + .92, .2); }
    for (const [x, z] of [[-34, -11], [-34, 10], [-1, -11], [-1, 12], [-16, -12.5], [-16, 2]]) K.lamp(S, x, z, y);
    for (let zz = -12; zz <= 6; zz += 4.5) for (const xx of [-35.6, -32.4]) { K.Cy(S, .5, .5, .05, K.white, xx, y + .75, zz, 12); K.Cy(S, .05, .05, .75, K.iron, xx, y, zz, 5); K.Cy(S, .04, .04, 2.6, K.white, xx, y, zz, 5); K.Co(S, 1.7, .7, rr() < .5 ? 0xf3efe6 : 0xa93a34, xx, y + 2.2, zz, 10);
      for (const q of [-1, 1]) { K.B(S, .44, .08, .44, 0x6a4a32, xx, y + .45, zz + q * .8); if (rr() < .85) SPOTS.push({x: xx, z: zz + q * .8, h: q > 0 ? Math.PI : 0, kind: 'cafe', lvl: 0, meidan: 1}); } }
    for (const [x, z] of [[-28, 1], [-6, -4], [-10, 12], [-22, 6]]) { K.B(S, 2.4, .1, .7, 0x7a5232, x, .55, z); K.B(S, 2.4, .5, .1, 0x7a5232, x, .65, z - .32); for (const q of [-1, 1]) K.B(S, .1, .55, .6, K.iron, x + q * 1.1, 0, z); SPOTS.push({x: x + .5, z, h: 0, kind: 'bench', lvl: 0, meidan: 1}); }
    for (const [x, z, r] of [[-12, 9.5, 0], [-30, 4, 1.2], [-25, 12.5, 2.6]]) { const d0 = K.dog(1); d0.position.set(x, y, z); d0.rotation.y = r; DYN.add(d0); LMK.pets.push({g: d0, x, z, kind: 'dog'}); }
    for (const [x, z, r, ci] of [[-20, 9, .6, 1], [-33.5, -2, 2.1, 0]]) { try { const c = K.cat('sit', ci); c.position.set(x, y, z); c.rotation.y = r; DYN.add(c); LMK.pets.push({g: c, x, z, kind: 'cat'}); } catch (e) {} }
    /* pigeons: they peck about the square and take off when someone comes close */
    const pm = new THREE.MeshLambertMaterial({color: 0x8a8f98}), pm2 = new THREE.MeshLambertMaterial({color: 0xd8d8d8}), wingG = new THREE.BoxGeometry(.04, .02, .26), bodyG = new THREE.SphereGeometry(.1, 8, 6), headG = new THREE.SphereGeometry(.06, 8, 6);
    for (let i = 0; i < 26; i++) { const x = -14 + (rr() - .5) * 10, z = 5 + (rr() - .5) * 6, g = new THREE.Group(), m = rr() < .8 ? pm : pm2, b = new THREE.Mesh(bodyG, m); b.scale.set(1.4, .9, 1); b.position.y = .12; const h = new THREE.Mesh(headG, m); h.position.set(.12, .22, 0); const wl = new THREE.Mesh(wingG, m), wr = new THREE.Mesh(wingG, m); wl.position.set(0, .16, .1); wr.position.set(0, .16, -.1); g.add(b, h, wl, wr); g.position.set(x, 0, z); g.rotation.y = rr() * 6.28; DYN.add(g);
      LMK.pig.push({g, wl, wr, hx: x, hz: z, st: 0, t: rr() * 5, vx: 0, vy: 0, vz: 0}); }
    /* people strolling round the square */
    const loops = [[[-30, -11], [-4, -11], [-4, 12], [-30, 12]], [[-26, -1], [-8, -1], [-8, 8], [-26, 8]], [[-38, -12], [2, -12]], [[-2, -10], [-2, 14]], [[-38, 14], [0, 14]]];
    for (let i = 0; i < 12; i++) { const L = loops[i % loops.length], m = person(randLook()); m.traverse(o => { if (o.isMesh) o.userData.noCast = 1; }); DYN.add(m); const pts = L.length > 2 ? [...L, L[0]] : [L[0], L[1], L[0]]; let tot = 0; const seg = []; for (let j = 0; j < pts.length - 1; j++) { const l = Math.hypot(pts[j + 1][0] - pts[j][0], pts[j + 1][1] - pts[j][1]); seg.push(l); tot += l; }
      LMK.walk.push({m, pts, seg, tot, d: rr() * tot, v: .9 + rr() * .5, off: (rr() - .5) * 2.4}); } }
  /* the old town's trees are not planted on the walls, the statues or the stations */
  if (CITY.T && CITY.T.length) { const ok = (x, z) => !keepOut.some(([a, b, r]) => Math.hypot(x - a, z - b) < r); if (Array.isArray(CITY.T[0])) { for (let i = CITY.T.length - 1; i >= 0; i--) if (!ok(CITY.T[i][0], CITY.T[i][1])) CITY.T.splice(i, 1); } }
  const baked = K.bake(LM); baked.traverse(o => { if (o.isMesh) { o.userData.noCast = 0; } }); CITY.root.add(baked); CITY.lmBaked = baked;
}
function cityLMTick(dt, hour) {
  if (LMK.CL) for (const c of LMK.cab) { c.t = (c.t + dt * .02) % 1; const tt = c.s > 0 ? c.t : 1 - c.t; c.g.position.copy(LMK.CL).lerp(LMK.CU, tt).addScaledVector(LMK.side, c.s); }
  const t = performance.now() / 1000, px = driving ? CAR.x : P.x, pz = driving ? CAR.z : P.z, near = Math.hypot(px + 16, pz + 6) < 160;
  for (const w of LMK.walk) { w.m.visible = near; if (!near) continue; w.d = (w.d + w.v * dt) % w.tot; let d = w.d, j = 0; while (j < w.seg.length - 1 && d > w.seg[j]) { d -= w.seg[j]; j++; } const a = w.pts[j], b = w.pts[j + 1], k = d / (w.seg[j] || 1), dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    w.m.position.set(a[0] + dx * k - dz / l * w.off, 0, a[1] + dz * k + dx / l * w.off); w.m.rotation.y = Math.atan2(dx, dz); w.m.walk = w.v / 2.2; animPerson(w.m, dt, t); }
  for (const q of LMK.pig) { q.t += dt; const d = Math.hypot(q.g.position.x - px, q.g.position.z - pz);
    if (q.st === 0) { if (d < 3.2 || (driving && d < 8)) { q.st = 1; const a = Math.atan2(q.g.position.x - px, q.g.position.z - pz) + (Math.random() - .5); q.vx = Math.sin(a) * 4; q.vz = Math.cos(a) * 4; q.vy = 3.5 + Math.random() * 1.5; q.g.rotation.y = Math.atan2(-q.vz, q.vx); q.t = 0; } else if (Math.sin(q.t * 3 + q.hx) > .96) q.g.children[1].position.y = .16; else q.g.children[1].position.y = .22; }
    else if (q.st === 1) { q.g.position.x += q.vx * dt; q.g.position.z += q.vz * dt; q.g.position.y += q.vy * dt; q.vy = Math.max(.4, q.vy - dt * .6); const f = Math.sin(q.t * 28) * .9; q.wl.rotation.x = f; q.wr.rotation.x = -f; if (q.t > 5) { q.st = 2; q.t = 0; } }
    else { const tx = q.hx - q.g.position.x, tz = q.hz - q.g.position.z, l = Math.hypot(tx, tz); q.g.position.x += tx / (l || 1) * Math.min(l, 4 * dt); q.g.position.z += tz / (l || 1) * Math.min(l, 4 * dt); q.g.position.y = Math.max(0, q.g.position.y - dt * 2.2); const f = Math.sin(q.t * 24) * .7; q.wl.rotation.x = f; q.wr.rotation.x = -f; if (l < .2 && q.g.position.y <= 0 && Math.hypot(q.hx - px, q.hz - pz) > 5) { q.st = 0; q.wl.rotation.x = q.wr.rotation.x = 0; } } }
  const night = hour < 6.5 || hour > 19.5; for (const m of LMK.floods) if (m.emissive) m.emissive.setHex(night ? 0x6a4a22 : 0x000000);
}

/* ---------- n17: a small bridge for the overlays (the Joy's mission, the life in the city): they live outside the game's own scope ---------- */
function cityJoySpot() { const r = CITY.R.find(q => /Бнели/.test(cityName(q.n))); let x = -141, z = 15, h = 0; if (r) { const p = r.p, n = p.length / 2; x = p[(n - 1) * 2]; z = p[(n - 1) * 2 + 1]; h = Math.atan2(x - p[(n - 2) * 2], z - p[(n - 2) * 2 + 1]); } return {x, z, h}; }
function cityJoyBuild() { const J = cityJoySpot(); CITY.joy = J; const y = cityH(J.x, J.z), g = new THREE.Group(); g.position.set(J.x, y, J.z); g.rotation.y = J.h; CITY.root.add(g);
  /* the round sign over the door at the end of the lane — our own simple design */
  const c = document.createElement('canvas'); c.width = c.height = 256; const x2 = c.getContext('2d'); x2.fillStyle = '#0b1530'; x2.beginPath(); x2.arc(128, 128, 124, 0, 7); x2.fill(); x2.strokeStyle = '#3fb6ff'; x2.lineWidth = 12; x2.beginPath(); x2.arc(128, 128, 112, 0, 7); x2.stroke(); x2.fillStyle = '#bfe8ff'; x2.font = '700 64px Georgia,serif'; x2.textAlign = 'center'; x2.fillText("JOY'S", 128, 144); x2.font = '600 22px system-ui'; x2.fillText('BILLIARDS · BAR', 128, 182);
  const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; const sign = new THREE.Mesh(new THREE.CircleGeometry(.75, 40), new THREE.MeshBasicMaterial({map: tex})); sign.position.set(0, 3.6, 2.2); sign.rotation.y = Math.PI; g.add(sign);
  const pole = new THREE.Mesh(new THREE.BoxGeometry(.08, .08, .9), new THREE.MeshLambertMaterial({color: 0x222326})); pole.position.set(0, 3.6, 2.7); g.add(pole);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.4, .2), new THREE.MeshLambertMaterial({color: 0x1a2a44, emissive: 0x0a2050})); door.position.set(0, 1.2, 3); g.add(door);
  const glow = new THREE.Mesh(new THREE.BoxGeometry(1.6, .08, .25), new THREE.MeshBasicMaterial({color: 0x4fc3ff})); glow.position.set(0, 2.5, 2.95); g.add(glow);
  /* a tall soft light column over the door while the mission is on — seen from far away */
  const bm = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 60, 20, 1, true), new THREE.MeshBasicMaterial({color: 0x4fc3ff, transparent: true, opacity: .22, depthWrite: false, side: THREE.DoubleSide})); bm.position.set(J.x, y + 30, J.z); bm.visible = false; scene.add(bm); CITY.joyBeam = bm; }
function townBuild() {
const T = THREE, S = new T.Group(), DYN = new T.Group(), MC = {};
const isPhone = matchMedia('(max-width: 820px)').matches;
let seed = 7; const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const pick = a => a[Math.floor(rnd() * a.length)];

/* ---------- procedural textures (grey detail, tinted by the material colour) ---------- */
function ctex(n, draw) { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); draw(g, n); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; }
const gr = v => `rgb(${v},${v},${v})`;
let tseed = 3; const tr = () => { tseed = (tseed * 16807) % 2147483647; return tseed / 2147483647; };
const TX = {
  plaster: ctex(256, (g, n) => { g.fillStyle = gr(238); g.fillRect(0, 0, n, n); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${tr() < .5 ? '120,110,100' : '255,255,255'},${.03 + tr() * .06})`; const r = 4 + tr() * 30; g.beginPath(); g.arc(tr() * n, tr() * n, r, 0, 7); g.fill(); } for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(90,80,70,${.04 + tr() * .05})`; g.fillRect(tr() * n, tr() * n, 1 + tr() * 2, 10 + tr() * 50); } }),
  brick: ctex(256, (g, n) => { g.fillStyle = gr(232); g.fillRect(0, 0, n, n); const bh = 16, bw = 48; for (let r = 0; r < n / bh; r++) for (let c = -1; c < n / bw + 1; c++) { const v = 175 + Math.floor(tr() * 55); g.fillStyle = `rgb(${v},${v - 6},${v - 12})`; g.fillRect(c * bw + (r % 2) * bw / 2 + 2, r * bh + 2, bw - 4, bh - 4); } }),
  stone: ctex(256, (g, n) => { g.fillStyle = gr(150); g.fillRect(0, 0, n, n); let y = 0; while (y < n) { const h = 18 + Math.floor(tr() * 18); let x = -tr() * 40; while (x < n) { const w = 26 + tr() * 50, v = 185 + Math.floor(tr() * 60); g.fillStyle = `rgb(${v},${v - 4},${v - 12})`; g.fillRect(x + 2, y + 2, w - 3, Math.min(h, n - y) - 3); x += w; } y += h; } }),
  tile: ctex(128, (g, n) => { g.fillStyle = gr(200); g.fillRect(0, 0, n, n); for (let r = 0; r < 8; r++) for (let c = 0; c < 9; c++) { const v = 205 + Math.floor(tr() * 45); g.fillStyle = gr(v); g.beginPath(); g.ellipse(c * 16 + (r % 2) * 8, r * 16 + 12, 8, 12, 0, 0, Math.PI); g.fill(); } }),
  tin: ctex(128, (g, n) => { for (let x = 0; x < n; x += 8) { g.fillStyle = gr(250); g.fillRect(x, 0, 4, n); g.fillStyle = gr(205); g.fillRect(x + 4, 0, 4, n); } for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(140,70,30,${.1 + tr() * .15})`; g.fillRect(tr() * n, tr() * n, 6 + tr() * 20, 4 + tr() * 30); } }),
  slate: ctex(128, (g, n) => { g.fillStyle = gr(170); g.fillRect(0, 0, n, n); for (let r = 0; r < 11; r++) for (let c = 0; c < 9; c++) { g.fillStyle = gr(205 + Math.floor(tr() * 45)); g.beginPath(); const x = c * 16 + (r % 2) * 8, y = r * 12; g.moveTo(x, y); g.lineTo(x + 7, y + 5); g.lineTo(x, y + 14); g.lineTo(x - 7, y + 5); g.fill(); } }),
  cobble: ctex(256, (g, n) => { g.fillStyle = gr(168); g.fillRect(0, 0, n, n); for (let r = 0; r < 16; r++) for (let c = 0; c < 16; c++) { const v = 175 + Math.floor(tr() * 70); g.fillStyle = gr(v); const x = c * 16 + (r % 2) * 8, y = r * 16; g.beginPath(); g.roundRect ? g.roundRect(x + 1.5, y + 1.5, 13, 13, 4) : g.rect(x + 1.5, y + 1.5, 13, 13); g.fill(); } }),
  noise: ctex(256, (g, n) => { g.fillStyle = gr(240); g.fillRect(0, 0, n, n); for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${tr() < .5 ? '60,50,40' : '255,255,255'},${.05 + tr() * .08})`; g.fillRect(tr() * n, tr() * n, 2 + tr() * 4, 2 + tr() * 4); } }),
  bark: ctex(64, (g, n) => { g.fillStyle = gr(215); g.fillRect(0, 0, n, n); for (let i = 0; i < 40; i++) { g.fillStyle = gr(240 + Math.floor(tr() * 15)); g.fillRect(tr() * n, tr() * n, 6 + tr() * 14, 4 + tr() * 10); } })};
// carved wooden lattice and iron lattice (alpha cut-outs)
function latTex(kind) { return ctex(128, (g, n) => { g.clearRect(0, 0, n, n); g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 6;
  if (kind === 'wood') { g.strokeRect(3, 3, n - 6, n - 6); g.beginPath(); g.moveTo(n / 2, 0); g.lineTo(n / 2, n); g.moveTo(0, n / 2); g.lineTo(n, n / 2); g.stroke(); g.lineWidth = 5; g.beginPath(); g.arc(n / 2, n / 2, n * .3, 0, 7); g.stroke(); for (const [x, y] of [[0, 0], [n, 0], [0, n], [n, n]]) { g.beginPath(); g.arc(x, y, n * .22, 0, 7); g.stroke(); } }
  else { g.lineWidth = 5; g.beginPath(); for (let i = -n; i <= n * 2; i += 32) { g.moveTo(i, 0); g.lineTo(i + n, n); g.moveTo(i, n); g.lineTo(i + n, 0); } g.stroke(); g.fillRect(0, 0, n, 7); g.fillRect(0, n - 7, n, 7); } }); }
const LATW = latTex('wood'), LATI = latTex('iron');
const LATS = {wood: LATW,
  wood2: ctex(128, (g, n) => { g.clearRect(0, 0, n, n); g.fillStyle = '#fff'; g.fillRect(0, 0, n, 8); g.fillRect(0, n - 8, n, 8); for (let x = 0; x < n; x += 32) { g.fillRect(x + 12, 0, 8, n); g.beginPath(); g.moveTo(x + 16, 30); g.lineTo(x + 30, 64); g.lineTo(x + 16, 98); g.lineTo(x + 2, 64); g.closePath(); g.fill(); g.clearRect(x + 13, 56, 6, 16); } }),
  wood3: ctex(128, (g, n) => { g.clearRect(0, 0, n, n); g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 6; g.fillRect(0, 0, n, 8); g.fillRect(0, n - 8, n, 8); for (let x = 0; x <= n; x += 32) { g.fillRect(x - 3, 0, 6, n); g.beginPath(); g.arc(x + 16, 46, 13, Math.PI, 0); g.stroke(); g.beginPath(); g.arc(x + 16, 88, 7, 0, 7); g.stroke(); } })};

/* ---------- materials ---------- */
const mat = (c, o) => { const k = c + JSON.stringify(o || {}); return MC[k] || (MC[k] = new T.MeshLambertMaterial(Object.assign({color: c}, o || {}))); };
const tm = (c, tex, ws, extra) => { const k = 't' + c + tex.uuid + ws + JSON.stringify(extra || {}); if (MC[k]) return MC[k]; const m = new T.MeshPhongMaterial(Object.assign({color: c, map: tex, bumpMap: tex, bumpScale: .9, shininess: 5, specular: 0x0c0c0c}, extra || {})); m.userData.ws = ws; return MC[k] = m; };
const FLOODS = []; const FLOOD = (c, tex) => { const m = new T.MeshPhongMaterial({color: c, map: tex || TX.stone, bumpMap: tex || TX.stone, bumpScale: 1, shininess: 5, specular: 0x0c0c0c}); m.userData.ws = 3.2; m.userData.own = true; FLOODS.push(m); return m; };
const lat = (c, kind) => { const m = tm(c, kind === 'iron' ? LATI : (LATS[kind] || LATW), kind === 'iron' ? 1.1 : 1.0, {alphaTest: .5, side: T.DoubleSide, bumpMap: null}); m.userData.noCast = true; return m; };
const own = m => { m.userData.own = true; return m; };
const bronze = own(new T.MeshPhongMaterial({color: 0x1a120a, specular: 0x4a3a22, shininess: 30})), bronze2 = own(new T.MeshPhongMaterial({color: 0x1a120a, specular: 0x4a3a22, shininess: 30, side: T.DoubleSide})), gold = own(new T.MeshPhongMaterial({color: 0xc9a040, specular: 0xffe0a0, shininess: 70}));
const glassA = own(new T.MeshLambertMaterial({color: 0x2c3c55})), glassB = own(new T.MeshLambertMaterial({color: 0x3a4b62})), lampM = own(new T.MeshLambertMaterial({color: 0xf6efd8})), bulbM = own(new T.MeshLambertMaterial({color: 0xf1e6c8}));
const headM = own(new T.MeshLambertMaterial({color: 0xf3efe2})), tailM = own(new T.MeshLambertMaterial({color: 0xa31a1a}));
const M_ = c => typeof c === 'number' ? mat(c) : c;
const white = 0xf3f0e8, black = 0x1e1f22, iron = 0x26282b, cream = 0xece3cf;
const BRICK = c => tm(c || 0xc47a56, TX.brick, 2.4), PLAS = c => tm(c, TX.plaster, 4.5, {bumpScale: .18}), STONE = c => tm(c || 0xd2b48c, TX.stone, 3.2), TILE = c => tm(c, TX.tile, 1.8), TIN = c => tm(c, TX.tin, 1.3), SLATE = c => tm(c || 0x56606e, TX.slate, 1.4);

/* ---------- geometry helpers ---------- */
const B = (p, w, h, d, c, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), M_(c)); m.position.set(x, y + h / 2, z); p.add(m); return m; };
const Cy = (p, r1, r2, h, c, x, y, z, seg) => { const m = new T.Mesh(new T.CylinderGeometry(r1, r2, h, seg || 12), M_(c)); m.position.set(x, y + h / 2, z); p.add(m); return m; };
const Sp = (p, r, c, x, y, z, sx, sy, sz) => { const m = new T.Mesh(new T.SphereGeometry(r, 12, 9), M_(c)); m.position.set(x, y, z); m.scale.set(sx || 1, sy || 1, sz || 1); p.add(m); return m; };
const Co = (p, r, h, c, x, y, z, seg) => { const m = new T.Mesh(new T.ConeGeometry(r, h, seg || 12), M_(c)); m.position.set(x, y + h / 2, z); p.add(m); return m; };
const Pl = (p, w, h, c, x, y, z, ry) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), M_(c)); m.position.set(x, y + h / 2, z); m.rotation.y = ry || 0; p.add(m); return m; };
function gableGeo(w, h, d) { const a = w / 2, b = d / 2, v = [], q = (p1, p2, p3) => v.push(...p1, ...p2, ...p3);
  const L = [-a, 0, b], R = [a, 0, b], Tp = [0, h, b], Lb = [-a, 0, -b], Rb = [a, 0, -b], Tb = [0, h, -b];
  q(L, R, Tp); q(Rb, Lb, Tb); q(R, Rb, Tb); q(R, Tb, Tp); q(Lb, L, Tp); q(Lb, Tp, Tb); q(L, Lb, Rb); q(L, Rb, R);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g; }
const Gab = (p, w, h, d, c, x, y, z, ry) => { const m = new T.Mesh(gableGeo(w, h, d), M_(c)); m.position.set(x, y, z); m.rotation.y = ry || 0; p.add(m); return m; };
function hipRoof(p, w, d, h, c, y, top) { const m = new T.Mesh(new T.CylinderGeometry(top ?? .08, Math.SQRT1_2, 1, 4, 1), M_(c)); m.rotation.y = Math.PI / 4; m.scale.set(w * 1.04, h, d * 1.04); m.position.y = y + h / 2; p.add(m); return m; }
const half = (p, r, depth, c, x, y, z, ry) => { const m = new T.Mesh(new T.CylinderGeometry(r, r, depth, 14, 1, false, -Math.PI / 2, Math.PI), M_(c)); m.rotation.set(Math.PI / 2, 0, 0); const g = new T.Group(); g.add(m); g.position.set(x, y, z); g.rotation.y = ry || 0; p.add(g); return g; };
// lumpy low-poly blobs for foliage and rock
function blobGeo(k, amp) { const g = new T.IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), h = Math.sin(Math.round(x * 40) * 12.9 + Math.round(y * 40) * 78.2 + Math.round(z * 40) * 37.7 + k * 3.1) * 43758.5; const f = 1 + ((h - Math.floor(h)) - .5) * amp; p.setXYZ(i, x * f, y * f, z * f); } g.computeVertexNormals(); return g; }
const BLOB = [0, 1, 2, 3].map(k => blobGeo(k, .45)), ROCK = [0, 1, 2].map(k => blobGeo(k + 9, .7));
const blob = (p, r, c, x, y, z, sx, sy, sz, rock) => { const m = new T.Mesh(pick(rock ? ROCK : BLOB), M_(c)); m.position.set(x, y, z); m.scale.set(r * (sx || 1), r * (sy || 1), r * (sz || 1)); m.rotation.y = rnd() * 6; p.add(m); return m; };

/* ---------- merge: one vertex-coloured mesh for flat colours, one per textured material ---------- */
const vcMat = new T.MeshLambertMaterial({vertexColors: true});
function mergeG(gs, cols, ws) { let n = 0; for (const g of gs) n += g.attributes.position.count; const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = cols ? new Float32Array(n * 3) : null, U = new Float32Array(n * 2); let o = 0;
  gs.forEach((g, gi) => { const p = g.attributes.position.array, nn = g.attributes.normal.array, c = g.attributes.position.count; P.set(p, o * 3); N.set(nn, o * 3);
    if (C) { const col = cols[gi]; for (let i = 0; i < c; i++) { C[(o + i) * 3] = col.r; C[(o + i) * 3 + 1] = col.g; C[(o + i) * 3 + 2] = col.b; } }
    if (ws) for (let i = 0; i < c; i++) { const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], ax = Math.abs(nn[i * 3]), ay = Math.abs(nn[i * 3 + 1]), az = Math.abs(nn[i * 3 + 2]); let u, v; if (ay >= ax && ay >= az) { u = x; v = z; } else if (ax >= az) { u = z; v = y; } else { u = x; v = y; } U[(o + i) * 2] = u / ws; U[(o + i) * 2 + 1] = v / ws; }
    else if (g.attributes.uv) U.set(g.attributes.uv.array, o * 2);
    o += c; g.dispose(); });
  const G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(P, 3)); G.setAttribute('normal', new T.BufferAttribute(N, 3)); G.setAttribute('uv', new T.BufferAttribute(U, 2)); if (C) G.setAttribute('color', new T.BufferAttribute(C, 3)); G.computeBoundingSphere(); return G; }
function bake(root) { root.updateMatrixWorld(true); const vg = [], vc = [], buckets = new Map(), keep = [];
  root.traverse(o => { if (!o.isMesh) return; const m = o.material; if (m.map && !m.userData.ws) { keep.push(o); return; }
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
    if (!m.map && !m.userData.own && !m.transparent) { vg.push(g); vc.push(m.color); } else { if (!buckets.has(m)) buckets.set(m, []); buckets.get(m).push(g); } });
  const out = new T.Group(); if (vg.length) out.add(new T.Mesh(mergeG(vg, vc), vcMat));
  for (const [m, gs] of buckets) out.add(new T.Mesh(mergeG(gs, null, m.userData.ws), m));
  for (const k of keep) { const c = k.clone(); k.matrixWorld.decompose(c.position, c.quaternion, c.scale); out.add(c); }
  out.traverse(o => { if (o.isMesh) { o.castShadow = !o.material.userData.noCast; o.receiveShadow = true; } }); return out; }

const AT = (x, z) => H(x, z);
const along = (p, x, z, ry) => { const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; p.add(g); return g; };
function win(p, x, y, z, w, h, frame, ry, sh, arch, ped) { const g = new T.Group(); B(g, w + .2, h + .2, .06, frame, 0, -.1, 0); B(g, w, h, .07, rnd() < .55 ? glassA : glassB, 0, 0, .02); B(g, .05, h, .09, frame, 0, 0, .04); B(g, w, .05, .09, frame, 0, h * .62, .04);
  B(g, w + .35, .1, .28, 0xe6ded0, 0, -.18, .12); if (arch) half(g, w / 2 + .1, .08, frame, 0, h - .05, .02); else B(g, w + .3, .14, .12, 0xe6ded0, 0, h + .05, .06);
  if (ped && !arch) { Gab(g, w + .6, .32, .22, 0xefe8da, 0, h + .2, .1); for (const s of [-1, 1]) B(g, .1, h + .1, .1, 0xefe8da, s * (w / 2 + .14), -.12, .07); }
  if (sh) for (const s of [-1, 1]) B(g, w / 2 + .05, h + .05, .05, sh, s * (w * .75 + .05), -.02, .04); g.position.set(x, y, z); g.rotation.y = ry || 0; p.add(g); }
function lamp(p, x, z, y) { y = y ?? AT(x, z); const g = along(p, x, z); Cy(g, .09, .14, 4.2, iron, 0, y, 0, 8); Cy(g, .2, .2, .5, iron, 0, y, 0, 8); B(g, .9, .07, .07, iron, .4, y + 4.05, 0); B(g, .34, .42, .34, lampM, .8, y + 3.55, 0); Co(g, .32, .25, iron, .8, y + 3.97, 0, 4); const f = new T.Object3D(); f.position.set(.8, y + 3.75, 0); f.userData.halo = 2; g.add(f); }
const LEAF = [0x5a8a3a, 0x67943f, 0x4f7d34, 0x739b47];
function plane(p, x, z, s) { s = (s || 1) * .72; const y = AT(x, z), g = along(p, x, z, rnd() * 6), bark = tm(0xb5aa96, TX.bark, 1.5); Cy(g, .28 * s, .42 * s, 3.6 * s, bark, 0, y, 0, 8);
  for (const a of [.6, -.7]) { const b = Cy(g, .12 * s, .18 * s, 2 * s, bark, a * s, y + 3 * s, 0, 6); b.rotation.z = -a; }
  for (const [dx, dy, dz, r] of [[0, 5.2, 0, 2.4], [1.7, 4.6, .6, 1.8], [-1.6, 4.7, -.6, 1.9], [.4, 6.3, -.4, 1.7], [-.6, 4.4, 1.5, 1.5], [.8, 4.4, -1.6, 1.5]]) blob(g, r * s, pick(LEAF), dx * s, y + dy * s, dz * s, 1, .82, 1); }
function cypress(p, x, z, s) { s = s || 1; const y = AT(x, z); Cy(p, .18, .24, 1.2, 0x5a4a3a, x, y, z, 5); blob(p, .95 * s, 0x2f4d2c, x, y + 4 * s, z, 1, 4.2, 1); }
function bush(p, x, y, z, r) { blob(p, r || .8, pick(LEAF), x, y + (r || .8) * .5, z, 1.2, .8, 1.2); }
function dog(lying) { const g = new T.Group(), f = pick([0xc9a36b, 0xb08850, 0xd8c39a, 0x8a6a4a]); Sp(g, .42, f, 0, lying ? .35 : .72, 0, 1.6, .85, .85); Sp(g, .25, f, .72, lying ? .55 : 1.05, 0, 1.15, 1, .95); Sp(g, .12, f, .98, lying ? .5 : .98, 0, 1.3, .8, .9);
  for (const z of [-.12, .12]) { const e = Co(g, .08, .2, f, .66, lying ? .72 : 1.22, z, 5); } B(g, .02, .09, .07, 0xf2c200, .64, lying ? .8 : 1.3, .14);
  if (!lying) for (const [x, z] of [[.45, -.2], [.45, .2], [-.45, -.2], [-.45, .2]]) Cy(g, .07, .07, .55, f, x, 0, z, 6); else for (const z of [-.25, .25]) B(g, .6, .12, .14, f, .55, .05, z);
  const t = Cy(g, .05, .04, .5, f, -.7, lying ? .3 : .8, 0, 5); t.rotation.z = lying ? 1.3 : .8; g.scale.setScalar(.48); return g; }
const CATC = [[0x8a8580, 0x5e5a56], [0xd98a3a, 0xa8621f], [0x232327, 0x111114], [0xf2efe8, 0x2a2a2a], [0xe8d8c0, 0xb0703a], [0x9a8a78, 0x5a4a3a]];
function cat(pose, ci) { const [c, s2] = CATC[ci % CATC.length], g = new T.Group(), eye = ci === 2 ? 0xd8c23a : 0x8ab83a;
  const head = (x, y) => { Sp(g, .1, c, x, y, 0, 1, .9, 1.05); for (const z of [-.055, .055]) { Co(g, .035, .08, z > 0 ? c : s2, x - .01, y + .06, z, 4); Sp(g, .017, eye, x + .085, y + .02, z * .7); } Sp(g, .04, ci === 3 ? 0xf2efe8 : c, x + .08, y - .03, 0, 1, .7, 1); };
  if (pose === 'sit') { Sp(g, .15, c, 0, .17, 0, .95, 1.25, .85); Sp(g, .11, ci === 3 ? 0xf2efe8 : c, .07, .27, 0, .9, 1.2, .9); head(.1, .44); for (const z of [-.045, .045]) Cy(g, .022, .025, .2, c, .12, 0, z, 5); const t = Cy(g, .025, .02, .36, s2, -.05, .02, .14, 5); t.rotation.x = Math.PI / 2; t.rotation.z = .3; }
  else if (pose === 'loaf') { Sp(g, .16, c, 0, .13, 0, 1.55, .75, .85); head(.24, .2); const t = Cy(g, .025, .02, .38, s2, -.1, .04, .14, 5); t.rotation.z = Math.PI / 2; t.rotation.y = .4; }
  else { Sp(g, .15, c, 0, .26, 0, 1.6, .75, .75); head(.27, .34); for (const [x, z] of [[.15, -.05], [.15, .05], [-.15, -.05], [-.15, .05]]) Cy(g, .022, .025, .22, c, x, 0, z, 5); const t = Cy(g, .022, .018, .4, s2, -.32, .3, 0, 5); t.rotation.z = .6; }
  if (ci === 0 || ci === 5) for (const x of [-.1, 0, .1]) { const st = B(g, .03, .02, .2, s2, x, pose === 'loaf' ? .25 : pose === 'sit' ? .3 : .37, 0); st.scale.set(1, 1, pose === 'sit' ? .8 : 1); }
  if (ci === 3) Sp(g, .09, s2, -.05, pose === 'walk' ? .34 : .22, .05, 1.2, .6, .8);
  g.scale.setScalar(.72); return g; }
function horseRider(g, hy) { const Br = bronze, sp = (r, x, y, z, sx, sy, sz, rz) => { const m = Sp(g, r, Br, x, hy + y, z, sx, sy, sz); if (rz) m.rotation.z = rz; return m; };
  const cyl = (r1, r2, h, x, y, z, rz, rx) => { const m = new T.Mesh(new T.CylinderGeometry(r1, r2, h, 12), Br); m.position.set(x, hy + y, z); m.rotation.z = rz || 0; m.rotation.x = rx || 0; g.add(m); return m; };
  sp(1.06, 0, 1.95, 0, 1.45, .72, .6); sp(.64, .92, 2.02, 0, 1.0, 1.08, .92); sp(.66, -.98, 2.08, 0, 1.02, 1.04, .96); sp(.5, -.1, 1.62, 0, 1.6, .5, .78);
  cyl(.3, .52, 1.5, 1.42, 2.78, 0, -.72); sp(.33, 1.18, 2.55, 0, 1.1, 1.1, .9);
  const hd = sp(.3, 2.12, 3.28, 0, 2.0, .95, .78, -.95); sp(.2, 2.42, 2.86, 0, 1.25, 1.05, .95); sp(.12, 2.5, 2.74, 0, 1.4, .8, 1.1);
  for (const z of [-.12, .12]) { const e = Co(g, .07, .3, Br, 1.95, hy + 3.55, z, 6); e.rotation.z = -.25; }
  for (let i = 0; i < 9; i++) { const t = i / 8, m = B(g, .16, .32, .07, Br, 1.05 + t * .85, hy + 2.95 + t * .75, 0); m.rotation.z = -.75 + Math.sin(i * 2.1) * .2; }
  const leg = (x, z, raised) => { if (!raised) { cyl(.22, .15, .92, x, 1.18, z); sp(.14, x, .72, z, 1, 1.1, 1); cyl(.11, .09, .62, x, .4, z); cyl(.13, .15, .16, x + .03, .07, z); }
    else { cyl(.22, .15, .85, x + .3, 1.32, z, .95); sp(.14, x + .62, 1.08, z); cyl(.11, .09, .6, x + .55, .8, z, -.45); cyl(.13, .15, .16, x + .45, .5, z, -.45); } };
  leg(.95, .27, 1); leg(.95, -.27); leg(-1.02, .27); leg(-1.0, -.27);
  for (const z of [-.25, .25]) sp(.35, -1.05, 1.45, z, .9, 1.4, .6);
  let tx = -1.6, ty = 2.25; for (let i = 0; i < 6; i++) { const a = .55 + i * .2; cyl(.14 - i * .015, .12 - i * .015, .42, tx, ty, 0, a); tx -= Math.sin(a) * .36; ty -= Math.cos(a) * .36; }
  B(g, 1.0, .12, 1.3, Br, .05, hy + 2.55, 0); for (const z of [-.6, .6]) { const sd = B(g, .9, .05, .02, 0xb08a3a, .05, hy + 2.2, z); }
  // rider
  for (const s2 of [-1, 1]) { const th = cyl(.13, .11, .75, .25, 2.55, s2 * .42, .2, s2 * .5); cyl(.1, .085, .72, .22, 1.95, s2 * .62, -.15, s2 * .12); sp(.1, .3, 1.58, s2 * .66, 1.9, .8, 1); }
  cyl(.27, .3, .95, .05, 3.05, 0, -.08); sp(.33, .08, 3.45, 0, 1, .7, 1.15); cyl(.08, .09, .2, .1, 3.72, 0);
  sp(.2, .12, 3.95, 0, 1, 1.1, .95); sp(.21, .1, 4.03, 0, 1, .8, 1.02); Co(g, .1, .42, Br, .1, hy + 4.15, 0, 8); for (let i = 0; i < 5; i++) B(g, .2, .1, .04, Br, .02 - i * .08, hy + 4.2 - i * .09, 0);
  const cl = new T.Mesh(new T.CylinderGeometry(.34, .85, 1.85, 14, 1, true, Math.PI * 1.05, Math.PI * .9), bronze2); cl.position.set(-.05, hy + 3.0, 0); cl.rotation.z = .18; g.add(cl);
  for (const s2 of [-1, 1]) sp(.13, .1, 3.58, s2 * .34);
  cyl(.075, .085, .68, .28, 3.86, .38, -.35); cyl(.065, .075, .6, .45, 4.42, .4, -.15); sp(.08, .52, 4.76, .41); B(g, .04, .5, .14, Br, .52, hy + 4.8, .41);
  cyl(.075, .085, .6, .3, 3.32, -.38, -1.2); sp(.075, .55, 3.18, -.36); for (const z of [-.33, .33]) { const r = B(g, 1.55, .025, .025, Br, 1.3, hy + 3.0, z * .5); r.rotation.z = -.15; }
  const sw = B(g, .06, 1.15, .1, Br, -.25, hy + 1.9, -.5); sw.rotation.z = .5; }
return {kit:{movers:[],B,CL:null,Co,Cy,FLOOD,FLOODS,Gab,STONE,Sp,TIN,bake,blob,cat,dog,glassA,gold,hipRoof,horseRider,iron,lamp,mat,white}}}
/* ---------- cars, built like cars: a curved body with wheel arches, a cabin with real glass, pillars, lights, plates, wheels with rims ----------
   Generic shapes only: no brand, no badge, no real plate. Forward is +z, ground is y = 0. One template per type, shared by every car of that type. */
const CARX = {tpl: {}, paint: {}, mats: null};
const CX_TYPES = {
  crossover: {L: 4.75, W: 1.92, H: 1.63, belt: 1.03, hood: .92, sill: .34, r: .37, tw: .26, wb: 2.9, nose: .95, fast: 1, clad: 1},
  suv:       {L: 4.7,  W: 1.9,  H: 1.78, belt: 1.06, hood: .98, sill: .38, r: .38, tw: .27, wb: 2.78, nose: .9, box: 1, clad: 1, rails: 1},
  sedan:     {L: 4.65, W: 1.82, H: 1.45, belt: .9,  hood: .78, sill: .3,  r: .33, tw: .24, wb: 2.75, nose: .98, trunk: 1},
  hatch:     {L: 4.1,  W: 1.78, H: 1.48, belt: .92, hood: .8,  sill: .3,  r: .32, tw: .23, wb: 2.6, nose: .85, hatch: 1},
  minivan:   {L: 5.1,  W: 1.96, H: 1.76, belt: 1.0, hood: .92, sill: .33, r: .35, tw: .25, wb: 3.05, nose: .75, box: 1},
  van:       {L: 5.95, W: 2.02, H: 2.55, belt: 1.18, hood: 1.0, sill: .36, r: .36, tw: .25, wb: 3.66, nose: .62, box: 1, tall: 1}};
function cxMats() {
  if (CARX.mats) return CARX.mats;
  const P = (c, sh, sp) => new THREE.MeshPhongMaterial({color: c, shininess: sh, specular: sp});
  const m = {
    glass: new THREE.MeshPhongMaterial({color: 0x10151b, specular: 0x9aa8b8, shininess: 140, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1}),
    plastic: new THREE.MeshLambertMaterial({color: 0x1b1c1f}), trim: P(0x2a2c30, 30, 0x222222), chrome: P(0xc9ced4, 110, 0xffffff),
    tyre: new THREE.MeshLambertMaterial({color: 0x1a1a1c}), rim: P(0x9aa1a8, 80, 0x888888), rimDark: P(0x34373c, 60, 0x555555),
    head: new THREE.MeshPhongMaterial({color: 0xeef3ff, emissive: 0x9aa4b4, shininess: 120, specular: 0xffffff}),
    tail: new THREE.MeshPhongMaterial({color: 0x7a0a10, emissive: 0x2a0204, shininess: 100, specular: 0xffaaaa}),
    amber: new THREE.MeshPhongMaterial({color: 0xe08a1a, emissive: 0x4a2a00, shininess: 80})};
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 64, 6, 32, 64, 62); gr.addColorStop(0, 'rgba(0,0,0,.62)'); gr.addColorStop(.55, 'rgba(0,0,0,.42)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 128);
  m.shadow = new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4});
  return CARX.mats = m;
}
function cxPaint(col) { if (!CARX.paint[col]) CARX.paint[col] = new THREE.MeshPhongMaterial({color: col, shininess: 70, specular: 0x4a4a4a}); return CARX.paint[col]; }
/* a generic Georgian-style plate: white, a blue strip, random letters — never a real number */
const CX_PLATES = [];
function cxPlate() {
  if (CX_PLATES.length < 10) { const c = document.createElement('canvas'); c.width = 256; c.height = 56; const g = c.getContext('2d'); g.fillStyle = '#f4f4f2'; g.fillRect(0, 0, 256, 56); g.strokeStyle = '#222'; g.lineWidth = 3; g.strokeRect(2, 2, 252, 52); g.fillStyle = '#1f4fa8'; g.fillRect(4, 4, 30, 48); g.fillStyle = '#fff'; g.font = 'bold 14px sans-serif'; g.textAlign = 'center'; g.fillText('GE', 19, 46);
    const A = 'ABEHKMNOPTXZ', r = () => A[Math.floor(Math.random() * A.length)], d = () => Math.floor(Math.random() * 10); g.fillStyle = '#111'; g.font = 'bold 34px Arial, sans-serif'; g.fillText(`${r()}${r()}-${d()}${d()}${d()}-${r()}${r()}`, 146, 41);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; CX_PLATES.push(new THREE.MeshLambertMaterial({map: t})); }
  return CX_PLATES[Math.floor(Math.random() * CX_PLATES.length)];
}
/* smooth shading across gentle curves, a sharp edge where the angle is large (non-indexed geometry) */
function cxSmooth(g, crease) {
  const p = g.attributes.position.array, n = p.length / 9, fn = new Float32Array(n * 3), cs = Math.cos((crease || 48) * Math.PI / 180), map = new Map(), key = i => Math.round(p[i * 3] * 500) + ',' + Math.round(p[i * 3 + 1] * 500) + ',' + Math.round(p[i * 3 + 2] * 500);
  for (let f = 0; f < n; f++) { const a = f * 9, ux = p[a + 3] - p[a], uy = p[a + 4] - p[a + 1], uz = p[a + 5] - p[a + 2], vx = p[a + 6] - p[a], vy = p[a + 7] - p[a + 1], vz = p[a + 8] - p[a + 2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; fn[f * 3] = x / l; fn[f * 3 + 1] = y / l; fn[f * 3 + 2] = z / l;
    for (let k = 0; k < 3; k++) { const kk = key(f * 3 + k); if (!map.has(kk)) map.set(kk, []); map.get(kk).push(f); } }
  const nor = new Float32Array(p.length);
  for (let f = 0; f < n; f++) for (let k = 0; k < 3; k++) { const v = f * 3 + k, list = map.get(key(v)); let x = 0, y = 0, z = 0; for (const o of list) { const d = fn[o * 3] * fn[f * 3] + fn[o * 3 + 1] * fn[f * 3 + 1] + fn[o * 3 + 2] * fn[f * 3 + 2]; if (d >= cs) { x += fn[o * 3]; y += fn[o * 3 + 1]; z += fn[o * 3 + 2]; } } const l = Math.hypot(x, y, z) || 1; nor[v * 3] = x / l; nor[v * 3 + 1] = y / l; nor[v * 3 + 2] = z / l; }
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); return g;
}
const cxSS = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/* the side profile, resampled so the body can be shaped smoothly */
function cxResample(pts, step) { const out = []; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; out.push(a); if (a.keep && b.keep) continue; const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor(L / step); for (let k = 1; k < n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } return out; }
function cxExtrude(pts, width, bevel, shapeFn) {
  const sh = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  let g = new THREE.ExtrudeGeometry(sh, {depth: width - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * .8, bevelSegments: 3, curveSegments: 6});
  g.translate(0, 0, -(width - 2 * bevel) / 2); g.rotateY(-Math.PI / 2);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setX(i, x * shapeFn(y, z)); }
  if (g.index) g = g.toNonIndexed(); return cxSmooth(g, 50);
}
function cxTemplate(type) {
  if (CARX.tpl[type]) return CARX.tpl[type];
  const T = CX_TYPES[type] || CX_TYPES.sedan, {L, W, H, belt, hood, sill, r, tw, wb} = T, hl = L / 2, hw = W / 2, E = .055;
  const zf = wb / 2 + (T.tall ? .55 : .05), zr = -wb / 2 + (T.tall ? .55 : .05), ra = r + .07;
  /* key stations along the car */
  const zA = hl - T.nose - (T.tall ? 0 : .25), rake = T.tall ? .9 : T.box ? .62 : .5, zRF = zA - (H - belt) / Math.tan(rake + .35) * (T.tall ? .35 : 1);
  const zC = T.fast ? -hl + .32 : T.trunk ? -hl + .95 : T.hatch ? -hl + .2 : -hl + .12, zRR = T.fast ? zC + 1.05 : T.trunk ? zC + .55 : T.hatch ? zC + .22 : zC + .08;
  const zB = (zA + zRR) / 2 + (T.tall ? .4 : .05), tailTop = T.trunk ? belt + .08 : T.box || T.hatch ? belt + .02 : belt - .02;
  /* body: bottom with two wheel arches, nose, hood, belt, tail */
  const body = [[-hl + .14, sill]];
  const arch = zc => { const a = Math.asin(Math.min(1, (r - sill) / ra)); for (let k = 0; k <= 14; k++) { const th = Math.PI + a - (Math.PI + 2 * a) * k / 14; const p = [zc + ra * Math.cos(th), r + ra * Math.sin(th)]; p.keep = 1; body.push(p); } };
  arch(zr); arch(zf);
  body.push([hl - .16, sill], [hl - .03, sill + .14], [hl, sill + .32], [hl - .02, hood - .14], [hl - .14, hood - .02], [hl - .4, hood + .02], [zA + .25, belt + .03], [zA, belt]);
  body.push([zC, belt]);
  if (T.trunk) body.push([zC - .05, tailTop], [-hl + .12, tailTop]);
  body.push([-hl + .05, tailTop - .06], [-hl, tailTop - .24], [-hl + .01, sill + .3], [-hl + .06, sill + .1]);
  const bodyShape = (y, z) => { const e = Math.abs(z) / hl; return (1 - .05 * cxSS(belt - .3, belt + .02, y)) * (1 - .045 * (1 - cxSS(sill, sill + .16, y))) * (1 - .19 * cxSS(.7, 1.02, e) * (.6 + .4 * cxSS(sill, belt, y))); };
  const geos = {paint: [], glass: [], plastic: [], trim: [], chrome: [], tyre: [], rim: [], head: [], tail: [], amber: []};
  geos.paint.push(cxExtrude(cxResample(body, .18), W, .07, bodyShape));
  /* cabin: windshield, roof, rear pillar — narrower at the top (tumblehome) */
  const cab = [[zA - .02, belt - .01], [zA - (zA - zRF) * .5, belt + (H - belt) * .5], [zRF, H - .03], [zRF - .25, H], [(zRF + zRR) / 2, H + .02], [zRR + .2, H], [zRR, H - .04]];
  if (T.fast) cab.push([zRR - .45, H - .2], [zC + .25, belt + .22]);
  cab.push([zC, belt - .01]);
  const cw0 = hw - .08, chw = y => (cw0 - .02) * (1 - .17 * cxSS(belt, H, y));
  const cabShape = (y, z) => (1 - .17 * cxSS(belt, H, y)) * (1 - .05 * cxSS(.8, 1, Math.abs(z) / hl));
  geos.paint.push(cxExtrude(cxResample(cab, .2), cw0 * 2, .05, cabShape));
  /* glass: side windows (front door, rear door + quarter), windshield, rear window */
  const side = (poly, s) => { const sh = new THREE.ShapeGeometry(new THREE.Shape(poly.map(p => new THREE.Vector2(p[0], p[1])))); const p = sh.attributes.position, g = new THREE.BufferGeometry(), a = []; const ix = sh.index.array;
    for (let i = 0; i < ix.length; i++) { const zz = p.getX(ix[i]), yy = p.getY(ix[i]); a.push(s * (chw(yy) * (1 - .05 * cxSS(.8, 1, Math.abs(zz) / hl)) + .045), yy, zz); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.computeVertexNormals(); return g; };
  const yb = belt + .05, yt = H - .08, aT = (yt - belt) / (H - belt);
  const fw = [[zA - .1, yb], [zA - (zA - zRF) * aT - .06, yt], [zB + .05, yt], [zB + .05, yb]];
  const rw = T.fast ? [[zB - .05, yb], [zB - .05, yt], [zRR + .1, yt], [zRR - .38, H - .25], [zC + .45, yb]] : T.trunk ? [[zB - .05, yb], [zB - .05, yt], [zRR + .12, yt], [zC + .3, yb]] : [[zB - .05, yb], [zB - .05, yt], [zRR + .1, yt], [zRR + .05, yb]];
  for (const s of [-1, 1]) { geos.glass.push(side(fw, s), side(rw, s)); }
  const quad = (z0, y0, z1, y1, inset) => { const d = [z1 - z0, y1 - y0], dl = Math.hypot(d[0], d[1]), n = [d[1] / dl, -d[0] / dl], o = .065; const w0 = chw(y0) - inset, w1 = chw(y1) - inset, g = new THREE.BufferGeometry();
    const P0 = [-w0, y0 + n[1] * o, z0 + n[0] * o], P1 = [w0, y0 + n[1] * o, z0 + n[0] * o], P2 = [w1, y1 + n[1] * o, z1 + n[0] * o], P3 = [-w1, y1 + n[1] * o, z1 + n[0] * o];
    g.setAttribute('position', new THREE.Float32BufferAttribute([...P0, ...P1, ...P2, ...P0, ...P2, ...P3], 3)); g.computeVertexNormals(); return g; };
  geos.glass.push(quad(zA - .03, belt + .04, zRF + .02, H - .06, .08));
  if (T.fast) geos.glass.push(quad(zRR - .05, H - .08, zC + .3, belt + .14, .1)); else geos.glass.push(quad(zRR - .01, H - .06, zC + .02, (T.trunk ? belt + .1 : belt + .1), .08));
  /* a dark B-pillar and window trim */
  const box = (arr, sx, sy, sz, x, y, z, rx, ry, rz) => { const g = new THREE.BoxGeometry(sx, sy, sz); if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0))); g.translate(x, y, z); arr.push(g.toNonIndexed()); return g; };
  for (const s of [-1, 1]) { box(geos.trim, .02, yt - yb + .04, .1, s * (chw((yb + yt) / 2) + .05), (yb + yt) / 2, zB, 0, 0, s * .1); box(geos.chrome, .015, .018, (zA - .1) - (T.fast ? zC + .45 : zRR + .05), s * (chw(yb) + .055), yb - .02, ((zA - .1) + (T.fast ? zC + .45 : zRR + .05)) / 2); }
  /* lights, grille, bumpers, plates' recesses */
  for (const s of [-1, 1]) { box(geos.plastic, .52, .11, .12, s * (hw - .36), hood - .1, hl - .1 + E); box(geos.head, .44, .05, .04, s * (hw - .37), hood - .08, hl - .035 + E); box(geos.amber, .12, .03, .03, s * (hw - .16), hood - .13, hl - .045 + E); }
  if (T.fast || T.box) box(geos.tail, W - .34, .045, .05, 0, tailTop - .1, -hl + .03 - E);
  for (const s of [-1, 1]) { box(geos.tail, .4, .1, .05, s * (hw - .3), tailTop - .14, -hl + .035 - E); box(geos.tail, .1, .03, .03, s * (hw - .2), sill + .16, -hl + .02 - E); }
  box(geos.plastic, W * .56, .14, .06, 0, sill + .36, hl - .03 + E); box(geos.trim, W * .5, .02, .065, 0, sill + .38, hl - .025 + E);
  box(geos.plastic, W - .2, .1, .1, 0, sill + .05, hl - .07 + E); box(geos.plastic, W - .16, .14, .08, 0, sill + .1, -hl + .06 - E);
  /* side: sills, arch cladding, door seams, handles, mirrors */
  for (const s of [-1, 1]) {
    const xs = s * (hw * .955 + .005);
    box(geos.plastic, .05, .1, (zf - ra) - (zr + ra) - .06, xs, sill + .05, (zf + zr) / 2);
    if (T.clad) for (const zc of [zf, zr]) { const t = new THREE.TorusGeometry(ra + .015, .045, 6, 18, Math.PI + .5); t.rotateZ(-.25); t.rotateY(Math.PI / 2); t.translate(s * (hw * .955), r, zc); geos.plastic.push(t.toNonIndexed()); }
    const seamY = (sill + belt) / 2 + .02, seamH = belt - sill - .2, xw = s * (hw * (1 - .03) + .006);
    for (const zz of [zB, zf - ra - .08, T.tall ? zB - 1.4 : zr + ra + .1]) box(geos.trim, .012, seamH, .012, xw, seamY, zz);
    for (const zz of [zB + .5, zB - .5]) box(geos.chrome, .025, .03, .16, s * (hw * .95 + .012), belt - .14, zz);
    box(geos.trim, .16, .1, .08, s * (chw(belt + .1) + .09), belt + .1, zA - .14);
  }
  if (T.rails) for (const s of [-1, 1]) box(geos.trim, .04, .05, (zRF - zRR) * .9, s * (chw(H) - .1), H + .045, (zRF + zRR) / 2);
  /* wheels: a rounded tyre, a five-spoke rim, a hub */
  const rr = r * .64, tyre = new THREE.LatheGeometry([[rr, -tw / 2], [r * .9, -tw / 2], [r - .01, -tw / 2 + .035], [r, 0], [r - .01, tw / 2 - .035], [r * .9, tw / 2], [rr, tw / 2]].map(p => new THREE.Vector2(p[0], p[1])), 22); tyre.rotateZ(Math.PI / 2);
  for (const zc of [zf, zr]) for (const s of [-1, 1]) { const xw = s * (hw - tw / 2 - .03);
    const t = tyre.clone(); t.translate(xw, r, zc); geos.tyre.push(t.toNonIndexed());
    const disc = new THREE.CylinderGeometry(rr, rr, tw * .78, 22); disc.rotateZ(Math.PI / 2); disc.translate(xw, r, zc); geos.rim.push(disc.toNonIndexed());
    const fc = new THREE.CylinderGeometry(rr * .96, rr * .96, .012, 22); fc.rotateZ(Math.PI / 2); fc.translate(xw + s * tw * .4, r, zc); geos.plastic.push(fc.toNonIndexed());
    for (let k = 0; k < 5; k++) { const g = new THREE.BoxGeometry(.025, rr * .86, .07); g.translate(0, rr * .45, 0); g.rotateX(k * Math.PI * 2 / 5); g.translate(xw + s * tw * .42, r, zc); geos.rim.push(g.toNonIndexed()); }
    const hub = new THREE.CylinderGeometry(.06, .07, .03, 12); hub.rotateZ(Math.PI / 2); hub.translate(xw + s * tw * .43, r, zc); geos.chrome.push(hub.toNonIndexed()); }
  /* merge every slot into one geometry */
  const merge = list => { let n = 0; for (const g of list) n += g.attributes.position.count; const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
    for (let g of list) { if (g.index) g = g.toNonIndexed(); if (!g.attributes.normal) g.computeVertexNormals(); pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
    const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); m.computeBoundingSphere(); return m; };
  const tpl = {T, slots: {}, plateF: [0, sill + .17, hl + .03 + E], plateR: [0, T.trunk ? tailTop - .3 : sill + .42, -hl - .012 - E], zA, zRF, zRR, zC, zB, hl, hw};
  for (const k in geos) if (geos[k].length) tpl.slots[k] = merge(geos[k]);
  tpl.shadow = new THREE.PlaneGeometry(W + .5, L + .6); tpl.shadow.rotateX(-Math.PI / 2); tpl.shadow.translate(0, .022, 0);
  tpl.plate = new THREE.PlaneGeometry(.52, .115);
  return CARX.tpl[type] = tpl;
}
const CX_COLS = [0x3a3d42, 0x1c1e21, 0xe9e9e6, 0xb9bdc2, 0x8c9096, 0x24344f, 0x5a1f22, 0x2f3a2e, 0xd8d4cb, 0x46484c, 0x7a7f86, 0x0f1012, 0xf2f2ef];
function randCarX() { const r = Math.random(); return {type: r < .3 ? 'crossover' : r < .5 ? 'sedan' : r < .66 ? 'suv' : r < .8 ? 'hatch' : r < .93 ? 'minivan' : 'van', col: CX_COLS[Math.floor(Math.random() * CX_COLS.length)]}; }
function mkCarX(o) {
  o = o || randCarX(); const t = cxTemplate(o.type || 'sedan'), M = cxMats(), g = new THREE.Group();
  for (const k in t.slots) { const mat = k === 'paint' ? cxPaint(o.col ?? 0x8c9096) : k === 'rim' && (o.type === 'crossover' || o.dark) ? M.rimDark : M[k]; const m = new THREE.Mesh(t.slots[k], mat); m.castShadow = k === 'paint'; m.receiveShadow = k === 'paint'; if (k !== 'paint') m.userData.noCast = 1; g.add(m); }
  const sh = new THREE.Mesh(t.shadow, M.shadow); sh.renderOrder = -1; sh.userData.noCast = 1; g.add(sh);
  for (const [p, ry] of [[t.plateF, 0], [t.plateR, Math.PI]]) { const pl = new THREE.Mesh(t.plate, cxPlate()); pl.position.set(...p); pl.rotation.y = ry; g.add(pl); }
  g.userData.carx = {type: o.type, col: o.col, len: t.T.L, wid: t.T.W, H: t.T.H};
  return g;
}
/* ==================== look and feel: sun and shadows, real doors, street trees, the camera indoors, city views ==================== */
/* ---------- light: the sun over the town, colour-managed like the diorama ---------- */
let sunT = null;
const ssm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, isPh = matchMedia('(max-width: 820px)').matches;
const TOWNMATS = new Set();
function lookSetup() {
  R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.0;
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  sunT = new THREE.DirectionalLight(0xfff0d8, 1.0); sunT.castShadow = true; const s = isPh ? 2048 : 3072; sunT.shadow.mapSize.set(s, s);
  Object.assign(sunT.shadow.camera, {left: -28, right: 28, top: 28, bottom: -28, near: 1, far: 300}); sunT.shadow.bias = -.0004; sunT.shadow.normalBias = .35; scene.add(sunT, sunT.target);
  /* the town's materials were made for this pipeline; the game's own (rooms, people, props) are converted so they keep their colours */
  const mark = o => o.traverse(m => { if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach(q => TOWNMATS.add(q)); });
  if (TOWN) mark(TOWN.ROOT); for (const k in BV) { BV[k].floors.forEach(mark); if (BV[k].roof) mark(BV[k].roof); } TREES.forEach(t => mark(t.g));
  const done = new Set();
  scene.traverse(o => { if (!o.isMesh && !o.isSkinnedMesh) return; const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) { if (!m || TOWNMATS.has(m) || done.has(m)) continue; done.add(m);       for (const key of ['map', 'emissiveMap']) if (m[key] && m[key].encoding !== THREE.sRGBEncoding) { m[key].encoding = THREE.sRGBEncoding; m[key].needsUpdate = true; } m.needsUpdate = true; } });
  linSafe = true;
  scene.traverse(o => { if (!o.isMesh) return; const m = Array.isArray(o.material) ? o.material[0] : o.material; const see = m && !m.transparent && !(m.isMeshBasicMaterial); o.castShadow = !!see && !o.userData.noCast; o.receiveShadow = true; });
  if (TOWN) TOWN.ROOT.traverse(o => { if (o.isMesh && o.geometry && o.geometry.boundingSphere === null) o.geometry.computeBoundingSphere(); });
}
let linSafe = false;
/* a material made later (people, props) is converted the moment it first shows up */
function linNew(root) { if (!linSafe) return; root.traverse(o => { if (!o.isMesh || o.userData.lin) return; o.userData.lin = 1; const mats = Array.isArray(o.material) ? o.material : [o.material];
  for (const m of mats) { if (!m || TOWNMATS.has(m) || m.userData.lin) continue; m.userData.lin = 1; if (m.map && m.map.encoding !== THREE.sRGBEncoding) { m.map.encoding = THREE.sRGBEncoding; m.map.needsUpdate = true; } m.needsUpdate = true; }
  const m0 = Array.isArray(o.material) ? o.material[0] : o.material; o.castShadow = !!(m0 && !m0.transparent) && !o.userData.noCast; o.receiveShadow = true; }); }
const _hor = new THREE.Color(), _sd = new THREE.Vector3();
function townEnv(inside) {
  if (!sunT) return; const h = gameHour(), el = Math.sin((h - 6.5) / 13 * Math.PI) * 1.02, az = Math.PI / 2 - (h - 6.5) / 13 * Math.PI, day = ssm(-.06, .18, el), night = 1 - ssm(-.22, .02, el), wet = (typeof WX !== 'undefined' ? WX.fall || 0 : 0), dim = 1 - wet * .55;
  _sd.set(Math.cos(el) * Math.sin(az), Math.max(.12, Math.sin(el)), Math.cos(el) * Math.cos(az)).normalize();
  /* sky: day blue-grey, golden at the ends of the day, deep blue at night; rain greys it */
  const dusk = ssm(.35, 0, Math.abs(el)) * (1 - night * .7);
  _hor.setHex(0xd2e1ec).lerp(new THREE.Color(0xf2b47c), dusk * .75).lerp(new THREE.Color(0x172030), night).lerp(new THREE.Color(night > .5 ? 0x1c2028 : 0x9aa3a8), wet * .7);
  if (scene.background && scene.background.isColor) scene.background.copy(_hor); scene.fog.color.copy(_hor);
  scene.fog.density = VIEW.on ? .00045 : inside ? .004 : .0024 + wet * .006 + night * .002;
  const p0 = driving ? CAR : P, pp = shSnap(p0.x, typeof townY === 'function' ? townY(p0.x, p0.z) : 0, p0.z); sunT.target.position.set(pp.x, pp.y, pp.z); sunT.position.set(pp.x + _sd.x * 120, pp.y + _sd.y * 120, pp.z + _sd.z * 120);
  if (el > -.06) { sunT.color.setHex(0xff8a4a).lerp(new THREE.Color(0xfff2dc), ssm(0, .55, el)); sunT.intensity = (.25 + 1.15 * ssm(-.06, .4, el)) * dim; }
  else { sunT.color.setHex(0x9fb2ff); sunT.intensity = .16 * dim; sunT.position.set(pp.x - _sd.x * 120, 90, pp.z - _sd.z * 120); }
  lights.hemi.color.copy(_hor).lerp(new THREE.Color(0xffffff), .45); lights.hemi.groundColor.setHex(night > .5 ? 0x2a2a3a : 0x8a7a68);
  lights.hemi.intensity = inside ? .2 + .2 * day : (.1 + .62 * day) * (wet ? .9 : 1) + wet * .1;
  if (lights.amb) lights.amb.intensity = .06 + night * .12; if (lights.moon) lights.moon.intensity = .12 * night;
  R.toneMappingExposure = (inside ? .8 : 1.0) + night * .1;
}

/* ---------- street trees: slim, at the curb, crowns above head height; they fade when they stand between you and Sandro ---------- */
const TREES = [];
const VIEWS = [
  {n: 'Весь Старый город', t: [-8, 6, -10], yaw: .95, pit: .78, dist: 260},
  {n: 'Мейдан', t: [-17, 4, -1], yaw: 1.95, pit: .3, dist: 64},
  {n: 'Котэ Апхази', t: [-110, 4, -16], yaw: -.35, pit: .42, dist: 95},
  {n: 'Нарикала', t: [-58, 38, 44], yaw: 2.55, pit: .34, dist: 82},
  {n: 'Метехи', t: [68, 12, 8], yaw: -1.2, pit: .16, dist: 62},
  {n: 'Метехский мост', t: [34, 4, -14], yaw: Math.PI + .12, pit: .18, dist: 48},
  {n: 'Парк Рике', t: [70, 2, -84], yaw: -1.9, pit: .34, dist: 64},
  {n: 'Площадь Европы', t: [70, 2, -31], yaw: -2.5, pit: .32, dist: 44},
  {n: 'Бетлеми', t: [-76, 5, 6], yaw: Math.PI - .13, pit: .2, dist: 30},
  {n: 'Подъём к Авлабару', t: [110, 10, -20], yaw: -2.6, pit: .36, dist: 58},
  {n: 'Канатная дорога', t: [16, 26, -8], yaw: 2.0, pit: .22, dist: 82}];
const VIEW = {on: false, t: new THREE.Vector3(), yaw: 0, pit: .4, dist: 60, tw: null, auto: true, last: 0, i: 0};
function viewGo(i) { const v = VIEWS[i]; VIEW.i = i; const a = {t: VIEW.on ? VIEW.t.clone() : cam.position.clone(), yaw: VIEW.yaw, pit: VIEW.pit, dist: VIEW.on ? VIEW.dist : 1};
  if (!VIEW.on) { const d = cam.position.clone().sub(camCur.look); a.t.copy(camCur.look); a.dist = d.length(); a.yaw = Math.atan2(d.x, d.z); a.pit = Math.asin(clamp(d.y / Math.max(.01, a.dist), -1, 1)); }
  let dy = v.yaw - a.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); VIEW.tw = {a, b: {t: new THREE.Vector3(...v.t), yaw: a.yaw + dy, pit: v.pit, dist: v.dist}, s: performance.now(), ms: 1600};
  VIEW.on = true; VIEW.auto = true; VIEW.last = performance.now(); $('viewUI').hidden = false; document.querySelectorAll('#viewChips button').forEach((b, j) => b.setAttribute('aria-pressed', String(j === i))); }
function viewBack() { if (!VIEW.on) return; VIEW.on = false; VIEW.tw = null; $('viewUI').hidden = true; camCur.pos.copy(cam.position); }
function viewCam(dt) {
  const now = performance.now();
  if (VIEW.tw) { const w = VIEW.tw, k = clamp((now - w.s) / w.ms, 0, 1), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; VIEW.t.copy(w.a.t).lerp(w.b.t, e); VIEW.yaw = lerp(w.a.yaw, w.b.yaw, e); VIEW.pit = lerp(w.a.pit, w.b.pit, e); VIEW.dist = lerp(w.a.dist, w.b.dist, e); if (k >= 1) VIEW.tw = null; }
  else if (VIEW.auto && now - VIEW.last > 2500) VIEW.yaw += dt * .05;
  const c = Math.cos(VIEW.pit), p = Vx(VIEW.t.x + Math.sin(VIEW.yaw) * c * VIEW.dist, VIEW.t.y + Math.sin(VIEW.pit) * VIEW.dist, VIEW.t.z + Math.cos(VIEW.yaw) * c * VIEW.dist);
  p.y = Math.max(p.y, townY(p.x, p.z) + 2.5); camCur.pos.copy(p); camCur.look.copy(VIEW.t); cam.far = 1600; cam.near = 1.5; cam.updateProjectionMatrix(); }
const _sf = new THREE.Vector3(), _sr = new THREE.Vector3(), _su = new THREE.Vector3(), _sp = new THREE.Vector3();
function shSnap(x, y, z) { _sf.copy(_sd).normalize(); if (_sf.lengthSq() < .5) return {x, y, z}; _sr.set(0, 1, 0).cross(_sf); if (_sr.lengthSq() < 1e-6) _sr.set(1, 0, 0); _sr.normalize(); _su.copy(_sf).cross(_sr).normalize();
  const tx = (sunT.shadow.camera.right - sunT.shadow.camera.left) / sunT.shadow.mapSize.x; _sp.set(x, y, z); const a = Math.round(_sp.dot(_sr) / tx) * tx, b = Math.round(_sp.dot(_su) / tx) * tx, c = _sp.dot(_sf);
  _sp.copy(_sr).multiplyScalar(a).addScaledVector(_su, b).addScaledVector(_sf, c); return {x: _sp.x, y: _sp.y, z: _sp.z}; }
const TOWN_Y = 2;                                   /* the town's ground is at y = 2; the game's street level is y = 0 */
const townY = (x, z) => !TOWN ? 0 : (typeof peaceOn === 'function' && peaceOn(x, z)) ? PEACE.y : TOWN.groundY(x, z) - TOWN_Y;
const FH = 3.4;                                     /* one storey */
const ZA = -21, ZFN = ZA + 11, ZFS = ZA - 11;     /* Afkhazi's centre line; the north and south facades */
const BLD = {};                                     /* buildings by key: t1…t10 (the deal flats) and office */
const BLDL = [];
const faceCache = {};
const rgbS = (c, a) => { const k = new THREE.Color(c); return `rgba(${k.r * 255 | 0},${k.g * 255 | 0},${k.b * 255 | 0},${a === undefined ? 1 : a})`; };
function faceTex(o) {
  const key = [o.female ? 1 : 0, o.child ? 1 : 0, o.eye || 0, o.lip || 0, o.hair || 0].join('_');
  if (faceCache[key]) return faceCache[key];
  const [c, g] = cv(256, 256), cx = 128, ex = 54, ey = 100, ch = !!o.child, fe = !!o.female;
  const hc = new THREE.Color(o.hair || 0x222222); hc.multiplyScalar(.75); const brow = rgbS(hc);
  if (fe || ch) for (const s of [-1, 1]) { const gr = g.createRadialGradient(cx + s * 62, 150, 2, cx + s * 62, 150, 30); gr.addColorStop(0, 'rgba(214,110,100,.32)'); gr.addColorStop(1, 'rgba(214,110,100,0)'); g.fillStyle = gr; g.fillRect(cx + s * 62 - 32, 118, 64, 64); }
  const ew = ch ? 19 : fe ? 17 : 15, eh = ch ? 14 : fe ? 11 : 9.5, iris = rgbS(o.eye || 0x4a3322);
  g.lineCap = 'round';
  for (const s of [-1, 1]) {
    const x = cx + s * ex;
    g.fillStyle = '#f4efe8'; g.beginPath(); g.ellipse(x, ey, ew, eh, 0, 0, TAU); g.fill();
    g.save(); g.beginPath(); g.ellipse(x, ey, ew, eh, 0, 0, TAU); g.clip();
    g.fillStyle = iris; g.beginPath(); g.arc(x, ey + 1, eh + 1.5, 0, TAU); g.fill();
    g.fillStyle = '#0c0806'; g.beginPath(); g.arc(x, ey + 1, eh * .5, 0, TAU); g.fill();
    g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x - ew, ey - eh, ew * 2, eh * .55);
    g.restore();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 3.5, ey - 3, 2.8, 0, TAU); g.fill();
    g.strokeStyle = '#1a110c'; g.lineWidth = fe || ch ? 5 : 3.6; g.beginPath(); g.ellipse(x, ey + 1, ew + 1, eh + 1, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
    if (fe) { g.lineWidth = 3; g.beginPath(); g.moveTo(x + s * (ew - 1), ey - 4); g.lineTo(x + s * (ew + 7), ey - 10); g.stroke(); }
    g.strokeStyle = 'rgba(120,70,50,.35)'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, ey + 2, ew, eh + 2.5, 0, Math.PI * .15, Math.PI * .85); g.stroke();
    g.strokeStyle = brow; g.lineWidth = fe || ch ? 5 : 8; g.beginPath(); g.moveTo(x - s * 17, ey - 24); g.quadraticCurveTo(x + s * 2, ey - 35 - (fe ? 2 : 0), x + s * 21, ey - 26); g.stroke();
  }
  g.strokeStyle = 'rgba(110,60,40,.42)'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - 9, 146); g.quadraticCurveTo(cx, 153, cx + 9, 146); g.stroke();
  g.fillStyle = 'rgba(90,50,35,.33)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 7, 146, 3.5, 2.2, 0, 0, TAU); g.fill(); }
  g.strokeStyle = 'rgba(110,60,40,.2)'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx - 3, 112); g.lineTo(cx - 5, 140); g.stroke();
  if (fe || ch) {
    g.fillStyle = rgbS(o.lip || 0xb05a5c); g.beginPath(); g.moveTo(cx - 19, 178); g.quadraticCurveTo(cx - 8, 167, cx, 172); g.quadraticCurveTo(cx + 8, 167, cx + 19, 178); g.quadraticCurveTo(cx, 193, cx - 19, 178); g.fill();
    g.strokeStyle = 'rgba(60,20,20,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx - 18, 178); g.quadraticCurveTo(cx, 182, cx + 18, 178); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.ellipse(cx, 184, 6, 2, 0, 0, TAU); g.fill();
  } else {
    g.strokeStyle = 'rgba(90,45,35,.85)'; g.lineWidth = 3.6; g.beginPath(); g.moveTo(cx - 18, 177); g.quadraticCurveTo(cx, 182, cx + 18, 177); g.stroke();
    g.fillStyle = 'rgba(150,80,65,.4)'; g.beginPath(); g.ellipse(cx, 185, 11, 4, 0, 0, TAU); g.fill();
  }
  const t = new THREE.CanvasTexture(c); faceCache[key] = t; return t;
}
function person(o) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const L = (c, sh) => sh ? new THREE.MeshPhongMaterial({color: c, shininess: sh}) : new THREE.MeshLambertMaterial({color: c});
  const skin = L(o.skin), top = L(o.top, o.shine), pants = L(o.pants), hair = L(o.hair), shoe = L(o.shoes || 0x1b1a19, 30);
  const limb = (len, r0, r1, mat, cap) => { const j = new THREE.Group(); const c = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, len, 12), mat); c.position.y = -len / 2; j.add(c); if (cap !== false && !o.lite) { const s = new THREE.Mesh(new THREE.SphereGeometry(r0 * 1.02, 12, 8), mat); j.add(s); } return j; };
  const lathe = (pts, mat, sz, open) => { const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), 18), mat); m.scale.z = sz || .66; if (open) m.material.side = THREE.DoubleSide; return m; };
  const hips = new THREE.Group(); hips.position.y = .94; body.add(hips);
  hips.add(lathe(o.female ? [[.0, -.13], [.12, -.11], [.17, -.04], [.172, .04], [.145, .1]] : [[.0, -.13], [.11, -.11], [.15, -.04], [.155, .04], [.14, .1]], pants, .7));
  if (o.skirt) hips.add(lathe([[.24, -.44], [.2, -.2], [.165, .02], [.15, .1]], L(o.skirt), .8, true));
  const legs = [], knees = [], feet = [];
  for (const s of [-1, 1]) {
    const th = limb(.45, .078, .056, pants); th.position.set(s * .092, -.02, 0); hips.add(th);
    const kn = limb(.43, .055, .04, pants); kn.position.y = -.45; th.add(kn);
    const ft = new THREE.Group(); ft.position.y = -.43; kn.add(ft);
    const fm = new THREE.Mesh(new THREE.SphereGeometry(.06, 12, 8), shoe); fm.scale.set(.82, .62, 2.15); fm.position.set(0, -.035, .06); ft.add(fm); const sole = new THREE.Mesh(new THREE.BoxGeometry(.1, .022, .25), shoe); sole.position.set(0, -.066, .062); ft.add(sole);
    legs.push(th); knees.push(kn); feet.push(ft);
  }
  const chest = new THREE.Group(); chest.position.y = .06; hips.add(chest);
  chest.add(lathe(o.female ? [[.13, 0], [.135, .1], [.15, .24], [.165, .34], [.17, .44], [.15, .5], [.07, .55]] : [[.14, 0], [.15, .1], [.16, .24], [.18, .36], [.19, .46], [.17, .52], [.07, .56]], top, .62));
  if (o.long) { const coat = lathe([[.21, -.62], [.19, -.35], [.165, -.12], [.15, .02]], top, .72, true); chest.add(coat); const belt = new THREE.Mesh(new THREE.TorusGeometry(.148, .018, 6, 18), L(o.belt || 0x6a5a44)); belt.rotation.x = Math.PI / 2; belt.scale.y = .66; belt.position.y = .04; chest.add(belt); }
  if (o.apron) { const ap = new THREE.Mesh(new THREE.BoxGeometry(.3, .62, .02), L(o.apron)); ap.position.set(0, -.05, .135); chest.add(ap); }
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(.045, .05, .1, 10), skin); neck.position.y = .59; chest.add(neck);
  const head = new THREE.Group(); head.position.y = .7; chest.add(head);
  const hd = new THREE.Mesh(new THREE.SphereGeometry(.102, o.lite ? 14 : 20, o.lite ? 12 : 16), skin); hd.scale.set(1, 1.2, 1.08); head.add(hd);
  const face = new THREE.Mesh(new THREE.SphereGeometry(.1036, 18, 12, Math.PI / 2 - .8, 1.6, Math.PI * .3, Math.PI * .5), new THREE.MeshLambertMaterial({map: faceTex(o), transparent: true, alphaTest: .04, polygonOffset: true, polygonOffsetFactor: -2})); hd.add(face);
  if (!o.lite) { const jaw = new THREE.Mesh(new THREE.SphereGeometry(.07, 12, 8), skin); jaw.position.set(0, -.064, -.012); jaw.scale.set(1, .85, 1.02); head.add(jaw);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(.0135, .034, 6), skin); nose.rotation.x = Math.PI / 2 + .3; nose.position.set(0, -.018, .114); head.add(nose);
    for (const s of [-1, 1]) { const ear = new THREE.Mesh(new THREE.SphereGeometry(.024, 8, 6), skin); ear.scale.set(.5, 1, .8); ear.position.set(s * .101, 0, 0); head.add(ear); }
    const mo = new THREE.Mesh(new THREE.SphereGeometry(.02, 10, 6), new THREE.MeshBasicMaterial({color: 0x3a1614})); mo.scale.set(1.25, .18, .45); mo.position.set(0, -.054, .099); head.add(mo); head.mouth = mo; }
  const hr = new THREE.Mesh(new THREE.SphereGeometry(.112, 20, 14, 0, TAU, 0, Math.PI * .5), hair); hr.position.set(0, .02, -.008); hr.scale.set(1, 1.15, 1.1); hr.rotation.x = -.2; head.add(hr);
  const hairDS = L(o.hair); hairDS.side = THREE.DoubleSide;
  if (o.bangs) { const bg = new THREE.Mesh(new THREE.SphereGeometry(.107, 14, 6, Math.PI / 2 - .85, 1.7, Math.PI * .18, Math.PI * .22), hairDS); bg.scale.set(1, 1.2, 1.1); head.add(bg); }
  if (!o.female && !o.cap && !o.child) { const sd = new THREE.Mesh(new THREE.CylinderGeometry(.109, .104, .11, 14, 1, true, Math.PI * .28, Math.PI * 1.44), hairDS); sd.position.set(0, -.01, -.006); sd.scale.set(1, 1, 1.08); head.add(sd); }
  if (o.glasses) { const gm = new THREE.MeshPhongMaterial({color: 0x161616, shininess: 90}); for (const s of [-1, 1]) { const rg = new THREE.Mesh(new THREE.TorusGeometry(.024, .0045, 5, 14), gm); rg.position.set(s * .036, .004, .119); head.add(rg); const lens = new THREE.Mesh(new THREE.CircleGeometry(.022, 12), new THREE.MeshPhongMaterial({color: 0x9ab0c0, transparent: true, opacity: .22, shininess: 140, specular: 0xffffff})); lens.position.set(s * .036, .004, .1195); head.add(lens); const tm = new THREE.Mesh(new THREE.BoxGeometry(.005, .005, .1), gm); tm.position.set(s * .103, .008, .07); head.add(tm); } const br = new THREE.Mesh(new THREE.BoxGeometry(.022, .005, .005), gm); br.position.set(0, .012, .12); head.add(br); }
  if (o.bob) { const bb = new THREE.Mesh(new THREE.CylinderGeometry(.114, .122, .2, 14, 1, true, Math.PI * .32, Math.PI * 1.36), hairDS); bb.position.set(0, -.02, -.004); head.add(bb); }
  if (o.hairLong) { const back = new THREE.Mesh(new THREE.CylinderGeometry(.115, .14, .5, 16, 1, true, Math.PI * .55, Math.PI * .9), hairDS); back.position.set(0, -.13, -.012); head.add(back);
    if (!o.lite) for (const s of [-1, 1]) { const lock = new THREE.Mesh(new THREE.BoxGeometry(.03, .27, .075), hair); lock.position.set(s * .102, -.07, .03); lock.rotation.z = s * .08; head.add(lock); } }
  if (o.bun) { const bn = new THREE.Mesh(new THREE.SphereGeometry(.05, 10, 8), hair); bn.position.set(0, .09, -.09); head.add(bn); }
  if (o.tails) for (const s of [-1, 1]) { const tl = new THREE.Mesh(new THREE.CylinderGeometry(.03, .016, .22, 8), hair); tl.position.set(s * .115, -.08, -.04); tl.rotation.z = s * .35; head.add(tl); const tie = new THREE.Mesh(new THREE.TorusGeometry(.02, .008, 5, 10), L(0xd8464a)); tie.position.set(s * .1, .0, -.04); tie.rotation.set(Math.PI / 2, 0, s * .35); head.add(tie); }
  if (o.cap) { const cp = new THREE.Mesh(new THREE.SphereGeometry(.115, 16, 10, 0, TAU, 0, Math.PI * .45), L(o.cap)); cp.position.y = .03; head.add(cp); const vz = new THREE.Mesh(new THREE.BoxGeometry(.15, .012, .08), L(o.cap)); vz.position.set(0, .05, .12); head.add(vz); }
  if (o.beard) { const bd = new THREE.Mesh(new THREE.SphereGeometry(.07, 12, 8, 0, TAU, Math.PI * .45, Math.PI * .55), hair); bd.position.set(0, -.045, .035); head.add(bd); }
  const arms = [], elbows = [];
  for (const s of [-1, 1]) {
    const sh = limb(.28, .05, .042, top); sh.position.set(s * .2, .5, 0); chest.add(sh); const dl = new THREE.Mesh(new THREE.SphereGeometry(.064, 12, 8), top); dl.scale.set(1.15, .9, .95); dl.position.set(s * .175, .505, 0); chest.add(dl);
    const el = limb(.25, .041, .033, top); el.position.y = -.28; sh.add(el);
    const hn = new THREE.Mesh(new THREE.SphereGeometry(.042, 10, 8), skin); hn.scale.set(.75, 1.15, .6); hn.position.y = -.27; el.add(hn);
    sh.hand = hn; sh.elbow = el; arms.push(sh); elbows.push(el);
  }
  const shd = new THREE.Mesh(new THREE.CircleGeometry(.36, 20), new THREE.MeshBasicMaterial({color: 0, transparent: true, opacity: .38, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8})); shd.rotation.x = -Math.PI / 2; shd.position.y = .015; g.add(shd);
  g.scale.setScalar((o.h || 1.78) / 1.78); if (o.headScale) head.scale.setScalar(o.headScale);
  Object.assign(g, {body, hips, chest, legs, knees, feet, arms, elbows, head, pose: {l: [0, 0, .2], r: [0, 0, .2], hy: 0, wave: 0, bend: 0}, cur: {l: [0, 0, .2], r: [0, 0, .2], hy: 0, bend: 0}, walk: 0, phase: Math.random() * 6, sit: !!o.sit, turn: 0});
  scene.add(g); return g;
}
function animPerson(c, dt, t) {
  if (c.head && c.head.mouth) c.head.mouth.scale.y = c.talk ? .2 + Math.abs(Math.sin(t * 13 + c.phase)) * 1.05 : .18;
  const w = Math.min(1.3, c.walk);
  c.phase += dt * (4.6 + w * 3.2) * (w > .02 ? 1 : 0);
  const ph = c.phase, s = Math.sin(ph), co = Math.cos(ph), ww = Math.min(1, w);
  const k = 1 - Math.exp(-dt * 9);
  for (const sd of ['l', 'r']) for (let i = 0; i < 3; i++) c.cur[sd][i] = lerp(c.cur[sd][i], c.pose[sd][i] ?? .2, k);
  c.cur.hy = lerp(c.cur.hy, c.pose.hy, k); c.cur.bend = lerp(c.cur.bend, c.pose.bend || 0, k);
  if (c.sit) {
    c.hips.position.y = .62; c.legs.forEach(l => l.rotation.x = -1.45); c.knees.forEach(n => n.rotation.x = 1.45); c.feet.forEach(f => f.rotation.x = 0);
    c.chest.rotation.x = .12;
  } else {
    for (let i = 0; i < 2; i++) { const si = i ? -s : s, ci = i ? -co : co; c.legs[i].rotation.x = -si * .5 * ww; c.knees[i].rotation.x = (.06 + .85 * Math.max(0, ci)) * ww; c.feet[i].rotation.x = (-c.legs[i].rotation.x - c.knees[i].rotation.x) * .7; }
    c.hips.position.y = .94 + ww * (.018 * Math.cos(2 * ph) - .012) - c.cur.bend * .25;
    c.hips.rotation.y = -s * .07 * ww;
    c.chest.rotation.y = s * .13 * ww; c.chest.rotation.x = .04 * ww + c.cur.bend; c.chest.rotation.z = clamp(-c.turn * .05, -.12, .12);
    if (c.cur.bend > .05) { c.knees.forEach(n => n.rotation.x = Math.max(n.rotation.x, c.cur.bend * 1.6)); c.legs.forEach(l => l.rotation.x = Math.min(l.rotation.x, -c.cur.bend * 1.2)); }
  }
  const breathe = Math.sin(t * 1.6 + c.phase * .1) * .01;
  for (let i = 0; i < 2; i++) {
    const p = i ? c.cur.r : c.cur.l, si = i ? s : -s, side = i ? 1 : -1;
    const swing = c.sit ? 0 : si * .42 * ww;
    c.arms[i].rotation.x = p[0] + swing; c.arms[i].rotation.z = side * (.07 + p[1]) + breathe * side;
    let el = -(p[2] + .15 * ww + (swing < 0 ? -swing * .5 : 0));
    if (i === 1 && c.pose.wave) { c.arms[i].rotation.z = .25; c.elbows[i].rotation.z = Math.sin(t * 8) * .4; } else c.elbows[i].rotation.z = 0;
    c.elbows[i].rotation.x = el;
  }
  c.head.rotation.y = c.cur.hy; c.head.rotation.x = c.pose.hx || 0;
}
const SKINS = [0xe3c3a8, 0xd8b097, 0xc99b7a, 0xb8876a, 0xa27257, 0x8a5e45], HAIRS = [0x1a1410, 0x2c1d15, 0x47301f, 0x6b4a30, 0x9a8f86, 0x151515, 0x7a4a2a];
const TOPS = [0x2e3a4a, 0x5a2e2e, 0x3d4a3a, 0x8a7a5a, 0x6a5a7a, 0xb0a490, 0x2a2a2e, 0x7a3a2a, 0x4a5a6a, 0x9a4a5a, 0x3a5a7a, 0xc0b49a], PANTS = [0x23262c, 0x2f3b4f, 0x3a3632, 0x4a4238, 0x1e1e22, 0x5a5048];
const pick = a => a[Math.floor(rnd() * a.length)];
function randLook() {
  const f = rnd() < .5, ch = rnd() < .12, o = {skin: pick(SKINS), top: pick(TOPS), pants: pick(PANTS), hair: pick(HAIRS), female: f, child: ch, lite: true, shoes: pick([0x1b1a19, 0x3a2a20, 0x5a5a5a])};
  if (f) { o.hairLong = rnd() < .6; o.bob = !o.hairLong && rnd() < .6; o.bun = !o.hairLong && !o.bob; o.bangs = rnd() < .4; if (rnd() < .45) o.skirt = pick([0x3a2a3a, 0x5a2a2a, 0x2a3a4a, 0x7a6a4a]); o.lip = pick([0xb8565a, 0xa0484c, 0xc07070]); }
  else { o.beard = rnd() < .3; o.cap = rnd() < .18 ? pick([0x23262c, 0x4a3a2a]) : 0; }
  o.glasses = rnd() < .22; o.eye = pick([0x3a2618, 0x4a3322, 0x2e3a2a, 0x3a4a5a, 0x5a3a20]);
  if (rnd() < .3) o.long = true;
  o.h = ch ? 1.18 + rnd() * .18 : f ? 1.6 + rnd() * .12 : 1.72 + rnd() * .14; if (ch) { o.headScale = 1.22; o.tails = f; }
  return o;
}
/* ---------- Kote Afkhazi as it looks: cobbles, cars parked along both kerbs, black bollards, plane trees; Europe Square: flags, junipers, lawns ---------- */
function mergeUV(list) { let n = 0; for (const g of list) n += g.attributes.position.count; const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = []; let o = 0;
  for (const g of list) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); uv.set(g.attributes.uv.array, o * 2); const ix = g.index.array; for (let i = 0; i < ix.length; i++) idx.push(ix[i] + o); o += g.attributes.position.count; }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); m.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); m.setIndex(idx); return m; }
function mergeNI(list) { let n = 0; for (const g of list) n += g.attributes.position.count; const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
  for (const g of list) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); m.computeBoundingSphere(); return m; }
/* many parked cars as a handful of meshes: one per material */
function bakeCars(list) {
  const M = cxMats(), slots = new Map(), uvs = new Map(), put = (map, mat, g) => { if (!map.has(mat)) map.set(mat, []); map.get(mat).push(g); };
  for (const c of list) { const t = cxTemplate(c.type), mx = new THREE.Matrix4().compose(new THREE.Vector3(c.x, c.y, c.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), c.h), new THREE.Vector3(1, 1, 1));
    for (const k in t.slots) { const mat = k === 'paint' ? cxPaint(c.col) : k === 'rim' && c.type === 'crossover' ? M.rimDark : M[k]; const g = t.slots[k].clone(); g.applyMatrix4(mx); put(slots, mat, g); }
    const sh = t.shadow.clone(); sh.applyMatrix4(mx); put(uvs, M.shadow, sh);
    for (const [p, ry] of [[t.plateF, 0], [t.plateR, Math.PI]]) { const g = t.plate.clone(); g.rotateY(ry); g.translate(...p); g.applyMatrix4(mx); put(uvs, cxPlate(), g); } }
  const grp = new THREE.Group();
  for (const [mat, gs] of slots) { const m = new THREE.Mesh(mergeNI(gs), mat); m.castShadow = !!CARX.paint && Object.values(CARX.paint).includes(mat); if (!m.castShadow) m.userData.noCast = 1; m.receiveShadow = true; grp.add(m); }
  for (const [mat, gs] of uvs) { const m = new THREE.Mesh(mergeUV(gs), mat); if (mat === M.shadow) m.renderOrder = -1; grp.add(m); }
  scene.add(grp); return grp;
}
const SIGNT = {};
function signTexK(k) { if (SIGNT[k]) return SIGNT[k]; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  if (k === 'P') { g.fillStyle = '#1f5fa8'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(6, 6, 116, 116); g.fillStyle = '#fff'; g.font = 'bold 96px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', 64, 70); }
  else if (k === 'bus') { g.fillStyle = '#1f5fa8'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#fff'; g.fillRect(10, 10, 108, 108); g.fillStyle = '#1f5fa8'; g.fillRect(24, 40, 80, 46); g.fillStyle = '#fff'; g.fillRect(30, 46, 30, 18); g.fillRect(66, 46, 32, 18); g.fillStyle = '#111'; g.beginPath(); g.arc(40, 90, 8, 0, 7); g.arc(88, 90, 8, 0, 7); g.fill(); }
  else if (k === 'noStop') { g.fillStyle = '#1f5fa8'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill(); g.strokeStyle = '#d32a2a'; g.lineWidth = 12; g.beginPath(); g.arc(64, 64, 56, 0, 7); g.stroke(); g.beginPath(); g.moveTo(26, 26); g.lineTo(102, 102); g.moveTo(102, 26); g.lineTo(26, 102); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return SIGNT[k] = t; }
function signPole(x, z, k, face) { const y = townY(x, z), pm = new THREE.MeshLambertMaterial({color: 0x6a6f76}); const p = new THREE.Mesh(new THREE.CylinderGeometry(.035, .04, 2.7, 8), pm); p.position.set(x, y + 1.35, z); scene.add(p);
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(.55, .55), new THREE.MeshLambertMaterial({map: signTexK(k), side: THREE.DoubleSide, transparent: k === 'noStop', alphaTest: .1})); pl.position.set(x, y + 2.4, z); pl.rotation.y = face || 0; scene.add(pl); BLOCK.push({x0: x - .12, x1: x + .12, z0: z - .12, z1: z + .12, y: 0, street: true}); }
const PCARS = []; let PARKG = null;
function rebakeParked() { if (LITE) return; if (PARKG) { scene.remove(PARKG); PARKG.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); } PARKG = bakeCars(PCARS); PARKG.traverse(o => { if (o.isMesh && o.castShadow === false) o.userData.noCast = 1; }); }
function afkhaziBuild() {
  const doorsX = BLDL.map(b => b.dx), cars = [], seedR = (() => { let s = 77; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const ok = (x, side) => !ZEB.some(q => Math.abs(q - x) < 4.6) && !(x > -80 && x < -66) && !(side < 0 && Math.abs(x + 51) < 5.6) && x < AFX1 - 3 && x > AFX0 + 3;
  for (const side of [1, -1]) for (let x = AFX0 + 4 + (side > 0 ? 2.5 : 0); x < AFX1 - 2; x += 6.1) { if (!ok(x, side) || seedR() < .16) continue;
    const r = seedR(), type = r < .32 ? 'crossover' : r < .55 ? 'sedan' : r < .72 ? 'suv' : r < .9 ? 'hatch' : 'minivan', col = CX_COLS[Math.floor(seedR() * CX_COLS.length)], z = ZA + side * 4.85, T = CX_TYPES[type];
    const b = {x0: x - T.L / 2 - .08, x1: x + T.L / 2 + .08, z0: z - T.W / 2 - .06, z1: z + T.W / 2 + .06, y: 0, street: true}; BLOCK.push(b); PARKED.push(b); PCARS.push({type, col, x, y: townY(x, z), z, h: side > 0 ? Math.PI / 2 : -Math.PI / 2, blk: b}); }
  rebakeParked();
  /* black bollards along both kerbs */
  const geos = [], cy = new THREE.CylinderGeometry(.065, .075, .82, 10), cap = new THREE.SphereGeometry(.075, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  for (const side of [1, -1]) for (let x = AFX0 + 3; x < AFX1 - 1; x += 2.4) { const z = ZA + side * 6.4;
    if (ZEB.some(q => Math.abs(q - x) < 2.2) || (x > -80 && x < -66) || doorsX.some(d => Math.abs(d - x) < .9) || TREES.some(t => Math.abs(t.x - x) < .8 && Math.abs(t.z - z) < 1)) continue;
    const y = townY(x, z); const a = cy.clone(); a.translate(x, y + .41, z); const b = cap.clone(); b.translate(x, y + .82, z); geos.push(a.toNonIndexed(), b.toNonIndexed()); BLOCK.push({x0: x - .1, x1: x + .1, z0: z - .1, z1: z + .1, y: 0, street: true}); }
  if (geos.length) { const m = new THREE.Mesh(mergeNI(geos), new THREE.MeshPhongMaterial({color: 0x1d1e20, shininess: 40, specular: 0x333333})); m.castShadow = true; scene.add(m); }
  /* signs: parking, a bus stop, no stopping near the crossings */
  signPole(-118, ZA - 6.5, 'P', Math.PI / 2); signPole(-160, ZA + 6.5, 'P', -Math.PI / 2); signPole(-96, ZA + 6.5, 'bus', -Math.PI / 2); signPole(-37.8, ZA - 6.5, 'noStop', Math.PI / 2);
}

const cv=(w,h)=>{let c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d')]},AFK_HW=6.2,AFX0=-177,AFX1=-37,ZEB=[-43.5,-74,-140],BLOCK=[],rnd=Math.random,TAU=Math.PI*2;var freeNear,townCarHit,camApply;const carY=(x,z)=>Math.max(0,townY(x,z)),patrol=null,PARKED=[],TCARS=[],CARS_P=[],SITS=[],SPOTS=[];const TOWN=townBuild(),scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(60,1,1.5,1600),lights={},BV={},P=VIEW.t,driving=false,LITE=false,gameHour=()=>14,Vx=(...args)=>new THREE.Vector3(...args),camCur={pos:Vx(),look:Vx()},clamp=(x,a,b)=>Math.max(a,Math.min(x,b)),lerp=(a,b,k)=>a+(b-a)*k,$=id=>({}),CAR={}
cityPatch(TOWN)
scene.background=new THREE.Color();scene.fog=new THREE.FogExp2(0xd2e1ec,.00045)
lights.hemi=new THREE.HemisphereLight();lights.amb=new THREE.AmbientLight(0x3a3a40);lights.moon=new THREE.DirectionalLight()
scene.add(lights.hemi,lights.amb,lights.moon,TOWN.ROOT);TOWN.ROOT.position.y=-2
cityBuild();afkhaziBuild();cityFlatFix();lookSetup()
VIEW.on=true;VIEW.t.set(-300,10,-200);VIEW.yaw=2.2;VIEW.pit=.7;VIEW.dist=820
function draw(dt){
viewCam(dt);cam.position.copy(camCur.pos);cam.lookAt(camCur.look);townEnv(false);cityUpdate(dt,14);R.render(scene,cam)
}
// Perspective depth buffer for devices with WebGL disabled.
function software(canvas){
 const ctx=canvas.getContext('2d'),m=new THREE.Matrix4(),pv=m.clone(),fr=new THREE.Frustum()
 let W,H
 return {shadowMap:{},setSize(w,h){let k=Math.min(1.4,Math.sqrt(870000/(w*h)));W=canvas.width=Math.round(w*k);H=canvas.height=Math.round(h*k)},render(scene,camera){
 scene.updateMatrixWorld();camera.updateMatrixWorld()
 pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);fr.setFromProjectionMatrix(pv)
 const img=ctx.createImageData(W,H),pixels=new Uint32Array(img.data.buffer),depth=new Float32Array(W*H)
 pixels.fill(0xffe9d5ba)
 const horizon=Math.max(0,Math.min(H,Math.round(H*(.5-.8660254*Math.tan(VIEW.pit)))))
 pixels.fill(0xffc0c9cf,W*horizon)
 scene.traverseVisible(obj=>{
 if(!obj.isMesh||obj===CITY.sky||obj.material.isShaderMaterial||!fr.intersectsObject(obj))return
 const geom=obj.geometry,pos=geom.attributes.position,idx=geom.index?.array,mat=obj.material
 if(!mat.color||mat.opacity<.4)return
 const c=mat.color,colors=mat.vertexColors&&geom.attributes.color?.array,ns=geom.attributes.normal?.array,E=m.multiplyMatrices(pv,obj.matrixWorld).elements,p=pos.array
 let count=idx?idx.length:pos.count,layer=(mat.userData.layer||0)*.0000002
 let verts=new Float32Array(pos.count*3)
 for(let i=0;i<p.length;i+=3){
 const x=p[i],y=p[i+1],z=p[i+2],d=E[3]*x+E[7]*y+E[11]*z+E[15]
 if(Math.abs(d)<1e-7)continue
 verts[i]=(1+(E[0]*x+E[4]*y+E[8]*z+E[12])/d)*W*.5
 verts[i+1]=(1-(E[1]*x+E[5]*y+E[9]*z+E[13])/d)*H*.5;verts[i+2]=1/d
 }

 for(let i=0;i<count;i+=3){
 let a=3*(idx?idx[i]:i),b=idx?idx[i+1]*3:a+3,d=idx?idx[i+2]*3:a+6
 const A=verts[a+2],B=verts[b+2],C=verts[d+2];if(!A||!B||!C)continue
 if(A<0||B<0||C<0||A>2/3||B>2/3||C>2/3){
   if([A,B,C].every(q=>q<0||q>2/3))continue
   const poly=[]
   for(const [r,s] of [[a,b],[b,d],[d,a]]){
    const z0=1/verts[r+2],z1=1/verts[s+2]
    if(z0>=1.5)poly.push([verts[r],verts[r+1],1/z0])
    if((z0>=1.5)!==(z1>=1.5)){
     const u=(1.5-z0)/(z1-z0),v=(1-u)*z0/1.5,w=u*z1/1.5
     poly.push([verts[r]*v+verts[s]*w,verts[r+1]*v+verts[s+1]*w,2/3])
    }
   }
   for(let k=2;k<poly.length;k++)raster(a,...poly[0],...poly[k-1],...poly[k])
   continue
 }
 const x=verts[a],y=verts[a+1],u=verts[b],v=verts[b+1],j=verts[d],l=verts[d+1]
 raster(a,x,y,A,u,v,B,j,l,C)
 }
 function raster(a,x,y,A,u,v,B,j,l,C){
 let x0=Math.max(0,Math.ceil(Math.min(x,u,j))),x1=Math.min(W-1,Math.floor(Math.max(x,u,j))),y0=Math.max(0,Math.ceil(Math.min(y,v,l))),y1=Math.min(H-1,Math.floor(Math.max(y,v,l)))
 if(x1<x0||y1<y0)return
 let det=(v-l)*(x-j)+(j-u)*(y-l);if(Math.abs(det)<.01)return
 let k=(v-l)/det,r=(j-u)/det,s=(l-y)/det,t=(x-j)/det
 let light=ns&&ns.length? .69+.27*Math.max(0,ns[a]*.4+ns[a+1]*.8+ns[a+2]*.4):.84
 if(mat.map)light*=.88
 let fog=Math.min(.54,.00032/A),lum=255*light*(1-fog)
 let rgb=0xff000000|(lum*Math.sqrt(c.r*(colors?colors[a]:1))+fog*185)|((lum*Math.sqrt(c.g*(colors?colors[a+1]:1))+fog*210)<<8)|((lum*Math.sqrt(c.b*(colors?colors[a+2]:1))+fog*230)<<16)
 for(let Y=y0;Y<=y1;Y++){
 let f=k*(x0-j)+r*(Y-l),g=s*(x0-j)+t*(Y-l)
 for(let X=x0;X<=x1;X++,f+=k,g+=s){
 if(f<0||g<0||f+g>1)continue
 let z=f*A+g*B+(1-f-g)*C+layer,n=Y*W+X
 if(z>1/1600&&z>depth[n]){depth[n]=z;pixels[n]=rgb}
 }
 }
 }
 })
 ctx.putImageData(img,0,0)
 }}
}
VIEWS.push({n:"Нарикала со стороны реки",t:[-25,cityH(-25,250)+4,250],pit:.46,yaw:Math.PI,dist:177})
const names=VIEWS.map(v=>v.n)
let frame=0,last=0,dirty=true,disposed=false
function tick(t){
 frame=0
 if(disposed||canvas.hidden)return
 try{
 let w=canvas.clientWidth,h=canvas.clientHeight
 if(!w||!h){start();return}
 if(w!==width||h!==height){width=w;height=h;cam.aspect=w/h;R.setSize(w,h,false);dirty=true}
 if(dirty||VIEW.tw||!soft){
 if(!soft&&t-last<30&&!dirty){start();return}
 draw(Math.min(.06,(t-last)/1000));last=t;dirty=false
 ready(names[VIEW.i],soft)
 }
 if(!soft||VIEW.tw)start()
 }catch(e){fail(e)}
}
function start(){if(!frame&&!disposed)frame=requestAnimationFrame(tick)}
function go(n){
 let i=names.indexOf(n);if(i<0)i=0
 if(soft||!last){const v=VIEWS[i];VIEW.t.set(...v.t);Object.assign(VIEW,{yaw:v.yaw,pit:v.pit,dist:v.dist,tw:null,i,auto:!soft,last:performance.now()})}
 else viewGo(i)
 canvas.hidden=false;dirty=true;start()
}
function delta(dx=0,dy=0,k=1){
 VIEW.auto=false;VIEW.tw=null;VIEW.yaw+=dx;VIEW.pit=clamp(VIEW.pit+dy,.06,1.55);VIEW.dist=clamp(VIEW.dist*k,10,1080)
 dirty=true;start()
}
let fingers=new Map()
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,[e.clientX,e.clientY])}
canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>fingers.delete(e.pointerId)
canvas.onpointermove=e=>{
 if(!fingers.has(e.pointerId))return
 const [a,b]=fingers.get(e.pointerId),x=e.clientX,y=e.clientY
 fingers.set(e.pointerId,[x,y])
 if(fingers.size===1)delta((a-x)*.007,(y-b)*.006)
 else {const [u,v]=[...fingers].find(([id])=>id!==e.pointerId)[1];delta(0,0,Math.max(1,Math.hypot(a-u,b-v))/Math.max(1,Math.hypot(x-u,y-v)))}
}
canvas.onwheel=e=>{e.preventDefault();delta(0,0,Math.exp(e.deltaY*.001))}
const observer=new ResizeObserver(start);observer.observe(canvas)
return {focus:n=>VIEWS.find(v=>v.n===n)?.t,names,go,delta,dispose(){disposed=true;observer.disconnect();cancelAnimationFrame(frame);if(!soft){R.dispose();R.forceContextLoss()}canvas.remove()}}

}
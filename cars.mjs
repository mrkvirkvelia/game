import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U } from './look.mjs?v=g1798499222';
// Tbilisi traffic. Every body is a smooth shell lofted from the side outline of a common car,
// painted from one generated atlas (doors, glass, lamps, grille, plate). One draw call per body plus one per axle.
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sm = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
// smooth curve through key points without overshoot
function curve(p) {
  const n = p.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return x => { if (x <= p[0][0]) return p[0][1]; if (x >= p[n - 1][0]) return p[n - 1][1]; let i = 0; while (x > p[i + 1][0]) i++; const h = p[i + 1][0] - p[i][0], t = (x - p[i][0]) / h, a = t * t, b = a * t; return (2 * b - 3 * a + 1) * p[i][1] + (b - 2 * a + t) * h * m[i] + (3 * a - 2 * b) * p[i + 1][1] + (b - a) * h * m[i + 1]; };
}
// top = outline of the car, belt = lower edge of the windows and of the bonnet, ws/rw = [glass bottom, glass top] of windscreen and rear window
export const MODELS = {
  prius: { L: 4.48, W: 1.75, H: 1.5, r: .32, ax: [1.36, -1.34], roof: .7, top: [[-2.24, .98], [-2.17, 1.1], [-1.75, 1.22], [-1.1, 1.38], [-.3, 1.48], [.1, 1.485], [.45, 1.42], [1.32, .99], [1.85, .86], [2.24, .7]], belt: [[-2.24, .94], [-1.6, 1.0], [0, .94], [1.2, .9], [1.8, .8], [2.24, .66]], ws: [1.28, .4], rw: [-2.0, -1.0], win: [-1.62, 1.12], pillars: [-.08, -.98, .78], doors: [.92, -.1, -1.02], lamp: 'sweep', rim: 0 },
  sedan: { L: 4.84, W: 1.83, H: 1.46, r: .335, ax: [1.42, -1.4], roof: .7, top: [[-2.42, 1.0], [-2.36, 1.09], [-1.72, 1.13], [-.98, 1.36], [-.35, 1.445], [0, 1.45], [.35, 1.4], [1.18, 1.0], [2.0, .86], [2.42, .72]], belt: [[-2.42, .95], [-1.7, 1.03], [-.3, .97], [1.1, .92], [2, .8], [2.42, .67]], ws: [1.14, .32], rw: [-1.72, -.92], win: [-1.36, 1.0], pillars: [-.14, -1.02], doors: [.88, -.16, -1.08], lamp: 'sweep', rim: 1 },
  classic: { L: 4.7, W: 1.78, H: 1.44, r: .325, ax: [1.4, -1.36], roof: .74, top: [[-2.35, .95], [-2.3, 1.04], [-1.5, 1.07], [-.98, 1.36], [-.6, 1.43], [.1, 1.43], [.4, 1.38], [1.0, .97], [2.05, .88], [2.35, .76]], belt: [[-2.35, .9], [-1.5, .97], [0, .93], [1, .9], [2.05, .83], [2.35, .7]], ws: [.97, .36], rw: [-1.5, -.96], win: [-1.26, .84], pillars: [-.2, -1.0], doors: [.78, -.22, -1.1], lamp: 'round', rim: 2 },
  suv: { L: 4.6, W: 1.87, H: 1.7, r: .365, ax: [1.36, -1.34], roof: .74, top: [[-2.3, 1.06], [-2.24, 1.2], [-1.86, 1.6], [-1.5, 1.655], [-.4, 1.69], [.1, 1.67], [.42, 1.6], [1.16, 1.15], [2.02, 1.02], [2.3, .86]], belt: [[-2.3, 1.0], [-1.6, 1.13], [0, 1.07], [1.1, 1.05], [2.02, .95], [2.3, .8]], ws: [1.12, .4], rw: [-2.16, -1.86], win: [-1.8, .98], pillars: [-.16, -1.06], doors: [.86, -.18, -1.12], lamp: 'slim', rim: 1, clad: 1, rails: 1 },
  jeep: { L: 4.78, W: 1.92, H: 1.86, r: .395, ax: [1.44, -1.36], roof: .8, top: [[-2.39, 1.12], [-2.35, 1.4], [-2.16, 1.79], [-1.8, 1.83], [-.3, 1.86], [.2, 1.84], [.45, 1.76], [1.02, 1.24], [2.12, 1.14], [2.39, 1.0]], belt: [[-2.39, 1.07], [-1.6, 1.2], [0, 1.17], [1, 1.15], [2.12, 1.07], [2.39, .95]], ws: [1.0, .42], rw: [-2.33, -2.13], win: [-2.02, .88], pillars: [-.2, -1.12], doors: [.8, -.22, -1.18], lamp: 'square', rim: 2, clad: 1, rails: 1, spare: 0 },
  hatch: { L: 4.06, W: 1.74, H: 1.49, r: .315, ax: [1.27, -1.24], roof: .72, top: [[-2.03, 1.0], [-1.97, 1.13], [-1.6, 1.4], [-1.2, 1.46], [-.3, 1.49], [.15, 1.47], [.45, 1.4], [1.16, 1.0], [1.75, .87], [2.03, .7]], belt: [[-2.03, .92], [-1.4, 1.02], [0, .95], [1.1, .91], [1.75, .81], [2.03, .66]], ws: [1.12, .42], rw: [-1.9, -1.58], win: [-1.5, .98], pillars: [-.12, -.94], doors: [.86, -.14, -1.0], lamp: 'sweep', rim: 0 },
  van: { L: 5.9, W: 2.05, H: 2.5, r: .355, ax: [1.95, -1.55], roof: .87, top: [[-2.95, 2.36], [-2.86, 2.45], [-1.5, 2.5], [1.0, 2.49], [1.35, 2.42], [2.1, 1.42], [2.7, 1.16], [2.95, .98]], belt: [[-2.95, 1.3], [0, 1.3], [1.6, 1.26], [2.1, 1.16], [2.7, 1.03], [2.95, .9]], ws: [2.12, 1.38], rw: null, win: [-2.72, 1.86], pillars: [1.0, -.1, -1.3, .92], doors: [1.92, .96, -.16], lamp: 'square', rim: 3, clad: 1, capGlass: 1 },
  bus: { L: 11, W: 2.5, H: 3.02, r: .48, ax: [3.05, -2.75], roof: .93, top: [[-5.5, 2.78], [-5.42, 2.95], [-4.5, 3.02], [4.5, 3.02], [5.3, 2.98], [5.5, 2.84]], belt: [[-5.5, 1.12], [5.5, 1.12]], ws: null, rw: null, win: [-5.2, 5.28], pillars: [3.6, 2.1, .7, -.8, -2.2, -3.7], doors: [], lamp: 'bus', rim: 3, box: 1 },
};
const PITCH = 14; // patches row, px
function build(name, lite) {
  const M = MODELS[name], { L, W, H } = M, top = curve(M.top), belt = curve(M.belt), hl = L / 2;
  const size = lite ? 768 : 1280, s = Math.min(size / (L + .1), (size - PITCH * 2) / (2 * H + W + .3)), vw = W + .16;
  const rows = { side: 0, top: (H + .06) * s, end: (H + .06 + vw + .06) * s };
  /* --- atlas: colour, surface (paint, roughness, metal), glow (tail, head) --- */
  const cv = Array.from({ length: 3 }, () => { const c = document.createElement('canvas'); c.width = c.height = size; return c; }), G = cv.map(c => c.getContext('2d'));
  const base = ['#ffffff', 'rgb(255,86,0)', '#000']; G.forEach((g, i) => { g.fillStyle = base[i]; g.fillRect(0, 0, size, size); g.lineJoin = 'round'; });
  const view = v => G.forEach(g => { if (v === 'side') g.setTransform(s, 0, 0, -s, hl * s, H * s); if (v === 'top') g.setTransform(s, 0, 0, s, hl * s, rows.top + vw / 2 * s); if (v === 'front') g.setTransform(s, 0, 0, -s, vw / 2 * s, rows.end + H * s); if (v === 'rear') g.setTransform(s, 0, 0, -s, (vw * 1.5 + .05) * s, rows.end + H * s); });
  // o: c colour, p paint share, r roughness, m metal, t tail glow, h head glow, w line width
  const ink = (path, o) => G.forEach((g, i) => { const c = i === 0 ? (o.c || '#fff') : i === 1 ? `rgb(${(o.p || 0) * 255 | 0},${(o.r ?? .5) * 255 | 0},${(o.m || 0) * 255 | 0})` : `rgb(${(o.t || 0) * 255 | 0},${(o.h || 0) * 255 | 0},0)`; g.beginPath(); path(g); if (o.w) { g.lineWidth = o.w; g.strokeStyle = c; g.stroke(); } else { g.fillStyle = c; g.fill(); } });
  const poly = pts => g => pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])), closed = pts => g => { poly(pts)(g); g.closePath(); };
  const rr = (x, y, w, h, r = .02) => g => g.roundRect(x - w / 2, y - h / 2, w, h, Math.min(r, w / 2, h / 2));
  const SEAM = { c: '#3b3b3b', p: 1, r: .7, w: .011 }, GLASS = { c: '#0c1115', r: .04, m: .1 }, BLACK = { c: '#131416', r: .62 }, GLOSS = { c: '#0a0a0b', r: .16 }, CHROME = { c: '#d4d8dc', r: .16, m: .95 };
  /* side */
  view('side');
  const bus = name === 'bus', van = name === 'van', xs = (a, b, n = 24) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n));
  if (M.clad) ink(closed([[-hl, 0], [hl, 0], [hl, .42], ...xs(hl, -hl, 6).map(x => [x, .36]), [-hl, .42]]), BLACK);
  else ink(closed([[-hl, 0], [hl, 0], [hl, .23], [-hl, .23]]), BLACK);
  for (const x of M.ax) ink(g => g.arc(x, M.r, M.r + (M.clad ? .115 : .075), 0, 7), M.clad ? BLACK : { c: '#2c2c2c', p: .7, r: .6 });
  // light fold that runs along the doors
  if (!bus) { ink(poly(xs(-hl + .15, hl - .3).map(x => [x, belt(x) - .13])), { c: '#ffffff', p: 1, r: .2, w: .02 }); ink(poly(xs(-hl + .15, hl - .3).map(x => [x, belt(x) - .155])), { c: '#c6c6c6', p: 1, r: .34, w: .03 }); ink(poly(xs(M.ax[1] + .45, M.ax[0] - .45).map(x => [x, .4])), { c: '#cfcfcf', p: 1, r: .4, w: .05 }); }
  const [wa, wb] = M.win, inset = bus ? .42 : van ? .3 : .085, lowW = x => belt(x) + (bus ? .02 : .035), upW = x => Math.max(lowW(x), top(x) - inset);
  const winLine = g => { const q = xs(wa, wb, 40); q.forEach((x, i) => i ? g.lineTo(x, upW(x)) : g.moveTo(x, upW(x))); q.reverse().forEach(x => g.lineTo(x, lowW(x))); g.closePath(); };
  if (van) { ink(g => { winLine(g); }, GLASS); ink(winLine, { ...BLACK, w: .03 }); }
  else { ink(winLine, GLASS); ink(winLine, { ...(M.clad || bus ? GLOSS : CHROME), w: bus ? .05 : .022 }); }
  for (const x of M.pillars) ink(poly([[x, lowW(x)], [x - (bus || van ? 0 : .05), upW(x)]]), { ...GLOSS, w: bus ? .1 : .075 });
  if (!bus) {
    for (const x of M.doors) ink(poly([[x, belt(x) + .02], [x + .015, .75], [x - (x < -.8 && !van ? -.2 : 0), .3]]), SEAM);
    ink(poly([[M.doors[0], .3], [M.doors.at(-1) + (van ? 0 : .2), .3]]), SEAM);
    for (const x of M.doors.slice(0, -1)) if (x > M.doors.at(-1)) { const hx = M.doors[M.doors.indexOf(x) + 1] + .17, hy = belt(hx) - .085; ink(rr(hx, hy - .012, .2, .05, .025), { c: '#777', p: 1, r: .5 }); ink(rr(hx, hy, .19, .03, .015), { c: '#fff', p: 1, r: .25 }); }
    if (van) { ink(poly([[M.doors[1], 1.02], [-2.7, 1.02]]), { ...BLACK, w: .05 }); }
    ink(rr(-hl + .78, belt(-hl + .78) - .13, .15, .15, .04), { ...SEAM, w: .008 }); // fuel flap
    ink(poly([[hl - .72, .42], [hl - .62, belt(hl - .62) - .03]]), SEAM); ink(poly([[-hl + .5, .42], [-hl + .42, belt(-hl + .42) - .1]]), SEAM); // bumper joints
  } else {
    for (const x of [4.55, .02, -3.95]) { ink(rr(x, 1.42, 1.26, 2.16, .06), GLASS); ink(rr(x, 1.42, 1.26, 2.16, .06), { ...GLOSS, w: .07 }); ink(poly([[x, .36], [x, 2.5]]), { ...GLOSS, w: .07 }); }
    ink(rr(0, .33, 10.9, .1, 0), BLACK); ink(rr(2.4, 2.72, 1.9, .2, .02), { c: '#0b0d0a', r: .3 }); for (let i = 0; i < 17; i++) ink(rr(1.62 + i * .097, 2.72, .058, .11, .01), { c: '#ff9b2a', r: .5, h: i % 4 === 3 ? 0 : .5 });
    for (let i = 0; i < 9; i++) ink(rr(-4.7 + i * .06, .75, .02, .5, 0), { c: '#555', p: 1, r: .7 });
  }
  /* lamps wrap round the corners: side part, then front and rear views */
  const fy = belt(hl) - (M.lamp === 'bus' ? .32 : .0), ry = bus ? 1.0 : van ? 1.3 : belt(-hl) - .1, headSide = x => belt(x) - .02;
  if (!bus) {
    const len = M.lamp === 'sweep' ? .52 : M.lamp === 'slim' ? .42 : .24, th = M.lamp === 'square' ? .2 : M.lamp === 'slim' ? .1 : .15;
    ink(closed([[hl, headSide(hl)], [hl - len, headSide(hl - len)], [hl - len * .6, headSide(hl) - th * .7], [hl, headSide(hl) - th]]), { c: '#7f8b94', r: .05, m: .6, h: .3 });
    ink(closed([[-hl, ry + .1], [-hl + (van ? .1 : .34), ry + .09], [-hl + (van ? .1 : .24), ry - (van ? .45 : .07)], [-hl, ry - (van ? .45 : .08)]]), { c: '#7d0a10', r: .1, t: .8 });
  }
  /* top */
  view('top');
  const half = x => W / 2 * M.roof, glassQuad = (a, b, k = .94) => closed([[a, -half(a) * k * 1.14], [a, half(a) * k * 1.14], [b, half(b) * k], [b, -half(b) * k]]);
  if (!bus) {
    const [w0, w1] = M.ws; ink(glassQuad(w0 + .03, w1), { c: '#0d1215', r: .035, m: .1 }); ink(glassQuad(w0 + .03, w1), { ...GLOSS, w: .035 });
    ink(rr(w0 + .05, 0, .12, W * .78, .02), BLACK); for (const z of [-.42, .1]) ink(poly([[w0 + .02, z], [w0 - .07, z + .5]]), { ...BLACK, w: .022 }); // cowl and wipers
    ink(poly([[w0 + .12, -W * .41], [hl - .12, -W * .38]]), SEAM); ink(poly([[w0 + .12, W * .41], [hl - .12, W * .38]]), SEAM); ink(poly([[hl - .11, -W * .38], [hl - .06, 0], [hl - .11, W * .38]]), SEAM);
    for (const z of [-1, 1]) ink(poly([[w0 + .2, z * W * .2], [hl - .2, z * W * .26]]), { c: '#d2d2d2', p: 1, r: .32, w: .035 });
    if (M.rw) { const [a, b] = M.rw; ink(glassQuad(a, b, .9), { c: '#0d1114', r: .05, m: .1 }); ink(glassQuad(a, b, .9), { ...GLOSS, w: .03 }); if (name === 'sedan' || name === 'classic') for (const z of [-1, 1]) ink(poly([[a - .05, z * W * .37], [-hl + .02, z * W * .35]]), SEAM); }
    if (name === 'sedan' || name === 'suv') ink(rr((w1 + (M.rw ? M.rw[1] : -1)) / 2 + .1, 0, .95, W * .5, .06), GLOSS); // glass roof
  } else { ink(rr(1.6, 0, 2.6, 1.7, .1), { c: '#d6d6d6', p: .6, r: .6 }); ink(rr(-2.6, 0, 2.2, 1.6, .1), { c: '#c5c5c5', p: .6, r: .6 }); }
  /* front */
  view('front'); const lw = W / 2;
  const plate = y => ink(rr(0, y, .54, .13, .012), BLACK); // holder; the plate itself is a separate mesh with its own number
  if (bus) {
    ink(rr(0, 1.95, W - .12, 1.72, .12), GLASS); ink(rr(0, 2.72, 1.9, .24, .02), { c: '#0b0d0a', r: .3 }); for (let i = 0; i < 18; i++) if (i % 5 !== 3) ink(rr(-.8 + i * .096, 2.72, .06, .14, .01), { c: '#ff9b2a', r: .5, h: .6 });
    ink(poly([[0, 1.1], [0, 2.55]]), { ...GLOSS, w: .03 }); ink(rr(0, .42, W, .3, .04), BLACK); for (const z of [-1, 1]) { ink(rr(z * .92, .78, .42, .2, .08), { c: '#cdd6db', r: .06, m: .5, h: 1 }); ink(rr(z * .92, .78, .42, .2, .08), { ...GLOSS, w: .03 }); } ink(g => g.arc(0, .9, .09, 0, 7), CHROME); plate(.55);
  } else {
    const y = fy; ink(closed([[-lw, 0], [lw, 0], [lw, .27], [-lw, .27]]), BLACK);
    ink(poly([[-lw, y + .01], [lw, y + .01]]), { ...SEAM, w: .014 });
    const gw = M.lamp === 'slim' || M.lamp === 'square' ? .62 : M.lamp === 'round' ? .4 : .5, gh = M.lamp === 'square' ? .24 : M.lamp === 'slim' ? .22 : .1, gy = y - .05 - gh / 2;
    ink(rr(0, gy, gw * 2, gh, .03), GLOSS); for (let i = 1; i < 5; i++) ink(poly([[-gw + .03, gy - gh / 2 + gh * i / 5], [gw - .03, gy - gh / 2 + gh * i / 5]]), { ...(M.lamp === 'round' || M.lamp === 'square' ? CHROME : BLACK), w: .012 }); ink(rr(0, gy, gw * 2, gh, .03), { ...CHROME, w: .016 });
    ink(g => g.ellipse(0, gy, .075, .055, 0, 0, 7), CHROME); ink(rr(0, .385, W * .62, .15, .04), BLACK); for (const z of [-1, 1]) { ink(closed([[z * lw * .72, .33], [z * lw * .95, .36], [z * lw * .95, .52], [z * lw * .78, .47]]), BLACK); ink(g => g.arc(z * lw * .84, .425, .038, 0, 7), { c: '#dfe4e6', r: .1, m: .4, h: .25 }); }
    for (const z of [-1, 1]) {
      const q = M.lamp === 'round' ? rr(z * lw * .74, y - .11, .36, .17, .06) : M.lamp === 'square' ? rr(z * lw * .79, y - .14, .3, .22, .04) : closed([[z * lw * .52, y - .07], [z * lw, y - .0], [z * lw, y - (M.lamp === 'slim' ? .1 : .16)], [z * lw * .56, y - (M.lamp === 'slim' ? .12 : .17)]]);
      ink(q, { c: '#6d7a83', r: .05, m: .7 }); for (const k of [.68, .85]) ink(g => g.arc(z * lw * k, y - (M.lamp === 'slim' ? .07 : .105), M.lamp === 'slim' ? .034 : .055, 0, 7), { c: '#f4f7f8', r: .03, m: .3, h: 1 }); ink(q, { ...GLOSS, w: .014 });
      ink(poly([[z * lw * .56, y - (M.lamp === 'slim' ? .125 : .175)], [z * lw * .98, y - (M.lamp === 'slim' ? .105 : .165)]]), { c: '#ffffff', r: .2, h: .8, w: .014 });
    }
    plate(.4);
  }
  /* rear */
  view('rear');
  if (bus) { ink(rr(0, 2.1, 1.9, .9, .08), GLASS); ink(rr(0, .95, 1.7, .8, .04), { c: '#8a8a8a', p: 1, r: .7 }); for (let i = 0; i < 9; i++) ink(rr(0, .62 + i * .08, 1.6, .02, 0), BLACK); for (const z of [-1, 1]) for (const y of [.75, 1, 1.25]) ink(g => g.arc(z * 1.08, y, .085, 0, 7), { c: y === 1.25 ? '#c06a10' : '#8d0a10', r: .1, t: y === 1.25 ? .1 : .9 }); ink(rr(0, .36, W, .16, .04), BLACK); plate(.52); }
  else {
    const y = ry; ink(closed([[-lw, 0], [lw, 0], [lw, M.clad ? .45 : .32], [-lw, M.clad ? .45 : .32]]), BLACK); ink(poly([[-lw * .82, .62], [lw * .82, .62]]), SEAM);
    if (M.capGlass) { for (const z of [-1, 1]) ink(rr(z * .43, 1.86, .7, .66, .05), GLASS); ink(poly([[0, .55], [0, 2.4]]), SEAM); for (const z of [-1, 1]) ink(rr(z * lw * .9, 1.1, .13, .62, .02), { c: '#8d0a10', r: .1, t: .9 }); }
    else {
      for (const z of [-1, 1]) { const q = closed([[z * lw * (name === 'jeep' ? .74 : .46), y + .05], [z * lw, y + .1], [z * lw, y - (name === 'jeep' ? .24 : .09)], [z * lw * (name === 'jeep' ? .74 : .52), y - (name === 'jeep' ? .24 : .06)]]); ink(q, { c: '#8d0a10', r: .08, t: .85 }); ink(rr(z * lw * .64, y - .0, .1, .04, .01), { c: '#dcdcdc', r: .15, t: .1 }); ink(q, { ...GLOSS, w: .01 }); }
      if (M.lamp === 'slim' || name === 'sedan') ink(poly([[-lw * .5, y + .015], [lw * .5, y + .015]]), { c: '#a00c14', r: .1, t: .8, w: .03 }); else ink(poly([[-.42, y - .02], [.42, y - .02]]), { ...CHROME, w: .02 });
      ink(g => g.ellipse(0, y + .055, .06, .045, 0, 0, 7), CHROME); for (const z of [-1, 1]) ink(rr(z * .62, .3, .13, .05, .02), CHROME);
    }
    plate(M.clad ? .72 : .7);
  }
  // solid patches: paint, black, chrome, yellow
  G.forEach(g => g.setTransform(1, 0, 0, 1, 0, 0)); const patch = [[{ c: '#fff', p: 1, r: .3 }], [BLACK], [CHROME], [{ c: '#f3b711', r: .4 }]]; patch.forEach(([o], i) => ink(g => g.rect(size - PITCH * (i + 1), size - PITCH, PITCH, PITCH), o)); const spot = i => [(size - PITCH * (i + .5)) / size, PITCH / 2 / size];
  const [map, surf, glow] = cv.map((c, i) => { const t = new THREE.CanvasTexture(c); t.colorSpace = i ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = lite ? 2 : 8; return t; });
  /* --- shell --- */
  const NX = lite ? 34 : 60, hw = x => { const t = clamp((Math.abs(x) - (hl - (M.box ? .22 : .75))) / (M.box ? .22 : .75), 0, 1); return W / 2 * (1 - (M.box ? .07 : van ? .1 : .17) * Math.pow(t, 2.4)); };
  const flare = x => Math.max(...M.ax.map(a => Math.exp(-(((x - a) / .42) ** 2)))) * (bus || van ? 0 : .03);
  const section = x => {
    const h = hw(x), b = belt(x), t = Math.max(top(x), b + .02), y0 = lerp(.19, .27, sm(hl - .9, hl, Math.abs(x))) + (M.clad ? .06 : 0), g = t - b, rw = h * lerp(.9, M.roof, sm(.03, .4, g)), k = flare(x), P = [];
    for (const [f, y] of [[.9, y0], [.965, y0 + .07], [.985 + k, lerp(y0, b, .3)], [1 + k, lerp(y0, b, .55)], [.995 + k * .6, lerp(y0, b, .75)], [.975, lerp(y0, b, .9)], [bus ? .985 : .945, b - .012], [bus ? .98 : .915, b + Math.min(.02, g * .3)]]) P.push([h * f, y]);
    const e = bus ? .985 : .915; for (const q of [.25, .5, .75]) P.push([lerp(h * e, rw, q ** 1.15), b + g * lerp(0, .86, q) + .01 * (g > .2)]); const rd = Math.min(.07, g * .2);
    P.push([rw + .0, t - g * .1 - rd * .3], [rw - rd * .5, t - rd * .55], [rw - rd * 1.5, t - rd * .18]); const crown = Math.min(.03, g * .1 + .012); for (const q of [.72, .42, 0]) P.push([(rw - rd * 1.5) * q, t - rd * .18 + crown * (1 - q * q)]); return P;
  };
  const SIDE = 11, K = section(0).length, pos = [], zone = [], idx = [], tri = (a, b, c, z) => { idx.push(a, b, c); zone.push(z); };
  const ring = Array.from({ length: NX + 1 }, (_, i) => { const u = i / NX, x = lerp(-hl, hl, u + Math.sin(u * Math.PI * 2) * -.035); return x; });
  const profile = (x, y) => { const f = sm(hl - .55, hl, Math.abs(x)); if (!f) return 0; const s0 = Math.sign(x); const back = bus || (van && s0 < 0) ? .04 * sm(1.2, 3, y) : s0 > 0 ? .13 * sm(.55, 1.05, y) : .1 * sm(.7, 1.2, y); return -s0 * f * (back + .07 * sm(.36, .16, y)); };
  const N2 = K * 2 - 1; for (const x of ring) { const S = section(x); for (let j = 0; j < N2; j++) { const q = j < K ? S[j] : S[N2 - 1 - j], z = j < K ? q[0] : -q[0]; pos.push(x + profile(x, q[1]), q[1], z); } }
  for (let i = 0; i < NX; i++) for (let j = 0; j < N2 - 1; j++) { const a = i * N2 + j, b = a + N2, jj = j < K - 1 ? j : N2 - 2 - j, z = jj < SIDE ? 0 : 1; tri(a, b, a + 1, z); tri(b, b + 1, a + 1, z); }
  for (const e of [0, NX]) { // rounded ends
    const sg = e ? 1 : -1, C = 5, rowsI = []; for (let c = 0; c <= C; c++) { const k = 1 - c / C, r = []; for (let j = 0; j < K; j++) { if (c === 0) r.push([e * N2 + j, e * N2 + N2 - 1 - j]); else { const v = [e * N2 + j, e * N2 + N2 - 1 - j].map(o => { pos.push(pos[o * 3] + sg * (bus ? .06 : .13) * (1 - k * k), pos[o * 3 + 1], pos[o * 3 + 2] * k); return pos.length / 3 - 1; }); r.push(v); } } rowsI.push(r); }
    for (let c = 0; c < C; c++) for (let j = 0; j < K - 1; j++) for (const d of [0, 1]) { const a = rowsI[c][j][d], b = rowsI[c + 1][j][d], a1 = rowsI[c][j + 1][d], b1 = rowsI[c + 1][j + 1][d], z = e ? 2 : 3; if ((d === 0) === (sg > 0)) { tri(a, b, a1, z); tri(b, b1, a1, z); } else { tri(a, a1, b, z); tri(b, a1, b1, z); } }
  }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); g = g.toNonIndexed();
  const p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = zone[i / 3 | 0]; let u, v; const xc = clamp(x, -hl + .004, hl - .004); if (k === 0) { u = (xc + hl) * s; v = (H - y) * s; } else if (k === 1) { u = (xc + hl) * s; v = rows.top + (z + vw / 2) * s; } else { u = ((k === 2 ? z : -z) + vw / 2 + (k === 3 ? vw + .05 : 0)) * s; v = rows.end + (H - y) * s; } uv[i * 2] = u / size; uv[i * 2 + 1] = 1 - v / size; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const extra = (geo, patchI, x, y, z) => { geo = geo.index ? geo.toNonIndexed() : geo; geo.translate(x, y, z); const c = geo.attributes.uv, q = spot(patchI); for (let i = 0; i < c.count; i++) c.setXY(i, q[0], q[1]); return geo; }, bx = (w, h, d) => new THREE.BoxGeometry(w, h, d), parts = [g];
  parts.push(extra(bx(L * .93, .5, W * .66), 1, 0, .47, 0)); // floor and wheel wells
  if (!bus) for (const z of [-1, 1]) { const mx = van ? 2.0 : M.ws[0] - .3, my = belt(mx) + (van ? .32 : .09); parts.push(extra(new THREE.SphereGeometry(1, 12, 9).scale(.075, van ? .17 : .075, .115), van ? 1 : 0, mx, my, z * (W / 2 + .1)), extra(bx(.06, .03, .16), 1, mx + .02, my - .05, z * (W / 2 - .0))); if (M.rails) parts.push(extra(bx(L * .4, .03, .035), 2, -.55, H - .03, z * W * .335)); }
  else for (const z of [-1, 1]) parts.push(extra(bx(.12, .45, .24), 1, hl + .28, 2.25, z * (W / 2 + .05)), extra(bx(.36, .05, .06), 1, hl + .1, 2.5, z * (W / 2 - .1)));
  if (!bus && !van) parts.push(extra(new THREE.ConeGeometry(.05, .07, 8).scale(1.7, 1, .4), 0, M.rw ? M.rw[1] + .18 : -1, top(M.rw ? M.rw[1] + .18 : -1) + .045, 0));
  const body = mergeGeometries(parts); body.computeBoundingSphere();
  const taxi = mergeGeometries([body, extra(bx(.16, .13, .5), 3, M.ws ? M.ws[1] - .35 : 0, H + .05, 0)]);
  return { M, body, taxi, map, surf, glow, wheel: wheels(M, lite) };
}
/* tyre with rounded shoulder, brake disc and a real spoke pattern; both wheels of an axle are one mesh */
function wheels(M, lite) {
  const R = M.r, w = M.box ? .3 : .225, rim = R * (M.rim === 3 ? .6 : .7), n = lite ? 20 : 32, list = [], tint = (g, c, face = 0) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const k = new THREE.Color(c), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) k.toArray(a, i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const lathe = pts => new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(q[0], q[1])), n).rotateX(Math.PI / 2), h = w / 2;
  const one = [tint(lathe([[rim, -h * .8], [rim * 1.12, -h], [R * .93, -h * .96], [R, -h * .66], [R, h * .66], [R * .93, h * .96], [rim * 1.12, h], [rim, h * .8]]), '#17181a'), tint(lathe([[rim * 1.0, h * .84], [rim * .95, h * .9], [rim * .9, h * .55], [rim * .88, -h * .5], [0, -h * .5]]), M.rim === 3 ? '#9ea3a6' : '#595d61'), tint(new THREE.CylinderGeometry(rim * .62, rim * .62, .02, n).rotateX(Math.PI / 2).translate(0, 0, h * .1), '#6d7174'), tint(new THREE.CylinderGeometry(rim * .19, rim * .22, .05, 12).rotateX(Math.PI / 2).translate(0, 0, h * .72), '#b9bdc0')];
  const spokes = [9, 10, 7, 0][M.rim]; for (let i = 0; i < spokes; i++) { const pair = M.rim === 1 ? (i % 2 ? .1 : -.1) : 0, a = (i + pair * 2) / spokes * Math.PI * 2, b = new THREE.BoxGeometry(rim * .8, rim * (M.rim === 1 ? .1 : .15), .03); b.rotateY(-.07); b.translate(rim * .53, 0, h * .68); b.rotateZ(a); one.push(tint(b, '#c3c7ca')); }
  if (M.rim === 3) for (let i = 0; i < 8; i++) one.push(tint(new THREE.CylinderGeometry(rim * .11, rim * .11, .03, 8).rotateX(Math.PI / 2).translate(Math.cos(i * .785) * rim * .6, Math.sin(i * .785) * rim * .6, -h * .42), '#25282a'));
  const a = mergeGeometries(one); a.deleteAttribute('normal'); a.computeVertexNormals(); const off = M.W / 2 - h - .035; list.push(a.clone().translate(0, 0, off), a.rotateY(Math.PI).translate(0, 0, -off)); return mergeGeometries(list);
}
const cache = new Map(), mats = new Map(); let wheelMat;
export const PAINTS = ['#f3f4f2', '#f3f4f2', '#e9eae8', '#0c0d0f', '#121417', '#9ba0a5', '#b9bdc0', '#5b6066', '#3a3f45', '#1c2a44', '#6d1218', '#47505a', '#8d8577'];
/* Georgian number plates AA-123-BB: blue band with the flag and GE. All numbers share one texture, so every car can have its own. */
const PLATES = 120, PCOL = 4; let plateMat; const plateGeo = new Map();
function plateMaterial(lite) {
  const w = lite ? 256 : 384, h = Math.round(w * .2154), rows = PLATES / PCOL, c = document.createElement('canvas'); c.width = w * PCOL; c.height = h * rows; const g = c.getContext('2d'); let s = 20261; const r = n => (s = (s * 16807) % 2147483647) % n, A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', two = () => A[r(26)] + A[r(26)];
  for (let i = 0; i < PLATES; i++) {
    g.save(); g.translate(i % PCOL * w, Math.floor(i / PCOL) * h); g.scale(w / 520, h / 112);
    g.fillStyle = '#23262a'; g.fillRect(0, 0, 520, 112); g.fillStyle = '#f4f5f2'; g.beginPath(); g.roundRect(4, 4, 512, 104, 9); g.fill(); g.lineWidth = 3; g.strokeStyle = '#15171a'; g.beginPath(); g.roundRect(9, 9, 502, 94, 7); g.stroke();
    g.fillStyle = '#1b4aa0'; g.beginPath(); g.roundRect(11, 11, 48, 90, 5); g.fill();
    g.fillStyle = '#fff'; g.fillRect(17, 20, 36, 25); g.fillStyle = '#e01b22'; g.fillRect(32.5, 20, 5, 25); g.fillRect(17, 30, 36, 5); for (const x of [24.5, 45.5]) for (const y of [25, 40]) { g.fillRect(x - 3, y - 1, 6, 2); g.fillRect(x - 1, y - 3, 2, 6); }
    g.fillStyle = '#fff'; g.font = '800 29px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.fillText('GE', 35, 88);
    g.fillStyle = '#101214'; g.font = '700 86px "DIN Alternate", "Arial Narrow", Arial, sans-serif'; g.textBaseline = 'middle';
    const t = two() + '-' + String(1 + r(999)).padStart(3, '0') + '-' + two(), W = [...t].map(q => q === '-' ? 25 : 55), sum = W.reduce((a, b) => a + b); let x = 285 - sum * .5; for (const [k, q] of [...t].entries()) { if (q === '-') g.fillRect(x + 4, 54, 17, 7); else g.fillText(q, x + 27, 60, 50); x += W[k]; }
    g.restore();
  }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = lite ? 4 : 8; const m = new THREE.MeshStandardMaterial({ map, roughness: .42, emissive: '#fff', emissiveMap: map, emissiveIntensity: 0 });
  m.onBeforeCompile = q => { q.uniforms.uNight = U.night; q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance=texture2D(emissiveMap,vEmissiveMapUv).rgb*uNight*.3;'); }; return m;
}
function plates(k, name, n) {
  const id = name + n; if (plateGeo.has(id)) return plateGeo.get(id);
  if (!k.nose) { const p = k.body.attributes.position; k.nose = [[1, name === 'bus' ? .55 : .4], [-1, name === 'bus' ? .52 : k.M.clad ? .72 : .7]].map(([s, y]) => { let x = 0; for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - y) < .16 && Math.abs(p.getZ(i)) < .4 && p.getX(i) * s > x) x = p.getX(i) * s; return [s, x + .014, y]; }); }
  const rows = PLATES / PCOL, cx = n % PCOL, cy = Math.floor(n / PCOL), list = k.nose.map(([s, x, y]) => { const g = new THREE.PlaneGeometry(.52, .112), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (cx + u.getX(i)) / PCOL, 1 - (cy + 1 - u.getY(i)) / rows); return g.rotateY(s * Math.PI / 2).translate(s * x, y, 0); });
  const g = mergeGeometries(list); plateGeo.set(id, g); return g;
}
export function carBody(name, color, taxi, lite, number = Math.floor(Math.random() * PLATES)) {
  let k = cache.get(name); if (!k) cache.set(name, k = build(name, lite)); const id = name + color; let m = mats.get(id);
  if (!m) {
    m = new (lite ? THREE.MeshStandardMaterial : THREE.MeshPhysicalMaterial)({ color, map: k.map, roughnessMap: k.surf, metalnessMap: k.surf, metalness: 1, roughness: 1, emissive: '#fff', emissiveMap: k.glow, envMapIntensity: 1.15, ...(lite ? {} : { clearcoat: 1, clearcoatRoughness: .05 }) });
    m.onBeforeCompile = s => { s.uniforms.uNight = U.night; s.uniforms.uAx = { value: new THREE.Vector4(k.M.ax[0], k.M.ax[1], k.M.r, k.M.r + (k.M.clad ? .055 : .035)) }; s.uniforms.uHalf = { value: k.M.W * .345 };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCar;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCar=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCar; uniform vec4 uAx; uniform float uNight,uHalf;')
        .replace('#include <map_fragment>', `{ float q=min(length(vCar.xy-uAx.xz),length(vCar.xy-uAx.yz)); if(abs(vCar.z)>uHalf&&q<uAx.w)discard; }
 float paintK=texture2D(roughnessMap,vRoughnessMapUv).r; diffuseColor.rgb=texture2D(map,vMapUv).rgb*mix(vec3(1.),diffuse,smoothstep(0.,.3,paintK));`)
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor=max(metalnessFactor,paintK*.12);')
        .replace('#include <emissivemap_fragment>', 'vec3 glowT=texture2D(emissiveMap,vEmissiveMapUv).rgb; totalEmissiveRadiance=vec3(1.,.03,.02)*glowT.r*(.05+uNight*1.5)+vec3(1.,.93,.8)*glowT.g*(.12+uNight*4.);'); };
    m.customProgramCacheKey = () => 'tcar' + lite; mats.set(id, m);
  }
  wheelMat ||= new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .35, roughness: .5 });
  const g = new THREE.Group(), body = new THREE.Mesh(taxi ? k.taxi : k.body, m); body.castShadow = body.receiveShadow = true; g.add(body); const axles = k.M.ax.map(x => { const w = new THREE.Mesh(k.wheel, wheelMat); w.position.set(x, k.M.r, 0); w.castShadow = !lite; w.receiveShadow = true; g.add(w); return w; });
  plateMat ||= plateMaterial(lite); g.add(new THREE.Mesh(plates(k, name, number % PLATES), plateMat));
  g.userData.axles = axles; g.userData.wheelR = k.M.r; g.userData.half = k.M.L / 2; return g;
}

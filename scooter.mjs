/* Прокатные самокаты Тбилиси: JET (синие и розовые) и Яндекс (жёлтые), и поза ездока: стоит на деке, держит руль. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const BRANDS = [{ n: 'JET', c: '#1557e0', t: '#ffffff' }, { n: 'JET', c: '#ff4f9e', t: '#ffffff' }, { n: 'Яндекс', c: '#ffd21f', t: '#141414' }];
const K = '#15181a', G = '#3a3f44', S = '#a9b0b4', V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const HEAD = V(.47, .3), TOP = V(.38, 1.17), AXIS = TOP.clone().sub(HEAD).normalize(); // steering column
export const GRIP = V(.375, 1.172, .235);
let mat;
function material() {
  if (mat) return mat; const c = document.createElement('canvas'); c.width = 512; c.height = 384; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 384); g.textAlign = 'center'; g.textBaseline = 'middle';
  BRANDS.forEach((b, i) => { g.fillStyle = b.c; g.fillRect(0, i * 128, 456, 128); g.fillStyle = b.t; g.font = b.n === 'JET' ? 'italic 900 122px "Arial Black", Montserrat, Arial, sans-serif' : '800 112px Montserrat, Arial, sans-serif'; g.fillText(b.n, 226, i * 128 + 69, 425); });
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  return mat = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: .42, metalness: .15 });
}
const paint = (g, c, uv) => { if (g.index) g = g.toNonIndexed(); const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (!uv) for (let i = 0; i < n; i++) g.attributes.uv.setXY(i, .955, .5); return g; };
const box = (x, y, z, w, h, d, c) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
const tube = (p, q, r, c, r2 = r, n = 10) => { const d = q.clone().sub(p); return paint(new THREE.CylinderGeometry(r2, r, d.length(), n).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1), d.clone().normalize())).translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2), c); };
const wheel = x => [paint(new THREE.TorusGeometry(.088, .027, 8, 24).translate(x, .115, 0), K), paint(new THREE.CylinderGeometry(.066, .066, .05, 18).rotateX(Math.PI / 2).translate(x, .115, 0), G), paint(new THREE.CylinderGeometry(.02, .02, .09, 10).rotateX(Math.PI / 2).translate(x, .115, 0), S)];
const fender = (x, a, b, c) => paint(new THREE.CylinderGeometry(.128, .128, .075, 14, 1, true, a, b).rotateX(Math.PI / 2).translate(x, .115, 0), c);
function label(i, w, h, m) { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let k = 0; k < 4; k++) u.setXY(k, u.getX(k) * 456 / 512, 1 - (i + 1 - u.getY(k)) / 3); return paint(g.applyMatrix4(m), '#fff', true); }
const at = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z);

const cache = [];
function geometry(i) {
  if (cache[i]) return cache[i]; const c = BRANDS[i].c, tilt = Math.atan2(AXIS.y, AXIS.x);
  const deck = new THREE.Shape(); { const w = .085, a = -.4, b = .3, r = .05; deck.moveTo(a + r, -w); deck.lineTo(b - r, -w); deck.quadraticCurveTo(b, -w, b, -w + r); deck.lineTo(b, w - r); deck.quadraticCurveTo(b, w, b - r, w); deck.lineTo(a + r, w); deck.quadraticCurveTo(a, w, a, w - r); deck.lineTo(a, -w + r); deck.quadraticCurveTo(a, -w, a + r, -w); }
  const slab = (y, h, col, k = 1) => paint(new THREE.ExtrudeGeometry(deck, { depth: h, bevelEnabled: false, curveSegments: 4 }).rotateX(-Math.PI / 2).scale(k, 1, k).translate(0, y, 0), col);
  const base = [slab(.095, .07, c), slab(.165, .009, '#22262a', .95), ...wheel(-.47), fender(-.47, Math.PI * .55, Math.PI * .75, K), box(-.43, .125, .05, .16, .035, .018, G), box(-.43, .125, -.05, .16, .035, .018, G), box(-.602, .175, 0, .016, .035, .06, '#d3141c'),
    tube(V(.27, .135), V(.42, .27), .036, c, .032), tube(V(.05, .1, .06), V(.0, .012, .14), .008, S)];
  for (const z of [1, -1]) base.push(label(i, .27, .064, at(-.05, .13, z * .0862, 0, z > 0 ? 0 : Math.PI)));
  base.push(label(i, .13, .055, at(-.585, .235, 0, -.35, -Math.PI / 2)), box(-.578, .234, 0, .008, .06, .136, K)); // plate over the rear wheel
  const p = k => HEAD.clone().addScaledVector(AXIS, k), L = TOP.distanceTo(HEAD), front = [...wheel(.5), fender(.5, -Math.PI * .1, Math.PI * .75, K),
    tube(V(.5, .115, .046), V(.475, .27, .046), .012, G), tube(V(.5, .115, -.046), V(.475, .27, -.046), .012, G), box(.474, .275, 0, .06, .045, .115, G), tube(p(-.03), p(.12), .034, K), tube(p(.1), p(L - .03), .027, c, .024, 12),
    tube(V(TOP.x, 1.172, -.285), V(TOP.x, 1.172, .285), .0125, K), tube(V(TOP.x, 1.172, -.295), V(TOP.x, 1.172, -.175), .0185, '#0c0d0e'), tube(V(TOP.x, 1.172, .175), V(TOP.x, 1.172, .295), .0185, '#0c0d0e'),
    box(TOP.x + .015, 1.195, 0, .085, .035, .11, K), box(TOP.x + .005, 1.214, 0, .05, .004, .07, '#7fd0c0'), box(.43, 1.08, 0, .05, .055, .06, K), paint(new THREE.CylinderGeometry(.022, .022, .012, 14).rotateZ(Math.PI / 2).translate(.46, 1.08, 0), '#fff8dc'),
    tube(V(.41, 1.165, .17), V(.425, 1.15, .28), .005, S), tube(V(.41, 1.165, -.17), V(.425, 1.15, -.28), .005, S), tube(V(.41, 1.15, .1), V(.45, .75, .035), .004, K)];
  const mid = p(.42); front.push(paint(new THREE.BoxGeometry(.44, .1, .044).rotateZ(tilt).translate(mid.x, mid.y, 0), c)); // battery and name on the column
  for (const z of [1, -1]) front.push(label(i, .35, .092, z > 0 ? at(mid.x, mid.y, .0228, 0, 0, tilt) : new THREE.Matrix4().makeRotationZ(tilt).multiply(new THREE.Matrix4().makeRotationX(Math.PI)).setPosition(mid.x, mid.y, -.0228)));
  return cache[i] = { base: mergeGeometries(base), front: mergeGeometries(front) };
}
/** a scooter whose column turns: userData.steer(angle) */
export function scooter(i) {
  const q = geometry(i), g = new THREE.Group(), a = new THREE.Mesh(q.base, material()), pivot = new THREE.Group(), f = new THREE.Mesh(q.front, material());
  pivot.position.copy(HEAD); f.position.copy(HEAD).negate(); pivot.add(f); g.add(a, pivot); for (const m of [a, f]) m.castShadow = m.receiveShadow = true;
  g.userData.steer = s => pivot.quaternion.setFromAxisAngle(AXIS, -s); return g;
}
/** the same scooter in one piece, for instancing */
export const scooterOne = i => [mergeGeometries([geometry(i).base, geometry(i).front]), material()];

/* ---------- the rider ---------- */
const Q = () => new THREE.Quaternion(), wp = b => V().setFromMatrixPosition(b.matrixWorld);
function turn(b, q) { const w = b.getWorldQuaternion(Q()), p = b.parent.getWorldQuaternion(Q()); b.quaternion.copy(p.invert().multiply(q.multiply(w))); b.updateMatrixWorld(true); }
function ik(u, l, e, t, pole) {
  const a = wp(u), L1 = a.distanceTo(wp(l)), L2 = wp(l).distanceTo(wp(e)), d = Math.min(a.distanceTo(t), (L1 + L2) * .996), dir = t.clone().sub(a).normalize(), side = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize(), x = (L1 * L1 - L2 * L2 + d * d) / (2 * d), k = a.clone().addScaledVector(dir, x).addScaledVector(side, Math.sqrt(Math.max(0, L1 * L1 - x * x)));
  turn(u, Q().setFromUnitVectors(wp(l).sub(a).normalize(), k.sub(a).normalize())); const b = wp(l); turn(l, Q().setFromUnitVectors(wp(e).sub(b).normalize(), t.clone().sub(b).normalize()));
}
const basis = (f, s) => { const u = f.clone().cross(s).normalize(), z = s.clone().addScaledVector(f, -s.dot(f)).normalize(); return new THREE.Matrix4().makeBasis(f, u, z); };
/** hero: group looking along +x, already placed over the scooter; s: steering, v: speed, brake 0..1, t: seconds */
export function ridePose(hero, s, v, brake, t) {
  const root = hero.children[0], B = hero.userData.sb ||= {}, b = n => B[n] ||= root.getObjectByName('mixamorig' + n);
  const slow = Math.min(1, Math.abs(v) / 2), bob = Math.sin(t * 9) * .004 * slow; root.position.set(-.13 + brake * -.05, .1 + bob - .02 * brake, 0); hero.updateMatrixWorld(true);
  const M = hero.matrixWorld, R = hero.getWorldQuaternion(Q()), w = p => p.applyMatrix4(M), dir = (x, y, z) => V(x, y, z).normalize().applyQuaternion(R);
  const feet = ['Left', 'Right'].map(n => b(n + 'Foot').getWorldQuaternion(Q()));
  // body: a slight lean towards the bar, chest open, eyes on the road
  const lean = .13 + .05 * slow - brake * .1; for (const n of ['Spine', 'Spine1', 'Spine2']) turn(b(n), Q().setFromAxisAngle(dir(0, 0, 1), -lean / 3)); turn(b('Neck'), Q().setFromAxisAngle(dir(0, 0, 1), lean * .8)); turn(b('Head'), Q().setFromAxisAngle(dir(0, 1, 0), -s * .5));
  for (const [i, n, x, z, yaw] of [[0, 'Left', .1, -.035, .12], [1, 'Right', -.2, .035, -.62]]) { // left foot in front, right one turned out behind it
    ik(b(n + 'UpLeg'), b(n + 'Leg'), b(n + 'Foot'), w(V(x, .275, z)), dir(1, 0, i ? .45 : -.12)); const f = b(n + 'Foot'), p = f.parent.getWorldQuaternion(Q()), o = Q().setFromAxisAngle(dir(0, 1, 0), yaw).multiply(feet[i]); f.quaternion.copy(p.invert().multiply(o)); f.updateMatrixWorld(true);
  }
  const st = Q().setFromAxisAngle(AXIS, -s);
  for (const [n, z] of [['Left', -1], ['Right', 1]]) {
    const grip = V(GRIP.x, GRIP.y, GRIP.z * z).sub(HEAD).applyQuaternion(st).add(HEAD), hand = b(n + 'Hand'), fwd = V(.86, -.5, 0).applyQuaternion(st), out = V(0, 0, z).applyQuaternion(st);
    ik(b(n + 'Arm'), b(n + 'ForeArm'), hand, w(grip.clone().addScaledVector(fwd, -.082).add(V(-.0, .022))), dir(-.35, -.75, z * .75));
    const h = wp(hand), now = basis(wp(b(n + 'HandMiddle1')).sub(h).normalize(), wp(b(n + 'HandPinky1')).sub(wp(b(n + 'HandIndex1'))).normalize()), want = basis(fwd.applyQuaternion(R), out.clone().applyQuaternion(R));
    turn(hand, Q().setFromRotationMatrix(want.multiply(now.transpose())));
    const ax = V(0, 0, 1).applyQuaternion(st).applyQuaternion(R); for (const [f, k] of [['Index', brake > .3 ? .5 : 1], ['Middle', 1], ['Ring', 1], ['Pinky', 1]]) for (const [j, a] of [[1, .95], [2, 1.25], [3, .8]]) { const q = b(n + 'Hand' + f + j); if (q) turn(q, Q().setFromAxisAngle(ax, -a * k)); } // fingers close around the grip
    const th = b(n + 'HandThumb1'); if (th) turn(th, Q().setFromAxisAngle(ax, -.55));
  }
}

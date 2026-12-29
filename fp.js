/* Агент Тбилиси — вид от первого лица (Three.js). Мир строится из тех же данных OSM, что и вид сверху. */
import * as THREE from 'three';
import { U as LK, Look, wallLook, normalFrom, groundLook, propLook, foliage, leafBall, makeLights, bark } from './look.mjs?v=g1798524752';
import {pixelBlock} from './pixel.mjs?v=g1798524752';
import {districtScene} from './vake-scene.mjs?v=g1798524752';
import {westDetail} from './west-detail.mjs?v=g1798524752';
import {lisiHouse} from './lisi-house.mjs?v=west1';
import { makeFlightTerrain } from './flight-terrain.mjs?v=g1798524752';
import { streetDetails } from './street-detail.mjs?v=g1798524752';
import { buildBridges } from './bridges.mjs?v=g1798524752';
import { carBody, MODELS, PAINTS } from './cars.mjs?v=g1798524752';
import { makePeople } from './people.mjs?v=g1798524752';
import { scooter, ridePose } from './scooter.mjs?v=g1798524752';
import { makeCabin } from './cabin.mjs';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const FP = window.FP = { on: localStorage.getItem('hig-view') !== 'top', yaw: 0, pitch: 0, look: 0, ready: false };
const TAU2 = Math.PI * 2;
let flightGround=null;const H=(x,z)=>worldHeight(x,z);
function raiseGeometry(g){const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)+H(p.getX(i),p.getZ(i)));p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();return g;}
function roadPoints(p){const out=[];for(let i=0;i+3<p.length;i+=2){const dx=p[i+2]-p[i],dz=p[i+3]-p[i+1],n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/3));for(let k=0;k<n;k++)out.push(p[i]+dx*k/n,p[i+1]+dz*k/n);}out.push(p[p.length-2],p[p.length-1]);return out;}
const LITE = matchMedia('(pointer:coarse)').matches || Math.min(screen.width, screen.height) < 700; // phones: lighter 3D

/* ---------- renderer ---------- */
const canvas = document.createElement('canvas'); canvas.id = 'c3'; FP.canvas = canvas;
canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:none';
document.getElementById('c').after(canvas);
const cross = document.createElement('div'); cross.id = 'cross';
cross.style.cssText = 'position:fixed;left:50%;top:50%;width:6px;height:6px;margin:-3px 0 0 -3px;border-radius:50%;background:rgba(255,255,255,.85);box-shadow:0 0 0 1.5px rgba(0,0,0,.35);pointer-events:none;display:none;z-index:4';
document.body.appendChild(cross);
const osm = document.createElement('div'); osm.innerHTML='Flight · © OpenStreetMap · <a href="https://www.esri.com/" target="_blank" rel="noopener" style="color:inherit">Esri / Vantor / Earthstar / GIS Community</a> · AWS Terrain Tiles';
osm.style.cssText = 'position:fixed;right:6px;bottom:2px;font:600 10px Montserrat,sans-serif;color:rgba(255,255,255,.75);text-shadow:0 1px 2px rgba(0,0,0,.6);pointer-events:auto;z-index:4;display:none';
document.body.appendChild(osm);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.shadowMap.enabled = !LITE; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.25, 9000);

/* ---------- quality: post effects (bloom, colour grade, vignette) and resolution that adapts to the phone ---------- */
const Q = FP.q = { hi: localStorage.getItem('hig-gfx3') !== 'low', pr: 0, maxPr: 1, minPr: 1 };
FP.mobile = LITE; const PRMAX = hi => Math.min(LITE ? (hi ? 1.75 : 1.25) : 2, devicePixelRatio || 1);
Q.maxPr = PRMAX(Q.hi); Q.pr = LITE ? Q.maxPr : Math.min(Q.maxPr, 1.5);
renderer.shadowMap.enabled = !LITE || Q.hi;
const look = FP.look3 = new Look(renderer, LITE);
let drawOpts = { ssr: false, rays: 0, ao: 1, bloom: .1 };
const roomOpts = { ssr: false, rays: 0, ao: .8, bloom: .07 };
// The size comes from the picture's own box: inside Telegram innerWidth may still be the portrait one after the phone was turned, and no second event follows.
let vw = 0, vh = 0;
const boxSize = () => { const w = canvas.clientWidth, h = canvas.clientHeight; return w > 0 && h > 0 ? [w, h] : [innerWidth, innerHeight]; };
function fit() {
  [vw, vh] = boxSize();
  renderer.setPixelRatio(Q.pr); renderer.setSize(vw, vh, false); if (Q.hi) look.size(renderer.domElement.width, renderer.domElement.height);
  camera.aspect = vw / vh; camera.updateProjectionMatrix();
}
/** called before every picture: a missed turn of the phone never leaves it stretched */
function checkSize() { const [w, h] = boxSize(); if (w === vw && h === vh) return false; fit(); dispatchEvent(new Event('resize')); return true; }
new ResizeObserver(() => checkSize()).observe(canvas);
addEventListener('resize', fit); fit();
// keep ~50+ fps: lower the resolution when frames get slow, raise it back when there is headroom
let fpsAcc = 0, fpsN = 0, hold = 0, trial = null;
function adapt(dt) {
  fpsAcc += dt; fpsN++; if (fpsAcc < 2.5) return;
  const fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; FP.fps = Math.round(fps); if (document.hidden) return;
  // a cut that brought no speed means the limit is elsewhere (30 Hz power saving, CPU): give the quality back and stop trying for a while
  if (trial) { const t = trial; trial = null; if (fps < t.fps * 1.12) { Q.pr = t.pr; look.level = t.level; hold = 16; fit(); return; } }
  if (hold > 0) { hold--; return; }
  let pr = Q.pr;
  if (fps < 40) { trial = { fps, pr: Q.pr, level: look.level }; if (pr > Q.minPr) pr = Math.max(Q.minPr, pr - .5); else if (Q.hi && look.level > 0) look.level--; else trial = null; }
  else if (fps > 57 && pr < Q.maxPr) pr = Math.min(Q.maxPr, pr + .125);
  if (pr !== Q.pr) { Q.pr = pr; fit(); }
}
function draw(sc, cam) {
  if (Q.hi) look.render(sc, cam, sc === scene ? drawOpts : roomOpts);
  else renderer.render(sc, cam);
}
FP.snap = () => { // 3:2 picture of what the street camera sees, hero hidden
  try { const hv = hero && hero.visible; if (hero) hero.visible = false; draw(scene, camera); if (hero) hero.visible = hv;
    const c = document.createElement('canvas'); c.width = 360; c.height = 240; const src = renderer.domElement, sw = src.width, sh = src.height; let w = sw, h = sw / 1.5; if (h > sh) { h = sh; w = sh * 1.5; }
    c.getContext('2d').drawImage(src, (sw - w) / 2, (sh - h) / 2, w, h, 0, 0, 360, 240); return c.toDataURL('image/jpeg', .72); } catch (e) { return null; } };
const SMAP = hi => LITE ? (hi ? 1536 : 1024) : hi ? 4096 : 1024;
FP.setGfx = hi => { Q.hi = hi; Q.maxPr = PRMAX(hi); Q.pr = Math.min(Q.maxPr, LITE ? Q.maxPr : 1.5); look.level = LITE ? 2 : 3; renderer.shadowMap.enabled = !LITE || hi; fit(); localStorage.setItem('hig-gfx3', hi ? 'high' : 'low'); sun.shadow.mapSize.set(SMAP(hi), SMAP(hi)); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; }); };

const DAY_SKY = new THREE.Color('#2f78cf'), DAY_FOG = new THREE.Color('#a9c6e4'), DUSK = new THREE.Color('#e98a5c'), NIGHT = new THREE.Color('#0b1430');
scene.fog = new THREE.FogExp2(DAY_FOG.clone(), LITE ? .0034 : .0011);

const hemi = new THREE.HemisphereLight('#cfe2ff', '#a08d74', .75); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff0d6', 3.1); sun.castShadow = true;
sun.shadow.mapSize.set(SMAP(Q.hi), SMAP(Q.hi)); const SC = sun.shadow.camera; const SR = LITE ? 62 : 120; SC.left = -SR; SC.right = SR; SC.top = SR; SC.bottom = -SR; SC.near = 10; SC.far = 800; sun.shadow.bias = -0.0004; sun.shadow.normalBias = LITE ? .2 : .12; sun.shadow.radius = LITE ? 1.6 : 2.2;
scene.add(sun); scene.add(sun.target);
const headL = new THREE.SpotLight('#fff6d8', 0, 70, 0.55, 0.5, 1.2); scene.add(headL); scene.add(headL.target);
const heroL = new THREE.PointLight('#ffd9a8', 0, 14, 1.6); scene.add(heroL); // street-lamp fill around the hero at night

/* ---------- sky: gradient, sun disk and glow, drifting clouds, stars at night ---------- */
const skyGeo = new THREE.SphereGeometry(6000, 48, 24);
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color('#3f7fd0') }, hor: { value: new THREE.Color('#cfe0ec') }, sunDir: { value: new THREE.Vector3(.3, .6, .2).normalize() }, sunCol: { value: new THREE.Color('#fff1d0') }, time: { value: 0 }, night: { value: 0 }, cloudCol: { value: new THREE.Color('#ffffff') } },
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform vec3 top, hor, sunDir, sunCol, cloudCol; uniform float time, night; varying vec3 vP;
    float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
    float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
    void main(){ vec3 v = normalize(vP); float y = v.y; vec3 sd3 = normalize(sunDir);
      float h = clamp(y, 0., 1.), sd = max(dot(v, sd3), 0.), low = 1. - smoothstep(.05, .55, sd3.y);
      vec3 col = mix(hor, top, pow(h, .48));
      // warm band along the horizon on the sun's side, soft violet opposite
      float side = dot(normalize(v.xz + 1e-4), normalize(sd3.xz + 1e-4)) * .5 + .5;
      col = mix(col, sunCol * vec3(1.15, .8, .58), exp(-h * 7.) * side * side * low * .85 * (1. - night));
      col = mix(col, vec3(.55, .42, .62), exp(-abs(h - .16) * 11.) * (1. - side) * low * .35 * (1. - night));
      if (y < 0.) col = mix(hor, hor * .8, clamp(-y * 6., 0., 1.));
      vec3 disk = sunCol * (smoothstep(.99965, .9998, sd) * 22. + pow(sd, 700.) * 5. + pow(sd, 48.) * .42 + pow(sd, 7.) * .16) * (1. - night);
      vec3 md = normalize(vec3(-.45, .42, .5)); float mo = max(dot(v, md), 0.);
      disk += vec3(.75, .85, 1.1) * (smoothstep(.99962, .99975, mo) * (2.2 + 1.2 * vn(v.xy * 90.)) + pow(mo, 260.) * .22 + pow(mo, 14.) * .035) * night;
      if (y > 0.) {
        vec2 uv = v.xz / (y + .14) * .5 + vec2(time * .004, time * .0015); vec2 wp = uv * 2.1 + .55 * vec2(vn(uv * 3.1), vn(uv * 3.1 + 9.));
        float n = fbm(wp), n2 = fbm(wp + sd3.xz * .16), m = smoothstep(.47, .8, n) * smoothstep(.0, .2, y);
        float lit = clamp(.62 + (n - n2) * 3.4, .22, 1.35); // side turned to the sun is brighter
        vec3 cc = cloudCol * lit * mix(vec3(.78, .84, .95), vec3(1.), lit); cc = mix(cc, sunCol * 1.5, pow(sd, 5.) * .55 * (1. - night)); cc += sunCol * pow(sd, 10.) * smoothstep(.75, .5, n) * 1.4 * (1. - night);
        float ci = smoothstep(.5, .9, fbm(vec2(uv.x * 1.2 + uv.y * .7, uv.y * 5.5) + 4.)) * .3 * smoothstep(.08, .4, y); col = mix(col, cloudCol * 1.02, ci * (1. - night * .8));
        vec2 sg = v.xz / (y + .3) * 260.; float sr = h21(floor(sg)), st = step(.9955, sr) * smoothstep(.5, .1, length(fract(sg) - .5)) * night * (1. - m) * (.6 + .4 * sin(time * 2. + sr * 900.));
        col += vec3(.8, .9, 1.2) * st * 1.5 * smoothstep(.03, .3, y) + disk * (1. - m * .85); col = mix(col, cc, m * .9);
      } else col += disk * .3;
      gl_FragColor = vec4(col, 1.0); }`
});
const sky = new THREE.Mesh(skyGeo, skyMat); sky.renderOrder = -1; scene.add(sky);
// sky-lit reflections: windows, car paint and glass mirror the current sky
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), skyMat));
const envGround = new THREE.Mesh(new THREE.CircleGeometry(390, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#6b6458' })); envGround.position.y = -20; envScene.add(envGround);
const envCity = new THREE.MeshBasicMaterial({ color: '#8a8578' }), envLit = new THREE.MeshBasicMaterial({ color: '#000' });
for (let i = 0; i < 34; i++) { const a = i / 34 * TAU2, hh = 22 + (i * 37 % 11) * 7, b = new THREE.Mesh(new THREE.BoxGeometry(46, hh, 12), envCity); b.position.set(Math.cos(a) * 250, hh / 2 - 20, Math.sin(a) * 250); b.rotation.y = -a + Math.PI / 2; envScene.add(b); for (let k = 0; k < 5; k++) { const w = new THREE.Mesh(new THREE.BoxGeometry(5, 5, 1), envLit); w.position.set(Math.cos(a + (k - 2) * .028) * 242, (k * 53 + i * 31) % Math.max(12, hh - 10) - 12, Math.sin(a + (k - 2) * .028) * 242); w.rotation.y = -a + Math.PI / 2; envScene.add(w); } }
let envRT = null, envT = 0;
function updEnv(force) { if (!force) return; envCity.color.copy(skyMat.uniforms.hor.value).multiplyScalar(.5 - .3 * LK.night.value); envLit.color.setRGB(3.4, 2, .9).multiplyScalar(LK.night.value); envGround.material.color.set('#5b564e').multiplyScalar(1 - .85 * LK.night.value); const rt = pmrem.fromScene(envScene, 0, 1, 1000); if (envRT) envRT.dispose(); envRT = rt; scene.environment = rt.texture; }
updEnv(true);

let hills = null, hillMat = null;
function buildHills() {
  const cx0 = 0, cy0 = 0, R0 = 2600, N = 160, pos = [], col = [];
  const noise = a => Math.sin(a * 3) * .5 + Math.sin(a * 7 + 1.3) * .3 + Math.sin(a * 17 + .4) * .2;
  for (let i = 0; i < N; i++) {
    const a0 = i / N * TAU2, a1 = (i + 1) / N * TAU2;
    // Tbilisi sits in a valley: hills higher to the north-west (Mtatsminda) and south
    const h = a => 260 + 220 * noise(a) + 160 * Math.max(0, Math.cos(a + 2.3));
    const p = (a, r, y) => [cx0 + Math.cos(a) * r, y, cy0 + Math.sin(a) * r];
    const q = [p(a0, R0, -5), p(a1, R0, -5), p(a1, R0 + 700, h(a1)), p(a0, R0 + 700, h(a0)), p(a0, R0 + 1800, h(a0) * .6), p(a1, R0 + 1800, h(a1) * .6)];
    const tri = (A, Bv, C, k) => { for (const v of [A, Bv, C]) { pos.push(...v); col.push(k, k, k); } };
    tri(q[0], q[2], q[1], .85); tri(q[0], q[3], q[2], .85); tri(q[3], q[4], q[5], 1); tri(q[3], q[5], q[2], 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  hillMat = new THREE.MeshBasicMaterial({ color: '#9fb0a6', vertexColors: true, fog: false, side: THREE.DoubleSide });
  hills = new THREE.Mesh(g, hillMat); hills.renderOrder = 0; scene.add(hills);
  // Mtatsminda TV tower on the highest ridge, red lights blink at night
  const a = -2.3, r = R0 + 700, hh = 260 + 220 * noise(a) + 160, tw = new THREE.Group();
  const red = new THREE.MeshBasicMaterial({ color: '#c8352f', fog: false }), wht = new THREE.MeshBasicMaterial({ color: '#d9d6cf', fog: false });
  for (let i = 0; i < 8; i++) { const r0 = 14 - i * 1.6, r1 = 14 - (i + 1) * 1.6, m = new THREE.Mesh(new THREE.CylinderGeometry(Math.max(1, r1), Math.max(1, r0), 34, 4, 1, true), i % 2 ? wht : red); m.position.y = 17 + i * 34; tw.add(m); }
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(.8, 1.4, 60, 6), red); mast.position.y = 300; tw.add(mast);
  FP.towerLamp = new THREE.MeshBasicMaterial({ color: '#ff2a1a', fog: false });
  for (const y of [120, 220, 330]) { const l = new THREE.Mesh(new THREE.SphereGeometry(3.2, 8, 6), FP.towerLamp); l.position.y = y; tw.add(l); }
  const towerAt=P(41.69525,44.78505);tw.position.set(towerAt[0],H(towerAt[0],towerAt[1]),towerAt[1]);tw.scale.setScalar(.8);scene.add(tw);hills.visible=false;
}

/* ---------- textures ---------- */
function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// 8×8 window cells; one cell = 3.2 m wide × 3 m tall
const WCELL = 8;
const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const litMap = Array.from({ length: WCELL * WCELL }, () => rnd() < .38);
// each cell: one window with a white frame, some with a balcony slab or an air conditioner; plaster with streaks of grime
const cellKind = Array.from({ length: WCELL * WCELL }, () => { const k = rnd(); return k < .22 ? 'bal' : k < .34 ? 'ac' : k < .42 ? 'shut' : 'win'; });
const TX = LITE ? 512 : 1024;
function facade(g, w, h, mode) { // mode: 'alb' colour, 'rgh' roughness (white = rough), 'emi' lit windows
  const cw = w / WCELL, ch = h / WCELL;
  if (mode === 'alb') {
    g.fillStyle = '#f1ece3'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < w * h / 90; i++) { const v = rnd(); g.fillStyle = v < .5 ? `rgba(70,60,45,${rnd() * .06})` : `rgba(255,255,250,${rnd() * .07})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3); }
    for (let i = 0; i < WCELL * 3; i++) { const x = rnd() * w, gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(60,50,40,0)'); gr.addColorStop(rnd(), 'rgba(60,50,40,.10)'); gr.addColorStop(1, 'rgba(60,50,40,0)'); g.fillStyle = gr; g.fillRect(x, 0, 2 + rnd() * cw * .3, h); }
  } else { g.fillStyle = mode === 'rgh' ? '#f0f0f0' : mode === 'hgt' ? '#8c8c8c' : '#000'; g.fillRect(0, 0, w, h); if (mode === 'hgt') for (let i = 0; i < w * h / 60; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '0,0,0' : '255,255,255'},.05)`; g.fillRect(rnd() * w, rnd() * h, 2, 2); } }
  for (let i = 0; i < WCELL; i++) for (let j = 0; j < WCELL; j++) {
    const x = i * cw, y = j * ch, kd = cellKind[i * WCELL + j], lit = litMap[i * WCELL + j];
    const wx = x + cw * .22, wy = y + ch * .16, ww = cw * .56, wh = ch * .6;
    if (mode === 'alb') {
      g.fillStyle = 'rgba(0,0,0,.07)'; g.fillRect(x, y + ch - ch * .05, cw, ch * .05); // floor slab line
      g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(wx - 3, wy - 3, ww + 6, wh + 6); // recess shadow
      g.fillStyle = '#fbfbf8'; g.fillRect(wx - 2, wy - 2, ww + 4, wh + 4); // frame
      const gl = g.createLinearGradient(0, wy, 0, wy + wh); gl.addColorStop(0, '#5d7286'); gl.addColorStop(.45, '#2c3a48'); gl.addColorStop(1, '#3a4856'); g.fillStyle = gl; g.fillRect(wx, wy, ww, wh);
      if (rnd() < .5) { g.fillStyle = ['#e9dfc8', '#d8c8b0', '#f2eee6', '#c9b79a'][j % 4]; g.globalAlpha = .75; g.fillRect(wx, wy, ww * (.25 + rnd() * .3), wh); g.globalAlpha = 1; } // curtain
      g.fillStyle = '#f4f4f0'; g.fillRect(wx + ww * .48, wy, ww * .04, wh); g.fillRect(wx, wy + wh * .3, ww, wh * .03); // mullions
      if (kd === 'shut') { g.fillStyle = '#8a7a62'; for (let k = 0; k < 9; k++) g.fillRect(wx, wy + k * wh / 9, ww, wh / 9 - 2); }
      if (kd === 'bal') { g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(x + cw * .1, wy + wh, cw * .8, ch * .06); g.fillStyle = '#d9d3c7'; g.fillRect(x + cw * .1, wy + wh * .62, cw * .8, wh * .4); g.fillStyle = 'rgba(0,0,0,.18)'; for (let k = 0; k < 7; k++) g.fillRect(x + cw * .12 + k * cw * .11, wy + wh * .62, 2, wh * .4); }
      if (kd === 'ac') { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + cw * .66 + 2, y + ch * .78 + 3, cw * .26, ch * .17); g.fillStyle = '#eceae6'; g.fillRect(x + cw * .66, y + ch * .78, cw * .26, ch * .17); g.fillStyle = '#9a9a96'; g.beginPath(); g.arc(x + cw * .79, y + ch * .865, ch * .06, 0, 7); g.fill(); }
      g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(wx - 4, wy + wh + 2, ww + 8, ch * .03); // sill
    } else if (mode === 'hgt') { // relief: slab lines, frames, recessed glass, balconies, air conditioners
      const R = (c, X, Y, W, H) => { g.fillStyle = c; g.fillRect(X, Y, W, H); };
      R('#a8a8a8', x, y + ch * .95, cw, ch * .05); R('#c4c4c4', wx - 4, wy - 4, ww + 8, wh + 8); R('#3c3c3c', wx, wy, ww, wh); R('#6e6e6e', wx + ww * .48, wy, ww * .04, wh); R('#6e6e6e', wx, wy + wh * .3, ww, wh * .03); R('#e0e0e0', wx - 5, wy + wh + 1, ww + 10, ch * .035);
      if (kd === 'shut') for (let k = 0; k < 9; k++) R(k % 2 ? '#7c7c7c' : '#989898', wx, wy + k * wh / 9, ww, wh / 9);
      if (kd === 'bal') { R('#f4f4f4', x + cw * .1, wy + wh * .62, cw * .8, wh * .4); for (let k = 0; k < 7; k++) R('#a0a0a0', x + cw * .12 + k * cw * .11, wy + wh * .62, 3, wh * .4); }
      if (kd === 'ac') R('#f0f0f0', x + cw * .66, y + ch * .78, cw * .26, ch * .17);
    } else if (mode === 'rgh') { // glass is glossy
      g.fillStyle = kd === 'shut' ? '#c8c8c8' : '#101010'; g.fillRect(wx, wy, ww, wh);
      g.fillStyle = '#f0f0f0'; g.fillRect(wx + ww * .48, wy, ww * .04, wh);
    } else if (lit && kd !== 'shut') { g.fillStyle = ['#ffd48a', '#ffe7b0', '#cfe3ff', '#ffc070'][(i + j) % 4]; g.fillRect(wx, wy, ww, wh); }
  }
}
const winTex = canvasTex(TX, TX, (g, w, h) => facade(g, w, h, 'alb'));
const rghTex = canvasTex(TX / 2, TX / 2, (g, w, h) => facade(g, w, h, 'rgh')); rghTex.colorSpace = THREE.NoColorSpace;
const hgtTex = canvasTex(TX, TX, (g, w, h) => facade(g, w, h, 'hgt')); const nrmTex = normalFrom(hgtTex.image, LITE ? 1.6 : 2.4); hgtTex.dispose();
const groundTex = canvasTex(256, 256, (g, w, h) => { // worn pavement tiles
  g.fillStyle = '#a39b8c'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = `rgba(${rnd() < .5 ? '0,0,0' : '255,250,240'},${rnd() * .06})`; g.fillRect(i * 64, j * 64, 64, 64); }
  g.fillStyle = 'rgba(40,35,30,.22)'; for (let i = 0; i <= 4; i++) { g.fillRect(i * 64 - 1, 0, 2, h); g.fillRect(0, i * 64 - 1, w, 2); }
  for (let i = 0; i < 3000; i++) { const k = rnd(); g.fillStyle = k < .5 ? `rgba(60,50,40,${rnd() * .1})` : `rgba(255,250,235,${rnd() * .07})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3); }
});
groundTex.repeat.set(2500, 2500);

/* ---------- materials ---------- */
const M = {
  wall: wallLook(new THREE.MeshStandardMaterial({ map: winTex, vertexColors: true, roughnessMap: rghTex, normalMap: nrmTex, roughness: 1, metalness: 0, envMapIntensity: 1.25 }), WCELL),
  plain: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92 }),
  ground: new THREE.MeshLambertMaterial({ map: groundTex }),
  trunk: bark(),
  crown: foliage(LITE),
  glass: new THREE.MeshStandardMaterial({ color: '#1d2a36', roughness: .08 }),
  tyre: new THREE.MeshLambertMaterial({ color: '#16181b' }),
  head: new THREE.MeshBasicMaterial({ color: '#fff7d6' }),
  tail: new THREE.MeshBasicMaterial({ color: '#c01818' }),
  lamp: new THREE.MeshBasicMaterial({ color: '#ffe2a0' }),
  pole: new THREE.MeshLambertMaterial({ color: '#40454c' }),
  dash: new THREE.MeshLambertMaterial({ color: '#202327' }),
};
const ground = new THREE.Mesh(new THREE.PlaneGeometry(20000, 20000), M.ground); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

/* ---------- static world: roads, areas, trees, lamps ---------- */
function faceUp(pos, idx) { // make every triangle counter-clockwise seen from above
  const P = (i, k) => pos[i * 3 + k];
  if (idx) { for (let t = 0; t < idx.length; t += 3) { const a = idx[t], b = idx[t + 1], c = idx[t + 2]; const cy = (P(b, 2) - P(a, 2)) * (P(c, 0) - P(a, 0)) - (P(b, 0) - P(a, 0)) * (P(c, 2) - P(a, 2)); if (cy < 0) { idx[t + 1] = c; idx[t + 2] = b; } } return; }
  for (let t = 0; t < pos.length / 3; t += 3) { const a = t, b = t + 1, c = t + 2; const cy = (P(b, 2) - P(a, 2)) * (P(c, 0) - P(a, 0)) - (P(b, 0) - P(a, 0)) * (P(c, 2) - P(a, 2)); if (cy < 0) for (let k = 0; k < 3; k++) { const x = pos[b * 3 + k]; pos[b * 3 + k] = pos[c * 3 + k]; pos[c * 3 + k] = x; } }
}
function clearOfRoads(x, y) {
  if(Avenue.near(x,y,(10.55+Avenue.width(x))*Math.hypot(1,Math.tan(Avenue.pos(x).a))))return false; // trees may stand on sidewalks/footpaths but not on a carriageway
  const gx = Math.floor(x / GC), gy = Math.floor(y / GC);
  for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) { const a = GRID_R.get(gk(gx + ox, gy + oy)); if (a) for (const v of a) { const r = W_.roads[(v / 4096) | 0]; if (r.c === 6) continue; const i = (v % 4096) * 2, p = r.p; const ax = p[i], ay = p[i + 1], bx = p[i + 2], by = p[i + 3]; const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1; const t = clamp(((x - ax) * dx + (y - ay) * dy) / L2, 0, 1); if (Math.hypot(ax + dx * t - x, ay + dy * t - y) < r.w / 2 + 1) return false; } }
  return true;
}
function buildTrees() {
  const spots = [];
  for (const a of W_.areas) {
    if (a.k !== 'p') continue; const ar = (a.x1 - a.x0) * (a.y1 - a.y0); let want = Math.min(140, ar / 320 | 0); if (spots.length > (LITE ? 4000 : 8000)) break;
    for (let t = 0; t < want * 3 && want > 0; t++) { const x = a.x0 + rnd() * (a.x1 - a.x0), y = a.y0 + rnd() * (a.y1 - a.y0); if (inPoly(a.p, x, y) && !collide(x, y, 1.5, true)) { spots.push([x, y, 1]); want--; } }
  }
  const lamps = []; let street = 0;
  for (const r of W_.roads) {
    if (r.br || r.c < 1 || r.c > 5) continue; const p = r.p; let acc = 0, accL = 0;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const dx = p[i + 2] - p[i], dy = p[i + 3] - p[i + 1], L = Math.hypot(dx, dy); if (L < 1) continue; const nx = -dy / L, ny = dx / L;
      for (let s = (14 - acc); s < L; s += 14) {
        const x = p[i] + dx * s / L, y = p[i + 1] + dy * s / L, side = (spots.length & 1) ? 1 : -1, off = r.w / 2 + 2.2;
        const tx = x + nx * off * side, ty = y + ny * off * side;
        if (!collide(tx, ty, 1.6, false) && clearOfRoads(tx, ty)) { spots.push([tx, ty, 0]); street++; }
      }
      acc = (acc + L) % 14;
      if (r.c <= 3 && lamps.length < 5000) for (let s = (32 - accL); s < L; s += 32) { const x = p[i] + dx * s / L, y = p[i + 1] + dy * s / L, off = r.w / 2 + .8; lamps.push([x + nx * off, y + ny * off, Math.atan2(-ny, -nx)]); }
      accL = (accL + L) % 32;
    }
  }
  for(let i=lamps.length-1;i>=0;i--){ // avenue lamps stand behind the kerb, never on the carriageway or the bicycle path
    const [x,y]=lamps[i];if(!Avenue.near(x,y,14))continue;const d=y-Avenue.center(x),side=Math.sign(d),o=10.55+Avenue.width(x);
    if(Math.abs(d)<7||Math.abs(Math.abs(Avenue.bikeOffset(x,side))-o)<1.3||Walkers.zebras.some(z=>z.avenue&&Math.abs(z.x-x)<2.6)){lamps.splice(i,1);continue}
    const q=Avenue.pos(x,side*o);lamps[i]=[q.x,q.y,q.a-side*Math.PI/2];
  }
  // real rows, squares and Vake Park from OpenStreetMap
  {const t=Vake.extra.trees||[];for(let i=0;i<t.length;i+=2)spots.push([t[i],t[i+1],Avenue.near(t[i],t[i+1],17)?2:3]);}
  const row=spots.filter(q=>q[2]===2);
  for(let x=Avenue.min;x<Avenue.max;x+=11){
    if(x> -1065&&x< -805)continue;
    for(const side of [-1,1]){
      const p=Avenue.pos(x+(side===1?10:0),side*(11.3+Avenue.width(x)));if(row.some(q=>hyp(q[0]-p.x,q[1]-p.y)<8)||Math.abs(Math.abs(Avenue.bikeOffset(p.x,side))-11.3-Avenue.width(p.x))<1.6||Walkers.zebras.some(z=>z.avenue&&Math.abs(z.x-p.x)<4))continue;
      if(Vake.around(p.x,p.y,8).some(q=>q.front&&q.k!=='home'))continue;
      if(!collide(p.x,p.y,1,false)&&clearOfRoads(p.x,p.y))spots.push([p.x,p.y,2]);
    }
  }
  // Keep trees in all districts, but submit only nearby blocks to the GPU.
  const tiles=new Map();
  for(const spot of spots){
    if(!clearOfRoads(spot[0],spot[1]))continue;
    if(spot[2]!==2&&Avenue.near(spot[0],spot[1],20))continue;
    if(spot[1]<0&&Vake.around(spot[0],spot[1],19).some(q=>
      q.k==='metro'||(q.k==='bus'||q.front&&q.k!=='home')&&hyp(q.ex-spot[0],q.ey-spot[1])<8))continue;
    if(spot[0]>-5320&&spot[0]<-5220&&spot[1]>-2814&&spot[1]<-2786)continue;
    if(Lisi.house&&hyp(spot[0]-Lisi.origin[0]+21,spot[1]-Lisi.origin[1]-4)<76)continue;
    const key=Math.floor(spot[0]/160)+','+Math.floor(spot[1]/160);
    if(!tiles.has(key))tiles.set(key,[]);
    tiles.get(key).push(spot);
  }
  const trunkGeo=new THREE.CylinderGeometry(.11,.2,2.9,10),leafGeo=leafBall(LITE ? 46 : 84, [[0, 0, 0, .95], [.6, -.18, .22, .66], [-.55, -.12, -.28, .68], [.12, .42, -.48, .56], [-.18, .5, .42, .52], [.3, .1, .62, .5]]);
  const dummy=new THREE.Object3D(),groves=[];
  for(const spots of tiles.values()){
  const n = spots.length;
  const trunk = new THREE.InstancedMesh(trunkGeo,M.trunk,n);
  const crown = new THREE.InstancedMesh(leafGeo,M.crown,n);
  const greens = ['#6f9c45', '#83a94c', '#5f8f42', '#94b357', '#567f3c', '#a8b04e'].map(c => new THREE.Color(c));
  for (let i = 0; i < n; i++) {
    const [x, y] = spots[i], s = spots[i][2]===2?1.72+hash(i)*.32:spots[i][2]===3?1.15+hash(i*7)*.75:.8 + hash(i * 13) * .7;
    const tall = spots[i][2]===2 ? 1.5 : 1.3; dummy.position.set(x, H(x,y)+1.3 * s * tall, y); dummy.rotation.set(0, 0, 0); dummy.scale.set(s, s * tall, s); dummy.updateMatrix(); trunk.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, H(x,y)+(tall > 1.4 ? 4.75 : 4.15) * s, y); dummy.scale.set(2.2 * s, 2.5 * s, 2.2 * s); dummy.rotation.y = hash(i) * 6; dummy.updateMatrix(); crown.setMatrixAt(i, dummy.matrix);
    crown.setColorAt(i, greens[i % greens.length]);
  }
  trunk.castShadow = crown.castShadow = true; crown.receiveShadow = true;
  scene.add(trunk); scene.add(crown);
  groves.push({trunk,crown,x:spots[0][0],z:spots[0][1]});
  }
  let lastX=Infinity,lastZ=Infinity;
  FP.updateTrees=(x,z)=>{
    if((lastX-x)**2+(lastZ-z)**2<20**2)return;
    lastX=x;lastZ=z;
    updateLights(x,z);
    for(const g of groves){
      const d=(g.x-x)**2+(g.z-z)**2;
      g.trunk.visible=g.crown.visible=d<(LITE?260:600)**2;
      g.trunk.castShadow=g.crown.castShadow=d<(LITE?120:210)**2;
    }
  };
  FP.streets=streetDetails(THREE,scene,FlightWorld,lamps,LITE);
  const ln = lamps.length;
  const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(.07, .09, 7, 5), M.pole, ln);
  const bulb = new THREE.InstancedMesh(new THREE.BoxGeometry(.9, .18, .35), M.lamp, ln);
  function updateLights(px,pz){
    let i=0;const near=FP.nearLamps=[];
    for(const [x,y,a] of lamps){
      if((x-px)**2+(y-pz)**2>(LITE?230:440)**2)continue;
    dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.position.set(x, H(x,y)+3.5, y); dummy.updateMatrix(); pole.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x + Math.cos(a) * .5, H(x,y)+6.95, y + Math.sin(a) * .5); dummy.rotation.y = -a; dummy.updateMatrix(); bulb.setMatrixAt(i, dummy.matrix);
      if((x-px)**2+(y-pz)**2<(LITE?130:260)**2){const lx=x+Math.cos(a)*2.4,lz=y+Math.sin(a)*2.4;near.push([x+Math.cos(a)*.5,H(x,y)+6.85,y+Math.sin(a)*.5,lx,H(lx,lz),lz,(H(lx+3,lz)-H(lx-3,lz))/6,(H(lx,lz+3)-H(lx,lz-3))/6]);}

      i++;
    }
    for(const mesh of [pole,bulb]){
      mesh.count=i;mesh.visible=i>0;mesh.instanceMatrix.needsUpdate=true;mesh.boundingSphere=null;
    }
  }
  scene.add(pole); scene.add(bulb); FP.stats = { trees: spots.length, park: spots.filter(q => q[2]).length, lamps: ln };
}

/* ---------- buildings in chunks ---------- */
const BCH = 220; const chunks = new Map(); let bucket = null;
const WALLC = { 1: ['#efe6d2', '#e8dcc4'], 2: ['#e8dcc8', '#caac8e', '#b7c2c3', '#e6dfd2', '#cd9e78', '#b69c8b', '#e9e1d3', '#a29d98'], 3: ['#ecdcc0', '#e4cfae', '#d9c2a0', '#efe3cd', '#d7b99a'], 4: ['#a9b6c0', '#b8c2c9', '#9eaab3', '#c7cdd1'], 5: ['#9c9a94', '#8f8d87'], 6: ['#a9a59d'] };
function outN(p, ax, az, bx, bz, L) {
  let nx = (bz - az) / L, nz = -(bx - ax) / L; const mx = (ax + bx) / 2, mz = (az + bz) / 2;
  if (inPoly(p, mx + nx * .15, mz + nz * .15)) { nx = -nx; nz = -nz; } return [nx, nz];
}
function wind(q, nx, nz) { // choose triangle order so the face looks outward
  const ux = q[1][0] - q[0][0], uz = q[1][2] - q[0][2], vy = q[2][1] - q[0][1];
  // cross((q1-q0),(q2-q0)) = (-uz*vy, 0, ux*vy); compare with the outward normal
  return (-uz * vy * nx + ux * vy * nz) > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
}
const AXIS = [-2100, -138]; // Axis Towers: one black, one white
function buildChunk(key) {
  const list = bucket.get(key); if (!list) { chunks.set(key, { g: null }); return; }
  const wp = [], wn = [], wu = [], wc = [], rp = [], rn = [], rc = [], pp = [], pn = [], pc = [];
  const col = new THREE.Color(), rcol = new THREE.Color();
  for (const id of list) {
    const b = W_.blds[id], p = b.p, n = b.n, h = b.h, t = b.t,elevation=FlightWorld.ground(b.cx,b.cy);
    // The OSM canopy duplicates the curved Peace Bridge roof.
    if(t===6 && b.x0>2120 && b.x1<2290 && b.y0>1970 && b.y1<2015 && b.x1-b.x0>80)continue;
    const pal = WALLC[t] || WALLC[2]; col.set(pal[Math.floor(hash(id * 5 + 1) * pal.length)]);
    const axis = b.p[0] === AXIS[0] && b.p[1] === AXIS[1];
    rcol.set(b.roof);
    const windows = t !== 5 && t !== 6 && h >= 2.8;
    const tgtP = windows ? wp : pp, tgtN = windows ? wn : pn, tgtC = windows ? wc : pc;
    const floorH = t === 4 ? 3.6 : 3.0, cellW = 3.2;
    let along = hash(id) * 8;
    const base = t === 6 ? h - .4 : 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, ax = p[i * 2], az = p[i * 2 + 1], bx = p[j * 2], bz = p[j * 2 + 1];
      const L = Math.hypot(bx - ax, bz - az); if (L < .05) continue;
      const [nx, nz] = outN(p, ax, az, bx, bz, L); if (axis) col.set((ax + bx) / 2 < -2068 ? '#3b3f45' : '#f4f3ee');
      const u0 = along / cellW / WCELL, u1 = (along + L) / cellW / WCELL;
      // two bands: the lowest 3.5 m darkens towards the pavement (contact shade), the rest is lit evenly
      const cut = base === 0 && h > 4.5 ? 3.5 : base, bands = cut > base ? [[base, cut, .52, 1], [cut, h, 1, 1.04]] : [[base, h, .8, 1.04]];
      for (const [y0, y1, k0, k1] of bands) {
        const bottom=y0===0?Math.min(0,FlightWorld.ground(ax,az)-elevation-.5,FlightWorld.ground(bx,bz)-elevation-.5):y0;
        const quad = [[ax, bottom, az], [bx, bottom, bz], [bx, y1, bz], [ax, y1, az]], tri = wind(quad, nx, nz), sh = [k0, k0, k1, k1];
        const uvq = [[u0, y0 / floorH / WCELL], [u1, y0 / floorH / WCELL], [u1, y1 / floorH / WCELL], [u0, y1 / floorH / WCELL]];
        for (const k of tri) {
          tgtP.push(quad[k][0],quad[k][1]+elevation,quad[k][2]); tgtN.push(nx, 0, nz); tgtC.push(col.r * sh[k], col.g * sh[k], col.b * sh[k]);
          if (windows) wu.push(...uvq[k]);
        }
      }
      along += L;
    }
    // roof
    const pts = []; for (let i = 0; i < n; i++) pts.push(new THREE.Vector2(p[i * 2], p[i * 2 + 1]));
    let tris; try { tris = THREE.ShapeUtils.triangulateShape(pts, []); } catch (e) { tris = []; }
    const r0 = rp.length; for (const tr of tris) for (const k of tr) { rp.push(pts[k].x, h+elevation, pts[k].y); rn.push(0, 1, 0); rc.push(rcol.r, rcol.g, rcol.b); }
    if (rp.length > r0) { const sub = rp.slice(r0); faceUp(sub, null); for (let i = 0; i < sub.length; i++) rp[r0 + i] = sub[i]; }
    // parapet / pitched hint for houses: small darker cap line
    if (t === 2 || t === 4) for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, ax = p[i * 2], az = p[i * 2 + 1], bx = p[j * 2], bz = p[j * 2 + 1], L = Math.hypot(bx - ax, bz - az); if (L < .05) continue;
      const [nx, nz] = outN(p, ax, az, bx, bz, L);
      const quad = [[ax, h, az], [bx, h, bz], [bx, h + .7, bz], [ax, h + .7, az]], tri = wind(quad, nx, nz);
      for (const k of tri) { pp.push(quad[k][0],quad[k][1]+elevation,quad[k][2]); pn.push(nx, 0, nz); pc.push(col.r * .82, col.g * .82, col.b * .82); }
    }
  }
  const grp = new THREE.Group();
  const mk = (P, N, C, U, mat) => {
    if (!P.length) return; const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    if (U) g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; grp.add(m);
  };
  mk(wp, wn, wc, wu, M.wall); mk(rp, rn, rc, null, M.plain); mk(pp, pn, pc, null, M.plain);
  scene.add(grp); chunks.set(key, { g: grp });
}
function dropChunk(key) { const c = chunks.get(key); if(c?.decor){scene.remove(c.decor);c.decor.dispose();} if (c && c.g) { scene.remove(c.g); c.g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } chunks.delete(key); }
function updChunks(px, pz) {
  const R = LITE ? 445 : 1000, kx = Math.floor(px / BCH), kz = Math.floor(pz / BCH), r = Math.ceil(R / BCH);
  const want = [];
  for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { const cx0 = (kx + i + .5) * BCH, cz0 = (kz + j + .5) * BCH, d = Math.hypot(cx0 - px, cz0 - pz); if (d < R) want.push([d, (kx + i) + ',' + (kz + j)]); }
  want.sort((a, b) => a[0] - b[0]);
  let built = 0; const budget = LITE ? (FP.warm?4:1) : (FP.warm ? 99 : 3);
  for (const [, k] of want) { if (!chunks.has(k)) { buildChunk(k); if (++built >= budget) break; } }
  let budgetDetail=LITE?1:2;
  for(const [d,k] of want){
    const c=chunks.get(k);if(!c?.g)continue;
    const near=d<(LITE?200:340);
    if(near&&c.decor===undefined&&budgetDetail>0){
      c.decor=FP.streets.decorate(bucket.get(k),outN);budgetDetail--;
    }
    if(c.decor){
      c.decor.visible=near;c.decor.castShadow=!LITE&&d<230;
      if(d>490){scene.remove(c.decor);c.decor.dispose();delete c.decor;}
    }
  }
  for (const k of [...chunks.keys()]) { const [a, b] = k.split(',').map(Number); if (Math.hypot((a + .5) * BCH - px, (b + .5) * BCH - pz) > R + (LITE?135:400)) dropChunk(k); }
}

/* ---------- dynamic: cars, people, markers, route ---------- */
const armGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, -.45, 0), legGeo = armGeo;
const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(.5, .5, 1, 10), sph = new THREE.SphereGeometry(.5, 10, 8);
const matCache = new Map(); const lam = c => { let m = matCache.get(c); if (!m) matCache.set(c, m = new THREE.MeshLambertMaterial({ color: c })); return m; };
function part(geo, mat, sx, sy, sz, x, y, z, parent) { const m = new THREE.Mesh(geo, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; }
/* ---------- realistic cars: extruded side profiles, glossy paint, glass, rims ---------- */
const paintCache = new Map();
const paint = c => { let m = paintCache.get(c); if (!m) paintCache.set(c, m = LITE ? new THREE.MeshStandardMaterial({ color: c, metalness: .35, roughness: .26, envMapIntensity: 1.3 }) : new THREE.MeshPhysicalMaterial({ color: c, metalness: .3, roughness: .42, clearcoat: 1, clearcoatRoughness: .06, envMapIntensity: 1.25 })); return m; };
const CM = {
  glass: new THREE.MeshPhysicalMaterial({ color: '#0b1118', metalness: 0, roughness: .05, ior: 2.1, envMapIntensity: 1.4 }),
  tyre: new THREE.MeshStandardMaterial({ color: '#141518', roughness: .9 }),
  rim: new THREE.MeshStandardMaterial({ color: '#c9ced4', metalness: 1, roughness: .25 }),
  trim: new THREE.MeshStandardMaterial({ color: '#16181b', roughness: .6 }),
  chrome: new THREE.MeshStandardMaterial({ color: '#e5e8ec', metalness: 1, roughness: .15 }),
  head: new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff4d6', emissiveIntensity: .4, roughness: .1 }),
  tail: new THREE.MeshStandardMaterial({ color: '#8a0d12', emissive: '#ff1a1a', emissiveIntensity: .3, roughness: .2 }),
  plate: new THREE.MeshStandardMaterial({ color: '#f4f4f0', roughness: .5 }),
  skinD: new THREE.MeshStandardMaterial({ color: '#c99772', roughness: .8 }),
};
const geoCache = new Map();
function extr(pts, depth, bevel = .07) {
  const sh = new THREE.Shape(); pts.forEach((p, i) => i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1]));
  const g = new THREE.ExtrudeGeometry(sh, { depth: depth - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * .8, bevelSegments: 3, curveSegments: 10 });
  g.translate(0, 0, -(depth - bevel * 2) / 2); g.computeVertexNormals(); return g;
}
function bodyShape(L, wr, top, front, rearH) { // lower body with wheel arches
  const sh = new THREE.Shape(), y0 = .3, ar = wr + .07, wx = L * .33;
  sh.moveTo(-L / 2, y0 + .08); sh.lineTo(-wx - ar, y0);
  sh.absarc(-wx, y0, ar, Math.PI, 0, true); sh.lineTo(wx - ar, y0);
  sh.absarc(wx, y0, ar, Math.PI, 0, true); sh.lineTo(L / 2 - .05, y0 + .05);
  for (const p of front) sh.lineTo(p[0], p[1]);
  sh.lineTo(-L / 2 + .12, top); sh.lineTo(-L / 2, rearH); sh.closePath();
  return sh;
}
function carGeo(kind, L, Wd) {
  const key = kind + L + Wd; let g = geoCache.get(key); if (g) return g;
  const ext = (sh, depth, bevel) => { const e = new THREE.ExtrudeGeometry(sh, { depth: depth - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * .8, bevelSegments: 3, curveSegments: 12 }); e.translate(0, 0, -(depth - bevel * 2) / 2); e.computeVertexNormals(); return e; };
  g = {};
  if (kind === 'van') { // Tbilisi marshrutka (Ford Transit shape)
    g.body = ext(bodyShape(L, .36, 2.2, [[L / 2, .85], [L / 2 - .25, 1.15], [L / 2 - .95, 1.3]], 2.25), Wd, .09);
    g.glass = extr([[L / 2 - .9, 1.3], [L / 2 - 1.45, 2.05], [-L / 2 + .3, 2.05], [-L / 2 + .3, 1.42]], Wd + .02, .03);
    g.wy = .36; g.roof = null;
  } else if (kind === 'bus') {
    g.body = ext(bodyShape(L, .48, 2.9, [[L / 2, 1.0], [L / 2, 2.9]], 2.9), Wd, .12);
    g.glass = extr([[L / 2 + .02, 1.25], [L / 2 + .02, 2.6], [-L / 2 + .2, 2.6], [-L / 2 + .2, 1.45]], Wd + .03, .03);
    g.wy = .48;
  } else {
    const hatch = kind === 'prius';
    g.body = ext(bodyShape(L, .33, .98, [[L / 2, .58], [L / 2 - .12, .78], [L * .2, .93]], hatch ? .8 : .86), Wd, .1);
    g.glass = hatch ? extr([[L * .21, .93], [-L * .02, 1.43], [-L * .2, 1.45], [-L / 2 + .2, .98]], Wd * .86, .06)
      : extr([[L * .2, .93], [-L * .02, 1.4], [-L * .24, 1.41], [-L * .36, .97]], Wd * .86, .06);
    g.roof = hatch ? extr([[-L * .0, 1.47], [-L * .2, 1.49], [-L * .19, 1.53], [-L * .01, 1.51]], Wd * .84, .03)
      : extr([[-L * .01, 1.44], [-L * .24, 1.45], [-L * .23, 1.5], [-L * .02, 1.49]], Wd * .84, .03);
    g.wy = .33;
  }
  geoCache.set(key, g); return g;
}
const tyreGeo = new THREE.CylinderGeometry(1, 1, 1, 20).rotateX(Math.PI / 2), rimGeo = new THREE.CylinderGeometry(1, 1, 1, 14).rotateX(Math.PI / 2);
function agencyTexture() {
  const c=document.createElement('canvas');c.width=1320;c.height=464;
  const g=c.getContext('2d');
  g.scale(2,2);g.translate(-44,-47);
  const ink='#082d65';
  const path=(s,col=ink)=>{g.fillStyle=col;g.fill(new Path2D(s),'evenodd')};
  path('M93 81H127.5V117H159.5V81H194V182H159.5V145H127.5V182H93Z');
  const oval=(x,y,rx,ry,ix,iy)=>{
    g.fillStyle=ink;g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);
    g.moveTo(x+ix,y);g.ellipse(x,y,ix,iy,0,0,Math.PI*2);g.fill('evenodd');
  };
  oval(264.5,131.4,57.6,53,22.6,25.5);
  path('M335 182V81H363L396 135L428 81H456L457 182H426L425.8 136L404 173H389L367 137V182Z');
  path('M474 81H556V106.5H508V118.5H550V143H508V156.5H558V182H474Z');
  path('M654 87.5L643.5 112C634 106.5 624 104 614 104C605 104 600 106 600 110.5C600 119.5 629 117.2 645.3 127.3C654.2 132.4 658 140.5 658 150C658 171.2 639.6 184.5 610.6 184.5C593.2 184.5 575.2 180.2 564.8 174L575.8 149.3C584.7 155.4 598.4 159.2 610.8 159.2C619.7 159.2 623.6 157.2 623.6 153.5C623.6 144.9 596.7 147.1 579.6 137.1C570.1 131.6 565.6 124.1 565.6 113.2C565.6 92.3 583.9 78.3 613.9 78.3C629.7 78.3 643.4 81.8 654 87.5Z');
  path('M121.5 203.5H133V237H121.5ZM149 203.5H158.4L171.3 218V203.5H182.7V237H173L160.3 222V237H149Z');
  path('M231 193H252.4L248.4 214L267.6 209.6V231L248.7 226L252.6 247H231L235.6 226L215.5 231V209.6L235.8 214Z','#e5162f');
  const letterG=x=>{g.save();g.translate(x,0);
    path('M34.7 5.8L27.5 12.1C25.2 9.8 22.7 8.2 19.1 8.2C14.1 8.2 11.4 12.1 11.4 17.3C11.4 22.6 14.6 25.8 19.1 25.8L23.7 25V16.4H34V31C29.4 33.8 23.9 35.1 18.5 35.1C7.6 35.1 0 27.9 0 17.2C0 6.8 8 -.5 19.1 -.5C25.9 -.5 31.3 1.8 34.7 5.8Z');g.restore()};
  g.save();g.translate(0,202.9);letterG(294.8);letterG(495.5);g.restore();
  path('M345.5 203.5H373V211.8H357V216H371V224H357V228.5H373.7V237H345.5Z');
  oval(405.9,220.1,19.4,17.8,7.7,8.6);
  path('M439.6 203.5H456C465.7 203.5 471.6 208 471.6 216C471.6 221 469.2 224 465.6 226.1L472.8 237H460.3L454.9 228.5H451V237H439.6ZM451 212V220H455.4C461.5 220 461.5 212 455.4 212Z');
  path('M545 203.5H556.7V237H545ZM569.8 237L584.5 203.5H595.9L610.8 237H599L596.7 231H583.5L581.1 237ZM587 223.2H593.5L590.2 214.6Z');
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}
const agencyMark=new THREE.MeshBasicMaterial({map:agencyTexture(),toneMapped:false,transparent:true,depthWrite:false,side:THREE.FrontSide});
const agencyLabel=(parent,w,x,y,z,yaw,rx=0)=>{
  const obj=new THREE.Mesh(new THREE.PlaneGeometry(w,w*232/660),agencyMark);
  obj.name='Homes in Georgia'; obj.position.set(x,y,z);obj.rotation.order='YXZ';obj.rotation.set(rx,yaw,0);
  parent.add(obj);return obj;
};

// A 4.24 m two-box company 4x4. Nose is +X, up is +Y, axles run along Z.
function companySUV(c){
  const car=new THREE.Group(), body=new THREE.Group();
  car.name='Homes in Georgia 4x4'; car.add(body);
  const coat=(color,metalness=.05,roughness=.46)=>new THREE.MeshStandardMaterial({color,metalness,roughness});
  const pearl=c.hp>0&&!LITE?new THREE.MeshPhysicalMaterial({color:'#d3d8dd',metalness:.05,roughness:.5,clearcoat:.9,clearcoatRoughness:.08}):coat(c.hp>0?'#ccd2d8':'#414453',.06,.45), edge=coat('#aab6c3',.15,.56);
  const dark=coat('#10171e',.1,.52), black=coat('#080e16',.07,.66),metal=coat('#acb8c6',.46,.45),rim=coat('#718292',.54,.28);
  const glass=coat('#162c40',.43,.12), sideGlass=coat('#1e394d',.37,.18),rubber=coat('#1a1a1f',.01,.85);
  for(const finish of [pearl,edge,metal])finish.envMapIntensity=.7;for(const finish of [glass,sideGlass]){finish.color.set('#0d1620');finish.metalness=.55;finish.roughness=.06;finish.envMapIntensity=1.3;finish.color.multiplyScalar(2.2)}
  const drl=coat('#b9bfc4',.08,.52), tail=new THREE.MeshStandardMaterial({color:'#a40015',emissive:'#ff1328',emissiveIntensity:.08,roughness:.48});
  const mats=new Map();
  function add(group,geo,mat,x,y,z,rx=0,ry=0,rz=0){
    geo.rotateX(rx);geo.rotateY(ry);geo.rotateZ(rz);geo.translate(x,y,z);
    let byMaterial=mats.get(group); if(!byMaterial)mats.set(group,byMaterial=new Map());
    if(!byMaterial.has(mat))byMaterial.set(mat,[]);
    let plain=geo.index?geo.toNonIndexed():geo;
    plain.deleteAttribute('uv');byMaterial.get(mat).push(plain);
  }
  const block=(x,y,z,l,h,d,m,r=.014,tilt=0,group=body)=>{
    add(group,r?new RoundedBoxGeometry(l,h,d,1,r):new THREE.BoxGeometry(l,h,d),m,x,y,z,0,0,tilt);
  };
  const rod=(x,y,z,x1,y1,z1,w,d,m)=>block((x+x1)/2,(y+y1)/2,z,Math.hypot(x1-x,y1-y)+.015,w,d,m,.009,Math.atan2(y1-y,x1-x));
  const cylinder=(group,m,r,depth,x,y,z,axis='z',n=28)=>add(group,new THREE.CylinderGeometry(r,r,depth,n),m,x,y,z,axis==='z'?Math.PI/2:0,0,axis==='x'?Math.PI/2:0);
  const section=(points,depth,bevel,m,y=0)=>add(body,extr(points,depth,bevel),m,0,y,0);
  const wheelX=1.335, wheelR=.384;
  // Lower shell has four open arches, raised bonnet and stepped tailgate.
  const sh=new THREE.Shape();
  sh.moveTo(-2.05,.44);sh.lineTo(-1.79,.35);sh.lineTo(-1.77,.42);
  sh.absarc(-wheelX,.417,.435,Math.PI,0,true);sh.lineTo(.9,.417);
  sh.absarc(wheelX,.417,.435,Math.PI,0,true);
  sh.lineTo(1.79,.35);sh.lineTo(2.046,.43);sh.lineTo(2.046,.97);sh.lineTo(1.954,1.087);sh.lineTo(.887,1.149);sh.lineTo(-1.93,1.165);sh.lineTo(-2.05,1.09);sh.closePath();
  const shell=new THREE.ExtrudeGeometry(sh,{depth:1.686,bevelThickness:.064,bevelSize:.035,bevelSegments:3,curveSegments:14});
  shell.translate(0,0,-.843);add(body,shell,pearl,0,0,0);
  block(0,.44,0,3.82,.25,1.38,black,.05);
  section([[-1.98,1.14],[-1.82,1.708],[-1.7,1.77],[.44,1.77],[.95,1.14]],1.71,.045,glass);
  section([[-1.90,1.745],[-1.82,1.8],[.43,1.8],[.506,1.764]],1.76,.033,pearl);
  block(-.67,1.815,0,1.91,.016,1.23,dark,.006);
  block(-1.863,1.75,0,.34,.07,1.67,pearl,.027);
  block(-1.995,1.723,0,.075,.032,.83,tail,.009);
  block(1.47,1.138,0,1.096,.058,1.49,pearl,.024,-.054);
  block(-2.08,.439,0,.186,.206,1.835,dark,.058);
  block(2.087,.435,0,.176,.218,1.819,dark,.063);
  block(-2.16,.395,0,.047,.087,1.31,rim,.018);
  block(2.165,.37,0,.07,.087,1.3,metal,.022);
  // Grille, headlamps, front and rear bumpers.
  block(2.083,.876,0,.07,.35,1.64,dark,.033);
  block(2.117,.853,0,.032,.279,1.052,black);
  for(let i=-5;i<=5;i++)block(2.14,.857,i*.089,.026,.222,.027,rim,.009);
  block(2.141,.577,0,.032,.122,1.54,black);
  block(2.147,.715,0,.025,.02,1.1,metal,.007);
  block(-2.086,.877,0,.026,.544,1.39,pearl);
  block(-2.104,1.121,0,.017,.048,1.24,metal);
  block(-2.107,.622,0,.024,.055,1.01,black);
  block(-1.981,1.263,-.11,.025,.019,.68,black,.007);
  block(-1.98,1.273,.19,.036,.046,.078,black,.009);
  const wheels=[];
  for (const side of [-1,1]){
    const z=side*.913;
    block(-.49,1.184,side*.844,2.90,.037,.049,dark);
    block(-.51,1.199,side*.866,2.84,.018,.017,rim,.006);
    block(-.51,1.736,side*.845,2.22,.05,.057,pearl);
    rod(.95,1.17,side*.842,.45,1.765,0,.078,.085,pearl);
    rod(-1.963,1.157,side*.838,-1.79,1.741,0,.168,.08,pearl);
    rod(-1.056,1.18,side*.853,-1.046,1.746,0,.061,.041,dark);
    rod(-.142,1.18,side*.855,-.198,1.732,0,.095,.039,dark);
    block(-.141,1.47,side*.868,.011,.50,.014,rim,.001,-.096);
    block(-.65,1.884,side*.69,2.17,.046,.07,rim,.02);
    for(const x of [-1.59,.28])block(x,1.851,side*.69,.161,.096,.086,dark,.026);
    block(-.01,1.105,z,1.93,.018,.023,edge);
    block(0,.365,z,1.88,.127,.109,dark,.038);
    block(0,.342,side*.968,1.72,.035,.028,metal,.009);
    block(-.11,.766,z,.01,.65,.009,black,0);
    for(const x of [-.828,.862])block(x,.787,z,.012,.646,.01,dark,.002);
    for(const x of [-.655,.08]){
      block(x,1.07,z,.205,.059,.028,dark,.018);
      block(x,1.08,side*.941,.169,.029,.034,metal,.009);
    }
    // Mirror and marker light
    block(.717,1.227,side*.943,.147,.058,.19,dark);
    block(.706,1.284,side*1.039,.153,.135,.22,pearl,.047);
    block(.632,1.286,side*1.035,.015,.088,.173,metal,.007);
    block(.732,1.283,side*1.15,.087,.014,.01,drl,.004);
    block(1.535,1.148,side*.608,.82,.031,.062,edge,.013,-.055);
    block(-1.981,.927,side*.899,.157,.315,.052,dark);
    block(-2.094,.931,side*.766,.105,.363,.237,black,.04);
    block(-2.151,.932,side*.769,.022,.287,.159,tail,.01);
    block(-2.161,.948,side*.769,.01,.035,.157,drl,.004);
    block(-2.149,.651,side*.719,.033,.041,.171,tail,.009);
    block(-2.122,.273,side*.665,.111,.064,.158,rim,.024);
    block(-2.18,.27,side*.665,.012,.041,.118,black,.005);
    cylinder(body,metal,.143,.06,2.117,.88,side*.673,'x');
    cylinder(body,glass,.119,.065,2.125,.88,side*.673,'x');
    add(body,new THREE.TorusGeometry(.108,.016,7,32),drl,2.164,.884,side*.673,0,Math.PI/2);
    cylinder(body,drl,.05,.028,2.17,.876,side*.673,'x');
    block(2.159,.565,side*.704,.044,.037,.146,drl,.012);
    agencyLabel(body,1.54,-.013,.761,side*.935,side>0?0:Math.PI);
    for(const x of [-wheelX,wheelX]){
      add(body,new THREE.TorusGeometry(.435,.064,8,32,Math.PI),dark,x,.404,side*.893);
      add(body,new THREE.TorusGeometry(.47,.017,6,32,Math.PI),edge,x,.403,side*.934);
      const fork=new THREE.Group(), hub=new THREE.Group();
      fork.name=x>0?'Front axle':'Rear axle';fork.position.set(x,wheelR+.029,side*.833);
      car.add(fork);fork.add(hub);wheels.push({fork,hub,front:x>0});
      cylinder(hub,rubber,wheelR,.211,0,0,0);
      add(hub,new THREE.TorusGeometry(.31,.073,8,32),rubber,0,0,side*.075);
      cylinder(hub,black,.245,.223,0,0,0);
      cylinder(hub,rim,.197,.228,0,0,0);
      add(hub,new THREE.TorusGeometry(.233,.013,8,32),metal,0,0,side*.123);
      for(let n=0;n<10;n++){
        const a=n*Math.PI/5;
        block(Math.cos(a)*.142,Math.sin(a)*.142,side*.123,.171,.037,.023,n%2?dark:metal,0,a+.108,hub);
      }
      cylinder(hub,dark,.086,.032,0,0,side*.136);
      cylinder(hub,metal,.044,.037,0,0,side*.14);
    }
  }
  agencyLabel(body,1.14,-2.105,.874,0,-Math.PI/2);
  // Georgian band, five-cross flag and condensed display lettering.
  const plate=canvasTex(1024,216,(g,w,h)=>{
    g.fillStyle='#fff';g.fillRect(0,0,w,h);
    const frame=()=>{g.beginPath();if(g.roundRect)g.roundRect(6,6,w-12,h-12,14);else g.rect(6,6,w-12,h-12)};
    g.save();frame();g.clip();g.fillStyle='#03399b';g.fillRect(0,0,105,h);g.restore();
    g.lineWidth=7;g.strokeStyle='#1f2023';frame();g.stroke();
    g.fillStyle='#fff';g.fillRect(15,23,80,52);
    g.fillStyle='#ce132a';g.fillRect(50,23,10,52);g.fillRect(15,44,80,10);
    for(const x of [32,78])for(const y of [33.5,64.5]){
      g.save();g.translate(x,y);g.scale(.7,.7);
      g.fill(new Path2D('M-4 -10H4L2 -2L10 -4V4L2 2L4 10H-4L-2 2L-10 4V-4L-2 -2Z'));g.restore();
    }
    g.fillStyle='#fff';g.textAlign='center';g.font='bold 77px Arial';g.fillText('GE',55,193,81);
    // The glyphs stay identical offline even when no DIN fonts are installed.
    const letters={
      H:'M0 0V126 M0 62H55 M55 0V126',
      O:'M28 0 Q0 0 0 29 V97 Q0 126 28 126 Q55 126 55 97 V29 Q55 0 28 0Z',
      M:'M0 126V0L32 75L64 0V126',
      E:'M53 0H0V126H53 M0 61H42',
      S:'M53 17Q50 0 26 0Q0 0 0 27Q0 51 26 62Q55 75 55 99Q55 126 27 126Q4 126 0 106',
      3:'M0 17Q3 0 27 0Q55 0 55 30Q55 62 24 62Q55 62 55 94Q55 126 26 126Q3 126 0 107',
      6:'M51 13Q44 0 29 0Q0 0 0 38V95Q0 126 27 126Q55 126 55 93Q55 62 28 62Q0 62 0 89',
      9:'M3 112Q10 126 27 126Q55 126 55 90V32Q55 0 28 0Q0 0 0 33Q0 64 27 64Q55 64 55 38'
    };
    g.translate(159,45);g.strokeStyle='#17181a';g.lineJoin='round';g.lineCap='square';g.lineWidth=23;
    for(const ch of 'HOMES 369'){
      if(ch===' '){g.translate(58,0);continue}
      g.stroke(new Path2D(letters[ch]));g.translate(ch==='M'?107:99,0);
    }
  },false);
  plate.anisotropy=8;
  const tag=new THREE.MeshBasicMaterial({map:plate,toneMapped:false});
  for (const s of [-1,1]){
    const face=new THREE.Mesh(new THREE.PlaneGeometry(.758,.16),tag);
    face.name='HOMES 369';face.position.set(s*2.19,s>0?.565:.506,0);
    face.rotation.y=s*Math.PI/2;body.add(face);
    block(s*2.167,face.position.y,0,.04,.178,.775,black,.009);
  }
  // One draw call per finish on each animated assembly.
  for (const [group,byMat] of mats)for(const [m,geos] of byMat){
    const mesh=new THREE.Mesh(mergeGeometries(geos,false),m);mesh.castShadow=m!==drl;mesh.receiveShadow=true;group.add(mesh);
    for(const geo of geos)geo.dispose();
  }
  // Contact shading keeps the tyres visually anchored on streets and pavements.
  const shadow=canvasTex(128,128,(g,w,h)=>{
    const gradient=g.createRadialGradient(64,64,8,64,64,64);
    gradient.addColorStop(0,'rgba(0,0,0,.7)'); gradient.addColorStop(.58,'rgba(0,0,0,.5)');gradient.addColorStop(1,'rgba(0,0,0,0)');
    g.fillStyle=gradient;g.fillRect(0,0,w,h);
  },false);
  const contact=new THREE.Mesh(new THREE.PlaneGeometry(5.76,2.87),new THREE.MeshBasicMaterial({map:shadow,transparent:true,depthWrite:false}));
  contact.rotation.x=-Math.PI/2;contact.position.y=.084;car.add(contact);
  car.userData.suv={wheels,body,tail,lastX:c.x,lastY:c.y,prevSpeed:c.v||0};
  return car;
}
function animateSUV(m,c,dt){
  const u=m.userData.suv;
  const d=clamp((c.x-u.lastX)*Math.cos(c.a)+(c.y-u.lastY)*Math.sin(c.a),-2,2);
  u.lastX=c.x;u.lastY=c.y;
  for(const wheel of u.wheels){
    wheel.hub.rotation.z-=d/.384;
    wheel.fork.rotation.y=wheel.front?-(c.wheelAngle??.49*(c.st||0)):0;
  }
  const speed=c.v||0,ax=clamp((speed-u.prevSpeed)/Math.max(.01,dt),-12,10);
  const weight=1-Math.exp(-dt*7);
  u.body.rotation.z=lerp(u.body.rotation.z,ax*.002,weight);
  u.body.rotation.x=lerp(u.body.rotation.x,(c.st||0)*clamp(speed,-9,9)*.004,weight);
  u.tail.emissiveIntensity=(c.brake?1.1:.08)+nightGlow*1.5;u.prevSpeed=speed;
}

// traffic never moves its parts: bake every car into one mesh per finish and share it between identical cars
const bakedCars = new Map();
function carModel(c) {
  if (c.mine || c.kind === 'suv') return companySUV(c);
  if (c.kind === 'scooter') return scooter(c.brand || 0);
  if (c.kind !== 'scooter' && c.hp > 0) {
    // real shapes of the street: Prius first, then ordinary sedans, crossovers, off-roaders and hatchbacks
    if (!c.mdl) { const r = Math.random(); c.mdl = c.kind === 'van' || c.kind === 'bus' ? c.kind : c.kind === 'taxi' ? (r < .7 ? 'prius' : 'sedan') : c.kind === 'rival' ? 'suv' : c.share ? 'hatch' : r < .27 ? 'prius' : r < .5 ? 'sedan' : r < .57 ? 'classic' : r < .75 ? 'suv' : r < .85 ? 'jeep' : 'hatch'; if (c.kind === 'sedan' && !c.share) c.col = PAINTS[Math.floor(Math.random() * PAINTS.length)]; const M = MODELS[c.mdl]; c.l = M.L; c.w = M.W; }
    return carBody(c.mdl, c.share ? '#14a3a8' : c.col, c.kind === 'taxi', LITE, c.plate ??= Math.floor(Math.random() * 120));
  }
  const key = [c.kind, c.l, c.w, c.col, c.hp <= 0, !!c.share, !!c.ai].join('|'); let parts = bakedCars.get(key);
  if (!parts) {
    const by = new Map(), src = rawCar(c); src.updateMatrixWorld(true);
    src.traverse(o => { if (!o.isMesh) return; let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); g.applyMatrix4(o.matrixWorld); if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(g); });
    parts = [...by].map(([m, gs]) => [mergeGeometries(gs), m]); bakedCars.set(key, parts);
  }
  const g = new THREE.Group(); for (const [geo, m] of parts) { const o = new THREE.Mesh(geo, m); o.castShadow = m !== CM.head && m !== CM.tail && m !== CM.plate; o.receiveShadow = true; g.add(o); } return g;
}
function rawCar(c) {
  const g = new THREE.Group(), L = c.l, Wd = c.w;
  const kind = c.kind === 'van' || c.kind === 'bus' || c.kind === 'prius' ? c.kind : 'sedan';
  const geo = carGeo(kind, L, Wd), col = c.hp <= 0 ? '#2e2e2e' : c.share ? '#14a3a8' : c.col;
  const body = new THREE.Mesh(geo.body, paint(col)); body.castShadow = true; body.receiveShadow = true; g.add(body);
  const gl = new THREE.Mesh(geo.glass, CM.glass); gl.castShadow = true; g.add(gl);
  if (geo.roof) { const r = new THREE.Mesh(geo.roof, c.kind === 'prius' ? paint('#032D6A') : paint(col)); r.castShadow = true; g.add(r); }
  if(kind==='bus'){
    part(box,CM.glass,.06,1.77,Wd-.14,L/2+.15,1.93,0,g);
    part(box,CM.trim,.08,.38,Wd-.12,L/2+.18,2.63,0,g);
    for(const side of [-1,1]){
      part(box,CM.glass,L-.28,1.35,.05,0,1.94,side*(Wd/2+.139),g);
      for(let i=-4;i<=4;i++)part(box,CM.trim,.085,1.4,.07,i*1.15,1.94,side*(Wd/2+.15),g);
      part(box,CM.trim,.34,.53,.14,L/2,2.23,side*(Wd/2+.25),g);
    }
  }
  const wr = geo.wy, wx = L * .33;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const z = sz * (Wd / 2 - .12);
    part(tyreGeo, CM.tyre, wr, wr, .24, sx * wx, wr, z, g);
    part(rimGeo, CM.rim, wr * .62, wr * .62, .02, sx * wx, wr, z + sz * .121, g).castShadow = false;
  }
  const fy = kind === 'bus' ? .75 : kind === 'van' ? .75 : .66;
  for (const sz of [-1, 1]) {
    part(box, CM.head, .06, .1, .34, L / 2 + .06, fy, sz * (Wd / 2 - .3), g).castShadow = false;
    part(box, CM.tail, .05, .14, .36, -L / 2 - .08, fy + .1, sz * (Wd / 2 - .3), g).castShadow = false;
    if (kind === 'sedan' || kind === 'prius') part(box, paint(col), .12, .09, .14, L * .17, .98, sz * (Wd / 2 + .02), g); // mirrors
  }
  part(box, CM.plate, .02, .12, .5, L / 2 + .15, .42, 0, g).castShadow = false; part(box, CM.plate, .02, .12, .5, -L / 2 - .15, .55, 0, g).castShadow = false;
  part(box, CM.trim, .1, .14, Wd * .94, L / 2 + .09, .38, 0, g).castShadow = false; part(box, CM.trim, .1, .14, Wd * .94, -L / 2 - .09, .42, 0, g).castShadow = false;
  if (kind === 'sedan') part(box, CM.chrome, .03, .06, Wd * .5, L / 2 + .08, .64, 0, g).castShadow = false; // grille
  if (c.kind === 'taxi') { part(box, paint('#f2c230'), .45, .2, .8, -L * .13, 1.62, 0, g); part(box, CM.trim, .46, .05, .82, -L * .13, 1.52, 0, g); }
  if (c.kind === 'prius') { part(box, paint('#E3172D'), .9, .02, .2, -L * .1, 1.55, 0, g); part(box, paint('#E3172D'), .2, .02, .9, -L * .1, 1.55, 0, g); }
  if (c.kind === 'rival') part(box, paint('#ffffff'), L * .26, .02, Wd * .5, -L * .13, 1.52, 0, g);
  if (c.share) for (const sz of [-1, 1]) part(box, paint('#ffffff'), L * .7, .08, .02, 0, .7, sz * (Wd / 2 + .005), g).castShadow = false;
  if (c.ai && kind !== 'bus') { const d = part(sph, CM.skinD, .2, .24, .2, kind === 'van' ? L / 2 - 1.2 : -L * .05, kind === 'van' ? 1.85 : 1.15, -(Wd / 2 - .5), g); d.castShadow = false; }
  return g;
}

/* ---------- people: jointed bodies with a walk cycle ---------- */
const std = new Map(); const mat = c => { let m = std.get(c); if (!m) std.set(c, m = new THREE.MeshStandardMaterial({ color: c, roughness: .85 })); return m; };
const capsule = (r, l) => { const k = r.toFixed(3) + l.toFixed(3); let g = geoCache.get(k); if (!g) { g = new THREE.CapsuleGeometry(r, l, 4, 10).translate(0, -(l / 2 + r), 0); geoCache.set(k, g); } return g; };
const headGeo = new THREE.SphereGeometry(1, 16, 12), hairGeo = new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI * .55);
function limb(geo, m, x, y, z, parent, shadow = true) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = shadow; parent.add(o); return o; }
function joint(x, y, z, parent) { const j = new THREE.Group(); j.position.set(x, y, z); parent.add(j); return j; }
function pedModel(p, opts = {}) {
  const g = new THREE.Group(), female = opts.female ?? hash((p.ph * 1000) | 0) < .45;
  const skin = mat(p.skin), top = mat(opts.jacket || p.shirt), pants = mat(opts.pants || p.pants), shoe = mat(opts.shoes || '#2a2420'), hair = mat(p.hair);
  const hips = joint(0, .93, 0, g);
  const pelvis = limb(new THREE.CapsuleGeometry(.13, .12, 4, 10).rotateX(Math.PI / 2), pants, 0, 0, 0, hips); pelvis.scale.set(.85, 1, 1);
  const chest = joint(0, .04, 0, hips);
  const torso = limb(capsule(.16, .3), top, 0, .5, 0, chest); torso.scale.set(.72, 1, female ? 1.05 : 1.25);
  if (opts.collar) limb(new THREE.CylinderGeometry(.075, .085, .06, 10), mat(opts.collar), 0, .57, 0, chest, false);
  limb(new THREE.CylinderGeometry(.045, .05, .1, 8), skin, 0, .6, 0, chest, false);
  const head = joint(0, .76, 0, chest);
  const hd = limb(headGeo, skin, 0, 0, 0, head); hd.scale.set(.105, .125, .095);
  const hr = limb(hairGeo, hair, -.012, .012, 0, head, false); hr.scale.set(.113, .13, .103);
  if (female) { const tail = limb(capsule(.06, .14), hair, -.08, .03, 0, head, false); tail.rotation.z = -.2; }
  for (const s of [-1, 1]) limb(sph, mat('#1b1b1b'), .088, .02, s * .035, head, false).scale.set(.018, .018, .018);
  limb(sph, skin, .1, -.015, 0, head, false).scale.set(.03, .035, .025);
  const arms = [], fore = [], legs = [], knees = [];
  for (const s of [-1, 1]) {
    const sh = joint(0, .47, s * (female ? .17 : .21), chest);
    limb(capsule(.052, .22), top, 0, 0, 0, sh);
    const el = joint(0, -.3, 0, sh); limb(capsule(.045, .2), top, 0, 0, 0, el);
    limb(sph, skin, 0, -.29, 0, el, false).scale.set(.045, .06, .035);
    arms.push(sh); fore.push(el);
    const hp = joint(0, -.02, s * .095, hips);
    limb(capsule(.075, .32), pants, 0, 0, 0, hp);
    const kn = joint(0, -.44, 0, hp); limb(capsule(.06, .32), pants, 0, 0, 0, kn);
    const ft = limb(new THREE.BoxGeometry(.25, .08, .1), shoe, .05, -.46, 0, kn); ft.castShadow = false;
    legs.push(hp); knees.push(kn);
  }
  if (opts.camera) { const cam = limb(new THREE.BoxGeometry(.12, .09, .14), mat('#111'), .06, -.3, .02, fore[1], false); limb(new THREE.CylinderGeometry(.035, .035, .06, 10).rotateZ(Math.PI / 2), mat('#222'), .14, -.3, .02, fore[1], false); }
  if (opts.badge) { const b = limb(new THREE.BoxGeometry(.01, .07, .07), mat('#E3172D'), -.12, .42, 0, chest, false); }
  g.userData = { hips, chest, arms, fore, legs, knees };
  return g;
}
function animPed(m, ph, moving, sit) {
  const u = m.userData, s = moving ? Math.sin(ph) : 0, c = moving ? Math.cos(ph) : 0;
  u.legs[0].rotation.z = s * .55; u.legs[1].rotation.z = -s * .55;
  u.knees[0].rotation.z = -Math.max(0, -c) * .9 - (moving ? .1 : 0); u.knees[1].rotation.z = -Math.max(0, c) * .9 - (moving ? .1 : 0);
  u.arms[0].rotation.z = -s * .45; u.arms[1].rotation.z = s * .45;
  u.fore[0].rotation.z = .25 + (moving ? .2 : 0); u.fore[1].rotation.z = .25 + (moving ? .2 : 0);
  u.hips.position.y = (u.hy ?? .93) + (moving ? Math.abs(c) * .03 - .02 : 0);
  u.chest.rotation.y = s * .08;
}
const live = new Map();
let hero = null;
/* the hero: red hoodie with hood and drawstrings, white tee hem, wide navy cargo pants with side pockets, white sneakers, curly dark hair.
   Model faces +x, y up; joints match pedModel so the same walk cycle drives it. ~1.8 m tall. */
function heroModel() {
  const g = new THREE.Group();
  const M_ = (c, r = .85) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const skin = M_('#eeb48a', .6), hood = M_('#b5242b', .95), hoodD = M_('#9a1d24', .95), tee = M_('#f3f2ee', .8), pants = M_('#1b2440', .95), pantsD = M_('#151c33', .95), shoe = M_('#f4f4f1', .55), sole = M_('#dcdcd6', .7), hair = M_('#3a2418', .8), dark = M_('#1a1210', .4), lace = M_('#e7e2d8', .7);
  const L = (geo, m, x, y, z, p, sh = true) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = sh; o.receiveShadow = true; p.add(o); return o; };
  const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 14).translate(0, -(l / 2 + r), 0);
  const hips = joint(0, .95, 0, g);
  L(new THREE.CapsuleGeometry(.15, .14, 6, 14).rotateX(Math.PI / 2), pants, 0, 0, 0, hips).scale.set(.85, 1, 1);
  const chest = joint(0, .04, 0, hips);
  // white tee showing under the hoodie hem, then the hoodie body with ribbed hem band and kangaroo pocket
  L(new THREE.CylinderGeometry(.17, .17, .05, 20), tee, 0, .04, 0, chest).scale.set(.78, 1, 1.22);
  L(new THREE.CylinderGeometry(.185, .18, .08, 20), hoodD, 0, .1, 0, chest).scale.set(.8, 1, 1.25);
  const body = L(new THREE.CapsuleGeometry(.2, .26, 8, 18), hood, 0, .36, 0, chest); body.scale.set(.78, 1, 1.22);
  L(new THREE.BoxGeometry(.04, .13, .22), hoodD, .14, .22, 0, chest);
  // hood lying on the back and its rim around the neck
  const hb = L(new THREE.SphereGeometry(.15, 18, 12), hood, -.11, .6, 0, chest); hb.scale.set(.75, .85, 1.1);
  L(new THREE.TorusGeometry(.1, .035, 10, 22).rotateX(Math.PI / 2), hood, -.01, .6, 0, chest).scale.set(.9, 1, 1.15);
  for (const z of [-.04, .04]) { L(new THREE.CylinderGeometry(.007, .007, .17, 6), lace, .13, .5, z, chest, false); L(new THREE.CylinderGeometry(.012, .012, .025, 8), lace, .13, .41, z, chest, false); }
  L(new THREE.CylinderGeometry(.05, .055, .08, 12), skin, 0, .64, 0, chest, false);
  // head: big friendly face, ears, eyes, brows, nose, smile, curly hair
  const head = joint(0, .77, 0, chest); head.scale.setScalar(1.3); // big friendly cartoon head, as on the character sheet
  L(new THREE.SphereGeometry(1, 24, 18), skin, 0, 0, 0, head).scale.set(.115, .135, .112);
  for (const z of [-1, 1]) {
    L(new THREE.SphereGeometry(.03, 10, 8), skin, -.005, 0, z * .112, head, false).scale.set(.7, 1, .6);
    L(new THREE.SphereGeometry(.013, 10, 8), dark, .104, .012, z * .042, head, false).scale.set(.6, 1.2, 1);
    const br = L(new THREE.BoxGeometry(.008, .009, .036), hair, .108, .045, z * .044, head, false); br.rotation.x = z * .12;
  }
  L(new THREE.SphereGeometry(.016, 10, 8), skin, .115, -.012, 0, head, false);
  const sm = L(new THREE.TorusGeometry(.024, .0045, 6, 14, Math.PI), M_('#8a4a3a', .6), .107, -.045, 0, head, false); sm.rotation.set(0, Math.PI / 2, Math.PI);
  const hc = L(new THREE.SphereGeometry(1, 20, 14, 0, Math.PI * 2, 0, Math.PI * .5), hair, -.01, .015, 0, head, false); hc.scale.set(.122, .135, .118);
  let sd = 11; const rr = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 46; k++) { // curls: more on top and back, short at the sides, fringe at the front
    const th = rr() * Math.PI * 2, ph = rr() * 1.05, x = Math.cos(th) * Math.sin(ph), z = Math.sin(th) * Math.sin(ph), y = Math.cos(ph);
    if (x > .55 && y < .55) continue;
    const r = .028 + rr() * .018; L(new THREE.IcosahedronGeometry(r, 1), hair, x * .118 - .01, y * .13 + .03, z * .112, head, false);
  }
  const arms = [], fore = [], legs = [], knees = [];
  for (const s of [-1, 1]) {
    const sh = joint(0, .52, s * .24, chest);
    L(cap(.072, .2), hood, 0, 0, 0, sh);
    const el = joint(0, -.31, 0, sh); L(cap(.066, .18), hood, 0, 0, 0, el);
    L(new THREE.CylinderGeometry(.058, .058, .05, 14), hoodD, 0, -.29, 0, el, false);
    L(new THREE.SphereGeometry(1, 12, 10), skin, .005, -.36, 0, el, false).scale.set(.045, .058, .035);
    arms.push(sh); fore.push(el);
    // wide cargo legs with a flap pocket on the outer thigh
    const hp = joint(0, -.02, s * .1, hips);
    L(cap(.095, .3), pants, 0, 0, 0, hp);
    L(new THREE.BoxGeometry(.13, .14, .025), pantsD, 0, -.3, s * .09, hp); L(new THREE.BoxGeometry(.135, .035, .03), pantsD, 0, -.235, s * .093, hp);
    const kn = joint(0, -.45, 0, hp); L(cap(.09, .3), pants, 0, 0, 0, kn);
    L(new THREE.CylinderGeometry(.095, .1, .06, 14), pants, 0, -.42, 0, kn, false);
    const ft = joint(0, -.47, 0, kn);
    L(new THREE.CapsuleGeometry(.055, .17, 6, 12).rotateZ(Math.PI / 2), shoe, .055, -.005, 0, ft).scale.set(1, .85, 1.05);
    L(new THREE.BoxGeometry(.3, .03, .12), sole, .055, -.05, 0, ft, false);
    for (let k = 0; k < 3; k++) L(new THREE.BoxGeometry(.012, .008, .06), lace, .06 + k * .03, .045 - k * .006, 0, ft, false);
    legs.push(hp); knees.push(kn);
  }
  g.userData = { hips, chest, arms, fore, legs, knees, hy: .95 }; g.scale.setScalar(.93); // ≈1.8 m
  return g;
}
function makeHero() { hero = heroModel(); scene.add(hero); loadHero(); }
/* Realistic hero: a rigged human (Mixamo skeleton, idle / walk / run clips) dressed like the character sheet.
   Clothes are painted by height on the bind pose; hair, face, hood, drawstrings and pockets ride on the bones. */
function loadHero() {
  FP.actorReady=new Promise((resolve,reject)=>{
    new GLTFLoader().load('models/vake-agent.glb',gltf=>{
      try{
        FP.humanTemplate=gltf.scene;FP.humanClips=gltf.animations;
        const root=gltf.scene, bone=n=>root.getObjectByName('mixamorig'+n);
        let eyes;
        root.traverse(m=>{
          if(!m.isSkinnedMesh)return;
          m.frustumCulled=false;m.castShadow=true;m.receiveShadow=true;
          const name=m.material.name;
          if(name==='Eyes')eyes=m;
          if(name==='Charcoal denim'||name==='Fleece'||name==='Hood'){
            m.material.onBeforeCompile=shader=>{
              shader.vertexShader='varying vec3 fabricPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfabricPoint=position;');
              shader.fragmentShader='varying vec3 fabricPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
                 vec3 p=fract(floor(fabricPoint*550.)*vec3(.1031,.1030,.0973));
                 p+=dot(p,p.yzx+33.33);
                 float fade=clamp(1.-length(fwidth(fabricPoint))*280.,0.,1.);
                 diffuseColor.rgb*=1.+fade*.18*(fract((p.x+p.y)*p.z)-.5);`);
            };
          }
        });
        if(!eyes||!bone('Head'))throw new Error('Не удалось открыть обновлённую модель. Перезагрузите игру.');
        const g=new THREE.Group();g.name='Homes in Georgia / Vake';
        root.rotation.y=Math.PI/2;root.scale.setScalar(.971);g.add(root);
        const mixer=new THREE.AnimationMixer(root),act={};
        for(const n of ['idle','walk','run']){
          const clip=THREE.AnimationClip.findByName(gltf.animations,n);
          if(!clip)throw new Error('Нет анимации '+n);
          act[n]=mixer.clipAction(clip);act[n].play();act[n].setEffectiveWeight(n==='idle'?1:0);
        }
        g.userData={mixer,act,eyes,life:0,blinkAt:2.3,rig:true,w:{idle:1,walk:0,run:0},
          rigBones:{head:bone('Head'),hips:bone('Hips'),spine:bone('Spine'),legs:[bone('RightUpLeg'),bone('LeftUpLeg')]}};
        const old = hero; if (old) { g.position.copy(old.position); g.rotation.copy(old.rotation); g.visible=old.visible; scene.remove(old); } hero=g;scene.add(g);FP.heroRig=true;FP.heroObj=g;
        mixer.update(0);resolve();
      }catch(e){reject(e)}
    },undefined,()=>reject(new Error('Не удалось загрузить модель агента. Проверьте соединение и повторите запуск.')));
  });
  FP.actorReady.catch(e => console.warn('Модель агента: временно используется базовый герой', e));
}

function heroAnim(dt, speed) {
  const u=hero.userData, A=u.act, smooth=THREE.MathUtils.smoothstep;
  // Both captured clips have right-foot support at phase zero and left at .5.
  // Drive the loop by distance and crossfade at matching foot contacts.
  const move=smooth(speed,.08,.58),run=smooth(speed,1.73,2.68),sprint=smooth(speed,4.15,7);
  const weights={idle:1-move,walk:move*(1-run),run:move*run};
  const k=1-Math.exp(-dt*16);
  for(const n in A){
    u.w[n]+=k*(weights[n]-u.w[n]);
    A[n].setEffectiveWeight(u.w[n]);
  }
  const stride=lerp(1.54,2.58+1.33*sprint,run);
  u.phase=((u.phase||0)+Math.min(1.82,speed/stride)*dt)%1;
  for(const name of ['walk','run']){
    const action=A[name];if(!action)continue;
    action.paused=true;action.time=action.getClip().duration*u.phase;
  }
  u.mixer.update(dt);
  u.life+=dt;
  const blink=u.life-u.blinkAt;
  u.eyes.morphTargetInfluences[0]=blink<0||blink>.155?0:Math.sin(blink/.155*Math.PI);
  if(blink>.155)u.blinkAt=u.life+2.7+.83*Math.sin(u.life*1.631);
  const still=u.w.idle,head=u.rigBones.head;
  head.rotateY(still*(.087*Math.sin(u.life*.93)+.035*Math.sin(u.life*.45)));
  head.rotateZ(still*(-.052+.026*Math.sin(u.life*.89)));
  head.rotateX(still*.014*Math.sin(u.life*1.58));
  // Add hip extension at sprint cadence in character space, retaining the captured knee bend.
  if(u.rigBones){
    const {hips,spine,legs}=u.rigBones;
    const power=u.w.run*sprint;
    if(power>.0001){
      const axis=new THREE.Vector3(1,0,0).applyQuaternion(hips.quaternion.clone().invert());
      for(let i=0;i<2;i++){
        const phase=(u.phase+i*.5)%1;
        const reach=.195*power*Math.sin(2*Math.PI*(phase+.035));
        legs[i].quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(axis,reach));
      }
      spine.rotateX(.072*power);
    }
  }
}

const People = makePeople(scene, LITE); FP.people = People;
const glows = makeLights(scene, LITE ? 220 : 700); let nightGlow = 0;
function syncEntities(t, dt = .016) {
  const seen = new Set();
  for (const c of ent.cars) {
    if(LITE&&c!==PL.car&&((c.x-camera.position.x)**2+(c.y-camera.position.z)**2>135**2)){
      const distant=live.get(c);if(distant){distant.visible=false;seen.add(c)}continue;
    }
    let m = live.get(c); if (!m || m.userData.hp0 !== (c.hp <= 0)) { if (m) scene.remove(m); m = carModel(c); m.userData.hp0 = c.hp <= 0; live.set(c, m); scene.add(m); }
    seen.add(c);
    const pose=FlightWorld.vehiclePose(c,!!m.userData.suv);
    m.position.set(c.x,pose.h,c.y);
    m.rotation.set(pose.roll,-c.a,pose.pitch,'YXZ');
    if(c===PL.car)FP.vehicle=m;
    if (c.kind === 'scooter') { const me = c === PL.car; c.lean = me ? lerp(c.lean || 0, (c.st || 0) * clamp(c.v / 7, -1, 1) * .2, Math.min(1, dt * 7)) : 0; m.userData.steer(me ? (c.st || 0) * (.42 - .22 * clamp(c.v / 7, 0, 1)) : (c.brand || 0) * .12 + .1); m.rotation.x += me ? c.lean : .05; }
    m.visible = !(FP.inside && c === PL.car) && !(PL.car && c !== PL.car && Math.hypot(c.x - camera.position.x, c.y - camera.position.z) < c.l / 2 + 2.2); // a car right behind must not cover the lens
    if (m.userData.suv) animateSUV(m, c, dt);
    else if (m.userData.axles) { const u = m.userData, d = clamp((c.x - (u.lx ?? c.x)) * Math.cos(c.a) + (c.y - (u.ly ?? c.y)) * Math.sin(c.a), -2, 2); u.lx = c.x; u.ly = c.y; for (const w of u.axles) w.rotation.z -= d / u.wheelR; }
    if (nightGlow > .08 && c.kind !== 'scooter' && (c.ai || c === PL.car || Math.abs(c.v || 0) > .2) && (c.x - camera.position.x) ** 2 + (c.y - camera.position.z) ** 2 < 220 ** 2) {
      const fx = Math.cos(c.a), fz = Math.sin(c.a), hy = pose.h + (c.kind === 'bus' || c.kind === 'van' ? .78 : m.userData.suv ? .9 : .68), hl = c.l / 2, sw = c.w / 2 - .3, k = nightGlow, br = c.brake ? 2.2 : 1;
      // lamps glare only towards the camera that they face
      const vx = camera.position.x - c.x, vz = camera.position.z - c.y, face = (vx * fx + vz * fz) / (Math.hypot(vx, vz) || 1), pk = k * (Q.hi ? 1 : .22), hk = c === PL.car && FP.inside ? 0 : k * THREE.MathUtils.smoothstep(face, -.05, .45), tk = k * THREE.MathUtils.smoothstep(-face, -.05, .4);
      for (const s of [-1, 1]) { glows.halo(c.x + fx * (hl + .12) - fz * sw * s, hy, c.y + fz * (hl + .12) + fx * sw * s, 1.15, 1.5 * hk, 1.35 * hk, 1.05 * hk); glows.halo(c.x - fx * (hl + .14) - fz * sw * s, hy + .08, c.y - fz * (hl + .14) + fx * sw * s, .62, .95 * tk * br, .05 * tk, .03 * tk); }
      const tp = Math.tan(pose.pitch), tr = -Math.tan(pose.roll); glows.pool(c.x + fx * (hl + 11.5), pose.h + tp * (hl + 11.5) + .02, c.y + fz * (hl + 11.5), c.a, 11.5, 4.6, tp, tr, 7.5 * pk, 6.9 * pk, 5.6 * pk, true); glows.pool(c.x - fx * (hl + 1.3), pose.h - tp * (hl + 1.3) + .02, c.y - fz * (hl + 1.3), c.a, 2, 1.7, tp, tr, 1.5 * pk * br, .1 * pk, .05 * pk, false);
    }
  }
  const peds = People.ready ? npcs : ent.peds.concat(npcs);
  if (People.ready) {
    const list = [], far = (LITE ? 70 : 130) ** 2;
    for (const p of ent.peds.concat(Walkers.riders)) { const d2 = (p.x - camera.position.x) ** 2 + (p.y - camera.position.z) ** 2; if (d2 > far) continue; p.h = H(p.x, p.y); p.down = p.st === 'down'; list.push(p); }
    People.sync(list, camera.position, dt);
  }
  for (const p of peds) {
    const pd2=(p.x-camera.position.x)**2+(p.y-camera.position.z)**2;
    if(!npcs.includes(p)&&pd2>(LITE?65:120)**2){
      const distant=live.get(p);if(distant){distant.visible=false;seen.add(p)}continue;
    }
    let m = live.get(p);const npc=npcs.includes(p);if (!m||(npc&&FP.humanTemplate&&!m.userData.realHuman)) {if(m)scene.remove(m);m = npc?realPerson(p):pedModel(p); live.set(p, m); scene.add(m); }
    seen.add(p); m.visible=true; { const cs = pd2 < (LITE ? 25 : 45) ** 2; if (m.userData.cs !== cs) { m.userData.cs = cs; m.traverse(o => { if (o.isMesh) o.castShadow = cs; }); } } m.position.set(p.x,H(p.x,p.y),p.y);
    if (p.st === 'down') { m.rotation.set(0, -p.a, Math.PI / 2); m.position.y = H(p.x,p.y)+.15; if(m.userData.realHuman)animateRealPerson(m,dt,false);else animPed(m, 0, false); }
    else { m.rotation.set(0, -p.a, 0); const u = m.userData, mv = Math.hypot(p.x - (u.px ?? p.x), p.y - (u.py ?? p.y)) > .004; u.px = p.x; u.py = p.y; u.mvT = mv ? .15 : (u.mvT || 0) - .016; if(u.realHuman)animateRealPerson(m,dt,u.mvT>0);else animPed(m, p.ph, u.mvT > 0); }
  }
  for (const [k, m] of live) if (!seen.has(k)) { scene.remove(m); live.delete(k); }
}
const beacons = new Map();
function labelSprite(text, col) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); g.font = '800 34px Montserrat, sans-serif';
  const w = Math.ceil(g.measureText(text).width) + 40; c.width = w; c.height = 60;
  g.font = '800 34px Montserrat, sans-serif'; g.fillStyle = 'rgba(2,31,74,.85)'; g.beginPath(); g.roundRect(0, 4, w, 52, 26); g.fill();
  g.fillStyle = col; g.fillRect(14, 22, 14, 14); g.fillStyle = '#fff'; g.fillText(text, 34, 42);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, fog: false, transparent: true, color: new THREE.Color(.8, .8, .8) })); s.userData.ar = w / 60; s.renderOrder = 10; return s;
}
function syncMarkers(ms, t) {
  const seen = new Set();
  for (const m of ms) {
    if(m.icon==='M'&&Vake.entries.some(p=>p.ex===m.x&&p.ey===m.y))continue;
    const key = m.lab + '|' + Math.round(m.x) + '|' + Math.round(m.y); seen.add(key);
    let b = beacons.get(key);
    if (!b) {
      b = new THREE.Group();
      const h = m.big ? 60 : m.small ? 18 : 35;
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(m.big ? 1.3 : .8, m.big ? 1.3 : .8, h, 16, 1, true), new THREE.MeshBasicMaterial({ color: m.col, transparent: true, opacity: .32, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
      beam.position.y = h / 2; b.add(beam); b.userData.beam = beam;
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.2, 32), new THREE.MeshBasicMaterial({ color: m.col, transparent: true, opacity: .8, depthWrite: false, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = .09; b.add(ring); b.userData.ring = ring;
      const s = labelSprite(m.lab, m.col); s.position.y = Math.min(h, 7) + 2; b.add(s); b.userData.s = s; b.userData.small = m.small;
      b.position.set(m.x,H(m.x,m.y),m.y); scene.add(b); beacons.set(key, b);
    }
    const d = Math.hypot(m.x - camera.position.x, m.y - camera.position.z);
    const sc = clamp(d * .045, .9, 14); b.userData.s.scale.set(sc * b.userData.s.userData.ar, sc, 1);
    b.userData.s.position.y = clamp(d * .05, 3.2, 40); b.userData.s.visible = (!b.userData.small || d < 350) && d > 12;
    b.userData.ring.scale.setScalar(1 + Math.sin(t * 3) * .12);
    b.userData.beam.material.opacity = .24 * clamp((d - 12) / 18, 0, 1); b.userData.beam.visible = d > 12; // fade the light pillar when the camera is next to it
  }
  for (const [k, b] of beacons) if (!seen.has(k)) { scene.remove(b); beacons.delete(k); }
}
let routeMesh = null, routeRef = null;
const routeMat = new THREE.MeshBasicMaterial({ color: '#E3172D', transparent: true, opacity: .55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
function syncRoute() {
  if (routePath === routeRef) return; routeRef = routePath;
  if (routeMesh) { scene.remove(routeMesh); routeMesh.geometry.dispose(); routeMesh = null; }
  if (!routePath || routePath.length < 4) return;
  const path=roadPoints(routePath);const pos = [], idx = []; const n = path.length / 2, hw = .55; let vi = 0;
  for (let i = n - 1; i >= 0; i--) {
    const x = path[i * 2], z = path[i * 2 + 1], j = i > 0 ? i - 1 : i + 1, s = i > 0 ? 1 : -1;
    const dx = (path[j * 2] - x) * s, dz = (path[j * 2 + 1] - z) * s, L = Math.hypot(dx, dz) || 1;
    pos.push(x - dz / L * hw, .12, z + dx / L * hw, x + dz / L * hw, .12, z - dx / L * hw);
    if (vi) idx.push(vi - 2, vi - 1, vi, vi - 1, vi + 1, vi); vi += 2;
  }
  faceUp(pos, idx); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);raiseGeometry(g);
  routeMesh = new THREE.Mesh(g, routeMat); routeMesh.material.side = THREE.DoubleSide; scene.add(routeMesh);
}

/* ---------- input: mouse look, touch look ---------- */
let locked = false;
canvas.addEventListener('dblclick', () => { if (!modal && !phoneOn && !dlgState.on && canvas.requestPointerLock) { try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) {} } });
document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === canvas; });
addEventListener('mousemove', e => {
  if (!locked || !FP.on) return;
  if (PL.car) FP.look = clamp(FP.look + e.movementX * .0025, -1.9, 1.9); else FP.yaw += e.movementX * .0025;
  FP.pitch = clamp(FP.pitch - e.movementY * .0022, -.9, .4); FP.lookT = 1.2;
});
let tid = null, tx0 = 0, ty0 = 0;
// one finger (or mouse) drags the camera; two fingers pinch to zoom: camera distance outside, lens inside a flat
const ptrs = new Map(); let pinchD = 0;
const pinchDist = () => { const [a, b] = [...ptrs.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
canvas.addEventListener('pointerdown', e => { if (locked) return; ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); tid = e.pointerId; try { canvas.setPointerCapture(e.pointerId); } catch (er) { } pinchD = ptrs.size === 2 ? pinchDist() : 0; });
canvas.addEventListener('pointermove', e => {
  const p = ptrs.get(e.pointerId); if (!p || locked) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (ptrs.size >= 2) { const d = pinchDist(); if (pinchD > 10 && d > 10) { const r = pinchD / d; if (INT) FP.ifov = clamp(FP.ifov * r, 50, 92); else FP.zoom = clamp((FP.zoom || 1) * r, .55, 1.9); } pinchD = d; return; }
  const k = e.pointerType === 'touch' ? .0065 : .004;
  if (PL.car && !INT) FP.look = clamp(FP.look + dx * k, -1.9, 1.9); else FP.yaw += dx * k;
  FP.pitch = clamp(FP.pitch - dy * (e.pointerType === 'touch' ? .0055 : .005), -.9, .4); FP.lookT = 1.2;
});
const ptrUp = e => { ptrs.delete(e.pointerId); pinchD = ptrs.size === 2 ? pinchDist() : 0; if (e.pointerId === tid) tid = null; };
canvas.addEventListener('pointerup', ptrUp); canvas.addEventListener('pointercancel', ptrUp);

/* movement on foot is relative to where you look: W forward, S back, A/D turn (strafe with mouse captured) */
FP.foot = (mx, my, dt) => {
  const f = -my, s = mx;
  const c = Math.cos(FP.yaw), si = Math.sin(FP.yaw);
  return [c * f - si * s, si * f + c * s];
};
FP.toggle = () => {
  FP.on = !FP.on; localStorage.setItem('hig-view', FP.on ? 'fp' : 'top');
  if (!FP.on && locked) document.exitPointerLock();
  if (FP.on) { FP.yaw = PL.car ? PL.car.a : PL.a || 0; FP.hello(); }
  toast(FP.on ? 'Follow camera' : 'Top view', 'V to switch views');
};
FP.hello = () => { if (!S.tips) S.tips = {}; if (S.tips.fp) return; S.tips.fp = 1; log('WASD to move. Drag to look around, pinch to zoom. V for top view.'); };
FP.show = on => {
  canvas.style.display = on ? 'block' : 'none'; document.getElementById('c').style.display = on ? 'none' : 'block';
  cross.style.display = on && locked ? 'block' : 'none'; osm.style.display = on ? 'block' : 'none';
  if (!on && locked) document.exitPointerLock();
};

/* ---------- init & frame ---------- */
FP.init = () => {
  if (FP.ready) return;
  bucket = new Map();
  for (let i = 0; i < W_.blds.length; i++) { const b = W_.blds[i];if((b.p[0]===-971&&b.p[1]===252)||b.lisi||campaignLandmarkAt(b.cx,b.cy))continue;const k = Math.floor(b.cx / BCH) + ',' + Math.floor(b.cy / BCH); let a = bucket.get(k); if (!a) bucket.set(k, a = []); a.push(i); }
  ground.visible=false;flightGround=makeFlightTerrain(THREE,scene,FlightWorld,LITE);FP.flightGround=flightGround;flightGround.decorateRoofs(M.plain);FP.bridges=buildBridges(THREE,scene,FlightWorld);buildTrees();buildHills();
  FP.district=districtScene(THREE,scene,FlightWorld,Vake);
  FP.westDetail=westDetail(THREE,scene,FlightWorld);
  if(Lisi.house)FP.lisi=lisiHouse(THREE,scene,Lisi.house);
  buildMergedOldTown();if(!hero)makeHero(); FP.ready = true; FP.warm = true; FP.yaw = PL.car ? PL.car.a : PL.a || 0;
};
const LC = { duskTop: new THREE.Color('#3b3f86'), duskCloud: new THREE.Color('#ff9f86'),  gold: new THREE.Color('#ff9a4d'), moon: new THREE.Color('#8fa9ff'), duskHemi: new THREE.Color('#c79ad0'), nightHemi: new THREE.Color('#6076bd') };
let lastCar = null, vfov = 70, drawCabin = null; FP.cabin = false;
FP.frame = dt => {
  checkSize();
  if (!FP.ready) FP.init();
  const t = performance.now() / 1000, car = PL.car;
  if (car !== lastCar) { FP.yaw = car ? car.a : (lastCar ? lastCar.a : FP.yaw); FP.look = 0; FP.cy = null; lastCar = car; if(car?.pixelView){FP.look=car.pixelView==='bus'?-.53:car.pixelView==='delisi'?.81:.14;FP.pitch=.08;FP.lookT=7;car.pixelView=false} }
  if (phoneOn || modal || dlgState.on) { if (locked) document.exitPointerLock(); }
  FP.lookT = (FP.lookT || 0) - dt; if (FP.lookT < 0 && car) { FP.look *= Math.exp(-dt * 2.5); FP.pitch = lerp(FP.pitch, 0, dt * 1.5); }
  // third-person chase camera
  FP.inside = !!(FP.cabin && car && car.mine);
  let tx, tz, th, D, yaw;
  if (car) {
    const big = car.kind === 'van' || car.kind === 'bus', sc = car.kind === 'scooter';
    FP.cy = FP.cy == null ? car.a : FP.cy + angDiff(FP.cy, car.a) * Math.min(1, dt * (sc ? 5 : 3.5));
    yaw = FP.cy + FP.look; tx = car.x; tz = car.y; th = sc ? 1.7 : big ? 2.6 : 1.5; D = sc ? 4.2 : car.kind === 'bus' ? 14 : big ? 10 : 7.2;
  } else {
    const moving = (keys.w || keys.s || keys.a || keys.d || keys.arrowup || keys.arrowdown || keys.arrowleft || keys.arrowright || touch.on);
    if (moving && FP.lookT < 0) FP.yaw += angDiff(FP.yaw, PL.a) * Math.min(1, dt * 1.6);
    yaw = FP.yaw; tx = PL.x; tz = PL.y; th = 1.6; D = 6.2; FP.cy = null;
  }
  D *= FP.zoom;
  const pose=car&&FlightWorld.vehiclePose(car,!!car.mine);const baseH=pose?pose.h:H(tx,tz);th+=baseH;
  const el = clamp((car ? .24 : .1) - FP.pitch, -.2, 1.2), ce = Math.cos(el);
  const bx = -Math.cos(yaw) * ce, bz = -Math.sin(yaw) * ce;
  // keep the camera out of buildings: walk back from the hero until something solid is hit
  let d = .8; while (d < D) { const qx = tx + bx * d, qz = tz + bz * d; if (collide(qx, qz, .3, true)) { d = Math.max(1, d - .5); break; } d += .5; }
  const want = D; D = Math.min(D, d); FP.camD = FP.camD == null ? D : (D < FP.camD ? D : lerp(FP.camD, D, dt * 2)); D = FP.camD;
  // blocked by a wall behind: rise above the hero's shoulder instead of pressing into the back of the head
  const lift = Math.max(0, want - D) * .55; FP.camL = lerp(FP.camL || 0, lift, Math.min(1, dt * 4));
  let ex = tx + bx * D, ez = tz + bz * D, ey = Math.max(baseH+.4, th + Math.sin(el) * D + FP.camL);
  const under=car&&FlightWorld.underpass(car);
  ey=Math.max(ey,(under?FlightWorld.ground(ex,ez):H(ex,ez))+.35);
  if(under){
    const ceiling=FlightWorld.deck(ex,ez);
    if(ceiling)ey=Math.max(baseH+1.45,Math.min(ey,ceiling.h-1.25));
  }
  camera.position.set(ex,ey,ez);
  camera.lookAt(tx + Math.cos(yaw) * 2.5, th + (car ? .2 : .5), tz + Math.sin(yaw) * 2.5);
  if (FP.inside) { const fx=Math.cos(car.a),fz=Math.sin(car.a),vyaw=car.a+FP.look;
    ex=car.x+fx*.1+fz*.4;ez=car.y+fz*.1-fx*.4;ey=baseH+1.42;camera.position.set(ex,ey,ez);camera.lookAt(ex+Math.cos(vyaw),ey+Math.sin(FP.pitch)*.4+Math.tan(pose.pitch),ez+Math.sin(vyaw));
  }
  if(!FP.pixel&&Math.hypot(tx+940,tz-183)<420)FP.pixel=pixelBlock(THREE,scene,FlightWorld,clearOfRoads);
  FP.pixel?.(tx,tz,['red','amber','green'].indexOf(Vake.phase({axis:0})));
  FP.district(tx,tz,dt);FP.westDetail(tx,tz);
  if(LITE&&FP.oldTown)FP.oldTown.visible=Math.hypot(tx-2300,tz-2200)<1700;
  if(FP.lisi)FP.lisi.visible=hyp(tx-Lisi.house.cx,tz-Lisi.house.cy)<(LITE?400:900);
  if(Lisi.auto&&!FP.inside)Lisi.camera(camera,baseH);
  const cabButton=document.getElementById('tCab');if(cabButton) cabButton.textContent=FP.inside?'Outside':'Cabin';
  // the hero
  hero.visible = !car || car.kind === 'scooter';
  if (hero.visible) {
    if (car) { hero.position.set(car.x, pose.h, car.y); hero.rotation.set(pose.roll + (car.lean || 0), -car.a, pose.pitch, 'YXZ'); } else { hero.position.set(PL.x, H(PL.x, PL.y), PL.y); hero.rotation.set(0, -PL.a, 0); if (hero.children[0].position.y) hero.children[0].position.set(0, 0, 0); }
    const u = hero.userData, dd = Math.hypot(PL.x - (u.px ?? PL.x), PL.y - (u.py ?? PL.y)), mv = !car && dd > .004; u.px = PL.x; u.py = PL.y; u.mvT = mv ? .12 : (u.mvT || 0) - dt;
    if (u.rig) { u.spd = lerp(u.spd || 0, car ? 0 : dd / Math.max(dt, 1e-3), Math.min(1, dt * 6)); heroAnim(dt, u.spd); if (car) { car.brk = lerp(car.brk || 0, car.brake && car.v > .5 ? 1 : 0, Math.min(1, dt * 6)); ridePose(hero, (car.st || 0) * (.42 - .22 * clamp(car.v / 7, 0, 1)), car.v, car.brk, t); } }
    else { animPed(hero, PL.ph || 0, u.mvT > 0); if (car) { u.arms[0].rotation.z = .9; u.arms[1].rotation.z = .9; } }
  }

  const sp = car ? Math.abs(car.v) : 0; const tf = 68 + Math.min(16, sp * .5); vfov = lerp(vfov, tf, dt * 2); if (Math.abs(camera.fov - vfov) > .05) { camera.fov = vfov; camera.updateProjectionMatrix(); }
  // time of day
  const hr = S.t / 60 % 24; const nightK = hr < 6 ? 1 : hr < 8 ? 1 - (hr - 6) / 2 : hr < 18.5 ? 0 : hr < 21 ? (hr - 18.5) / 2.5 : 1;
  const duskK = Math.max(0, 1 - Math.abs(hr - 19.3) / 1.6) * .8 + Math.max(0, 1 - Math.abs(hr - 7) / 1.2) * .6;
  const sunA = (hr - 6) / 13 * Math.PI, sunS = Math.sin(sunA);
  // the sun stays fairly low all day: long shadows model the streets
  const sdx = -Math.cos(sunA) * .85, sdz = .56, sdy = .13 + .62 * Math.max(0, sunS), sl = Math.hypot(sdx, sdy, sdz);
  { const tex = 2 * SR / sun.shadow.mapSize.x, ah = SR * .55, cx = Math.round((tx + Math.cos(yaw) * ah) / tex) * tex, cz = Math.round((tz + Math.sin(yaw) * ah) / tex) * tex; // snap to shadow texels: no shimmering edges
    sun.target.position.set(cx,H(cx,cz),cz);sun.position.set(cx+sdx/sl*400,H(cx,cz)+sdy/sl*400,cz+sdz/sl*400); }
  sun.intensity = 5 * (1 - nightK) + .85 * nightK; sun.color.set('#ffedd2').lerp(LC.gold, Math.min(1, duskK * 1.15)).lerp(LC.moon, nightK * nightK); // moonlight at night
  renderer.toneMappingExposure = .94 + nightK * .42;
  hemi.intensity = .85 - .05 * nightK; hemi.color.set('#efe9de').lerp(LC.duskHemi, duskK * .8).lerp(LC.nightHemi, nightK);
  const fogC = DAY_FOG.clone().lerp(DUSK, duskK * .8).lerp(NIGHT, nightK);
  scene.fog.color.copy(fogC); const U = skyMat.uniforms; U.hor.value.copy(fogC); U.top.value.copy(DAY_SKY).lerp(LC.duskTop, Math.min(1, duskK * .95)).lerp(new THREE.Color('#030714'), nightK);
  U.sunDir.value.set(sdx, Math.min(sdy, sunS * 2.4 + .1), sdz).normalize(); U.night.value = nightK; U.time.value = t; U.sunCol.value.set('#fff0d2').lerp(LC.gold, Math.min(1, duskK * 1.2));
  U.cloudCol.value.set('#ffffff').lerp(LC.duskCloud, Math.min(1, duskK * 1.05)).lerp(new THREE.Color('#1a2038'), nightK);
  { const d = U.sunDir.value, s = U.sunCol.value, k = (1 - nightK) * (.55 + duskK * .9); Object.assign(LK.sunDir.value, { x: d.x, y: d.y, z: d.z }); Object.assign(LK.sunCol.value, { x: s.r * k, y: s.g * k, z: s.b * k });
    Object.assign(LK.haze.value, { x: (LITE ? .0005 : .00055) * (1 + duskK * .5 + nightK * .9), y: .011, z: ey - H(tx, tz) }); LK.time.value = t % 3600; LK.night.value = nightK; LK.wet.value = clamp(.16 + duskK * .35 + nightK * 1.1, 0, 1); nightGlow = clamp(nightK * 1.7, 0, 1); }
  hillMat.color.copy(new THREE.Color('#5f7656').lerp(fogC, .38).multiplyScalar(1 - nightK * .8));
  if (FP.towerLamp) FP.towerLamp.color.setScalar(0).setRGB(1, .15, .1).multiplyScalar(nightK > .2 && (t % 1.6) < .8 ? 4 : .6);
  scene.environmentIntensity = .74 - .32 * nightK; heroL.intensity = nightK * (car?.mine?2.4:8); heroL.position.set(tx+1.5,H(tx,tz)+4,tz+1); CM.head.emissiveIntensity = .4 + nightK * 4; CM.tail.emissiveIntensity = .3 + nightK * 2.5;
  if (nightK > .2) M.lamp.color.setRGB(9, 6, 2.8).multiplyScalar(nightK); else M.lamp.color.set('#9a9a8a');
  { const g = look.grade, d = clamp(duskK, 0, 1); drawOpts.ssr = true; drawOpts.bloom = .055 + nightK * .075 + d * .02; look.bloomTh = 1.5 - nightK * .75; drawOpts.rays = (1 - nightK) * (.28 + d * .75); g.uSunC.value.setFromColor(U.sunCol.value);
    g.uSh.value.set(.985 - .08 * nightK, 1, 1.03 + .14 * nightK); g.uHi.value.set(1.035 + .03 * d, 1, .955 - .03 * d + .05 * nightK); g.uSat.value = 1.13 + .08 * d; g.uCon.value = .2; g.uVig.value = .34 + .1 * nightK; }
  updEnv(Math.abs(hr - (FP.envHr ?? -9)) > (hr > 17 && hr < 21.5 ? .3 : 1.5) && (FP.envHr = hr, true));
  headL.intensity = car && car.kind !== 'scooter' && nightK > .2 ? (car.mine?46:60) * nightK : 0;
  if (headL.intensity) { const fx = Math.cos(car.a), fz = Math.sin(car.a); headL.position.set(car.x+fx*2,H(car.x,car.y)+1,car.y+fz*2);headL.target.position.set(car.x+fx*30,H(car.x+fx*30,car.y+fz*30),car.y+fz*30); }
  sky.position.copy(camera.position); hills.position.set(ex, 0, ez); ground.position.set(Math.round(ex / 96) * 96, 0, Math.round(ez / 96) * 96);
  FP.streets.update(tx,tz,nightK);FP.updateTrees(tx,tz);flightGround.update(tx,tz);updChunks(ex,ez);FP.warm=false;
  glows.begin();
  const lampK = Q.hi ? 1 : .22; // without the HDR picture bright pools would clip
  if (nightGlow > .05 && FP.nearLamps) for (const p of FP.nearLamps) { glows.halo(p[0], p[1], p[2], 2.6, 1.25 * nightGlow, .78 * nightGlow, .34 * nightGlow); glows.pool(p[3], p[4], p[5], 0, 10.5, 10.5, p[6], p[7], 8.5 * nightGlow * lampK, 5.4 * nightGlow * lampK, 2.5 * nightGlow * lampK, false); }
  syncEntities(t, dt); glows.end(); syncMarkers(markerList(), t); syncRoute();
  cross.style.display = locked ? 'block' : 'none';
  draw(scene, camera); if (FP.inside) { drawCabin ||= makeCabin(); car.wheelAngle=.49*(car.st||0); drawCabin(renderer,car,vw/vh,nightK); } adapt(dt);
};
addEventListener('keydown', e => { if (e.key.toLowerCase() === 'c' && PL && PL.car && PL.car.mine && !INT && !modal && e.target.tagName !== 'INPUT') FP.cabin=!FP.cabin; });
addEventListener('keydown', e => { if (e.key.toLowerCase() === 'v' && e.target.tagName !== 'INPUT' && PL && !INT && !modal) FP.toggle(); });

/* =====================================================================
   Interior photo shoot in 3D: first-person view through a viewfinder.
   Layout, furniture, clutter and switches come from INT (genInterior).
   ===================================================================== */
const IH = 2.8, EYE = 1.55;
let iscene = null, iref = null, iLights = [], clutterMeshes = new Map(), ownerMesh = null, winMats = [], lampMats = [];
const icam = new THREE.PerspectiveCamera(78, 1, .05, 60);
FP.ifov = 78;
function plankTex(base, alt) {
  return canvasTex(256, 256, (g, w, h) => {
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? base : alt; g.fillRect(0, i * 32, w, 32); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, i * 32, w, 1.5); const off = (i * 97) % 256; g.fillRect(off, i * 32, 1.5, 32); }
    for (let k = 0; k < 400; k++) { g.fillStyle = `rgba(60,35,15,${rnd() * .08})`; g.fillRect(rnd() * w, rnd() * h, 6 + rnd() * 30, 1); }
  });
}
function tileTex(base, grout) { return canvasTex(256, 256, (g, w, h) => { g.fillStyle = grout; g.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = base; g.fillRect(i * 64 + 2, j * 64 + 2, 60, 60); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(i * 64 + 4, j * 64 + 4, 56, 10); } }); }
const FLOOR = { living: () => plankTex('#b88a5c', '#a97c50'), bed: () => plankTex('#c39a6c', '#b58d60'), hall: () => plankTex('#a77c52', '#9a7149'), kitchen: () => tileTex('#e6e1d8', '#b9b2a6'), kitchenette: () => tileTex('#e6e1d8', '#b9b2a6'), bath: () => tileTex('#dfe8ee', '#a9b6bf'), balcony: () => tileTex('#b4aca2', '#8f877e') };
const S_ = c => mat(c);
const gloss = (c, r = .35, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
function bx(w, h, d, m, x, y, z, p, cast = true) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; p.add(o); return o; }
function cy(r, h, m, x, y, z, p, seg = 16) { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m); o.position.set(x, y, z); p.add(o); return o; }
function backSide(f) { const r = f.room, t = f.y - r.y, b = r.y + r.h - (f.y + f.h), l = f.x - r.x, rt = r.x + r.w - (f.x + f.w); const m = Math.min(t, b, l, rt); return m === t ? 0 : m === b ? Math.PI : m === l ? Math.PI / 2 : -Math.PI / 2; }
function furniture(f) {
  const g = new THREE.Group(), rot = backSide(f), side = Math.abs(Math.sin(rot)) > .5;
  const W = side ? f.h : f.w, D = side ? f.w : f.h, c = S_(f.col), wood = S_('#7a5536'), dark = S_('#2b2b2e');
  g.position.set(f.x + f.w / 2, 0, f.y + f.h / 2); g.rotation.y = rot;
  const back = -D / 2;
  switch (f.lab) {
    case 'ковёр': { const rug = bx(W, .015, D, S_(f.col), 0, .008, 0, g, false); bx(W - .2, .017, D - .2, S_(shade(f.col, .85)), 0, .009, 0, g, false); break; }
    case 'диван': case 'кресло': {
      const leg = S_('#3a2a1c'); for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(.06, .1, .06, leg, sx * (W / 2 - .1), .05, sz * (D / 2 - .1), g);
      bx(W, .22, D, c, 0, .21, 0, g); const cush = S_(shade(f.col, 1.08)); const n = f.lab === 'диван' ? 3 : 1;
      for (let i = 0; i < n; i++) bx((W - .4) / n - .03, .12, D - .3, cush, -W / 2 + .2 + (i + .5) * (W - .4) / n, .38, .08, g);
      bx(W, .42, .22, c, 0, .53, back + .11, g); for (const sx of [-1, 1]) bx(.2, .34, D, c, sx * (W / 2 - .1), .4, 0, g);
      if (f.lab === 'диван') { bx(.38, .3, .12, S_('#d9c7a3'), -W / 2 + .5, .52, back + .3, g).rotation.z = .15; bx(.38, .3, .12, S_('#c25b4a'), W / 2 - .5, .52, back + .3, g).rotation.z = -.15; }
      break;
    }
    case 'стол': {
      const top = f.room.k === 'living' ? gloss('#6b4a30', .45) : S_('#c8a77f'); const h = f.room.k === 'living' ? .42 : .75;
      bx(W, .04, D, top, 0, h, 0, g); for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(.05, h, .05, wood, sx * (W / 2 - .07), h / 2, sz * (D / 2 - .07), g);
      if (f.room.k !== 'living') for (const sz of [-1, 1]) { const ch = new THREE.Group(); ch.position.set(0, 0, sz * (D / 2 + .3)); g.add(ch); bx(.42, .04, .42, S_('#e6dccb'), 0, .45, 0, ch); bx(.42, .45, .04, S_('#e6dccb'), 0, .7, sz * .2, ch); for (const a of [-1, 1]) for (const b of [-1, 1]) bx(.03, .45, .03, wood, a * .18, .22, b * .18, ch); }
      else { cy(.07, .12, S_('#e8e2d6'), .15, h + .08, 0, g); cy(.12, .02, S_('#c9a15b'), -.2, h + .03, .05, g); }
      break;
    }
    case 'ТВ': { bx(W * .9, .45, D * .7, S_('#d8d2c8'), 0, .225, back + D * .35, g); const tv = bx(Math.min(1.4, W * .9), .78, .05, gloss('#0b0c10', .15, .4), 0, .95, back + .12, g); bx(.3, .02, .18, dark, 0, .46, back + .15, g); break; }
    case 'кухня': case 'столешница': {
      const body = gloss('#f1eee8', .5), stone = gloss('#3a3c40', .3);
      bx(W, .86, D, body, 0, .43, 0, g); bx(W + .02, .04, D + .02, stone, 0, .88, 0, g); bx(W, .1, .05, S_('#1f1f22'), 0, .05, D / 2, g);
      for (let x = -W / 2 + .3; x < W / 2; x += .6) { bx(.01, .8, .01, S_('#d0ccc4'), x + .3, .44, D / 2 + .005, g); bx(.15, .02, .02, gloss('#b9bcc0', .2, 1), x, .78, D / 2 + .02, g); }
      bx(W, .7, .35, body, 0, 1.85, back + .175, g); bx(W, .55, .02, gloss('#e9e4da', .2), 0, 1.2, back + .01, g);
      bx(.6, .015, .5, gloss('#111', .2), -W / 2 + .5, .905, 0, g); bx(.5, .03, .4, gloss('#c3c7cc', .25, 1), W / 2 - .45, .9, 0, g); cy(.015, .25, gloss('#c3c7cc', .2, 1), W / 2 - .45, 1.0, back + .12, g);
      break;
    }
    case 'холодильник': { bx(W * .95, 1.85, D * .95, gloss('#d7dbe0', .3, .6), 0, .925, 0, g); bx(W * .95, .01, .01, dark, 0, 1.25, D * .475, g); bx(.03, .5, .04, gloss('#999', .2, 1), W * .35, 1.5, D * .48, g); break; }
    case 'кровать': {
      bx(W, .3, D, wood, 0, .15, 0, g); bx(W - .06, .24, D - .08, S_('#f4f1ec'), 0, .42, .02, g);
      bx(W + .02, .06, D * .62, S_(['#8fa3c7', '#b5a28a', '#7f9a85', '#c9b7c9'][(f.x * 10 | 0) % 4]), 0, .56, D * .19, g);
      for (const sx of [-1, 1]) bx(W / 2 - .15, .14, .4, S_('#ffffff'), sx * W / 4, .6, back + .3, g);
      bx(W + .1, 1.0, .08, S_('#5b4330'), 0, .5, back, g); break;
    }
    case '': {
      if (f.room.k === 'balcony' && f.col === '#5d7a52') { cy(.18, .35, S_('#b5643c'), 0, .175, 0, g); const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(.32, 1), S_('#4f7d3a')); leaf.position.y = .6; g.add(leaf); }
      else if (f.room.k === 'balcony') { cy(.3, .03, S_('#8b6a4a'), 0, .7, 0, g); cy(.03, .7, S_('#333'), 0, .35, 0, g); }
      else { bx(W, .5, D, wood, 0, .25, 0, g); cy(.05, .25, S_('#e8e2d6'), 0, .62, 0, g); const sh = new THREE.Mesh(new THREE.CylinderGeometry(.1, .15, .18, 16, 1, true), new THREE.MeshStandardMaterial({ color: '#f7efd9', emissive: '#ffcf80', emissiveIntensity: .2, side: THREE.DoubleSide })); sh.position.y = .82; g.add(sh); lampMats.push({ m: sh.material, room: f.room }); }
      break;
    }
    case 'шкаф': { bx(W, 2.1, D, S_('#b58e63'), 0, 1.05, 0, g); bx(.01, 2.0, .01, dark, 0, 1.05, D / 2 + .005, g); for (const sx of [-1, 1]) bx(.02, .3, .03, gloss('#c9c9c9', .2, 1), sx * .08, 1.1, D / 2 + .02, g); break; }
    case 'ванна': { bx(W, .55, D, gloss('#ffffff', .15), 0, .275, 0, g); bx(W - .16, .02, D - .16, gloss('#bcd9e6', .05), 0, .5, 0, g); cy(.02, .3, gloss('#c3c7cc', .2, 1), 0, .7, back + .05, g); bx(W, 1.5, .02, gloss('#e4eef3', .3), 0, 1.3, back - .01, g); break; }
    case 'унитаз': { cy(.17, .4, gloss('#ffffff', .15), 0, .2, .05, g, 20); bx(.4, .35, .18, gloss('#ffffff', .15), 0, .6, back + .09, g); cy(.19, .03, gloss('#f2f2f2', .2), 0, .42, .05, g, 20); break; }
    case 'раковина': { bx(W, .8, D, S_('#e9e4dc'), 0, .4, 0, g); const b = cy(.2, .1, gloss('#ffffff', .1), 0, .85, 0, g, 20); bx(W * .9, .7, .02, new THREE.MeshStandardMaterial({ color: '#dfe7ec', metalness: 1, roughness: .02 }), 0, 1.5, back + .01, g); cy(.015, .2, gloss('#c3c7cc', .2, 1), 0, .95, back + .08, g); break; }
    default: bx(W, .6, D, c, 0, .3, 0, g);
  }
  return g;
}
function clutterModel(c) {
  const g = new THREE.Group(); g.position.set(c.x, 0, c.y); g.rotation.y = c.x * 3.1;
  const m = S_(c.col);
  if (c.n === 'одежда') { for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(.2, 10, 8), S_(['#c44d4d', '#3f5f9f', '#e0d6c4'][i])); s.scale.set(1.3, .3, .9); s.position.set(i * .15 - .15, .06 + i * .05, (i % 2) * .12); g.add(s); } }
  else if (c.n === 'коробка') { bx(.5, .4, .4, S_('#b0824a'), 0, .2, 0, g); bx(.52, .02, .08, S_('#d8c08e'), 0, .41, 0, g); }
  else if (c.n === 'посуда') { for (let i = 0; i < 5; i++) cy(.13, .025, S_('#f4f4f4'), 0, .02 + i * .03, 0, g, 18); cy(.05, .1, S_('#3d6fb6'), .25, .05, .05, g); }
  else if (c.n === 'бутылки') { for (let i = 0; i < 3; i++) { cy(.04, .25, gloss('#2f7a3f', .1), i * .1 - .1, .125, (i % 2) * .08, g, 10); cy(.015, .08, gloss('#2f7a3f', .1), i * .1 - .1, .29, (i % 2) * .08, g, 8); } }
  else if (c.n === 'пакет') { const b = bx(.4, .45, .22, S_('#e8e0c8'), 0, .225, 0, g); b.rotation.z = .08; }
  else { for (let i = 0; i < 4; i++) bx(.12, .12, .12, S_(['#e0b22c', '#d0433a', '#3b7dd8', '#4aa35a'][i]), (i % 2) * .18, .06 + (i > 1 ? .12 : 0), (i > 1 ? .05 : 0), g); const ball = new THREE.Mesh(new THREE.SphereGeometry(.1, 12, 10), S_('#d0433a')); ball.position.set(-.25, .1, .1); g.add(ball); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
function buildReferenceFlat(I) {
  const target = iscene; FP.flatReady = false;
  target.add(new THREE.AmbientLight('#fff7ef', .9));
  const sun = new THREE.DirectionalLight('#fffbf4', .83); sun.position.set(-3,6,-5);target.add(sun);FP.iSun=null;
  // Unobtrusive geometry while the full textured model is downloaded; also a usable fallback.
  const placeholder = new THREE.Group(); target.add(placeholder);
  for (const r of I.rooms) {
    const floor= new THREE.Mesh(new THREE.PlaneGeometry(r.w,r.h),mat('#c8a77c'));floor.rotation.x=-Math.PI/2;floor.position.set(r.x+r.w/2,-.01,r.y+r.h/2);placeholder.add(floor);
    const L = new THREE.PointLight('#fff4e5',8,Math.max(r.w,r.h)*2.5,1.6);L.position.set(r.x+r.w/2,2.1,r.y+r.h/2);target.add(L);iLights.push({r,L,lamp:{emissiveIntensity:0}});
  }
  for(const [x0,z0,x1,z1] of I.walls){const L=Math.hypot(x1-x0,z1-z0),wall=bx(L,2.7,.1,mat('#eee8dc'),(x0+x1)/2,1.35,(z0+z1)/2,placeholder);wall.rotation.y=-Math.atan2(z1-z0,x1-x0);}
  FP.flatPromise = new Promise(resolve=>new GLTFLoader().load(I.tour?.file||'models/ateni-18g.glb',gl=>{
    if (iref !== I || iscene !== target) return resolve(false);
    target.remove(placeholder);gl.scene.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=true;}});target.add(gl.scene);FP.flatReady=true;resolve(true);
  },undefined,e=>{I.loadFailed=true;console.warn('Ateni model unavailable',e);resolve(false);}));
}
function buildInterior(I) {
  disposeInterior(); iref = I; iscene = new THREE.Scene(); iscene.environment = scene.environment; iscene.environmentIntensity = .25; iscene.background = new THREE.Color('#1a1d24');
  iLights = []; clutterMeshes = new Map(); winMats = []; lampMats = [];
  iscene.add(new THREE.HemisphereLight('#fff6ea', '#6b5a48', .35)); FP.iHemi = iscene.children[0];
  FP.iSun = null;
  if (I.custom === 'ateni-reference') { buildReferenceFlat(I); ownerMesh = realPerson({skin:'#e0ac7e',shirt:'#7a5c3e',pants:'#333333',hair:'#555555',female:I.lead.owner.fem});iscene.add(ownerMesh); return; }
  if (I.custom === 'ateni') { buildAteni(I); ownerMesh = pedModel({ skin: '#e0ac7e', shirt: '#7a5c3e', pants: '#333', hair: '#555', ph: .3 }, { jacket: '#7a5c3e', female: true }); iscene.add(ownerMesh); return; }
  const wallM = S_('#eee8de'), ceilM = S_('#f7f5f0');
  for (const r of I.rooms) {
    const t = FLOOR[r.k](); t.repeat.set(r.w / 2.2, r.h / 2.2);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(r.w, r.h), new THREE.MeshStandardMaterial({ map: t, roughness: r.k === 'bath' || r.k === 'kitchen' ? .25 : .6 }));
    fl.rotation.x = -Math.PI / 2; fl.position.set(r.x + r.w / 2, 0, r.y + r.h / 2); fl.receiveShadow = true; iscene.add(fl);
    if (r.k !== 'balcony') { const ce = new THREE.Mesh(new THREE.PlaneGeometry(r.w, r.h), ceilM); ce.rotation.x = Math.PI / 2; ce.position.set(r.x + r.w / 2, IH, r.y + r.h / 2); iscene.add(ce); }
    // ceiling lamp + light
    const lamp = new THREE.MeshStandardMaterial({ color: '#fffaf0', emissive: '#ffe2b0', emissiveIntensity: 0 });
    if (r.k !== 'balcony') { const s = new THREE.Mesh(new THREE.SphereGeometry(.16, 16, 10), lamp); s.position.set(r.x + r.w / 2, IH - .25, r.y + r.h / 2); iscene.add(s); cy(.01, .1, S_('#333'), r.x + r.w / 2, IH - .05, r.y + r.h / 2, iscene); }
    const L = new THREE.PointLight('#ffe9c8', 0, Math.max(r.w, r.h) * 2.2, 1.6); L.position.set(r.x + r.w / 2, IH - .4, r.y + r.h / 2); iscene.add(L);
    iLights.push({ r, L, lamp });
    // window on the outer wall
    if (r.k !== 'hall' && r.k !== 'balcony') {
      const wz = r.top ? r.y + .07 : r.y + r.h - .07, ww = r.w * .4, wx = r.x + r.w / 2, face = r.top ? 1 : -1;
      const gm = new THREE.MeshStandardMaterial({ color: '#cfe6ff', emissive: '#cfe6ff', emissiveIntensity: 1 });
      winMats.push(gm);
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(ww, 1.4), gm); gl.position.set(wx, 1.55, wz); if (!r.top) gl.rotation.y = Math.PI; iscene.add(gl);
      const fr = S_('#ffffff'); bx(ww + .12, .08, .1, fr, wx, .82, wz + face * .02, iscene); bx(ww + .12, .06, .08, fr, wx, 2.27, wz, iscene); for (const s of [-1, 0, 1]) bx(.06, 1.45, .08, fr, wx + s * ww / 2, 1.55, wz, iscene);
      bx(ww + .3, .04, .25, S_('#f2efe9'), wx, .8, wz + face * .12, iscene);
      for (const s of [-1, 1]) bx(.25, 2.3, .06, S_(r.k === 'bed' ? '#9fb3c8' : '#e7dcc8'), wx + s * (ww / 2 + .28), 1.3, wz + face * .1, iscene);
    }
  }
  // walls with lintels over doorways
  for (const [x0, y0, x1, y1] of I.walls) {
    const L = Math.hypot(x1 - x0, y1 - y0); if (L < .01) continue;
    const w = new THREE.Mesh(new THREE.BoxGeometry(L + .12, IH, .12), wallM); w.position.set((x0 + x1) / 2, IH / 2, (y0 + y1) / 2); w.rotation.y = -Math.atan2(y1 - y0, x1 - x0); w.castShadow = w.receiveShadow = true; iscene.add(w);
    const sk = new THREE.Mesh(new THREE.BoxGeometry(L + .14, .08, .14), S_('#ffffff')); sk.position.set(w.position.x, .04, w.position.z); sk.rotation.y = w.rotation.y; iscene.add(sk);
  }
  for (const r of I.rooms) if (r.door && !r.door.open) { bx(1, IH - 2.1, .12, wallM, r.door.x, (IH + 2.1) / 2, r.door.y, iscene); for (const s of [-1, 1]) bx(.06, 2.1, .16, S_('#ffffff'), r.door.x + s * .5, 1.05, r.door.y, iscene); bx(1.06, .06, .16, S_('#ffffff'), r.door.x, 2.1, r.door.y, iscene); }
  // entrance: wall gap on the left between z 4.6 and 5.8, with a door leaf
  bx(.12, IH - 2.1, 1.2, wallM, 0, (IH + 2.1) / 2, 5.2, iscene); bx(.06, 2.08, 1.0, S_('#5a3b26'), -.02, 1.04, 5.2, iscene); bx(.04, .04, .15, gloss('#d4b46a', .2, 1), .05, 1.0, 5.55, iscene);
  // balcony railing
  const bal = I.rooms.find(r => r.k === 'balcony');
  if (bal) { const dx = bal.x + bal.w / 2; bx(1.2, IH - 2.2, .12, wallM, dx, (IH + 2.2) / 2, 0, iscene); for (const sd of [-1, 1]) bx(.06, 2.2, .14, S_('#ffffff'), dx + sd * .6, 1.1, 0, iscene); bx(1.26, .06, .14, S_('#ffffff'), dx, 2.2, 0, iscene);
    bx(bal.w, 1, .05, new THREE.MeshStandardMaterial({ color: '#cfe0ea', transparent: true, opacity: .35, roughness: .05 }), bal.x + bal.w / 2, .5, bal.y + .03, iscene); bx(bal.w, .05, .08, gloss('#444', .4, .8), bal.x + bal.w / 2, 1.02, bal.y + .03, iscene); }
  // furniture, art, switches
  for (const f of I.furn) iscene.add(furniture(f));
  const lv = I.rooms.find(r => r.k === 'living'); if (lv) { const art = bx(1.1, .7, .03, S_('#ffffff'), lv.x + lv.w * .5, 1.65, lv.y + lv.h - .08, iscene); bx(1, .6, .035, S_('#c96f4a'), lv.x + lv.w * .5, 1.65, lv.y + lv.h - .08, iscene); }
  for (const r of I.rooms) if (r.sw) { const m = new THREE.MeshStandardMaterial({ color: '#f4f4f2', emissive: '#ffd34d', emissiveIntensity: 0 }); bx(.09, .12, .03, m, r.sw.x, 1.2, r.door.y + (r.top ? -.07 : .07), iscene, false); r.swMesh = m; }
  ownerMesh = pedModel({ skin: '#e0ac7e', shirt: '#7a5c3e', pants: '#333', hair: '#555', ph: .3 }, { jacket: '#7a5c3e', female: hash(I.lead.id.length) < .5 }); iscene.add(ownerMesh);
}
/* ---------------------------------------------------------------------
   o15181 · 18g Ateni Street, Vake — rebuilt one-to-one from the listing
   photos and walk-through video. Plan metres: x along the long room
   (kitchen window x=0 → hall door x=13), y across (y=0 street side).
   --------------------------------------------------------------------- */
const ATX = {};
function atTex() {
  if (ATX.ok) return ATX; ATX.ok = 1;
  const R = (a, b) => a + rnd() * (b - a);
  // light oak strip parquet, staggered 7 cm planks, varnished
  ATX.oak = canvasTex(512, 512, (g, w, h) => {
    const rows = 16, rh = h / rows;
    for (let i = 0; i < rows; i++) { let x = -R(0, 200); while (x < w) { const L = R(150, 260), t = R(-12, 12); g.fillStyle = `rgb(${214 + t},${168 + t},${112 + t * .8})`; g.fillRect(x, i * rh, L, rh); for (let k = 0; k < 7; k++) { g.fillStyle = `rgba(150,100,55,${R(.04, .12)})`; g.fillRect(x, i * rh + R(1, rh - 2), L, R(.6, 1.6)); } g.fillStyle = 'rgba(90,60,30,.35)'; g.fillRect(x, i * rh, 1.2, rh); x += L; } g.fillStyle = 'rgba(90,60,30,.3)'; g.fillRect(0, i * rh, w, 1); }
  });
  // large light porcelain tiles (kitchen), grey stone (bath)
  const big = (base, vein, n) => canvasTex(512, 512, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(${vein},${R(.02, .06)})`; g.beginPath(); g.arc(R(0, w), R(0, h), R(2, 14), 0, 7); g.fill(); } g.fillStyle = 'rgba(120,115,110,.5)'; for (let i = 0; i <= n; i++) { g.fillRect(i * w / n - 1, 0, 2, h); g.fillRect(0, i * h / n - 1, w, 2); } });
  ATX.tile = big('#e7e5e1', '150,148,140', 2); ATX.stone = big('#cdc8c0', '120,112,100', 2); ATX.stoneW = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#d2cdc5'; g.fillRect(0, 0, w, h); for (let k = 0; k < 2500; k++) { g.fillStyle = `rgba(110,104,96,${R(.015, .04)})`; g.fillRect(R(0, w), R(0, h), R(1, 5), R(1, 5)); } g.fillStyle = 'rgba(150,145,138,.6)'; g.fillRect(0, h / 2 - 1, w, 2); g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h); });
  // blue-grey distressed "old tiles" wallpaper with rust — the accent walls of both bedrooms
  ATX.paper = canvasTex(512, 512, (g, w, h) => {
    const n = 4, s = w / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const t = R(-14, 14); g.fillStyle = `rgb(${128 + t},${146 + t},${158 + t})`; g.fillRect(i * s, j * s, s, s); for (let k = 0; k < 60; k++) { const c = rnd(); g.fillStyle = c < .45 ? `rgba(225,228,226,${R(.2, .5)})` : c < .75 ? `rgba(70,88,104,${R(.2, .45)})` : `rgba(120,78,52,${R(.2, .5)})`; g.beginPath(); g.ellipse(i * s + R(0, s), j * s + R(0, s), R(3, 26), R(2, 14), R(0, 3), 0, 7); g.fill(); } g.fillStyle = 'rgba(40,50,60,.35)'; g.fillRect(i * s, j * s, s, 2); g.fillRect(i * s, j * s, 2, s); }
  });
  ATX.zebra = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f4f2ee'; g.fillRect(0, 0, w, h); g.fillStyle = '#121214'; for (let i = 0; i < 13; i++) { const y0 = i * 40 + R(-6, 6); g.beginPath(); g.moveTo(0, y0); for (let x = 0; x <= w; x += 16) g.lineTo(x, y0 + Math.sin(x / 60 + i) * 14 + Math.sin(x / 23 + i * 2) * 5); for (let x = w; x >= 0; x -= 16) g.lineTo(x, y0 + 12 + R(4, 16) + Math.sin(x / 50 + i * 1.7) * 10); g.closePath(); g.fill(); } });
  ATX.dots = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#8d9096'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8e8ea'; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.beginPath(); g.arc(i * 16 + (j % 2) * 8 + 4, j * 16 + 8, 2.4, 0, 7); g.fill(); } });
  ATX.curtY = canvasTex(256, 256, (g, w, h) => { for (let x = 0; x < w; x++) { const f = .5 + .5 * Math.sin(x / 9); g.fillStyle = `rgb(${190 + 50 * f},${160 + 50 * f},${40 + 30 * f})`; g.fillRect(x, 0, 1, h); } for (let k = 0; k < 120; k++) { g.fillStyle = `rgba(110,120,40,${R(.1, .3)})`; g.fillRect(R(0, w), R(0, h), R(2, 6), R(10, 40)); } });
  const art = (bg, f) => canvasTex(256, 256, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); f(g, w, h); }, false);
  ATX.panther = art('#0c0c0e', (g, w, h) => { g.strokeStyle = 'rgba(235,235,235,.85)'; g.lineWidth = 1.2; for (let k = 0; k < 140; k++) { const a = R(0, 6.3), r = R(30, 95); g.beginPath(); g.moveTo(128 + Math.cos(a) * r * 1.4, 128 + Math.sin(a) * r * .7); g.lineTo(128 + Math.cos(a) * (r - 18) * 1.4, 128 + Math.sin(a) * (r - 18) * .7); g.stroke(); } g.fillStyle = '#f2f2f2'; for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(128 + sx * 34, 112, 12, 6, sx * .3, 0, 7); g.fill(); } g.beginPath(); g.moveTo(118, 150); g.lineTo(138, 150); g.lineTo(128, 162); g.fill(); });
  ATX.birch = art('#f3f3f1', (g, w, h) => { for (let i = 0; i < 9; i++) { const x = R(10, 240), bw = R(5, 13); g.fillStyle = '#e9e9e6'; g.fillRect(x, 0, bw, h); for (let k = 0; k < 14; k++) { g.fillStyle = '#2a2a2a'; g.fillRect(x, R(0, h), bw * R(.3, 1), R(2, 5)); } } g.fillStyle = 'rgba(90,90,90,.25)'; g.fillRect(0, 200, w, 56); });
  ATX.houses = art('#e8dcc4', (g, w, h) => { const c = ['#c98d5a', '#7fa0b8', '#d9c27e', '#a45a4a', '#8fae86']; for (let i = 0; i < 6; i++) { g.fillStyle = c[i % 5]; const x = i * 42 + 4, hh = R(80, 150); g.fillRect(x, 256 - hh - 30, 38, hh); g.beginPath(); g.moveTo(x - 3, 256 - hh - 30); g.lineTo(x + 19, 256 - hh - 60); g.lineTo(x + 41, 256 - hh - 30); g.fill(); g.fillStyle = '#3d3a36'; for (let k = 0; k < 4; k++) g.fillRect(x + 8 + (k % 2) * 14, 256 - hh + 4 + (k >> 1) * 30 - 20, 8, 12); } g.fillStyle = '#b9ab90'; g.fillRect(0, 226, w, 30); });
  ATX.woman = art('#d9b24a', (g, w, h) => { g.fillStyle = '#f0e2c8'; g.beginPath(); g.ellipse(128, 120, 58, 80, 0, 0, 7); g.fill(); g.fillStyle = '#3e6e78'; for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(128 + sx * 24, 108, 11, 6, 0, 0, 7); g.fill(); } g.strokeStyle = '#8a5a3a'; g.lineWidth = 3; g.beginPath(); g.arc(128, 150, 16, .3, 2.8); g.stroke(); g.strokeStyle = '#2a2a2a'; g.lineWidth = 2; for (let k = 0; k < 30; k++) { g.beginPath(); g.moveTo(R(150, 250), R(60, 250)); g.lineTo(R(150, 250), R(60, 250)); g.stroke(); } });
  ATX.nude = art('#e9e3da', (g, w, h) => { g.fillStyle = '#a4562f'; g.fillRect(30, 30, 196, 196); g.fillStyle = '#e1a77c'; g.beginPath(); g.ellipse(128, 128, 40, 85, .4, 0, 7); g.fill(); g.fillStyle = '#7a3c1f'; g.beginPath(); g.ellipse(110, 70, 18, 22, 0, 0, 7); g.fill(); });
  ATX.sea = art('#e9c75a', (g, w, h) => { g.fillStyle = '#2f8fbf'; g.beginPath(); g.moveTo(0, 0); g.lineTo(140, 0); g.bezierCurveTo(90, 90, 170, 160, 100, 256); g.lineTo(0, 256); g.fill(); g.fillStyle = '#9fd8e6'; for (let k = 0; k < 40; k++) { g.beginPath(); g.arc(R(60, 150), R(0, 256), R(2, 6), 0, 7); g.fill(); } });
  ATX.land = art('#9db0b8', (g, w, h) => { g.fillStyle = '#6f8f5a'; g.fillRect(0, 150, w, 106); g.fillStyle = '#4c6a44'; for (let k = 0; k < 9; k++) { g.beginPath(); g.arc(R(0, w), 150, R(14, 30), Math.PI, 0); g.fill(); } });
  return ATX;
}
function buildAteni(I) {
  const T = atTex(), P = iscene, H = IH;
  const M = (c, r = .8, m = 0, x = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...x });
  const TM = (t, rx, ry, r = .6, x = {}) => { const q = t.clone(); q.needsUpdate = true; q.repeat.set(rx, ry); return new THREE.MeshStandardMaterial({ map: q, roughness: r, ...x }); };
  const white = M('#f6f5f2', .9), trim = M('#ffffff', .6), chrome = M('#c9ccd0', .18, 1), blackM = M('#111214', .5), glass = M('#d6e6ec', .05, 0, { transparent: true, opacity: .28 });
  const G = (x, z, ry = 0, par = P) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; par.add(g); return g; };
  const B = (g, w, h, d, m, x, y, z, cast = true) => bx(w, h, d, m, x, y, z, g, cast);
  const plane = (w, h, m, x, y, z, ry, rx = 0, p = P) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0, 'YXZ'); o.receiveShadow = true; p.add(o); return o; };
  // face of a wall: segment, which side (unit normal), a material, height band
  const face = (x0, y0, x1, y1, nx, ny, m, h0 = 0, h1 = H) => { const L = Math.hypot(x1 - x0, y1 - y0); return plane(L, h1 - h0, m, (x0 + x1) / 2 + nx * .062, (h0 + h1) / 2, (y0 + y1) / 2 + ny * .062, Math.atan2(nx, ny)); };
  // ---- floors & ceilings
  const floorM = { kitchen: TM(T.tile, 3.2, 2.8, .14), living: TM(T.oak, 3.8, 3.2, .32), bed: null, bath: TM(T.stone, 2, 1.7, .3), hall: TM(T.oak, 3.3, 1.1, .32), balcony: TM(T.tile, 1.5, .9, .5) };
  for (const r of I.rooms) {
    const m = r.k === 'bed' ? TM(T.oak, r.w / 1.2, r.h / 1.2, .32) : floorM[r.k];
    plane(r.w, r.h, m, r.x + r.w / 2, 0, r.y + r.h / 2, 0, -Math.PI / 2);
    if (r.k !== 'balcony') plane(r.w, r.h, M('#fbfaf7', .95), r.x + r.w / 2, H, r.y + r.h / 2, 0, Math.PI / 2);
  }
  // kitchen tiles run under the dining table, the oak starts at the sofa
  plane(1.0, 3.8, floorM.kitchen, 4.9, .001, 1.9, 0, -Math.PI / 2);
  // ---- walls (white, skirting), the balcony rail is glass and bars
  for (const [x0, y0, x1, y1, kind] of I.walls) {
    const L = Math.hypot(x1 - x0, y1 - y0), ang = -Math.atan2(y1 - y0, x1 - x0), cx_ = (x0 + x1) / 2, cz = (y0 + y1) / 2;
    if (kind === 'rail') {
      const g = G(cx_, cz, ang); B(g, L, .05, .05, M('#e9e9e6', .5), 0, 1.05, 0); for (let i = 0; i < 6; i++) B(g, L, .02, .02, M('#e9e9e6', .5), 0, .2 + i * .16, 0); B(g, L, 1, .01, M('#9aa3a6', .6, 0, { transparent: true, opacity: .25 }), 0, .55, -.03, false); continue;
    }
    const w = new THREE.Mesh(new THREE.BoxGeometry(L + .12, H, .12), white); w.position.set(cx_, H / 2, cz); w.rotation.y = ang; w.castShadow = w.receiveShadow = true; P.add(w);
    const sk = new THREE.Mesh(new THREE.BoxGeometry(L + .13, .07, .135), trim); sk.position.set(cx_, .035, cz); sk.rotation.y = ang; P.add(sk);
  }
  // ceiling bulkhead around the long room, with recessed square lights (as in the photos)
  for (const [x, z, w, d] of [[4.5, .2, 9, .4], [4.5, 3.6, 9, .4], [.2, 1.9, .4, 3.8], [8.8, 1.25, .4, 2.5]]) B(P, w, .22, d, white, x, H - .11, z, false);
  const recessed = []; const sq = (x, z) => { const m = M('#ffffff', .4, 0, { emissive: '#fff3dc', emissiveIntensity: 0 }); B(P, .18, .01, .18, m, x, H - .225, z, false); recessed.push(m); return m; };
  sq(2.2, .2); sq(6.6, .2); sq(2.2, 3.6); sq(6.6, 3.6);
  // ---- accent walls: wallpaper in both bedrooms (the shared wall), grey stone in the bathroom
  face(4.8, 3.8, 4.8, 7, -1, 0, TM(T.paper, 3.2 / 2, H / 2, .85));
  face(4.8, 3.8, 4.8, 7, 1, 0, TM(T.paper, 3.2 / 2, H / 2, .85));
  const st = TM(T.stoneW, 1, 1.2, .3);
  face(9, 3.8, 9, 6.2, 1, 0, st); face(11.4, 3.8, 11.4, 6.2, -1, 0, st); face(9, 6.2, 11.4, 6.2, 0, -1, st); face(9, 3.8, 9.8, 3.8, 0, 1, st); face(10.6, 3.8, 11.4, 3.8, 0, 1, st);
  // kitchen splashback: white glass
  face(.1, 0, 2, 0, 0, 1, M('#f4f6f6', .08), .9, 1.5);
  // ---- doors: frame, lintel, leaf (open angle)
  const door = (x0, y0, x1, y1, leafM, open, inward, opt = {}) => {
    const L = Math.hypot(x1 - x0, y1 - y0), ang = -Math.atan2(y1 - y0, x1 - x0), g = G((x0 + x1) / 2, (y0 + y1) / 2, ang);
    B(g, L, H - 2.1, .12, white, 0, (H + 2.1) / 2, 0); for (const s of [-1, 1]) B(g, .06, 2.1, .16, trim, s * (L / 2 - .03), 1.05, 0); B(g, L, .06, .16, trim, 0, 2.08, 0);
    if (opt.slide) { B(g, L * .9, 2.02, .03, leafM, -L * .45, 1.02, inward * .09); return g; }
    const hinge = new THREE.Group(); hinge.position.set(L / 2 - .05, 0, 0); hinge.rotation.y = inward * open; g.add(hinge);
    const lw = L - .1; B(hinge, lw, 2.02, .04, leafM, -lw / 2, 1.02, 0);
    if (opt.glass) { B(hinge, lw - .2, .9, .045, M('#cfe6ff', .05, 0, { emissive: '#bcd8f0', emissiveIntensity: .6 }), -lw / 2, 1.5, 0, false); for (let i = 0; i < 4; i++) B(hinge, lw - .24, .05, .05, trim, -lw / 2, .25 + i * .16, 0); }
    if (opt.panels) for (let i = 0; i < 3; i++) B(hinge, .01, 1.6, .045, M('#dfe3e6', .6), -lw / 2 - .18 + i * .18, 1.1, 0, false);
    for (const s of [-1, 1]) B(hinge, .12, .02, .02, chrome, -lw + .12, 1.0, s * .04, false);
    return g;
  };
  door(3.2, 3.8, 4, 3.8, M('#fbfbf9', .5), 1.35, 1, { panels: 1 });   // bedroom 1
  door(7.8, 3.8, 8.6, 3.8, M('#fbfbf9', .5), 1.4, 1);                // bedroom 2
  door(10.6, 3.8, 9.8, 3.8, M('#fbfbf9', .5), 1.45, 1, { panels: 1 }); // bathroom: opens out into the hall
  door(7.6, 7, 8.4, 7, M('#f4f5f6', .45), 1.1, -1, { glass: 1 });     // balcony (white PVC)
  door(9, .9, 9, 1.9, M('#8d9196', .45, .3), 0, 1, { slide: 1 });     // storeroom, grey slider
  { const g = G(12.91, 3.15, -Math.PI / 2); B(g, 1.0, 2.05, .05, M('#4b1b22', .45), 0, 1.03, 0); B(g, .03, .03, .14, M('#d4b46a', .2, 1), .38, 1.0, .07, false); for (const s of [-1, 1]) B(g, .06, 2.1, .1, trim, s * .53, 1.05, 0); B(g, 1.12, .06, .1, trim, 0, 2.1, 0); }
  // ---- windows: glass (lit by day), white PVC frames, decorative grille, sill, radiator, curtains
  const win = (x0, y0, x1, y1, nx, ny, sill, top, o = {}) => {
    const L = Math.hypot(x1 - x0, y1 - y0), g = G((x0 + x1) / 2 + nx * .075, (y0 + y1) / 2 + ny * .075, Math.atan2(nx, ny)), hh = top - sill, cyy = (sill + top) / 2;
    const gm = new THREE.MeshStandardMaterial({ color: '#cfe6ff', emissive: '#cfe6ff', emissiveIntensity: 1 }); winMats.push(gm);
    B(g, L, hh, .01, gm, 0, cyy, -.008, false);
    B(g, L + .1, .07, .09, trim, 0, top, 0); B(g, L + .1, .07, .09, trim, 0, sill, 0); for (const s of [-1, 0, 1]) B(g, .07, hh, .09, trim, s * L / 2, cyy, 0);
    if (o.grille) { const gr = M('#f2f2f0', .5); for (let i = 1; i < 8; i++) B(g, .02, hh, .02, gr, -L / 2 + i * L / 8, cyy, .006, false); for (let i = 0; i < 8; i++) { const a = new THREE.Mesh(new THREE.TorusGeometry(L / 16, .01, 4, 12, Math.PI), gr); a.position.set(-L / 2 + (i + .5) * L / 8, top - .25, .006); g.add(a); } }
    if (sill > .3) { B(g, L + .3, .04, .28, M('#f1efea', .4), 0, sill - .02, .1); B(g, L * .8, .5, .08, trim, 0, sill - .4, .12); for (let i = 0; i < L * 8; i++) B(g, .03, .46, .09, M('#eeeeec', .5), -L * .38 + i / 10, sill - .4, .13, false); }
    const cm = o.curt; if (cm) for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.09, .12, 2.5, 10, 1, true, 0, Math.PI), cm); c.scale.set(o.cw || 1.6, 1, .6); c.position.set(s * (L / 2 + .12), 1.3, .14); c.rotation.y = Math.PI; g.add(c); }
    if (o.plant) { cy(.09, .14, M('#b5643c'), -L * .25, sill + .07, .1, g); const lf = new THREE.Mesh(new THREE.IcosahedronGeometry(.15, 1), M('#4f7d3a')); lf.position.set(-L * .25, sill + .26, .1); g.add(lf); }
    return g;
  };
  const sheer = M('#efe8d6', .9, 0, { side: THREE.DoubleSide, transparent: true, opacity: .8 });
  win(0, .7, 0, 3.1, 1, 0, .85, 2.45, { grille: 1, curt: sheer, plant: 1 });                                    // kitchen
  win(0, 5.4, 0, 6.5, 1, 0, .12, 2.45, { curt: TM(T.curtY, 1, 1, .8, { side: THREE.DoubleSide }), cw: 1.9 });   // bedroom 1, French window
  win(6, 7, 7.35, 7, 0, -1, .85, 2.4, { curt: M('#8f89a6', .85, 0, { side: THREE.DoubleSide, transparent: true, opacity: .85 }) }); // bedroom 2
  // ---- KITCHEN: yellow lacquer base units, grey worktop, stainless hood & dishwasher, white peninsula
  const yel = M('#e3ae2f', .28), top = M('#8f908e', .35), steel = M('#c0c3c6', .25, .9);
  { const g = G(1.05, .31); B(g, 1.3, .82, .6, yel, .3, .45, 0); for (let i = 0; i < 2; i++) B(g, .005, .8, .6, M('#b98a20', .4), -.05 + i * .65, .45, .002, false); B(g, .6, .82, .58, steel, -.65, .45, 0);
    B(g, 1.9, .04, .62, top, 0, .88, 0); B(g, 1.9, .08, .5, M('#222'), 0, .04, -.04); B(g, .55, .015, .45, M('#1a1a1a', .2), .35, .905, 0);
    for (const [dx, dz] of [[.22, .1], [.48, .1], [.22, -.12], [.48, -.12]]) cy(.06, .02, M('#2b2b2b', .4, .6), dx, .92, dz, g, 12);
    B(g, .6, .5, .02, steel, .35, 1.7, -.28); const hood = new THREE.Mesh(new THREE.CylinderGeometry(.08, .32, .22, 4), steel); hood.rotation.y = Math.PI / 4; hood.position.set(.35, 1.62, -.12); g.add(hood); B(g, .2, .8, .2, steel, .35, 2.2, -.2);
    B(g, .45, .28, .3, M('#9ea2a6', .35, .6), -.4, 1.04, -.08); B(g, .2, .22, .18, M('#f2f2f2', .3), .85, 1.01, -.1); // microwave, kettle
  }
  { const g = G(2.25, 1.1); B(g, .5, 1.12, 2.2, M('#f6f5f1', .4), 0, .56, 0); B(g, .56, .04, 2.24, M('#f8f8f6', .3), 0, 1.14, 0);
    B(g, .02, .8, 1.6, yel, -.26, .45, -.1); B(g, .4, .04, .45, M('#b9bcbf', .2, 1), -.1, 1.16, -.2); cy(.012, .38, chrome, -.22, 1.35, -.2, g); // sink & tall tap
    B(g, .45, .3, .35, M('#141414', .25), 0, 1.31, .85); cy(.06, .2, M('#cfe3e7', .05, 0, { transparent: true, opacity: .6 }), .05, 1.26, .45, g); // microwave, vase
    for (const z of [-.6, .1, .7]) cy(.018, .02, chrome, .26, .7, z, g, 10);
  }
  // dining: white table, six white high-back chairs on chrome legs
  { const g = G(3.6, 1.65); B(g, 1.4, .04, .9, M('#f7f7f5', .2), 0, .75, 0); for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(g, .05, .73, .05, chrome, sx * .62, .37, sz * .38);
    const lea = M('#f4f2ef', .35); for (const sz of [-1, 1]) for (const sx of [-.45, 0, .45]) { const c = G(sx, sz * .72, sz > 0 ? Math.PI : 0, g); B(c, .42, .07, .44, lea, 0, .47, 0); B(c, .42, .62, .06, lea, 0, .82, -.2); for (const a of [-1, 1]) B(c, .02, .47, .02, chrome, a * .18, .23, 0); B(c, .4, .02, .02, chrome, 0, .01, .18); B(c, .4, .02, .02, chrome, 0, .01, -.18); }
  }
  // black wire cage pendants: four on a bar over the table, one over the worktop
  const bulbs = []; const cage = (x, y, z) => { const g = G(x, z); const w = M('#151515', .5, .4); for (const s of [-1, 1]) for (const t of [-1, 1]) B(g, .01, .22, .01, w, s * .09, y, t * .09, false); for (const yy of [y - .11, y + .11]) for (const [a, b, c, d] of [[.19, .01, 0, .09], [.19, .01, 0, -.09], [.01, .19, .09, 0], [.01, .19, -.09, 0]]) B(g, a, .01, b, w, c, yy, d, false); const bm = M('#fff', .3, 0, { emissive: '#ffd9a0', emissiveIntensity: 0 }); const bu = new THREE.Mesh(new THREE.SphereGeometry(.045, 10, 8), bm); bu.position.set(0, y - .02, 0); g.add(bu); bulbs.push(bm); return g; };
  { B(P, 1.3, .03, .05, M('#151515', .5, .4), 3.6, 2.2, 1.65, false); for (const z of [1.65]) for (let i = 0; i < 4; i++) { cage(3.12 + i * .32, 1.98, z); cy(.004, .45, blackM, 3.12 + i * .32, 2.2, z, P, 4); } for (const s of [-1, 1]) cy(.004, .55, blackM, 3.6 + s * .55, 2.5, 1.65, P, 4); cage(1.1, 2.05, .9); cy(.004, .6, blackM, 1.1, 2.5, .9, P, 4); }
  // ---- LIVING: oak & graphite TV unit, TV, panther drawing, stone panel, sofa with zebra throw, white leather armchair, glass coffee table
  { const g = G(6.55, .21); B(g, 2.1, .45, .4, M('#4a4b4e', .5), 0, .28, 0); B(g, 2.12, .04, .42, TM(T.oak, 1, .3, .4), 0, .52, 0); B(g, 2.1, .06, .36, blackM, 0, .03, 0);
    B(g, .97, .57, .04, M('#08090b', .12, .3), .2, 1.0, -.05); B(g, .3, .02, .18, blackM, .2, .55, -.05); B(g, .08, .18, .08, M('#7a6a5a', .5), -.7, .63, 0); }
  plane(1.6, .62, new THREE.MeshStandardMaterial({ map: T.panther, roughness: .6 }), 6.55, 1.95, .075, 0); B(P, 1.68, .7, .03, blackM, 6.55, 1.95, .065);
  plane(.62, 1.8, TM(T.stone, .6, 1.6, .5), 4.7, 1.5, .075, 0); plane(.36, .5, new THREE.MeshStandardMaterial({ map: T.panther, roughness: .6 }), 4.7, 1.55, .08, 0);
  { const g = G(6.15, 3.32, Math.PI); const fr = M('#f1efea', .45), zb = TM(T.zebra, 1, 1, .9);
    B(g, 2.3, .36, .85, fr, 0, .2, 0); B(g, 2.3, .55, .2, fr, 0, .65, -.33); for (const s of [-1, 1]) B(g, .18, .55, .85, fr, s * 1.06, .4, 0);
    B(g, 1.95, .05, .7, zb, 0, .41, .05); B(g, 1.95, .5, .04, zb, 0, .64, -.21); B(g, 1.95, .04, .3, zb, 0, .41, .4).rotation.x = .9;
    for (const x of [-.6, .6]) { const c = B(g, .42, .38, .12, M('#151515', .7), x, .68, -.12); c.rotation.x = -.25; } }
  plane(1.2, .8, new THREE.MeshStandardMaterial({ map: T.birch, roughness: .6 }), 6.15, 1.7, 3.725, Math.PI);
  { const g = G(6.3, 1.9); B(g, 1.0, .015, .6, glass, 0, .42, 0, false); B(g, .95, .012, .55, glass, 0, .12, 0, false); for (const s of [-1, 1]) { B(g, .03, .42, .55, chrome, s * .45, .21, 0); } }
  const lea = M('#f3f1ed', .5);
  const armchair = (x, z, ry) => { const g = G(x, z, ry); B(g, .95, .32, .9, lea, 0, .25, 0); B(g, .95, .5, .22, lea, 0, .62, -.34); for (const s of [-1, 1]) B(g, .2, .5, .9, lea, s * .38, .42, 0); B(g, .58, .14, .62, lea, 0, .45, .06); for (const s of [-1, 1]) B(g, .9, .02, .02, chrome, 0, .02, s * .38); };
  armchair(8.35, 1.45, -Math.PI / 2);
  { const g = G(7.6, 3.3); B(g, .5, .38, .5, lea, 0, .2, 0); }
  { const g = G(6.3, 1.9); cy(.004, .75, blackM, 0, 2.43, 0, g, 4); const sh = new THREE.Mesh(new THREE.ConeGeometry(.33, .3, 18, 1, true), M('#4d4f53', .7, 0, { side: THREE.DoubleSide })); sh.position.y = 1.95; g.add(sh); for (let i = 0; i < 36; i++) { const a = i / 36 * 6.28; B(g, .01, .08, .01, M('#4d4f53', .7), Math.cos(a) * .33, 1.76, Math.sin(a) * .33, false); } const bm = M('#fff', .3, 0, { emissive: '#ffd9a0', emissiveIntensity: 0 }); const bu = new THREE.Mesh(new THREE.SphereGeometry(.06, 10, 8), bm); bu.position.y = 1.86; g.add(bu); bulbs.push(bm); }
  // black track with spots along the TV wall
  { B(P, 4.2, .03, .04, blackM, 6.7, H - .25, .85, false); for (let i = 0; i < 4; i++) { const g = G(5.1 + i * 1.1, .85); cy(.035, .12, M('#f2f2f2', .4), 0, H - .34, 0, g, 10); } }
  // fridge (white, freezer on top) beside the storeroom slider; small pictures
  { const g = G(8.63, .42, -Math.PI / 2); B(g, .68, 1.85, .66, M('#f3f4f4', .3, .1), 0, .93, 0); B(g, .68, .01, .01, M('#b8bcbf'), 0, 1.25, .335, false); B(g, .03, .35, .04, chrome, -.26, 1.45, .35); B(g, .03, .35, .04, chrome, -.26, 1.0, .35); }
  plane(.6, .42, new THREE.MeshStandardMaterial({ map: T.houses, roughness: .6 }), 8.93, 2.0, 2.2, -Math.PI / 2);
  // ---- BEDROOM 1: white slatted bed, grey cover, polka-dot pillows, black gloss chest with mirror
  { const g = G(3.77, 5.4, -Math.PI / 2); B(g, 1.6, .3, 1.95, M('#e9e5df', .6), 0, .15, 0); B(g, 1.56, .22, 1.9, M('#f7f6f3', .7), 0, .41, 0);
    B(g, 1.66, .07, 1.45, M('#b4aca4', .9), 0, .55, .26); for (const s of [-1, 1]) B(g, .66, .16, .38, TM(T.dots, 2, 1, .9), s * .38, .6, -.72);
    B(g, 1.62, .55, .06, M('#efebe5', .55), 0, .58, -.97); for (let i = 0; i < 6; i++) B(g, .05, .35, .065, M('#d8d1c6', .6), -.6 + i * .24, .62, -.97, false); }
  { const g = G(.3, 4.55, Math.PI / 2); B(g, 1.1, .82, .48, M('#0c0c0d', .12), 0, .43, 0); B(g, 1.12, .03, .5, M('#e5e2dc', .5), 0, .855, 0); for (let i = 0; i < 4; i++) B(g, 1.08, .008, .005, M('#5a5a5a'), 0, .2 + i * .2, .242, false);
    B(g, .5, .42, .03, M('#dfe7ec', .02, 1), .1, 1.1, -.22); B(g, .1, .4, .1, M('#cfd3d6', .2, .8), -.4, 1.07, -.05); }
  plane(.4, .3, new THREE.MeshStandardMaterial({ map: T.land, roughness: .6 }), .075, 1.7, 3.95 + .9, Math.PI / 2);
  // ---- BEDROOM 2: light wood slatted bed, zebra cover, oak chest of drawers, sconce
  { const g = G(5.85, 5.5, Math.PI / 2); B(g, 1.4, .3, 1.95, M('#d6b98e', .6), 0, .15, 0); B(g, 1.36, .22, 1.9, M('#f7f6f3', .7), 0, .41, 0);
    const zb = TM(T.zebra, 1.2, 1.2, .9); B(g, 1.5, .08, 1.7, zb, 0, .56, .12); for (const s of [-1, 1]) B(g, .06, .4, 1.7, zb, s * .75, .38, .12);
    B(g, 1.42, .85, .06, M('#d8bb8f', .55), 0, .6, -.97); for (let i = 0; i < 4; i++) B(g, 1.2, .05, .065, M('#f2f0ea', .6), 0, .75 + i * .08, -.97, false); }
  { const g = G(8.78, 5.0, -Math.PI / 2); const oak = TM(T.oak, .5, .5, .45); B(g, 1.2, .8, .45, oak, 0, .42, 0); for (let r = 0; r < 4; r++) for (const s of [-1, 1]) { B(g, .58, .005, .005, M('#7a5a36'), s * .3, .1 + r * .19, .227, false); B(g, .16, .015, .03, chrome, s * .3, .2 + r * .19, .24, false); } B(g, .45, .14, .25, M('#202020', .4), .2, .89, -.05); }
  { const g = G(4.87, 5.5, Math.PI / 2); const m = M('#f7f3ea', .5, 0, { emissive: '#ffe2b0', emissiveIntensity: .1 }); B(g, .18, .26, .1, m, 0, 1.7, 0); lampMats.push({ m, room: I.rooms[3] }); }
  plane(.36, .3, new THREE.MeshStandardMaterial({ map: T.land, roughness: .6 }), 5.5, 1.75, 6.925, Math.PI);
  // ---- BATHROOM: walk-in shower with rain head, wall-hung WC, floating stone counter with vessel basin, round back-lit mirror, towel rail
  { B(P, 1.0, .04, 1.1, M('#c9c4bc', .4), 10.9, .02, 5.65); const g = G(10.9, 5.65); B(g, .05, .03, .45, chrome, .45, 2.1, -.2); cy(.12, .01, chrome, .45, 2.08, -.05, g, 20); cy(.045, .02, chrome, .48, 1.2, -.2, g, 14); }
  { const g = G(11.2, 4.85, -Math.PI / 2); B(g, .55, 1.0, .25, st, 0, .5, -.12); B(g, .38, .3, .52, M('#ffffff', .15), 0, .42, .12); B(g, .2, .12, .02, M('#f2f2f2', .3), 0, 1.15, -.0); }
  { const g = G(9.28, 4.9, Math.PI / 2); B(g, 1.6, .12, .55, M('#d1ccc4', .35), 0, .85, 0); cy(.2, .14, M('#ffffff', .1), 0, .98, .02, g, 24); cy(.012, .28, chrome, 0, 1.06, -.2, g, 10); B(g, .2, .02, .04, chrome, 0, 1.2, -.12, false);
    const mr = new THREE.Mesh(new THREE.CircleGeometry(.36, 40), M('#b9c3c8', .12, .7)); mr.position.set(0, 1.62, -.205); g.add(mr); const ring = new THREE.Mesh(new THREE.TorusGeometry(.36, .015, 6, 40), M('#cfe6ff', .3, 0, { emissive: '#bfe1ff', emissiveIntensity: 1.2 })); ring.position.set(0, 1.62, -.21); g.add(ring);
    for (let i = 0; i < 9; i++) B(g, .5, .02, .03, M('#ffffff', .3), .55, 1.0 + i * .1, -.19, false); for (const s of [-1, 1]) B(g, .03, 1.0, .04, M('#ffffff', .3), .55 + s * .25, 1.4, -.19); }
  { const g = G(10.2, 5.0); cy(.004, .5, blackM, 0, H - .25, 0, g, 4); cy(.1, .2, M('#e8d6a8', .1, 0, { transparent: true, opacity: .55 }), 0, 2.15, 0, g, 18); const bm = M('#fff', .3, 0, { emissive: '#ffd9a0', emissiveIntensity: 0 }); const bu = new THREE.Mesh(new THREE.SphereGeometry(.04, 8, 6), bm); bu.position.y = 2.12; g.add(bu); bulbs.push(bm); }
  // ---- HALL & STOREROOM: tall white cupboards, glass side table, pictures, coat hooks, mat
  { const g = G(11.9, 2.7); B(g, .6, 2.3, .4, M('#f4f4f2', .5), 0, 1.15, 0); B(g, .005, 2.2, .005, M('#ccc'), 0, 1.15, .2, false); B(g, .55, .005, .005, M('#ccc'), 0, 1.25, .2, false); }
  { const g = G(11.2, 3.55); B(g, .8, .012, .4, glass, 0, .42, 0, false); for (const s of [-1, 1]) B(g, .012, .42, .4, glass, s * .39, .21, 0, false); }
  plane(.7, .9, new THREE.MeshStandardMaterial({ map: T.woman, roughness: .6 }), 10.2, 1.6, 2.575, 0);
  for (let i = 0; i < 3; i++) plane(.4, .55, new THREE.MeshStandardMaterial({ map: T.nude, roughness: .6 }), 11.1 + i * .5, 1.7, 3.725, Math.PI);
  plane(.6, .7, new THREE.MeshStandardMaterial({ map: T.sea, roughness: .6 }), 4.3, 1.75, 3.725, Math.PI);
  { const g = G(12.6, 3.72, Math.PI); B(g, .45, .04, .03, M('#222', .4, .6), 0, 1.7, 0); for (let i = 0; i < 4; i++) B(g, .02, .08, .06, M('#222', .4, .6), -.18 + i * .12, 1.66, .03); }
  B(P, .7, .01, .45, M('#3f6d8f', .9), 12.4, .005, 3.15, false);
  B(P, .9, 2.1, .5, M('#e9e7e2', .7), 10.2, 1.05, .35); // storeroom shelves
  // ---- balcony: railing is in the walls; tiled floor; a plant
  { const g = G(7.5, 7.8); cy(.16, .3, M('#b5643c'), 0, .15, 0, g); const lf = new THREE.Mesh(new THREE.IcosahedronGeometry(.28, 1), M('#4f7d3a')); lf.position.y = .55; g.add(lf); }
  // ---- room lights: switches turn the room's fixtures and a point light on
  const swMat = () => new THREE.MeshStandardMaterial({ color: '#f4f4f2', emissive: '#ffd34d', emissiveIntensity: 0 });
  const swAt = (r, x, z, ry) => { const m = swMat(); const g = G(x, z, ry); B(g, .09, .12, .02, m, 0, 1.2, 0, false); r.swMesh = m; };
  const [kit, liv, b1, b2, bath, bal, hall] = I.rooms;
  swAt(kit, 4.3, .075, 0); swAt(liv, 8.925, 2.3, -Math.PI / 2); swAt(b1, 3.0, 3.875, 0); swAt(b2, 7.6, 3.875, 0); swAt(bath, 9.6, 3.725, Math.PI);
  const fix = { kitchen: [bulbs[0], bulbs[1], bulbs[2], bulbs[3], bulbs[4], recessed[0], recessed[2]], living: [bulbs[5], recessed[1], recessed[3]], bath: [bulbs[6]] };
  for (const r of I.rooms) {
    const lamp = M('#ffffff', .4, 0, { emissive: '#fff3dc', emissiveIntensity: 0 });
    if (r.k === 'bed' || r.k === 'hall' && r.n === 'Прихожая') B(P, .3, .015, .3, lamp, r.x + r.w / 2, H - .01, r.y + r.h / 2, false);
    const L = new THREE.PointLight('#ffe9c8', 0, Math.max(r.w, r.h) * 2.4, 1.6); L.position.set(r.x + r.w / 2, H - .45, r.y + r.h / 2); P.add(L);
    const proxy = { set emissiveIntensity(v) { lamp.emissiveIntensity = v; for (const m of fix[r.k] || []) m.emissiveIntensity = v * 1.3; } };
    iLights.push({ r, L, lamp: proxy });
  }
  // daylight from the street side comes through the kitchen window
  P.environmentIntensity = .5; P.add(new THREE.AmbientLight('#fff8ee', .45));
  const sun = new THREE.DirectionalLight('#fff4e2', 0); sun.position.set(-6, 6, 2); sun.target.position.set(4, 0, 2); P.add(sun, sun.target); FP.iSun = sun;
}

function disposeInterior() { if (!iscene) return; iscene.traverse(o => { if (o.geometry) o.geometry.dispose(); }); iscene = null; iref = null; }
function wallBlocks(ax, ay, bx2, by2) {
  for (const [x0, y0, x1, y1] of INT.walls) {
    const d = (bx2 - ax) * (y1 - y0) - (by2 - ay) * (x1 - x0); if (Math.abs(d) < 1e-9) continue;
    const t = ((x0 - ax) * (y1 - y0) - (y0 - ay) * (x1 - x0)) / d, u = ((x0 - ax) * (by2 - ay) - (y0 - ay) * (bx2 - ax)) / d;
    if (t > .02 && t < .98 && u >= 0 && u <= 1) return true;
  }
  return false;
}
const _v = new THREE.Vector3();
function inFrame(x, y, z) { _v.set(x, y, z).project(icam); return _v.z < 1 && _v.z > -1 && Math.abs(_v.x) < .98 && Math.abs(_v.y) < .98; }
function evalShot() {
  const I = INT, px = I.px, py = I.py;
  let r = roomAt(px, py);
  if (!r || r.k === 'hall') { const ax = px + Math.cos(FP.yaw) * 2.2, ay = py + Math.sin(FP.yaw) * 2.2; const r2 = roomAt(ax, ay); if (r2 && r2.k !== 'hall' && !wallBlocks(px, py, ax, ay)) r = r2; }
  if (!r || r.k === 'hall') return { r: null, tips: ['прихожую не снимаем — пройдите в комнату'] };
  const seen = I.clutter.filter(c => hyp(c.x - px, c.y - py) < 9 && inFrame(c.x, .2, c.y) && !wallBlocks(px, py, c.x, c.y));
  let tot = 0, vis = 0; for (let x = r.x + .25; x < r.x + r.w; x += .5) for (let y = r.y + .25; y < r.y + r.h; y += .5) { tot++; if (inFrame(x, .05, y) && !wallBlocks(px, py, x, y)) vis++; }
  const cov = tot ? vis / tot : 0;
  const ex = Math.min(px - r.x, r.x + r.w - px), ey = Math.min(py - r.y, r.y + r.h - py);
  const toC = Math.atan2(r.y + r.h / 2 - py, r.x + r.w / 2 - px), corner = ex < 1.2 && ey < 1.2 && Math.abs(angDiff(FP.yaw, toC)) < .7;
  const level = Math.abs(FP.pitch) < .09, wide = FP.ifov >= 72, day = S.t > 8 * 60 && S.t < 19 * 60;
  const lit = r.light || r.k === 'balcony', dim = !lit && day && r.k !== 'bath';
  let q = 20 + Math.max(0, 25 - seen.length * 12) + (lit ? 18 : dim ? 7 : 0) + (corner ? 12 : 0) + (level ? 8 : 0) + Math.round(17 * clamp((cov - .2) / .5, 0, 1)) + (wide ? 0 : -4);
  q = clamp(Math.round(q), 5, 100);
  const tips = [];
  if (seen.length) tips.push('в кадре: ' + [...new Set(seen.map(c => c.n))].join(', '));
  if (!lit) tips.push(dim ? 'темновато — включите свет' : 'темно — включите свет');
  if (!corner) tips.push('встаньте в угол, смотрите на центр комнаты');
  if (!level) tips.push('держите камеру ровно');
  if (cov < .45) tips.push('мало комнаты в кадре — отойдите или шире');
  return { r, q, tips, cov, seen, corner, level, lit };
}
/* viewfinder overlay */
const vf = document.createElement('div'); vf.id = 'vf';
vf.innerHTML = `<style>
#vf{position:fixed;inset:0;pointer-events:none;z-index:3;display:none;font-family:Montserrat,sans-serif;color:#fff}
#vf .fr{position:absolute;inset:7% 6% 15%;border:1.5px solid rgba(255,255,255,.55)}
#vf .fr i{position:absolute;background:rgba(255,255,255,.22)}
#vf .lv{position:absolute;left:35%;right:35%;top:50%;height:2px;background:#ff5a4e;transition:background .2s}
#vf .lv.ok{background:#5ee08a}
#vf .rec{position:absolute;left:50%;top:calc(7% + 34px);transform:translateX(-50%);background:rgba(227,23,45,.9);padding:3px 10px;border-radius:12px;font:900 13px Montserrat;display:none;animation:recb 1s steps(2) infinite}
@keyframes recb{50%{opacity:.6}}
#vf .top{position:absolute;left:50%;transform:translateX(-50%);white-space:nowrap;top:calc(7% + 8px);font:800 13px Montserrat;letter-spacing:.02em;text-shadow:0 1px 3px #000}
#vf .q{position:absolute;left:50%;transform:translateX(-50%);top:calc(7% + 28px);font:900 18px Montserrat;text-shadow:0 1px 3px #000}
#vf .chips{position:absolute;left:6%;right:6%;bottom:calc(15% + 8px);display:flex;flex-wrap:wrap;gap:6px;justify-content:center}
#vf .chips span{background:rgba(0,0,0,.6);padding:4px 9px;border-radius:12px;font:700 12px Montserrat}
#vf .chips span.ok{background:rgba(30,120,60,.8)}
#vf .strip{position:absolute;right:max(14px,env(safe-area-inset-right));top:calc(max(10px,env(safe-area-inset-top)) + 56px);display:flex;flex-direction:column;gap:4px}
#vf .strip img{width:86px;height:57px;object-fit:cover;border:2px solid #fff;border-radius:2px;box-shadow:0 2px 6px rgba(0,0,0,.5)}
#vf .strip b{font:800 10px Montserrat;background:rgba(0,0,0,.65);padding:1px 4px;margin-top:-18px;align-self:flex-end;position:relative}
@media (max-width:640px){#vf .strip img{width:58px;height:39px}#vf .fr{inset:12% 4% 24%}#vf .chips{bottom:calc(24% + 6px)}#vf .top{top:calc(12% + 6px);font-size:11px}#vf .q{top:calc(12% + 22px)}}
</style><div class="fr"><i style="left:33.3%;top:0;bottom:0;width:1px"></i><i style="left:66.6%;top:0;bottom:0;width:1px"></i><i style="top:33.3%;left:0;right:0;height:1px"></i><i style="top:66.6%;left:0;right:0;height:1px"></i></div><div class="lv"></div><div class="top"></div><div class="q"></div><div class="chips"></div><div class="strip"></div><div class="rec"></div>`;
document.body.appendChild(vf);
const vfTop = vf.querySelector('.top'), vfQ = vf.querySelector('.q'), vfChips = vf.querySelector('.chips'), vfLv = vf.querySelector('.lv'), vfStrip = vf.querySelector('.strip'), vfRec = vf.querySelector('.rec'), vfFr = vf.querySelector('.fr');
let lastStripN = -1, evalT = 0, lastEval = null;
FP.ifoot = (mx, my) => { const f = -my, s = mx, c = Math.cos(FP.yaw), si = Math.sin(FP.yaw); return [c * f - si * s, si * f + c * s]; };
FP.wantShot = false; FP.intOn = true;
/* Mac trackpad: two-finger swipe looks around, pinch zooms (lens inside a flat, camera distance outside); a mouse wheel zooms */
FP.zoom = 1;
canvas.addEventListener('wheel', e => {
  if (modal || dlgState.on || phoneOn) return;
  e.preventDefault();
  const inside = !!INT;
  const zoom = d => { if (inside) FP.ifov = clamp(FP.ifov + d * 4, 50, 92); else FP.zoom = clamp(FP.zoom + d * .1, .55, 1.9); };
  if (e.ctrlKey) { zoom(e.deltaY * .12); return; } // pinch gesture arrives as ctrl+wheel
  const mouseWheel = e.deltaMode === 1 || (e.deltaX === 0 && Math.abs(e.deltaY) >= 40 && Number.isInteger(e.deltaY));
  if (mouseWheel) { zoom(Math.sign(e.deltaY)); return; }
  const k = .0035;
  if (PL.car && !inside) FP.look = clamp(FP.look - e.deltaX * k, -1.9, 1.9); else FP.yaw -= e.deltaX * k;
  FP.pitch = clamp(FP.pitch + e.deltaY * k * .7, -.9, .4); FP.lookT = 1.2;
}, { passive: false });
FP.enterInt = () => { FP.saveView = { yaw: FP.yaw, pitch: FP.pitch }; FP.yaw = (INT && INT.yaw0) || 0; FP.pitch = 0; };
FP.leaveInt = () => { if (FP.saveView) { FP.yaw = FP.saveView.yaw; FP.pitch = FP.saveView.pitch; } disposeInterior(); vf.style.display = 'none'; };
FP.frameInt = dt => {
  checkSize();
  if (!FP.ready) FP.init();
  if (iref !== INT) { buildInterior(INT); FP.enterInt(); lastStripN = -1; }
  if(ownerMesh&&FP.humanTemplate&&!ownerMesh.userData.realHuman){const previous=ownerMesh;ownerMesh=realPerson({skin:'#e0ac7e',shirt:'#7a5c3e',pants:'#333333',hair:'#555555',female:INT.lead.owner.fem});iscene.remove(previous);iscene.add(ownerMesh);}
  const I = INT, day = S.t > 8 * 60 && S.t < 19 * 60, eve = !day && S.t > 6 * 60 && S.t < 21 * 60;
  // lights follow switches; daylight through windows
  for (const { r, L, lamp } of iLights) { const on = r.light || r.k === 'balcony' && false; L.intensity = ((r.light ? 9 : 0) + (day && r.k !== 'hall' ? 2.2 : 0) + (r.k === 'balcony' ? (day ? 6 : 1) : 0)) * (I.custom ? .5 : 1); lamp.emissiveIntensity = r.light ? 2.2 : 0; if (r.swMesh) r.swMesh.emissiveIntensity = r.light ? .9 : 0; }
  for (const m of winMats) { m.emissive.set(day ? '#d6ebff' : eve ? '#f2a978' : '#1b2440'); m.emissiveIntensity = day ? 1.3 : .6; }
  for (const { m, room } of lampMats) m.emissiveIntensity = room.light ? 1.5 : .1;
  if (FP.iSun) FP.iSun.intensity = day ? 1.1 : 0;
  if (I.custom) renderer.toneMappingExposure = day ? .78 : .9;
  FP.iHemi.intensity = I.custom === 'ateni-reference' ? (day ? 1.4 : .5) : day ? .45 : .12; iscene.background.set(day ? '#bcd8f0' : eve ? '#3a3150' : '#0d1424');
  // clutter
  for (const c of I.clutter) if (!clutterMeshes.has(c)) { const m = clutterModel(c); iscene.add(m); clutterMeshes.set(c, m); }
  for (const [c, m] of clutterMeshes) if (!I.clutter.includes(c)) { iscene.remove(m); clutterMeshes.delete(c); }
  ownerMesh.visible=!I.tour;ownerMesh.position.set(I.owner.x, 0, I.owner.y); ownerMesh.rotation.y = -Math.atan2(I.py - I.owner.y, I.px - I.owner.x); if(ownerMesh.userData.realHuman)animateRealPerson(ownerMesh,dt,false);else animPed(ownerMesh, 0, false);
  // camera
  icam.aspect = vw / vh; if (Math.abs(icam.fov - FP.ifov) > .01) icam.fov = lerp(icam.fov, FP.ifov, Math.min(1, dt * 10)); icam.updateProjectionMatrix();
  const bob = Math.sin(I.ph || 0) * .015, cp = Math.cos(FP.pitch);
  icam.position.set(I.px, EYE + bob, I.py); icam.lookAt(I.px + Math.cos(FP.yaw) * cp, EYE + bob + Math.sin(FP.pitch), I.py + Math.sin(FP.yaw) * cp); icam.updateMatrixWorld();
  draw(iscene, icam); adapt(dt);
  if(I.tour){vf.style.display="none";return}
  // live evaluation in the viewfinder
  evalT -= dt; if (evalT <= 0 || FP.wantShot) { evalT = .2; lastEval = evalShot(); }
  const e = lastEval; vf.style.display = 'block';
  { // the frame shows exactly the 3:2 area that goes into the photo
    const W = vw, H = vh, w = Math.min(W, H * 1.5) * .96, h = w / 1.5, l = (W - w) / 2, t = (H - h) / 2, k = l + '|' + t;
    if (vf.dataset.k !== k) { vf.dataset.k = k; vfFr.style.inset = `${t}px ${l}px`; vfTop.style.top = (t + 8) + 'px'; vfQ.style.top = (t + 28) + 'px'; vfChips.style.cssText = `left:${l + 150}px;right:${l + 150}px;top:${t + 56}px;bottom:auto`; vfLv.style.left = (l + w * .35) + 'px'; vfLv.style.right = (l + w * .35) + 'px'; }
  }
  vfTop.textContent = (e.r ? e.r.n : 'Прихожая') + ' · ' + Math.round(36 / (2 * Math.tan(FP.ifov * Math.PI / 360)) * .9) + ' мм';
  vfRec.style.display = 'none'; if (I.rec) vfRec.textContent = '● REC ' + Math.floor(I.rec.time / 60) + ':' + String(Math.floor(I.rec.time % 60)).padStart(2, '0') + ' · комнат ' + I.rec.rooms.size + '/' + videoKeys(I).length;
  vfQ.textContent = e.r ? e.q + '/100' : '—'; vfQ.style.color = !e.r ? '#fff' : e.q >= 80 ? '#5ee08a' : e.q >= 60 ? '#ffd34d' : '#ff7a6e';
  vfLv.className = 'lv' + (Math.abs(FP.pitch) < .09 ? ' ok' : '');
  vfChips.innerHTML = e.r ? (e.tips.length ? `<span>${esc(e.tips[0])}</span>` : '<span class="ok">отличный кадр — снимайте</span>') : `<span>${esc(e.tips[0])}</span>`;
  if (lastStripN !== I.shots.length) { lastStripN = I.shots.length; vfStrip.innerHTML = ''; for (const s of I.shots.filter(x => x.img).slice(innerHeight < 500 ? -2 : -4).reverse()) { if (!s.img) continue; const im = document.createElement('img'); im.src = s.img; vfStrip.appendChild(im); const b = document.createElement('b'); b.textContent = s.q; vfStrip.appendChild(b); } }
  if (FP.wantShot) {
    FP.wantShot = false;
    if (!e.r) { log('Прихожую не снимаем — пройдите в комнату'); return; }
    const c = document.createElement('canvas'); c.width = 360; c.height = 240; const g = c.getContext('2d'); const src = renderer.domElement, sw = src.width, sh = src.height, ar = 1.5;
    let w = sw, h = sw / ar; if (h > sh) { h = sh; w = sh * ar; } g.drawImage(src, (sw - w) / 2, (sh - h) / 2, w, h, 0, 0, 360, 240);
    let img = null; try { img = c.toDataURL('image/jpeg', .72); } catch (er) { }
    recordShot(e.r, e.q, e.tips, img);
  }
};
FP.show = (on, inside) => {
  canvas.style.display = on ? 'block' : 'none'; document.getElementById('c').style.display = on ? 'none' : 'block';
  cross.style.display = on && locked && !inside ? 'block' : 'none'; osm.style.display = on && !inside ? 'block' : 'none';
  if (!inside) vf.style.display = 'none';
  document.getElementById('mission').style.display = inside ? 'none' : '';
  if (!on && locked) document.exitPointerLock();
};


/* Separate hall scene: original tour geometry and collision metadata. */
let partyScene, partyCamera, partyLoad;const partyPeople=[];
FP.loadParty = () => {
  if(!hero)makeHero();
  if (partyLoad) return partyLoad;
  partyLoad = new Promise((resolve,reject)=>{
    new GLTFLoader().load('models/billiards.glb', gl=>{
      partyScene=new THREE.Scene();partyScene.background=new THREE.Color('#101225');
      const grainCanvas=document.createElement('canvas');grainCanvas.width=grainCanvas.height=128;
      const grainCtx=grainCanvas.getContext('2d'),grain=grainCtx.createImageData(128,128);
      for(let i=0;i<grain.data.length;i+=4){const v=185+Math.random()*70;grain.data[i]=grain.data[i+1]=grain.data[i+2]=v;grain.data[i+3]=255;}grainCtx.putImageData(grain,0,0);
      const grainMap=new THREE.CanvasTexture(grainCanvas);grainMap.wrapS=grainMap.wrapT=THREE.RepeatWrapping;grainMap.repeat.set(6,6);grainMap.colorSpace=THREE.SRGBColorSpace;
      gl.scene.traverse(o=>{if(o.isMesh){for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(/^(Carpet|Ceiling|Plaster)/.test(m.name)){m.map=grainMap;m.needsUpdate=true;}}});
      for(const [x,z,shirt] of [[4.6,1.2,'#753e9d'],[4,1.5,'#19395e'],[-4.7,-.6,'#bc7556']]){
        const colleague=realPerson({shirt,hair:'#34251a',skin:'#d8b39a',pants:'#303848'});colleague.position.set(x,0,z);colleague.rotation.y=1.1;partyScene.add(colleague);partyPeople.push(colleague);
      }
      partyScene.add(gl.scene);FP.partySolid=gl.scene.userData.solid || [];
      partyScene.add(new THREE.HemisphereLight('#becbff','#66663f',1.3));
      for(const [x,y,z,kind] of gl.scene.userData.glow || []){
        if(kind===1){const light=new THREE.PointLight('#ffdb99',2.2,5,2);light.position.set(x,y-.1,z);partyScene.add(light);}
      }
      const fill=new THREE.PointLight('#5368ff',7,15,2);fill.position.set(0,2,0);partyScene.add(fill);
      partyCamera=new THREE.PerspectiveCamera(72,1,.06,65);partyScene.add(partyCamera);buildPartyLounge();
      resolve();
    },undefined,e=>{partyLoad=null;reject(e);});
  });return partyLoad;
};
FP.frameParty = dt => {
  checkSize();
  const r=PARTY_ROOM;if(!partyScene||!r)return;
  vf.style.display='none';renderer.toneMappingExposure=1.05;for(let i=0;i<partyPeople.length;i++){let p=partyPeople[i];if(FP.humanTemplate&&!p.userData.realHuman){const m=realPerson({shirt:['#753e9d','#19395e','#bc7556'][i],hair:'#34251a',skin:'#d8b39a',pants:'#303848'});m.position.copy(p.position);m.rotation.copy(p.rotation);partyScene.remove(p);partyScene.add(m);partyPeople[i]=p=m;}animateRealPerson(p,dt,false);}
  partyCamera.aspect=vw/vh;partyCamera.updateProjectionMatrix();
  partyCamera.position.set(r.x,1.48,r.z);
  const cp=Math.cos(FP.pitch);
  partyCamera.lookAt(r.x+Math.cos(FP.yaw)*cp,1.48+Math.sin(FP.pitch),r.z+Math.sin(FP.yaw)*cp);
  if(partyCup){partySipTime=Math.max(0,partySipTime-dt);const lift=Math.sin((2-partySipTime)/2*Math.PI)*(partySipTime>0?1:0);partyCup.position.set(.25-.08*lift,-.24+.19*lift,-.48+.10*lift);partyCup.rotation.x=lift*.35;}
  if(partyFood){partyEatTime=Math.max(0,partyEatTime-dt);partyFood.visible=partyEatTime>0;const lift=Math.sin((2-partyEatTime)/2*Math.PI);partyFood.position.set(-.25+.09*lift,-.24+.20*lift,-.48+.1*lift);}
  draw(partyScene,partyCamera);adapt(dt);
};

let partyCup,partySipTime=0,partyFood,partyEatTime=0;
function buildPartyLounge(){
  const dark=mat('#111522'),white=mat('#edf0fa'),metal=mat('#525d70');
  const add=(geo,m,sx,sy,sz,x,y,z,parent=partyScene)=>part(geo,m,sx,sy,sz,x,y,z,parent);
  // Large screen, low cabinet and a recognisable white console with two controllers.
  add(box,mat('#25233a'),2.35,.42,.54,4.25,.25,5.02);
  const screen=new THREE.Group();screen.position.set(4.25,1.55,5.21);partyScene.add(screen);
  add(box,dark,2.38,1.37,.09,0,0,0,screen);
  const c=document.createElement('canvas');c.width=768;c.height=432;const g=c.getContext('2d');
  g.fillStyle='#101932';g.fillRect(0,0,768,432);g.fillStyle='#648dff';g.font='bold 28px sans-serif';g.fillText('PLAYSTATION  /  JOYS',36,48);
  g.strokeStyle='#65749e';g.setLineDash([10,12]);g.beginPath();g.moveTo(25,225);g.lineTo(743,225);g.stroke();g.setLineDash([]);
  g.fillStyle='#fff';g.fillRect(330,340,115,13);g.fillStyle='#638cff';g.fillRect(440,100,115,13);g.fillStyle='#fff';g.beginPath();g.arc(380,245,10,0,Math.PI*2);g.fill();
  g.font='18px sans-serif';g.fillText('КОНСОЛЬНЫЙ МАТЧ · ПОДХОДИ И ИГРАЙ',150,405);
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
  const panel=new THREE.Mesh(new THREE.PlaneGeometry(2.24,1.25),new THREE.MeshBasicMaterial({map:tex}));panel.rotation.y=Math.PI;panel.position.z=-.051;screen.add(panel);
  add(box,metal,.12,.3,.1,4.25,.63,5.10);add(box,metal,.65,.045,.28,4.25,.49,5.02);
  const ps=new THREE.Group();ps.position.set(5.08,.72,5.01);partyScene.add(ps);
  add(box,dark,.15,.55,.32,0,0,0,ps);const l=add(box,white,.035,.62,.36,-.10,0,0,ps);l.rotation.z=-.09;const r=add(box,white,.035,.62,.36,.10,0,0,ps);r.rotation.z=.09;
  add(box,new THREE.MeshBasicMaterial({color:'#4293ff'}),.012,.45,.015,-.08,0,-.17,ps);
  for(const x of [3.65,4.25]){
    const pad=new THREE.Group();pad.position.set(x,.51,4.95);partyScene.add(pad);
    add(sph,white,.23,.07,.15,0,0,0,pad);add(sph,white,.09,.08,.18,-.09,-.015,-.025,pad);add(sph,white,.09,.08,.18,.09,-.015,-.025,pad);
    add(cyl,dark,.035,.018,.035,-.04,.04,0,pad);add(cyl,dark,.035,.018,.035,.04,.04,0,pad);
    for(const [dx,dz] of [[.075,0],[.095,.02],[.115,0],[.095,-.02]])add(sph,mat('#6495ff'),.013,.013,.013,dx,.043,dz,pad);
  }
  const tvLight=new THREE.PointLight('#718cff',2.5,5,2);tvLight.position.set(4.25,1.5,4.6);partyScene.add(tvLight);
  // Standing table: bottles, glasses, coffee and small snacks.
  add(cyl,mat('#a47b58'),1.05,.075,1.05,1.5,1.02,3.8);add(cyl,metal,.09,.98,.09,1.5,.49,3.8);add(cyl,dark,.55,.045,.55,1.5,.03,3.8);
  for(const [x,z,col] of [[1.3,3.6,'#e9a23b'],[1.7,3.6,'#96c4ed'],[1.45,3.98,'#6d3d21']]){
    add(cyl,white,.12,.16,.12,x,1.14,z);add(cyl,mat(col),.104,.008,.104,x,1.224,z);
  }
  add(cyl,mat('#176859'),.09,.29,.09,1.75,1.20,3.92);add(cyl,mat('#176859'),.045,.09,.045,1.75,1.38,3.92);
  add(cyl,white,.24,.016,.24,1.22,1.07,3.86);add(box,mat('#dba46d'),.12,.035,.08,1.22,1.1,3.86);
  FP.partySolid.push([1.5,3.8,.48,.48],[4.25,5.02,1.18,.28]);
  // Glass held in the right hand, animated only when the player chooses a sip.
  partyCup=new THREE.Group();partyCup.visible=false;partyCamera.add(partyCup);partyCup.position.set(.25,-.24,-.48);
  FP.partyCupBody=add(cyl,white,.095,.14,.095,0,0,0,partyCup);FP.partyFoam=add(cyl,white,.084,.016,.084,0,.08,0,partyCup);FP.partyFoam.visible=false;FP.partyLiquid=add(cyl,mat('#edac42'),.082,.007,.082,0,.072,0,partyCup);
  add(sph,mat('#c99677'),.10,.075,.07,.045,-.025,.02,partyCup);
  // Beer bottles with labels, amber glasses and foam.
  for(const [x,z] of [[1.82,3.8],[1.6,4.12]]){
    add(cyl,mat('#6b491e'),.085,.28,.085,x,1.2,z);add(cyl,mat('#6b491e'),.035,.13,.035,x,1.405,z);
    add(cyl,mat('#e8c871'),.088,.10,.088,x,1.22,z);add(cyl,metal,.04,.018,.04,x,1.475,z);
  }
  add(cyl,mat('#d69b24'),.13,.21,.13,1.78,1.18,3.62);add(cyl,white,.133,.045,.133,1.78,1.296,3.62);
  const foodTray=new THREE.Group();foodTray.position.set(1.5,1.07,3.8);partyScene.add(foodTray);
  add(cyl,white,.46,.016,.46,-.12,0,0,foodTray);add(cyl,mat('#cb8e45'),.38,.035,.38,-.12,.025,0,foodTray);add(cyl,mat('#e4c66c'),.33,.015,.33,-.12,.05,0,foodTray);
  for(const [x,z]of [[-.2,-.07],[0,0],[-.15,.10],[-.04,-.10]])add(cyl,mat('#b44f32'),.055,.008,.055,x,.061,z,foodTray);
  for(let i=0;i<5;i++)add(box,mat('#d6ab67'),.08,.04,.035,1.12+i*.04,1.13,4.02);
  partyFood=new THREE.Group();partyCamera.add(partyFood);partyFood.position.set(-.25,-.22,-.48);partyFood.visible=false;
  add(box,mat('#d49a54'),.14,.045,.1,0,0,0,partyFood);add(box,mat('#e5cd7e'),.125,.015,.085,0,.03,0,partyFood);add(sph,mat('#c99677'),.09,.07,.07,-.045,-.035,.02,partyFood);
  FP.partyProps=true;
}
FP.partyDrink=name=>{if(!name&&partyFood)partyFood.visible=false;if(!partyCup)return;partyCup.visible=!!name;if(!name)return;FP.partyFoam.visible=name==='Пиво';FP.partyCupBody.material=mat(name==='Пиво'?'#d4aa58':'#edf0fa');FP.partyLiquid.material=mat(name==='Вода'?'#9ecbe3':name==='Кофе'?'#56301c':name==='Пиво'?'#d5a12c':'#edac42');partySipTime=2;};
FP.partySip=()=>{if(partyCup&&partyCup.visible)partySipTime=2;};

FP.partyEat=name=>{if(partyFood){partyFood.visible=true;partyEatTime=2;}};


/* David's n17 landmarks converted to the game's geographic projection; one Three runtime. */
function buildMergedOldTown(){
  if(FP.oldTown||!window.CAMPAIGN_LANDMARKS)return;
  const root=new THREE.Group();root.name='Старый Тбилиси · Давид / Кай / Нова';
  for(const data of CAMPAIGN_LANDMARKS.meshes){const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(data.position,3));if(data.index)geo.setIndex(data.index);if(data.color.length){const colors=new Uint8Array(data.color);geo.setAttribute('color',new THREE.BufferAttribute(colors,3,true));}raiseGeometry(geo);
    const material=new THREE.MeshStandardMaterial({color:data.base,vertexColors:!!data.color.length,roughness:.88,side:data.double?THREE.DoubleSide:THREE.FrontSide});const mesh=new THREE.Mesh(geo,material);mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
  }scene.add(root);FP.oldTown=root;
  const lights=new THREE.Group();for(const p of CAMPAIGN_PROGRESS.lights){const l=new THREE.PointLight('#ffb959',6,12,2);l.position.set(p.x,H(p.x,p.y)+3,p.y);lights.add(l);}scene.add(lights);FP.completedWindows=lights;
}
function realPerson(p){
  if(!FP.humanTemplate)return pedModel({skin:p.skin||'#d8b39a',shirt:p.shirt||'#454f65',pants:p.pants||'#303848',hair:p.hair||'#34251a',ph:p.ph||0});
  const root=cloneSkeleton(FP.humanTemplate),g=new THREE.Group();root.rotation.y=Math.PI/2;root.scale.setScalar(.971);g.add(root);
  root.traverse(o=>{if(!o.isSkinnedMesh)return;o.geometry=o.geometry.clone();o.castShadow=true;o.frustumCulled=false;o.material=o.material.clone();const name=o.material.name;if(name==='Fleece'||name==='Hood')o.material.color.set(p.shirt||'#746452');if(name==='Charcoal denim')o.material.color.set(p.pants||'#303848');if(name==='Waves')o.material.color.set(p.hair||'#34251a');if(['Face','Hands','Neck'].includes(name))o.material.color.set(p.skin||'#d8b39a');});
  if(p.female){g.scale.set(.94,.94,.94);const head=root.getObjectByName('mixamorigHead');if(head){const hair=new THREE.Mesh(new THREE.SphereGeometry(.11,16,12),mat(p.hair||'#34251a'));hair.scale.set(1.05,1.2,.8);hair.position.set(0,.04,-.065);head.add(hair);}}
  const mixer=new THREE.AnimationMixer(root),idle=mixer.clipAction(THREE.AnimationClip.findByName(FP.humanClips,'idle')),walk=mixer.clipAction(THREE.AnimationClip.findByName(FP.humanClips,'walk'));idle.play();walk.play();walk.setEffectiveWeight(0);g.userData={realHuman:true,mixer,idle,walk,mv:0};return g;
}
function animateRealPerson(m,dt,moving){const u=m.userData;if(!u.realHuman)return;u.mv=lerp(u.mv,moving?1:0,Math.min(1,dt*7));u.idle.setEffectiveWeight(1-u.mv);u.walk.setEffectiveWeight(u.mv);u.mixer.update(dt);}
FP.partySnap=()=>{if(!PARTY_ROOM)return null;FP.frameParty(.016);const c=document.createElement('canvas');c.width=640;c.height=360;c.getContext('2d').drawImage(canvas,0,0,640,360);return c.toDataURL('image/jpeg',.78);};

FP.partyGather=()=>{partyPeople.forEach((p,i)=>{p.position.set(2.2+i*.55,0,1.5);p.rotation.y=Math.PI;});};

FP.lightWindow=L=>{if(!FP.ready)return;const b=W_.blds.reduce((best,b)=>!best||hyp(b.cx-L.x,b.cy-L.y)<hyp(best.cx-L.x,best.cy-L.y)?b:best,null);if(!b)return;const x=clamp(L.ex,b.x0,b.x1),z=clamp(L.ey,b.y0,b.y1),y=Math.min(4,b.h*.5);const glow=new THREE.Mesh(new THREE.BoxGeometry(1,1.2,.08),new THREE.MeshBasicMaterial({color:'#ffcd7a'}));glow.position.set(x,H(x,z)+y,z);glow.rotation.y=Math.atan2(L.ex-b.cx,L.ey-b.cy);scene.add(glow);const light=new THREE.PointLight('#ffbc61',6,10,2);light.position.set(x,H(x,z)+y,z);scene.add(light);};

FP.setSatellite=on=>{if(flightGround)flightGround.setSatellite(on);};

// Project only nearby properties; reuse one translucent silhouette for the selected house.
const homeAnchor=new THREE.Vector3();
FP.homePoint=(x,h,z)=>{
  homeAnchor.set(x,h,z).project(camera);
  if(homeAnchor.z>1||homeAnchor.z< -1)return null;
  return [(1+homeAnchor.x)*vw/2,(1-homeAnchor.y)*vh/2];
};
let highlighted=null,homeMesh=null;
const homeMaterial=new THREE.MeshBasicMaterial({color:0xed1744,transparent:true,opacity:.49,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
FP.highlightHome=b=>{
  if(b===highlighted)return;
  if(homeMesh){scene.remove(homeMesh);homeMesh.geometry.dispose();homeMesh=null}
  highlighted=b;
  if(!b)return;
  const shape=new THREE.Shape();
  for(let i=0;i<b.p.length;i+=2){
    const x=b.p[i]-b.cx,z=b.cy-b.p[i+1];
    if(i===0)shape.moveTo(x,z);else shape.lineTo(x,z);
  }
  shape.closePath();
  const geo=new THREE.ExtrudeGeometry(shape,{depth:b.h+.25,bevelEnabled:false});
  geo.rotateX(-Math.PI/2);
  homeMesh=new THREE.Mesh(geo,homeMaterial);
  homeMesh.position.set(b.cx,FlightWorld.ground(b.cx,b.cy),b.cy);
  scene.add(homeMesh);
};

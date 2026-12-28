/* Прохожие: настоящие модели людей (Microsoft Rocketbox, MIT, см. models/people/LICENSE.txt), снятая с человека походка.
   Каждый типаж рисуется одним вызовом: позы лежат в текстуре, кости считает вершинный шейдер. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { scooterOne } from './scooter.mjs?v=g1798499222';

const STAND = 32, SCOOT = 33, PEDAL = 34, PED = 16, WALK = 32;
const TINT = ['#ffffff', '#ffffff', '#c9d6e8', '#e8d3c0', '#b8c4b4', '#d9c1c9', '#9fa8b8', '#e9e2cf'];

function patch(m, bones) {
  m.onBeforeCompile = s => {
    s.uniforms.uBones = { value: bones };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      uniform highp sampler2D uBones; attribute vec4 sIdx,sWgt,aPose; attribute vec3 aTint; varying vec3 vTint; mat4 skM;
      mat4 rowM(float r){ int y=int(r+.5); vec4 a=vec4(0.),b=vec4(0.),c=vec4(0.);
        for(int i=0;i<4;i++){ float w=sWgt[i]; if(w<.004)continue; int x=int(sIdx[i]+.5)*3; a+=w*texelFetch(uBones,ivec2(x,y),0); b+=w*texelFetch(uBones,ivec2(x+1,y),0); c+=w*texelFetch(uBones,ivec2(x+2,y),0); }
        return transpose(mat4(a,b,c,vec4(0.,0.,0.,1.))); }`)
      .replace('void main() {', `void main() { vTint=aTint; skM=rowM(aPose.x); if(aPose.z>.01)skM=skM*(1.-aPose.z)+rowM(aPose.y)*aPose.z; if(aPose.w>.01)skM=skM*(1.-aPose.w)+rowM(${STAND}.)*aPose.w;`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n objectNormal=normalize(mat3(skM)*objectNormal);')
      .replace('#include <begin_vertex>', 'vec3 transformed=(skM*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n varying vec3 vTint;')
      .replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 k=diffuseColor.rgb; float skin=smoothstep(.02,.09,k.r-k.g)*smoothstep(.0,.05,k.g-k.b)*smoothstep(.08,.2,k.r); if(vMapUv.x<.6666)diffuseColor.rgb*=mix(vTint,vec3(1.),skin); }`);
  };
  return m;
}

export function makePeople(scene, lite, base = 'models/people/') {
  const kinds = [], CAP = lite ? 14 : 24, api = { ready: false, sync, kinds };
  const names = lite ? ['m1', 'f1', 'm3', 'f3', 'm5', 'f4'] : ['m1', 'f1', 'm2', 'f2', 'm3', 'f3', 'm4', 'f4', 'm5', 'f5'];
  Promise.all(names.map(load)).then(() => { api.ready = true; }).catch(e => console.warn('people', e));

  async function load(name, slot) {
    const [buf, map] = await Promise.all([fetch(base + name + '.bin').then(r => { if (!r.ok) throw Error(name + ' ' + r.status); return r.arrayBuffer(); }), new THREE.TextureLoader().loadAsync(base + name + '.webp')]);
    const h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 0, 256))); let o = 256;
    const take = (T, n) => { const a = new T(buf.slice(o, o + n * T.BYTES_PER_ELEMENT)); o += a.byteLength; return a; };
    const pos = take(Float32Array, h.nv * 3), rows = take(Float32Array, h.rows * h.bones * 12), uv = take(Uint16Array, h.nv * 2), idx = take(Uint16Array, h.ni), nor = take(Int8Array, h.nv * 4), si = take(Uint8Array, h.nv * 4), sw = take(Uint8Array, h.nv * 4);
    const g = new THREE.BufferGeometry(), A = (n, a, k, norm) => g.setAttribute(n, new THREE.BufferAttribute(a, k, norm));
    A('position', pos, 3); A('normal', nor, 4, true); A('uv', uv, 2, true); A('sIdx', si, 4); A('sWgt', sw, 4, true); g.setIndex(new THREE.BufferAttribute(idx, 1));
    const pose = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4), tint = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3), 3);
    pose.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aPose', pose); g.setAttribute('aTint', tint);
    const bones = new THREE.DataTexture(rows, h.bones * 3, h.rows, THREE.RGBAFormat, THREE.FloatType); bones.needsUpdate = true;
    map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 4;
    const mesh = new THREE.InstancedMesh(g, patch(new THREE.MeshStandardMaterial({ map, roughness: .82, metalness: 0, alphaTest: .45, side: THREE.DoubleSide }), bones), CAP);
    mesh.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: .45, side: THREE.DoubleSide }), bones);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = !lite; mesh.count = 0; mesh.visible = false;
    // only the closest people throw a shadow
    mesh.onBeforeShadow = () => { mesh.userData.n = mesh.count; mesh.count = mesh.userData.near; }; mesh.onAfterShadow = () => { mesh.count = mesh.userData.n; };
    scene.add(mesh); kinds[slot] = { mesh, pose, tint, stride: h.stride };
  }

  /* ---------- bicycle and kick scooter ---------- */
  const paintG = (g, c) => { const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
  const tube = (a, b, r, c) => { const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p), g = new THREE.CylinderGeometry(r, r, d.length(), 7); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2); return paintG(g, c); };
  const ring = (x, r, t, c) => paintG(new THREE.TorusGeometry(r, t, 6, 26).translate(x, r + t, 0), c), box = (x, y, z, w, h, d, c) => paintG(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
  const F = '#23566b', K = '#15181a', S = '#a9b0b4', bike = [];
  for (const x of [-.52, .56]) { bike.push(ring(x, .325, .019, K), ring(x, .3, .008, S)); for (let i = 0; i < 9; i++) { const a = i * Math.PI / 9; bike.push(tube([x - .3 * Math.cos(a), .344 - .3 * Math.sin(a), 0], [x + .3 * Math.cos(a), .344 + .3 * Math.sin(a), 0], .0016, S)); } }
  bike.push(tube([-.01, .4, 0], [-.2, .9, 0], .017, F), tube([-.17, .8, 0], [.36, .84, 0], .017, F), tube([-.01, .4, 0], [.38, .74, 0], .021, F), tube([-.52, .344, .05], [-.01, .4, .03], .011, F), tube([-.52, .344, -.05], [-.01, .4, -.03], .011, F), tube([-.52, .344, .05], [-.17, .8, 0], .009, F), tube([-.52, .344, -.05], [-.17, .8, 0], .009, F),
    tube([.35, .95, 0], [.4, .7, 0], .019, F), tube([.4, .72, .05], [.56, .344, .05], .011, S), tube([.4, .72, -.05], [.56, .344, -.05], .011, S), tube([.35, .95, 0], [.4, 1.02, 0], .013, S), tube([.4, 1.02, -.27], [.4, 1.02, .27], .012, K), box(-.22, .925, 0, .25, .05, .13, K), box(.47, .93, 0, .04, .05, .05, '#f4efe0'), box(-.3, .8, 0, .03, .05, .05, '#c01820'));
  const crank = [paintG(new THREE.TorusGeometry(.085, .008, 5, 20), S), tube([0, 0, .055], [.17, 0, .055], .009, S), tube([0, 0, -.055], [-.17, 0, -.055], .009, S), box(.17, 0, .11, .09, .02, .09, K), box(-.17, 0, -.11, .09, .02, .09, K)];
  const vm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: .3 });
  const inst = (parts, mt = vm) => { const m = new THREE.InstancedMesh(Array.isArray(parts) ? mergeGeometries(parts) : parts, mt, 6); m.count = 0; m.visible = false; m.castShadow = true; m.frustumCulled = false; scene.add(m); return m; };
  const mBike = inst(bike), mCrank = inst(crank), mKick = [0, 1, 2].map(i => inst(...scooterOne(i)));

  const D = new THREE.Object3D(), D2 = new THREE.Object3D(), col = new THREE.Color(); let uid = 0;
  /** people: {x,y,a,h,down?,ride?:'bike'|'scoot',st}; every person keeps own look in p.look */
  function sync(list, cam, dt) {
    if (!api.ready) return;
    const buckets = kinds.map(() => []); let nb = 0; const nk = [0, 0, 0];
    for (const p of list) {
      if (p.look === undefined) { p.look = uid++; p.big = .95 + Math.random() * .08; p.cyc = Math.random(); p.still = 1; p.lx = p.x; p.ly = p.y; p.ra = p.a; }
      const d = Math.min(1.5, Math.hypot(p.x - p.lx, p.y - p.ly)); p.lx = p.x; p.ly = p.y;
      let da = (p.a - p.ra) % (Math.PI * 2); if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2; p.ra += da * (1 - Math.exp(-dt * 7)); // people turn, they do not snap
      p.d2 = (p.x - cam.x) ** 2 + (p.y - cam.z) ** 2;
      const slow = d / Math.max(dt, .004) < .15 ? 1 : 0; p.still += (slow - p.still) * (1 - Math.exp(-dt * 9));
      p.cyc = (p.cyc + (p.ride ? d / 4.2 : d / (1.5 * p.big))) % 1;
      buckets[p.look % kinds.length].push(p);
    }
    kinds.forEach((k, i) => {
      const b = buckets[i].sort((a, c) => a.d2 - c.d2), n = Math.min(b.length, CAP); let near = 0;
      for (let j = 0; j < n; j++) {
        const p = b[j]; if (p.d2 < (lite ? 24 : 48) ** 2) near = j + 1;
        D.position.set(p.x, p.h + (p.down ? .16 : 0), p.y); D.rotation.set(0, -p.ra, p.down ? Math.PI / 2 : (p.lean || 0), 'YXZ'); D.scale.setScalar(p.ride ? 1 : p.big); D.updateMatrix(); k.mesh.setMatrixAt(j, D.matrix);
        if (p.ride === 'bike') { const f = (1 - p.cyc) * PED, r = Math.floor(f) % PED; k.pose.setXYZW(j, PEDAL + r, PEDAL + (r + 1) % PED, f - Math.floor(f), 0); if (nb < 6) { mBike.setMatrixAt(nb, D.matrix); D2.position.set(-.01, .4, 0); D2.rotation.set(0, 0, (1 - p.cyc) * Math.PI * 2); D2.updateMatrix(); mCrank.setMatrixAt(nb++, D2.matrix.premultiply(D.matrix)); } }
        else if (p.ride === 'scoot') { k.pose.setXYZW(j, SCOOT, SCOOT, 0, 0); const q = p.brand || 0; if (nk[q] < 6) mKick[q].setMatrixAt(nk[q]++, D.matrix); }
        else { const f = p.cyc * WALK, r = Math.floor(f) % WALK; k.pose.setXYZW(j, r, (r + 1) % WALK, f - Math.floor(f), p.down ? 1 : p.still); }
        col.set(TINT[Math.floor(p.look / kinds.length + i) % TINT.length]); k.tint.setXYZ(j, col.r, col.g, col.b);
      }
      k.mesh.count = n; k.mesh.visible = n > 0; k.mesh.userData.near = near;
      if (n) { k.mesh.instanceMatrix.needsUpdate = k.pose.needsUpdate = k.tint.needsUpdate = true; }
    });
    for (const [m, n] of [[mBike, nb], [mCrank, nb], ...mKick.map((m, i) => [m, nk[i]])]) { m.count = n; m.visible = n > 0; if (n) m.instanceMatrix.needsUpdate = true; }
  }
  return api;
}

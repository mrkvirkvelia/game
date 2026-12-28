/* Графический слой: атмосфера, HDR-постобработка, материалы города, листва, огни.
   Всё процедурное, без внешних текстур. Подключается до создания материалов. */
import * as THREE from 'three';

/* ---------- values shared by every shader (plain objects: three keeps them by reference) ---------- */
export const U = {
  sunDir: { value: { x: 0, y: 1, z: 0 } }, sunCol: { value: { x: 1, y: .9, z: .7 } },
  haze: { value: { x: .0012, y: .012, z: 5 } },           // density near the ground, falloff with height, camera height
  time: { value: 0 }, night: { value: 0 }, wet: { value: 0 },
};
for (const k of Object.keys(THREE.ShaderLib)) {
  const u = THREE.ShaderLib[k].uniforms; if (!u || !u.fogColor) continue;
  u.hzSun = { value: U.sunDir.value }; u.hzCol = { value: U.sunCol.value }; u.hzPar = { value: U.haze.value };
}
const C = THREE.ShaderChunk;
C.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vHz;\n#endif';
C.fog_vertex = '#ifdef USE_FOG\n vFogDepth=-mvPosition.z; vHz=mvPosition.xyz*mat3(viewMatrix);\n#endif';
C.fog_pars_fragment = `#ifdef USE_FOG
 uniform vec3 fogColor, hzSun, hzCol, hzPar; varying float vFogDepth; varying vec3 vHz;
 #ifdef FOG_EXP2
  uniform float fogDensity;
 #else
  uniform float fogNear, fogFar;
 #endif
#endif`;
// Haze pools near the ground and glows towards the sun
C.fog_fragment = `#ifdef USE_FOG
 { float hzL=length(vHz); vec3 hzD=vHz/max(hzL,.001);
 #ifdef FOG_EXP2
  float fogFactor=1.-exp(-fogDensity*fogDensity*hzL*hzL);
 #else
  float fogFactor=smoothstep(fogNear,fogFar,vFogDepth);
 #endif
  float hzT=hzD.y*hzL*hzPar.y; float hzI=abs(hzT)>.001?(1.-exp(-hzT))/hzT:1.;
  float hzA=1.-exp(-hzPar.x*exp(-max(hzPar.z,0.)*hzPar.y)*hzL*max(hzI,0.));
  float hzS=max(dot(hzD,hzSun),0.);
  vec3 hzC=fogColor+hzCol*(pow(hzS,4.)*.3+pow(hzS,40.)*.3);
  gl_FragColor.rgb=mix(gl_FragColor.rgb,hzC,1.-(1.-fogFactor)*(1.-hzA)); }
#endif`;

/* ---------- noise ---------- */
const NOISE = (() => {
  const N = 256, d = new Uint8Array(N * N * 4), g = [];
  let s = 91; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 4; i++) g.push(Float32Array.from({ length: N * N }, r));
  const vn = (a, x, y, f) => { const m = f, X = x / N * f, Y = y / N * f, i = X | 0, j = Y | 0; let u = X - i, v = Y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const q = (p, o) => a[((p % m) + (o % m) * N)]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = (x + y * N) * 4;
    let a = 0, b = 0, w = .5; for (const f of [4, 8, 16, 32, 64]) { a += vn(g[0], x, y, f) * w; b += vn(g[1], x, y, f * 2) * w; w *= .5; }
    d[k] = a / .97 * 255; d[k + 1] = b / .97 * 255; d[k + 2] = g[2][x + y * N] * 255; d[k + 3] = vn(g[3], x, y, 128) * 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
})();
const HASH = 'float lh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}\n';
const WORLD_V = ['#include <fog_vertex>', '#include <fog_vertex>\n#ifdef USE_INSTANCING\n vLw=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#else\n vLw=(modelMatrix*vec4(transformed,1.)).xyz;\n#endif'];
function patch(m, key, fn) { const old = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { old?.call(m, s, r); s.uniforms.uNight = U.night; s.uniforms.uTime = U.time; s.uniforms.uWet = U.wet; s.uniforms.uNoise = { value: NOISE };
  s.vertexShader = 'varying vec3 vLw;\n' + s.vertexShader.replace(...WORLD_V); s.fragmentShader = 'varying vec3 vLw; uniform float uNight,uTime,uWet; uniform sampler2D uNoise;\n' + HASH + s.fragmentShader; fn(s); }; m.customProgramCacheKey = () => key; m.needsUpdate = true; return m; }

/* ---------- facades: rooms behind the glass, individual lights, uneven panes ---------- */
export function wallLook(m, cells) {
  return patch(m, 'look-wall', s => {
    s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
 float gK=1.-smoothstep(.12,.45,texelRoughness.g); vec3 roomE=vec3(0.); vec2 paneN=vec2(0.);
 { vec2 cuv=vMapUv*${cells}.; vec2 fw=fwidth(cuv); float far=smoothstep(.07,.3,max(fw.x,fw.y));
   vec3 wN=inverseTransformDirection(normalize(vNormal),viewMatrix); vec3 wV=normalize(vLw-cameraPosition); if(dot(wN,wV)>0.)wN=-wN;
   vec2 id=floor(cuv)+floor(wN.xz*9.+.37)*vec2(7.,13.), f=fract(cuv);
   float h1=lh(id), h2=lh(id+31.7), h3=lh(id+77.1);
   float dt=dFdx(vMapUv.x)*dFdy(vMapUv.y)-dFdy(vMapUv.x)*dFdx(vMapUv.y);
   vec3 T=normalize((dFdx(vLw)*dFdy(vMapUv.y)-dFdy(vLw)*dFdx(vMapUv.y))*sign(dt)+1e-6);
   vec3 rd=vec3(dot(wV,T)/3.2,wV.y/3.,max(-dot(wV,wN),.04)/(3.4+h3*2.)); vec3 ro=vec3(f,0.);
   vec3 tt=(step(vec3(0.),rd)-ro)/(rd+vec3(1e-5)); float t=min(min(tt.x,tt.y),tt.z); vec3 hp=ro+rd*t;
   vec3 wc=mix(vec3(.78,.66,.5),vec3(.62,.7,.74),h2); wc=mix(wc,vec3(.75,.5,.42),step(.86,h3));
   if(t==tt.y)wc=rd.y<0.?vec3(.26,.15,.08):vec3(.86,.83,.76); else if(t==tt.x)wc*=.72;
   else { vec2 pf=abs(hp.xy-vec2(.3+.4*h1,.58)); if(pf.x<.12&&pf.y<.1)wc=mix(vec3(.2,.32,.4),vec3(.7,.35,.2),h1); }
   float tz=(.62-ro.z)/rd.z; vec3 fp=ro+rd*tz; if(tz<t&&fp.y<.16+.3*h2&&abs(fp.x-h1)<.3)wc=mix(vec3(.12,.09,.08),vec3(.3,.22,.2),h3);
   float lampD=length((hp-vec3(.5,.92,.5))*vec3(1.,.9,1.));
   float lit=step(h1,.12+.38*uNight)*uNight; vec3 lc=h2<.68?vec3(1.,.6,.27):h2<.88?vec3(1.,.8,.56):vec3(.45,.66,1.);
   lc*=.55+.75*h3; if(h2>.95)lc*=.75+.25*sin(uTime*3.+h1*40.)*sin(uTime*7.3);
   vec3 room=wc*(lit*lc*(2.1*exp(-lampD*1.35)+.16)+vec3(.05,.06,.075)*(1.-uNight)*(1.2-hp.z));
   if(h3>.45){ float cx=min(f.x-.22,.78-f.x)/.56, cw=.1+.32*h2; float cl=1.-smoothstep(cw-.03,cw,cx+.012*sin(f.x*60.)); vec3 cc=mix(vec3(.8,.74,.62),vec3(.6,.42,.34),step(.8,h1));
     room=mix(room,cc*(lit*lc*.42+.085*(1.-uNight))*(.88+.12*sin(f.x*62.)*(1.-smoothstep(.02,.06,fw.x))),cl); }
   vec3 avg=(uNight*.5*vec3(1.,.68,.38)*.42*lit*2.2+vec3(.025,.03,.038)*(1.-uNight));
   roomE=mix(room,avg,far)*gK; paneN=(vec2(h2,h3)-.5)*.05*(1.-far);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.015),gK*.92);
   float gr=texture2D(uNoise,vLw.xz*.013+vLw.y*.021).r, st=texture2D(uNoise,vec2((vLw.x+vLw.z)*.045,vLw.y*.01)).g;
   diffuseColor.rgb*=mix(1.,.78+.44*gr,1.-gK)*mix(1.,.86+.28*st,1.-gK);
   roughnessFactor=mix(roughnessFactor*.95,.055,gK); }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=normalize(normal+vec3(paneN*gK,0.));')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance=roomE;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColorBlended=mix(material.specularColorBlended,vec3(.17,.19,.21),gK);');
  });
}
// Height map of one facade → normal map, so frames, sills and balconies catch the light
export function normalFrom(canvas, k = 2) {
  const w = canvas.width, h = canvas.height, s = canvas.getContext('2d').getImageData(0, 0, w, h).data, o = document.createElement('canvas'); o.width = w; o.height = h;
  const g = o.getContext('2d'), im = g.createImageData(w, h), d = im.data, at = (x, y) => s[(((x + w) % w) + ((y + h) % h) * w) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const nx = (at(x - 1, y) - at(x + 1, y)) * k, ny = (at(x, y + 1) - at(x, y - 1)) * k, l = 1 / Math.hypot(nx, ny, 1), i = (x + y * w) * 4;
    d[i] = (nx * l * .5 + .5) * 255; d[i + 1] = (ny * l * .5 + .5) * 255; d[i + 2] = (l * .5 + .5) * 255; d[i + 3] = 255; }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(o); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

/* ---------- ground: worn asphalt that turns glossy in the evening, crisp grass and paving ---------- */
export function groundLook(m) {
  return patch(m, 'look-ground', s => {
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
 vec2 gp=vLw.xz; float gd=length(vLw-cameraPosition), nr=1.-smoothstep(12.,70.,gd);
 float lum=dot(diffuseColor.rgb,vec3(.3,.59,.11)), mx=max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b), mn=min(min(diffuseColor.r,diffuseColor.g),diffuseColor.b);
 float sat=(mx-mn)/max(mx,.01), asph=smoothstep(.2,.1,lum)*smoothstep(.42,.24,sat), green=(1.-asph)*smoothstep(0.,.025,diffuseColor.g-max(diffuseColor.r,diffuseColor.b)*1.02);
 vec4 n1=texture2D(uNoise,gp*.031), n2=texture2D(uNoise,gp*.23+n1.rg*.2), n3=texture2D(uNoise,gp*1.7);
 float bl=texture2D(uNoise,vec2(gp.x*2.1+n2.r,gp.y*.7)).b*.5+texture2D(uNoise,vec2(gp.x*.6,gp.y*2.3+n2.g)).b*.5; vec3 asphC=vec3(.058,.06,.066)*(.62+.8*n1.r)*(.8+.4*n2.g)+(n3.b-.5)*.028*nr;
 diffuseColor.rgb=mix(diffuseColor.rgb*(1.+(n2.r-.5)*.5+(n3.b-.5)*.3*nr),asphC,asph*.9);
 diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*mix(vec3(.75,.95,.55),vec3(1.2,1.15,.8),n2.g)*mix(1.,.3+.75*bl+.65*n3.a,nr),green);
 float pud=smoothstep(.5,.66,n1.g*.75+n2.r*.25)*uWet, wetK=asph*uWet*(.45+.55*pud)+(1.-asph)*(1.-green)*uWet*.22;
 diffuseColor.rgb*=1.-.35*wetK;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=mix(mix(.95,.8,asph),mix(.42,.09,pud),wetK);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { vec2 b=(n3.ra-.5)*.22+(n2.rg-.5)*.16; normal=normalize(normal+(viewMatrix*vec4(b.x,0.,b.y,0.)).xyz*nr*(1.-pud)); }')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a=1.-clamp(wetK*(.55+.45*pud),0.,.95);');
  });
}

/* ---------- small props painted by instance colour: shop glass and light strips come alive at night ---------- */
const GLASS = ['#506774', '#446475', '#527487', '#537480', '#658b99', '#63849b', '#405c72', '#547989', '#31485a', '#456075', '#557e94', '#284653', '#203e51', '#345d72', '#7394a7', '#5c8293'].map(c => new THREE.Color(c));
export function propLook(m = new THREE.MeshStandardMaterial({ roughness: .78 })) {
  return patch(m, 'look-prop', s => {
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
 float pg=0.; ${GLASS.map(c => `pg=max(pg,1.-smoothstep(.012,.02,distance(diffuseColor.rgb,vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)}))));`).join('')}
 float strip=smoothstep(.87,.92,min(diffuseColor.r,diffuseColor.g*1.1))*step(.33,diffuseColor.r-diffuseColor.b);
 vec2 sc=floor(vLw.xz*.11); float sh=lh(sc+floor(vLw.y*.32)*5.); vec4 sn=texture2D(uNoise,vec2((vLw.x+vLw.z)*.33,vLw.y*.41));
 vec3 shopC=sh<.6?vec3(1.,.63,.3):sh<.85?vec3(1.,.83,.6):vec3(.6,.8,1.); float shelf=smoothstep(.28,.5,abs(fract(vLw.y*1.7+sh)-.5)); vec3 propE=shopC*pg*uNight*(.16+.95*smoothstep(.3,.75,sn.r)*shelf)*step(.22,sh)*(.55+.6*fract(sh*7.));
 diffuseColor.rgb=mix(diffuseColor.rgb*(.86+.28*texture2D(uNoise,vLw.xz*.37+vLw.y*.29).r),diffuseColor.rgb*.35,pg); propE+=mix(vec3(.5,.42,.32),shopC*.6,.5)*pg*(1.-uNight)*(.035+.2*shelf*smoothstep(.35,.7,sn.r))*step(.12,sh);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.07,pg);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=propE+diffuseColor.rgb*strip*uNight*2.6;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColorBlended=mix(material.specularColorBlended,vec3(.2),pg);');
  });
}

/* ---------- foliage: crossed leaf cards around lobes, lit like a volume, swaying ---------- */
function leafTexture(size) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); let s = 17; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.scale(size / 256, size / 256);
  const leaf = (x, y, a, l, v) => { g.save(); g.translate(x, y); g.rotate(a); const q = g.createLinearGradient(0, -l * .3, 0, l * .3); q.addColorStop(0, `rgb(${v * 1.06},${v * 1.04},${v * .86})`); q.addColorStop(1, `rgb(${v * .74},${v * .8},${v * .66})`); g.fillStyle = q;
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * .45, -l * .36, l, 0); g.quadraticCurveTo(l * .45, l * .36, 0, 0); g.fill(); g.strokeStyle = `rgba(255,255,230,.16)`; g.lineWidth = .8; g.beginPath(); g.moveTo(0, 0); g.lineTo(l * .9, 0); g.stroke(); g.restore(); };
  for (let i = 0; i < 230; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 96, l = 20 + r() * 20; leaf(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, a + (r() - .5) * 2.2, l * (1 - d / 330), 95 + r() * 150 * (.45 + d / 180)); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 2; return t;
}
let leafMat = null;
export function foliage(lite) {
  if (leafMat) return leafMat;
  leafMat = new THREE.MeshLambertMaterial({ map: leafTexture(lite ? 256 : 512), vertexColors: true, alphaTest: .42, side: THREE.DoubleSide, alphaToCoverage: true });
  return patch(leafMat, 'look-leaf', s => {
    s.vertexShader = s.vertexShader.replace('void main() {', 'uniform float uTime;\nvoid main() {').replace('#include <begin_vertex>', `#include <begin_vertex>
 #ifdef USE_INSTANCING
 { vec3 o=instanceMatrix[3].xyz; float w=uTime*1.3+o.x*.31+o.z*.27; transformed+=(vec3(sin(w),sin(w*1.7)*.4,cos(w*.83))*.03+vec3(sin(uTime*4.1+position.x*9.+o.x),0.,cos(uTime*3.7+position.y*8.))*.013)*(position.y+1.2); }
 #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', `{ float cd=distance(vLw,cameraPosition); if(cd<8.5){ float ig=smoothstep(.2,.8,texture2D(uNoise,vLw.xy*.55+vLw.zx*.4).r); if(ig>=smoothstep(3.,6.5,cd)*1.02-.005)discard; } }
#include <alphatest_fragment>`).replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;')
      .replace('#include <fog_fragment>', ` { vec3 vd=normalize(vLw-cameraPosition); float tr=pow(max(dot(vd,hzSun),0.),3.); gl_FragColor.rgb+=diffuseColor.rgb*hzCol*vec3(.95,1.15,.35)*(tr*1.1+.1)*(1.-uNight); }
 #include <fog_fragment>`);
  });
}
// plane-tree bark: pale, flaking in olive and cream patches; a trunk right at the lens steps aside
export function bark() {
  return patch(new THREE.MeshStandardMaterial({ roughness: .92 }), 'look-bark', s => {
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
 if(distance(vLw.xz,cameraPosition.xz)<3.1)discard; vec4 k1=texture2D(uNoise,vec2((vLw.x+vLw.z)*.9,vLw.y*.55)), k2=texture2D(uNoise,vec2((vLw.x-vLw.z)*2.7,vLw.y*1.9));
 float fl=smoothstep(.47,.53,k1.r*.7+k2.g*.3), fl2=smoothstep(.55,.6,k1.g*.6+k2.r*.4); diffuseColor.rgb=mix(mix(vec3(.17,.145,.105),vec3(.36,.335,.25),fl),vec3(.24,.25,.17),fl2)*(.75+.5*k2.b);`);
  });
}
// one lobe = a ball of leaf cards of radius ~1; crown = several lobes
export function leafBall(cards, lobes = [[0, 0, 0, 1]], seed = 5) {
  let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, P = [], N = [], Uv = [], Cc = [], I = [], total = lobes.reduce((a, l) => a + l[3] ** 2, 0);
  const n = new THREE.Vector3(), t = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (const [lx, ly, lz, R] of lobes) {
    const core = new THREE.IcosahedronGeometry(R * .74, 0), cp = core.attributes.position; // dark opaque heart, no holes through the crown
    const k0 = P.length / 3; for (let i = 0; i < cp.count; i++) { P.push(cp.getX(i) + lx, cp.getY(i) + ly, cp.getZ(i) + lz); const l = Math.hypot(cp.getX(i), cp.getY(i), cp.getZ(i)); N.push(cp.getX(i) / l, cp.getY(i) / l, cp.getZ(i) / l); Uv.push(.44 + .12 * (i % 3), .47 + .06 * (i % 2)); Cc.push(.3, .32, .3); I.push(k0 + i); }
    const c = Math.max(5, Math.round(cards * R * R / total));
    for (let i = 0; i < c; i++) {
      const y = 1 - 2 * (i + .5) / c, a = i * 2.39996 + r() * .6, q = Math.sqrt(1 - y * y); n.set(Math.cos(a) * q, y, Math.sin(a) * q);
      t.crossVectors(Math.abs(y) > .95 ? new THREE.Vector3(1, 0, 0) : up, n).normalize(); b.crossVectors(n, t);
      const roll = r() * 6.28, tilt = (r() - .5) * 1.3, ct = Math.cos(roll), st = Math.sin(roll), tx = t.clone().multiplyScalar(ct).addScaledVector(b, st), by = b.clone().multiplyScalar(ct).addScaledVector(t, -st).addScaledVector(n, tilt).normalize();
      const sz = R * (.62 + r() * .3), at = R * (.72 + r() * .2), k = P.length / 3;
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const X = lx + n.x * at + (tx.x * u + by.x * v) * sz, Y = ly + n.y * at + (tx.y * u + by.y * v) * sz, Z = lz + n.z * at + (tx.z * u + by.z * v) * sz;
        P.push(X, Y, Z); const mx = X * .55 + (X - lx) * .7, my = Y * .55 + (Y - ly) * .7 + .12, mz = Z * .55 + (Z - lz) * .7, l = Math.hypot(mx, my, mz) || 1; N.push(mx / l, my / l, mz / l);
        Uv.push(u * .5 + .5, v * .5 + .5); const d = Math.min(1, .42 + .34 * THREE.MathUtils.clamp((Y + .8) / 1.6, 0, 1) + .3 * Math.min(1, Math.hypot(X - lx, Y - ly, Z - lz) / (R * 1.2))) * (.88 + r() * .2); Cc.push(d, d, d);
      }
      I.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
  }
  const g = new THREE.BufferGeometry(); for (const [nm, a, z] of [['position', P, 3], ['normal', N, 3], ['uv', Uv, 2], ['color', Cc, 3]]) g.setAttribute(nm, new THREE.Float32BufferAttribute(a, z)); g.setIndex(I); g.computeBoundingSphere(); return g;
}

/* ---------- glowing halos and pools of light on the road ---------- */
export function makeLights(scene, cap) {
  const quad = new THREE.PlaneGeometry(2, 2), geo = new THREE.InstancedBufferGeometry(); geo.index = quad.index; geo.setAttribute('position', quad.attributes.position);
  const at = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), co = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); at.setUsage(THREE.DynamicDrawUsage); co.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('at', at); geo.setAttribute('co', co);
  const halo = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: `attribute vec4 at; attribute vec3 co; varying vec2 q; varying vec3 c; void main(){ q=position.xy; vec4 p=viewMatrix*vec4(at.xyz,1.); float d=-p.z; c=co*exp(-d*.0035)*smoothstep(.6,3.,d); p.xyz*=1.-min(.6,.4/max(d,.5)); p.xy+=q*at.w*(1.+d*.006); gl_Position=projectionMatrix*p; }`,
    fragmentShader: `varying vec2 q; varying vec3 c; void main(){ float r=length(q); if(r>1.)discard; float f=1.-r; gl_FragColor=vec4(c*(pow(f,2.6)*.5+pow(f,14.)*2.4),1.); }` }));
  halo.frustumCulled = false; halo.renderOrder = 6; scene.add(halo);
  const pg = new THREE.InstancedBufferGeometry(), pq = new THREE.PlaneGeometry(2, 2, 6, 6).rotateX(-Math.PI / 2); pg.index = pq.index; pg.setAttribute('position', pq.attributes.position);
  const pa = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), pb = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), pc = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); for (const a of [pa, pb, pc]) a.setUsage(THREE.DynamicDrawUsage); pg.setAttribute('pa', pa); pg.setAttribute('pb', pb); pg.setAttribute('pc', pc);
  // the pool multiplies what is already painted on the road, so lane marks and paving show through
  const pool = new THREE.Mesh(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -30, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: `attribute vec4 pa,pb,pc; varying vec2 q; varying vec4 c; void main(){ q=position.xz; float s=sin(pa.w),k=cos(pa.w); vec2 l=q*pb.xy; vec3 w=pa.xyz+vec3(l.x*k-l.y*s,l.x*pb.z+l.y*pb.w+.05,l.x*s+l.y*k); c=pc; vec4 v=viewMatrix*vec4(w,1.); vec3 n=normalize(vec3(s*pb.w-k*pb.z,1.,-s*pb.z-k*pb.w)); c.rgb*=exp(v.z*.004)*smoothstep(.012,.07,dot(normalize(cameraPosition-w),n)); gl_Position=projectionMatrix*v; }`,
    fragmentShader: `varying vec2 q; varying vec4 c; void main(){ float a; if(c.w>.5){ float u=q.x*.5+.5, w=.16+u*.84; float e=1.-smoothstep(.35,1.,abs(q.y)/w); a=e*smoothstep(0.,.07,u)*pow(1.-u,1.4)*2.2; } else { float r=length(q); a=pow(max(1.-r,0.),1.7); } gl_FragColor=vec4(c.rgb*a,1.); }` }));
  pool.frustumCulled = false; pool.renderOrder = 2; scene.add(pool);
  let nh = 0, np = 0;
  return { begin() { nh = np = 0; }, halo(x, y, z, r, R, G, B) { if (nh >= cap) return; at.setXYZW(nh, x, y, z, r); co.setXYZ(nh++, R, G, B); },
    pool(x, y, z, a, L, W, sx, sz, R, G, B, cone) { if (np >= cap) return; pa.setXYZW(np, x, y, z, a); pb.setXYZW(np, L, W, sx, sz); pc.setXYZW(np++, R, G, B, cone ? 1 : 0); },
    end() { geo.instanceCount = nh; pg.instanceCount = np; halo.visible = nh > 0; pool.visible = np > 0; for (const a of [at, co, pa, pb, pc]) a.needsUpdate = true; } };
}

/* ---------- picture pipeline: MSAA HDR → AO + road reflections → bloom + sun rays → film grade ---------- */
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const DEPTH = `uniform highp sampler2D tDepth; uniform vec4 uProj; uniform vec2 uNF; float vz(vec2 u){ float d=texture2D(tDepth,u).x; return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); } vec3 vp(vec2 u,float z){ return vec3((u*2.-1.+uProj.zw)*uProj.xy*z,-z); }\n`;
const IGN = 'float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }\n';
export class Look {
  constructor(renderer, lite) {
    this.r = renderer; this.lite = lite; this.level = lite ? 2 : 3; this.w = this.h = 1;
    const T = THREE.HalfFloatType, rt = (o = {}) => new THREE.WebGLRenderTarget(1, 1, { type: T, depthBuffer: false, ...o });
    this.main = new THREE.WebGLRenderTarget(1, 1, { type: T, samples: lite ? 2 : 4 }); this.main.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
    this.sub = rt({ count: 2 }); this.sub2 = rt({ count: 2 }); this.rays = rt(); this.mips = Array.from({ length: lite ? 5 : 6 }, () => rt()); this.ups = Array.from({ length: this.mips.length - 1 }, () => rt());
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.quad);
    const mat = (u, f, o = {}) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: f, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false, ...o });
    const v2 = () => ({ value: new THREE.Vector2() }), tx = () => ({ value: null }), dep = () => ({ tDepth: tx(), uProj: { value: new THREE.Vector4() }, uNF: v2() });
    const mrt = { glslVersion: THREE.GLSL3 };
    this.mSub = mat({ ...dep(), tCol: tx(), uPx: v2(), uP: { value: new THREE.Vector2() }, uSsr: { value: 1 }, uUp: { value: new THREE.Vector3(0, 1, 0) }, uAo: { value: 1 } }, `layout(location=0) out vec4 oA; layout(location=1) out vec4 oR; uniform sampler2D tCol; uniform vec2 uPx,uP; uniform float uSsr,uAo; uniform vec3 uUp; varying vec2 vUv;
#define texture2D texture
${DEPTH}${IGN}
vec2 sn(vec2 u){ return (floor(u/uPx)+.5)*uPx; } // depth is read exactly at texel centres, otherwise slanted walls get stripes
void main(){ vec2 c0=sn(vUv+uPx*.25); float z=vz(c0); oA=vec4(1.,min(z,9000.),0.,1.); oR=vec4(0.); if(z>1200.)return; vec3 P=vp(c0,z);
 vec2 ex=vec2(uPx.x,0.),ey=vec2(0.,uPx.y); vec3 r=vp(c0+ex,vz(c0+ex))-P,l=P-vp(c0-ex,vz(c0-ex)),u=vp(c0+ey,vz(c0+ey))-P,d=P-vp(c0-ey,vz(c0-ey));
 vec3 N=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(u.z)<abs(d.z)?u:d)); float n=ign(gl_FragCoord.xy);
 float R=1.5, pr=min(R/(uProj.y*z*2.),.16), a=n*6.2832, occ=0.; const int S=${lite ? 7 : 12};
 for(int i=0;i<S;i++){ float k=(float(i)+.5+n*.5)/float(S); a+=2.39996; vec2 o=vec2(cos(a)*uProj.y/uProj.x,sin(a))*pr*k*k; vec2 q=sn(c0+o); vec3 v=vp(q,vz(q))-P; float dd=dot(v,v); occ+=max(0.,dot(v,N)-.02-z*.0012)/(dd+.05)*smoothstep(R*R*2.2,0.,dd); }
 oA.x=mix(1.,clamp(1.-occ*uAo*2.1/float(S),0.,1.),1.-smoothstep(90.,320.,z));
 float m=1.-texture2D(tCol,vUv).a; if(uSsr<.5||m<.03||dot(N,uUp)<.88||z>170.)return;
 vec3 Vd=normalize(P), Nr=normalize(mix(N,uUp,.75)), D=reflect(Vd,Nr); float fr=.05+.95*pow(1.-max(dot(-Vd,Nr),0.),4.); float t=.25+n*.35; bool hit=false; vec2 h=vec2(0.); float prev=0.;
 for(int i=0;i<${lite ? 14 : 26};i++){ vec3 q=P+D*t; if(q.z>-.3)break; vec2 s=(q.xy/(-q.z)/uProj.xy-uProj.zw)*.5+.5; if(s.x<0.||s.x>1.||s.y>1.||s.y<0.)break; float dz=-q.z-vz(s);
  if(dz>0.&&dz<t*.45+.5){ float a0=prev,b0=t; for(int j=0;j<4;j++){ float c=(a0+b0)*.5; vec3 w=P+D*c; vec2 e=(w.xy/(-w.z)/uProj.xy-uProj.zw)*.5+.5; if(-w.z>vz(e))b0=c; else a0=c; h=e; } hit=true; break; } prev=t; t*=${lite ? '1.5' : '1.26'}; }
 if(hit){ vec3 c=min(texture2D(tCol,h).rgb,vec3(6.)); float e=smoothstep(0.,.1,h.x)*smoothstep(1.,.9,h.x)*smoothstep(1.,.88,h.y); float k=m*clamp(fr*1.5+.08,0.,.85)*e; oR=vec4(c*k*.9,k); } }`, mrt);
    this.mBlur = mat({ tA: tx(), tR: tx(), uPx: v2() }, `layout(location=0) out vec4 oA; layout(location=1) out vec4 oR; uniform sampler2D tA,tR; uniform vec2 uPx; varying vec2 vUv;
void main(){ vec4 c=texture(tA,vUv); float ao=0.,w=0.; for(int i=0;i<4;i++)for(int j=0;j<4;j++){ vec4 s=texture(tA,vUv+(vec2(i,j)-1.5)*uPx); float k=1./(.02+abs(s.y-c.y)/max(c.y*.02,.05)); ao+=s.x*k; w+=k; }
 vec4 r=vec4(0.); float wr=0.; for(int i=-4;i<=4;i++){ float k=exp(-float(i*i)*.09); r+=(texture(tR,vUv+vec2(-.5,float(i)*1.6)*uPx)+texture(tR,vUv+vec2(.8,float(i)*1.6+.7)*uPx))*k; wr+=2.*k; } oA=vec4(ao/w,c.y,0.,1.); oR=r/wr; }`, mrt);
    this.mDown = mat({ t: tx(), uPx: v2(), uK: { value: 0 }, uTh: { value: 1 } }, `uniform sampler2D t; uniform vec2 uPx; uniform float uK,uTh; varying vec2 vUv; vec3 g(vec2 o){ return min(texture2D(t,vUv+o*uPx).rgb,vec3(24.)); }
void main(){ vec3 a=g(vec2(-1.,-1.)),b=g(vec2(1.,-1.)),c=g(vec2(-1.,1.)),d=g(vec2(1.,1.)),e=g(vec2(0.)); vec3 o;
 if(uK>.5){ vec3 s=vec3(0.); float w=0.; vec3 q[5]; q[0]=a;q[1]=b;q[2]=c;q[3]=d;q[4]=e; for(int i=0;i<5;i++){ float l=max(max(q[i].r,q[i].g),q[i].b),k=1./(1.+l); s+=q[i]*k*smoothstep(uTh*.6,uTh*1.7,l); w+=k; } o=s/w; } else o=(a+b+c+d)*.19+e*.24; gl_FragColor=vec4(o,1.); }`);
    this.mUp = mat({ t: tx(), b: tx(), uPx: v2(), uK: { value: .8 } }, `uniform sampler2D t,b; uniform vec2 uPx; uniform float uK; varying vec2 vUv; void main(){ vec3 s=vec3(0.); for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)s+=texture2D(t,vUv+vec2(i,j)*uPx).rgb*float((2-abs(i))*(2-abs(j))); gl_FragColor=vec4(texture2D(b,vUv).rgb+s/16.*uK,1.); }`);
    this.mRay = mat({ tDepth: tx(), uSun: { value: new THREE.Vector3() }, uAsp: { value: 1 } }, `uniform highp sampler2D tDepth; uniform vec3 uSun; uniform float uAsp; varying vec2 vUv; ${IGN}
void main(){ vec2 d=(uSun.xy-vUv); float s=0.,n=ign(gl_FragCoord.xy); for(int i=0;i<${lite ? 14 : 26};i++){ float k=(float(i)+n)/${lite ? 14 : 26}.; vec2 p=vUv+d*k*.92; float sky=step(.999999,texture2D(tDepth,p).x); vec2 q=(uSun.xy-p)*vec2(uAsp,1.); s+=sky*exp(-dot(q,q)*9.); } float o=length(d*vec2(uAsp,1.)); gl_FragColor=vec4(vec3(s/${lite ? 14 : 26}.*exp(-o*1.5)*uSun.z),1.); }`);
    this.mOut = mat({ tCol: tx(), tA: tx(), tR: tx(), tB: tx(), tG: tx(), ...dep(), uPx: v2(), uHalf: v2(), uExp: { value: 1 }, uBloom: { value: .1 }, uSunC: { value: new THREE.Vector3(1, .8, .5) }, uSh: { value: new THREE.Vector3(1, 1, 1) }, uHi: { value: new THREE.Vector3(1, 1, 1) }, uSat: { value: 1.1 }, uCon: { value: 1.05 }, uVig: { value: .3 }, uT: { value: 0 }, uSub: { value: 1 }, uSharp: { value: .25 } },
      `uniform sampler2D tCol,tA,tR,tB,tG; uniform vec2 uPx,uHalf; uniform float uExp,uBloom,uSat,uCon,uVig,uT,uSub,uSharp; uniform vec3 uSunC,uSh,uHi; varying vec2 vUv; ${DEPTH}
vec3 aces(vec3 c){ c*=uExp/.6; const mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); c=A*c; c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.432951)+.238081); return clamp(B*c,0.,1.); }
void main(){ vec3 c=texture2D(tCol,vUv).rgb; vec3 bl=(texture2D(tCol,vUv+vec2(uPx.x,0.)).rgb+texture2D(tCol,vUv-vec2(uPx.x,0.)).rgb+texture2D(tCol,vUv+vec2(0.,uPx.y)).rgb+texture2D(tCol,vUv-vec2(0.,uPx.y)).rgb)*.25; vec3 df=c-bl; c=max(c+clamp(df,-c*.5-.02,c*.5+.02)*uSharp,0.);
 if(uSub>.5){ float z=vz(vUv); vec2 f=vUv/uHalf-.5,b=floor(f); f-=b; float ao=0.,w=0.; vec4 r=vec4(0.); for(int i=0;i<2;i++)for(int j=0;j<2;j++){ vec2 q=(b+vec2(i,j)+.5)*uHalf; vec4 s=texture2D(tA,q); float k=(i==0?1.-f.x:f.x)*(j==0?1.-f.y:f.y)/(.03+abs(s.y-z)/max(z*.02,.04))+1e-4; ao+=s.x*k; r+=texture2D(tR,q)*k; w+=k; } ao/=w; r/=w;
  float L=dot(c,vec3(.3,.59,.11)); ao=mix(ao,1.,smoothstep(1.2,4.,L)); c*=mix(vec3(ao),vec3(1.),vec3(.1,.07,.03)*(1.-ao)); c=c*(1.-r.a)+r.rgb; }
 c+=texture2D(tB,vUv).rgb*uBloom+texture2D(tG,vUv).r*uSunC; c=aces(c);
 float l=dot(c,vec3(.2126,.7152,.0722)); c*=mix(uSh,uHi,smoothstep(.02,.62,l)); c=mix(vec3(l),c,uSat); c=pow(max(c,0.),vec3(1./2.2)); c=mix(c,c*c*(3.-2.*c),uCon);
 vec2 d=vUv-.5; c*=1.-uVig*smoothstep(.12,.75,dot(d,d)*1.7); float n=fract(sin(dot(gl_FragCoord.xy+uT,vec2(12.9898,78.233)))*43758.5453); c+=(n-.5)*.012; gl_FragColor=vec4(c,1.); }`);
    this.grade = this.mOut.uniforms; this.bloomTh = 1; this.v = new THREE.Vector3();
    this.black = new THREE.DataTexture(new Uint8Array(4), 1, 1); this.black.needsUpdate = true;
  }
  size(w, h) { w = Math.max(2, w | 0); h = Math.max(2, h | 0); if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.main.setSize(w, h); const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2); this.sub.setSize(hw, hh); this.sub2.setSize(hw, hh); this.rays.setSize(Math.ceil(w / 4), Math.ceil(h / 4));
    this.mips.forEach((m, i) => { const a = Math.max(2, Math.ceil(w / 2 ** (i + 1))), b = Math.max(2, Math.ceil(h / 2 ** (i + 1))); m.setSize(a, b); this.ups[i]?.setSize(a, b); }); }
  pass(m, target) { this.quad.material = m; this.r.setRenderTarget(target); this.r.render(this.sc, this.cam); }
  // o: {ssr, rays, ao, bloom}
  render(scene, cam, o = {}) {
    const r = this.r, tm = r.toneMappingExposure, ac = r.autoClear; r.autoClear = true;
    r.setRenderTarget(this.main); r.render(scene, cam); const shadowAuto = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.autoClear = false;
    const e = cam.projectionMatrix.elements, D = this.main.depthTexture, col = this.main.texture, hw = this.sub.width, hh = this.sub.height, sub = this.level >= 1;
    for (const m of [this.mSub, this.mOut]) { m.uniforms.tDepth.value = D; m.uniforms.uProj.value.set(1 / e[0], 1 / e[5], e[8], e[9]); m.uniforms.uNF.value.set(cam.near, cam.far); }
    if (sub) { const u = this.mSub.uniforms; u.tCol.value = col; u.uPx.value.set(1 / this.w, 1 / this.h); u.uSsr.value = o.ssr && this.level >= 2 ? 1 : 0; u.uAo.value = o.ao ?? 1; u.uUp.value.set(0, 1, 0).transformDirection(cam.matrixWorldInverse); this.pass(this.mSub, this.sub);
      const b = this.mBlur.uniforms; b.tA.value = this.sub.textures[0]; b.tR.value = this.sub.textures[1]; b.uPx.value.set(1 / hw, 1 / hh); this.pass(this.mBlur, this.sub2); }
    let src = col, sw = this.w, sh = this.h; const dn = this.mDown.uniforms; dn.uTh.value = this.bloomTh;
    this.mips.forEach((m, i) => { dn.t.value = src; dn.uK.value = i ? 0 : 1; dn.uPx.value.set(1 / sw, 1 / sh); this.pass(this.mDown, m); src = m.texture; sw = m.width; sh = m.height; });
    for (let i = this.mips.length - 2; i >= 0; i--) { const u = this.mUp.uniforms; u.t.value = src; u.b.value = this.mips[i].texture; u.uPx.value.set(1 / sw, 1 / sh); this.pass(this.mUp, this.ups[i]); src = this.ups[i].texture; sw = this.ups[i].width; sh = this.ups[i].height; }
    let ray = this.black; if (o.rays > .01) { const s = this.v.set(U.sunDir.value.x, U.sunDir.value.y, U.sunDir.value.z).transformDirection(cam.matrixWorldInverse); if (s.z < -.05) { const k = 1 / -s.z, x = s.x * k * e[0] * .5 + .5, y = s.y * k * e[5] * .5 + .5, off = Math.max(Math.abs(x - .5), Math.abs(y - .5)); if (off < 1.5) { this.mRay.uniforms.tDepth.value = D; this.mRay.uniforms.uSun.value.set(x, y, o.rays * THREE.MathUtils.clamp((1.5 - off) * 1.4, 0, 1)); this.mRay.uniforms.uAsp.value = this.w / this.h; this.pass(this.mRay, this.rays); ray = this.rays.texture; } } }
    const g = this.grade; g.tCol.value = col; g.tA.value = this.sub2.textures[0]; g.tR.value = this.sub2.textures[1]; g.tB.value = src; g.tG.value = ray; g.uPx.value.set(1 / this.w, 1 / this.h); g.uHalf.value.set(1 / hw, 1 / hh); g.uExp.value = tm; g.uSub.value = sub ? 1 : 0; g.uT.value = performance.now() % 997; g.uBloom.value = o.bloom ?? .1;
    this.pass(this.mOut, null); r.autoClear = ac; r.shadowMap.autoUpdate = shadowAuto;
  }
}

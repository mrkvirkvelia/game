// View model projected in a second depth pass. All lengths are fractions of
// the windshield height, so rotation and adaptive pixel density keep the view stable.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function makeCabin() {
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(2*Math.atan(.5)*180/Math.PI,1,.035,8);
  scene.name='HOMES 369 · салон';
  const frame=new T.Group(), console3D=new T.Group(), rim=new T.Group();
  scene.add(frame,console3D,rim);
  const sky=new T.HemisphereLight(0xe0efff,0x657087,1.55);
  const sun=new T.DirectionalLight(0xfff2d8,2.2);sun.position.set(-2,3,1);
  const fill=new T.DirectionalLight(0xa7cfff,.45);fill.position.set(3,2,-2);
  scene.add(sky,sun,fill);
  const material=(color,roughness=.53,metalness=.06)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const leather=material('#242935',.75),coal=material('#10151c',.72),lip=material('#404b59'),
    trim=material('#b6c0cd',.26,.57),chrome=material('#727d89',.39,.45),pearl=material('#f2f4fa',.28,.15);
  const light=c=>new T.MeshBasicMaterial({color:c,toneMapped:false});
  const blue=light('#5dbdfa'),red=light('#ff324c'),white=light('#f6f8ff');
  // Merge stationary trim with matching material. Steering is a separate assembly.
  const groups=new Map();
  const push=(parent,geom,mat,x,y,z,angle=0,pitch=0)=>{
    geom.rotateZ(angle);geom.rotateX(pitch);geom.translate(x,y,z);
    if(!groups.has(parent))groups.set(parent,new Map());
    const parts=groups.get(parent);
    if(!parts.has(mat))parts.set(mat,[]);
    parts.get(mat).push(geom.index?geom.toNonIndexed():geom);
  };
  const box=(parent,mat,x,y,z,w,h,d,r=0,angle=0,pitch=0)=>{
    const geo=r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d);
    push(parent,geo,mat,x,y,z,angle,pitch);
  };
  // Normalized horizontal coordinate from -0.5 to 0.5 inside frame.
  // Windscreen pillars with an interior lining and narrow exposed paint.
  for(const side of [-1,1]){
    box(frame,pearl,side*.539,.245,-1.34,.086,1.23,.043,.012,side*.221);
    box(frame,coal,side*.548,.245,-1.32,.079,1.2,.055,.021,side*.221);
    box(frame,lip,side*.535,.238,-1.295,.061,1.16,.048,.023,side*.221);
    box(frame,leather,side*.54,.238,-1.28,.054,1.16,.035,.017,side*.221);
  }
  box(frame,coal,0,.651,-1.275,1.42,.094,.13,.04);
  box(frame,leather,0,.642,-1.24,1.44,.092,.10,.03);
  box(frame,pearl,.06,-.537,-2.12,1.96,.38,.14,.068);
  box(frame,coal,0,-.38,-1.67,1.88,.13,.12,.054);
  box(frame,leather,0,-.562,-1.46,1.65,.48,.29,.126);
  box(frame,lip,0,-.397,-1.30,1.58,.022,.08,.008);
  box(frame,coal,0,-.57,-1.26,1.58,.33,.17,.05);
  box(frame,chrome,0,-.436,-1.17,1.58,.017,.02,.006);
  box(frame,blue,0,-.446,-1.16,1.58,.003,.008,.001);
  for(const x of [-.424,.435]){
    box(frame,chrome,x,-.481,-1.145,.186,.138,.036,.015);
    box(frame,coal,x,-.480,-1.126,.176,.125,.024,.012);
    for(let i=0;i<6;i++)box(frame,lip,x,-.53+i*.018,-1.112,.16,.006,.016,.002);
    box(frame,trim,x,-.47,-1.1,.036,.012,.014,.005);
  }
  // Dial binnacle in front of the driver.
  box(console3D,leather,0,-.35,-1.11,.683,.34,.185,.09);
  box(console3D,lip,0,-.352,-1.03,.628,.305,.089,.043);
  box(console3D,coal,0,-.35,-1,.61,.285,.099,.043);
  for (const side of [-1,1]){
    box(console3D,coal,side*.145,-.327,-.78,.166,.023,.026,.009,side*.16);
    box(console3D,leather,side*.218,-.316,-.78,.058,.036,.038,.011,side*.16);
    for(let i=0;i<4;i++)box(console3D,chrome,side*(.212+i*.005),-.316,-.76,.0015,.023,.003,0,side*.16);
  }
  const dials=document.createElement('canvas');dials.width=832;dials.height=320;
  const ctx=dials.getContext('2d'),texture=new T.CanvasTexture(dials);
  texture.colorSpace=T.SRGBColorSpace;texture.generateMipmaps=false;texture.minFilter=T.LinearFilter;
  const display=new T.Mesh(new T.PlaneGeometry(.505,.194),new T.MeshBasicMaterial({map:texture,toneMapped:false,alphaTest:.45}));
  display.position.set(0,-.267,-.94);console3D.add(display);
  const arc=(x,r,col,w,a,b)=>{
    ctx.beginPath();ctx.arc(x,161,r,a,b);ctx.strokeStyle=col;ctx.lineWidth=w;ctx.stroke();
  };
  let last='';
  function instruments(car){
    const speed=Math.round(Math.abs(car.v)*3.6);
    const gear=car.v<-.16?'R':car.v>.16?'D':car.brake?'P':'N';
    const key=[speed,gear,Math.round(car.hp),!!car.brake].join('/');
    if(key===last)return;last=key;
    ctx.clearRect(0,0,832,320);ctx.fillStyle='#070f19';ctx.beginPath();
    if(ctx.roundRect)ctx.roundRect(0,0,832,320,54);else ctx.rect(0,0,832,320);ctx.fill();
    const a=.7*Math.PI,b=2.30*Math.PI;
    for(const x of [114,718]){
      const val=x===114?Math.min(1,speed/90):Math.max(0,car.hp/100);
      arc(x,92,'#384254',11,a,b);
      arc(x,92,x===114?'#64c8ff':'#7bedd6',12,a,a+(b-a)*val);
      for(let i=0;i<=30;i++){
        const t=a+i*(b-a)/30;
        arc(x,73,i%5?'#788ba1':'#f2f4ff',i%5?8:21,t-.012,t+.012);
      }
      ctx.textAlign='center';ctx.fillStyle='#baccde';ctx.font='bold 39px Arial';
      ctx.fillText(x===114?'км/ч':'4×4',x,176);
    }
    ctx.textAlign='center';ctx.fillStyle='#fff';ctx.font='bold 124px Arial';ctx.fillText(speed,416,223);
    ctx.fillStyle=car.brake?'#ff3c50':'#83d9ff';ctx.font='bold 54px Arial';ctx.fillText(gear,416,291);
    texture.needsUpdate=true;
  }
  // Moulded wheel, lower spoke, metal inlay, centre badge and thumb switches.
  const ring=(radius,thick,mat,z,start=0,span=Math.PI*2)=>{
    push(rim,new T.TorusGeometry(radius,thick,10,88,span),mat,0,0,z,start);
  };
  ring(.215,.022,coal,0);
  ring(.215,.0224,leather,0,.61,Math.PI-1.22);
  ring(.200,.002,chrome,.014);
  ring(.215,.0229,red,0,Math.PI/2-.026,.052);
  for(const side of [-1,1]){
    box(rim,coal,side*.141,-.01,0,.155,.062,.039,.016,side*.19);
    box(rim,trim,side*.132,-.031,.022,.149,.014,.012,.006,side*.19);
    box(rim,lip,side*.133,-.003,.021,.093,.047,.012,.006,side*.19);
    for(let i=-1;i<2;i++){
      box(rim,coal,side*(.133+i*.027),-.003+i*.005,.03,.024,.035,.009,.003,side*.19);
      box(rim,white,side*(.133+i*.027),-.003+i*.005,.036,.011,.002,.002);
    }
    box(rim,chrome,side*.039,-.133,0,.023,.155,.022,.01,-side*.22);
  }
  box(rim,leather,0,-.018,.018,.204,.158,.067,.054);
  box(rim,coal,0,-.011,.048,.185,.134,.022,.032);
  ring(.034,.003,trim,.063);
  for(const s of [-1,1])box(rim,white,s*.013,0,.064,.009,.035,.004,.001);
  box(rim,white,0,0,.064,.03,.008,.004);
  for(const [parent,sets] of groups)for(const [mat,geos] of sets){
    parent.add(new T.Mesh(mergeGeometries(geos,false),mat));
    for(const g of geos)g.dispose();
  }
  rim.name='Руль';
  return function render(renderer,car,aspect,night){
    const x=-.142*aspect;
    if(camera.aspect!==aspect){camera.aspect=aspect;camera.updateProjectionMatrix()}
    frame.scale.x=aspect;
    console3D.position.x=x*.97;
    rim.scale.setScalar(.619);
    rim.position.set(x*.619,-.456*.619,-.619);
    rim.rotation.order='XYZ';rim.rotation.set(-.145,0,-(car.wheelAngle||0)*2.24);
    sun.intensity=2.2-night*1.95;sky.intensity=1.55-night*.68;
    instruments(car);
    const previous=renderer.autoClear;
    renderer.autoClear=false;
    try{renderer.clearDepth();renderer.render(scene,camera)}finally{renderer.autoClear=previous}
  };
}

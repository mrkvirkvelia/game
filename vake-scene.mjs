import {propLook,foliage,leafBall,U,groundLook} from './look.mjs?v=g1798499222';
export function districtScene(T,scene,world,city){
 const root=new T.Group(),geometry=new T.BoxGeometry(),dummy=new T.Object3D();
 scene.add(root);
 const batch=new T.InstancedMesh(geometry,propLook(),6000);
 const lights=new T.InstancedMesh(geometry,new T.MeshBasicMaterial(),72);
 root.add(batch,lights);batch.castShadow=batch.receiveShadow=true;
 const signs=[],color=new T.Color();
 let ox=Infinity,oy=Infinity,lamps=[],timer=0;
 const box=(x,h,y,w,b,d,a,c,m=batch)=>{
   if(m.count>=m.instanceMatrix.count)return;
   dummy.position.set(x,h,y);dummy.scale.set(w,b,d);dummy.rotation.y=-a;dummy.updateMatrix();
   m.setMatrixAt(m.count,dummy.matrix);m.setColorAt(m.count++,color.set(c));
 };
 function sign(i,p){
   if(!signs[i]){
     const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;
     const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
     const board=new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map}));
     root.add(board);signs.push(board);
   }
   const s=signs[i],[x,y,dx,dy,w]=p.front,a=Math.atan2(dy,dx);
   const home=p.k==='home',h=world.ground(x,y)+(home?2.87:3.55);
   const d=x< -2210&&x> -2340&&Math.abs(y+127-(x+2334)*.22)<3?1.22:.44;
   const height=home?.47:.88;
   s.visible=true;s.position.set(x-dy*d,h,y+dx*d);
   s.rotation.y=-a;s.scale.set(w,height,1);
   box(x-dy*d/2,h,y+dx*d/2,w+.08,height+.08,d-.03,a,'#242c30');
   if(!home&&w>2.5&&p.sab){
     const piece=(u,b,z,W,H,D,c)=>box(x+dx*u-dy*z,h-3.55+b,y+dy*u+dx*z,W,H,D,a,c);
     const frame='#233139';
     piece(0,1.45,.17,w,3.12,.37,frame);
     const n=Math.max(2,Math.floor(w/1.23)),step=w/n;
     for(let j=0;j<n;j++){
       const u=-w/2+step*(j+.5);
       piece(u,1.46,.385,step-.09,2.65,.055,j===0?'#31485a':'#537480');
       piece(u,2.39,.424,step-.1,.06,.05,frame);
       if(j===0)piece(u+.31,1.14,.46,.04,.53,.09,'#d6dcd9');
       else if(p.k==='market'||p.k==='pharmacy'){
         for(const v of [.65,1.12,1.59])piece(u,v,.43,step-.19,.065,.05,'#acc1bf');
       }
     }
     piece(0,3,.68,w+.05,.14,1.27,p.k==='food'?'#863c23':frame);
     piece(0,2.9,1.16,w-.13,.045,.1,'#fff4c3');
   }
   if(s.userData.id===p.id)return;
   s.userData.id=p.id;
   const map=s.material.map,g=map.image.getContext('2d');
   g.fillStyle=({home:'#123767',food:'#802f25',market:'#0b5946',pharmacy:'#007457'})[p.k]||'#242836';
   g.fillRect(0,0,512,96);
   g.font='bold 61px system-ui';g.textAlign='center';g.fillStyle='white';
   const words=home?p.n.split(', ').at(-1):p.n;
   g.translate(256,0);g.scale(5.33*height/w,1);
   g.fillText(words,0,69,90*w/height);g.resetTransform();map.needsUpdate=true;
 }
 // Close-up road paint stays sharp even with low-resolution satellite tiles.
 const paintGeo=new T.BufferGeometry(),surface=new T.Mesh(paintGeo,new T.MeshLambertMaterial({vertexColors:true}));
 root.add(surface);
 const verts=new T.BufferAttribute(new Float32Array(150000),3),inks=new T.BufferAttribute(new Float32Array(150000),3);
 {const up=new Float32Array(150000);for(let i=1;i<150000;i+=3)up[i]=1;paintGeo.setAttribute('normal',new T.BufferAttribute(up,3));}paintGeo.setAttribute('position',verts);paintGeo.setAttribute('color',inks);surface.frustumCulled=false;
 const gaps=new Map();
 function W_kerbGap(u,z){const k=u+(z>Avenue.center(u)?'s':'n');if(!gaps.has(k)){const dir=z>Avenue.center(u)?1:-1,r=nearestRoad(u,z+dir*5,9,5);gaps.set(k,!!r&&r.r.en!=='Ilia Chavchavadze Avenue'&&r.d<r.r.w/2+1)}return gaps.get(k)}
 function repaint(x,y){
   if(typeof Walkers!=='undefined')Walkers.init();surface.visible=x>Avenue.min-170&&x<Avenue.max+170&&Math.abs(y-Avenue.center(x))<200;
   if(!surface.visible)return;
   let count=0;
   const yellow=new T.Color('#ffca29'),white=new T.Color('#ede9db'),path=new T.Color('#6f4a42');
   const vertex=(p,c)=>{verts.setXYZ(count,p[0],p[1],p[2]);inks.setXYZ(count++,c.r,c.g,c.b)};
   const pt=(u,d)=>{const z=Avenue.pos(u,d).y;return [u,world.ground(u,z)+.038,z]};
   const from=Math.max(Avenue.min,Math.floor(x)-186),to=Math.min(Avenue.max,Math.ceil(x)+186);
   for(const d of [-7.32,-3.83,-3.48,0,3.48,3.83,7.32]){
     const c=Math.abs(d)>7?white:yellow;
     let a,b;
     for(let u=from;u<=to;u++){
       const off=d+Math.sign(d)*Avenue.width(u),l=pt(u,off-.088),r=pt(u,off+.088);
       if(a)for(const v of [a,b,l,l,b,r])vertex(v,c);
       a=l;b=r;
     }
   }
   // granite kerb
   const kerb=new T.Color('#c9c3b6'),face=new T.Color('#6f6a62');
   for(const s of [-1,1]){let a;for(let u=from;u<=to;u+=2){
     const o=s*(9.72+Avenue.width(u)),z=Avenue.pos(u,o).y,gap=(Avenue.zebras||[]).some(q=>Math.abs(q-u)<2.6)||W_kerbGap(u,z),h=gap?0:.1,l=[pt(u,o),pt(u,o),pt(u,o+s*.2),pt(u,o+s*.34)];l[1][1]+=h;l[2][1]+=h;l[3][1]+=h-.05;
     if(a&&!gap)for(let i=0;i<3;i++){const q=[a[i],a[i+1],l[i],l[i+1]];for(const k of s>0?[0,2,1,1,2,3]:[0,1,2,2,1,3])vertex(q[k],i?kerb:face)}
     a=gap?null:l}}
   for(let u=Avenue.min+22;u<to;u+=39){
     if(u<from)continue;
     for(const dir of [-1,1]){
       const arrow=(v,d)=>pt(u+v*dir,dir*(d-1.83-Avenue.width(u+v*dir)));
       for(const v of [[2.4,0],[.34,-.59],[.34,.59],[.5,-.14],[-2,-.14],[.5,.14],[.5,.14],[-2,-.14],[-2,.14]])vertex(arrow(...v),yellow);
     }
   }
   // letters and the bicycle: strokes in lane coordinates, d to the right and v ahead of the driver
   const stroke=(at,list,t,c)=>{for(const [d0,v0,d1,v1] of list){const L=Math.hypot(d1-d0,v1-v0)||1,a=-(v1-v0)/L*t,b=(d1-d0)/L*t,e=(d1-d0)/L*t*.9,f=(v1-v0)/L*t*.9;
     const q=[at(v0+b-f,d0+a-e),at(v0-b-f,d0-a-e),at(v1+b+f,d1+a+e),at(v1-b+f,d1-a+e)];const up=(q[1][0]-q[0][0])*(q[2][2]-q[0][2])-(q[1][2]-q[0][2])*(q[2][0]-q[0][0])<0;for(const i of up?[0,1,2,2,1,3]:[0,2,1,1,2,3])vertex(q[i],c)}};
   const poly=p=>p.slice(1).map((b,i)=>[...p[i],...b]);
   const word=[[-1,poly([[-.24,0],[-.24,2],[.12,2],[.22,1.75],[.22,1.3],[.12,1.05],[-.24,1.05]]).concat(poly([[.12,1.05],[.24,.78],[.24,.27],[.12,0],[-.24,0]]))],[0,poly([[-.24,2],[-.24,.3],[-.1,0],[.1,0],[.24,.3],[.24,2]])],[1,poly([[.24,1.7],[.1,2],[-.1,2],[-.24,1.7],[-.24,1.35],[.24,.65],[.24,.3],[.1,0],[-.1,0],[-.24,.3]])]];
   for(let u=Avenue.min+41.5;u<to;u+=78)if(u>from)for(const dir of [-1,1])for(const [i,l] of word)
     stroke((v,d)=>pt(u+v*dir,dir*(d+i*.78-1.83-Avenue.width(u+v*dir))),l,.055,yellow);
   const ring=(d,v)=>Array.from({length:12},(_,i)=>[d+.27*Math.cos(i*Math.PI/6),v+.42*Math.sin(i*Math.PI/6),d+.27*Math.cos((i+1)*Math.PI/6),v+.42*Math.sin((i+1)*Math.PI/6)]);
   const cycle=[...ring(-.36,.42),...ring(.36,.42),...poly([[-.36,.42],[-.2,1.02],[.2,1.02],[0,.42],[-.36,.42]]),[0,.42,-.24,1.18],[-.35,1.18,-.12,1.18],[.36,.42,.17,1.28],[.17,1.28,.33,1.28]];
   for(const dir of [-1,1]){
     let a,b;
     for(let u=from;u<=to;u++){
       const o=Avenue.bikeOffset(u,dir),wide=Math.abs(o)>9.8+Avenue.width(u),l=wide?[pt(u,o-.8),pt(u,o-.7),pt(u,o+.7),pt(u,o+.8)]:[null,null,pt(u,o+dir*.74),pt(u,o+dir*.9)];
       if(!wide&&dir<0)l.push(l.splice(2,1)[0]);
       if(a&&b===wide)for(const i of wide?[0,2]:[2])for(const v of [a[i],a[i+1],l[i],l[i],a[i+1],l[i+1]])vertex(v,white);
       if(a&&wide&&b)for(const v of [a[1],a[2],l[1],l[1],a[2],l[2]])vertex(v,path);
       a=l;b=wide;
     }
     for(let u=Avenue.min+30;u<to;u+=42){
       if(u<from||(Avenue.zebras||[]).some(z=>Math.abs(z-u-1.5)<5))continue;
       const at=(v,d)=>{const s=u+v*dir,p=pt(s,Avenue.bikeOffset(s,dir)+dir*d);p[1]+=.012;return p};
       stroke(at,cycle,.035,white);stroke(at,[[0,2.1,0,3.3],[0,3.35,-.28,2.95],[0,3.35,.28,2.95]],.05,white);
     }
   }
   for(const z of Avenue.zebras||[]){
     if(z<from||z>to)continue;const w=Avenue.width(z);
     for(let d=-9.4-w;d<=9.45+w;d+=1.05){if(w>.9&&Math.abs(d)<1.7)continue;const q=[pt(z-1.7,d-.27),pt(z-1.7,d+.27),pt(z+1.7,d-.27),pt(z+1.7,d+.27)];for(const v of q)v[1]+=.014;for(const i of [0,1,2,2,1,3])vertex(q[i],white)}
   }
   paintGeo.setDrawRange(0,count);verts.needsUpdate=inks.needsUpdate=true;
 }
 // Three independent bays. The glass spine runs along the platform,
 // with seats facing both bus lanes. Curbside stops face the street.
 function shelter(x,y,a,index,side=0){
   const h=world.ground(x,y),c=Math.cos(a),s=Math.sin(a);
   const add=(u,v,z,w,b,d,col)=>box(x+c*u-s*z,h+v,y+s*u+c*z,w,b,d,a,col);
   const steel='#182b36',depth=side?1.78:2.64,back=side*.61;
   add(0,3.05,0,5.65,.22,depth,steel);
   add(0,3.18,0,5.39,.07,depth-.21,'#657681');
   if(side)add(0,.035,0,5.9,.14,1.95,'#b8b4ac');
   for(const u of [-2.38,0,2.38])add(u,1.55,back,.1,2.92,.11,steel);
   for(const u of [-1.2,1.2]){
     add(u,1.32,back,2.28,1.59,.055,'#658b99');
     add(u,1.54,back,2.28,.065,.077,'#c8dfdf');
   }
   for(const dir of side?[-side]:[-1,1]){
     add(0,2.94,dir*(depth/2-.14),5.5,.08,.12,'#fff5cc');
     for(const u of [-1.72,1.72])add(u,.41,back+dir*.33,.1,.56,.44,steel);
     for(const v of [.22,.39,.56])add(0,.68,back+dir*v,4.16,.1,.15,'#ba7640');
     add(0,1,back+dir*.145,4.16,.41,.08,'#a76037');
     const z=dir*(depth/2-.08);
     add(0,2.58,z,2.7,.59,.11,'#0e1824');
     // LED bay number and two rows of amber timetable marks.
     const segs=[[0,.16],[.12,.08],[.12,-.08],[0,-.16],[-.12,-.08],[-.12,.08],[0,0]];
     for(const j of [[1,2],[0,1,6,4,3],[0,1,6,2,3]][index]){
       const [du,dv]=segs[j];
       add(dir*(-1.04+du),2.58+dv,z+dir*.074,du?.04:.26,du?.17:.04,.035,'#ffb631');
     }
     for(const row of [-1,1])for(const u of [-.42,.29,.96])
       add(u*dir,2.58+row*.093,z+dir*.073,.53,.062,.035,'#ff832a');
   }
 }
 function platform(x){
   const {y,a}=Avenue.pos(x),co=Math.cos(a),si=Math.sin(a);
   for(let k=-14;k<=14;k++){
     const u=x+k*co,v=Avenue.pos(u).y,h=world.ground(u,v);
     box(u,h+.05,v,1.05,.23,2.78,a,'#b7b4a8');
     for(const dir of [-1,1])box(u-dir*si*1.23,h+.185,v+dir*co*1.23,1.05,.04,.18,a,'#f1bb38');
   }
   for(const [i,k] of [-7.2,0,7.2].entries()){
     const p=Avenue.pos(x+k*co);shelter(p.x,p.y,p.a,i);
   }
   for(const dir of [-1,1])for(const k of [12,14])
     box(x+dir*co*k,world.ground(x+dir*co*k,y+dir*si*k)+.7,y+dir*si*k,.12,1.12,.12,a,'#28343d');
 }
 // hedges, benches, bins, café terraces, fountains
 const bushes=new T.InstancedMesh(leafBall(16,[[0,0,0,1]],7),foliage(true),700),shades=new T.InstancedMesh(new T.ConeGeometry(1.45,.55,8,1,true).rotateY(Math.PI/8),new T.MeshStandardMaterial({roughness:.9,side:T.DoubleSide}),60),water=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,20),new T.MeshStandardMaterial({color:'#5f8f9e',roughness:.06,metalness:.1}),24);
 for(const m of [bushes,shades,water]){m.castShadow=m!==water;m.receiveShadow=true;m.count=0;m.frustumCulled=false;root.add(m)}
 const put=(m,x,h,y,sx,sy,sz,a,c)=>{if(m.count>=m.instanceMatrix.count)return;dummy.position.set(x,h,y);dummy.scale.set(sx,sy,sz);dummy.rotation.y=a;dummy.updateMatrix();m.setMatrixAt(m.count,dummy.matrix);if(c)m.setColorAt(m.count,color.set(c));m.count++};
 const rand=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s)};
 function bench(X,Y,a){const h=world.ground(X,Y),c=Math.cos(a),s=Math.sin(a),add=(u,v,z,w,b,d,k)=>box(X+c*u-s*z,h+v,Y+s*u+c*z,w,b,d,a,k);
   for(const z of [-.18,0,.18])add(0,.46,z,1.75,.05,.13,'#9a6538');for(const v of [.66,.82])add(0,v,-.27,1.75,.11,.045,'#9a6538');for(const u of [-.7,.7]){add(u,.23,0,.07,.46,.46,'#22292d');add(u,.68,-.29,.06,.46,.05,'#22292d')}}
 function bin(X,Y){const h=world.ground(X,Y);box(X,h+.48,Y,.4,.82,.4,.3,'#39434a');box(X,h+.93,Y,.45,.07,.45,.3,'#22292d')}
 function life(x,y){
   bushes.count=shades.count=water.count=0;
   const ex=city.extra?.street;
   if(ex){for(const [X,Y] of ex.bench)if(hyp(X-x,Y-y)<95&&!Avenue.near(X,Y,10.5))bench(X,Y,rand(X)*6.28);
     for(const [X,Y] of ex.bin)if(hyp(X-x,Y-y)<95)bin(X,Y);
     for(const [X,Y] of ex.fountain)if(hyp(X-x,Y-y)<190){const h=world.ground(X,Y);put(water,X,h+.3,Y,3.3,.5,3.3,0,'#b9b3a6');put(water,X,h+.42,Y,3,.32,3,0,'#5f8f9e');for(const [H,r] of [[2.6,.1],[1.7,.24],[.95,.5]])put(water,X,h+.5+H/2,Y,r,H,r,0,'#dceef4')}}
   if(Avenue.near(x,y,150))for(let k=Math.ceil((x-125)/6);k<=(x+125)/6;k++)for(const side of [-1,1]){
     const u=k*6+(side>0?3:0),o=11.25+Avenue.width(u);if(u<Avenue.min+6||u>Avenue.max-6||Math.abs(Math.abs(Avenue.bikeOffset(u,side))-o)<2.3||(Avenue.zebras||[]).some(z=>Math.abs(z-u)<5.2))continue;
     const p=Avenue.pos(u,side*o),r=nearestRoad(p.x,p.y,16,5);if(collide(p.x,p.y,1,false)||r&&r.r.en!=='Ilia Chavchavadze Avenue'&&r.d<r.r.w/2+3.4||ent.cars.some(c=>c.parkId!=null&&hyp(c.x-p.x,c.y-p.y)<4.6))continue;
     const kind=((k*7+(side>0?3:0))%9+9)%9,h=world.ground(p.x,p.y),c=Math.cos(p.a),s=Math.sin(p.a);
     if(kind<6){box(p.x,h+.07,p.y,5.9,.2,.98,p.a,'#a7a49b');box(p.x,h+.13,p.y,5.66,.14,.76,p.a,'#4a3b2c');for(let i=0;i<7;i++){const d=-2.5+i*.83,q=.5+rand(k*31+i+side)*.16;put(bushes,p.x+c*d,h+.2+q*.6,p.y+s*d,q*1.1,q,q*.95,rand(i+k)*6,['#5f7f3c','#6c8c44','#55763a'][i%3])}}
     else if(kind===7){bench(p.x,p.y,p.a+(side>0?0:Math.PI));bin(p.x+c*1.6,p.y+s*1.6)}
   }
   let tables=0;for(const p of city.around(x,y,85)){if(p.k!=='food'||!p.front||tables>=16)continue;const [X,Y,dx,dy,w]=p.front;
     for(const f of w>5?[-.3,.3]:[0]){const X1=X+dx*w*f-dy*2.1,Y1=Y+dy*w*f+dx*2.1;if(collide(X1,Y1,.8,false)||Walkers.onRoad(X1,Y1,-1.2))continue;tables++;const h=world.ground(X1,Y1),a=Math.atan2(dy,dx),c=Math.cos(a),s=Math.sin(a);
       box(X1,h+.73,Y1,.72,.045,.72,a,'#d8cdb8');box(X1,h+1.3,Y1,.05,2.6,.05,a,'#c8ccce');put(shades,X1,h+2.55,Y1,1,1,1,-a,['#e9dfca','#7c2b26','#2f5b4a','#e9dfca'][p.id%4]);
       for(const d of [-.72,.72]){box(X1+c*d,h+.44,Y1+s*d,.42,.05,.42,a,'#3b3029');box(X1+c*d*1.27,h+.68,Y1+s*d*1.27,.05,.46,.42,a,'#3b3029');box(X1+c*d,h+.21,Y1+s*d,.34,.42,.34,a,'#2b2622')}}}
   for(const m of [bushes,shades,water]){m.visible=m.count>0;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}
 }
 const plaques=new Map();
 function subway(p){
   const x=p.ex,y=p.ey,h=world.ground(x,y);
   let dx=p.ux,dy=p.uy;
   if((p.rx-x)*(-dy)+(p.ry-y)*dx<0){dx=-dx;dy=-dy}
   const a=Math.atan2(dy,dx);
   const piece=(u,b,z,w,H,D,c)=>box(x+dx*u-dy*z,h+b,y+dy*u+dx*z,w,H,D,a,c);
   const steel='#263847',silver='#c3cdd1';
   piece(0,.035,0,4.6,.14,2.7,'#939d9d');
   for(const side of [-1,1]){
     const u=side*3.33,b=world.ground(x+dx*u,y+dy*u)-h;
     if(collide(x+dx*u,y+dy*u,.94,false))continue;
     piece(u,b+.26,0,1.72,.54,.92,'#a7a49b');
     piece(u,b+.58,0,1.64,.18,.84,'#355738');
     for(let k=-2;k<=2;k++)piece(u+k*.31,b+.74,0,.3,.37+.06*(k%2),.72,'#638044');
   }
   // Concrete apron, tactile strip and side handrails.
   for(let i=-4;i<=4;i++)for(let j=0;j<2;j++){
     const z=1.71+j*.53,b=world.ground(x+cX(i,z),y+cY(i,z))-h;
     piece(i*.53,b+.02,z,.522,.085,.522,j?'#cfc4ac':'#f5b932');
   }
   function cX(i,z){return dx*i*.53-dy*z}
   function cY(i,z){return dy*i*.53+dx*z}
   for(const r of [-1,1]){
     piece(r*1.68,1.06,0,.064,.064,2.48,silver);
     for(const k of [-1,1])piece(r*1.68,.55,k,.055,1,.055,silver);
   }
   for(const side of [-1,1]){
     piece(1.98*side,.51,0,.25,1.05,2.65,'#98a29f');
     piece(1.98*side,1.12,0,.21,.1,2.73,steel);
     for(const z of [-1.1,1.1])piece(1.98*side,1.56,z,.14,3.23,.14,steel);
     piece(1.98*side,1.89,0,.061,1.41,2.08,'#547989');
     piece(1.98*side,2.65,0,.19,.09,2.62,silver);
   }
   piece(0,1.32,-1.19,3.88,2.6,.15,'#19262c');
   for(let j=0;j<5;j++)piece(0,.55-j*.101,-.97+j*.38,3.7,.18,.4,'#687678');
   piece(0,2.98,0,4.48,.53,2.96,steel);
   piece(0,3.29,0,4.61,.12,3.1,silver);
   piece(0,2.7,1.19,3.8,.065,.1,'#ffffe6');
   piece(0,3.84,0,1.16,1.16,1.16,'#a31b35');
   if(!plaques.has(p.id)){
     const group=new T.Group();
     group.position.set(x,h,y);group.rotation.y=-a;
     const panel=(w,H,b,z,text,red,rot=0)=>{
       const cv=document.createElement('canvas');cv.width=red?128:768;cv.height=128;
       const g=cv.getContext('2d');g.fillStyle=red?'#d51434':'#172d43';g.fillRect(0,0,cv.width,128);
       g.fillStyle='#fff';g.textAlign='center';g.font=red?'900 111px system-ui':'bold 64px system-ui';
       g.fillText(text,cv.width/2,red?104:84,cv.width-20);
       const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
       const m=new T.Mesh(new T.PlaneGeometry(w,H),new T.MeshBasicMaterial({map}));
       m.rotation.y=rot;m.position.set(Math.sin(rot)*z,b,Math.cos(rot)*z);group.add(m);
     };
     for(let j=0;j<4;j++)panel(1.16,1.16,3.84,.594,'M',true,j*Math.PI/2);
     const ge={'Delisi':'დელისი','Vazha-Pshavela':'ვაჟა-ფშაველა','Medical University':'სამედიცინო უნივერსიტეტი','Technical University':'ტექნიკური უნივერსიტეტი','State University':'სახელმწიფო უნივერსიტეტი'};
     panel(4.44,.56,2.98,1.51,ge[p.en]+'  ·  '+p.n,false);
     for(const r of [-1,1])panel(2.84,.48,2.98,2.25,p.en,false,r*Math.PI/2);
     root.add(group);plaques.set(p.id,group);
   }
   plaques.get(p.id).visible=true;
 }
 function update(x,y,dt){
   if(x< -7560||x>830||y< -3380||y>1370){root.visible=false;return}
   root.visible=true;
   timer+=dt;
   if(hyp(x-ox,y-oy)>15){
     ox=x;oy=y;repaint(x,y);batch.count=0;lamps=[];let labels=0;
     for(const stop of Avenue.stops)if(hyp(stop-x,Avenue.center(stop)-y)<178)platform(stop);
     for(const group of plaques.values())group.visible=false;
     const distance=p=>hyp(p.ex-x,p.ey-y);
     const points=city.around(x,y,148).sort((a,b)=>distance(a)-distance(b));
     for(const p of points){
       const {ux,uy,width,rx,ry,k}=p,angle=Math.atan2(uy,ux);
       if(k==='metro'){subway(p);continue}
       if(p.front&&labels<28&&distance(p)<108)sign(labels++,p);
       if(p.island)continue;
       if(k==='cross'){
         if(p.avenue)continue; // painted from pavement to pavement in repaint
         const n=Math.floor(width/1.1);
         for(let j=0;j<n;j++){
           const r=(j-(n-1)/2)*1.05,X=rx-uy*r,Y=ry+ux*r;
           box(X,world.ground(X,Y)+.047,Y,3.2,.035,.5,angle,'#fff9dc');
         }
         continue;
       }
       const side=(p.x-rx)*(-uy)+(p.y-ry)*ux<0?-1:1;
       const r=(width/2+.85)*(k==='light'?1:side);
       let X=rx-uy*r,Y=ry+ux*r,h=world.ground(X,Y);
       if(k==='light'){
         box(X,h+1.75,Y,.12,3.5,.12,angle,'#32434c');
         box(X,h+3.5,Y,.36,1.44,.54,angle,'#182533');
         lamps.push({X,Y,h,angle,p});continue;
       }
       if(k==='bus'){
         if(p.sab){
           const u=side*(width/2+1.56);
           shelter(rx-uy*u,ry+ux*u,angle,0,side);
           continue;
         }
         const offset=side*(width/2+1.52);
         X=rx-uy*offset;Y=ry+ux*offset;
         for(const [i,k] of [-6.6,0,6.6].entries())
           shelter(X+ux*k,Y+uy*k,angle,i,side);
       }
     }
     life(x,y);
     for(let i=labels;i<signs.length;i++)signs[i].visible=false;
     batch.instanceMatrix.needsUpdate=true;if(batch.instanceColor)batch.instanceColor.needsUpdate=true;
     batch.boundingSphere=null;batch.visible=batch.count>0;timer=1;
   }
   for(const s of signs)s.material.color.setScalar(.8+U.night.value*.75);
   lights.material.color.setScalar(1.1+U.night.value*2.6);
   if(timer>.15){
     timer=0;lights.count=0;
     for(const {X,Y,h,angle,p} of lamps){
       const phase=city.phase(p);
       ['red','amber','green'].forEach((t,i)=>box(X,h+3.94-i*.44,Y,.41,.32,.33,angle,t===phase?['#ff1224','#ffbe18','#18f082'][i]:'#38404c',lights));
     }
     lights.instanceMatrix.needsUpdate=true;if(lights.instanceColor)lights.instanceColor.needsUpdate=true;
     lights.boundingSphere=null;lights.visible=lights.count>0;
   }
 }
 return update;
}

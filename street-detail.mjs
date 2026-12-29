import {propLook,foliage,leafBall,U,groundLook} from './look.mjs?v=g1798524752';
// Street furniture and façade relief. Visual only, independent of vehicle contact.
export function streetDetails(T,scene,world,lamps,lite){
  const material=propLook(),cube=new T.BoxGeometry();
  function batch(){
    const pieces=[];
    return {
      add(x,h,z,yaw,w,dy,d,color,slope=0){
        const m=new T.Matrix4().makeRotationY(-yaw);
        if(slope)m.multiply(new T.Matrix4().makeRotationZ(slope));
        m.scale(new T.Vector3(w,dy,d)).setPosition(x,h,z);
        pieces.push([m,color]);
      },
      finish(){
        if(!pieces.length)return null;
        const mesh=new T.InstancedMesh(cube,material,pieces.length);
        pieces.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(c));});
        mesh.receiveShadow=true;mesh.castShadow=!lite;scene.add(mesh);return mesh;
      }
    };
  }
  // Build river railings only as their grid cell approaches the camera.
  const banks=new Map(),active=new Map();
  const key=(x,z)=>Math.floor(x/220)+','+Math.floor(z/220);
  function addBank(x,z,dx,dz,len){
    const id=key(x+dx/2,z+dz/2);
    if(!banks.has(id))banks.set(id,[]);
    banks.get(id).push([x,z,dx,dz,len]);
  }
  for(const a of W_.areas){
    if(a.k!=='w'||a.p.length<100)continue;
    const p=a.p;
    for(let i=2;i<p.length;i+=2){
      const x=p[i-2],z=p[i-1],dx=p[i]-x,dz=p[i+1]-z,len=Math.hypot(dx,dz);
      if(len<.2||len>260)continue;
      addBank(x,z,dx,dz,len);
    }
  }
  function buildBank(lines){
    const shore=batch();
    for(const [x,z,dx,dz,len] of lines){
      const n=Math.ceil(len/3.5),angle=Math.atan2(dz,dx);
      let h0=world.ground(x,z);
      for(let j=0;j<n;j++){
        const u=(j+.5)/n,X=x+dx*u,Z=z+dz*u,h1=world.ground(x+dx*(j+1)/n,z+dz*(j+1)/n);
        const slope=Math.atan2(h1-h0,len/n),w=Math.hypot(len/n,h1-h0),h=(h0+h1)/2;
        h0=h1;
        if(world.deck(X,Z))continue;
        const road=nearestRoad(X,Z,16);
        if(road&&road.d<road.r.w*.5+.45)continue;
        shore.add(X,h-.17,Z,angle,w+.08,.74,.64,'#a29380',slope);
        shore.add(X,h+.22,Z,angle,w+.1,.12,.76,'#dfd2b9',slope);
        shore.add(X,h+.69,Z,angle,.11,.95,.11,'#2b4446');
        for(const v of [.65,1.12])shore.add(X,h+v,Z,angle,w+.04,.065,.075,'#30474b',slope);
      }
    }
    return shore.finish();
  }
  let cell='';
  function updateBanks(x,z){
    if(cell===key(x,z))return;
    cell=key(x,z);
    const range=lite?2:4,keep=new Set();
    for(let i=-range;i<=range;i++)for(let j=-range;j<=range;j++){
      const id=key(x+i*220,z+j*220);
      if(!banks.has(id))continue;
      keep.add(id);
      if(!active.has(id))active.set(id,buildBank(banks.get(id)));
    }
    for(const [id,m] of active)if(!keep.has(id)){
      if(m){scene.remove(m);m.dispose()}
      active.delete(id);
    }
  }

  const accents=['#306b64','#9c4839','#384e65','#8b623e'];
  function decorate(list,normal){
    const b=batch();
    for(const id of list){
      const {p,n,cx,cy,t,h}=W_.blds[id];
      if((p[0]===-5300&&p[1]===-2869)||(p[0]===-2213&&p[1]===-117))continue;
      if(t===6||t===5||t===1||h<2.7)continue;
      const base=world.ground(cx,cy),trim=accents[Math.floor(hash(id+711)*4)];
      for(let i=0;i<n;i++){
        const j=(i+1)%n,ax=p[i*2],az=p[i*2+1],bx=p[j*2],bz=p[j*2+1];
        const w=Math.hypot(bx-ax,bz-az);if(w<4)continue;
        const x=(ax+bx)/2,z=(az+bz)/2,r=nearestRoad(x,z,26,4)||nearestRoad(x,z,26);
        if(!r)continue;
        const [nx,nz]=normal(p,ax,az,bx,bz,w);
        if((r.qx-x)*nx+(r.qy-z)*nz<.1)continue;
        const yaw=Math.atan2(bz-az,bx-ax);
        const piece=(u,y,d,L,H,D,c)=>b.add(x+u*Math.cos(yaw)+nx*d,y,z+u*Math.sin(yaw)+nz*d,yaw,L,H,D,c);
        const street=world.ground(x,z),cream='#e7d6b8',iron='#23373e';
        const boulevard=/Avto Varazi|Chavchavadze Avenue|Tamarashvili|Vazha.Pshavela|Kazbegi Avenue|Kavtaradze Street|Nutsubidze Street|Universiteti Street|Pekini Avenue|Shartava Street|Saakadze Square|Tsintsadze Street|Permtserta/.test(r.r.en);
        if(boulevard&&w>7){
          for(const sign of [-1,1])piece(sign*(w*.5-.22),base+h/2,.13,.34,h,.32,cream);
          for(let v=-w/2+2.2;v<w/2-1.5;v+=3.6){
            if(Math.abs(v)<2.2)continue;
            if(h>6){
              piece(v,street+1.44,.08,2.9,2.95,.22,iron);
              for(const side of [-1,1])piece(v+side*.69,street+1.4,.21,1.31,2.6,.06,'#506774');
              piece(v,street+2.95,.5,3.28,.2,1.08,trim);
            }
          }
          for(let y=base+3.2;y<base+Math.min(h-1,24);y+=3)piece(0,y,.13,w,.14,.32,cream);
        }
        piece(0,base+h-.09,.07,w+.18,.22,.3,cream);
        if(street+2.55>base+h)continue;
        piece(0,street+1.08,.055,1.62,2.55,.14,cream);
        piece(0,street+1.05,.14,1.36,2.44,.06,iron);
        for(const sign of [-1,1])piece(sign*.33,street+1.26,.18,.55,1.79,.045,'#446475');
        piece(0,street+2.48,.47,2.45,.16,.98,trim);
        piece(0,street+2.36,.92,2.46,.18,.09,trim);
        for(let y=base+3.1;y<base+Math.min(h-1.6,13);y+=3){
          if(y<street+2.9)continue;
          const width=Math.min(w-.6,4.6);
          piece(0,y,.47,width,.17,1.03,cream);
          piece(0,y+.99,.94,width,.085,.1,trim);
          piece(0,y+.34,.94,width,.06,.07,iron);
          for(let k=-4;k<=4;k+=lite?2:1)piece(width*k/8,y+.51,.94,.05,.94,.055,iron);
          for(const sign of [-1,1])piece(sign*width*.5,y+.99,.48,.07,.08,.94,trim);
        }
      }
    }
    return b.finish();
  }
  // Two local lights give the closest street lamps a warm pool on the pavement.
  const lights=Array.from({length:lite?2:4},()=>{
    const light=new T.PointLight('#ffce89',0,17,1.65);scene.add(light);return light;
  });
  let lx=Infinity,lz=Infinity;
  function update(x,z,night){
    updateBanks(x,z);
    if(night>0&&Math.hypot(x-lx,z-lz)>6){
      lx=x;lz=z;
      const distance=p=>(x-p[0])**2+(z-p[1])**2;
      const near=lamps.filter(p=>distance(p)<70**2).sort((a,b)=>distance(a)-distance(b));
      lights.forEach((l,i)=>{
        const p=near[i];l.userData.active=!!p;
        if(p)l.position.set(p[0]+Math.cos(p[2]),world.ground(p[0],p[1])+6.6,p[1]+Math.sin(p[2]));
      });
    }
    for(const l of lights)l.intensity=l.userData.active?night*54:0;
  }
  return {decorate,update};
}

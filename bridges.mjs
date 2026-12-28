import {propLook,foliage,leafBall,U,groundLook} from './look.mjs?v=g1798499222';
// Deck edges are also used by FlightWorld.deck and the vehicle guard rails.
export function buildBridges(T,scene,world){
  const group=new T.Group(),pos=[],indices=[];let parts;
  group.name='Тбилиси · мосты';
  const Y=new T.Vector3(0,1,0);
  function beam(a,b,w,h,color){
    const v=b.clone().sub(a),length=v.length();
    if(length<.001)return;
    const cross=new T.Vector3().crossVectors(v,Y).normalize();
    const rot= Math.abs(v.y)>.999*length
      ? new T.Matrix4().makeRotationZ(Math.PI/2)
      : new T.Matrix4().makeBasis(v.normalize(),new T.Vector3().crossVectors(cross,v),cross);
    rot.scale(new T.Vector3(length,h,w)).setPosition(a.clone().lerp(b,.5));
    parts.push([rot,color]);
  }
  const steel='#304854',stone='#adaca3',cream='#e3dece';
  const box=new T.BoxGeometry(),material=propLook();
  for(const {r,half,points,length} of world.spans){
    parts=[];
    const peace=r.en==='Bridge of Peace'&&length>80;
    const lanes=r.lanes||Math.max(r.ow?1:2,Math.round(r.w/3.7));
    const at=(q,side,up)=>new T.Vector3(q.x+q.nx*side,(q.l.h+q.r.h)/2+(q.r.h-q.l.h)*side/(2*half)+up,q.y+q.ny*side);
    const crown=q=>3.3+3.2*Math.sin(Math.PI*q.s/length)**2;
    let pier=31,lamp=8;
    for(let i=0;i<points.length;i++){
      const q=points[i],p=points[i-1],k=pos.length/3;
      for(const e of [q.l,q.r])pos.push(e.x,e.h,e.y);
      if(p){
        indices.push(k-2,k-1,k,k,k-1,k+1);
        beam(at(p,0,-.41),at(q,0,-.41),2*half,.68,stone);
        for(const sign of [-1,1]){
          const side=sign*(half-.16);
          beam(at(p,side,-.32),at(q,side,-.32),.46,.94,stone);
          if(length>=24){
            for(const y of [.5,1.04])beam(at(p,side,y),at(q,side,y),.1,.1,steel);
            beam(at(p,side,.08),at(p,side,1.09),.1,.1,steel);
          }
          if(r.c!==6)beam(at(p,side-sign*.36,.015),at(q,side-sign*.36,.015),.16,.018,cream);
        }
        if(r.c!==6&&i%3!==0)for(let j=1;j<lanes;j++){
          const side=(j/lanes-.5)*2*half;
          beam(at(p,side,.014),at(q,side,.014),.15,.018,cream);
        }
      }
      if(q.s>=pier&&length-q.s>13){
        pier+=32;
        for(const sign of [-1,1]){
          const v=at(q,sign*half*.52,-.62);
          beam(v,new T.Vector3(v.x,Math.min(v.y-2,world.ground(v.x,v.z)-2),v.z),1.55,2.2,stone);
        }
        beam(at(q,-half*.86,-1),at(q,half*.86,-1),2.7,.9,stone);
      }
      if(peace){
        const rib=(p,j)=>at(p,j*half*.62,crown(p)-j*j*.46);
        for(let j=-2;j<2;j++)beam(rib(q,j),rib(q,j+1),.16,.14,cream);
        if(p)for(let j=-2;j<=2;j++)beam(rib(p,j),rib(q,j),.15,.15,'#73b5c7');
        if(i%4===0)for(const s of [-1,1])beam(at(q,s*half,.15),rib(q,s*2),.19,.19,cream);
      }else if(q.s>=lamp&&length-q.s>5&&r.c!==6){
        lamp+=28;
        for(const s of [-1,1]){
          const v=s*(half-.17);
          beam(at(q,v,0),at(q,v,6.1),.13,.13,steel);
          beam(at(q,v,6.1),at(q,v-s*1.4,6.42),.1,.1,steel);
          beam(at(q,v-s*1.2,6.34),at(q,v-s*1.95,6.34),.31,.15,'#ffedc1');
        }
      }
    }
    const details=new T.InstancedMesh(box,material,parts.length);
    parts.forEach(([m,c],i)=>{details.setMatrixAt(i,m);details.setColorAt(i,new T.Color(c));});
    details.castShadow=details.receiveShadow=true;group.add(details);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(indices);geo.computeVertexNormals();
  const road=new T.Mesh(geo,groundLook(new T.MeshStandardMaterial({color:'#494d53',side:T.DoubleSide})));
  road.receiveShadow=true;group.add(road);scene.add(group);return group;
}

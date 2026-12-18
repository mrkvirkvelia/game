// Archtour Lisi. The perimeter is the OSM footprint, elevations and bays are illustrative.
export function lisiHouse(T,scene,house){
  const group=new T.Group(),p=house.p,items=[];
  group.name='Пермцерта 111/1 · Archtour Lisi';
  const base=FlightWorld.ground(p[6],p[7])+.25;
  const tex=document.createElement('canvas');tex.width=512;tex.height=512;
  const ctx=tex.getContext('2d');ctx.fillStyle='#785844';ctx.fillRect(0,0,512,512);
  for(let j=0;j<36;j++)for(let i=-1;i<12;i++){
    const k=hash(j*19+i);
    ctx.fillStyle='hsl('+(18+k*8)+' 43% '+(32+17*k)+'%)';
    ctx.fillRect((i+j%2*.5)*512/12,j*512/36,41.6,13.3);
  }
  const brick=new T.CanvasTexture(tex);brick.colorSpace=T.SRGBColorSpace;brick.anisotropy=8;
  brick.wrapS=brick.wrapT=T.RepeatWrapping;
  const masonry=new T.MeshLambertMaterial({map:brick,side:T.DoubleSide});
  const metal='#454341',wood='#d69752',black='#19212c';
  for(let i=0;i<p.length;i+=2){
    const j=(i+2)%p.length,x=p[i],z=p[i+1],dx=p[j]-x,dz=p[j+1]-z,L=Math.hypot(dx,dz);
    if(L<.5)continue;
    const a=Math.atan2(dz,dx),co=dx/L,si=dz/L;
    const sign=inPoly(p,x+dx/2-si*.2,z+dz/2+co*.2)?-1:1;
    const at=(u,h,d)=>new T.Vector3(x+co*u-si*d*sign,h,z+si*u+co*d*sign);
    function block(u,h,d,w,H,D,color){
      const m=new T.Matrix4().makeRotationY(-a);
      m.scale(new T.Vector3(w,H,D)).setPosition(at(u,h,d));items.push([m,color]);
    }
    const wall=new T.PlaneGeometry(L,22);wall.attributes.uv.array.forEach((v,k,b)=>b[k]=v*(k%2?22/3.2:L/3.2));
    const mesh=new T.Mesh(wall,masonry);mesh.rotation.y=-a;mesh.position.copy(at(L/2,base+5.5,0));
    mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
    block(L/2,base+16.55,.12,L,.28,.62,metal);
    const front=i===6, bays=Math.max(1,Math.round(L/4.55)),w=L/bays;
    if(w<2.9)continue;
    for(let k=0;k<bays;k++){
      const u=(k+.5)*w,balcony=k%5!==0,entrance=front&&k===Math.floor(bays/2);
      const v=at(u,0,.2),floor=FlightWorld.ground(v.x,v.z);
      if(balcony&&k%5!==1)block(k*w,base+8.35,1.24,.34,16.35,.33,wood);
      for(let f=0;f<5;f++){
        const y=f===0?floor:base+f*3.3;
        const width=w*(balcony?.66:.46);
        block(u,y+1.34,.08,width+.16,2.73,.2,black);
        for(const side of [-1,1]){
          block(u+side*width*.25,y+1.34,.19,width*.48,2.54,.04,hash(i*129+f*71+k)>.64?'#8f928f':'#39526a');
        }
        if(f===0)continue;
        const depth=balcony?1.42:.4;
        block(u,y,depth/2,balcony?w:width+.36,.19,depth,metal);
        if(front&&balcony){
          // Slender rails, timber fins and alternating planters on the street face.
          for(let post=-7;post<=7;post++)block(u+post*w/15,y+.56,depth-.04,.036,.96,.046,metal);
          if(hash(k*53+f)>.55){
            block(u+.83,y+.34,depth-.36,1.21,.43,.4,'#b77e5d');
            for(let leaf=-2;leaf<=2;leaf++)block(u+.83+leaf*.22,y+.62,depth-.36,.21,.26+.43*hash(k+leaf*f),.3,leaf%2?'#577347':'#72924b');
          }
          if(k%5===2)for(let fin=0;fin<5;fin++)block(u-w*.44+fin*.1,y+1.64,1.36,.067,3.18,.21,wood);
          if(hash(k*23+f)>.48)block(u-.75,y+1.27,.23,.76,2.5,.05,'#d0beac');
        }else block(u,y+.57,depth-.08,balcony?w:width+.36,.88,.055,'#677b89');
        block(u,y+1.04,depth-.08,balcony?w:width+.36,.066,.09,black);
        for(const side of [-1,0,1])block(u+side*(balcony?w:width+.36)*.485,y+.55,depth-.04,.052,.98,.065,black);
      }
      if(entrance){
        block(u,floor+2.88,.98,w+1.2,.25,2.12,wood);
        for(const s of [-1,1])block(u+s*w*.52,floor+1.43,1.73,.21,2.86,.27,wood);
        const plaque=document.createElement('canvas');plaque.width=1024;plaque.height=148;
        const g=plaque.getContext('2d');g.fillStyle='#162535';g.fillRect(0,0,1024,148);
        g.fillStyle='#ffe4b7';g.font='bold 86px Arial';g.textAlign='center';g.fillText('LISI    •    111 / 1',512,105);
        const label=new T.CanvasTexture(plaque);label.colorSpace=T.SRGBColorSpace;
        const plate=new T.Mesh(new T.PlaneGeometry(5.4,.78),new T.MeshBasicMaterial({map:label}));
        plate.position.copy(at(u,floor+3.1,2.08));plate.rotation.y=-a+(sign<0?Math.PI:0);group.add(plate);
      }
    }
  }
  const roof=new T.ShapeGeometry(new T.Shape(Array.from({length:p.length/2},(_,i)=>new T.Vector2(p[2*i],-p[2*i+1]))));
  roof.rotateX(-Math.PI/2);
  const cover=new T.Mesh(roof,new T.MeshLambertMaterial({color:'#727575',side:T.DoubleSide}));cover.position.y=base+16.55;group.add(cover);
  const blocks=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.64}),items.length);
  items.forEach(([m,c],i)=>{blocks.setMatrixAt(i,m);blocks.setColorAt(i,new T.Color(c));});
  blocks.castShadow=blocks.receiveShadow=true;group.add(blocks);scene.add(group);
  return group;
}

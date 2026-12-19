export function districtScene(T,scene,world,city){
 const root=new T.Group(),geometry=new T.BoxGeometry(),dummy=new T.Object3D();
 scene.add(root);
 const batch=new T.InstancedMesh(geometry,new T.MeshLambertMaterial(),1700);
 const lights=new T.InstancedMesh(geometry,new T.MeshBasicMaterial(),72);
 root.add(batch,lights);
 const signs=[],color=new T.Color();
 let ox=Infinity,oy=Infinity,lamps=[],timer=0;
 const box=(x,h,y,w,b,d,a,c,m=batch)=>{
   if(m.count>=m.instanceMatrix.count)return;
   dummy.position.set(x,h,y);dummy.scale.set(w,b,d);dummy.rotation.y=-a;dummy.updateMatrix();
   m.setMatrixAt(m.count,dummy.matrix);m.setColorAt(m.count++,color.set(c));
 };
 function sign(i,p,x,h,y){
   if(!signs[i]){
     const canvas=document.createElement('canvas');canvas.width=384;canvas.height=80;
     const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
     const sprite=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false}));
     sprite.scale.set(4.8,1,1);root.add(sprite);signs.push(sprite);
   }
   const s=signs[i],map=s.material.map,g=map.image.getContext('2d');
   s.visible=true;s.position.set(x,h,y);
   g.clearRect(0,0,384,80);g.fillStyle=({bus:'#034c96',home:'#10355b',food:'#9e3627',market:'#096243',pharmacy:'#167359'})[p.k]||'#583e63';
   g.beginPath();g.roundRect(1,1,382,78,14);g.fill();
   g.font='bold 31px system-ui';g.textAlign='center';g.fillStyle='white';
   g.fillText((p.k==='bus'?'BUS · ':'')+p.n,192,51,357);map.needsUpdate=true;
 }
 function update(x,y,dt){
   if(x< -3000||x> -430||y< -735||y>1050){root.visible=false;return}
   root.visible=true;
   timer+=dt;
   if(hyp(x-ox,y-oy)>15){
     ox=x;oy=y;batch.count=0;lamps=[];let labels=0;
     const seen=[],distance=p=>hyp(p.ex-x,p.ey-y);
     const points=city.around(x,y,148).sort((a,b)=>distance(a)-distance(b));
     for(const p of points){
       const {ux,uy,width,rx,ry,k}=p,angle=Math.atan2(uy,ux);
       if(k==='cross'){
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
         box(X,h+.05,Y,4.4,.1,1.4,angle,'#b2b1a9');
         box(X,h+2.55,Y,4.4,.18,1.65,angle,'#0d5189');
         for(const u of [-1.9,1.9])box(X+ux*u,h+1.26,Y+uy*u,.14,2.52,.13,angle,'#264860');
         box(X,h+.52,Y,3.4,.13,.54,angle,'#a86737');
         box(X-uy*.29*side,h+.81,Y+ux*.29*side,3.4,.54,.1,angle,'#985f32');
         for(const u of [-1.25,1.25])box(X+ux*u,h+.24,Y+uy*u,.12,.48,.44,angle,'#183041');
       }else{
         if(distance(p)>65)continue;
         X=p.ex;Y=p.ey;h=world.ground(X,Y);
       }
       if(labels<12&&!seen.some(q=>hyp(q[0]-X,q[1]-Y)<9)){
         seen.push([X,Y]);sign(labels++,p,X,h+(k==='bus'?3.25:3.8),Y);
       }
     }
     for(let i=labels;i<signs.length;i++)signs[i].visible=false;
     batch.instanceMatrix.needsUpdate=true;if(batch.instanceColor)batch.instanceColor.needsUpdate=true;
     batch.boundingSphere=null;batch.visible=batch.count>0;timer=1;
   }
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

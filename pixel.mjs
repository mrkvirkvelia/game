// Chavchavadze 34. Local X runs towards the centre, Z towards Pixel.
export function pixelBlock(T,scene,world,clearOfRoads){
 const a=.224,c=Math.cos(a),s=Math.sin(a);
 const xy=(x,z)=>[-940+c*x-s*z,183+s*x+c*z];
 const ground=(x,z)=>world.ground(...xy(x,z));
 const root=new T.Group();root.position.set(-940,0,183);root.rotation.y=-a;scene.add(root);
 let seed=321;const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const cube=new T.BoxGeometry(),bark=new T.CylinderGeometry(.65,1,1,8),leaf=new T.IcosahedronGeometry(1,1);
 const arrays=new Map(),dummy=new T.Object3D();
 function part(x,y,z,w,h,d,col,geo=cube,angle=0,lean=0){
   dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(lean,angle,0);dummy.updateMatrix();
   if(!arrays.has(geo))arrays.set(geo,[]);
   arrays.get(geo).push([dummy.matrix.clone(),new T.Color(col)]);
 }
 function board(x,y,z,w,h,words,background,ink){
   const cv=document.createElement('canvas');cv.width=1024;cv.height=192;const g=cv.getContext('2d');
   g.fillStyle=background;g.fillRect(0,0,1024,192);g.fillStyle=ink;g.font='bold 117px system-ui';g.textAlign='center';g.fillText(words,512,137,945);
   const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
   const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}));m.rotation.y=Math.PI;m.position.set(x,y,z);root.add(m);
 }
 const base=ground(5,26);
 part(6,base+13,49,46,36,46,'#253948');
 const palette=['#456075','#557e94','#284653','#203e51','#345d72','#7394a7','#5c8293'];
 for(let j=0;j<22;j++){
   const x=-16+j*2.08;
   for(let k=0;k<9;k++){
     const depth=.12+rnd()*.9,h=base+6.45+2.93*k;
     part(x,h,26-depth,2,2.86,.32,palette[Math.floor(rnd()*palette.length)]);
     part(x-.98,h,25.85-depth,.14,2.98,1.1,rnd()>.66?'#9eaa77':'#515e53');
     part(x,h-1.39,25.82-depth,2.07,.11,1.18,'#394d53');
     if((k+j)%4===0)part(x,h+.3,25.8-depth,1.95,.085,.14,'#b2bec0');
   }
   part(x,base+1,25.6,1.98,7,.34,j%3?'#172b36':'#476475');
   part(x-.98,base+1,25,.19,7,.6,'#7e877f');
 }
 for(let j=0;j<15;j++){
   const z=27.6+3*j;
   part(-17.15,base+15,z,.2,31,2.92,palette[j%7]);
   part(-17.45,base+15,z-1.4,.55,31,.24,'#8a957a');
 }
 for(let j=0;j<10;j++)part(-17.4,base+4.8+j*2.93,49,.45,.2,46,'#485557');
 part(5.8,base+4.7,24.6,46.5,.35,4,'#283b45');
 for(let j=0;j<10;j++)part(-16+4.8*j,base+1,23.4,.43,7,.45,'#b8bcb4');
 board(-9,base+4.82,22.45,15,2.5,'P I X E L   3 4','#172d40','#ffffff');
 board(10,base+4.82,22.45,13,2.1,'პიქსელი','#e7eef1','#234358');
 // Projecting directory visible from the western approach.
 const flag=document.createElement('canvas');flag.width=512;flag.height=256;
 const ctx=flag.getContext('2d');ctx.fillStyle='#152d40';ctx.fillRect(0,0,512,256);
 ctx.fillStyle='white';ctx.font='bold 120px system-ui';ctx.textAlign='center';ctx.fillText('PIXEL',256,136);
 ctx.fillStyle='#bcd099';ctx.font='bold 70px system-ui';ctx.fillText('34',256,224);
 const ink=new T.CanvasTexture(flag);ink.colorSpace=T.SRGBColorSpace;
 const panel=new T.Mesh(new T.PlaneGeometry(5.2,2.6),new T.MeshBasicMaterial({map:ink}));
 panel.position.set(-16.35,base+5.9,21);panel.rotation.y=-Math.PI/2+.35;root.add(panel);
 const blade=new T.Mesh(new T.BoxGeometry(.38,2,1.8),new T.MeshStandardMaterial({color:'#912a65'}));
 blade.position.set(-15,base+6,21);root.add(blade);

 const foliage=document.createElement('canvas');foliage.width=foliage.height=256;
 const fg=foliage.getContext('2d');fg.fillStyle='#9c9c9c';fg.fillRect(0,0,256,256);
 for(let i=0;i<5600;i++){
   const l=85+rnd()*170|0;
   fg.fillStyle='rgb('+l+','+l+','+l+')';fg.beginPath();
   fg.ellipse(rnd()*256,rnd()*256,1+rnd()*4,1+rnd()*2,rnd()*3,0,Math.PI*2);fg.fill();
 }
 const canopy=new T.CanvasTexture(foliage);canopy.wrapS=canopy.wrapT=T.RepeatWrapping;canopy.repeat.set(5,2);
 const leaves=new T.MeshLambertMaterial({map:canopy,emissive:0x172308});
 const verts=leaf.attributes.position;
 for(let i=0;i<verts.count;i++){
   const x=verts.getX(i),y=verts.getY(i),z=verts.getZ(i),r=1+.13*Math.sin(x*31+z*10)*Math.cos(y*32-z*3);
   verts.setXYZ(i,x*r,y*r,z*r)
 }
 leaf.computeVertexNormals();
 for(const side of [-1,1]){
   for(let i=0;i<12;i++){
     const x=-121+22*i+1.6*rnd()+(side===1?9:0),z=side*(12.1+rnd()*.68);
     if(Math.abs(x+31)<4||Math.abs(x+87)<5||Math.abs(x-72)<4||side===1&&x>-27&&x<10)continue;
     if(!clearOfRoads(...xy(x,z))||Vake.around(...xy(x,z),7).some(p=>p.front&&p.k!=='home'))continue;
     const y=ground(x,z),h=7.5+3*rnd();
     part(x,y+h*.32,z,.38,h*.72,.38,'#665e4b',bark,0,-side*.05);
     for(const r of [-1,1]){
       part(x,y+h*.64,z+r*.95,.23,h*.56,.23,'#655b46',bark,0,r*.49);
       for(let n=0;n<3;n++){
         const k=rnd();
         part(x+(rnd()-.5)*5,y+h+n*.85,z+r*1.8+1.3*rnd(),2.6+k,2.2+k,2.4+k,
           ['#39561f','#68842a','#94ae36','#496523','#87a42b','#527526'][n+3*(r>0)],leaf,rnd()*3);
       }
     }
   }
 }
 // Signal portals, cables and pedestrian crossing panels.
 for(const x of [-31,78]){
   for(const side of [-1,1]){
     const y=ground(x,0);
     part(x,y+3.1,side*10.6,.15,6.2,.15,'#283339');
     part(x,y+6,side*6.2,.17,.17,9,'#232c32');
     for(const h of [5.6,5.84,6.35])part(x+.25,y+h,0,.023,.023,23,'#23272b');
     part(x,y+5.58,side*2.4,.32,1.25,.48,'#152125');
   }
 }
 const bulbs=[];
 for(const side of [-1,1])for(let i=0;i<3;i++){
    const m=new T.Mesh(new T.SphereGeometry(.165,8,6),new T.MeshBasicMaterial());
    m.position.set(-31.18,ground(-31,0)+5.95-.38*i,side*2.4);root.add(m);bulbs.push(m);
 }
 for(const [geo,items] of arrays){
   const mesh=new T.InstancedMesh(geo,geo===leaf?leaves:new T.MeshLambertMaterial(),items.length);
   items.forEach(([matrix,col],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,col)});
   mesh.receiveShadow=true;mesh.castShadow=true;root.add(mesh);
 }
 return (x,y,green)=>{
   root.visible=Math.hypot(x+940,y-183)<420;
   for(let i=0;i<bulbs.length;i++)bulbs[i].material.color.set(i%3===green?['#ff200d','#ffc30d','#04ff56'][green]:'#141c20');
 };
}
